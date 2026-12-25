// Reading and writing the Excel files used by the college.
const ExcelJS = require('exceljs');
const { cleanKey } = require('./score.mjs');

const text = v => {
  if (v == null) return '';
  if (typeof v === 'object') {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (v.richText) return v.richText.map(r => r.text).join('').trim();
    if ('result' in v) return text(v.result);
    if (v.text != null) return text(v.text);
    if (v.error) return '';
  }
  return String(v).trim();
};
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

async function rows(buf, columns) {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf); } catch { throw new Error('This file could not be read. Save it as an Excel workbook (.xlsx) and upload it again.'); }
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('The workbook has no sheet.');
  const map = {};
  ws.getRow(1).eachCell((c, n) => {
    const h = norm(text(c.value));
    for (const [k, names] of Object.entries(columns)) if (names.includes(h) && !(k in map)) map[k] = n;
  });
  const out = [];
  if (ws.rowCount > 5000) throw new Error('The sheet has more than 5000 rows. Remove the empty rows at the bottom.');
  ws.eachRow((r, n) => {
    if (n === 1) return;
    const o = { row: n };
    for (const k in columns) o[k] = map[k] ? text(r.getCell(map[k]).value) : '';
    if (Object.keys(columns).some(k => o[k])) out.push(o);
  });
  return { out, map };
}
const need = (map, req) => {
  const miss = Object.keys(req).filter(k => !(k in map)).map(k => req[k]);
  if (miss.length) throw new Error('Missing columns in row 1: ' + miss.join(', ') + '. Use the Excel template.');
};

const SCOL = { name: ['name', 'studentname', 'studentsname', 'fullname'], roll: ['registernumber', 'registerno', 'rollnumber', 'rollno', 'roll', 'usn', 'regno'], cls: ['class', 'cls', 'standard'], batch: ['batch', 'program', 'programme', 'batchprogram'], section: ['section', 'sec'] };
async function readStudents(buf) {
  const { out, map } = await rows(buf, SCOL);
  need(map, { name: 'Name', roll: 'Register number' });
  const errors = [], seen = new Map();
  for (const s of out) {
    s.roll = s.roll.toUpperCase().replace(/\s+/g, '');
    if (!s.name) errors.push(`Row ${s.row}: name is empty.`);
    if (!s.roll) errors.push(`Row ${s.row}: register number is empty.`);
    else if (seen.has(s.roll)) errors.push(`Row ${s.row}: register number ${s.roll} is already used in row ${seen.get(s.roll)}.`);
    else seen.set(s.roll, s.row);
  }
  if (!out.length) errors.push('The sheet has no students.');
  return { list: out, errors };
}

const QCOL = {
  no: ['questionnumber', 'questionno', 'qno', 'no', 'slno', 'number'], subject: ['subject'], type: ['type', 'questiontype'],
  text: ['question', 'questiontext'], a: ['optiona', 'a', 'option1'], b: ['optionb', 'b', 'option2'], c: ['optionc', 'c', 'option3'], d: ['optiond', 'd', 'option4'],
  key: ['key', 'answer', 'answerkey', 'correctanswer'], solution: ['solution', 'explanation'], chapter: ['chapter'], concept: ['concept', 'topic'],
  difficulty: ['difficulty', 'level'], image: ['questionimage', 'image'], solimage: ['solutionimage'],
  ia: ['optionaimage'], ib: ['optionbimage'], ic: ['optioncimage'], id: ['optiondimage']
};
// Keeps one spelling for each subject, chapter and concept, so analytics do not split them.
function speller(existing = []) {
  const names = {}, same = (kind, v) => { const t = v.replace(/\s+/g, ' ').trim(); return names[kind + t.toLowerCase()] ??= t; };
  existing.forEach(q => { same('s', q.subject); same('c' + q.subject, q.chapter); same('t', q.concept); });
  return same;
}
// Checks and cleans one question. The Excel upload and the typing form both use it.
function checkQuestion(q, same) {
  const bad = [];
  q.type = /^(num|int)/i.test(q.type) ? 'NUM' : /^(mcq|single|multiple)/i.test(q.type) ? 'MCQ' : '';
  if (!q.type) bad.push('type must be MCQ or Numerical.');
  if (!q.subject) bad.push('subject is empty.');
  if (!q.chapter) bad.push('chapter is empty.');
  if (!q.text && !q.image) bad.push('question is empty.');
  q.subject = same('s', q.subject); q.chapter = same('c' + q.subject, q.chapter); q.concept = same('t', q.concept);
  q.options = q.type === 'MCQ' ? [q.a, q.b, q.c, q.d] : [];
  q.oimages = q.type === 'MCQ' ? [q.ia, q.ib, q.ic, q.id].map(x => x || '') : [];
  if (q.type === 'MCQ' && q.options.some((x, i) => !x && !q.oimages[i])) bad.push('every option of an MCQ needs text or a picture. If the options are inside the question picture, type A, B, C and D.');
  const k = q.type && cleanKey(q.type, q.key);
  if (q.type && !k) bad.push(!q.key ? 'the correct answer is missing.' : q.type === 'MCQ' ? `key "${q.key}" must be A, B, C or D.` : `key "${q.key}" must be a number, a range such as 12.4 to 12.6, or two answers such as 13 or 15.`);
  q.key = k || '';
  const d = q.difficulty.toLowerCase();
  q.difficulty = !d ? '' : d[0] === 'e' ? 'Easy' : d[0] === 'm' ? 'Medium' : /^(h|d)/.test(d) ? 'Hard' : '';
  if (d && !q.difficulty) bad.push('difficulty must be Easy, Medium or Hard.');
  return bad;
}
async function readQuestions(buf, existing = []) {
  const { out, map } = await rows(buf, QCOL);
  need(map, { subject: 'Subject', type: 'Type', text: 'Question', key: 'Key', chapter: 'Chapter' });
  const errors = [], warnings = [], nos = new Set(), same = speller(existing);
  out.forEach((q, i) => {
    const bad = m => errors.push(`Row ${q.row}: ${m}`);
    q.no = q.no ? Number(q.no) : i + 1;
    if (!Number.isInteger(q.no) || q.no < 1) bad('question number is not a whole number.');
    else if (nos.has(q.no)) bad(`question number ${q.no} is used twice.`); else nos.add(q.no);
    checkQuestion(q, same).forEach(bad);
  });
  if (!out.length) errors.push('The sheet has no questions.');
  const noSol = out.filter(q => !q.solution && !q.solimage).length;
  if (noSol) warnings.push(`${noSol} questions have no solution.`);
  out.sort((x, y) => x.no - y.no);
  return { list: out, errors, warnings };
}

async function book(name, header, data, widths = []) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.addRow(header); data.forEach(r => ws.addRow(r));
  const h = ws.getRow(1);
  h.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  h.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4A0D22' } }; });
  header.forEach((_, i) => { ws.getColumn(i + 1).width = widths[i] || 14; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const SH = ['Name', 'Register number', 'Class', 'Program', 'Section'];
const QH = ['Question number', 'Subject', 'Type', 'Question', 'Option A', 'Option B', 'Option C', 'Option D', 'Key', 'Solution', 'Chapter', 'Concept', 'Difficulty', 'Question image', 'Solution image', 'Option A image', 'Option B image', 'Option C image', 'Option D image'];
const QW = [16, 14, 12, 60, 18, 18, 18, 18, 14, 50, 24, 28, 12, 20, 20, 20, 20, 20, 20];
module.exports = { readStudents, readQuestions, checkQuestion, speller, book, SH, QH, QW };
