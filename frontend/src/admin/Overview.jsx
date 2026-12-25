// The first page for the admin: a greeting with the next test, and one large button for each page.
import MenuIcon from '../MenuIcons.jsx';
import { many, when } from '../ui.jsx';
import { COLLEGE } from '../site.js';
import { stateOf } from './Tests.jsx';

const PAGES = [['Questions', 'file', 'questions'], ['CBT Test', 'clock', 'cbt'], ['Live view', 'live', 'live'], ['Results', 'cup', 'results'], ['Students', 'people', 'students'], ['Settings', 'gear', 'settings']];
export default function Overview({ home }) {
  const k = t => stateOf(t, home.now), open = home.tests.find(t => k(t) === 'open'), next = home.tests.filter(t => k(t) === 'next').at(-1), hour = new Date().getHours();
  return <div className="dash">
    <section className="hi"><div><p className="hi1"><span>ADMIN</span>{COLLEGE}</p><h1>Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, <u>Admin</u></h1><p><b>JEE Mock Test Portal</b></p>
      <p>{open ? `${open.name} is open now and ends at ${when(open.closes)}.` : next ? `Next test: ${next.name}, ${when(next.opens)}.` : 'No test is scheduled.'}</p></div>
      <div className="hi2"><i>A</i><span><b>Admin</b><small>{many(home.students, 'student')}, {many(home.tests.length, 'test')}</small></span></div></section>
    <div className="row wk"><h2>Your workspace</h2><span className="pill">{PAGES.length} pages</span></div>
    <nav className="mods" aria-label="Pages">{PAGES.map(([name, icon, to]) => <a key={to} href={'#admin/' + to}><MenuIcon name={icon} />{name}</a>)}</nav>
  </div>;
}
