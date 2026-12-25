// The two page frames: "Layout" has the sidebar, "Plain" is used for login and while writing a test.
import { useState } from 'react';
import { Btn } from './ui.jsx';
import MenuIcon from './MenuIcons.jsx';
import logo from './logo.png';
import { COLLEGE, PLACE, SITE } from './site.js';

const Mark = () => <img src={logo} alt="Sri Vidyaniketan logo" />;
const read = () => { try { return localStorage.getItem('menu') !== 'small'; } catch { return true; } };

export default function Layout({ menu, current, home, user, signOut, children }) {
  const [wide, setWide] = useState(read), links = menu.flatMap(([, x]) => x), at = links.findIndex(([path]) => path === current);
  const toggle = () => { setWide(!wide); try { localStorage.setItem('menu', wide ? 'small' : 'wide'); } catch { /* storage is off */ } };
  return <div className={'shell ' + (wide ? 'wide' : 'small')}>
    <aside className="rail noprint">
      <a className="rlogo" href={home} aria-label="Home"><Mark /></a>
      <button type="button" className="tog" onClick={toggle} aria-expanded={wide} aria-label={wide ? 'Close the menu' : 'Open the menu'} title={wide ? 'Close the menu' : 'Open the menu'}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9.500 4v16" /><path className="ar" d="m13.500 9 3 3-3 3" /></svg></button>
      <nav aria-label="Main menu" style={{ '--i': at }}>{at >= 0 && <span className="slide" aria-hidden="true" />}{links.map(([path, name, icon]) => <a key={path} href={'#' + path} aria-label={name} title={wide ? undefined : name} aria-current={path === current ? 'page' : undefined}><i><MenuIcon name={icon} /></i><span>{name}</span></a>)}</nav>
    </aside>
    <div className="side2">
      <header className="bar noprint"><a className="brand" href={home}><Mark /><span><b>{COLLEGE}</b><small>{SITE}</small></span></a>
        <div className="me"><i>{user.name.split(/\s+/).slice(0, 2).map(x => [...x][0]).join('')}</i><span title={user.name}><b>{user.name}</b><small>{user.note}</small></span></div>
        <Btn className="out" run={signOut} aria-label="Log out" title="Log out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h5v16h-5M4 12h11M11 8l4 4-4 4" /></svg><span>Log out</span></Btn></header>
      <main>{children}</main></div>
  </div>;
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
