// The two page frames: "Layout" has the sidebar, "Plain" is used for login and while writing a test.
import { Btn } from './ui.jsx';
import logo from './logo.png';
import { COLLEGE, PLACE, SITE } from './site.js';

const Mark = () => <img src={logo} alt="Sri Vidyaniketan logo" />;
const ICONS = {
  home: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6', file: 'M6 3h9l4 4v14H6ZM9 11h7M9 15h7', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2', live: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6 6a8.500 8.500 0 0 0 0 12M18 6a8.500 8.500 0 0 1 0 12',
  cup: 'M8 4h8v6a4 4 0 0 1-8 0ZM8 6H4c0 3 1 5 4 5M16 6h4c0 3-1 5-4 5M12 14v4M8 20h8', people: 'M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M3 20c0-4 3-5.500 6-5.500s6 1.500 6 5.500M16 5.500a3.500 3.500 0 0 1 0 6.500M17.500 15c2 .5 3.500 2 3.500 5',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.500v.1', gear: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4'
};
const Icon = ({ name }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;

export default function Layout({ menu, current, home, user, signOut, children }) {
  return <>
    <header className="bar noprint"><a className="brand" href={home}><Mark /><span><b>{COLLEGE}</b><small>{SITE}</small></span></a>
      <div className="me"><i>{user.name.split(/\s+/).slice(0, 2).map(x => [...x][0]).join('')}</i><span title={user.name}><b>{user.name}</b><small>{user.note}</small></span></div>
      <Btn className="out" run={signOut} aria-label="Log out" title="Log out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h5v16h-5M4 12h11M11 8l4 4-4 4" /></svg><span>Log out</span></Btn></header>
    <div className="shell"><nav className="rail noprint" aria-label="Main menu">{menu.flatMap(([, links]) => links).map(([path, name, icon]) => <a key={path} href={'#' + path} aria-current={path === current ? 'page' : undefined}><i><Icon name={icon} /></i>{name}</a>)}</nav>
      <main>{children}</main></div>
  </>;
}
export function Plain({ menu = [], current, home = '#', user, children }) {
  return <>
    <header className="site noprint"><div><a className="brand" href={home}><Mark /><span><b>{SITE}</b><small>{COLLEGE}</small></span></a>
      {menu.length > 0 && <nav className="nav" aria-label="Main menu">{menu.map(([path, name, key]) => <a key={path} href={'#' + path} aria-current={(key || path) === current ? 'page' : undefined}>{name}</a>)}</nav>}
      {user && <div className="user">{user}</div>}</div></header>
    <main>{children}</main>
    <footer className="foot noprint"><div><span><b>{COLLEGE}</b>, {PLACE}</span><span>{SITE}</span></div></footer>
  </>;
}
