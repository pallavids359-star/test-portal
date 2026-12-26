// The pop-ups for one student: add or edit, suspend, remove. Two pages use them.
import { api, toast } from '../api.js';
import { Btn, Form, Modal } from '../ui.jsx';
export default function StudentForms({ box, close, refresh, removed }) {
  const s = box?.s;
  return <>
    {box?.kind === 'form' && <Modal label="Student details" onClose={close}><h2>{s ? 'Edit student' : 'Add a student'}</h2><Form button="Save student" onCancel={close} onSave={async v => { await api(s ? '/a/students/' + s.id : '/a/student', v, { method: s ? 'PUT' : 'POST' }); toast('Student saved.'); close(); await refresh(); }}><div className="g" style={{ '--w': '220px' }}>{[['name', 'Name', 1], ['roll', 'Register number', 1], ['batch', 'Program'], ['cls', 'Class'], ['section', 'Section']].map(([k, l, r]) => <label key={k}>{l}<input name={k} defaultValue={s?.[k] || ''} required={!!r} autoComplete="off" /></label>)}</div></Form></Modal>}
    {box?.kind === 'del' && <Modal label="Remove student" onClose={close}><h2>Remove {s.name}?</h2><p>{s.roll} will no longer be able to sign in.</p><div className="row"><Btn kind="p" run={async () => { await api('/a/students/' + s.id, undefined, { method: 'DELETE' }); toast('Student removed.'); close(); removed?.(); await refresh(); }}>Remove student</Btn><Btn run={close}>Keep</Btn></div></Modal>}
    {box?.kind === 'off' && <Modal label="Suspend login" onClose={close}><h2>Suspend {s.name}?</h2><p>The student is signed out now and cannot sign in until you allow it again. Marks and answers stay.</p><div className="row"><Btn kind="p" run={async () => { await api(`/a/students/${s.id}/suspend`, { on: true }); toast('Login suspended.'); close(); await refresh(); }}>Suspend login</Btn><Btn run={close}>Cancel</Btn></div></Modal>}
  </>;
}
export const allow = async (s, refresh) => { await api(`/a/students/${s.id}/suspend`, { on: false }); toast(`${s.name} can sign in again.`); await refresh(); };
export const Status = ({ s, askpw }) => <span className={'stt' + (s.off ? ' off' : s.haspw || !askpw ? '' : ' no')}>{s.off ? 'Suspended' : s.haspw || !askpw ? 'Active' : 'No password'}</span>;
export const initials = n => n.trim().split(/\s+/).slice(0, 2).map(x => [...x][0]).join('');
