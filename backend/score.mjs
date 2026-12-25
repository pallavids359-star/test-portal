// Marking and ranking rules. The server and the browser both use this file, so marks always agree.
const has = a => a !== null && a !== undefined && a !== '';
// Key formats. MCQ: "B", or "B,D" when two options are accepted. Numerical: "12.5", "12.4 to 12.6", or "13 or 15" when two answers are accepted.
// "BONUS" gives full marks to everyone who wrote the test.
function isRight(q, a) {
  if (q.type === 'MCQ') return q.key.split(',').includes(a);
  const x = Number(a);
  if (!Number.isFinite(x)) return false;
  return q.key.split(' or ').some(k => { const r = k.split(' to ').map(Number); return r.length === 2 ? x >= r[0] - 1e-9 && x <= r[1] + 1e-9 : Math.abs(x - r[0]) < 1e-9; });
}
// Returns a clean key, or null when it is not valid.
function cleanKey(type, raw) {
  const s = String(raw ?? '').trim().toUpperCase().replace(/−/g, '-');
  if (s === 'BONUS') return s;
  if (type === 'MCQ') {
    const p = [...new Set(s.split(/[,/\s]+/).filter(Boolean).map(x => x.replace(/[().]/g, '')).map(x => ({ 1: 'A', 2: 'B', 3: 'C', 4: 'D' })[x] || x))].sort();
    return p.length && p.every(x => /^[A-D]$/.test(x)) ? p.join(',') : null;
  }
  const parts = s.split(/\s*,\s*|\s+OR\s+/).map(k => {
    const p = k.split(/\s+TO\s+/).map(x => x.trim());
    if (p.length > 2 || !p.every(x => /^[+-]?(\d+\.?\d*|\.\d+)$/.test(x))) return null;
    const n = p.map(Number);
    return n.length === 2 ? (n[0] <= n[1] ? n.join(' to ') : null) : String(n[0]);
  });
  return parts.length && !parts.includes(null) ? [...new Set(parts)].join(' or ') : null;
}
// c = correct, w = wrong, s = seen but skipped, n = never opened. at.ans etc. are arrays in question order.
const stat = (at, q, i) => q.key === 'BONUS' ? 'c' : has(at.ans[i]) ? (isRight(q, at.ans[i]) ? 'c' : 'w') : at.seen[i] ? 's' : 'n';
function sum(at, qs, mk, pick) {
  const r = { c: 0, w: 0, s: 0, n: 0, m: 0, t: 0, N: 0 };
  qs.forEach((q, i) => {
    if (pick && !pick(q)) return;
    const k = stat(at, q, i);
    r[k]++; r.N++; r.t += at.t[i] || 0;
    r.m += k === 'c' ? mk.c : k === 'w' ? -mk.w : 0;
  });
  r.a = r.c + r.w; r.acc = r.a ? r.c / r.a * 100 : null;
  return r;
}
// Higher marks first. When marks are equal, fewer wrong answers ranks higher. Still equal: same rank.
function rank(rows) {
  rows.sort((a, b) => b.r.m - a.r.m || a.r.w - b.r.w);
  rows.forEach((s, i) => { const p = rows[i - 1]; s.rank = i && p.r.m === s.r.m && p.r.w === s.r.w ? p.rank : i + 1; });
  rows.forEach(s => { s.pc = rows.filter(x => x.r.m <= s.r.m).length / rows.length * 100; });
  return rows;
}
// How the whole class did on each question: percent who got it right, and average seconds. "ats" are the submitted attempts.
const perQuestion = (ats, qs) => qs.map((q, i) => ({ right: ats.length ? ats.filter(a => stat(a, q, i) === 'c').length / ats.length * 100 : 0, avg: ats.length ? ats.reduce((s, a) => s + (a.t[i] || 0), 0) / ats.length : 0 }));
export { perQuestion, has, isRight, cleanKey, stat, sum, rank };
