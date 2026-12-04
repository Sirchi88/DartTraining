// Stell-Wissen: Spielwissen ohne Werfen – beste Aufnahme zum Stellen, Bogeys erkennen, Dart-Anzahl fürs Finish.
import { h, stepper, fmtDuration, pct, shuffle, pick } from '../ui.js';
import { sound } from '../sound.js';
import { store, uid } from '../store.js';
import { leaveRating, leaveValue, possibleVisit } from '../leave.js';
import { minDarts, solution } from '../learn/finishmath.js';
import { BOGEYS } from '../checkouts.js';
import { dartLabel } from '../pads.js';

const TYPES = { setup: 'Beste Aufnahme', bogey: 'Checkbar?', darts: 'Wie viele Darts?' };
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const way = n => solution(n).map(dartLabel).join(' · ');

function qSetup() {
  for (let tries = 0; tries < 200; tries++) {
    const start = rnd(100, 240);
    const opts = new Set();
    while (opts.size < 4) { const v = rnd(20, Math.min(140, start - 2)); if (possibleVisit(v)) opts.add(v); }
    const list = [...opts].map(v => ({ v, rest: start - v, val: leaveValue(start - v) }));
    const max = Math.max(...list.map(o => o.val));
    if (list.filter(o => o.val === max).length !== 1 || list.every(o => o.val === list[0].val)) continue;
    return {
      type: 'setup', q: `Du stehst auf ${start}. Welche Aufnahme lässt dir den besten Rest?`,
      options: list.map(o => ({ label: String(o.v), ok: o.val === max })),
      explain: list.sort((a, b) => b.val - a.val).map(o => { const r = leaveRating(o.rest); return `${o.v} → Rest ${o.rest}: ${r.label}${r.path ? ` (${r.path})` : ''}`; }).join('\n'),
    };
  }
  return qDarts();
}
function qBogey() {
  const n = Math.random() < 0.5 ? pick([...BOGEYS]) : pick([150, 151, 152, 153, 154, 155, 156, 157, 158, 160, 161, 164, 167, 170, 130, 99, 103]);
  const ok = !BOGEYS.has(n);
  return { type: 'bogey', q: `Kann man ${n} mit 3 Darts checken?`, options: [{ label: 'Ja', ok }, { label: 'Nein', ok: !ok }], explain: ok ? `Ja: ${way(n)}` : `Nein – ${n} ist ein Bogey. Lieber vorher anders stellen.` };
}
function qDarts() {
  let n;
  do { n = rnd(2, 170); } while (BOGEYS.has(n) || minDarts(n) === Infinity);
  const m = minDarts(n);
  return { type: 'darts', q: `Wie viele Darts brauchst du mindestens für ${n}?`, options: [1, 2, 3].map(k => ({ label: String(k), ok: k === m })), explain: `${m} Dart${m > 1 ? 's' : ''}: ${way(n)}` };
}
const GEN = { setup: qSetup, bogey: qBogey, darts: qDarts };

export default {
  id: 'leave',
  name: 'Stell-Wissen',
  short: 'Spielwissen: Rest stellen, Bogeys, Finish-Darts.',
  tracked: true,
  info: {
    lines: [
      'Wissen statt Werfen: Fragen zum Übergang in den Finish-Bereich.',
      '„Beste Aufnahme“: Welche Punktzahl lässt den besten Rest (Lieblingsdoppel, Zwei-Dart-Finish, kein Bogey)?',
      '„Checkbar?“: Ist die Zahl ein Bogey?  „Wie viele Darts?“: Mindestanzahl fürs Finish.',
      'Nach jeder Antwort siehst du die Erklärung. Die Quote pro Fragetyp landet in der Auswertung.',
    ],
    steps: [{ hl: ['D20'], cap: 'Rest 40 = D20 – der Klassiker' }, { hl: ['D16'], cap: 'Rest 32 = D16 – lässt sich oft halbieren' }],
  },
  mount(root, ctx) {
    let count = ctx.settings.lvCount ?? 10;
    let qs = [], k = 0, answers = [], startedAt = 0, phase = 'setup';

    function setup() {
      phase = 'setup';
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'big medium' }, '🧠'),
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Fragen'), stepper(count, { min: 3, max: 40 }, v => { count = v; })),
            h('p', { class: 'muted small-text' }, 'Mix aus: Beste Aufnahme · Checkbar? · Wie viele Darts?'))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: begin }, 'Start'))));
    }
    function begin() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, lvCount: count });
      const types = shuffle(Array.from({ length: count }, (_, i) => ['setup', 'setup', 'bogey', 'darts'][i % 4]));
      qs = types.map(t => GEN[t]()); k = 0; answers = []; startedAt = Date.now(); phase = 'play';
      ask();
    }
    function ask(chosen = null) {
      const q = qs[k];
      const done = chosen !== null;
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage', style: { gap: '10px' } },
          h('div', { class: 'label' }, `Frage ${k + 1} / ${qs.length} · ${TYPES[q.type]} · ${answers.filter(a => a.ok).length} richtig`),
          h('div', { class: 'progress', style: { maxWidth: '420px' } }, h('i', { style: { width: `${(k / qs.length) * 100}%` } })),
          h('p', { class: 'lv-q' }, q.q),
          h('div', { class: `lv-opts n${q.options.length}` }, q.options.map((o, i) => h('button', {
            class: `btn huge ${done ? (o.ok ? 'check' : i === chosen ? 'fail' : 'ghost') : 'ghost'}`, 'data-key': String(i + 1), 'data-snd': 'none', disabled: done,
            onClick: () => answer(i),
          }, o.label))),
          done ? h('pre', { class: 'lv-explain' }, q.explain) : null),
        h('div', { class: 'controls' }, done ? h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: next }, k + 1 < qs.length ? 'Nächste Frage' : 'Auswertung') : null)));
    }
    function answer(i) {
      const q = qs[k], ok = q.options[i].ok;
      answers.push({ type: q.type, ok });
      sound.play(ok ? 'hit' : 'miss');
      ask(i);
    }
    function next() { k++; k < qs.length ? ask() : finish(); }

    function finish() {
      phase = 'result';
      sound.play('finish');
      const right = answers.filter(a => a.ok).length;
      const perType = {};
      for (const a of answers) { const x = perType[a.type] || (perType[a.type] = [0, 0]); x[0]++; if (a.ok) x[1]++; }
      const durationMs = Date.now() - startedAt;
      store.log('leaveRuns', { id: uid(), date: Date.now(), total: answers.length, right, quote: pct(right, answers.length), perType, durationMs });
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, 'Stell-Wissen'),
          h('div', { class: 'big leek' }, `${pct(right, answers.length)}%`),
          h('div', { class: 'label' }, `${right} von ${answers.length} richtig · ${fmtDuration(durationMs)}`),
          h('div', { class: 'stat-grid', style: { width: '100%', marginTop: '12px' } }, Object.entries(TYPES).map(([t, l]) => {
            const x = perType[t];
            return h('div', { class: 'sg' }, h('b', {}, x ? `${pct(x[1], x[0])}%` : '–'), h('span', {}, l));
          }))),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn huge ghost', onClick: ctx.leek ? begin : setup }, 'Nochmal'),
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: () => ctx.finish({ right, total: answers.length, quote: pct(right, answers.length) }) }, 'Weiter')))));
    }
    ctx.onKey(() => {});
    ctx.leek ? begin() : setup();
  },
  summary(d) { return { value: `${d.quote}% richtig`, note: `${d.right} von ${d.total}`, bad: null }; },
};
