// Leistungstest: 6 feste Stationen → Leek-Rating (0–100) mit Radar. Alle paar Wochen wiederholen und vergleichen.
import { h, icon, fmtDuration, confetti } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard, pathKeys } from '../board.js';
import { checkoutPath } from '../checkouts.js';
import { numPad } from '../pads.js';
import { possibleVisit } from '../leave.js';
import { store, uid } from '../store.js';
import { resultScreen, radar, bars, card, spark } from '../dash.js';

const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
export const RT_STATIONS = [
  { id: 'scoring', name: 'Scoring', desc: '5 Aufnahmen auf die T20 – Punkte eintippen.', type: 'visits', n: 5, weight: 25, rate: v => clamp(((v.reduce((a, b) => a + b, 0) / v.length) - 15) / 80 * 100), keys: ['T20'] },
  { id: 'triple', name: 'Triple', desc: 'Je 3 Darts auf T20, T19, T18 – wie viele Triple?', type: 'hits', steps: ['T20', 'T19', 'T18'], max: 3, weight: 15, rate: s => clamp((s / 5) * 100) },
  { id: 'double', name: 'Doppel', desc: 'Je 3 Darts auf D20, D16, D8, D10, D18.', type: 'hits', steps: ['D20', 'D16', 'D8', 'D10', 'D18'], max: 3, weight: 20, rate: s => clamp((s / 15) / 0.4 * 100) },
  { id: 'checkout', name: 'Checkout', desc: '5 Finishes, je 6 Darts. Geschafft oder nicht?', type: 'hits', steps: [40, 57, 81, 100, 61], max: 1, weight: 20, rate: s => clamp((s / 5) * 100) },
  { id: 'bull', name: 'Bull', desc: '3 Aufnahmen aufs Bull – Bull & Bullseye zählen.', type: 'hits', steps: ['Bull', 'Bull', 'Bull'], max: 3, weight: 10, rate: s => clamp((s / 4) * 100) },
  { id: 'clutch', name: 'Druck', desc: '3 Matchdarts: je EIN Dart auf D20, D16, D10.', type: 'hits', steps: ['D20', 'D16', 'D10'], max: 1, weight: 10, rate: s => clamp((s / 2) * 100) },
];
export const RATING_TIERS = [[0, 'Einsteiger'], [20, 'Hobby'], [35, 'Kreisliga'], [50, 'Bezirksliga'], [65, 'Landesliga'], [78, 'Oberliga'], [88, 'Semi-Pro'], [95, 'Profi']];
export const ratingTier = v => [...RATING_TIERS].reverse().find(([min]) => v >= min)[1];

export default {
  id: 'ratingtest',
  name: 'Leistungstest',
  short: '6 Stationen → dein Leek-Rating mit Stärken-Radar.',
  tracked: true,
  info: {
    lines: [
      'Ein fester Test mit 6 Stationen: Scoring, Triple, Doppel, Checkout, Bull und Druck (Matchdarts).',
      'Jede Station gibt 0–100 Punkte. Gewichtet ergibt das dein Leek-Rating – plus Stufe von Einsteiger bis Profi.',
      'Das Radar zeigt deine Stärken und Schwächen auf einen Blick – im Vergleich zum letzten Test.',
      'Tipp: Alle 2–4 Wochen wiederholen, immer gleich eingeworfen (z. B. nach dem Warm-up).',
    ],
    steps: [
      { hl: ['T20'], cap: 'Station 1: Scoring', darts: [['T20', true], ['S20', true], ['T20', true]] },
      { hl: ['D16'], cap: 'Station 3: Doppel', darts: [['D16', true]] },
    ],
  },
  mount(root, ctx) {
    let st = 0, step = 0, visits = [], hits = 0, results = {}, digits = '', phase = 'intro', startedAt = 0, hist = [];
    const board = createBoard({ className: 'mini-board', mid: true });
    const S = () => RT_STATIONS[st];

    function intro() {
      phase = 'intro';
      const last = store.list('ratingRuns').slice(-1)[0];
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'scroll stack', style: { paddingTop: '8px' } },
          h('div', { class: 'card rt-intro' },
            h('div', { class: 'pr-kicker' }, 'Leek-Rating'),
            h('h3', {}, last ? `Letzter Test: ${last.rating} · ${ratingTier(last.rating)}` : 'Dein erster Test'),
            h('p', { class: 'muted small-text' }, 'Ca. 10 Minuten. Wirf dich vorher kurz ein – dann sind die Ergebnisse vergleichbar.'),
            h('ol', { class: 'rt-list' }, RT_STATIONS.map(x => h('li', {}, h('b', {}, x.name), h('span', {}, x.desc)))))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Test starten'))));
    }
    function start() { st = 0; results = {}; startedAt = Date.now(); phase = 'play'; begin(); }
    function begin() { step = 0; visits = []; hits = 0; digits = ''; hist = []; render(); }
    function nextStation() {
      const x = S();
      const raw = x.type === 'visits' ? visits : hits;
      results[x.id] = { raw, score: x.rate(raw) };
      sound.play('hit');
      st++;
      if (st >= RT_STATIONS.length) return finish();
      begin();
    }
    function addHits(n) {
      hist.push({ step, hits });
      hits += n; step++;
      sound.play(n ? 'hit' : 'miss');
      if (step >= S().steps.length) return nextStation();
      render();
    }
    function addVisit() {
      const v = Number(digits || 0);
      if (!possibleVisit(v)) { digits = ''; sound.play('miss'); return render(); }
      visits.push(v); digits = ''; sound.play(v >= 100 ? 'hit' : 'tap');
      if (visits.length >= S().n) return nextStation();
      render();
    }
    function render() {
      const x = S();
      const cur = x.type === 'hits' ? x.steps[step] : 'T20';
      const isCo = x.id === 'checkout';
      board.highlight(isCo ? pathKeys(checkoutPath(cur)) : cur === 'Bull' ? ['BULL'] : [cur], 'blink');
      const head = h('div', { class: 'rt-head' },
        h('div', { class: 'rt-dots' }, RT_STATIONS.map((y, i) => h('span', { class: i < st ? 'done' : i === st ? 'cur' : '' }, y.name))),
        h('div', { class: 'label' }, `Station ${st + 1} / ${RT_STATIONS.length}: ${x.name}`),
        h('p', { class: 'muted small-text', style: { margin: 0 } }, x.desc));
      let ctrl;
      if (x.type === 'visits') {
        ctrl = h('div', { class: 'controls' },
          h('div', { class: 'x01-input' }, h('span', { class: 'lbl' }, `Aufnahme ${visits.length + 1}/${x.n}`), h('span', { class: `val${digits ? '' : ' empty'}` }, digits || '0')),
          numPad({ onDigit: d => { if ((digits + d).length <= 3 && Number(digits + d) <= 180) { digits = (digits + d).replace(/^0+(?=\d)/, ''); render(); } }, onBack: () => { if (digits) digits = digits.slice(0, -1); else visits.pop(); render(); }, onOk: addVisit }));
      } else {
        ctrl = h('div', { class: 'controls' },
          h('div', { class: 'd27-hits' }, Array.from({ length: x.max + 1 }, (_, n) => h('button', { class: `btn huge ${n ? 'check' : 'fail'}`, 'data-key': x.max === 1 ? (n ? 'Enter' : 'Space') : String(n), 'data-snd': 'none', onClick: () => addHits(n) }, x.max === 1 ? (n ? 'Geschafft' : 'Nicht') : String(n)))),
          h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: () => { ({ step, hits } = hist.pop()); render(); } }, icon('undo'), 'Undo'));
      }
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage', style: { gap: '8px', justifyContent: 'flex-start' } }, head,
          h('div', { class: 'seq-row' },
            h('div', {}, h('div', { class: 'label' }, x.type === 'visits' ? 'Ziel' : isCo ? 'Checke' : `Ziel ${step + 1}/${x.steps.length}`), h('div', { class: 'big medium' }, x.type === 'visits' ? 'T20' : cur)),
            board.el),
          isCo ? h('div', { class: 'path' }, checkoutPath(cur)) : null,
          x.type === 'visits' && visits.length ? h('div', { class: 'chip-row' }, visits.map(v => h('span', { class: 'pill' }, v))) : null),
        ctrl));
    }
    function finish() {
      phase = 'result';
      const rating = Math.round(RT_STATIONS.reduce((a, x) => a + results[x.id].score * x.weight, 0) / RT_STATIONS.reduce((a, x) => a + x.weight, 0));
      const prevRuns = store.list('ratingRuns');
      const prev = prevRuns.slice(-1)[0];
      const durationMs = Date.now() - startedAt;
      const run = { id: uid(), date: Date.now(), rating, scores: Object.fromEntries(RT_STATIONS.map(x => [x.id, results[x.id].score])), raw: Object.fromEntries(RT_STATIONS.map(x => [x.id, results[x.id].raw])), durationMs };
      store.log('ratingRuns', run);
      // Feldstatistik füttern
      store.addFieldStat('BULL', 9, results.bull.raw);
      const best = Math.max(0, ...prevRuns.map(r => r.rating));
      if (rating > best && prevRuns.length) confetti();
      sound.play('finish');
      const diff = prev ? rating - prev.rating : null;
      const weakest = [...RT_STATIONS].sort((a, b) => results[a.id].score - results[b.id].score)[0];
      resultScreen(root, {
        kicker: 'Dein Leek-Rating',
        value: rating, unit: `${ratingTier(rating)}${diff != null ? ` · ${diff >= 0 ? '+' : ''}${diff} zum letzten Test` : ''}`,
        record: prevRuns.length && rating > best, best: prevRuns.length ? best : null,
        extra: [
          card('Stärken-Radar', radar(RT_STATIONS.map(x => ({ label: x.name, v: results[x.id].score, prev: prev?.scores?.[x.id] ?? null }))),
            prev ? h('div', { class: 'legend' }, h('span', {}, h('i', { style: { background: 'var(--leek-light)' } }), 'Heute'), h('span', {}, h('i', { style: { background: 'rgba(243,238,220,.35)' } }), 'Letzter Test')) : null),
          card('Stationen', bars(RT_STATIONS.map(x => ({ label: x.name, v: results[x.id].score, txt: results[x.id].score, tone: results[x.id].score < 35 ? 'bad' : results[x.id].score >= 70 ? 'good' : '' })), { max: 100 })),
          card('Baustelle Nr. 1', h('p', { class: 'small-text' }, `${weakest.name} ist gerade dein schwächster Bereich. ${({ scoring: 'Scoring-Runden und 100 Darts auf T20 helfen.', triple: '100 Darts auf T20/T19 und Lucky Dart (Schwer).', double: 'Bob’s 27, Doppel-Runden und Catch 40.', checkout: 'Catch 40, Random Checkouts und 121.', bull: 'Bullseye Hunter – Sudden Death.', clutch: 'Drucktraining – Matchdarts.' })[weakest.id]}`)),
          prevRuns.length ? card('Rating-Verlauf', spark([...prevRuns.slice(-9).map(r => r.rating), rating], { w: 300, hgt: 60 })) : null,
          h('p', { class: 'muted small-text', style: { textAlign: 'center' } }, `Dauer ${fmtDuration(durationMs)}`),
        ],
        onDone: () => ctx.finish({ rating, scores: run.scores }),
      });
    }
    ctx.onKey(e => {
      if (phase !== 'play' || S().type !== 'visits') return;
      if (/^\d$/.test(e.key) && (digits + e.key).length <= 3 && Number(digits + e.key) <= 180) { digits = (digits + e.key).replace(/^0+(?=\d)/, ''); render(); }
    });
    ctx.leek ? start() : intro();
  },
  summary(d) { return { value: `Rating ${d.rating}`, note: ratingTier(d.rating), bad: null }; },
};
