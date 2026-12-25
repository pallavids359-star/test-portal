import { PageHead } from '../ui.jsx';
const PARTS = [
  ['Before the test', ['Questions: press New question paper, then add questions one by one or upload Excel.', 'Open each question once and check how it looks.', 'Students: add the list, make passwords and print the slips.', 'CBT Test: press Fix timings. Students see the test only when its time is fixed and it has questions.']],
  ['During the test', ['Keep this computer on and the black server window open.', 'Live view shows who is writing, not connected or submitted.', 'If a computer stops, the student signs in on another one. Press Help, then Unlock login, if it is refused.', 'Press Help to add extra minutes or reopen a test.']],
  ['After the test', ['Results: select a name to see the full analytics.', 'If a key was wrong, open Questions and press Correct key. Every student is re-scored.', 'Tick Show results to students when you are ready.', 'Settings: download a backup.']]
];
export default function Guide() {
  return <><PageHead title="User guide" /><div className="three">{PARTS.map(([h, list]) => <section className="card" key={h}><h2>{h}</h2><ol style={{ paddingLeft: 20, marginBottom: 0, display: 'grid', gap: 8 }}>{list.map(x => <li key={x}>{x}</li>)}</ol></section>)}</div></>;
}
