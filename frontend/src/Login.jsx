import { useState } from 'react';
import { api } from './api.js';
import logo from './logo.png';
import { useRoute } from './route.js';
import { Plain } from './Layout.jsx';
import Password from './Password.jsx';

export default function Login({ onDone }) {
  const admin = useRoute().startsWith('admin'), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const sign = async e => {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr('');
    try { await api('/login', { role: admin ? 'admin' : 'student', id: f.get('username'), password: f.get('password') }); location.hash = admin ? 'admin/overview' : 'overview'; await onDone(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return <Plain menu={[['', 'Student login', 'student'], ['admin', 'Admin login']]} current={admin ? 'admin' : 'student'}><div className="wrap">
    <section className="card login">
      <div className="d"><img src={logo} alt="" /><h1>{admin ? 'Set tests and see every result' : 'JEE Main practice, like the real test'}</h1><p>{admin ? 'Add questions, fix the test time, and see how each student performed.' : 'Write the test on the computer, then see your marks, rank and weak chapters.'}</p></div>
      <div><form key={String(admin)} onSubmit={sign} style={{ display: 'grid', gap: 16 }}>
        <h2>{admin ? 'Admin login' : 'Student login'}</h2>
        <label>{admin ? 'Admin ID' : 'Register number'}<input name="username" autoComplete={admin ? 'username' : 'off'} autoCapitalize="characters" required /></label>
        <Password label="Password" name="password" autoComplete={admin ? 'current-password' : 'off'} />
        <p className="bad" role="alert">{err}</p><button className="b p" disabled={busy}>Sign in</button>
      </form></div>
    </section>
    {!admin && <div className="three">{[['Sign in', 'Use the register number and password on your slip.'], ['Write the test', 'Every answer is saved as you select it.'], ['See your result', 'Your marks, rank and solutions open after you submit.']].map(([h, p]) => <section className="card" key={h}><h3>{h}</h3><p className="m">{p}</p></section>)}</div>}
  </div></Plain>;
}
