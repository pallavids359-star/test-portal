// Add or edit one question. Pictures can be uploaded, or pasted with Ctrl+V.
import { useRef, useState } from 'react';
import { api, fail, toast } from '../api.js';
import { Btn, Figure, LETTERS, PageHead, Tx, Upload, many } from '../ui.jsx';
import { SYLLABUS } from './syllabus.js';

const EMPTY = { subject: '', type: 'MCQ', text: '', options: ['', '', '', ''], oimages: ['', '', '', ''], key: '', solution: '', chapter: '', concept: '', difficulty: 'Medium', image: '', solimage: '' };
const PICS = '.png,.jpg,.jpeg,.gif,.webp', OTHER = '+';
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// A list to choose from, with a box for typing something that is not in the list.
function Choose({ label, value, onChange, options, disabled }) {
  const [typing, setTyping] = useState(false), list = [...options]; if (value && !typing && !list.some(x => same(x, value))) list.push(value);
  return <label>{label}{typing ? <input autoFocus value={value} onChange={e => onChange(e.target.value)} onBlur={() => { if (!value.trim()) setTyping(false); }} placeholder={`Type the ${label.toLowerCase()}`} />
    : <select disabled={disabled} value={list.find(x => same(x, value)) || ''} onChange={e => { if (e.target.value === OTHER) { onChange(''); setTyping(true); } else onChange(e.target.value); }}><option value="">Choose {label.toLowerCase()}</option>{list.map(x => <option key={x}>{x}</option>)}<option value={OTHER}>Type another {label.toLowerCase()}…</option></select>}</label>;
}

export default function QuestionForm({ test, questions, edit, close, refresh }) {
  const [q, setQ] = useState(() => edit ? { ...EMPTY, ...edit, options: edit.type === 'MCQ' ? edit.options : EMPTY.options, oimages: EMPTY.oimages.map((x, i) => edit.oimages[i] || '') } : EMPTY), [err, setErr] = useState(''), [round, setRound] = useState(0), top = useRef();
  const set = x => { setErr(''); setQ(o => ({ ...o, ...(typeof x === 'function' ? x(o) : x) })); };
  // "spot" says where a picture goes: "image", "solimage", or 0 to 3 for an option.
  const place = (spot, name) => set(o => typeof spot === 'number' ? { oimages: o.oimages.map((x, i) => i === spot ? name : x) } : { [spot]: name });
  const send = async (spot, file) => {
    const ext = EXT[file.type]; if (!ext) return toast('This is not a PNG, JPG, GIF or WebP picture.');
    const name = `q-${Date.now()}-${Math.floor(Math.random() * 1e4)}.${ext}`, f = new FormData(); f.append('files', file, name);
    try { const r = await api(`/a/tests/${test.id}/images`, f); if (!r.saved) throw new Error('This picture could not be read.'); place(spot, name); } catch (e) { fail(e); }
  };
  const onPaste = spot => e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')); if (f && !e.clipboardData.getData('text/plain')) { e.preventDefault(); e.stopPropagation(); send(spot, f); } };
  const paste = async spot => { // the Paste button works only where the browser allows it
    if (!navigator.clipboard?.read) return toast('Click the box and press Ctrl+V to paste a picture.');
    try { for (const item of await navigator.clipboard.read()) { const t = item.types.find(x => EXT[x]); if (t) return await send(spot, await item.getType(t)); } toast('There is no picture to paste. Copy a picture first.'); } catch { toast('Click the box and press Ctrl+V to paste a picture.'); }
  };
  const Tools = (spot, name, has) => <><Upload kind="" label={has ? 'Change' : 'Upload'} name={`Upload ${name}`} accept={PICS} onFiles={([f]) => send(spot, f)} /><Btn aria-label={`Paste ${name}`} run={() => paste(spot)}>Paste</Btn></>;
  const box = (spot, name, file) => <div className="pbox" tabIndex={0} aria-label={`${name}, press Ctrl+V to paste`} onPaste={onPaste(spot)}>{Tools(spot, name, file)}{file ? <><img src={`/img/${test.id}/${file}`} alt={name} /><Btn run={() => place(spot, '')}>Remove</Btn></> : <span className="hint">or click this box and press Ctrl+V</span>}</div>;

  const save = async more => {
    try { await api(edit ? '/a/questions/' + edit.id : `/a/tests/${test.id}/question`, q, { method: edit ? 'PUT' : 'POST' }); } catch (e) { if (e.status === 401) throw e; setErr(e.message); return; }
    toast('Question saved.'); await refresh();
    if (!more) return close();
    setQ(o => ({ ...EMPTY, subject: o.subject, type: o.type, chapter: o.chapter, concept: o.concept, difficulty: o.difficulty })); setRound(n => n + 1); scrollTo(0, 0); top.current?.focus({ preventScroll: true });
  };
  const used = (k, f = () => true) => [...new Set(questions.filter(f).map(x => x[k]).filter(Boolean))], inSub = x => same(x.subject, q.subject);
  const names = [...Object.keys(SYLLABUS), ...used('subject').filter(s => !Object.keys(SYLLABUS).some(x => same(x, s)))], sub = Object.keys(SYLLABUS).find(s => same(s, q.subject)), known = SYLLABUS[sub] || [], chapters = [...known, ...used('chapter', inSub).filter(c => !known.some(x => same(x, c)))];
  const here = questions.filter(inSub).length;
  return <><PageHead title={edit ? `Edit question ${edit.no}` : 'Add question'} text={`${test.name}, ${many(questions.length, 'question')}${q.subject ? `, ${here} in ${q.subject}` : ''}`}><Btn run={close}>← All questions</Btn></PageHead>
    <div className="qf" key={round}>
      <section className="card step"><h2>Where it belongs</h2><div className="g" style={{ '--w': '210px' }}>
        <Choose label="Subject" value={q.subject} options={names} onChange={subject => set({ subject, chapter: '', concept: '' })} />
        <Choose key={'c' + q.subject} label="Chapter" disabled={!q.subject} value={q.chapter} options={chapters} onChange={chapter => set({ chapter, concept: '' })} />
        <label>Topic<input list="topics" value={q.concept} onChange={e => set({ concept: e.target.value })} placeholder="Such as Friction" /></label><datalist id="topics">{used('concept', x => inSub(x) && same(x.chapter, q.chapter)).map(x => <option key={x} value={x} />)}</datalist></div></section>
      <section className="card step">
        <div className="g" style={{ '--w': '210px' }}><label>Type<select value={q.type} onChange={e => set({ type: e.target.value, key: '' })}><option value="MCQ">One correct answer</option><option value="NUM">Numerical answer</option></select></label>
          <label>Difficulty<select value={q.difficulty} onChange={e => set({ difficulty: e.target.value })}>{['Easy', 'Medium', 'Hard'].map(d => <option key={d}>{d}</option>)}</select></label></div>
        <label>Question<textarea ref={top} value={q.text} onPaste={onPaste('image')} onChange={e => set({ text: e.target.value })} placeholder="Type the question. You can also paste a picture here (Ctrl+V)." /><span className="hint">For an equation, type LaTeX between dollar signs: <code>{'$\\frac{1}{2}mv^2$'}</code></span></label>
        <div className="step" style={{ gap: 6 }}><small>Question picture (optional)</small>{box('image', 'question picture', q.image)}</div>
        {q.type === 'MCQ' ? <fieldset className="step" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}><legend style={{ padding: 0, marginBottom: 8 }}><small>Options: select the correct answer</small></legend>
          {LETTERS.map((l, i) => <div className={'orow' + (q.key.split(',').includes(l) ? ' yes' : '')} key={l} onPaste={onPaste(i)}><b>{l}</b><input aria-label={'Option ' + l} value={q.options[i]} onChange={e => set(o => ({ options: o.options.map((x, j) => j === i ? e.target.value : x) }))} placeholder={`Option ${l} (type, or paste a picture)`} />
            <div className="r">{Tools(i, 'option ' + l + ' picture', q.oimages[i])}<label className="ok1"><input type="radio" name="key" aria-label={`${l} is correct`} checked={q.key.split(',').includes(l)} onChange={() => set({ key: l })} />Correct</label></div>
            {q.oimages[i] && <div className="pic"><img src={`/img/${test.id}/${q.oimages[i]}`} alt={`Option ${l}`} /><Btn run={() => place(i, '')}>Remove</Btn></div>}</div>)}</fieldset>
          : <label style={{ maxWidth: 360 }}>Correct answer<input value={q.key} onChange={e => set({ key: e.target.value })} placeholder="12.5, or 12.4 to 12.6, or 13 or 15" /></label>}
        <label>Solution (shown after the test)<textarea value={q.solution} onPaste={onPaste('solimage')} onChange={e => set({ solution: e.target.value })} /></label>
        <div className="step" style={{ gap: 6 }}><small>Solution picture (optional)</small>{box('solimage', 'solution picture', q.solimage)}</div>
      </section></div>
    {err && <div className="card err bad" role="alert">{err}</div>}
    <div className="row"><Btn kind="p" run={() => save(false)}>{edit ? 'Save changes' : 'Save question'}</Btn>{!edit && <Btn run={() => save(true)}>Save and add another</Btn>}<button type="button" className="link" onClick={close}>Cancel</button></div>
    <section className="card step"><h2>How the student sees it</h2><p className="q" style={{ whiteSpace: 'pre-line' }}>{q.text ? <Tx>{q.text}</Tx> : <span className="m">Your question appears here as you type.</span>}</p><Figure test={test.id} file={q.image} />
      {q.type === 'MCQ' ? q.options.map((o, i) => <div key={i} className="opt"><i>{LETTERS[i]}</i><span className="tx"><Tx>{o}</Tx><Figure test={test.id} file={q.oimages[i]} /></span></div>) : <p className="m">The student types a number.</p>}
      {q.solution && <div><h3>Solution</h3><p style={{ whiteSpace: 'pre-line' }}><Tx>{q.solution}</Tx></p></div>}</section></>;
}
