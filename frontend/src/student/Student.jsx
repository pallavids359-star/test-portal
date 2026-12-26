import { useCallback, useEffect, useRef, useState } from 'react';
import { api, fail, toast } from '../api.js';
import { go, useRoute } from '../route.js';
import { Btn, Modal, PageHead, Table, details, many, mn, when } from '../ui.jsx';
import Layout, { Plain } from '../Layout.jsx';
import Report from '../Report.jsx';
import TestsReport from '../TestsReport.jsx';
import Test from './Test.jsx';
import { TestEngine, closeFull, openFull } from './engine.js';

const MENU = [['', [['overview', 'Overview', 'home'], ['cbt', 'CBT Test', 'clock'], ['result', 'Result', 'cup']]]];

function Countdown({ to, offset }) {
  const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.ceil((to - Date.now() - offset) / 1000)), d = Math.floor(s / 86400), two = n => String(Math.floor(n)).padStart(2, '0');
  return <div className="count">{d ? `${d} day${d > 1 ? 's' : ''} ` : ''}{two(s % 86400 / 3600)}:{two(s % 3600 / 60)}:{two(s % 60)}</div>;
}
function Overview({ me, home, start }) {
  const t = home.tests, next = t.find(x => x.state === 'running') || t.find(x => x.state === 'open') || t.filter(x => x.state === 'upcoming').at(-1), done = t.filter(x => x.score), best = done.length && Math.max(...done.map(x => x.score.m / x.score.max * 100)), mean = done.reduce((a, x) => a + x.score.m / x.score.max * 100, 0) / done.length, last = done[0];
  return <div className="wrap">
    <PageHead title="Overview" />
    <section className="hero"><div><p>Welcome</p><h1>{me.name}</h1><p>{details('Register number ' + me.roll, me.cls && 'Class ' + me.cls, me.batch, me.section && 'section ' + me.section)}</p></div>
      <div style={{ display: 'grid', gap: 8, maxWidth: 420 }}>{next ? <><p>{next.state === 'running' ? 'You are writing' : next.state === 'open' ? 'Open now' : 'Next test starts in'}</p>{next.state === 'upcoming' && <Countdown to={next.opens} offset={home.offset} />}<h2>{next.name}</h2>{next.state === 'running' ? <Btn kind="p" run={() => start(next.id)}>Continue test</Btn> : next.state === 'open' ? <Btn kind="p" run={() => go('cbt/' + next.id)}>Open test</Btn> : <p>{when(next.opens)}</p>}</> : <p>There is no test for you right now.</p>}</div></section>
    <section className="card nums">{[[t.filter(x => x.taken).length, 'Tests written'], [done.length ? mn(best.toFixed(0)) + '%' : '–', 'Best score'], [done.length ? mn(mean.toFixed(0)) + '%' : '–', 'Average score']].map(([n, l]) => <div key={l}><div className="n big">{n}</div><small>{l}</small></div>)}</section>
    {last && <section className="card row sp"><div><h2>Latest result</h2><p>{last.name}</p><p className="m">{mn(last.score.m)} of {last.score.max} marks, rank {last.score.rank} of {last.score.of}</p></div><Btn kind="p" run={() => go(last.state === 'result' ? 'result/' + last.id : 'result')}>{last.state === 'result' ? 'See full result' : 'See my marks'}</Btn></section>}
  </div>;
}
function Tests({ home, start, refresh }) {
  const now = home.tests.filter(t => ['open', 'running', 'upcoming'].includes(t.state)), past = home.tests.filter(t => !now.includes(t));
  return <div className="wrap"><PageHead title="CBT Test" text="Tests you can write now or soon."><Btn run={refresh}>Refresh</Btn></PageHead>
    {now.map(t => <section className="card row sp" key={t.id}><div><h2>{t.name}</h2><p className="m">{t.n} questions, {t.minutes} minutes, {t.n * t.mc} marks</p><p className="m">{t.state === 'upcoming' ? `Opens ${when(t.opens)}` : t.state === 'open' ? t.own ? `Open now. Start before ${when(t.closes)}` : `Open now, ends ${when(t.closes)}` : 'Your timer is running'}</p></div>{t.state === 'running' ? <Btn kind="p" run={() => start(t.id)}>Continue test</Btn> : t.state === 'open' ? <Btn kind="p" run={() => go('cbt/' + t.id)}>Open test</Btn> : <Countdown to={t.opens} offset={home.offset} />}</section>)}
    {!now.length && <section className="card"><h2>No test right now</h2><p className="m">When the college fixes a test, it appears here.</p></section>}
    {past.length > 0 && <section className="card"><h2 style={{ marginBottom: 12 }}>Finished tests</h2><Table head={['Test', 'Date', 'Status']} rows={past.map(t => ({ key: t.id, cells: [t.name, when(t.opens), t.state === 'closed' ? 'Not written' : t.state === 'result' ? <a href={'#result/' + t.id} style={{ color: 'inherit' }}>See result</a> : t.score ? <a href="#result" style={{ color: 'inherit' }}>See marks</a> : 'Submitted'] }))} /></section>}</div>;
}
function Results({ home }) {
  const list = home.tests.filter(t => t.taken), shut = list.filter(t => t.score && t.state !== 'result');
  return <div className="wrap"><PageHead title="Result" text="Open a test to see your marks, weak chapters and solutions." />
    {shut.map(t => <p className="note1" key={t.id}><b>{t.name}:</b> your marks are below. The answers and solutions open after {when(t.closes)}, when everyone has finished. Your rank can change until then.</p>)}
    {list.length ? <section className="card"><TestsReport tests={list.map(t => ({ ...t, shut: t.state !== 'result', waiting: 'Not published yet' }))} open={t => go('result/' + t.id)} /></section>
      : <section className="card"><h2>No results yet</h2><p className="m">Your result appears here after you write a test and the college publishes it.</p></section>}</div>;
}
function Instructions({ t, me, start }) {
  const [sure, setSure] = useState(false), hours = t.minutes % 60 ? many(t.minutes, 'minute') : many(t.minutes / 60, 'hour');
  return <div className="wrap"><section className="hero"><div><p>{me.name}, {me.roll}</p><h1>{t.name}</h1><p>{t.minutes} minutes, {t.n * t.mc} marks</p></div><Btn kind="p" run={t.own ? () => setSure(true) : start}>Start test</Btn></section>
    {sure && <Modal label="Start test" onClose={() => setSure(false)}><h2>Start now?</h2><p>Your {hours} begin{t.minutes === 60 ? 's' : ''} now and cannot be paused. <b>You can write this test only once.</b></p><div className="row"><Btn kind="p" run={start}>Yes, start my test</Btn><Btn run={() => setSure(false)}>Not now</Btn></div></Modal>}
    <div className="g" style={{ '--w': '300px' }}><section className="card"><h2>Paper and marking</h2><table><thead><tr><th>Section</th><th>MCQ</th><th>Numerical</th><th>Marks</th></tr></thead><tbody>{t.sections.map(x => <tr key={x.subject}><td>{x.subject}</td><td>{x.mcq}</td><td>{x.num}</td><td>{(x.mcq + x.num) * t.mc}</td></tr>)}</tbody></table><p style={{ marginTop: 12 }}>+{t.mc} for correct, {t.mw ? '−' + t.mw : 'no marks lost'} for wrong, 0 if not answered.</p></section>
      <section className="card"><h2>Before you start</h2><ul style={{ paddingLeft: 20, marginBottom: 0 }}>{t.own ? <><li><b>You get {hours} from the moment you start.</b> The time keeps running even if you close the computer.</li><li><b>You can write this test only once.</b></li><li>Start before {when(t.closes)}.</li></> : <li>The test ends at {when(t.closes)} for everyone, even if you start late.</li>}<li>Every answer is saved as you select it. If this computer stops, sign in again to continue.</li><li>An answer marked for review is still evaluated.</li><li><b>Do not switch to another tab or window.</b> The test opens in full screen. If you leave it, you get a warning. <b>If you leave 3 times, your test is submitted and you cannot continue.</b> Refreshing the page also counts.</li><li>The test submits itself when the time is over.</li></ul></section></div></div>;
}
function Result({ id, me }) {
  const [d, setD] = useState(null); useEffect(() => { let on = true; api('/s/result/' + id).then(x => on && setD(x)).catch(e => { fail(e); go('result'); }); return () => { on = false; }; }, [id]);
  return d && <Report result={{ ...d, student: me }} back={() => go('result')} />;
}

export default function Student({ me, signOut }) {
  const [page, arg] = useRoute().split('/'), [home, setHome] = useState(null), [mode, setMode] = useState(''), [warn, setWarn] = useState(false), engine = useRef(null);
  const refresh = useCallback(async () => { const h = await api('/s/home'); setHome({ ...h, offset: h.now - Date.now() }); }, []);
  useEffect(() => { if (mode !== 'test') refresh().catch(fail); }, [refresh, page, mode]);
  useEffect(() => () => engine.current?.stop(), []);
  useEffect(() => { // refresh by itself when the next test opens
    if (!home || mode === 'test') return; const next = Math.min(...home.tests.filter(t => t.state === 'upcoming').map(t => t.opens - Date.now() - home.offset)); if (!(next < 864e5)) return;
    const id = setTimeout(() => refresh().catch(() => { }), Math.max(1000, next + 500 + Math.random() * 1500)); return () => clearTimeout(id);
  }, [home, mode, refresh]);
  const start = async id => {
    engine.current?.stop(); const full = openFull(); let d; try { d = await api('/s/start', { test: id }); } catch (e) { await full; closeFull(); throw e; }
    await full;
    engine.current = new TestEngine(d, { onOver: async left => { // open the result at once, unless the college is holding it back
      if (left) { setMode('left'); scrollTo(0, 0); return; }
      let ok = false; try { await api('/s/result/' + id); ok = true; } catch { /* not published yet */ }
      if (ok) { toast('Test submitted. This is your result.'); setMode(''); go('result/' + id); } else setMode('done');
      scrollTo(0, 0);
    }, onKicked: () => setMode('kicked') }); setMode('test'); scrollTo(0, 0);
  };
  const leave = () => { setMode(''); go('cbt'); }, user = run => <><span>{me.name}</span><Btn run={run}>Log out</Btn></>;

  // During the test the menu is hidden, so a student cannot leave the test by mistake.
  if (mode === 'test') return <Plain user={user(() => setWarn(true))} home={'#' + page}><Test engine={engine.current} />{warn && <Modal label="Writing a test" onClose={() => setWarn(false)}><h2>You are writing a test</h2><p>The timer keeps running if you sign out. Submit the test first, or keep writing.</p><div><Btn kind="p" run={() => setWarn(false)}>Keep writing</Btn></div></Modal>}</Plain>;
  const got = mode === 'done' && home?.tests.find(x => x.id === engine.current?.test.id && x.score);
  if (mode === 'done') return <Plain user={user(signOut)}><div className="wrap"><section className="hero"><div><h1>Your test is submitted</h1><p>{me.name}, all your answers are saved.</p>{got && <><div className="n"><b>{mn(got.score.m)}</b> / {got.score.max} marks</div><p>Rank {got.score.rank} of {got.score.of} so far. The answers and solutions open after {when(got.closes)}, when everyone has finished.</p></>}</div><Btn kind="p" run={got ? () => { setMode(''); go('result'); } : leave}>{got ? 'See my marks' : 'Back to my tests'}</Btn></section></div></Plain>;
  if (mode === 'left') return <Plain user={user(signOut)}><div className="wrap"><section className="card stop"><div className="n">!</div><h1>Your test was submitted</h1><p>You left the test 3 times, so it ended. Your answers are saved, and your result opens when the test time is over.</p><p className="m">If this happened by mistake, tell the invigilator now.</p><Btn kind="p" run={leave}>Back to my tests</Btn></section></div></Plain>;
  if (mode === 'kicked') return <Plain><div className="wrap"><section className="card"><h2>You are signed in on another computer</h2><p style={{ margin: '10px 0' }}>This computer cannot save answers any more. Continue on the other computer, or sign in here again.</p><Btn kind="p" run={signOut}>Sign in</Btn></section></div></Plain>;
  const t = page === 'cbt' && arg && home?.tests.find(x => x.id === +arg && x.state === 'open');
  return <Layout menu={MENU} current={['cbt', 'result'].includes(page) ? page : 'overview'} home="#overview" user={{ name: me.name, note: me.roll }} signOut={signOut}>
    {!home ? null : page === 'cbt' ? t ? <Instructions t={t} me={me} start={() => start(t.id)} /> : <Tests {...{ home, start, refresh }} /> : page === 'result' ? arg ? <Result id={arg} me={me} /> : <Results home={home} /> : <Overview {...{ me, home, start }} />}
  </Layout>;
}
