import { useEffect, useState } from 'react';
import { api, fail, toast } from '../api.js';
export default function ShowResults({ test, refresh }) {
  const [on, setOn] = useState(!!test.published); useEffect(() => setOn(!!test.published), [test.published]);
  const change = async e => { const v = e.target.checked; setOn(v); try { await api(`/a/tests/${test.id}/publish`, { on: v }); toast(v ? 'Students can now see results.' : 'Results are hidden from students.'); await refresh(); } catch (x) { setOn(!v); fail(x); } };
  return <label className="row"><input type="checkbox" checked={on} onChange={change} /> Show results to students</label>;
}
