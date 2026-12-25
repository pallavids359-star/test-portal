import { useId, useState } from 'react';

// A password box with an eye button to see what was typed.
export default function Password({ label, ...rest }) {
  const [show, setShow] = useState(false), id = useId();
  return <div className="pwf"><label htmlFor={id}>{label}</label><div className="pwbox">
    <input id={id} type={show ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} required {...rest} />
    <button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} title={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{show && <path d="M4 4l16 16" />}</svg>
    </button></div></div>;
}
