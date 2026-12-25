import { useState } from 'react';
import { api, toast } from '../api.js';
import { Btn, ErrorBox, Figure, Form, Modal, PageHead, Tabs, Tx, Upload, many, pct } from '../ui.jsx';
import { Score, subjects } from '../results.js';
import QuestionView from '../QuestionView.jsx';
import QuestionForm from './QuestionForm.jsx';

// The whole paper on one page, for lecturers to read before publishing.
function Paper({ list, test, open, right }) {
  return <div className="paper">{list.map(({ q, i }) => <section className="card step" key={q.id}><div className="row sp"><span className="row"><b className="qno">{q.no}</b><span><b>{q.chapter}</b>{q.concept && <span className="m"> · {q.concept}</span>}</span></span><span className="row" style={{ gap: 6 }}><span className="pill">{q.type === 'NUM' ? 'Numerical' : 'Single correct'}</span>{q.difficulty && <span className="pill">{q.difficulty}</span>}{right && <span className="pill">{right(i)} got it right</span>}</span></div>
    {q.key === 'BONUS' && <p className="ok"><b>Bonus question. Everyone gets full marks.</b></p>}
    <p className="q" style={{ whiteSpace: 'pre-line' }}><Tx>{q.text}</Tx></p><Figure test={test.id} file={q.image} />
    {q.type === 'NUM' ? <p>Correct answer: <b className="ok">{q.key}</b></p> : <div className="ops">{q.options.map((o, i) => { const right = q.key.split(',').includes('ABCD'[i]); return <div key={i} className={'opt' + (right ? ' right' : '')}><i>{'ABCD'[i]}</i><span className="tx"><Tx>{o}</Tx><Figure test={test.id} file={q.oimages[i]} /></span>{right && <b className="ok" style={{ marginInlineStart: 'auto' }}>Correct</b>}</div>; })}</div>}
    {(q.solution || q.solimage) && <details><summary>Show solution</summary><p style={{ whiteSpace: 'pre-line', marginTop: 8 }}><Tx>{q.solution}</Tx></p><Figure test={test.id} file={q.solimage} /></details>}
    <div className="acts">{open(q)}</div></section>)}</div>;
}
export default function Questions({ home, test, data, pick, refresh, loading }) {
  const [box, setBox] = useState(null), [error, setError] = useState(null), [sub, setSub] = useState('All'), close = () => setBox(null);
  const paper = box?.kind === 'paper' && <Modal label="New question paper" onClose={close}><h2>New question paper</h2><Form button="Create" onCancel={close} onSave={async v => { const r = await api('/a/tests', { name: v.name, draft: true }); close(); await refresh(r.id); }}><label>Name<input name="name" maxLength={120} placeholder="JEE Main mock test 1" required /></label><small>Choose the date and time later on the CBT Test page.</small></Form></Modal>;
  if (!test) return <><PageHead title="Questions" /><section className="card step"><h2>Start with a question paper</h2><p className="m">Give the paper a name, then add the questions.</p><div><Btn kind="p" run={() => setBox({ kind: 'paper' })}>New question paper</Btn></div></section>{paper}</>;
  if (loading || !data) return <p className="m">Loading…</p>;
  const { questions: qs, rows, attempts } = data, locked = attempts.length > 0, view = qs.find(q => q.id === box?.id);
  if (box?.kind === 'form') return <QuestionForm test={test} questions={qs} edit={view} close={close} refresh={refresh} />;
  const work = async f => { setError(null); try { toast(await f()); close(); await refresh(); } catch (e) { if (e.status === 401) throw e; setError(e); close(); scrollTo(0, 0); } };
  const upload = (file, mode) => work(async () => { const f = new FormData(); f.append('file', file); const r = await api(`/a/tests/${test.id}/questions?mode=${mode}`, f); return `${r.count} questions uploaded. ${r.warnings.join(' ')}`; });
  const pictures = files => work(async () => { let n = 0; const bad = []; for (let i = 0; i < files.length; i += 20) { const f = new FormData(); files.slice(i, i + 20).forEach(x => f.append('files', x, x.name)); const r = await api(`/a/tests/${test.id}/images`, f); n += r.saved; bad.push(...r.bad); } return `Pictures uploaded: ${n}.${bad.length ? ` Not accepted: ${bad.join(', ')}` : ''}`; });
  const list = subjects(qs), at = list.includes(sub) ? sub : 'All', shown = qs.map((q, i) => ({ q, i })).filter(x => at === 'All' || x.q.subject === at), right = i => pct(rows.filter(s => Score.stat(s.at, qs[i], i) === 'c').length / rows.length * 100);
  return <><PageHead title="Questions" text={`${test.name}, ${many(qs.length, 'question')}`}>{pick}<Btn run={() => setBox({ kind: 'paper' })}>New question paper</Btn></PageHead><ErrorBox error={error} />
    {locked ? <section className="card"><b>Students have started this test, so the paper is locked.</b><p className="m">You can still correct an answer key.</p></section>
      : <div className="g" style={{ '--w': '320px' }}><section className="card step"><h2>Add one by one</h2><p className="m">Type the question and options, or paste pictures. See it as the student will.</p><div><Btn kind="p" run={() => setBox({ kind: 'form' })}>Add a question</Btn></div></section>
        <section className="card step"><h2>Add in bulk</h2><p className="m">Fill the Excel template and upload all questions together. Then upload their pictures.</p><div className="row"><Upload label="Upload Excel" accept=".xlsx" onFiles={([f]) => qs.length ? setBox({ kind: 'mode', file: f }) : upload(f, 'add')} /><Upload kind="" label="Upload pictures" accept=".png,.jpg,.jpeg,.gif,.webp" multiple onFiles={pictures} /><a className="b" href="/api/a/template/questions">Excel template</a></div></section></div>}
    {test.missing.length > 0 && <div className="card err"><b>Pictures still missing: {test.missing.length}</b><ul>{test.missing.map(x => <li key={x}>{x}</li>)}</ul></div>}
    {qs.length > 0 ? <Tabs items={['All', ...list].map(s => [s, `${s} ${s === 'All' ? qs.length : qs.filter(q => q.subject === s).length}`])} value={at} onChange={setSub} />
      : <section className="card"><p className="m">No questions yet. JEE Main has 75: 25 each in Physics, Chemistry and Mathematics.</p></section>}
    <Paper list={shown} test={test} right={rows.length > 0 && right} open={q => locked ? <button type="button" className="link" onClick={() => setBox({ kind: 'view', id: q.id })}>Correct key</button> : <><button type="button" className="link" onClick={() => setBox({ kind: 'form', id: q.id })}>Edit</button><button type="button" className="link" onClick={() => setBox({ kind: 'del', id: q.id })}>Delete</button></>} />
    {paper}
    {box?.kind === 'mode' && <Modal label="Upload questions" onClose={close}><h2>This paper already has {many(qs.length, 'question')}</h2><p>What should happen with the questions in {box.file.name}?</p><div className="row"><Btn kind="p" run={() => upload(box.file, 'add')}>Add to the paper</Btn><Btn run={() => upload(box.file, 'replace')}>Replace all questions</Btn><Btn run={close}>Cancel</Btn></div></Modal>}
    {box?.kind === 'del' && view && <Modal label="Delete question" onClose={close}><h2>Delete question {view.no}?</h2><p className="q"><Tx>{view.text}</Tx></p><div className="row"><Btn kind="p" run={() => work(async () => { await api('/a/questions/' + view.id, undefined, { method: 'DELETE' }); return 'Question deleted.'; })}>Delete question</Btn><Btn run={close}>Keep it</Btn></div></Modal>}
    {box?.kind === 'view' && view && <QuestionView q={view} test={test} onClose={close}>{locked && <Form className="card step" button="Save key and re-score everyone" onSave={async v => { await api(`/a/questions/${view.id}/key`, { key: v.bonus ? 'BONUS' : v.key }, { method: 'PUT' }); toast(`Key saved. ${many(rows.length, 'student')} re-scored.`); close(); await refresh(); }}><label>Correct the answer key<input name="key" defaultValue={view.key === 'BONUS' ? '' : view.key} autoComplete="off" /></label><small>{view.type === 'MCQ' ? 'A, B, C or D. For two correct options, type both, such as B,D.' : 'A number, a range such as 12.4 to 12.6, or two answers such as 13 or 15.'}</small><label className="row"><input type="checkbox" name="bonus" defaultChecked={view.key === 'BONUS'} /> Wrong question: give everyone full marks</label></Form>}</QuestionView>}
  </>;
}
