// The result and analytics page. Both portals use it.
import { useState } from 'react';
import { Bars, Btn, Card, Table, Tabs, details, many, mn, pct, tm, when } from './ui.jsx';
import { COLORS, KINDS, NAMES, Score, byAccuracy, chapters, marksOf, subjects } from './results.js';
import QuestionView from './QuestionView.jsx';
import Scorecard from './Scorecard.jsx';

const Legend = () => <div className="row m" style={{ margin: '8px 0' }}>{KINDS.map(k => <span key={k}><i className="dot" style={{ background: COLORS[k] }} /> {NAMES[k]}</span>)}</div>;

function TimeChart({ at, qs, stat, open }) {
  const list = subjects(qs), [sub, setSub] = useState(list[0]);
  const x = qs.map((q, i) => i).filter(i => qs[i].subject === sub), max = Math.max(1, ...x.map(i => at.t[i])), long = x.find(i => at.t[i] === max);
  return <section className="card"><div className="row sp"><h2>Time on each question</h2><Tabs items={list.map(s => [s, s])} value={sub} onChange={setSub} /></div><Legend />
    <div className="scroll"><div className="cols" style={{ '--mw': '600px' }}>{x.map(i => <button type="button" key={i} onClick={() => open(i)} title={tm(at.t[i])} aria-label={`Question ${i + 1}, ${tm(at.t[i])}, ${NAMES[stat(i)]}`}><u style={{ height: at.t[i] / max * 150, background: COLORS[stat(i)] }} />{i + 1}</button>)}</div></div>
    <small>{long !== undefined ? `Longest: question ${long + 1}, ${tm(max)}, ${NAMES[stat(long)].toLowerCase()}. ` : 'No time recorded in this subject. '}<span className="noprint">Select a bar to open that question.</span></small></section>;
}
function QuestionList({ at, qs, test, stat, open }) {
  const [sub, setSub] = useState('All'), [show, setShow] = useState('all');
  const base = qs.map((q, i) => i).filter(i => sub === 'All' || qs[i].subject === sub);
  const pick = { all: () => true, w: i => stat(i) === 'w', s: i => stat(i) === 's', n: i => stat(i) === 'n', r: i => at.rev[i], c: i => stat(i) === 'c' }, x = base.filter(pick[show]);
  const names = [['all', 'All'], ['w', 'Wrong'], ['s', 'Skipped'], ['n', 'Never opened'], ['r', 'Marked for review'], ['c', 'Correct']];
  return <section className="card ql"><div className="top"><div className="row sp"><div><h2>Question by question</h2><small className="noprint">Select a question to see the answer and solution.</small></div><Tabs className="noprint" items={['All', ...subjects(qs)].map(s => [s, s])} value={sub} onChange={setSub} /></div>
    <Tabs className="noprint" items={names.map(([k, t]) => [k, `${t} ${base.filter(pick[k]).length}`])} value={show} onChange={setShow} /></div>
    {x.map(i => { const q = qs[i], k = stat(i); return <button type="button" className="qr" key={i} onClick={() => open(i)}><i style={{ background: COLORS[k], color: k === 'n' ? 'var(--ink)' : '#17130d' }}>{i + 1}</i><span><b>{q.chapter}</b><br /><small>{details(q.subject, q.concept, q.difficulty)}</small></span><span className="h">{NAMES[k]}</span><span className="h" title="Student answer, correct answer">{at.ans[i] || '–'} → <b>{q.key}</b></span><span className="h">{tm(at.t[i])}</span><b className={k === 'c' ? 'ok' : k === 'w' ? 'bad' : ''}>{k === 'c' ? '+' + test.mc : k === 'w' ? mn(-test.mw) : 0}</b></button>; })}
    {!x.length && <p style={{ padding: 18 }} className="m">No questions in this filter.</p>}</section>;
}

export default function Report({ result, back, admin }) {
  const { at, test, student: s, questions: qs, rank, pc, of } = result, [open, setOpen] = useState(null);
  const stat = i => Score.stat(at, qs[i], i), part = f => Score.sum(at, qs, marksOf(test), f), r = part(), max = qs.length * test.mc, share = r.m / max * 100, opened = r.c + r.w + r.s;
  let from = 0; const slices = KINDS.map(k => { const a = from; from += r[k] / qs.length * 100; return `${COLORS[k]} ${a}% ${from}%`; }).join(',');
  const levels = ['Easy', 'Medium', 'Hard'].filter(d => qs.some(q => q.difficulty === d));
  const workOn = sub => { const w = chapters(at, qs, test, sub).filter(c => c.a > 1).sort(byAccuracy)[0]; return !w ? 'Not enough attempts' : w.acc === 100 ? 'None, all correct' : `${w.ch} (${w.c} of ${w.a} right)`; };
  const cards = [['Accuracy', pct(r.acc), `${r.c} right of ${r.a} answered`], ['Time used', tm(r.t), `${tm(opened ? r.t / opened : 0)} per opened question`], ['Lost to wrong answers', mn(-r.w * test.mw), many(r.w, 'wrong answer')], ['Marked for review', at.rev.filter(Boolean).length, `${at.rev.filter((x, i) => x && Score.has(at.ans[i])).length} of them answered`]];
  const download = () => { const t = document.title; document.title = `${s.name} ${s.roll} scorecard`.replace(/[^\w .-]/g, ''); addEventListener('afterprint', () => { document.title = t; }, { once: true }); print(); };
  return <><div className="wrap noprint">
    <div className="row sp noprint"><Btn run={back}>← Back</Btn><Btn kind="p" run={download}>Download PDF</Btn></div>
    <section className="hero"><div style={{ display: 'grid', gap: 10 }}><p>{details(s.name, s.roll, s.cls && 'Class ' + s.cls, s.batch, s.section && 'section ' + s.section)}</p><h1>{test.name}</h1><p>Taken {when(at.started)}. {at.auto ? 'Submitted automatically when time ran out.' : 'Submitted by the student.'}{admin && at.away > 0 && ` Left the test window ${many(at.away, 'time')}.`}</p><div className="n"><b>{mn(r.m)}</b> / {max} marks</div><p>College rank {rank} of {of}, percentile {pc.toFixed(2)}{result.running && '. This can change while others are writing'}</p></div>
      <div className="ring" style={{ '--v': Math.max(0, share), '--s': '150px', '--in': 'var(--dk)', '--tr': 'var(--tr0)' }}><span><b className="n" style={{ fontSize: 26, color: '#fff' }}>{mn(share.toFixed(1))}%</b><br /><small style={{ color: '#e0d2af' }}>of total marks</small></span></div></section>
    <div className="g">{cards.map(c => <section className="card" key={c[0]}><p className="m">{c[0]}</p><div className="n big" style={{ margin: '8px 0' }}>{c[1]}</div><small>{c[2]}</small></section>)}</div>
    <section className="card row" style={{ gap: 24 }}><div className="ring" style={{ background: `radial-gradient(closest-side,var(--card) 72%,transparent 73%),conic-gradient(${slices})` }}><span><b className="n" style={{ fontSize: 26 }}>{qs.length}</b><br /><small>questions</small></span></div><div style={{ flex: '1 1 260px', display: 'grid', gap: 12 }}><h2>Every question at a glance</h2><div className="g" style={{ '--w': '190px', gap: 10 }}>{KINDS.map(k => <div className="card row sp" style={{ padding: '10px 14px' }} key={k}><span><i className="dot" style={{ background: COLORS[k] }} /> {NAMES[k]}</span><b className="n">{r[k]}</b></div>)}</div></div></section>
    <Card title="By subject"><Table head={['Subject', 'Marks', 'Correct', 'Wrong', 'Seen, skipped', 'Never opened', 'Time', 'Work on']} rows={subjects(qs).map(x => { const y = part(q => q.subject === x); return { key: x, cells: [<b>{x}</b>, `${mn(y.m)} / ${y.N * test.mc}`, <span className="ok">{y.c}</span>, <span className="bad">{y.w}</span>, y.s, y.n, tm(y.t), workOn(x)] }; })} /></Card>
    <div className="g" style={{ '--w': '330px' }}>
      <Card title="Accuracy by difficulty"><Bars empty="The question paper has no difficulty levels." rows={levels.map(d => { const y = part(q => q.difficulty === d); return { name: d, note: `${y.c} of ${y.a} answered`, width: y.acc || 0, value: pct(y.acc) }; })} /></Card>
      <Card title="Weakest chapters by accuracy"><Bars empty="Not enough answers yet. A chapter needs at least 2 answered questions." rows={chapters(at, qs, test).filter(c => c.a > 1).sort(byAccuracy).slice(0, 6).map(c => ({ name: c.ch, note: `${c.c} of ${c.a} right`, width: c.acc, value: pct(c.acc) }))} /></Card>
    </div>
    <TimeChart {...{ at, qs, stat }} open={setOpen} /><QuestionList {...{ at, qs, test, stat }} open={setOpen} />
    {open !== null && <QuestionView q={qs[open]} test={test} answer={at.ans[open]} who={admin ? 'Student answer' : 'Your answer'} onClose={() => setOpen(null)}
      result={{ kind: stat(open), name: { c: 'Correct', w: 'Wrong', s: 'Not answered', n: 'Not answered, never opened' }[stat(open)], marks: stat(open) === 'c' ? '+' + test.mc : stat(open) === 'w' ? mn(-test.mw) : '0', time: tm(at.t[open]) }}
      prev={open > 0 && (() => setOpen(open - 1))} next={open < qs.length - 1 && (() => setOpen(open + 1))} />}
  </div><Scorecard result={result} /></>;
}
