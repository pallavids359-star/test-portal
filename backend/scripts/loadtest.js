// Runs a private copy of the server on temporary data and sends 300 students through a test.
// Your real data is not touched. Usage: npm run loadtest
const { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const Score = require('../score.mjs'), root = path.join(__dirname, '..'), PORT = 3999, U = `http://localhost:${PORT}`, PW = 'loadtest-password', ROUNDS = 25;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cbt-load-')), lat = {}, bad = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT, DATA_DIR: dir, ADMIN_PASSWORD: PW, HTTPS: '' }, stdio: ['ignore', 'ignore', 'inherit'] });
async function call(name, url, body, ck, o = {}) {
  const f = body instanceof FormData, t = performance.now();
  const r = await fetch(U + '/api' + url, { method: o.method || (body ? 'POST' : 'GET'), headers: { 'X-CBT': '1', cookie: ck || '', ...(body && !f ? { 'Content-Type': 'application/json' } : {}) }, body: body ? f ? body : JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); (lat[name] ??= []).push(performance.now() - t);
  if (!r.ok && !o.expect) bad.push(`${name}: ${r.status} ${j.error}`); if (o.expect && r.status !== o.expect) bad.push(`${name}: expected ${o.expect}, got ${r.status}`);
  return { j, ck: r.headers.get('set-cookie')?.split(';')[0] };
}
const ok = (c, m) => { if (!c) bad.push(m); };
(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(U); break; } catch { await sleep(200); } }
  const file = n => { const f = new FormData(); f.append('file', new Blob([fs.readFileSync(path.join(root, 'samples', n))]), n); return f; };
  const ad = (await call('admin', '/login', { role: 'admin', id: 'admin', password: PW })).ck, now = Date.now();
  await call('admin', '/a/students', file('sample-students.xlsx'), ad);
  const pw = (await call('admin', '/a/passwords', {}, ad)).j, T = (await call('admin', '/a/tests', { name: 'Load test', minutes: 180, opens: now - 1000, closes: now + 36e5, mc: 4, mw: 1, shuffle: true, published: false, active: true }, ad)).j.id;
  await call('admin', `/a/tests/${T}/questions`, file('sample-questions.xlsx'), ad);
  const D0 = (await call('admin', `/a/tests/${T}/data`, null, ad)).j, key = new Map(D0.questions.map(q => [q.id, q]));
  console.log(`${pw.length} students are signing in at the same time...`);
  const S = await Promise.all(pw.map(async p => ({ p, ck: (await call('sign in', '/login', { role: 'student', id: p.roll, password: p.password })).ck, want: new Map() })));
  await Promise.all(S.map(async s => { s.d = (await call('start test', '/s/start', { test: T }, s.ck)).j; }));
  ok(S[0].d.questions.every(q => Object.keys(q).sort().join() === 'id,image,oimages,options,subject,text,type'), 'The key or solution was sent to a student during the test');
  console.log(`They are answering. Each student saves ${ROUNDS} times, about once a second (a real student saves far less often)...`);
  await Promise.all(S.map(async (s, i) => { await sleep(Math.random() * 1000); for (let k = 0; k < ROUNDS; k++) { const q = s.d.questions[(k * 3 + i) % 75], x = key.get(q.id), right = Math.random() < .55; const a = q.type === 'MCQ' ? right ? x.key : 'ABCD'[Math.floor(Math.random() * 4)] : right ? x.key : '999'; await call('save answer', '/s/save', { attempt: s.d.attempt, items: [{ q: q.id, a, t: 10 + k, seen: 1, rev: 0 }] }, s.ck); s.want.set(q.id, a); await sleep(700 + Math.random() * 600); } }));
  // Security and rules
  const a = S[0], b = S[1];
  await call('checks', '/a/home', null, a.ck, { expect: 401 });
  await call('checks', '/s/save', { attempt: b.d.attempt, items: [] }, a.ck, { expect: 404 });
  await call('checks', '/login', { role: 'student', id: a.p.roll, password: a.p.password }, '', { expect: 409 });
  await call('checks', '/login', { role: 'student', id: 'NOT-IN-LIST' }, '', { expect: 401 });
  await call('checks', '/a/studentpw', { on: true }, ad);
  await call('checks', '/login', { role: 'student', id: a.p.roll, password: 'WRONG' }, '', { expect: 401 });
  await call('checks', '/a/studentpw', { on: false }, ad);
  await call('checks', `/a/tests/${T}/questions`, file('sample-questions.xlsx'), ad, { expect: 409 });
  await call('checks', '/s/result/' + T, null, a.ck, { expect: 403 });
  console.log('Everyone is submitting at the same time...');
  await Promise.all(S.map(s => call('submit', '/s/submit', { attempt: s.d.attempt }, s.ck)));
  ok((await call('checks', '/s/save', { attempt: a.d.attempt, items: [{ q: a.d.questions[0].id, a: 'A' }] }, a.ck)).j.over === 1, 'An answer was accepted after submitting');
  await call('admin', `/a/tests/${T}/publish`, { on: true }, ad);
  const D = (await call('admin', `/a/tests/${T}/data`, null, ad)).j, by = new Map(D.attempts.map(x => [x.id, x])); let lost = 0, wrong = 0;
  await Promise.all(S.map(async s => {
    const at = by.get(s.d.attempt); let m = 0; D.questions.forEach((q, i) => { const w = s.want.get(q.id) ?? null; if (at.ans[i] !== w) lost++; if (w !== null) m += w === q.key ? 4 : -1; });
    const r = (await call('open result', '/s/result/' + T, null, s.ck)).j; if (Score.sum(r.at, r.questions, { c: 4, w: 1 }).m !== m) wrong++;
  }));
  const p = (x, k) => x.sort((a, b) => a - b)[Math.min(x.length - 1, Math.floor(x.length * k))].toFixed(0).padStart(6);
  console.log('\nStep          Requests   Typical ms   95% under ms   Slowest ms'); for (const [k, x] of Object.entries(lat)) if (!['admin', 'checks'].includes(k)) console.log(k.padEnd(14), String(x.length).padStart(7), '    ', p(x, .5), '       ', p(x, .95), '     ', p(x, 1));
  console.log(`\nAnswers checked: ${S.length * ROUNDS}. Lost or changed: ${lost}. Wrong totals: ${wrong}. Failed requests or checks: ${bad.length}`); bad.slice(0, 10).forEach(x => console.log('  ' + x));
  const good = !lost && !wrong && !bad.length; console.log(good ? 'PASSED' : 'FAILED'); srv.kill(); srv.on('exit', () => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(good ? 0 : 1); });
})().catch(e => { console.error(e); srv.kill(); process.exit(1); });
