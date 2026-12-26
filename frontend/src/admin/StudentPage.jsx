// One student: overall performance, every test they wrote, and their login.
import { useEffect, useState } from 'react';
import { api, fail } from '../api.js';
import { go } from '../route.js';
import { Btn, Pct, details, many, mn, when } from '../ui.jsx';
import TestsReport, { subjectsOf } from '../TestsReport.jsx';
import StudentForms, { Status, allow, initials } from './StudentForms.jsx';

const Meter = ({ v }) => <s className="meter"><u className={v >= 70 ? 'hi' : v >= 40 ? 'mid' : 'lo'} style={{ width: Math.max(0, Math.min(100, v)) + '%' }} /></s>;
// "base" is this page's own address, so the report and the Back button stay where the admin came from.
export default function StudentPage({ id, home, base, from, refresh, help }) {
  const [s, setS] = useState(null), [box, setBox] = useState(null), [more, setMore] = useState(false);
  useEffect(() => { let on = true; api('/a/students/' + id).then(x => on && setS(x)).catch(e => { fail(e); if (e.status === 404) go('admin/students'); }); return () => { on = false; }; }, [id, home]);
  if (!s) return <p className="m">Loading…</p>;
  const writing = s.tests.find(t => !t.submitted), last = s.tests[0], done = s.tests.filter(t => t.score), part = t => t.score.m / t.score.max * 100;
  const add = l => l.reduce((a, x) => a + x, 0), mean = done.length ? add(done.map(part)) / done.length : 0, best = done.length && done.reduce((a, t) => part(t) > part(a) ? t : a);
  const subs = subjectsOf(done).map(k => { const x = done.flatMap(t => t.score.subs.filter(y => y.name === k)); return { k, m: add(x.map(y => y.m)), max: add(x.map(y => y.max)) }; });
  const ch = {}; done.forEach(t => t.score.chapters.forEach(c => { const y = ch[c.su + '\n' + c.ch] ??= { ...c, c: 0, a: 0, n: 0 }; y.c += c.c; y.a += c.a; y.n += c.n; }));
  const all = Object.values(ch).filter(c => c.a).map(c => ({ ...c, acc: c.c / c.a * 100 })).sort((a, b) => a.acc - b.acc || b.a - a.a);
  return <><div><Btn run={() => go(from.path)}>← {from.name}</Btn></div>
    <section className="hero"><div className="row" style={{ gap: 18, flexWrap: 'nowrap' }}><span className="av" style={{ width: 64, height: 64, fontSize: 22 }}>{initials(s.name)}</span><div><h1>{s.name}</h1><p>{details('Register number ' + s.roll, s.batch, s.cls && 'Class ' + s.cls, s.section && 'section ' + s.section)}</p></div></div><Status s={s} askpw={home.askpw} /></section>
    {done.length > 0 && <>
      <div className="stats">{[['Tests written', done.length, ''], ['Average score', mn(mean.toFixed(0)) + '%', ''], ['Best score', `${mn(best.score.m)}`, <i key="i">/{best.score.max}</i>], ['Latest rank', done[0].score.rank, <i key="i">/{done[0].score.of}</i>]].map(([l, n, x]) => <section className="card" key={l}><p className="m">{l}</p><div className="n">{n}{x}</div></section>)}</div>
      <section className="card"><h2>Overall by subject</h2><div className="three" style={{ marginTop: 14 }}>{subs.map(x => { const v = x.m / x.max * 100; return <div className="sbar" key={x.k}><div className="row sp"><b>{x.k}</b><span><span className="soft">{mn(x.m)}/{x.max}</span> <Pct v={v} /></span></div><Meter v={v} /></div>; })}</div></section>
      <section className="card"><div className="row sp"><h2>Chapter strength</h2><small>Correct answers out of the questions answered</small></div>
        <div className="chs">{(more ? all : all.slice(0, 6)).map(c => <div className="sbar" key={c.su + c.ch}><div className="row sp"><span>{c.ch} <small>{c.su}</small></span><b>{c.acc.toFixed(0)}%</b></div><Meter v={c.acc} /></div>)}</div>
        <div className="row sp" style={{ marginTop: 10 }}><small>Showing the weakest chapters first.</small>{all.length > 6 && <button type="button" className="link" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${all.length} chapters`}</button>}</div></section></>}
    <section className="card"><div className="row sp" style={{ marginBottom: 6 }}><h2>Tests report</h2>{done.length > 0 && <small>{many(s.tests.length, 'test')}, select a row for the full test report</small>}</div>{s.tests.length ? <TestsReport tests={s.tests} open={t => go(`${base}/${t.id}`)} /> : <p className="m">This student has not written a test yet.</p>}</section>
    <section className="card row sp"><div><h2>Login</h2><small>Last login: {s.last ? when(s.last) : 'never'}</small></div><div className="row"><Btn run={() => setBox({ kind: 'form', s })}>Edit</Btn><Btn run={() => help({ s, attempt: (writing || last)?.attempt, done: !writing && !!last })}>Login help</Btn>{s.off ? <Btn run={() => allow(s, refresh)}>Allow login again</Btn> : <Btn run={() => setBox({ kind: 'off', s })}>Suspend</Btn>}{!s.wrote && <Btn run={() => setBox({ kind: 'del', s })}>Remove</Btn>}</div></section>
    <StudentForms box={box} close={() => setBox(null)} refresh={refresh} removed={() => go('admin/students')} /></>;
}
