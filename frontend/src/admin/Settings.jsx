import { useState } from 'react';
import { api, toast } from '../api.js';
import { Btn, Form, Modal, PageHead, Upload } from '../ui.jsx';
import Password from '../Password.jsx';
export default function Settings({ refresh }) {
  const [n, setN] = useState(0), [file, setFile] = useState(null);
  return <><PageHead title="Settings" /><div className="g" style={{ '--w': '320px' }}><section className="card step"><h2>Admin password</h2><Form key={n} button="Change password" onSave={async v => { await api('/a/password', v); toast('Admin password changed.'); setN(n + 1); }}><Password label="Present password" name="now" autoComplete="current-password" /><Password label="New password, at least 10 characters" name="next" autoComplete="new-password" minLength={10} /></Form></section>
    <section className="card step"><h2>Backup</h2><p className="m">One file with all students, passwords, questions, pictures and answers. Download it before and after every exam, and keep it private.</p><div><a className="b p" href="/api/a/backup">Download backup</a></div></section>
    <section className="card step"><h2>Restore a backup</h2><p className="m">Use this to move everything to another computer or to the website. The admin password here does not change.</p><div><Upload kind="" label="Choose backup file" accept=".db" onFiles={([f]) => setFile(f)} /></div></section>
    {file && <Modal label="Restore backup" onClose={() => setFile(null)}><h2>Restore {file.name}?</h2><p>Everything in this portal is replaced: students, tests, questions and results. Students are signed out.</p><div className="row"><Btn kind="p" run={async () => { const f = new FormData(); f.append('confirm', 'yes'); f.append('file', file); try { const r = await api('/a/restore', f); toast(`Restored ${r.students} students, ${r.tests} tests, ${r.questions} questions and ${r.pictures} pictures.`); } finally { setFile(null); } await refresh(); }}>Replace everything</Btn><Btn run={() => setFile(null)}>Cancel</Btn></div></Modal>}</div></>;
}
