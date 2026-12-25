import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { Btn } from './ui.jsx';
import { Plain } from './Layout.jsx';
import Login from './Login.jsx';
import Student from './student/Student.jsx';
import Admin from './admin/Admin.jsx';

function Toast() {
  const [text, setText] = useState('');
  useEffect(() => {
    let t; const on = e => { setText(e.detail); clearTimeout(t); t = setTimeout(() => setText(''), 4500); };
    addEventListener('cbt-toast', on); return () => { removeEventListener('cbt-toast', on); clearTimeout(t); };
  }, []);
  return <div id="toast" role="status">{text}</div>;
}
export default function App() {
  const [me, setMe] = useState(null), [error, setError] = useState('');
  const load = useCallback(async () => { try { setMe(await api('/me')); setError(''); } catch (e) { setError(e.message); } }, []);
  useEffect(() => { load(); const out = () => setMe({ role: null }); addEventListener('cbt-signed-out', out); return () => removeEventListener('cbt-signed-out', out); }, [load]);
  const signOut = async () => { const admin = me.role === 'admin'; await api('/logout', {}); location.hash = admin ? 'admin' : ''; setMe({ role: null }); };
  return <>
    {error ? <Plain><div className="wrap"><section className="card"><h2>The page could not load</h2><p style={{ margin: '10px 0' }}>{error}</p><Btn kind="p" run={load}>Try again</Btn></section></div></Plain>
      : !me ? null : !me.role ? <Login onDone={load} /> : me.role === 'admin' ? <Admin signOut={signOut} /> : <Student me={me} signOut={signOut} />}
    <Toast />
  </>;
}
