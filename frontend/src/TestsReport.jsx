// The "Tests report" table: one row for each test of a student. Select a row for the full report.
import { Marks, Pct, RowTable, day, mn, tm } from './ui.jsx';

export const short = s => ({ physics: 'Phys', chemistry: 'Chem', mathematics: 'Maths', maths: 'Maths', biology: 'Biol' })[s.toLowerCase()] || s;
export const subjectsOf = tests => [...new Set(tests.flatMap(t => t.score?.subs.map(s => s.name) || []))];
export default function TestsReport({ tests, open }) {
  const subs = subjectsOf(tests);
  return <RowTable head={['Test', 'Date', ...subs.map(short), 'Marks', '%', 'Rank', 'Correct', 'Wrong', 'Blank', 'Time used']} rows={tests.map(t => {
    const s = t.score, date = <span className="soft">{day(t.opens || t.started)}</span>;
    return {
      key: t.id, open: s && !t.shut && (() => open(t)), label: t.name, cells: s
        ? [<b>{t.name}</b>, date, ...subs.map(k => { const x = s.subs.find(y => y.name === k); return x ? <Marks m={x.m} max={x.max} /> : '–'; }), <b><Marks m={s.m} max={s.max} /></b>, <Pct v={s.m / s.max * 100} />, s.rank == null ? <span className="soft" title="When all students have finished">Later</span> : <>{s.rank}<span className="soft">/{s.of}</span></>, <span className="cg">{s.c}</span>, <span className="cr">{s.w}</span>, <span className="cb">{s.b}</span>, tm(s.t)]
        : [<b>{t.name}</b>, date, ...subs.map(() => '–'), <span className="soft">{t.waiting || 'Writing now'}</span>, '–', '–', '–', '–', '–', '–']
    };
  })} />;
}
