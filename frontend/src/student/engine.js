// Keeps the running test: answers, timer, saving to the server and retrying when the network is down.
import { api } from '../api.js';
const has = a => a !== null && a !== '';
const KEY = id => 'cbt-unsent-' + id;

// The test runs in full screen where the browser allows it. iPhones do not, and there the test works without it.
export const openFull = async () => { try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* not allowed here */ } };
export const closeFull = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };

export class TestEngine {
  constructor(d, { onOver, onKicked }) {
    Object.assign(this, { id: d.attempt, test: d.test, questions: d.questions, offset: d.now - Date.now(), ends: d.ends, cur: 0, online: true, over: false, dirty: new Set(), last: performance.now(), clears: 0, listeners: new Set(), onOver, onKicked, beat: 0, late: 0, away: d.away || 0, leaves: d.leaves, unsent: 0, out: false });
    this.map = new Map(d.questions.map(q => [q.id, { a: null, t: 0, seen: 0, rev: 0 }]));
    const saved = new Map(d.answers.map(x => [x.q, x.at]));
    d.answers.forEach(x => this.map.set(x.q, { a: x.a, t: x.t, seen: x.seen, rev: x.rev }));
    // Answers this computer could not send earlier, if they are newer than the server's copy.
    try { for (const x of JSON.parse(localStorage.getItem(KEY(this.id)) || '[]')) if (this.map.has(x.q) && x.at > (saved.get(x.q) || 0)) { this.map.set(x.q, { a: x.a, t: x.t, seen: x.seen, rev: x.rev }); this.dirty.add(x.q); } } catch { /* storage is off */ }
    const every = 12 + Math.random() * 6; // spread the regular check-ins of all students
    this.timer = setInterval(() => {
      this.count();
      if (!this.left()) { if (++this.late % 3 === 1) this.submit().catch(() => { }); }
      else if (++this.beat >= every) { this.beat = 0; this.dirty.add(this.q.id); this.flush(true); }
      this.emit();
    }, 1000);
    // Leaving the test: another tab, another window, or closing full screen. Each time is counted once, and the questions stay hidden until the student comes back.
    this.full = !!document.fullscreenElement;
    this.onHide = () => { if (document.hidden) this.leave(); };
    this.onBlur = () => { clearTimeout(this.away1); this.away1 = setTimeout(() => { if (!document.hasFocus()) this.leave(); }, 600); }; // a pop-up that closes at once is not counted
    this.onFull = () => { if (document.fullscreenElement) this.full = true; else if (this.full) this.leave(); };
    addEventListener('blur', this.onBlur); document.addEventListener('fullscreenchange', this.onFull);
    this.onLeave = e => { if (this.dirty.size && !this.online) e.preventDefault(); };
    document.addEventListener('visibilitychange', this.onHide); addEventListener('beforeunload', this.onLeave);
    const first = this.questions.findIndex(q => !this.map.get(q.id).seen); this.go(first < 0 ? 0 : first);
  }
  stop() { this.over = true; clearInterval(this.timer); clearTimeout(this.away1); clearTimeout(this.soon); clearTimeout(this.retry); document.removeEventListener('visibilitychange', this.onHide); removeEventListener('beforeunload', this.onLeave); removeEventListener('blur', this.onBlur); document.removeEventListener('fullscreenchange', this.onFull); closeFull(); }
  leave() { if (this.out || this.over) return; this.out = true; this.away++; this.unsent++; this.flush(true); this.emit(); }
  async back() { await openFull(); this.full = !!document.fullscreenElement; this.out = false; this.emit(); }
  subscribe(f) { this.listeners.add(f); return () => this.listeners.delete(f); }
  emit() { this.listeners.forEach(f => f()); }
  get q() { return this.questions[this.cur]; }
  get item() { return this.map.get(this.q.id); }
  get answered() { return [...this.map.values()].filter(x => has(x.a)).length; }
  left() { return Math.max(0, Math.ceil((this.ends - Date.now() - this.offset) / 1000)); }
  status(q) { const x = this.map.get(q.id), a = has(x.a); return x.rev ? a ? 'ar' : 'rv' : a ? 'an' : x.seen ? 'no' : ''; }
  count() { const n = performance.now(); this.item.t += Math.min(5, (n - this.last) / 1000); this.last = n; }
  touch(id) {
    this.dirty.add(id);
    try { localStorage.setItem(KEY(this.id), JSON.stringify([...this.dirty].map(q => ({ q, ...this.map.get(q), at: Date.now() + this.offset })))); } catch { /* storage is off */ }
    clearTimeout(this.soon); this.soon = setTimeout(() => this.flush(), 400); this.emit();
  }
  go(i) { this.count(); this.dirty.add(this.q.id); this.cur = Math.max(0, Math.min(this.questions.length - 1, i)); this.item.seen = 1; this.touch(this.q.id); }
  next() { this.go((this.cur + 1) % this.questions.length); }
  answer(a) { this.item.a = a; this.touch(this.q.id); }
  clear() { this.clears++; this.answer(null); }
  mark() { this.item.rev = this.item.rev ? 0 : 1; this.touch(this.q.id); if (this.item.rev) this.next(); }
  flush(always) {
    if (this.over) return Promise.resolve();
    if (this.busy) { this.again = true; return this.busy; }
    if (!this.dirty.size && !always && !this.unsent) return Promise.resolve();
    const ids = [...this.dirty], items = ids.map(q => ({ q, ...this.map.get(q) })), snap = q => JSON.stringify([this.map.get(q).a, this.map.get(q).rev]), before = ids.map(snap), away = this.unsent;
    return this.busy = api('/s/save', { attempt: this.id, items, away }).then(r => {
      this.online = true; this.unsent -= away; ids.forEach((q, i) => { if (before[i] === snap(q)) this.dirty.delete(q); });
      if (!this.dirty.size) this.forget();
      if (r.over) return this.finish(r.left);
      this.ends = r.ends; this.offset = r.now - Date.now();
    }).catch(e => {
      if (e.status === 401) { this.stop(); return this.onKicked(); }
      this.online = false; clearTimeout(this.retry); if (!this.over) this.retry = setTimeout(() => this.flush(true), 3000);
    }).finally(() => { this.busy = null; this.emit(); if (this.again && this.online) { this.again = false; this.flush(); } });
  }
  forget() { try { localStorage.removeItem(KEY(this.id)); } catch { /* storage is off */ } }
  finish(left) { if (this.over) return; this.stop(); this.forget(); this.onOver(left); }
  async submit() {
    if (this.over || this.sending) return; this.sending = true; this.count(); this.dirty.add(this.q.id);
    try {
      if (this.busy) await this.busy;
      await this.flush(true); if (this.over) return;
      if (!this.online) throw new Error('Your answers are not saved yet because the server cannot be reached. Please tell the invigilator.');
      await api('/s/submit', { attempt: this.id }); this.finish();
    } finally { this.sending = false; }
  }
}
