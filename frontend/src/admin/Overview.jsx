// The first page for the admin: what is next, the main numbers, the latest result and all tests.
import { useEffect, useState } from 'react';
import { go } from '../route.js';
import MenuIcon from '../MenuIcons.jsx';
import { Btn, day, many, mn, when } from '../ui.jsx';
import { Score, marksOf, subjects } from '../results.js';
import { STATE, stateOf } from './Tests.jsx';
import Podium from './Podium.jsx';

function Countdown({ to, offset }) {
  const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.ceil((to - Date.now() - offset) / 1000));
  return <div className="cd">{[[s / 86400, 'days'], [s % 86400 / 3600, 'hours'], [s % 3600 / 60, 'min'], [s % 60, 'sec']].map(([n, l]) => <span key={l}><b>{String(Math.floor(n)).padStart(2, '0')}</b>{l}</span>)}</div>;
}
const Ring = ({ v, label, note }) => <div className="ovring"><div className="ring" style={{ '--v': Math.max(0, v), '--s': '104px', '--c': v >= 70 ? '#16a05a' : v >= 40 ? '#e0a23c' : '#d9402f' }}><b className="n">{mn(v.toFixed(0))}%</b></div><b>{label}</b><small>{note}</small></div>;

export default function Overview({ home, data, setTestId }) {
  const [offset] = useState(() => home.now - Date.now()), tests = home.tests, now = Date.now() + offset, k = t => stateOf(t, now);
  const latest = tests.find(t => t.done), open = tests.find(t => k(t) === 'open'), next = open || tests.filter(t => k(t) === 'next').at(-1), wait = !next && tests.find(t => k(t) === 'ready');
  useEffect(() => { if (latest) setTestId(latest.id); }, [latest?.id, setTestId]);
  const d = latest && data?.test.id === latest.id ? data : null, hour = new Date().getHours(), questions = tests.reduce((a, t) => a + t.n, 0), papers = tests.reduce((a, t) => a + t.done, 0);
  const mean = f => { const x = d.rows.map(s => Score.sum(s.at, d.questions, marksOf(d.test), f)); return { m: x.reduce((a, r) => a + r.m, 0) / x.length, max: x[0].N * d.test.mc }; };
  const tiles = [['Students', home.students, home.nopw ? `${home.nopw} without a password` : 'all have passwords', 'people', 'students'], ['Questions', questions, `in ${many(tests.length, 'paper')}`, 'file', 'questions'], ['Tests', tests.length, `${tests.filter(t => ['open', 'next'].includes(k(t))).length} open or scheduled`, 'clock', 'cbt'], ['Papers written', papers, `${home.today} started today`, 'cup', 'results']];
  return <div className="ov">
    <section className="hero ovh"><div><p>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><h1>Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, Admin</h1><p>{open ? 'A test is open now.' : next ? 'Your next test is scheduled.' : wait ? `${wait.name} is ready. Choose its time and publish it.` : 'No test is scheduled.'}</p></div>
      <div className="nx">{next ? <><small>{open ? 'Open now' : 'Next test'}</small><h2>{next.name}</h2>{open ? <><p>{next.done} submitted, {next.tries - next.done} writing. Ends {when(next.closes)}</p><Btn kind="p" run={() => { setTestId(next.id); go('admin/live'); }}>Watch live</Btn></> : <><p>{when(next.opens)}</p><Countdown to={next.opens} offset={offset} /></>}</> : <><small>Next test</small><h2>{wait ? wait.name : 'Nothing scheduled'}</h2><Btn kind="p" run={() => go('admin/cbt')}>{wait ? 'Choose time and publish' : 'Set up a test'}</Btn></>}</div></section>
    <div className="four ovt">{tiles.map(([l, n, note, icon, to]) => <a className="card" key={l} href={'#admin/' + to}><i><MenuIcon name={icon} /></i><span><small>{l}</small><b className="n">{n.toLocaleString('en-IN')}</b><small>{note}</small></span></a>)}</div>
    <div className="ov2">
      <section className="card"><div className="row sp"><div><h2>Latest result</h2><small>{latest ? `${latest.name}, ${day(latest.opens)}` : 'No student has submitted a test yet'}</small></div>{latest && <Btn run={() => go('admin/results/' + latest.id)}>Full result</Btn>}</div>
        {d?.rows.length > 0 ? <><div className="rings">{subjects(d.questions).map(x => { const r = mean(q => q.subject === x); return <Ring key={x} v={r.m / r.max * 100} label={x} note={`average ${mn(r.m.toFixed(0))} of ${r.max}`} />; })}</div>
          <div className="ov3">{[['Wrote', <>{d.rows.length}<i>/{home.students}</i></>], ['Class average', <>{mn(mean().m.toFixed(0))}<i>/{mean().max}</i></>], ['Highest', <>{mn(d.rows[0].r.m)}<i>/{mean().max}</i></>]].map(([l, n]) => <div key={l}><b className="n">{n}</b><small>{l}</small></div>)}</div></> : <p className="m ovno">{latest ? 'Loading…' : 'Subject averages and the top three appear here after the first test.'}</p>}</section>
      {d?.rows.length > 0 ? <Podium rows={d.rows} test={d.test} /> : <section className="royal ovno2"><h1>Top three rankers</h1><p>They appear here after the first test.</p></section>}
    </div>
    <div className="ov2 b2">
      <section className="card"><div className="row sp"><h2>Your tests</h2><Btn run={() => go('admin/cbt')}>All tests</Btn></div>
        {tests.length ? <div className="ovl">{tests.slice(0, 5).map(t => { const s = k(t); return <a key={t.id} href={t.done ? '#admin/results/' + t.id : '#admin/cbt'}><span className="dt">{t.opens ? <><b>{new Date(t.opens).getDate()}</b>{new Date(t.opens).toLocaleDateString('en-IN', { month: 'short' })}</> : <b>–</b>}</span><span className="tn"><b>{t.name}</b><small>{many(t.n, 'question')}, {t.opens ? when(t.opens) : 'no date yet'}</small></span><span className={'pill ' + STATE[s][1]}>{STATE[s][0]}</span><span className="wr"><b>{t.done}</b><small>written</small></span></a>; })}</div> : <p className="m ovno">No tests yet.</p>}</section>
      <section className="card"><h2>Quick actions</h2><div className="qa">{[['Add a question', 'file', 'questions'], ['Add students', 'people', 'students'], ['Set up a test', 'clock', 'cbt'], ['Watch live', 'live', 'live']].map(([l, icon, to]) => <a key={l} href={'#admin/' + to}><i><MenuIcon name={icon} /></i>{l}</a>)}</div></section>
    </div></div>;
}
