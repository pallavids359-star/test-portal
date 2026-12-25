import { useState } from 'react';
import { api, toast } from '../api.js';
import { Form, PageHead } from '../ui.jsx';
export default function Settings() {
  const [n, setN] = useState(0);
  return <><PageHead title="Settings" /><div className="g" style={{ '--w': '320px' }}><section className="card step"><h2>Admin password</h2><Form key={n} button="Change password" onSave={async v => { await api('/a/password', v); toast('Admin password changed.'); setN(n + 1); }}><label>Present password<input name="now" type="password" autoComplete="current-password" required /></label><label>New password, at least 10 characters<input name="next" type="password" autoComplete="new-password" minLength={10} required /></label></Form></section>
    <section className="card step"><h2>Backup</h2><p className="m">Saves students, questions and answers in one file. Download it before and after every exam. Pictures are not included; copy the data folder to keep them.</p><div><a className="b p" href="/api/a/backup">Download backup</a></div></section></div></>;
}
