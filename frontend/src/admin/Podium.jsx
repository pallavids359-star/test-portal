import { go } from '../route.js';
import { mn } from '../ui.jsx';

const Crown = ({ color }) => <svg viewBox="0 0 80 56" aria-hidden="true"><path d="M8 44 3 14l19 15L40 5l18 24 19-15-5 30Z" fill={color} stroke="#fff6dc" strokeWidth="2" strokeLinejoin="round" /><rect x="8" y="44" width="64" height="9" rx="3" fill={color} stroke="#fff6dc" strokeWidth="2" />{[[40, 5, 4], [4, 14, 3.5], [76, 14, 3.5]].map(c => <circle key={c[0]} cx={c[0]} cy={c[1]} r={c[2]} fill="#fff6dc" />)}{[[40, 36, 5], [23, 38, 3], [57, 38, 3]].map(c => <circle key={c[0]} cx={c[0]} cy={c[1]} r={c[2]} fill="#a3123f" />)}</svg>;
export default function Podium({ rows, test }) {
  return <section className="royal"><h1>Top three rankers</h1><p style={{ margin: '4px 0 0' }}>{test.name}</p><div className={'pod k' + Math.min(3, rows.length)}>{rows.slice(0, 3).map((s, i) => <button type="button" key={s.id} className={'r' + (i + 1)} onClick={() => go(`admin/results/${test.id}/${s.id}`)}><Crown color={['#e2b84c', '#c3c7d0', '#c98048'][i]} /><span className="md">{s.name.split(/\s+/).slice(0, 2).map(x => [...x][0]).join('')}</span><strong>{s.name}</strong><span className="bl"><b>{mn(s.r.m)}</b>Rank {s.rank}</span></button>)}</div></section>;
}
