import { useEffect, useState } from 'react';
import { api, fail, toast } from '../api.js';
import { go } from '../route.js';
import { Btn, ErrorBox, Modal, PageHead, Upload, many, when } from '../ui.jsx';
import StudentForms, { Status, allow, initials } from './StudentForms.jsx';

export default function Students({ home, refresh, setSlips }) {
  const [list, setList] = useState(null), [find, setFind] = useState(''), [prog, setProg] = useState(''), [page, setPage] = useState(0), [box, setBox] = useState(null), [error, setError] = useState(null), close = () => setBox(null);
  useEffect(() => { let on = true; api('/a/students').then(x => on && setList(x)).catch(fail); return () => { on = false; }; }, [home]);
  if (!list) return <p className="m">Loading…</p>;
  const programs = [...new Set(list.map(s => s.batch))].filter(Boolean).sort(), x = list.filter(s => (!prog || s.batch === prog) && `${s.name} ${s.roll}`.toLowerCase().includes(find.trim().toLowerCase())), pages = Math.ceil(x.length / 50) || 1, p = Math.min(page, pages - 1);
  const upload = async ([file]) => { setError(null); const f = new FormData(); f.append('file', file); try { const r = await api('/a/students', f); toast(`${many(r.added, 'student')} added, ${r.updated} updated.`); await refresh(); } catch (e) { if (e.status === 401) fail(e); else setError(e); } };
  const make = async body => { const l = await api('/a/passwords', body); close(); setSlips(l); scrollTo(0, 0); }, open = s => go('admin/students/' + s.id);
  return <><PageHead title="Students"><Btn kind="p" run={() => setBox({ kind: 'form' })}>+ Add a student</Btn></PageHead><ErrorBox error={error} />
    <div className="row"><Upload kind="" label="Upload Excel" accept=".xlsx" onFiles={upload} /><a className="b" href="/api/a/template/students">Excel template</a>{!home.askpw ? null : home.nopw > 0 ? <Btn kind="gd" run={() => make({})}>Make {many(home.nopw, 'password')}</Btn> : list.length > 0 && <Btn run={() => setBox({ kind: 'pw' })}>New passwords for everyone</Btn>}</div>
    {list.length > 0 && <div className="row sp" style={{ alignItems: 'end' }}><div className="row" style={{ flex: '1 1 300px', maxWidth: 760 }}><label style={{ flex: '1 1 180px' }}>Program<select value={prog} onChange={e => { setProg(e.target.value); setPage(0); }}><option value="">All students</option>{programs.map(b => <option key={b}>{b}</option>)}</select></label><label style={{ flex: '2 1 220px' }}>Search<input type="search" value={find} onChange={e => { setFind(e.target.value); setPage(0); }} placeholder="Name or register number" /></label></div><p><b>{x.length}</b> <span className="m">{x.length === 1 ? 'student' : 'students'}</span></p></div>}
    {x.length > 0 && <div className="slist"><div className="srow shead"><span>Student</span><span>Program</span><span>Last login</span><span>Tests</span><span>Status</span><span /></div>
      {x.slice(p * 50, p * 50 + 50).map(s => <section className="card srow" key={s.id} aria-label={s.name}><div className="who2"><span className="av">{initials(s.name)}</span><span><button type="button" onClick={() => open(s)}>{s.name}</button><small>{s.roll}</small></span></div>
        <span><span className="lb">Program</span>{[s.batch, s.cls && 'Class ' + s.cls, s.section].filter(Boolean).join(', ') || '–'}</span><span className={s.last ? '' : 'm'}><span className="lb">Last login</span>{s.last ? when(s.last) : 'Never'}</span><span><span className="lb">Tests</span><b className={s.tests ? 'num' : 'm'}>{s.tests}</b></span><span><Status s={s} askpw={home.askpw} /></span>
        <div className="send">{s.off ? <button type="button" className="plainb" onClick={() => allow(s, refresh).catch(fail)}>Allow again</button> : <button type="button" className="plainb" onClick={() => setBox({ kind: 'off', s })}>Suspend</button>}<button type="button" className="go" aria-label={`Open ${s.name}`} onClick={() => open(s)}>›</button></div></section>)}</div>}
    {pages > 1 && <div className="row"><Btn disabled={!p} run={() => setPage(p - 1)}>Previous</Btn><small>Page {p + 1} of {pages}</small><Btn disabled={p >= pages - 1} run={() => setPage(p + 1)}>Next</Btn></div>}
    {!x.length && <section className="card"><h2>{list.length ? 'No student found' : 'No students yet'}</h2><p className="m">{list.length ? 'Try another name or register number.' : 'Add students one by one, or upload the college list from Excel.'}</p></section>}
    <StudentForms box={box} close={close} refresh={refresh} />
    {box?.kind === 'pw' && <Modal label="New passwords" onClose={close}><h2>Make new passwords for everyone?</h2><p>All the old password slips stop working, and every student is signed out. Do not do this while a test is running.</p><div className="row"><Btn kind="p" run={() => make({ all: true })}>Make new passwords</Btn><Btn run={close}>Cancel</Btn></div></Modal>}
  </>;
}
