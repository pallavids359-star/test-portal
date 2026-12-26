// The result and analytics page. Both portals use it.
import { useEffect, useRef, useState } from 'react';
import { Bars, Btn, Card, Table, Tabs, details, many, mn, pct, savePdf, tm, when } from './ui.jsx';
import { COLORS, KINDS, NAMES, Score, byAccuracy, chapters, marksOf, subjects } from './results.js';
import { QuestionBody } from './QuestionView.jsx';
import Scorecard from './Scorecard.jsx';

const Legend = () => <div className="row m" style={{ margin: '8px 0' }}>{KINDS.map(k => <span key={k}><i className="dot" style={{ background: COLORS[k] }} /> {NAMES[k]}</span>)}</div>;

function TimeChart({ at, qs, stat, open }) {
  const list = subjects(qs), [sub, setSub] = useState(list[0]);
  const x = qs.map((q, i) => i).filter(i => qs[i].subject === sub), max = Math.max(1, ...x.map(i => at.t[i])), long = x.find(i => at.t[i] === max);
  return <section className="card"><div className="row sp"><h2>Time on each question</h2><Tabs items={list.map(s => [s, s])} value={sub} onChange={setSub} /></div><Legend />
    <div className="scroll"><div className="cols" style={{ '--mw': '600px' }}>{x.map(i => <button type="button" key={i} onClick={() => open(i)} title={tm(at.t[i])} aria-label={`Question ${i + 1}, ${tm(at.t[i])}, ${NAMES[stat(i)]}`}><u style={{ height: at.t[i] / max * 150, background: COLORS[stat(i)] }} />{i + 1}</button>)}</div></div>
    <small>{long !== undefined ? `Longest: question ${long + 1}, ${tm(max)}, ${NAMES[stat(long)].toLowerCase()}. ` : 'No time recorded in this subject. '}<span className="noprint">Select a bar to open that question.</span></small></section>;
}
// Each row opens in place and shows the question, both answers and the solution.
function QuestionList({ at, qs, cls, test, stat, jump, admin, locked }) {
  const [sub, setSub] = useState('All'), [show, setShow] = useState('all'), [open, setOpen] = useState(null), box = useRef();
  useEffect(() => { if (jump) { setSub('All'); setShow('all'); setOpen(jump.i); } }, [jump]); // a bar was selected in the time chart
  useEffect(() => { if (jump && open === jump.i) box.current?.querySelector(`[data-i="${open}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [jump, open]);
  const base = qs.map((q, i) => i).filter(i => sub === 'All' || qs[i].subject === sub);
  const pick = { all: () => true, w: i => stat(i) === 'w', s: i => stat(i) === 's', n: i => stat(i) === 'n', r: i => at.rev[i], c: i => stat(i) === 'c' }, x = base.filter(pick[show]);
  const names = [['all', 'All'], ['w', 'Wrong'], ['s', 'Skipped'], ['n', 'Never opened'], ['r', 'Marked for review'], ['c', 'Correct']];
  return <section className="card ql" ref={box}><div className="top"><div className="row sp"><div><h2>Question by question</h2><small>{locked ? 'Select a question to see it with your answer. The right answers and solutions open when all students have finished.' : `Select a question to see it with ${admin ? 'the student\'s' : 'your'} answer, the right answer and the solution.`}</small></div><Tabs items={['All', ...subjects(qs)].map(s => [s, s])} value={sub} onChange={setSub} /></div>
    <Tabs items={names.map(([k, t]) => [k, `${t} ${base.filter(pick[k]).length}`])} value={show} onChange={setShow} /></div>
    <div className="qr qh" aria-hidden="true"><span>Q</span><span>Chapter and topic</span><span className="h">Result</span><span className="h">{admin ? 'Student' : 'You'} → Correct</span><span className="h">Time</span><span className="h">Class got it right</span><span>Marks</span><span /></div>
    {x.map(i => { const q = qs[i], k = stat(i), on = open === i, c = cls[i], time = <>{tm(at.t[i])}<br /><small>average {tm(c.avg)}</small></>; return <div className={'qi' + (on ? ' on' : '')} key={i} data-i={i}>
      <button type="button" className="qr" aria-expanded={on} onClick={() => setOpen(on ? null : i)}><i style={{ background: COLORS[k], color: k === 'n' ? 'var(--ink)' : '#17130d' }}>{i + 1}</i><span><b>{q.chapter}</b><br /><small>{details(q.subject, q.concept, q.difficulty)}</small></span><span className={'h ' + (k === 'c' ? 'cg' : k === 'w' ? 'cr' : 'soft')}>{NAMES[k]}</span><span className="h ya"><span>{at.ans[i] || '–'}</span> → {q.key === '?' ? <small>later</small> : <b>{q.key}</b>}</span><span className="h">{time}</span><span className="h cl"><s><u style={{ width: c.right + '%' }} /></s>{c.right.toFixed(0)}%</span><b className={k === 'c' ? 'cg' : k === 'w' ? 'cr' : ''}>{k === 'c' ? '+' + test.mc : k === 'w' ? mn(-test.mw) : 0}</b><span className="chev" aria-hidden="true">›</span></button>
      {on && <div className="qopen"><p className="m">{NAMES[k]}. Time {tm(at.t[i])}, class average {tm(c.avg)}. {c.right.toFixed(0)}% of the class got it right.</p><QuestionBody q={q} test={test} answer={at.ans[i]} who={admin ? 'Student answer' : 'Your answer'} fold locked={locked} /></div>}
    </div>; })}
    {!x.length && <p style={{ padding: 18 }} className="m">No questions in this filter.</p>}</section>;
}

export default function Report({ result, back, admin }) {
  const { at, test, student: s, questions: qs, rank, pc, of } = result, [jump, setJump] = useState(null), wait = result.wait;
  const stat = i => Score.stat(at, qs[i], i), part = f => Score.sum(at, qs, marksOf(test), f), r = part(), max = qs.length * test.mc, share = r.m / max * 100, opened = r.c + r.w + r.s;
  let from = 0; const slices = KINDS.map(k => { const a = from; from += r[k] / qs.length * 100; return `${COLORS[k]} ${a}% ${from}%`; }).join(',');
  const levels = ['Easy', 'Medium', 'Hard'].filter(d => qs.some(q => q.difficulty === d));
  const workOn = sub => { const w = chapters(at, qs, test, sub).filter(c => c.a > 1).sort(byAccuracy)[0]; return !w ? 'Not enough attempts' : w.acc === 100 ? 'None, all correct' : `${w.ch} (${w.c} of ${w.a} right)`; };
  const cards = [['Accuracy', pct(r.acc), `${r.c} right of ${r.a} answered`], ['Time used', tm(r.t), `${tm(opened ? r.t / opened : 0)} per opened question`], ['Lost to wrong answers', mn(-r.w * test.mw), many(r.w, 'wrong answer')], ['Marked for review', at.rev.filter(Boolean).length, `${at.rev.filter((x, i) => x && Score.has(at.ans[i])).length} of them answered`]];
  const download = () => savePdf(`${s.name} ${s.roll} scorecard`);
  return <><div className="wrap noprint">
    <div className="row sp noprint"><Btn run={back}>← Back</Btn><Btn kind="p" run={download}>Download PDF</Btn></div>
    <section className="hero"><div style={{ display: 'grid', gap: 10 }}><p>{details(s.name, s.roll, s.cls && 'Class ' + s.cls, s.batch, s.section && 'section ' + s.section)}</p><h1>{test.name}</h1><p>Taken {when(at.started)}. {at.auto === 2 ? 'Submitted automatically after leaving the test 3 times.' : at.auto === 3 ? 'Submitted when the college stopped the test.' : at.auto ? 'Submitted automatically when time ran out.' : 'Submitted by the student.'}{admin && at.away > 0 && ` Left the test window ${many(at.away, 'time')}.`}</p><div className="n"><b>{mn(r.m)}</b> / {max} marks</div><p>{rank == null ? `Your rank appears when all students have finished. ${wait.done} of ${wait.total} have finished.` : `College rank ${rank} of ${of}, percentile ${pc.toFixed(2)}`}</p></div>
      <div className="ring" style={{ '--v': Math.max(0, share), '--s': '150px', '--in': 'var(--dk)', '--tr': 'var(--tr0)' }}><span><b className="n" style={{ fontSize: 26, color: '#fff' }}>{mn(share.toFixed(1))}%</b><br /><small style={{ color: '#e6edff' }}>of total marks</small></span></div></section>
    <div className="g">{cards.map(c => <section className="card" key={c[0]}><p className="m">{c[0]}</p><div className="n big" style={{ margin: '8px 0' }}>{c[1]}</div><small>{c[2]}</small></section>)}</div>
    <section className="card row" style={{ gap: 24 }}><div className="ring" style={{ background: `radial-gradient(closest-side,var(--card) 72%,transparent 73%),conic-gradient(${slices})` }}><span><b className="n" style={{ fontSize: 26 }}>{qs.length}</b><br /><small>questions</small></span></div><div style={{ flex: '1 1 260px', display: 'grid', gap: 12 }}><h2>Every question at a glance</h2><div className="g" style={{ '--w': '190px', gap: 10 }}>{KINDS.map(k => <div className="card row sp" style={{ padding: '10px 14px' }} key={k}><span><i className="dot" style={{ background: COLORS[k] }} /> {NAMES[k]}</span><b className="n">{r[k]}</b></div>)}</div></div></section>
    <Card title="By subject"><Table head={['Subject', 'Marks', 'Correct', 'Wrong', 'Seen, skipped', 'Never opened', 'Time', 'Work on']} rows={subjects(qs).map(x => { const y = part(q => q.subject === x); return { key: x, cells: [<b>{x}</b>, `${mn(y.m)} / ${y.N * test.mc}`, <span className="ok">{y.c}</span>, <span className="bad">{y.w}</span>, y.s, y.n, tm(y.t), workOn(x)] }; })} /></Card>
    <div className="g" style={{ '--w': '330px' }}>
      <Card title="Accuracy by difficulty"><Bars empty="The question paper has no difficulty levels." rows={levels.map(d => { const y = part(q => q.difficulty === d); return { name: d, note: `${y.c} of ${y.a} answered`, width: y.acc || 0, value: pct(y.acc) }; })} /></Card>
      <Card title="Weakest chapters by accuracy"><Bars empty="Not enough answers yet. A chapter needs at least 2 answered questions." rows={chapters(at, qs, test).filter(c => c.a > 1).sort(byAccuracy).slice(0, 6).map(c => ({ name: c.ch, note: `${c.c} of ${c.a} right`, width: c.acc, value: pct(c.acc) }))} /></Card>
    </div>
    <TimeChart {...{ at, qs, stat }} open={i => setJump({ i })} /><QuestionList {...{ at, qs, test, stat, jump, admin }} locked={wait?.answers} cls={result.cls} />
  </div><Scorecard result={result} /></>;
}
