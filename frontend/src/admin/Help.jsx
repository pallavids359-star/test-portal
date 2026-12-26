// Exam-day help for one student: unlock the login, new password, extra time.
import { useState } from 'react';
import { api, toast } from '../api.js';
import { Btn, Form, Modal, ModalHead } from '../ui.jsx';
export default function Help({ s, attempt, done, askpw, onClose, changed }) {
  const [pw, setPw] = useState(null);
  if (pw) return <Modal label="New password" onClose={onClose}><h2>New password for {s.name}</h2><p>Register number: <b>{s.roll}</b><br />Password: <b className="n" style={{ fontSize: 24, letterSpacing: '.06em' }}>{pw}</b></p><p className="m">Give it to the student now. It cannot be shown again.</p><div><Btn kind="p" run={() => { onClose(); return changed(); }}>Done</Btn></div></Modal>;
  return <Modal label={'Login help for ' + s.name} onClose={onClose}><ModalHead title={s.name} onClose={onClose} /><small>{s.roll}</small>
    <div className="card step"><h3>Cannot sign in on a new computer</h3><p className="m">Unlock the login. The student's answers and time stay as they are.</p><div><Btn run={async () => { await api('/a/unlock', { student: s.id }); toast('Login unlocked. The student can sign in now.'); onClose(); }}>Unlock login</Btn></div></div>
    {askpw && <div className="card step"><h3>New password</h3><p className="m">The old password stops working.</p><div><Btn run={async () => setPw((await api('/a/passwords', { student: s.id }))[0].password)}>Make a new password</Btn></div></div>}
    {attempt && <Form className="card step" kind="" button={done ? 'Reopen test' : 'Add time'} onSave={async v => { await api('/a/time', { attempt, minutes: +v.minutes }); toast('Time added.'); onClose(); await changed(); }}><h3>{done ? 'Submitted by mistake' : 'Lost time because of a computer problem'}</h3><label>{done ? 'Reopen the test with this many minutes' : 'Extra minutes'}<input name="minutes" type="number" min="1" max="180" defaultValue="10" required /></label></Form>}
  </Modal>;
}
