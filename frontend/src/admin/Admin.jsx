import { useCallback, useEffect, useState } from 'react';
import { api, fail } from '../api.js';
import { go, useRoute } from '../route.js';
import { Score, marksOf } from '../results.js';
import Layout from '../Layout.jsx';
import Report from '../Report.jsx';
import Overview from './Overview.jsx';
import Results, { ResultList } from './Results.jsx';
import Questions from './Questions.jsx';
import Students from './Students.jsx';
import StudentPage from './StudentPage.jsx';
import Tests from './Tests.jsx';
import Live from './Live.jsx';
import Settings from './Settings.jsx';
import Slips from './Slips.jsx';
import Help from './Help.jsx';

const MENU = [['', [['admin/overview', 'Overview', 'home']]], ['Content', [['admin/questions', 'Questions', 'file']]], ['Tests', [['admin/cbt', 'CBT Test', 'clock'], ['admin/live', 'Live view', 'live'], ['admin/results', 'Results', 'cup']]], ['People', [['admin/students', 'Students', 'people']]], ['', [['admin/settings', 'Settings', 'gear']]]];
// Everything about one test, with marks and ranks worked out.
async function loadTest(id) {
  const d = await api(`/a/tests/${id}/data`), by = new Map(d.attempts.map(a => [a.student, a]));
  d.students.forEach(s => { s.at = by.get(s.id) || null; });
  d.rows = Score.rank(d.students.filter(s => s.at?.submitted).map(s => Object.assign(s, { r: Score.sum(s.at, d.questions, marksOf(d.test)) })));
  return d;
}
export default function Admin({ signOut }) {
  const [, page = 'overview', arg, arg2, arg3] = useRoute().split('/'), [home, setHome] = useState(null), [testId, setTestId] = useState(null), [data, setData] = useState(null), [tick, setTick] = useState(0), [slips, setSlips] = useState(null), [help, setHelp] = useState(null);
  const refresh = useCallback(async want => { // reads the tests again and keeps one selected
    const h = await api('/a/home'); setHome(h);
    setTestId(old => { const id = want ?? old; return h.tests.some(t => t.id === id) ? id : (h.tests.find(t => t.tries) || h.tests[0])?.id ?? null; }); setTick(n => n + 1);
  }, []);
  useEffect(() => { refresh().catch(fail); setSlips(null); }, [refresh, page]);
  const inResults = page === 'results', wanted = page === 'students' && arg2 ? +arg2 : inResults && arg ? +(arg3 || arg) : null; // the test named in the page address
  useEffect(() => { if (wanted) setTestId(wanted); }, [wanted]);
  useEffect(() => {
    if (!testId) { setData(null); return; } let on = true;
    loadTest(testId).then(d => on && setData(d)).catch(fail); return () => { on = false; };
  }, [testId, tick]);

  const frame = body => <Layout menu={MENU} current={'admin/' + page} home="#admin/overview" user={{ name: 'Admin', note: 'Lecturer' }} signOut={signOut}>{body}{help && <Help {...help} askpw={home?.askpw} onClose={() => setHelp(null)} changed={refresh} />}</Layout>;
  if (!home) return frame(null);
  if (slips) return frame(<Slips list={slips} back={() => { setSlips(null); return refresh(); }} />);
  const usable = page === 'questions' ? home.tests : home.tests.filter(t => !t.paper), test = usable.find(t => t.id === testId) || usable[0], ready = data?.test.id === testId ? data : null, who = page === 'students' ? arg2 && +arg : inResults && arg3 ? +arg2 : null, one = who && wanted === testId && ready?.rows.find(s => s.id === who);
  if (one) return frame(<Report admin back={() => go(inResults ? `admin/results/${arg}/${arg2}` : 'admin/students/' + arg)} result={{ test: ready.test, questions: ready.questions, cls: Score.perQuestion(ready.rows.map(s => s.at), ready.questions), at: one.at, student: one, rank: one.rank, pc: one.pc, of: ready.rows.length }} />);
  // Choose the test whose questions or marks are shown.
  const pick = usable.length > 0 && <label className="row" style={{ fontWeight: 500 }}>Test <select id="tsel" value={test?.id ?? ''} onChange={e => setTestId(+e.target.value)} style={{ width: 'auto', maxWidth: 260 }}>{usable.map(t => <option key={t.id} value={t.id}>{t.name}{t.paper ? ' (saved paper)' : ''}</option>)}</select></label>;
  const props = { home, test, data: ready, refresh, pick, help: setHelp, setSlips, setTestId, loading: testId && !ready };
  return frame(<div className="wrap">{page === 'questions' ? <Questions key={String(testId) + arg} {...props} /> : page === 'students' ? arg2 ? <p className="m">Loading…</p> : arg ? <StudentPage key={arg} id={+arg} base={'admin/students/' + arg} from={{ path: 'admin/students', name: 'All students' }} {...props} /> : <Students {...props} /> : page === 'cbt' ? <Tests {...props} /> : page === 'live' ? <Live {...props} tick={tick} /> : inResults ? !arg || !home.tests.some(t => t.id === +arg) ? <ResultList home={home} /> : who ? <p className="m">Loading…</p> : arg2 ? <StudentPage key={arg2} id={+arg2} base={`admin/results/${arg}/${arg2}`} from={{ path: 'admin/results/' + arg, name: home.tests.find(t => t.id === +arg).name }} {...props} /> : <Results {...props} test={home.tests.find(t => t.id === +arg)} data={testId === +arg ? ready : null} /> : page === 'settings' ? <Settings home={home} refresh={refresh} /> : <Overview {...props} />}</div>);
}
