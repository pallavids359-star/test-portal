// Results: first every test that was conducted, then one test with the top three and all its students.
import { useEffect, useState } from 'react';
import { api, fail } from '../api.js';
import { go } from '../route.js';
import { Bars, Btn, Card, Marks, PageHead, Pct, RowTable, day, many, mn, savePdf, tm, when } from '../ui.jsx';
import { Score, byAccuracy, chapters, marksOf, subjects } from '../results.js';
import { short } from '../TestsReport.jsx';
import logo from '../logo.png';
import { COLLEGE, SITE } from '../site.js';
import Podium from './Podium.jsx';
import ShowResults from './ShowResults.jsx';

export function ResultList({ home }) {
  const [list, setList] = useState(null);
  useEffect(() => { let on = true; api('/a/results').then(x => on && setList(x)).catch(fail); return () => { on = false; }; }, [home]);
  if (!list) return <PageHead title="Results" />;
  return <><PageHead title="Results" text="Select a test to see its students, marks and ranks." />
    {list.length ? <div className="tests">{list.map(t => <button type="button" className="card trow" key={t.id} onClick={() => go('admin/results/' + t.id)}>
      <span className="dt"><b>{new Date(t.opens).getDate()}</b>{new Date(t.opens).toLocaleDateString('en-IN', { month: 'short' })}</span>
      <span className="tn"><b>{t.name}</b><small>{day(t.opens)}, {many(t.n, 'question')}, {t.max} marks</small>{t.writing > 0 && <small className="live1">{t.writing} still writing</small>}</span>
      <span className="tv"><small>Wrote</small><b>{t.wrote}<i>/{home.students}</i></b></span>
      <span className="tv"><small>Average</small><b>{t.avg == null ? '–' : mn(t.avg.toFixed(0))}<i>/{t.max}</i></b></span>
      <span className="tv top1"><small>Topper</small><b>{t.top ? t.top.name : '–'}</b>{t.top && <small>{mn(t.top.m)} marks</small>}</span><span className="arr" aria-hidden="true">›</span>
    </button>)}</div> : <section className="card"><h2>No results yet</h2><p className="m">A test appears here when students write it.</p></section>}</>;
}
const average = x => x.length ? x.reduce((a, s) => a + s.r.m, 0) / x.length : 0;
export default function Results({ test, data, refresh }) {
  const back = <div><Btn run={() => go('admin/results')}>← All tests</Btn></div>;
  if (!data) return <>{back}<p className="m">Loading…</p></>;
  if (!data.rows.length) return <>{back}<PageHead title={test.name} /><section className="card"><h2>No results yet</h2><p className="m">Results appear here when students submit this test.</p></section></>;
  const { rows, students, questions } = data, max = questions.length * test.mc, subs = subjects(questions), total = {}, absent = students.filter(s => !s.at);
  const part = (s, k) => Score.sum(s.at, questions, marksOf(test), q => q.subject === k);
  rows.forEach(s => chapters(s.at, questions, test).forEach(c => { const y = total[c.su + '\n' + c.ch] ??= { ch: c.ch, su: c.su, c: 0, a: 0 }; y.c += c.c; y.a += c.a; }));
  const weak = Object.values(total).filter(c => c.a).map(c => ({ ...c, acc: c.c / c.a * 100 })).sort(byAccuracy).slice(0, 5);
  return <div className="sheet"><div className="noprint">{back}</div><header className="phead"><img src={logo} alt="" /><div><b>{COLLEGE}</b><small>{SITE}</small></div><span>Result</span></header>
    <PageHead title={test.name} text={`${when(test.opens)}, ${test.minutes} minutes, ${max} marks`}><a className="b p" href={`/api/a/tests/${test.id}/results.xlsx`}>Download Excel</a><Btn kind="p" run={() => savePdf(test.name + ' result')}>Download PDF</Btn></PageHead>
    <Podium rows={rows} test={test} />
    <div className="stats">{[['Wrote the test', rows.length], ['Did not write', absent.length], ['Average marks', <>{mn(average(rows).toFixed(0))}<i>/{max}</i></>], ['Highest marks', <>{mn(rows[0].r.m)}<i>/{max}</i></>]].map(([l, n]) => <section className="card" key={l}><p className="m">{l}</p><div className="n">{n}</div></section>)}</div>
    <section className="card"><div className="row sp" style={{ marginBottom: 10 }}><div><h2>All students</h2><small className="noprint">Select a student to see their full report.</small></div><span className="noprint"><ShowResults test={test} refresh={refresh} /></span></div>
      <RowTable head={['Rank', 'Student', 'Register number', ...subs.map(short), 'Marks', '%', 'Correct', 'Wrong', 'Blank', 'Time used']} rows={rows.map(s => ({
        key: s.id, at: 1, open: () => go(`admin/results/${test.id}/${s.id}`),
        cells: [<span className={'rk r' + s.rank}>{s.rank}</span>, <b>{s.name}</b>, <span className="soft">{s.roll}</span>, ...subs.map(k => { const x = part(s, k); return <Marks m={x.m} max={x.N * test.mc} />; }), <b><Marks m={s.r.m} max={max} /></b>, <Pct v={s.r.m / max * 100} />, <span className="cg">{s.r.c}</span>, <span className="cr">{s.r.w}</span>, <span className="cb">{s.r.s + s.r.n}</span>, tm(s.r.t)]
      }))} />
      {absent.length > 0 && <p className="m ponly">Did not write: {absent.map(s => `${s.name} (${s.roll})`).join(', ')}</p>}
      {absent.length > 0 && <details className="noprint" style={{ marginTop: 10 }}><summary>{many(absent.length, 'student')} did not write this test</summary><p className="m">{absent.map(s => `${s.name} (${s.roll})`).join(', ')}</p></details>}</section>
    <Card title="Weakest chapters of the class"><Bars empty="No answers yet." rows={weak.map(c => ({ name: c.ch, note: c.su, width: c.acc, value: c.acc.toFixed(0) + '%' }))} /></Card></div>;
}
