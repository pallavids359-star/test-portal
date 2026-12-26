// Small pieces used on many pages.
import { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import { fail } from './api.js';

export const LETTERS = ['A', 'B', 'C', 'D'];
export const tm = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : s + 's'; };
export const pct = x => x == null ? '–' : x.toFixed(1).replace(/\.0$/, '') + '%';
export const mn = x => String(x).replace('-', '−');
export const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const details = (...x) => x.filter(Boolean).join(', ');

// Text with equations between dollar signs. Everything else is shown as plain text.
export function Tx({ children }) {
  return String(children ?? '').split(/(\$\$[^$]+\$\$|\$[^$]+\$)/).map((p, i) => {
    if (i % 2 === 0) return p;
    const big = p.startsWith('$$'), html = katex.renderToString(p.slice(big ? 2 : 1, big ? -2 : -1), { displayMode: big, throwOnError: false });
    return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
  });
}
export const Figure = ({ test, file }) => file ? <img className="qimg" src={`/img/${test}/${encodeURIComponent(file)}`} alt="Figure for this question" /> : null;

// A button that waits for its work to finish and reports errors.
export function Btn({ run, kind = '', className = 'b', disabled, ...rest }) {
  const [busy, setBusy] = useState(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const go = async () => {
    try { const p = run(); if (p?.then) { setBusy(true); await p; } } catch (e) { fail(e); } finally { if (alive.current) setBusy(false); }
  };
  return <button type="button" className={`${className} ${kind}`} disabled={disabled || busy} onClick={go} {...rest} />;
}
export const Tabs = ({ items, value, onChange, className = '' }) => <div className={'tabs ' + className}>{items.map(([k, t]) => <button type="button" key={String(k)} aria-pressed={k === value} onClick={() => onChange(k)}>{t}</button>)}</div>;

export function Modal({ onClose, label, children }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} aria-label={label} onCancel={e => { e.preventDefault(); onClose(); }}><div>{children}</div></dialog>;
}
export const ModalHead = ({ title, onClose }) => <div className="row sp"><h2>{title}</h2><button type="button" className="b" onClick={onClose}>Close</button></div>;

// A form that shows its own error line.
export function Form({ onSave, children, button, onCancel, cancel = 'Cancel', kind = 'p', className = 'step', ...rest }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async e => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await onSave(Object.fromEntries(new FormData(e.currentTarget))); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return <form className={className} onSubmit={go} {...rest}>{children}<p className="bad" role="alert">{err}</p><div className="row"><button className={`b ${kind}`} disabled={busy}>{button}</button>{onCancel && <button type="button" className="b" onClick={onCancel}>{cancel}</button>}</div></form>;
}
// On a phone each row becomes a card, with the column name beside every value.
export const Table = ({ head, rows }) => <table className="stack"><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.key}>{r.cells.map((c, i) => <td key={i} data-l={head[i]}>{c}</td>)}</tr>)}</tbody></table>;
export const Bars = ({ rows, empty }) => rows.length
  ? <div className="bars">{rows.map(r => <div key={r.name}><span>{r.name}{r.note && <><br /><small>{r.note}</small></>}</span><s><u style={{ width: `${Math.max(0, Math.min(100, r.width))}%` }} /></s><b>{r.value}</b></div>)}</div>
  : <p className="m">{empty}</p>;
export const Card = ({ title, children, className = '' }) => <section className={'card ' + className}><h2 style={{ marginBottom: 14 }}>{title}</h2>{children}</section>;
export const PageHead = ({ title, text, children }) => <div className="head"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{children && <div className="row">{children}</div>}</div>;
export const Upload = ({ label, name, kind = 'p', accept, multiple, onFiles }) => <span className={`b ${kind} file`}>{label}<input type="file" aria-label={name || label} accept={accept} multiple={multiple} onChange={e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) onFiles(f); }} /></span>;
export const ErrorBox = ({ error }) => error && <div className="card err" role="alert"><b>{error.message}</b>{error.rows && <ul>{error.rows.map(x => <li key={x}>{x}</li>)}</ul>}</div>;

// Opens the print window with a good file name. There, choose "Save as PDF".
export const savePdf = name => { const t = document.title; document.title = name.replace(/[^\p{L}\p{N} ._-]/gu, ''); addEventListener('afterprint', () => { document.title = t; }, { once: true }); print(); };
export const day = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const Marks = ({ m, max }) => <span className="nw">{mn(m)}/{max}</span>;
export const Pct = ({ v }) => <span className={'pc ' + (v >= 70 ? 'hi' : v >= 40 ? 'mid' : 'lo')}>{mn(String(Math.round(v) || 0))}%</span>;
// A wide table where the whole row can be selected. On a phone it scrolls sideways and the first column stays in view.
export const RowTable = ({ head, rows }) => <div className="rt"><table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.key} className={r.open ? 'go1' : ''} onClick={r.open || undefined}>{r.cells.map((c, i) => <td key={i}>{i === (r.at ?? 0) && r.open ? <button type="button" className="rowb" onClick={e => { e.stopPropagation(); r.open(); }}>{c}</button> : c}</td>)}</tr>)}</tbody></table></div>;
