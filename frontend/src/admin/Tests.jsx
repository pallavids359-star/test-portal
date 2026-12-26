// CBT Test page: how many tests are open, scheduled or waiting, and a card for each test.
import { useEffect, useState } from 'react';
import { api, toast } from '../api.js';
import { go } from '../route.js';
import { Btn, Form, Modal, Tabs, many } from '../ui.jsx';

const FULL = 25, CORE = ['Physics', 'Chemistry', 'Mathematics']; // JEE Main has 25 questions in each subject
const pad = n => String(n).padStart(2, '0'), clock = t => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const day = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const length = m => m % 60 ? m > 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : many(m, 'minute') : many(m / 60, 'hour');
const span = t => t.opens ? `${day(t.opens)}, ${clock(t.opens)} → ${sameDay(t.opens, t.closes) ? '' : day(t.closes) + ', '}${clock(t.closes)}` : 'Date and time not chosen yet';
const count = (t, s) => t.by.find(x => x.subject.toLowerCase() === s.toLowerCase())?.n || 0;
const percent = t => Math.round(CORE.reduce((a, s) => a + Math.min(FULL, count(t, s)), 0) / (FULL * CORE.length) * 100);
export const STATE = { open: ['Open now', 'g1'], next: ['Scheduled', 'nv'], ready: ['Ready to publish', 'gd'], need: ['Needs questions', 'g2'], done: ['Closed', ''] };
export const stateOf = (t, now) => (t.active || t.tries) && t.n ? now >= t.closes ? 'done' : now >= t.opens ? 'open' : 'next' : percent(t) === 100 ? 'ready' : 'need';
const PIC = { open: 'M13 3 5 14h6l-1 7 8-11h-6Z', next: 'M4 6h16v14H4ZM4 10h16M8 3v4M16 3v4', need: 'M6 4h12v16l-6-3-6 3Z', done: 'M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M3 20c0-4 3-5.500 6-5.500s6 1.500 6 5.500M16 5.500a3.500 3.500 0 0 1 0 6.500M17.500 15c2 .5 3.500 2 3.500 5', bin: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5' };
const Icon = ({ d }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

const dateOf = d => d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '', timeOf = d => d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '';
const DateTime = ({ label, value, set, disabled }) => <fieldset className="dtm" disabled={disabled}><legend>{label}</legend><input type="date" aria-label={label + ': date'} value={value[0]} onChange={e => set([e.target.value, value[1]])} required /><input type="time" aria-label={label + ': time'} value={value[1]} onChange={e => set([value[0], e.target.value])} required /></fieldset>;
const stamp = ([d, t]) => d && t ? new Date(`${d}T${t}`).getTime() : 0;

function TestForm({ test, tests, publish, onClose, onSaved }) {
  const old = test?.opens ? new Date(test.opens) : null, started = test?.tries > 0;
  const [own, setOwn] = useState(old ? !!test.own : true), [from, setFrom] = useState(old ? [dateOf(old), timeOf(old)] : [dateOf(new Date()), timeOf(new Date())]);
  const [last, setLast] = useState(old && test.own ? [dateOf(new Date(test.closes)), timeOf(new Date(test.closes))] : ['', '']), [minutes, setMinutes] = useState(test?.minutes ?? 180);
  // Question papers that can be used for a new test. Papers kept from deleted tests come first.
  const papers = tests.filter(t => t.n).sort((a, b) => b.paper - a.paper || b.id - a.id), [paper, setPaper] = useState(String(papers[0]?.id ?? ''));
  const opens = started ? test.opens : stamp(from), closes = own ? stamp(last) : opens + minutes * 60e3, len = length(+minutes || 180);
  const save = async v => {
    const body = { name: v.name, opens, closes, own, minutes: +minutes, mc: +v.mc, mw: +v.mw, shuffle: !!test?.shuffle, published: !!v.published, from: !test && paper ? +paper : undefined };
    const r = await api('/a/tests' + (test ? '/' + test.id : ''), body, { method: test ? 'PUT' : 'POST' }); if (publish) await api(`/a/tests/${test.id}/active`, { on: true });
    toast(publish ? 'Published. Students can now see this test.' : test?.active ? 'New time saved.' : 'Saved. Press Publish when the test is ready.'); onClose(); await onSaved(test?.id ?? r.id);
  };
  return <Modal label="CBT test" onClose={onClose}><h2>{!test ? 'New CBT test' : publish ? 'Publish this test' : started ? 'Change the last date' : 'Edit date and time'}</h2><Form button={publish ? 'Publish' : 'Save'} onSave={save} onCancel={onClose}>
    <label>Test name<input name="name" defaultValue={test?.name} maxLength={120} placeholder="JEE Main" required /></label>
    {!test && papers.length > 0 && <label>Questions<select value={paper} onChange={e => setPaper(e.target.value)}>{papers.map(t => <option key={t.id} value={t.id}>{t.name} ({many(t.n, 'question')}{t.paper ? ', saved paper' : ''})</option>)}<option value="">Empty, I will add questions later</option></select></label>}
    {!started && <fieldset className="modes"><legend>When can students write?</legend>{[[true, 'At any time until a last date', 'Each student gets the full time from their own start.'], [false, 'All together', 'Starts and ends at the same time for everyone.']].map(([k, a, b]) => <label key={a} className={own === k ? 'on' : ''}><input type="radio" name="mode" checked={own === k} onChange={() => setOwn(k)} /><span><b>{a}</b><small>{b}</small></span></label>)}</fieldset>}
    {!started && <DateTime label={own ? 'Opens' : 'Starts'} value={from} set={setFrom} />}
    {own && <DateTime label="Last date and time to start" value={last} set={setLast} />}
    <div className="ends">{own ? opens && closes ? closes > opens ? <>Students can start from <b>{day(opens)}, {clock(opens)}</b> to <b>{day(closes)}, {clock(closes)}</b>. Each student gets <b>{len}</b> and can write only once.</> : 'The last date must be after the opening time.' : `Choose the last date. Each student gets ${len} from their own start and can write only once.` : opens ? <>Ends at <b>{clock(closes)}</b>{!sameDay(opens, closes) && ' the next day'} for everyone ({len})</> : `The end is set automatically, ${len} after the start.`}</div>
    <details><summary>Change duration, marks or result</summary><div className="g" style={{ '--w': '130px', marginTop: 12 }}><label>Minutes<input name="minutes" type="number" min="1" max="600" value={minutes} onChange={e => setMinutes(e.target.value)} readOnly={started} required /></label><label>Correct (+)<input name="mc" type="number" step="any" min="0.25" defaultValue={test?.mc ?? 4} readOnly={started} required /></label><label>Wrong (−)<input name="mw" type="number" step="any" min="0" defaultValue={test?.mw ?? 1} readOnly={started} required /></label></div><label className="row" style={{ marginTop: 12 }}><input type="checkbox" name="published" defaultChecked={test ? !!test.published : true} /> Show the marks as soon as a student submits</label></details>
  </Form></Modal>;
}
// Stops a live test, for everyone or only for students who have not started. Also used on the Live view page.
export function StopTest({ t, onClose, refresh }) {
  const stop = async all => { const r = await api(`/a/tests/${t.id}/stop`, { all }); toast(all && r.ended ? `Test stopped. ${many(r.ended, 'student')} submitted.` : 'Test stopped. Nobody can start it now.'); onClose(); await refresh(); };
  return <Modal label="Stop test" onClose={onClose}><h2>Stop {t.name}?</h2>{t.writing ? <><p><b>{many(t.writing, 'student')} {t.writing === 1 ? 'is' : 'are'} writing now.</b> Their answers so far are saved.</p><div className="stops"><Btn kind="red" run={() => stop(true)}>Stop for everyone and submit</Btn>{t.closes > Date.now() && <Btn run={() => stop(false)}>Stop new students, let these finish</Btn>}<Btn run={onClose}>Keep it live</Btn></div></> : <><p>Nobody is writing now. Students who have not started will not be able to start.</p><div className="row"><Btn kind="red" run={() => stop(true)}>Stop the test</Btn><Btn run={onClose}>Keep it live</Btn></div></>}</Modal>;
}

function TestCard({ t, k, act }) {
  const [label, tone] = STATE[k], subjects = [...CORE, ...t.by.map(x => x.subject).filter(s => !CORE.some(c => c.toLowerCase() === s.toLowerCase()))], p = percent(t), waiting = k === 'ready' || k === 'need';
  return <section className="card tcard" aria-label={t.name}>
    <button type="button" className="bin" aria-label={`Delete ${t.name}`} onClick={() => act.del(t)}><Icon d={PIC.bin} /></button>
    <div className="thead"><div><div className="row" style={{ gap: 8 }}><span className="pill">JEE Main</span><span className={'pill ' + tone}>{label}</span></div><h2>{t.name}</h2><p className="m">{span(t)}</p><p className="m">{t.own ? `${length(t.minutes)} each, start at any time` : `${t.minutes} min, all together`} · {many(t.n, 'question')}</p>{t.writing > 0 && <p className="live1">{many(t.writing, 'student')} writing now</p>}</div>
      {waiting ? <div className="ring" style={{ '--v': p, '--s': '78px' }}><span><b className="n" style={{ fontSize: 17 }}>{p}%</b><br /><small style={{ fontSize: 13 }}>ready</small></span></div> : <div className="fin"><b className="n">{t.done}</b><small>finished</small></div>}</div>
    <div className="subs">{subjects.map(s => { const n = count(t, s), x = t.by.find(y => y.subject.toLowerCase() === s.toLowerCase()), full = n >= FULL; return <div key={s}><div className="row sp"><b>{s}</b><span className={full ? 'ok' : 'bad'}>{full ? 'Ready' : `${n} of ${FULL}`}</span></div><s><u style={{ width: Math.min(100, n / FULL * 100) + '%', background: full ? 'var(--okf)' : 'var(--ac)' }} /></s><small>{n ? `${n - x.num} MCQ, ${x.num} numerical` : 'No questions yet'}</small></div>; })}</div>
    <div className="row">
      {k === 'ready' && <Btn kind="gd" run={() => act.publish(t)}>Publish</Btn>}
      {(k === 'open' || t.writing > 0) && <><Btn kind="p" run={() => act.open(t, 'live')}>Live view</Btn><Btn kind="red" run={() => act.stop(t)}>Stop test</Btn></>}
      {k === 'done' && <Btn kind="p" run={() => go('admin/results/' + t.id)}>Leaderboard</Btn>}
      {k === 'need' ? <Btn kind="p" run={() => act.open(t, 'questions')}>Add questions</Btn> : <Btn kind={k === 'open' || k === 'done' ? '' : 'p'} run={() => act.open(t, 'questions/check')}>Check questions</Btn>}
      {!t.tries ? <Btn run={() => act.edit(t)}>Edit date & time</Btn> : !!t.own && <Btn run={() => act.edit(t)}>Change last date</Btn>}
      {k === 'need' && t.n > 0 && <Btn run={() => act.publish(t)}>Publish</Btn>}
      {k === 'open' && t.done > 0 && <Btn run={() => go('admin/results/' + t.id)}>Leaderboard</Btn>}
      {k === 'next' && <button type="button" className="link" onClick={() => act.back(t)}>Unpublish</button>}
    </div></section>;
}
export default function Tests({ home, refresh, setTestId }) {
  const [box, setBox] = useState(null), [show, setShow] = useState('all'), close = () => setBox(null), t = box?.t;
  // Keeps the status right when a test starts or ends while this page is open.
  useEffect(() => { const id = setInterval(() => { if (!document.hidden) refresh().catch(() => { }); }, 15000); return () => clearInterval(id); }, [refresh]);
  const tests = home.tests.filter(t => !t.paper), all = tests.map(t => ({ t, k: stateOf(t, home.now) })), num = k => all.filter(x => x.k === k).length, list = all.filter(x => show === 'all' || x.k === show);
  const live = async (t, on) => { await api(`/a/tests/${t.id}/active`, { on }); toast(on ? 'Published. Students can now see this test.' : 'Taken back. Students cannot see this test now.'); close(); await refresh(); };
  const del = async (t, keep) => { await api(`/a/tests/${t.id}${keep ? '?keep=1' : ''}`, undefined, { method: 'DELETE', headers: { 'X-Confirm': String(t.id) } }); toast(keep ? 'Test deleted. Its questions are saved for a new test.' : 'Test and questions deleted.'); close(); await refresh(); };
  const act = {
    del: t => setBox({ kind: 'del', t }), stop: t => setBox({ kind: 'stop', t }), edit: t => setBox({ kind: 'form', t }), back: t => setBox({ kind: 'back', t }), open: (t, page) => { setTestId(t.id); go('admin/' + page); },
    publish: t => setBox({ kind: !t.opens || t.closes <= home.now ? 'time' : 'go', t })
  };
  const cards = [['open', 'Open right now', num('open'), 'students can start'], ['next', 'Scheduled', num('next'), 'open by themselves'], ['need', 'Waiting for questions', num('need'), 'a subject is not full yet'], ['done', 'Papers written', tests.reduce((a, t) => a + t.done, 0), 'across every test']];
  return <>
    <section className="hero"><div><h1>CBT tests</h1><p>Check the questions, choose the date and time, then publish.</p></div><Btn kind="p" run={() => setBox({ kind: 'form' })}>+ New CBT test</Btn></section>
    <div className="four">{cards.map(([k, title, n, note]) => <section className="card" key={k}><div className="row sp"><p className="m">{title}</p><span className={'ib' + (k === 'open' ? ' on' : '')}><Icon d={PIC[k]} /></span></div><div className="n">{n}</div><small>{note}</small><button type="button" className="see" onClick={() => setShow(k)}>Show these →</button></section>)}</div>
    <Tabs items={[['all', 'All'], ['open', 'Open now'], ['next', 'Scheduled'], ['ready', 'Ready to publish'], ['need', 'Need questions'], ['done', 'Finished']]} value={show} onChange={setShow} />
    <div className="tgrid">{list.map(({ t, k }) => <TestCard key={t.id} t={t} k={k} act={act} />)}</div>
    {!list.length && <section className="card"><h2>{tests.length ? 'No tests here' : 'No tests yet'}</h2><p className="m">{tests.length ? 'Choose All to see every test.' : 'Press New CBT test to start.'}</p></section>}
    {home.address && <p className="m">Students open <b style={{ color: 'var(--ink)' }}>{home.address}</b>{home.online ? '.' : ' on the same Wi-Fi or lab network.'}</p>}
    {(box?.kind === 'form' || box?.kind === 'time') && <TestForm test={t} tests={home.tests} publish={box.kind === 'time'} onClose={close} onSaved={refresh} />}
    {box?.kind === 'go' && <Modal label="Publish test" onClose={close}><h2>Publish {t.name}?</h2><p>{t.own ? `Students can start at any time in these dates. Each gets ${length(t.minutes)} and can write only once.` : 'Students will see it now and can start at the fixed time.'}</p><div className="ends">{span(t)}</div>{percent(t) < 100 && <p className="bad">This paper is not full. It has {many(t.n, 'question')}, and JEE Main has 75.</p>}<div className="row"><Btn kind="p" run={() => live(t, true)}>Publish now</Btn><Btn run={close}>Not yet</Btn></div></Modal>}
    {box?.kind === 'back' && <Modal label="Unpublish test" onClose={close}><h2>Unpublish {t.name}?</h2><p>Students will not see it until you publish it again. The questions and time stay.</p><div className="row"><Btn kind="p" run={() => live(t, false)}>Unpublish now</Btn><Btn run={close}>Keep it published</Btn></div></Modal>}
    {box?.kind === 'stop' && <StopTest t={home.tests.find(x => x.id === t.id) || t} onClose={close} refresh={refresh} />}
    {box?.kind === 'del' && <Modal label="Delete test" onClose={close}><h2>Delete {t.name}?</h2><p>{t.tries ? <b className="bad">The answers and marks of {many(t.tries, 'student')} will be deleted. This cannot be undone.</b> : 'No student has written this test.'}</p>{t.n > 0 && <p>The {many(t.n, 'question')} can stay saved, so you can use them for a new test.</p>}<div className="stops">{t.n > 0 && <Btn kind="p" run={() => del(t, true)}>Delete the test, keep the questions</Btn>}<Btn kind={t.n ? '' : 'p'} run={() => del(t, false)}>{t.n ? 'Delete the questions too' : 'Delete the test'}</Btn><Btn run={close}>Cancel</Btn></div></Modal>}
  </>;
}
