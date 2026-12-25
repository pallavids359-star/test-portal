import { useEffect, useReducer, useState } from 'react';
import { Btn, Figure, LETTERS, Modal, Tabs, Tx, tm } from '../ui.jsx';
import { subjects } from '../results.js';

const clock = s => [s / 3600, s % 3600 / 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':');
const KEY = [['an', 'Answered'], ['no', 'Not answered'], ['rv', 'For review'], ['ar', 'Answered, for review'], ['', 'Not visited']];

function NumberBox({ value, onChange }) {
  const [text, setText] = useState(value ?? '');
  const type = e => { const v = e.target.value.replace(/−/g, '-').replace(/[^\d.-]/g, ''); setText(v); onChange(/^-?(\d+\.?\d*|\.\d+)$/.test(v) ? v : null); };
  return <label style={{ maxWidth: 260 }}>Your answer<input inputMode="decimal" autoComplete="off" maxLength={20} value={text} onChange={type} /></label>;
}
export default function Test({ engine: e }) {
  const [, redraw] = useReducer(x => x + 1, 0), [ask, setAsk] = useState(false);
  useEffect(() => e.subscribe(redraw), [e]);
  const q = e.q, x = e.item, left = e.left(), count = c => e.questions.filter(y => e.status(y) === c).length;
  if (e.out) { const more = e.leaves - e.away; return <div className="wrap"><section className="card stop" role="alert"><div className="n">!</div><h1>{more > 0 ? `Warning ${e.away} of ${e.leaves - 1}` : 'Your test is ending'}</h1><p>You left the test. Switching to another tab or window is not allowed.</p>
    {more > 0 ? <><p><b>{more === 1 ? 'If you leave once more, your test will be submitted.' : `If you leave ${more} more times, your test will be submitted.`}</b></p><p className="m">The time is still running: {clock(left)}</p><Btn kind="p" run={() => e.back()}>Go back to the test</Btn></> : <p><b>You left {e.away} times, so your answers are being submitted.</b></p>}</section></div>; }
  return <div className="wrap">
    <div className="card row sp"><Tabs items={subjects(e.questions).map(s => [s, s])} value={q.subject} onChange={s => e.go(e.questions.findIndex(y => y.subject === s))} />
      <div className="row"><span id="net" role="status" className={e.online ? 'm' : 'bad'}>{!e.online ? 'Not connected. Keep writing, answers are kept on this computer.' : e.dirty.size ? 'Saving…' : 'Saved'}</span><span><small>Time left</small> <span className={left < 300 ? 'n bad' : 'n'} style={{ fontSize: 24, fontVariantNumeric: 'tabular-nums' }}>{clock(left)}</span></span></div></div>
    <div className="test">
      <section className="card" style={{ display: 'grid', gap: 14 }}>
        <div className="row sp"><h2>Question {e.cur + 1}</h2><small>{q.type === 'NUM' ? 'Numerical value' : 'Single correct option'}, +{e.test.mc} / {e.test.mw ? '−' + e.test.mw : 0}</small></div>
        <p className="q" style={{ whiteSpace: 'pre-line' }}><Tx>{q.text}</Tx></p><Figure test={e.test.id} file={q.image} />
        {q.type === 'NUM' ? <NumberBox key={q.id + ':' + e.clears} value={x.a} onChange={a => e.answer(a)} />
          : q.options.map((o, i) => <button type="button" key={q.id + LETTERS[i]} className="opt" aria-pressed={x.a === LETTERS[i]} onClick={() => e.answer(LETTERS[i])}><i>{LETTERS[i]}</i><span className="tx"><Tx>{o}</Tx><Figure test={e.test.id} file={q.oimages[i]} /></span></button>)}
        <div className="row"><Btn kind="p" run={() => e.next()}>Save and next</Btn><Btn kind="v" run={() => e.mark()}>{x.rev ? 'Remove review mark' : 'Mark for review and next'}</Btn><Btn run={() => e.clear()}>Clear</Btn>{e.cur > 0 && <Btn run={() => e.go(e.cur - 1)}>Previous</Btn>}</div>
      </section>
      <aside className="card" style={{ display: 'grid', gap: 14 }}><h3>{q.subject}</h3>
        <div className="pal">{e.questions.map((y, i) => y.subject === q.subject && <button type="button" key={y.id} className={e.status(y)} aria-current={i === e.cur ? 'true' : undefined} aria-label={`Question ${i + 1}`} onClick={() => e.go(i)}>{i + 1}</button>)}</div>
        <div className="g" style={{ '--w': '125px', gap: 8, fontSize: 14 }}>{KEY.map(([c, t]) => <span key={t} style={{ display: 'flex', gap: 8, alignItems: 'center' }}><i className={'k ' + c} />{count(c)} {t}</span>)}</div>
        <Btn kind="p" run={() => setAsk(true)}>Submit test</Btn></aside>
    </div>
    {ask && <Modal label="Submit your test" onClose={() => setAsk(false)}><h2>Submit your test?</h2><p>You answered {e.answered} of {e.questions.length} questions and have {tm(left)} left. You cannot change answers after submitting.</p><div className="row"><Btn kind="p" run={() => e.submit()}>Submit now</Btn><Btn run={() => setAsk(false)}>Keep writing</Btn></div></Modal>}
  </div>;
}
