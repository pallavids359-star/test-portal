import { Btn, Figure, LETTERS, Modal, ModalHead, Tx, details } from './ui.jsx';
// The full question with its key and solution. Leave out "answer" to show the question alone.
export default function QuestionView({ q, test, answer, who = 'Your answer', onClose, children, result, prev, next }) {
  const keys = q.key.split(','), bonus = q.key === 'BONUS';
  return <Modal label={`Question ${q.no}`} onClose={onClose}>
    <ModalHead title={`Question ${q.no}`} onClose={onClose} />
    {result && <div className={'verdict ' + result.kind}><b>{result.name}</b><span>Marks <b>{result.marks}</b></span><span>Time <b>{result.time}</b></span></div>}
    <small>{details(q.subject, q.chapter, q.concept, q.difficulty)}</small>
    <p className="q" style={{ whiteSpace: 'pre-line' }}><Tx>{q.text}</Tx></p><Figure test={test.id} file={q.image} />
    {bonus && <p className="ok"><b>Bonus question. Everyone gets full marks.</b></p>}
    {q.type === 'NUM' ? <p>{!bonus && <>Correct answer: <b className="ok">{q.key}</b><br /></>}{answer !== undefined && <>{who}: <b>{answer || '–'}</b></>}</p>
      : q.options.map((o, i) => { const l = LETTERS[i], right = keys.includes(l), mine = answer === l; return <div key={l} className="opt" style={right ? { border: '2px solid var(--okf)' } : mine ? { border: '2px solid var(--badf)' } : undefined}><i>{l}</i><span className="tx"><Tx>{o}</Tx><Figure test={test.id} file={q.oimages[i]} />{right && <b className="ok"> Correct answer</b>}{mine && <b> {who}</b>}</span></div>; })}
    {(q.solution || q.solimage) && <div><h3>Solution</h3><p style={{ whiteSpace: 'pre-line' }}><Tx>{q.solution}</Tx></p><Figure test={test.id} file={q.solimage} /></div>}
    {children}
    {result && <div className="row sp"><Btn disabled={!prev} run={prev || (() => { })}>← Previous</Btn><Btn kind="p" disabled={!next} run={next || (() => { })}>Next →</Btn></div>}
  </Modal>;
}
