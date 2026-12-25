import { Btn, details } from '../ui.jsx';
// A cell that starts like a formula gets a quote mark, so Excel does not run it.
const cell = x => { x = String(x ?? ''); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return `"${x.replace(/"/g, '""')}"`; };
export default function Slips({ list, back }) {
  const save = () => { const rows = [['Register number', 'Name', 'Class', 'Program', 'Section', 'Password'], ...list.map(s => [s.roll, s.name, s.cls, s.batch, s.section, s.password])], a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'student-passwords.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  return <div className="wrap"><div className="row sp noprint"><Btn run={back}>← Back</Btn><div className="row"><Btn run={save}>Download list</Btn><Btn kind="p" run={() => print()}>Print slips</Btn></div></div>
    <section className="card noprint"><h2>{list.length} passwords</h2><p>Print or download them now. For safety they cannot be shown again.</p></section>
    <div className="slips">{list.map(s => <div key={s.id}><b>{s.name}</b><br /><small>{details(s.cls, s.batch, s.section)}</small><br />Register number: <b>{s.roll}</b><br />Password: <b className="pw">{s.password}</b></div>)}</div></div>;
}
