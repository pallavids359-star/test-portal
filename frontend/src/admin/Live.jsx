import { useEffect, useState } from 'react';
import { api, fail } from '../api.js';
import { StopTest } from './Tests.jsx';
import { Btn, PageHead, Table, Tabs, many, tm } from '../ui.jsx';

const NAMES = { writing: 'Writing', lost: 'Not connected', done: 'Submitted', ready: 'Signed in', out: 'Not signed in' };
export default function Live(p) {
  return p.test ? <Watch key={p.test.id} {...p} /> : <><PageHead title="Live view" /><section className="card"><h2>No test yet</h2><p className="m">Create a test on the CBT Test page first.</p></section></>;
}
function Watch({ test, help, tick, pick, refresh }) {
  const [d, setD] = useState(null), [show, setShow] = useState(''), [stop, setStop] = useState(false);
  useEffect(() => { // reads the live list every 5 seconds
    let on = true; const read = () => api(`/a/tests/${test.id}/live`).then(x => on && setD(x)); read().catch(fail);
    const id = setInterval(() => { if (!document.hidden) read().catch(e => { if (e.status === 401) fail(e); }); }, 5000); return () => { on = false; clearInterval(id); };
  }, [test.id, tick]);
  const head = <PageHead title="Live view" text={`Who is writing ${test.name} now`}>{pick}{test.active && test.opens && test.opens <= Date.now() && (test.closes > Date.now() || test.writing) ? <Btn kind="red" run={async () => { await refresh(); setStop(true); }}>Stop test</Btn> : null}{stop && <StopTest t={test} onClose={() => setStop(false)} refresh={refresh} />}</PageHead>;
  if (!d) return head;
  const rows = d.rows.map(s => { const on = s.seen && d.now - s.seen < 45e3; return { ...s, k: s.submitted ? 'done' : s.attempt ? on ? 'writing' : 'lost' : on ? 'ready' : 'out' }; }), count = k => rows.filter(s => s.k === k).length;
  const list = rows.filter(s => !show || s.k === show).sort((a, b) => (b.k === 'lost') - (a.k === 'lost'));
  return <>{head}<Tabs items={[['', `All ${rows.length}`], ...Object.keys(NAMES).map(k => [k, `${NAMES[k]} ${count(k)}`])]} value={show} onChange={setShow} />
    <section className="card">{list.length ? <Table head={['Student', 'Register number', 'Status', 'Answered', 'Time left', 'Left the window', 'Action']} rows={list.map(s => ({
      key: s.id, cells: [s.name, s.roll, <span className={`pill ${s.k === 'writing' ? 'g1' : s.k === 'lost' ? 'g2' : ''}`}>{NAMES[s.k]}</span>, s.attempt ? `${s.answered} of ${d.n}` : '–', s.attempt && !s.submitted ? tm(Math.max(0, (s.ends - d.now) / 1000)) : '–', s.attempt ? s.away ? s.auto === 2 ? <b className="bad">{many(s.away, 'time')}, test ended</b> : many(s.away, 'time') : 'No' : '–', <button type="button" className="link" onClick={() => help({ s, attempt: s.attempt, done: !!s.submitted })}>Help</button>]
    }))} /> : <p className="m">No students here.</p>}</section></>;
}
