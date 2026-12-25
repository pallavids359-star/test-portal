import { PageHead, many } from '../ui.jsx';
import Podium from './Podium.jsx';

export default function Overview({ home, test, data, pick }) {
  const total = home.tests.reduce((a, t) => a + t.n, 0), fixed = home.tests.filter(t => t.opens && t.n).length;
  const actions = [['Add a question', 'Type a question, or paste its picture.', 'questions'], ['Add students', home.nopw ? `${many(home.nopw, 'student')} still without a password.` : 'Add names and print their password slips.', 'students'], ['Fix a CBT test', 'Choose the date and starting time.', 'cbt']];
  return <><PageHead title="Overview">{home.tests.length > 1 && pick}</PageHead>
    <div className="stats">{[['Students', home.students], ['Questions', total], ['CBT tests', home.tests.length], ['Ready tests', fixed], ['Attempts today', home.today]].map(([l, n]) => <section className="card" key={l}><p className="m">{l}</p><div className="n">{n.toLocaleString('en-IN')}</div></section>)}</div>
    <div className="sect"><h2>Quick actions</h2><div className="three">{actions.map(([h, p, to]) => <a className="card quick" key={to} href={'#admin/' + to}><h3>{h} →</h3><p className="m">{p}</p></a>)}</div></div>
    {data?.rows.length > 0 && <Podium rows={data.rows} name={test.name} />}
    {total > 0 && <div className="sect"><h2>Questions by test and subject</h2><div className="three">{home.tests.filter(t => t.n).map(t => { const max = Math.max(...t.by.map(x => x.n)); return <section className="card step" key={t.id}><div className="row sp"><h3>{t.name}</h3><b className="n gold" style={{ fontSize: 20 }}>{t.n}</b></div>{t.by.map(x => <div className="sbar" key={x.subject}><div className="row sp"><span>{x.subject}</span><span>{x.n} <small>{x.num} numerical</small></span></div><s><u style={{ width: x.n / max * 100 + '%' }} /></s></div>)}</section>; })}</div></div>}
  </>;
}
