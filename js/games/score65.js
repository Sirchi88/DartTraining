// Score 65: Mit 3 Darts mindestens 65 Punkte werfen. Nur tippen: geschafft oder nicht.
// Spielende: auf Zeit, nach fester Anzahl Aufnahmen oder sobald X Aufnahmen geschafft sind.
import { optionCards } from '../setupui.js';
import { h, icon, segmented, Countdown, fmtClock, fmtDuration, pct } from '../ui.js';
import { sound } from '../sound.js';
import { store, uid } from '../store.js';
import { resultScreen } from '../dash.js';

export const GOAL = 65;
// Gemeinsames Setup für „Zeit / Anzahl / Treffer-Ziel“-Spiele
export function endModeSetup({ mode, minutes, count, hits, countLabel = 'Aufnahmen', hitLabel = 'Geschafft', counts = [10, 20, 30, 50], hitOpts = [5, 10, 15, 20] }, onChange) {
  const extra = h('div', {});
  const st = { mode, minutes, count, hits };
  const paint = () => extra.replaceChildren(st.mode === 'time'
    ? h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Spielzeit'), segmented([3, 5, 7, 10].map(m => [m, `${m} Min`]), st.minutes, v => { st.minutes = v; onChange(st); }))
    : st.mode === 'count'
      ? h('div', { class: 'field' }, h('div', { class: 'f-label' }, countLabel), segmented(counts.map(n => [n, String(n)]), st.count, v => { st.count = v; onChange(st); }))
      : h('div', { class: 'field' }, h('div', { class: 'f-label' }, hitLabel), segmented(hitOpts.map(n => [n, String(n)]), st.hits, v => { st.hits = v; onChange(st); })));
  paint();
  return [
    h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Spielende'), optionCards([
      ['time', 'Zeit', 'Bis die Uhr abläuft'],
      ['count', 'Anzahl', `Feste Zahl ${countLabel}`],
      ['hits', 'Ziel', `Bis X-mal ${hitLabel.toLowerCase()}`],
    ], st.mode, v => { st.mode = v; paint(); onChange(st); }, { cols: 3 })),
    extra,
  ];
}
export const endLabel = (d, unit = 'Aufnahmen', hitWord = 'geschafft') => d.mode === 'time' ? `${d.minutes} Min` : d.mode === 'count' ? `${d.count} ${unit}` : `bis ${d.hits}× ${hitWord}`;

export default {
  id: 'score65',
  name: 'Score 65',
  short: 'Jede Aufnahme 65 oder mehr – geschafft oder nicht.',
  tracked: true,
  info: {
    lines: [
      'Mit 3 Darts mindestens 65 Punkte werfen – egal wie (z. B. T20 + S5, 3× S20 + 5 …).',
      'Nach jeder Aufnahme nur tippen: geschafft (Enter) oder nicht geschafft (Leertaste).',
      'Spielende wählbar: auf Zeit, nach fester Anzahl Aufnahmen oder bis zu einem Treffer-Ziel.',
      'Ziel: eine hohe Quote und lange Serien – gutes Scoring ohne Löcher.',
    ],
    steps: [
      { hl: ['T20', 'S5'], cap: '60 + 5 = 65 ✓', darts: [['T20', true], ['S5', true], ['S1', true]] },
      { hl: ['S20'], cap: '3× S20 = 60 ✗', darts: [['S20', true], ['S20', true], ['S20', true]] },
    ],
  },
  mount(root, ctx) {
    let cfg = { mode: ctx.settings.s65Mode ?? 'count', minutes: ctx.settings.s65Min ?? 5, count: ctx.settings.s65Count ?? 20, hits: ctx.settings.s65Hits ?? 10 };
    let log, startedAt, timer = null, phase = 'setup';
    function setup() {
      phase = 'setup';
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' }, h('div', { class: 'card setup-card' }, ...endModeSetup(cfg, v => { cfg = { ...v }; }))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
    }
    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, s65Mode: cfg.mode, s65Min: cfg.minutes, s65Count: cfg.count, s65Hits: cfg.hits });
      phase = 'play'; log = []; startedAt = Date.now();
      timer?.stop();
      if (cfg.mode === 'time') { timer = new Countdown(cfg.minutes * 60000, { onTick: paintClock, onEnd: () => finish() }); timer.start(); }
      render();
    }
    const clock = h('div', { class: 'pm-clock' });
    const paintClock = () => { if (!timer) return; clock.textContent = fmtClock(timer.left); clock.classList.toggle('warn', timer.left < 30000); };
    const streakOf = arr => { let b = 0, c = 0; for (const x of arr) { c = x ? c + 1 : 0; b = Math.max(b, c); } return b; };
    function turn(ok) {
      if (phase !== 'play') return;
      log.push(ok); sound.play(ok ? 'hit' : 'miss');
      const hits = log.filter(Boolean).length;
      if (cfg.mode === 'count' && log.length >= cfg.count) return finish();
      if (cfg.mode === 'hits' && hits >= cfg.hits) return finish();
      render();
    }
    function undo() { if (log.length) { log.pop(); render(); } }
    function render() {
      const hits = log.filter(Boolean).length;
      let cur = 0; for (let i = log.length - 1; i >= 0 && log[i]; i--) cur++;
      const prog = cfg.mode === 'count' ? log.length / cfg.count : cfg.mode === 'hits' ? hits / cfg.hits : null;
      paintClock();
      root.replaceChildren(h('div', { class: 'game pm-game fit-screen' },
        h('div', { class: 'stage' },
          cfg.mode === 'time' ? clock : h('div', { class: 'pm-goal' }, h('span', {}, cfg.mode === 'count' ? `Aufnahme ${Math.min(log.length + 1, cfg.count)} von ${cfg.count}` : `${hits} von ${cfg.hits} geschafft`), h('div', { class: 'progress' }, h('i', { style: { width: `${Math.min(100, prog * 100)}%` } }))),
          h('div', { class: 'label' }, 'Mit 3 Darts mindestens'),
          h('div', { class: 'big pm-num' }, GOAL),
          h('div', { class: 's65-dots' }, log.slice(-15).map(x => h('i', { class: x ? 'ok' : 'no' }))),
          h('div', { class: 'statline' },
            h('div', { class: 'stat green' }, h('b', {}, `${hits}/${log.length}`), h('span', {}, 'Geschafft')),
            h('div', { class: 'stat' }, h('b', {}, `${pct(hits, log.length)}%`), h('span', {}, 'Quote')),
            h('div', { class: 'stat' }, h('b', {}, cur), h('span', {}, 'Serie')))),
        h('div', { class: 'controls' },
          h('div', { class: 'pm-btns' },
            h('button', { 'data-key': 'Space', class: 'btn fail pm-btn txt', 'data-snd': 'none', onClick: () => turn(false) }, h('small', {}, 'unter 65'), h('b', {}, 'Nicht geschafft')),
            h('button', { 'data-key': 'Enter', class: 'btn check pm-btn txt', 'data-snd': 'none', onClick: () => turn(true) }, h('small', {}, '65 oder mehr'), h('b', {}, 'Geschafft'))),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !log.length, onClick: undo }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', disabled: !log.length, onClick: () => finish() }, 'Beenden')))));
    }
    function finish() {
      if (phase !== 'play') return;
      phase = 'result'; timer?.stop();
      const durationMs = Date.now() - startedAt;
      const hits = log.filter(Boolean).length;
      const run = { id: uid(), date: Date.now(), ...cfg, hits, visits: log.length, quote: pct(hits, log.length), streak: streakOf(log), durationMs };
      const prev = store.list('score65Runs');
      store.log('score65Runs', run);
      store.addFieldStat('S65', log.length, hits);
      const bestPrev = prev.length ? Math.max(...prev.map(r => r.quote)) : null;
      sound.play('finish');
      resultScreen(root, {
        kicker: `Score 65 · ${endLabel(cfg)}`,
        value: run.quote, suffix: '%', unit: 'Aufnahmen mit 65+',
        record: bestPrev != null && log.length >= 5 && run.quote > bestPrev, best: bestPrev != null ? `${bestPrev}%` : null,
        rings: [[run.quote, 'Quote']],
        kpis: [['Geschafft', `${hits}/${log.length}`], ['Beste Serie', run.streak], ['Zeit', fmtDuration(durationMs)]],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ mode: cfg.mode, minutes: cfg.minutes, count: cfg.count, hits, visits: log.length, quote: run.quote, streak: run.streak }),
      });
    }
    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: `${d.quote}%`, note: `${d.hits}/${d.visits} mit 65+ · Serie ${d.streak}`, bad: null }; },
};
