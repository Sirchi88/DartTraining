// Lucky Dart: Pro Aufnahme 3 Ziele (ein Dart je Ziel) – sinnvolle Muster: Scoring, Stellen, Finish-Wege.
import { optionCards } from '../setupui.js';
import { h, icon, segmented, fmtDuration, pct, pick, confetti } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard, pathKeys } from '../board.js';
import { checkoutPath } from '../checkouts.js';
import { store, uid } from '../store.js';
import { resultScreen, bars, card } from '../dash.js';

export const LUCKY_LEVELS = {
  easy: { label: 'Leicht', desc: 'Große Singles – Zahlen sicher treffen' },
  mid: { label: 'Mittel', desc: 'Singles & Doppel – Stellen und Auschecken' },
  hard: { label: 'Schwer', desc: 'Triple & Doppel – echte Aufnahmen' },
  pro: { label: 'Profi', desc: 'Komplette 3-Dart-Finishes' },
};
const ptsOf = t => (t === '50' ? 3 : t === '25' ? 2 : t.startsWith('T') ? 3 : t.startsWith('D') ? 2 : 1);
const nice = t => (t === '50' ? 'Bullseye' : t === '25' ? 'Bull' : t);
const toKey = p => (p === 'Bull' ? '50' : p === '25' ? '25' : /^\d+$/.test(p) ? `S${p}` : p);

// Muster mit Trainings-Sinn
function makeVisit(level) {
  const r = Math.random();
  const neighbours = [[20, 1, 5], [19, 7, 3], [18, 4, 1], [17, 3, 2], [16, 8, 7], [15, 10, 2], [14, 11, 9], [13, 6, 4]];
  if (level === 'easy') {
    if (r < 0.5) { const [a, b, c] = pick(neighbours); return { why: 'Nachbarn – Gruppierung', t: [`S${a}`, `S${b}`, `S${c}`] }; }
    if (r < 0.8) { const n = pick([20, 19, 18, 17, 16]); return { why: 'Dreimal dieselbe Zahl', t: [`S${n}`, `S${n}`, `S${n}`] }; }
    return { why: 'Rund ums Board', t: [`S${pick([20, 6, 3, 11])}`, `S${pick([1, 18, 4, 13])}`, `S${pick([19, 7, 16, 8])}`] };
  }
  if (level === 'mid') {
    if (r < 0.45) { // 2-Dart-Finish nach einem Scoring-Single
      const n = pick([41, 42, 44, 45, 47, 48, 50, 52, 53, 54, 56, 57, 58, 60].filter(x => checkoutPath(x).split(' ').length === 2));
      const p = checkoutPath(n).split(' ').map(toKey);
      return { why: `Stellen & checken: ${n}`, t: ['S20', ...p] };
    }
    if (r < 0.75) { const d = pick([20, 16, 10, 8, 18, 12]); return { why: 'Single – Single – Doppel', t: [`S${d}`, `S${d}`, `D${d}`] }; }
    const d = pick([[20, 10, 5], [16, 8, 4], [18, 9, 'Bull'], [12, 6, 3]]);
    return { why: 'Doppel halbieren', t: d.map(x => (x === 'Bull' ? '25' : `D${x}`)) };
  }
  if (level === 'hard') {
    if (r < 0.4) { const n = pick([20, 19, 18]); return { why: 'Scoring-Aufnahme', t: [`T${n}`, `T${n}`, `S${n}`] }; }
    if (r < 0.75) { const n = pick([61, 64, 67, 70, 72, 76, 80, 84, 87, 90, 92, 96, 100]); const p = checkoutPath(n).split(' ').map(toKey); return { why: `Finish ${n}`, t: ['T20', ...p] }; }
    return { why: 'Ausweichen & Doppel', t: ['T19', 'T17', `D${pick([16, 8, 20, 10])}`] };
  }
  const n = pick([101, 104, 107, 110, 116, 120, 121, 124, 127, 130, 132, 136, 140, 141, 144, 150, 160, 164, 167, 170]);
  return { why: `Finish ${n}`, t: checkoutPath(n).split(' ').map(toKey) };
}

export default {
  id: 'lucky',
  name: 'Lucky Dart',
  short: 'Jede Aufnahme 3 Ziele – Dart für Dart abarbeiten.',
  tracked: true,
  info: {
    lines: [
      'Pro Aufnahme bekommst du drei Ziele – der 1. Dart aufs 1. Ziel, der 2. aufs 2., der 3. aufs 3.',
      'Die Ziele sind echte Trainingsmuster: Nachbarzahlen, Stellen + Doppel, Doppel halbieren, komplette Finishes.',
      'Punkte: Single 1, Doppel/Bull 2, Triple/Bullseye 3. Alle drei getroffen = Lucky! Punkte doppelt.',
      'Tippe die getroffenen Ziele an (am PC: Tasten 1/2/3), dann Weiter (Enter).',
    ],
    steps: [
      { hl: pathKeys('20 1 5'), cap: 'Leicht: 20 – 1 – 5', darts: [['S20', true], ['S1', true], ['S5', false]] },
      { hl: pathKeys('T20 T19 D12'), cap: 'Profi: 141', darts: [['T20', true], ['T19', true], ['D12', true]] },
    ],
  },
  mount(root, ctx) {
    let level = ctx.settings.lkLevel ?? 'mid', rounds = ctx.settings.lkRounds ?? 10;
    let visit = null, marks = [false, false, false], hist = [], startedAt = 0, phase = 'setup';
    const board = createBoard({ className: 'mini-board', mid: true });

    function setup() {
      phase = 'setup';
      const desc = h('p', { class: 'muted small-text' }, LUCKY_LEVELS[level].desc);
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Schwierigkeit'), optionCards(Object.entries(LUCKY_LEVELS).map(([k, v]) => [k, v.label, v.desc]), level, v => { level = v; }, { cols: 2 })),
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Aufnahmen'), segmented([[10, '10'], [15, '15'], [20, '20']], rounds, v => { rounds = v; })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
    }
    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, lkLevel: level, lkRounds: rounds });
      phase = 'play'; hist = []; startedAt = Date.now(); next();
    }
    function next() { visit = makeVisit(level); marks = [false, false, false]; render(); }
    const visitPts = (v, m) => { const p = v.t.reduce((a, t, k) => a + (m[k] ? ptsOf(t) : 0), 0); return m.every(Boolean) ? p * 2 : p; };
    const score = () => hist.reduce((a, x) => a + visitPts(x.v, x.m), 0);
    function confirm() {
      if (phase !== 'play') return;
      hist.push({ v: visit, m: [...marks] });
      if (marks.every(Boolean)) { sound.play('record'); confetti(1300); } else sound.play(marks.some(Boolean) ? 'hit' : 'miss');
      if (hist.length >= rounds) return finish();
      next();
    }
    function render() {
      board.highlight(visit.t.map(t => (t === '50' ? '50' : t)), 'steady');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage', style: { gap: '8px' } },
          h('div', { class: 'label' }, `Aufnahme ${hist.length + 1} / ${rounds} · ${score()} Punkte`),
          h('div', { class: 'progress', style: { maxWidth: '420px' } }, h('i', { style: { width: `${(hist.length / rounds) * 100}%` } })),
          h('div', { class: 'lk-big' }, visit.t.map(nice).join(' · ')),
          h('div', { class: 'lk-why' }, visit.why),
          h('div', { class: 'lk-board' }, board.el),
          h('p', { class: 'hint' }, 'Tippe an, was du getroffen hast')),
        h('div', { class: 'controls' },
          h('div', { class: 'lk-targets' }, visit.t.map((t, k) => h('button', { class: `lk-t${marks[k] ? ' on' : ''}`, 'data-key': String(k + 1), 'data-snd': 'tap', onClick: () => { marks[k] = !marks[k]; render(); } },
            h('small', {}, `Dart ${k + 1}`), h('b', {}, nice(t)), h('span', {}, marks[k] ? '✓ getroffen' : `+${ptsOf(t)}`)))),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn', disabled: !hist.length, onClick: () => { const x = hist.pop(); visit = x.v; marks = x.m; render(); } }, icon('undo')),
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'none', onClick: confirm }, marks.every(Boolean) ? 'Lucky! ✦' : 'Weiter')))));
    }
    function finish() {
      phase = 'result'; sound.play('finish');
      const durationMs = Date.now() - startedAt;
      const darts = hist.length * 3, hits = hist.reduce((a, x) => a + x.m.filter(Boolean).length, 0);
      const lucky = hist.filter(x => x.m.every(Boolean)).length;
      for (const x of hist) x.v.t.forEach((t, k) => store.addFieldStat(t === '50' ? '50' : t === '25' ? 'BULL' : t, 1, x.m[k] ? 1 : 0));
      const byType = { S: [0, 0], D: [0, 0], T: [0, 0], B: [0, 0] };
      for (const x of hist) x.v.t.forEach((t, k) => { const ty = /^\d+$/.test(t) ? 'B' : t[0]; byType[ty][0]++; if (x.m[k]) byType[ty][1]++; });
      const run = { id: uid(), date: Date.now(), level, rounds: hist.length, score: score(), hits, darts, lucky, quote: pct(hits, darts), durationMs };
      const prev = store.list('luckyRuns').filter(r => r.level === level && r.rounds === hist.length);
      store.log('luckyRuns', run);
      const best = Math.max(0, ...prev.map(r => r.score));
      const names = { S: 'Single', D: 'Doppel', T: 'Triple', B: 'Bull' };
      resultScreen(root, {
        kicker: `Lucky Dart · ${LUCKY_LEVELS[level].label}`,
        value: run.score, unit: 'Punkte', record: prev.length && run.score > best, best: prev.length ? best : null,
        rings: [[run.quote, 'Trefferquote']],
        kpis: [['Lucky-Aufnahmen', lucky], ['Treffer', `${hits}/${darts}`], ['Zeit', fmtDuration(durationMs)]],
        extra: [card('Quote nach Feldart', bars(Object.entries(byType).filter(([, [a]]) => a).map(([k, [a, c]]) => ({ label: names[k], v: pct(c, a), txt: `${pct(c, a)}%` })), { max: 100 }))],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ level, score: run.score, quote: run.quote, lucky }),
      });
    }
    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: `${d.score} Punkte`, note: `${LUCKY_LEVELS[d.level]?.label || ''} · ${d.quote}% · ${d.lucky}× Lucky`, bad: null }; },
};
