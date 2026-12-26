import { useState } from 'react';
import { Figure, LETTERS, Modal, ModalHead, Tx, details } from './ui.jsx';

// The question, its options with the right answer marked, and the solution. Leave out "answer" to show the question alone.
export function QuestionBody({ q, test, answer, who = 'Your answer', fold, locked }) {
  const keys = q.key.split(','), bonus = q.key === 'BONUS', [hide, setHide] = useState(false);
  return <div className="qb"><p className="q" style={{ whiteSpace: 'pre-line' }}><Tx>{q.text}</Tx></p><Figure test={test.id} file={q.image} />
    {bonus && <p className="ok"><b>Bonus question. Everyone gets full marks.</b></p>}
    {q.type === 'NUM' ? <div className="ops">{!bonus && q.key !== '?' && <div className="opt yes"><span className="tx">{q.key}</span><b className="tag">Correct answer</b></div>}{answer !== undefined && <div className="opt"><span className="tx">{answer || 'Not answered'}</span><b className="tag">{who}</b></div>}</div>
      : <div className="ops">{q.options.map((o, i) => { const l = LETTERS[i], right = keys.includes(l), mine = answer === l; return <div key={l} className={'opt' + (right ? ' yes' : mine ? ' mine' : '')}><i>{l}</i><span className="tx"><Tx>{o}</Tx><Figure test={test.id} file={q.oimages[i]} /></span>{(right || mine) && <b className="tag">{right ? 'Correct ✓' : ''}{mine && <span>{who}{right ? '' : ' ✗'}</span>}</b>}</div>; })}</div>}
    {locked && <p className="note1">{q.key === '?' ? 'The right answer and solution open' : 'The solution opens'} when all students have finished.</p>}
    {(q.solution || q.solimage) && <div className="sol">{fold ? <button type="button" className="link" aria-expanded={!hide} onClick={() => setHide(!hide)}>{hide ? 'Show solution' : 'Hide solution'}</button> : <h3>Solution</h3>}{!hide && <div className="solb"><p style={{ whiteSpace: 'pre-line' }}><Tx>{q.solution}</Tx></p><Figure test={test.id} file={q.solimage} /></div>}</div>}</div>;
}
// The same in a window, used on the admin's Questions page.
export default function QuestionView({ q, test, onClose, children }) {
  return <Modal label={`Question ${q.no}`} onClose={onClose}><ModalHead title={`Question ${q.no}`} onClose={onClose} /><small>{details(q.subject, q.chapter, q.concept, q.difficulty)}</small><QuestionBody q={q} test={test} />{children}</Modal>;
}
