// Calculations for the result pages. The marking rules come from the backend's score.mjs, so marks always agree.
import * as Score from '../../backend/score.mjs';
export { Score };
export const marksOf = t => ({ c: t.mc, w: t.mw });
export const subjects = qs => [...new Set(qs.map(q => q.subject))];
export const byAccuracy = (a, b) => a.acc - b.acc;
export function chapters(at, qs, test, subject) {
  const keys = [...new Set(qs.filter(q => !subject || q.subject === subject).map(q => q.subject + '\n' + q.chapter))];
  return keys.map(k => { const [su, ch] = k.split('\n'); return { su, ch, ...Score.sum(at, qs, marksOf(test), q => q.subject === su && q.chapter === ch) }; });
}
export const NAMES = { c: 'Correct', w: 'Wrong', s: 'Seen, skipped', n: 'Never opened' };
export const COLORS = { c: 'var(--okf)', w: 'var(--badf)', s: 'var(--skip)', n: 'var(--none)' };
export const KINDS = ['c', 'w', 's', 'n'];
