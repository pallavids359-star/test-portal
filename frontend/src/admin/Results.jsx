import { go } from '../route.js';
import { Bars, Card, PageHead, Table, mn, pct, tm } from '../ui.jsx';
import { byAccuracy, chapters } from '../results.js';
import Podium from './Podium.jsx';
import ShowResults from './ShowResults.jsx';

const average = x => x.length ? x.reduce((a, s) => a + s.r.m, 0) / x.length : 0;
export default function Results({ home, test, data, pick, refresh, loading }) {
  if (loading) return <p className="m">Loading…</p>;
  if (!data?.rows.length) return <><PageHead title="Results">{home.tests.length > 1 && pick}</PageHead><section className="card"><h2>No results yet</h2><p className="m">Results appear here when students submit a test.</p></section></>;
  const { rows, students, questions } = data, max = questions.length * test.mc, total = {};
  rows.forEach(s => chapters(s.at, questions, test).forEach(c => { const y = total[c.su + '\n' + c.ch] ??= { ch: c.ch, c: 0, a: 0 }; y.c += c.c; y.a += c.a; }));
  const weak = Object.values(total).filter(c => c.a).map(c => ({ ...c, acc: c.c / c.a * 100 })).sort(byAccuracy).slice(0, 3), programs = [...new Set(rows.map(s => s.batch))].sort();
  return <><PageHead title="Results" text={test.name}>{home.tests.length > 1 && pick}<a className="b p" href={`/api/a/tests/${test.id}/results.xlsx`}>Download Excel</a></PageHead>
    <Podium rows={rows} name={test.name} />
    <section className="card nums">{[[rows.length, 'Wrote the test'], [students.filter(s => !s.at).length, 'Did not write'], [mn(average(rows).toFixed(0)), 'Average marks']].map(([n, t]) => <div key={t}><div className="n big">{n}</div><small>{t}</small></div>)}</section>
    <section className="card"><div className="row sp" style={{ marginBottom: 12 }}><h2>All students</h2><ShowResults test={test} refresh={refresh} /></div>
      <Table head={['Rank', 'Student', 'Register number', 'Marks', 'Accuracy', 'Time used']} rows={rows.map(s => ({ key: s.id, cells: [s.rank, <button type="button" className="link" onClick={() => go('admin/results/' + s.id)}>{s.name}</button>, s.roll, <b>{mn(s.r.m)} / {max}</b>, pct(s.r.acc), tm(s.r.t)] }))} /></section>
    <div className="g" style={{ '--w': '300px' }}><Card title="Weakest chapters"><Bars empty="No answers yet." rows={weak.map(c => ({ name: c.ch, width: c.acc, value: c.acc.toFixed(0) + '%' }))} /></Card>{programs.length > 1 && <Card title="Average marks by program"><Bars rows={programs.map(b => { const m = average(rows.filter(s => s.batch === b)); return { name: b || 'No program', width: m / max * 100, value: mn(m.toFixed(0)) }; })} /></Card>}</div></>;
}
