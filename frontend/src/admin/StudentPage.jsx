// One student: details, login, and every test they wrote.
import { useEffect, useState } from 'react';
import { api, fail } from '../api.js';
import { go } from '../route.js';
import { Btn, Table, details, mn, pct, when } from '../ui.jsx';
import StudentForms, { Status, allow, initials } from './StudentForms.jsx';

export default function StudentPage({ id, home, refresh, help }) {
  const [s, setS] = useState(null), [box, setBox] = useState(null);
  useEffect(() => { let on = true; api('/a/students/' + id).then(x => on && setS(x)).catch(e => { fail(e); if (e.status === 404) go('admin/students'); }); return () => { on = false; }; }, [id, home]);
  if (!s) return <p className="m">Loading…</p>;
  const writing = s.tests.find(t => !t.submitted), last = s.tests[0];
  return <><div><Btn run={() => go('admin/students')}>← All students</Btn></div>
    <section className="hero"><div className="row" style={{ gap: 18, flexWrap: 'nowrap' }}><span className="av" style={{ width: 64, height: 64, fontSize: 22 }}>{initials(s.name)}</span><div><h1>{s.name}</h1><p>{details(s.roll, s.batch, s.cls && 'Class ' + s.cls, s.section && 'section ' + s.section)}</p><p>Last login: {s.last ? when(s.last) : 'never'}</p></div></div><Status s={s} /></section>
    <div className="row"><Btn run={() => setBox({ kind: 'form', s })}>Edit</Btn><Btn run={() => help({ s, attempt: (writing || last)?.attempt, done: !writing && !!last })}>Login help</Btn>{s.off ? <Btn run={() => allow(s, refresh)}>Allow login again</Btn> : <Btn run={() => setBox({ kind: 'off', s })}>Suspend</Btn>}{!s.wrote && <Btn run={() => setBox({ kind: 'del', s })}>Remove</Btn>}</div>
    <section className="card"><h2 style={{ marginBottom: 12 }}>Tests</h2>{s.tests.length ? <Table head={['Test', 'Written on', 'Marks', 'Accuracy', 'Rank', 'Analytics']} rows={s.tests.map(t => ({ key: t.id, cells: [<b>{t.name}</b>, when(t.started), ...(t.score ? [<b>{mn(t.score.m)} / {t.score.max}</b>, pct(t.score.acc), `${t.score.rank} of ${t.score.of}`, <button type="button" className="link" onClick={() => go(`admin/students/${s.id}/${t.id}`)}>See full analytics</button>] : ['Writing now', '–', '–', '–'])] }))} /> : <p className="m">This student has not written a test yet.</p>}</section>
    <StudentForms box={box} close={() => setBox(null)} refresh={refresh} removed={() => go('admin/students')} /></>;
}
