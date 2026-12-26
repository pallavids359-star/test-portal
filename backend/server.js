// JEE mock test server. Start with: npm start
process.removeAllListeners('warning'); // hides Node's notice about its built-in SQLite
const express = require('express'), multer = require('multer'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), dgram = require('node:dgram');
const { DatabaseSync } = require('node:sqlite');
const { promisify } = require('node:util');
const Score = require('./score.mjs'), X = require('./excel.js');

const PORT = Number(process.env.PORT) || 3000;
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, '../data'));
const SECURE = process.env.HTTPS === '1'; // set HTTPS=1 when the site is served over https
const IMG = path.join(DATA, 'images');
fs.mkdirSync(IMG, { recursive: true });

/* ---------- database ---------- */
const db = new DatabaseSync(path.join(DATA, 'cbt.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS students(id INTEGER PRIMARY KEY, roll TEXT UNIQUE NOT NULL, name TEXT NOT NULL, cls TEXT, batch TEXT, section TEXT, pw TEXT);
CREATE TABLE IF NOT EXISTS tests(id INTEGER PRIMARY KEY, name TEXT NOT NULL, minutes INTEGER NOT NULL, opens INTEGER NOT NULL, closes INTEGER NOT NULL, mc REAL NOT NULL DEFAULT 4, mw REAL NOT NULL DEFAULT 1, shuffle INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY, test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE, no INTEGER, pos INTEGER, subject TEXT, type TEXT, text TEXT, options TEXT, key TEXT, solution TEXT, chapter TEXT, concept TEXT, difficulty TEXT, image TEXT, solimage TEXT);
CREATE INDEX IF NOT EXISTS q_test ON questions(test_id);
CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE, student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE, started INTEGER NOT NULL, ends INTEGER NOT NULL, submitted INTEGER, auto INTEGER DEFAULT 0, away INTEGER DEFAULT 0, UNIQUE(test_id, student_id));
CREATE TABLE IF NOT EXISTS answers(attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE, q_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE, ans TEXT, secs INTEGER DEFAULT 0, seen INTEGER DEFAULT 0, rev INTEGER DEFAULT 0, at INTEGER, PRIMARY KEY(attempt_id, q_id)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, student_id INTEGER REFERENCES students(id) ON DELETE CASCADE, seen INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS log(at INTEGER, what TEXT);`);
// Version 3 added a picture for each option. Older databases get the new column here.
if (!db.prepare('PRAGMA table_info(questions)').all().some(c => c.name === 'oimages')) db.exec(`ALTER TABLE questions ADD COLUMN oimages TEXT NOT NULL DEFAULT '[]'`);
// Results open as soon as a student submits. Tests made before this version are switched over once.
if (!db.prepare("SELECT 1 FROM settings WHERE k='instant'").get()) db.exec("UPDATE tests SET published=1; INSERT INTO settings VALUES('instant','1')");
// Last sign-in time, and suspended logins.
for (const c of ['last INTEGER', 'off INTEGER NOT NULL DEFAULT 0']) if (!db.prepare('PRAGMA table_info(students)').all().some(x => x.name === c.split(' ')[0])) db.exec('ALTER TABLE students ADD COLUMN ' + c);
// A test is shown to students only after "Publish". Tests that already had a time stay visible.
if (!db.prepare('PRAGMA table_info(tests)').all().some(c => c.name === 'active')) db.exec('ALTER TABLE tests ADD COLUMN active INTEGER NOT NULL DEFAULT 0; UPDATE tests SET active=1 WHERE opens>0');
// own=1: students may start at any time from "opens" to "closes", and each has the full duration from their own start. own=0: everybody writes together.
// paper=1: a question paper kept after its test was deleted. It can be used for a new test.
{
  const cols = db.prepare('PRAGMA table_info(tests)').all().map(c => c.name);
  if (!cols.includes('own')) db.exec('ALTER TABLE tests ADD COLUMN own INTEGER NOT NULL DEFAULT 0; UPDATE tests SET closes=opens+minutes*60000 WHERE opens>0');
  if (!cols.includes('paper')) db.exec('ALTER TABLE tests ADD COLUMN paper INTEGER NOT NULL DEFAULT 0');
}
const cache = new Map();
const sql = s => { let p = cache.get(s); if (!p) cache.set(s, p = db.prepare(s)); return p; };
const one = (s, ...a) => sql(s).get(...a), all = (s, ...a) => sql(s).all(...a), run = (s, ...a) => sql(s).run(...a);
const tx = f => { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
const log = what => run('INSERT INTO log VALUES(?,?)', Date.now(), what);

/* ---------- passwords and sessions ---------- */
const scrypt = promisify(crypto.scrypt);
const newPw = () => Array.from({ length: 8 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[crypto.randomInt(31)]).join('');
const hash = async pw => { const s = crypto.randomBytes(16); return s.toString('hex') + ':' + (await scrypt(pw, s, 32)).toString('hex'); };
const check = async (pw, h) => { const [s, k] = (h || '00:' + '0'.repeat(64)).split(':'); return crypto.timingSafeEqual(await scrypt(pw, Buffer.from(s, 'hex'), 32), Buffer.from(k, 'hex')) && !!h; };
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const LIVE = 45e3, DAY = 12 * 3600e3;
const fails = new Map(); // wrong password counter per login ID (the whole lab can share one IP address)

const app = express();
app.disable('x-powered-by');
app.use((q, r, next) => {
  r.set({ 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  next();
});
// The React frontend, already built. Backend and frontend share one address.
const WEB = path.join(__dirname, '../frontend/dist');
app.use(express.static(WEB, { setHeaders: (r, f) => r.set('Cache-Control', f.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache') }));
app.use('/api', (q, r, next) => { r.set('Cache-Control', 'no-store'); if (q.method !== 'GET' && q.get('X-CBT') !== '1') return r.status(403).json({ error: 'Request refused.' }); next(); });
app.use(express.json({ limit: '1mb' }));

class Fail extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }
const token = q => /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(q.headers.cookie || '')?.[1];
const session = q => { const t = token(q); if (!t) return null; const s = one('SELECT * FROM sessions WHERE token=? AND expires>?', sha(t), Date.now()); if (s && Date.now() - s.seen > 5000) run('UPDATE sessions SET seen=? WHERE token=?', Date.now(), s.token); return s; };
const student = (q, r, next) => { q.s = session(q); if (!q.s || !q.s.student_id) throw new Fail(401, 'Please sign in again.'); next(); };
const admin = (q, r, next) => { q.s = session(q); if (!q.s || q.s.student_id) throw new Fail(401, 'Please sign in again.'); next(); };
const cookie = (r, v, age) => r.append('Set-Cookie', `sid=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${SECURE ? '; Secure' : ''}`);
const str = (v, n = 200) => { if (typeof v !== 'string' || v.length > n) throw new Fail(400, 'Something in the form is not valid.'); return v.trim(); };
const id = v => { const n = Number(v); if (!Number.isSafeInteger(n) || n < 1) throw new Fail(400, 'Not found.'); return n; };

// Students sign in with the register number alone, unless the admin turns passwords on in Settings.
const askPw = () => one("SELECT v FROM settings WHERE k='studentpw'")?.v === '1';
app.post('/api/login', async (q, r) => {
  const isAdmin = q.body?.role === 'admin', who = str(q.body?.id, 60).toUpperCase().replace(/\s+/g, ''), open = !isAdmin && !askPw(), pw = open ? '' : str(q.body?.password);
  const k = (isAdmin ? 'a:' : 's:') + who, f = fails.get(k);
  if (f && f.n >= 8 && Date.now() - f.at < 120e3) throw new Fail(429, 'Too many wrong tries. Wait 2 minutes and try again.');
  const s = isAdmin ? (who === 'ADMIN' ? { id: null, pw: one("SELECT v FROM settings WHERE k='admin'").v } : null) : one('SELECT * FROM students WHERE roll=?', who);
  if (open ? !s : !await check(isAdmin ? pw : pw.toUpperCase(), s?.pw)) {
    if (fails.size > 5000) fails.clear();
    fails.set(k, { n: f && Date.now() - f.at < 120e3 ? f.n + 1 : 1, at: Date.now() });
    throw new Fail(401, open ? 'This register number is not in the list. Check it and try again.' : `${isAdmin ? 'Admin ID' : 'Register number'} or password is wrong.`);
  }
  fails.delete(k);
  if (!isAdmin) {
    if (s.off) throw new Fail(403, 'Your login is suspended. Please speak to your college.');
    const old = one('SELECT * FROM sessions WHERE student_id=? AND expires>? ORDER BY seen DESC', s.id, Date.now()), mine = token(q);
    if (old && Date.now() - old.seen < LIVE && !(mine && sha(mine) === old.token)) throw new Fail(409, 'You are already signed in on another computer. If that computer has stopped, wait 1 minute or ask the invigilator to unlock your login.');
    run('DELETE FROM sessions WHERE student_id=?', s.id);
    run('UPDATE students SET last=? WHERE id=?', Date.now(), s.id);
  }
  const t = crypto.randomBytes(32).toString('hex');
  run('INSERT INTO sessions VALUES(?,?,?,?)', sha(t), isAdmin ? null : s.id, Date.now(), Date.now() + DAY);
  cookie(r, t, DAY / 1000); r.json({ ok: 1 });
});
app.post('/api/logout', (q, r) => { const t = token(q); if (t) run('DELETE FROM sessions WHERE token=?', sha(t)); cookie(r, '', 0); r.json({ ok: 1 }); });
app.get('/api/me', (q, r) => {
  const s = session(q);
  if (!s) return r.json({ role: null, askpw: askPw() });
  if (!s.student_id) return r.json({ role: 'admin' });
  r.json({ role: 'student', ...one('SELECT roll,name,cls,batch,section FROM students WHERE id=?', s.student_id) });
});

/* ---------- shared helpers ---------- */
const questions = t => all('SELECT * FROM questions WHERE test_id=? ORDER BY pos', t).map(q => ({ ...q, options: JSON.parse(q.options), oimages: JSON.parse(q.oimages) }));
const testOf = v => { const t = one('SELECT * FROM tests WHERE id=?', id(v)); if (!t) throw new Fail(404, 'Test not found.'); return t; };
// Every attempt of a test, with answers as arrays in question order.
function attempts(t, qs) {
  const idx = new Map(qs.map((q, i) => [q.id, i])), m = new Map();
  for (const a of all('SELECT * FROM attempts WHERE test_id=?', t.id)) m.set(a.id, { id: a.id, student: a.student_id, started: a.started, ends: a.ends, submitted: a.submitted, auto: a.auto, away: a.away, ans: Array(qs.length).fill(null), t: Array(qs.length).fill(0), seen: Array(qs.length).fill(0), rev: Array(qs.length).fill(0) });
  for (const x of all('SELECT x.* FROM answers x JOIN attempts a ON a.id=x.attempt_id WHERE a.test_id=?', t.id)) { const a = m.get(x.attempt_id), i = idx.get(x.q_id); a.ans[i] = x.ans; a.t[i] = x.secs; a.seen[i] = x.seen; a.rev[i] = x.rev; }
  return [...m.values()];
}
const ranks = new Map(); // finished rank lists, kept until a result or key changes
function ranked(t) {
  let v = ranks.get(t.id);
  if (!v) { const qs = questions(t.id); v = { qs, rows: Score.rank(attempts(t, qs).filter(a => a.submitted).map(a => ({ at: a, r: Score.sum(a, qs, { c: t.mc, w: t.mw }) }))) }; ranks.set(t.id, v); }
  return v;
}

// One line of a student's report: marks in total and by subject. With "deep" it also has every chapter.
function scoreOf(t, sid, deep) {
  const v = ranked(t), s = v.rows.find(x => x.at.student === sid); if (!s) return null;
  const mk = { c: t.mc, w: t.mw }, part = f => Score.sum(s.at, v.qs, mk, f), subs = [...new Set(v.qs.map(q => q.subject))];
  return {
    m: s.r.m, max: v.qs.length * t.mc, rank: s.rank, of: v.rows.length, acc: s.r.acc, c: s.r.c, w: s.r.w, b: s.r.s + s.r.n, t: s.r.t,
    subs: subs.map(k => { const x = part(q => q.subject === k); return { name: k, m: x.m, max: x.N * t.mc }; }),
    chapters: deep ? [...new Set(v.qs.map(q => q.subject + '\n' + q.chapter))].map(k => { const [su, ch] = k.split('\n'), x = part(q => q.subject === su && q.chapter === ch); return { su, ch, c: x.c, a: x.a, n: x.N }; }) : undefined
  };
}

/* ---------- student ---------- */
const GRACE = 10e3; // answers already on their way when time ends are still accepted
const LEAVES = 3; // the test is submitted when a student leaves it this many times
// auto: 0 = the student submitted, 1 = time was over, 2 = left the test too many times, 3 = the college stopped the test
const finish = (a, auto) => { run('UPDATE attempts SET submitted=?, auto=? WHERE id=? AND submitted IS NULL', Math.min(Date.now(), a.ends), Number(auto), a.id); ranks.delete(a.test_id); };
setInterval(() => { for (const a of all('SELECT * FROM attempts WHERE submitted IS NULL AND ends<?', Date.now() - GRACE)) finish(a, 1); run('DELETE FROM sessions WHERE expires<?', Date.now()); }, 3000).unref();
const mine = q => { const a = one('SELECT * FROM attempts WHERE id=? AND student_id=?', id(q.body?.attempt), q.s.student_id); if (!a) throw new Fail(404, 'Attempt not found.'); return a; };

// A test is finished when nobody is writing and either every student (suspended logins are not counted) has submitted, or the last date has passed.
// Until then students see their own analytics, but not their rank. When students write at different times, the right answers and solutions also wait.
const writing = t => one('SELECT count(*) n FROM attempts WHERE test_id=? AND submitted IS NULL AND ends>?', t.id, Date.now()).n;
const progress = t => ({ total: one('SELECT count(*) n FROM students WHERE off=0').n, done: one('SELECT count(*) n FROM attempts a JOIN students s ON s.id=a.student_id WHERE a.test_id=? AND a.submitted IS NOT NULL AND s.off=0', t.id).n });
const finished = t => { if (writing(t)) return false; if (Date.now() >= t.closes) return true; const p = progress(t); return p.done >= p.total; };
const waiting = t => finished(t) ? null : { ...progress(t), closes: t.closes, answers: !!t.own };
// A student whose test ended for leaving it may be let in again, so that result stays closed until the test is finished.
const held = (auto, t) => auto === 2 && !finished(t);
// The student's own result without the right answers: only the answers they got right are recognisable.
const hideKeys = (qs, at) => qs.map((q, i) => ({ ...q, key: q.key === 'BONUS' ? q.key : Score.stat(at, q, i) === 'c' ? at.ans[i] : '?', solution: '', solimage: '' }));
app.get('/api/s/home', student, (q, r) => {
  const now = Date.now(), mark = t => { if (!t.sub || !t.published || held(t.auto, t)) return { score: null }; const wait = waiting(t), score = scoreOf(t, q.s.student_id); return { wait, score: wait && score ? { ...score, rank: null } : score }; };
  r.json({ now, tests: all('SELECT t.*, (SELECT count(*) FROM questions WHERE test_id=t.id) n, a.id aid, a.submitted sub, a.auto, a.ends FROM tests t LEFT JOIN attempts a ON a.test_id=t.id AND a.student_id=? ORDER BY t.opens DESC', q.s.student_id).filter(t => t.n && t.opens && (t.active || t.aid)).map(t => ({
    id: t.id, own: t.own, ...mark(t), taken: t.sub, name: t.name, minutes: t.minutes, opens: t.opens, closes: t.closes, n: t.n, mc: t.mc, mw: t.mw,
    state: t.aid ? (t.sub ? (t.published && !held(t.auto, t) ? 'result' : 'submitted') : 'running') : now < t.opens ? 'upcoming' : now >= t.closes ? 'closed' : 'open',
    sections: all('SELECT subject, sum(type=\'MCQ\') mcq, sum(type=\'NUM\') num FROM questions WHERE test_id=? GROUP BY subject ORDER BY min(pos)', t.id)
  })) });
});
app.post('/api/s/start', student, (q, r) => {
  const t = testOf(q.body?.test), now = Date.now(), sid = q.s.student_id;
  let a = one('SELECT * FROM attempts WHERE test_id=? AND student_id=?', t.id, sid);
  if (!a) {
    if (!t.active) throw new Fail(403, 'This test is not published yet.');
    if (!t.opens || now < t.opens) throw new Fail(403, 'This test has not opened yet.');
    if (now >= t.closes) throw new Fail(403, 'This test is over.');
    if (!one('SELECT 1 FROM questions WHERE test_id=?', t.id)) throw new Fail(403, 'This test has no questions yet.');
    run('INSERT INTO attempts(test_id,student_id,started,ends) VALUES(?,?,?,?)', t.id, sid, now, t.own ? now + t.minutes * 60e3 : t.closes);
    a = one('SELECT * FROM attempts WHERE test_id=? AND student_id=?', t.id, sid);
  }
  if (a.submitted) throw new Fail(409, 'You have already submitted this test.');
  let qs = questions(t.id);
  if (t.shuffle) { // same order every time for this student; subjects and question types stay together
    const subs = [...new Set(qs.map(x => x.subject))], w = new Map(qs.map(x => [x.id, sha(a.id + ':' + x.id)]));
    qs.sort((x, y) => subs.indexOf(x.subject) - subs.indexOf(y.subject) || x.type.localeCompare(y.type) || (w.get(x.id) < w.get(y.id) ? -1 : 1));
  }
  // The key, solution, chapter and concept are never sent during the test.
  r.json({ attempt: a.id, away: a.away, leaves: LEAVES, ends: a.ends, now: Date.now(), test: { id: t.id, name: t.name, mc: t.mc, mw: t.mw }, questions: qs.map(x => ({ id: x.id, subject: x.subject, type: x.type, text: x.text, options: x.options, image: x.image, oimages: x.oimages })), answers: all('SELECT q_id q, ans a, secs t, seen, rev, at FROM answers WHERE attempt_id=?', a.id) });
});
const upsert = 'INSERT INTO answers VALUES(?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET ans=excluded.ans, secs=max(secs,excluded.secs), seen=max(seen,excluded.seen), rev=excluded.rev, at=excluded.at';
app.post('/api/s/save', student, (q, r) => {
  const a = mine(q), now = Date.now(), items = q.body.items;
  if (a.submitted || now > a.ends + GRACE) { if (!a.submitted) finish(a, 1); return r.json({ over: 1, left: a.auto === 2 }); }
  if (!Array.isArray(items) || items.length > 300) throw new Fail(400, 'Answers could not be read.');
  const max = Math.ceil((now - a.started) / 1000) + 5;
  if (items.length) tx(() => {
    for (const x of items) {
      const qu = one('SELECT type FROM questions WHERE id=? AND test_id=?', id(x.q), a.test_id);
      const v = x.a == null || x.a === '' ? null : String(x.a);
      if (!qu || (v !== null && !(qu.type === 'MCQ' ? /^[A-D]$/ : /^[-.\d]{1,20}$/).test(v))) throw new Fail(400, 'An answer is not valid.');
      run(upsert, a.id, x.q, v, Math.max(0, Math.min(max, Math.round(Number(x.t) || 0))), x.seen ? 1 : 0, x.rev ? 1 : 0, now);
    }
  });
  const away = Math.min(20, Math.max(0, Math.trunc(Number(q.body.away)) || 0)); if (away) run('UPDATE attempts SET away=away+? WHERE id=?', away, a.id);
  if (away && a.away + away >= LEAVES) { finish(a, 2); log(`Test ended after leaving it ${a.away + away} times: ${one('SELECT roll FROM students WHERE id=?', a.student_id).roll}`); return r.json({ over: 1, left: true }); }
  r.json({ ends: a.ends, now });
});
app.post('/api/s/submit', student, (q, r) => { const a = mine(q); if (!a.submitted) finish(a, Date.now() > a.ends - 2000); r.json({ ok: 1 }); });
app.get('/api/s/result/:test', student, (q, r) => {
  const t = testOf(q.params.test);
  if (!t.published) throw new Fail(403, 'The result is not published yet.');
  const v = ranked(t), s = v.rows.find(x => x.at.student === q.s.student_id);
  if (!s) throw new Fail(404, 'There is no result for you in this test.');
  if (held(s.at.auto, t)) throw new Fail(403, 'Your test ended because you left it. The result opens when everyone has finished.');
  const wait = waiting(t);
  r.json({ cls: v.cls ??= Score.perQuestion(v.rows.map(x => x.at), v.qs), test: t, questions: wait?.answers ? hideKeys(v.qs, s.at) : v.qs, at: s.at, rank: wait ? null : s.rank, pc: wait ? null : s.pc, of: v.rows.length, wait });
});
app.get('/img/:test/:file', (q, r) => {
  const s = session(q), t = id(q.params.test), f = q.params.file;
  if (!s) throw new Fail(401, 'Please sign in again.');
  if (s.student_id) {
    const a = one('SELECT a.submitted, a.auto, t.id, t.published, t.own, t.closes FROM attempts a JOIN tests t ON t.id=a.test_id WHERE a.test_id=? AND a.student_id=?', t, s.student_id), result = a?.submitted && a.published && !held(a.auto, a) && !(a.own && !finished(a));
    const ok = a && (one('SELECT 1 FROM questions WHERE test_id=? AND (image=? OR EXISTS(SELECT 1 FROM json_each(oimages) WHERE value=?))', t, f, f) || (result && one('SELECT 1 FROM questions WHERE test_id=? AND solimage=?', t, f)));
    if (!ok) throw new Fail(404, 'Not found.');
  }
  r.set('Cache-Control', 'private, max-age=3600');
  r.sendFile(path.basename(f), { root: path.join(IMG, String(t)), dotfiles: 'deny' }, e => { if (e && !r.headersSent) r.status(404).end(); });
});

/* ---------- admin ---------- */
const up = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10e6, files: 200 } });
const xlsx = (r, name, buf) => { r.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}"` }); r.send(buf); };
// The one address students on the same network should use. Virtual network cards are left out.
const VIRTUAL = /virtual|vbox|vmware|vethernet|hyper-v|wsl|docker|loopback|tailscale|zerotier/i, VMAC = /^(0a:00:27|08:00:27|00:50:56|00:0c:29|00:05:69|00:15:5d)/i;
const lanAddress = () => new Promise(done => {
  const list = Object.entries(os.networkInterfaces()).flatMap(([name, a]) => a.filter(x => x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.')).map(x => ({ name, ip: x.address, mac: x.mac })));
  const real = list.filter(x => !VIRTUAL.test(x.name) && !VMAC.test(x.mac)), best = (real[0] || list[0])?.ip;
  const end = ip => done(ip ? `http://${ip}:${PORT}` : null), s = dgram.createSocket('udp4');
  s.on('error', () => { s.close(); end(best); }); // no route out, as in a lab without internet
  s.connect(53, '8.8.8.8', () => { const ip = s.address().address; s.close(); end(real.some(x => x.ip === ip) ? ip : best); }); // asks Windows which card it uses; nothing is sent
});
app.get('/api/a/home', admin, async (q, r) => r.json({
  askpw: askPw(), now: Date.now(), today: one('SELECT count(*) n FROM attempts WHERE started>=?', new Date().setHours(0, 0, 0, 0)).n, students: one('SELECT count(*) n FROM students').n, nopw: one('SELECT count(*) n FROM students WHERE pw IS NULL').n,
  tests: all('SELECT t.*, (SELECT count(*) FROM questions WHERE test_id=t.id) n, (SELECT count(*) FROM attempts WHERE test_id=t.id) tries, (SELECT count(*) FROM attempts WHERE test_id=t.id AND submitted IS NOT NULL) done, (SELECT count(*) FROM attempts WHERE test_id=t.id AND submitted IS NULL) writing FROM tests t ORDER BY t.opens DESC, t.id DESC').map(t => {
    const dir = path.join(IMG, String(t.id)), have = new Set(fs.existsSync(dir) ? fs.readdirSync(dir) : []);
    const want = new Set(all('SELECT image,solimage,oimages FROM questions WHERE test_id=?', t.id).flatMap(x => [x.image, x.solimage, ...JSON.parse(x.oimages)]).filter(Boolean));
    const by = all("SELECT subject, count(*) n, sum(type='NUM') num FROM questions WHERE test_id=? GROUP BY subject ORDER BY min(pos)", t.id);
    return { ...t, by, missing: [...want].filter(x => !have.has(x)) };
  }),
  address: SECURE ? `https://${q.get('host')}` : await lanAddress(), online: SECURE
}));
app.get('/api/a/template/:what', admin, async (q, r) => q.params.what === 'students'
  ? xlsx(r, 'students-template.xlsx', await X.book('Students', X.SH, [['Sample Student', 'JE27001', '12', 'Star', 'A']], [28, 16, 10, 14, 10]))
  : xlsx(r, 'questions-template.xlsx', await X.book('Questions', X.QH, [
    [1, 'Physics', 'MCQ', 'A body starts from rest with acceleration $2\\,m/s^2$. Its speed after 3 s is', '$6\\,m/s$', '$3\\,m/s$', '$9\\,m/s$', '$2\\,m/s$', 'A', '$v = u + at = 0 + 2 \\times 3 = 6\\,m/s$', 'Kinematics', 'Equations of motion', 'Easy', '', ''],
    [2, 'Physics', 'Numerical', 'Find the value of $\\frac{25}{2}$.', '', '', '', '', '12.4 to 12.6', '25/2 = 12.5', 'Kinematics', 'Calculation', 'Easy', '', '']], X.QW)));
app.post('/api/a/students', admin, up.single('file'), async (q, r) => {
  if (!q.file) throw new Fail(400, 'Choose an Excel file.');
  const { list, errors } = await X.readStudents(q.file.buffer).catch(e => { throw new Fail(400, e.message); });
  if (errors.length) throw new Fail(400, 'Nothing was uploaded. Correct these rows and try again.', errors.slice(0, 50));
  let added = 0, updated = 0;
  tx(() => list.forEach(s => { if (one('SELECT 1 FROM students WHERE roll=?', s.roll)) { run('UPDATE students SET name=?,cls=?,batch=?,section=? WHERE roll=?', s.name, s.cls, s.batch, s.section, s.roll); updated++; } else { run('INSERT INTO students(roll,name,cls,batch,section) VALUES(?,?,?,?,?)', s.roll, s.name, s.cls, s.batch, s.section); added++; } }));
  log(`Students uploaded: ${added} added, ${updated} updated`); r.json({ added, updated });
});
// Passwords are stored only as hashes, so they can be shown once, at the moment they are made.
app.post('/api/a/passwords', admin, async (q, r) => {
  const list = q.body?.student ? all('SELECT * FROM students WHERE id=?', id(q.body.student)) : q.body?.all === true ? all('SELECT * FROM students ORDER BY roll') : all('SELECT * FROM students WHERE pw IS NULL ORDER BY roll');
  const out = await Promise.all(list.map(async s => { const password = newPw(); return { id: s.id, roll: s.roll, name: s.name, cls: s.cls, batch: s.batch, section: s.section, password, h: await hash(password) }; }));
  tx(() => out.forEach(s => { run('UPDATE students SET pw=? WHERE id=?', s.h, s.id); if (!q.body?.student) run('DELETE FROM sessions WHERE student_id=?', s.id); }));
  out.forEach(s => { delete s.h; fails.delete('s:' + s.roll); });
  log(`Passwords made for ${out.length} students`); r.json(out);
});
app.post('/api/a/unlock', admin, (q, r) => { const s = one('SELECT * FROM students WHERE id=?', id(q.body?.student)); if (!s) throw new Fail(404, 'Student not found.'); run('DELETE FROM sessions WHERE student_id=?', s.id); fails.delete('s:' + s.roll); log('Login unlocked: ' + s.roll); r.json({ ok: 1 }); });
app.get('/api/a/students', admin, (q, r) => r.json(all('SELECT id,roll,name,cls,batch,section, pw IS NOT NULL haspw, last, off, EXISTS(SELECT 1 FROM attempts WHERE student_id=students.id) wrote, (SELECT count(*) FROM attempts WHERE student_id=students.id AND submitted IS NOT NULL) tests FROM students ORDER BY roll')));
app.get('/api/a/students/:id', admin, (q, r) => { // one student with every test they started
  const s = one('SELECT id,roll,name,cls,batch,section, pw IS NOT NULL haspw, last, off FROM students WHERE id=?', id(q.params.id)); if (!s) throw new Fail(404, 'Student not found.');
  const tests = all('SELECT t.*, a.id attempt, a.started, a.submitted FROM attempts a JOIN tests t ON t.id=a.test_id WHERE a.student_id=? ORDER BY a.started DESC', s.id).map(t => ({ id: t.id, name: t.name, attempt: t.attempt, started: t.started, opens: t.opens, submitted: t.submitted, score: t.submitted ? scoreOf(t, s.id, true) : null }));
  r.json({ ...s, wrote: tests.length > 0, tests });
});
app.get('/api/a/results', admin, (q, r) => r.json(all('SELECT t.*, (SELECT count(*) FROM attempts WHERE test_id=t.id AND submitted IS NULL) writing FROM tests t WHERE EXISTS(SELECT 1 FROM attempts WHERE test_id=t.id) ORDER BY t.opens DESC, t.id DESC').map(t => { // every test that was conducted
  const v = ranked(t), n = v.rows.length, top = v.rows[0];
  return { id: t.id, name: t.name, opens: t.opens, minutes: t.minutes, n: v.qs.length, max: v.qs.length * t.mc, wrote: n, writing: t.writing, avg: n ? v.rows.reduce((a, x) => a + x.r.m, 0) / n : null, top: top ? { m: top.r.m, name: one('SELECT name FROM students WHERE id=?', top.at.student).name } : null };
})));
app.post('/api/a/studentpw', admin, (q, r) => { const on = q.body?.on === true; run("INSERT INTO settings VALUES('studentpw',?) ON CONFLICT DO UPDATE SET v=excluded.v", on ? '1' : '0'); log(`Student passwords ${on ? 'on' : 'off'}`); r.json({ ok: 1 }); });
app.post('/api/a/students/:id/suspend', admin, (q, r) => {
  const s = one('SELECT id,roll FROM students WHERE id=?', id(q.params.id)), on = q.body?.on ? 1 : 0; if (!s) throw new Fail(404, 'Student not found.');
  run('UPDATE students SET off=? WHERE id=?', on, s.id); if (on) run('DELETE FROM sessions WHERE student_id=?', s.id); log(`Login ${on ? 'suspended' : 'allowed again'}: ${s.roll}`); r.json({ ok: 1 });
});
const person = b => { const s = { name: str(b?.name, 120), roll: str(b?.roll, 40).toUpperCase().replace(/\s+/g, ''), cls: str(b?.cls ?? '', 40), batch: str(b?.batch ?? '', 60), section: str(b?.section ?? '', 40) }; if (!s.name || !s.roll) throw new Fail(400, 'Enter the name and the register number.'); return s; };
const taken = (roll, self) => { const o = one('SELECT id,name FROM students WHERE roll=?', roll); if (o && o.id !== self) throw new Fail(409, `Register number ${roll} already belongs to ${o.name}.`); };
app.post('/api/a/student', admin, (q, r) => { const s = person(q.body); taken(s.roll); const x = run('INSERT INTO students(roll,name,cls,batch,section) VALUES(?,?,?,?,?)', s.roll, s.name, s.cls, s.batch, s.section); log('Student added: ' + s.roll); r.json({ id: Number(x.lastInsertRowid) }); });
app.put('/api/a/students/:id', admin, (q, r) => { const i = id(q.params.id), s = person(q.body); taken(s.roll, i); run('UPDATE students SET roll=?,name=?,cls=?,batch=?,section=? WHERE id=?', s.roll, s.name, s.cls, s.batch, s.section, i); log('Student changed: ' + s.roll); r.json({ ok: 1 }); });
app.delete('/api/a/students/:id', admin, (q, r) => { const s = id(q.params.id); if (one('SELECT 1 FROM attempts WHERE student_id=?', s)) throw new Fail(409, 'This student has written a test, so the record is kept.'); run('DELETE FROM students WHERE id=?', s); log('Student deleted: ' + s); r.json({ ok: 1 }); });

const testBody = b => {
  const t = { name: str(b?.name, 120), minutes: Number(b?.minutes ?? 180), opens: Number(b?.opens), mc: Number(b?.mc ?? 4), mw: Number(b?.mw ?? 1), shuffle: b?.shuffle ? 1 : 0, published: b?.published === false ? 0 : 1, active: b?.active === true ? 1 : 0, own: b?.own === true ? 1 : 0 };
  t.closes = t.own ? Number(b?.closes) : t.opens + t.minutes * 60e3; // written together: the end is the start plus the duration
  if (!t.name) throw new Fail(400, 'Enter a test name.');
  if (b?.draft) return { ...t, minutes: 180, opens: 0, closes: 0, mc: 4, mw: 1, own: 0 }; // a question paper without timings yet
  if (!(Number.isInteger(t.minutes) && t.minutes >= 1 && t.minutes <= 600)) throw new Fail(400, 'Duration must be between 1 and 600 minutes.');
  if (!(t.opens > 0)) throw new Fail(400, 'Choose the date and the starting time.');
  if (t.own && !(t.closes > t.opens)) throw new Fail(400, 'The last date and time must be after the opening time.');
  if (t.own && t.closes - t.opens > 60 * 864e5) throw new Fail(400, 'A test can stay open for up to 60 days.');
  if (!(t.mc > 0 && t.mc <= 100 && t.mw >= 0 && t.mw <= 100)) throw new Fail(400, 'Check the marks.');
  return t;
};
app.post('/api/a/tests', admin, (q, r) => {
  const t = testBody(q.body), from = q.body?.from ? testOf(q.body.from) : null; let made;
  if (t.opens && t.closes <= Date.now()) throw new Fail(400, 'This time is already over. Choose a later time.');
  const v = [t.name, t.minutes, t.opens, t.closes, t.mc, t.mw, t.shuffle, t.published, t.opens ? t.active : 0, t.own];
  if (from?.paper) { run('UPDATE tests SET name=?,minutes=?,opens=?,closes=?,mc=?,mw=?,shuffle=?,published=?,active=?,own=?,paper=0 WHERE id=?', ...v, from.id); made = from.id; ranks.delete(made); } // a kept paper becomes the new test
  else tx(() => {
    made = Number(run('INSERT INTO tests(name,minutes,opens,closes,mc,mw,shuffle,published,active,own) VALUES(?,?,?,?,?,?,?,?,?,?)', ...v).lastInsertRowid);
    if (from) { // the paper of another test is copied, with its pictures
      const c = 'no,pos,subject,type,text,options,key,solution,chapter,concept,difficulty,image,solimage,oimages';
      run(`INSERT INTO questions(test_id,${c}) SELECT ?,${c} FROM questions WHERE test_id=? ORDER BY pos`, made, from.id);
      const dir = path.join(IMG, String(from.id)); if (fs.existsSync(dir)) fs.cpSync(dir, path.join(IMG, String(made)), { recursive: true });
    }
  });
  log('Test created: ' + t.name); r.json({ id: made });
});
app.put('/api/a/tests/:id', admin, (q, r) => {
  const o = testOf(q.params.id), t = testBody(q.body);
  if (one('SELECT 1 FROM attempts WHERE test_id=?', o.id)) { // only the last date can still change
    if (t.shuffle !== o.shuffle || t.minutes !== o.minutes || t.opens !== o.opens || t.own !== o.own) throw new Fail(409, 'Students have started this test, so its time cannot change. Use Live view to give a student extra time.');
    if (!t.own) t.closes = o.closes;
  }
  if (t.opens && (t.opens !== o.opens || t.closes !== o.closes) && t.closes <= Date.now()) throw new Fail(400, 'This time is already over. Choose a later time.');
  run('UPDATE tests SET name=?,minutes=?,opens=?,closes=?,mc=?,mw=?,shuffle=?,published=?,own=? WHERE id=?', t.name, t.minutes, t.opens, t.closes, t.mc, t.mw, t.shuffle, t.published, t.own, o.id); ranks.delete(o.id); log('Test changed: ' + t.name); r.json({ ok: 1 });
});
app.post('/api/a/tests/:id/active', admin, (q, r) => { // Publish, or take back
  const t = testOf(q.params.id), on = !!q.body?.on;
  if (on) {
    if (!one('SELECT 1 FROM questions WHERE test_id=?', t.id)) throw new Fail(409, 'Add questions before you publish this test.');
    if (!t.opens) throw new Fail(409, 'Choose the date and starting time first.');
    if (t.closes <= Date.now()) throw new Fail(409, 'The time of this test is already over. Choose a new date and time.');
  } else if (one('SELECT 1 FROM attempts WHERE test_id=?', t.id)) throw new Fail(409, 'Students have started this test, so it cannot be taken back.');
  run('UPDATE tests SET active=? WHERE id=?', on ? 1 : 0, t.id); log(`Test ${on ? 'published' : 'taken back'}: ${t.name}`); r.json({ ok: 1 });
});
// Stops a live test. Nobody can start it any more. With "all", the students who are writing are submitted too.
app.post('/api/a/tests/:id/stop', admin, (q, r) => {
  const t = testOf(q.params.id), now = Date.now(), list = all('SELECT * FROM attempts WHERE test_id=? AND submitted IS NULL', t.id);
  if (!t.active || now < t.opens || (now >= t.closes && !list.length)) throw new Fail(409, 'This test is not live now.');
  tx(() => { if (now < t.closes) run('UPDATE tests SET closes=? WHERE id=?', now, t.id); if (q.body?.all === true) list.forEach(a => finish(a, 3)); });
  log(`Test stopped: ${t.name}${q.body?.all === true ? `, ${list.length} students submitted` : ''}`); r.json({ ended: q.body?.all === true ? list.length : 0 });
});
app.post('/api/a/tests/:id/publish', admin, (q, r) => { const t = testOf(q.params.id); run('UPDATE tests SET published=? WHERE id=?', q.body?.on ? 1 : 0, t.id); log(`Results ${q.body?.on ? 'shown' : 'hidden'}: ${t.name}`); r.json({ ok: 1 }); });
app.delete('/api/a/tests/:id', admin, (q, r) => { const t = testOf(q.params.id); if (q.get('X-Confirm') !== String(t.id)) throw new Fail(400, 'Not confirmed.');
  if (q.query.keep === '1' && one('SELECT 1 FROM questions WHERE test_id=?', t.id)) { // the test and its answers go, the question paper stays
    tx(() => { run('DELETE FROM attempts WHERE test_id=?', t.id); run('UPDATE tests SET paper=1, active=0, own=0, opens=0, closes=0 WHERE id=?', t.id); });
    ranks.delete(t.id); log('Test deleted, questions kept: ' + t.name); return r.json({ kept: 1 });
  }
  run('DELETE FROM tests WHERE id=?', t.id); ranks.delete(t.id); fs.rmSync(path.join(IMG, String(t.id)), { recursive: true, force: true }); log('Test deleted: ' + t.name); r.json({ ok: 1 }); });
app.post('/api/a/tests/:id/questions', admin, up.single('file'), async (q, r) => {
  const t = testOf(q.params.id);
  if (!q.file) throw new Fail(400, 'Choose an Excel file.');
  const add = q.query.mode === 'add', v = await X.readQuestions(q.file.buffer, add ? questions(t.id) : []).catch(e => { throw new Fail(400, e.message); });
  if (v.errors.length) throw new Fail(400, 'Nothing was uploaded. Correct these rows and try again.', v.errors.slice(0, 50));
  if (one('SELECT 1 FROM attempts WHERE test_id=?', t.id)) throw new Fail(409, 'Students have already started this test, so the paper cannot change. You can still correct an answer key.');
  tx(() => { if (!add) run('DELETE FROM questions WHERE test_id=?', t.id); v.list.forEach(x => insert(t.id, x)); order(t.id); });
  ranks.delete(t.id); log(`Questions uploaded: ${v.list.length} for ${t.name}`); r.json({ count: v.list.length, warnings: v.warnings });
});
const insert = (t, x) => run('INSERT INTO questions(test_id,no,pos,subject,type,text,options,key,solution,chapter,concept,difficulty,image,solimage,oimages) VALUES(?,0,1000000,?,?,?,?,?,?,?,?,?,?,?,?)', t, x.subject, x.type, x.text, JSON.stringify(x.options), x.key, x.solution, x.chapter, x.concept, x.difficulty, x.image, x.solimage, JSON.stringify(x.oimages));
// Numbers the paper again: subjects stay together in the order they were first added, and MCQs come before numericals.
function order(t) {
  const l = all('SELECT id,subject,type FROM questions WHERE test_id=? ORDER BY pos,id', t), s = [...new Set(l.map(x => x.subject))];
  l.map((x, i) => ({ ...x, i })).sort((a, b) => s.indexOf(a.subject) - s.indexOf(b.subject) || a.type.localeCompare(b.type) || a.i - b.i).forEach((x, i) => run('UPDATE questions SET pos=?,no=? WHERE id=?', i, i + 1, x.id));
  ranks.delete(t);
}
const locked = t => { if (one('SELECT 1 FROM attempts WHERE test_id=?', t)) throw new Fail(409, 'Students have already started this test, so the paper cannot change. You can still correct an answer key.'); };
const picture = v => { const f = str(v ?? '', 120); if (f && !/^[\p{L}\p{N}_ ()-][\p{L}\p{N}_. ()-]*\.(png|jpe?g|gif|webp)$/iu.test(f)) throw new Fail(400, 'The picture name is not valid.'); return f; };
function typed(b, t, self) { // a question from the typing form
  const o = Array.isArray(b?.options) ? b.options : [], x = { subject: str(b?.subject, 60), type: str(b?.type, 20), text: str(b?.text, 6000), key: str(b?.key ?? '', 60), solution: str(b?.solution ?? '', 8000), chapter: str(b?.chapter, 120), concept: str(b?.concept ?? '', 160), difficulty: str(b?.difficulty ?? '', 20), image: picture(b?.image), solimage: picture(b?.solimage) };
  const oi = Array.isArray(b?.oimages) ? b.oimages : [];
  ['a', 'b', 'c', 'd'].forEach((k, i) => { x[k] = str(o[i] ?? '', 2000); x['i' + k] = picture(oi[i]); });
  const bad = X.checkQuestion(x, X.speller(questions(t).filter(z => z.id !== self)));
  if (bad.length) throw new Fail(400, bad.map(m => m[0].toUpperCase() + m.slice(1)).join(' '));
  return x;
}
app.post('/api/a/tests/:id/question', admin, (q, r) => { const t = testOf(q.params.id); locked(t.id); const x = typed(q.body, t.id); tx(() => { insert(t.id, x); order(t.id); }); log('Question added to ' + t.name); r.json({ ok: 1 }); });
const questionOf = v => { const x = one('SELECT * FROM questions WHERE id=?', id(v)); if (!x) throw new Fail(404, 'Question not found.'); return x; };
app.put('/api/a/questions/:id', admin, (q, r) => {
  const o = questionOf(q.params.id); locked(o.test_id); const x = typed(q.body, o.test_id, o.id);
  tx(() => { run('UPDATE questions SET subject=?,type=?,text=?,options=?,key=?,solution=?,chapter=?,concept=?,difficulty=?,image=?,solimage=?,oimages=? WHERE id=?', x.subject, x.type, x.text, JSON.stringify(x.options), x.key, x.solution, x.chapter, x.concept, x.difficulty, x.image, x.solimage, JSON.stringify(x.oimages), o.id); order(o.test_id); });
  log('Question changed: ' + o.no); r.json({ ok: 1 });
});
app.delete('/api/a/questions/:id', admin, (q, r) => { const o = questionOf(q.params.id); locked(o.test_id); tx(() => { run('DELETE FROM questions WHERE id=?', o.id); order(o.test_id); }); log('Question deleted: ' + o.no); r.json({ ok: 1 }); });
const magic = b => b.subarray(0, 4).toString('hex') === '89504e47' || b.subarray(0, 3).toString('hex') === 'ffd8ff' || b.subarray(0, 4).toString() === 'GIF8' || (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP');
app.post('/api/a/tests/:id/images', admin, up.array('files', 200), (q, r) => {
  const t = testOf(q.params.id), dir = path.join(IMG, String(t.id)), bad = []; let n = 0;
  fs.mkdirSync(dir, { recursive: true });
  for (const f of q.files || []) { const name = path.basename(Buffer.from(f.originalname, 'latin1').toString('utf8')); if (!/^[\p{L}\p{N}_ ()-][\p{L}\p{N}_. ()-]*\.(png|jpe?g|gif|webp)$/iu.test(name) || !magic(f.buffer)) { bad.push(name); continue; } fs.writeFileSync(path.join(dir, name), f.buffer); n++; }
  r.json({ saved: n, bad });
});
app.get('/api/a/tests/:id/data', admin, (q, r) => { const t = testOf(q.params.id), qs = questions(t.id); r.json({ now: Date.now(), test: t, questions: qs, students: all('SELECT id,roll,name,cls,batch,section, pw IS NOT NULL haspw FROM students ORDER BY roll'), attempts: attempts(t, qs) }); });
app.get('/api/a/tests/:id/live', admin, (q, r) => {
  const t = testOf(q.params.id);
  r.json({ now: Date.now(), n: one('SELECT count(*) n FROM questions WHERE test_id=?', t.id).n, rows: all(`SELECT s.id, s.roll, s.name, s.batch, s.section, a.id attempt, a.started, a.ends, a.submitted, a.auto, a.away,
    (SELECT max(seen) FROM sessions WHERE student_id=s.id) seen, (SELECT count(*) FROM answers WHERE attempt_id=a.id AND ans IS NOT NULL) answered
    FROM students s LEFT JOIN attempts a ON a.student_id=s.id AND a.test_id=? ORDER BY s.roll`, t.id) });
});
app.post('/api/a/time', admin, (q, r) => {
  const a = one('SELECT a.*, s.roll FROM attempts a JOIN students s ON s.id=a.student_id WHERE a.id=?', id(q.body?.attempt)), m = Number(q.body?.minutes);
  if (!a) throw new Fail(404, 'Attempt not found.');
  if (!(Number.isInteger(m) && m >= 1 && m <= 180)) throw new Fail(400, 'Enter 1 to 180 minutes.');
  run('UPDATE attempts SET ends=?, submitted=NULL, auto=0, away=CASE WHEN auto=2 THEN 0 ELSE away END WHERE id=?', a.submitted ? Date.now() + m * 60e3 : a.ends + m * 60e3, a.id); ranks.delete(a.test_id);
  log(`${a.submitted ? 'Test reopened' : 'Extra time'}: ${a.roll}, ${m} minutes`); r.json({ ok: 1 });
});
app.put('/api/a/questions/:id/key', admin, (q, r) => {
  const x = questionOf(q.params.id);
  const k = Score.cleanKey(x.type, str(q.body?.key, 60)); if (!k) throw new Fail(400, x.type === 'MCQ' ? 'The key must be A, B, C or D.' : 'The key must be a number, a range such as 12.4 to 12.6, or two answers such as 13 or 15.');
  run('UPDATE questions SET key=? WHERE id=?', k, x.id); ranks.delete(x.test_id); log(`Key changed: question ${x.no}, ${x.key} to ${k}`); r.json({ key: k });
});
app.get('/api/a/tests/:id/results.xlsx', admin, async (q, r) => {
  const t = testOf(q.params.id), v = ranked(t), st = new Map(all('SELECT * FROM students ORDER BY roll').map(s => [s.id, s])), subs = [...new Set(v.qs.map(x => x.subject))], mk = { c: t.mc, w: t.mw };
  const rows = v.rows.map(x => { const s = st.get(x.at.student); st.delete(x.at.student); return [x.rank, s.roll, s.name, s.cls, s.batch, s.section, x.r.m, ...subs.map(k => Score.sum(x.at, v.qs, mk, z => z.subject === k).m), +(x.r.m / (v.qs.length * t.mc) * 100).toFixed(2), x.r.c, x.r.w, x.r.s + x.r.n, Math.round(x.r.t / 60), x.r.acc == null ? '' : +x.r.acc.toFixed(2), +x.pc.toFixed(2)]; });
  for (const s of st.values()) rows.push(['', s.roll, s.name, s.cls, s.batch, s.section, 'No result']);
  xlsx(r, 'results.xlsx', await X.book('Results', ['Rank', 'Register number', 'Name', 'Class', 'Program', 'Section', 'Marks', ...subs, 'Percentage', 'Correct', 'Wrong', 'Blank', 'Time used (minutes)', 'Accuracy %', 'Percentile'], rows, [8, 14, 28]));
});
app.post('/api/a/password', admin, async (q, r) => {
  const n = str(q.body?.next); if (n.length < 10) throw new Fail(400, 'Use at least 10 characters.');
  if (!await check(str(q.body?.now), one("SELECT v FROM settings WHERE k='admin'").v)) throw new Fail(401, 'The present password is wrong.');
  run("UPDATE settings SET v=? WHERE k='admin'", await hash(n)); run('DELETE FROM sessions WHERE student_id IS NULL AND token<>?', q.s.token); log('Admin password changed'); r.json({ ok: 1 });
});
// A backup is one file with everything: the database and, in the table "files", the pictures.
const PICTURE = /^[\p{L}\p{N}_ ()-][\p{L}\p{N}_. ()-]*\.(png|jpe?g|gif|webp)$/iu;
function makeBackup(name) {
  const f = path.join(DATA, name); fs.rmSync(f, { force: true }); db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
  const b = new DatabaseSync(f); b.exec('DELETE FROM sessions; CREATE TABLE files(test INTEGER, name TEXT, data BLOB); BEGIN');
  const add = b.prepare('INSERT INTO files VALUES(?,?,?)');
  for (const t of all('SELECT id FROM tests')) { const dir = path.join(IMG, String(t.id)); if (fs.existsSync(dir)) for (const n of fs.readdirSync(dir)) if (PICTURE.test(n)) add.run(t.id, n, fs.readFileSync(path.join(dir, n))); }
  b.exec('COMMIT'); b.close(); return f;
}
app.get('/api/a/backup', admin, (q, r) => { const f = makeBackup(`download-${Date.now()}.db`); r.download(f, `cbt-backup-${new Date().toISOString().slice(0, 10)}.db`, () => fs.rm(f, () => { })); });
const upBig = multer({ dest: path.join(DATA, 'incoming'), limits: { fileSize: 200e6, files: 1 } });
app.post('/api/a/restore', admin, upBig.single('file'), (q, r) => {
  if (!q.file) throw new Fail(400, 'Choose a backup file.');
  const from = q.file.path; let b;
  try {
    if (q.body?.confirm !== 'yes') throw new Fail(400, 'Not confirmed.');
    if (one('SELECT 1 FROM attempts WHERE submitted IS NULL')) throw new Fail(409, 'A student is writing a test now. Restore after the test is over.');
    const T = ['students', 'tests', 'questions', 'attempts', 'answers'], bad = () => new Fail(400, 'This is not a backup from this portal.');
    const fd = fs.openSync(from), head = Buffer.alloc(16); fs.readSync(fd, head, 0, 16, 0); fs.closeSync(fd); if (head.toString('latin1') !== 'SQLite format 3\0') throw bad();
    let rows, pics = [];
    try {
      b = new DatabaseSync(from); b.exec('PRAGMA trusted_schema=OFF'); if (b.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw 0;
      rows = Object.fromEntries(T.map(t => [t, b.prepare(`SELECT * FROM ${t}`).all()]));
      if (b.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='files'").get()) pics = b.prepare('SELECT test,name,data FROM files').all();
    } catch { throw bad(); }
    makeBackup('before-restore.db');
    tx(() => {
      run('DELETE FROM sessions WHERE student_id IS NOT NULL'); [...T].reverse().forEach(t => db.exec(`DELETE FROM ${t}`));
      for (const t of T) {
        const cols = db.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name).filter(c => !rows[t].length || c in rows[t][0]); // older backups can have fewer columns
        const add = db.prepare(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`); rows[t].forEach(x => add.run(...cols.map(c => x[c])));
      }
    });
    fs.rmSync(IMG, { recursive: true, force: true }); fs.mkdirSync(IMG, { recursive: true }); const ids = new Set(rows.tests.map(t => t.id)); let n = 0;
    for (const p of pics) if (ids.has(p.test) && PICTURE.test(p.name) && magic(Buffer.from(p.data))) { const dir = path.join(IMG, String(p.test)); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, path.basename(p.name)), p.data); n++; }
    ranks.clear(); fails.clear(); log('Backup restored'); r.json({ students: rows.students.length, tests: rows.tests.length, questions: rows.questions.length, pictures: n });
  } finally { try { b?.close(); } catch { /* already closed */ } fs.rmSync(from, { force: true }); }
});

app.use('/api', (q, r) => r.status(404).json({ error: 'Not found.' }));
app.use((e, q, r, next) => {
  if (r.headersSent) return next(e);
  const s = e.status || (e instanceof multer.MulterError ? 400 : 500);
  if (s >= 500) console.error(e);
  r.status(s).json({ error: s >= 500 ? 'The server had a problem. Try again.' : e instanceof multer.MulterError ? 'The file is too large, or there are too many files.' : e.message, rows: e.extra });
});

(async () => {
  if (!fs.existsSync(path.join(WEB, 'index.html'))) { console.error('The frontend is not built. In the frontend folder run: npm ci, then npm run build'); process.exit(1); }
  let first = '';
  if (process.env.ADMIN_PASSWORD || !one("SELECT 1 FROM settings WHERE k='admin'")) {
    const pw = process.env.ADMIN_PASSWORD || (first = newPw() + newPw().slice(0, 4));
    run("INSERT INTO settings VALUES('admin',?) ON CONFLICT DO UPDATE SET v=excluded.v", await hash(pw));
  }
  app.listen(PORT, err => {
    if (err) {
      console.error(err.code === 'EADDRINUSE'
        ? `\nThe portal did not start: port ${PORT} is already in use.\nThe portal may already be running in another window. Close that window, or start on another port.`
        : `\nThe portal did not start: ${err.message}`);
      if (first) console.log(`\n  Admin ID: admin\n  Admin password: ${first}\n  Write this down. It is shown only once.\n`);
      process.exit(1);
    }
    console.log(`\nJEE mock test portal is running.\n\n  Open:  http://localhost:${PORT}`);
    if (first) console.log(`\n  Admin ID: admin\n  Admin password: ${first}\n  Write this down. It is shown only once.\n`);
    console.log('\n  Keep this window open. Press Ctrl + C to stop the portal.\n');
  });
})();
