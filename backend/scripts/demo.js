// A separate demo portal with invented students, for showing the portal to others.
// Start:  node backend/scripts/demo.js     Stop: close the window. It never touches the real data.
process.removeAllListeners('warning');
const { spawn, exec } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), { DatabaseSync } = require('node:sqlite');
const root = path.join(__dirname, '..'), PORT = Number(process.env.DEMO_PORT) || 3005, DATA = path.join(root, '../data-demo'), U = `http://localhost:${PORT}`, PW = 'demo12345', MIN = 60e3, DAY = 864e5;
const sleep = ms => new Promise(r => setTimeout(r, ms)), rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
const NAMES = ['DEMO STUDENT', 'AARAV KULKARNI', 'ANANYA HEGDE', 'BHAVANA PATIL', 'CHETAN GOWDA', 'DEEPIKA RAO', 'GANESH NAIK', 'HARSHITHA M', 'ISHAAN DESAI', 'JYOTHI BIRADAR', 'KARTHIK SHETTY', 'KAVYA ANGADI', 'LIKHITH KUMAR', 'MEGHANA JOSHI', 'MOHAN BADIGER', 'NANDINI KAMATH', 'NIKHIL PUJAR', 'POOJA MATH', 'PRANAV BHAT', 'RAKSHITA NADAGOUDA', 'ROHAN MENON', 'SAHANA KORI', 'SANJANA IYER', 'SHREYAS PRABHU', 'SNEHA HIREMATH', 'SURAJ YADAV', 'TEJAS NAYAK', 'VARSHA DODDAMANI', 'VINAY CHAVAN', 'YASHASWINI K'];

async function call(url, body, cookie = '') {
  const file = body instanceof FormData, r = await fetch(U + '/api' + url, { method: body ? 'POST' : 'GET', headers: { 'X-CBT': '1', cookie, ...(file ? {} : { 'Content-Type': 'application/json' }) }, body: body ? file ? body : JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return url === '/login' ? r.headers.get('set-cookie').split(';')[0] : j;
}
// One invented answer. "skill" is the chance of a right answer.
const right = q => q.type === 'MCQ' ? q.key[0] : q.key.split(' ')[0];
const answer = (q, skill) => { const x = Math.random(); return x < skill ? right(q) : x < skill + (1 - skill) * .45 ? q.type === 'MCQ' ? pick([...'ABCD'].filter(c => c !== q.key[0])) : String(Math.floor(rnd(50, 99))) : null; };

(async () => {
  if (await fetch(U).then(() => 1, () => 0)) { console.log(`\nSomething is already running at ${U}. If it is the demo, just open that address. Otherwise close it and try again.\n`); process.exit(1); }
  fs.rmSync(DATA, { recursive: true, force: true });
  console.log('\nPreparing the demo...');
  const srv = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT, DATA_DIR: DATA, ADMIN_PASSWORD: PW, HTTPS: '' }, stdio: ['ignore', 'ignore', 'inherit'] });
  srv.on('exit', () => process.exit()); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { srv.kill(); process.exit(); }); process.on('exit', () => srv.kill());
  for (let i = 0; i < 80; i++) { if (await fetch(U).then(() => 1, () => 0)) break; await sleep(200); }

  // The sample practice questions are used, never the real paper.
  const admin = await call('/login', { role: 'admin', id: 'admin', password: PW }), now = Date.now(), f = new FormData();
  const live = (await call('/a/tests', { name: 'JEE Main Live Test', minutes: 180, own: true, opens: now - 170 * MIN, closes: now + 2 * DAY, active: true }, admin)).id;
  f.append('file', new Blob([fs.readFileSync(path.join(root, 'samples/sample-questions.xlsx'))]), 'q.xlsx'); await call(`/a/tests/${live}/questions?mode=add`, f, admin);
  await call('/a/tests', { name: 'JEE Main Grand Test', minutes: 180, own: true, opens: now + 5 * DAY, closes: now + 7 * DAY, active: true, from: live }, admin);
  const old = []; for (const n of ['JEE Main Mock Test 3', 'JEE Main Mock Test 2', 'JEE Main Mock Test 1']) old.push((await call('/a/tests', { name: n, minutes: 180, opens: now, active: true, from: live }, admin)).id);

  const db = new DatabaseSync(path.join(DATA, 'cbt.db')); db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=OFF; BEGIN IMMEDIATE');
  const addS = db.prepare('INSERT INTO students(roll,name,cls,batch,section,last) VALUES(?,?,?,?,?,?)'), addA = db.prepare('INSERT INTO attempts(test_id,student_id,started,ends,submitted,auto,away) VALUES(?,?,?,?,?,?,?)'), addX = db.prepare('INSERT INTO answers VALUES(?,?,?,?,1,?,?)');
  const S = NAMES.map((name, i) => ({ name, roll: String(270101 + i), skill: { Physics: rnd(.25, .8), Chemistry: rnd(.3, .85), Mathematics: rnd(.2, .75) }, id: Number(addS.run(String(270101 + i), name, '12', i % 3 ? 'CBSE+1' : 'Star', i % 2 ? 'B' : 'A', now - Math.floor(rnd(1, 30) * 36e5)).lastInsertRowid) }));
  const weak = {}, qs = t => db.prepare('SELECT * FROM questions WHERE test_id=? ORDER BY pos').all(t), chance = (s, q, plus) => Math.max(.06, Math.min(.95, (s.skill[q.subject] ?? .5) + (weak[q.chapter] ??= rnd(-.18, .15)) + plus));
  const write = (t, s, started, mins, count, plus) => { // answers of one student, up to "count" questions
    const end = started + 180 * MIN, over = count === 75, id = Number(addA.run(t, s.id, started, end, over ? started + mins * MIN : null, 0, Math.random() < .15 ? 1 : 0).lastInsertRowid);
    qs(t).slice(0, count).forEach((q, i) => addX.run(id, q.id, answer(q, chance(s, q, plus)), Math.round(mins * 60 / count * rnd(.4, 1.6)), Math.random() < .06 ? 1 : 0, started + i * 1000)); return id;
  };
  old.forEach((t, k) => { const opens = new Date(now - (k * 7 + 4) * DAY).setHours(10, 0, 0, 0); db.prepare('UPDATE tests SET opens=?,closes=? WHERE id=?').run(opens, opens + 180 * MIN, t); S.forEach((s, i) => { if ((i + k * 7) % 13 !== 5) write(t, s, opens + Math.floor(rnd(0, 4) * MIN), rnd(135, 175), 75, .06 - k * .05); }); });
  // The live test: some have finished, some are writing, the others start while you are presenting. The first student is for you.
  const L = S.slice(1), done = L.slice(0, 7), busy = L.slice(7, 19), later = L.slice(19, 26);
  done.forEach(s => write(live, s, now - Math.floor(rnd(150, 168) * MIN), rnd(110, 145), 75, .08));
  busy.forEach((s, i) => { const m = 12 + i * 11; write(live, s, now - m * MIN, m, Math.max(2, Math.min(70, Math.round(m / 2.3))), .08); });
  db.exec('COMMIT'); const Q = new Map(qs(live).map(q => [q.id, q])); db.close();

  const run = async (s, wait) => { // a student who keeps writing
    await sleep(wait); const me = await call('/login', { role: 'student', id: s.roll }), d = await call('/s/start', { test: live }, me), had = new Set(d.answers.map(x => x.q)); let away = s === busy[3] || s === busy[8] ? 1 : 0;
    for (const { id } of d.questions) { if (had.has(id)) continue;
      const secs = rnd(6, 16); await sleep(secs * 1000); const q = Q.get(id), r = await call('/s/save', { attempt: d.attempt, items: [{ q: id, a: answer(q, chance(s, q, .08)), t: Math.round(rnd(60, 200)), seen: 1, rev: Math.random() < .07 }], away }, me); away = 0; if (r.over) return; }
    await call('/s/submit', { attempt: d.attempt }, me);
  };
  busy.forEach((s, i) => { if (i !== 5) run(s, i * 150).catch(() => { }); }); // one student stays "not connected"
  later.forEach((s, i) => run(s, 25e3 + i * 40e3).catch(() => { }));
  console.log(`
DEMO IS READY. All names and marks are invented.

  Admin:    ${U}/#admin
            ID: admin     Password: ${PW}

  Student:  http://127.0.0.1:${PORT}
            Register number: 270101

Keep this window open during the demo. Close it to stop.
Starting it again makes a fresh demo.
`);
  if (process.platform === 'win32' && !process.env.DEMO_QUIET) exec(`start "" "${U}/#admin"`);
})().catch(e => { console.error('\nThe demo could not start: ' + e.message + '\n'); process.exit(1); });
