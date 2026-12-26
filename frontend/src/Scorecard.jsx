// The one-page A4 scorecard. It is hidden on the screen and used only for "Download PDF".
import logo from './logo.png';
import { COLLEGE, PLACE } from './site.js';
import { many, mn, pct, tm, when } from './ui.jsx';
import { Score, byAccuracy, chapters, marksOf, subjects } from './results.js';

// Grade from the share of total marks. Change the limits here if the college uses others.
const GRADES = [[80, 'A', 'Excellent'], [60, 'B', 'Very good'], [40, 'C', 'Good'], [20, 'D', 'Can improve'], [-Infinity, 'E', 'Needs work']];
const plus = x => (x > 0 ? '+' : '') + mn(x);

export default function Scorecard({ result }) {
  const { at, test, student: s, questions: qs, rank, of } = result, sum = f => Score.sum(at, qs, marksOf(test), f), r = sum(), max = qs.length * test.mc, share = r.m / max * 100, [, grade, word] = GRADES.find(g => share >= g[0]);
  const line = (name, x, last) => <tr key={name} className={last ? 'tot' : ''}><td>{name}</td><td className="cg">{x.c} ({plus(x.c * test.mc)})</td><td className="cr">{x.w} ({mn(-x.w * test.mw)})</td><td>{x.s + x.n}</td><td>{x.N}</td><td><b>{last ? `${mn(x.m)} / ${max}` : `${mn(x.m)} / ${x.N * test.mc}`}</b></td><td>{pct(x.acc)}</td></tr>;
  const weak = chapters(at, qs, test).filter(c => c.a).sort(byAccuracy).slice(0, 5);
  return <div className="score">
    <header><img src={logo} alt="" /><div><h1>{COLLEGE}</h1><p className="t">Candidate scorecard and diagnostic report</p><p className="e"><span>Exam: {test.name}</span><span>Date: {when(at.started)}</span></p></div></header>
    <div className="in">
      <dl><div><dt>Candidate name</dt><dd>{s.name}</dd></div><div><dt>Exam type</dt><dd>JEE Main mock test</dd></div><div><dt>Register number</dt><dd>{s.roll}</dd></div><div><dt>College rank</dt><dd className="hi">{rank == null ? 'After all finish' : `${rank} of ${of}`}</dd></div>{s.batch && <div><dt>Program</dt><dd>{s.batch}</dd></div>}<div><dt>Time used</dt><dd>{tm(r.t)}</dd></div></dl>
      <div className="tiles">{[['t1', 'Total score', `${mn(r.m)} / ${max}`, `${mn(share.toFixed(1))}% of marks`], ['t2', 'Performance', grade, word], ['t3', 'Correct answers', r.c, `Accuracy ${pct(r.acc)}`], ['t4', 'Incorrect / skipped', `${r.w} / ${r.s + r.n}`, `${r.w} wrong, ${r.s + r.n} skipped`]].map(x => <div key={x[1]} className={x[0]}><span>{x[1]}</span><b>{x[2]}</b><small>{x[3]}</small></div>)}</div>
      <h2>Subject-wise performance</h2>
      <table><thead><tr>{['Subject', 'Correct (+)', 'Incorrect (−)', 'Skipped', 'Questions', 'Marks', 'Accuracy'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{subjects(qs).map(x => line(x, sum(q => q.subject === x)))}{line('Overall total', r, true)}</tbody></table>
      {weak.length > 0 && <><h2>Chapters to work on</h2><table><thead><tr><th>Chapter</th><th>Subject</th><th>Right</th><th>Answered</th><th>Accuracy</th></tr></thead><tbody>{weak.map(c => <tr key={c.su + c.ch}><td>{c.ch}</td><td>{c.su}</td><td>{c.c}</td><td>{c.a}</td><td><b>{pct(c.acc)}</b></td></tr>)}</tbody></table></>}
      <p className="f">Marks: {plus(test.mc)} for a correct answer, {mn(-test.mw)} for a wrong answer. Accuracy is correct out of answered. Performance by share of total marks: A 80% or more, B 60%, C 40%, D 20%, E below 20%.</p>
    </div>
    <footer>{COLLEGE}, {PLACE}<span>{many(of, 'student')} wrote this test</span></footer>
  </div>;
}
