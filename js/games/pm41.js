// 41 ± : Start bei 41, mit 3 Darts checken. Gecheckt → +10, nicht gecheckt → −1.
// Ziel: auf Zeit (3/5/7/10 Minuten) oder bis zu einem Wert (80 … 170).
import { optionCards } from '../setupui.js';
import { h, icon, stepper, segmented, fmtClock, fmtDuration, pct, confetti } from '../ui.js';
import { sound } from '../sound.js';
import { store, uid } from '../store.js';
import { checkoutPath, BOGEYS } from '../checkouts.js';
import { resultScreen } from '../dash.js';

const START = 41;
const ok = n => n >= 2 && n <= 170 && !BOGEYS.has(n);
// Nach +10 auf die nächste checkbare Zahl (max. 170, keine Bogeys)
const up = n => { let v = Math.min(n + 10, 170); while (!ok(v)) v--; return v; };
const down = n => { let v = Math.max(2, n - 1); while (!ok(v) && v > 2) v--; return v; };

export default {
  id: 'pm41',
  name: '41 ±',
  short: 'Start 41: gecheckt +10, nicht gecheckt −1.',
  tracked: true,
  info: {
    lines: [
      'Du startest bei 41 und hast immer 3 Darts, um die Zahl auszuchecken.',
      'Gecheckt: Die nächste Zahl ist 10 höher. Nicht gecheckt: 1 tiefer.',
      'Spiel auf Zeit (3, 5, 7 oder 10 Minuten) oder bis du einen Zielwert erreichst (80 bis 170).',
      'Nur tippen: gecheckt oder nicht – kein Mitzählen nötig.',
    ],
    steps: [
      { hl: ['S9', 'D16'], cap: '41: 9 → D16 – gecheckt', darts: [['S9', true], ['D16', true]] },
      { hl: ['S11', 'D20'], cap: '51 → +10', darts: [['S11', true], ['D20', true]] },
      { hl: ['T17', 'D5'], cap: '61 nicht gecheckt → 60', darts: [['S17', true], ['S12', false], ['S20', false]] },
    ],
  },
  mount(root, ctx) {
    let mode = ctx.settings.pmMode ?? 'time';
    let minutes = ctx.settings.pmMin ?? 5;
    let target = ctx.settings.pmTarget ?? 100;
    let n, log, startedAt, endAt, tick = null, phase = 'setup';

    function setup() {
      phase = 'setup';
      const extra = h('div', {});
      const paintExtra = () => extra.replaceChildren(mode === 'time'
        ? h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Spielzeit'),
          segmented([3, 5, 7, 10].map(m => [m, `${m} Min`]), minutes, v => { minutes = v; }))
        : h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Zielwert', h('small', {}, 'in 10er-Schritten')),
          stepper(target, { min: 80, max: 170, step: 10 }, v => { target = v; })));
      paintExtra();
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Spielart'), optionCards([
              ['time', 'Auf Zeit', 'So hoch wie möglich, bis die Zeit abläuft.'],
              ['score', 'Bis zum Zielwert', 'Geschafft, sobald du den Wert erreichst.'],
            ], mode, v => { mode = v; paintExtra(); }, { cols: 2 })),
            extra)),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start bei 41'))));
    }
    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, pmMode: mode, pmMin: minutes, pmTarget: target });
      phase = 'play'; n = START; log = []; startedAt = Date.now(); endAt = startedAt + minutes * 60000;
      clearInterval(tick);
      if (mode === 'time') root.classList.add('is-timed');
      if (mode === 'time') tick = setInterval(() => { if (!root.isConnected) return clearInterval(tick); if (Date.now() >= endAt) finish(); else paintClock(); }, 250);
      render();
    }
    const clock = h('div', { class: 'pm-clock' });
    const paintClock = () => { const left = Math.max(0, endAt - Date.now()); clock.textContent = fmtClock(left); clock.classList.toggle('warn', left < 30000); };
    function turn(hit) {
      if (phase !== 'play') return;
      log.push({ n, hit });
      sound.play(hit ? 'hit' : 'miss');
      n = hit ? up(n) : down(n);
      if (mode === 'score' && n >= target) return finish(true);
      render();
    }
    function undo() { const l = log.pop(); if (l) { n = l.n; render(); } }
    function render() {
      const best = Math.max(START, ...log.map(l => l.n), n);
      const checks = log.filter(l => l.hit).length;
      if (mode === 'time') paintClock();
      root.replaceChildren(h('div', { class: 'game pm-game fit-screen' },
        h('div', { class: 'stage' },
          mode === 'time' ? clock : h('div', { class: 'pm-goal' }, h('span', {}, `Ziel ${target}`), h('div', { class: 'progress' }, h('i', { style: { width: `${Math.min(100, ((n - START) / Math.max(1, target - START)) * 100)}%` } }))),
          h('div', { class: 'label' }, 'Checke'),
          h('div', { class: 'big pm-num' }, n),
          h('div', { class: 'pm-path' }, checkoutPath(n) || ''),
          h('div', { class: 'statline' },
            h('div', { class: 'stat' }, h('b', {}, best), h('span', {}, 'Höchste')),
            h('div', { class: 'stat green' }, h('b', {}, `${checks}/${log.length}`), h('span', {}, 'Gecheckt')),
            h('div', { class: 'stat' }, h('b', {}, `${pct(checks, log.length)}%`), h('span', {}, 'Quote')))),
        h('div', { class: 'controls' },
          h('div', { class: 'pm-btns' },
            h('button', { 'data-key': 'Space', class: 'btn fail pm-btn', 'data-snd': 'none', onClick: () => turn(false) }, h('small', {}, 'Nicht gecheckt'), h('b', {}, '−1')),
            h('button', { 'data-key': 'Enter', class: 'btn check pm-btn', 'data-snd': 'none', onClick: () => turn(true) }, h('small', {}, 'Gecheckt'), h('b', {}, '+10'))),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !log.length, onClick: undo }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', disabled: !log.length, onClick: () => finish() }, 'Beenden')))));
    }
    function finish(reached = false) {
      if (phase !== 'play') return;
      phase = 'result'; clearInterval(tick);
      const durationMs = Date.now() - startedAt;
      const checks = log.filter(l => l.hit).length;
      const best = Math.max(START, ...log.map(l => l.n), n);
      const run = { id: uid(), date: Date.now(), mode, minutes, target, end: n, best, checks, tries: log.length, quote: pct(checks, log.length), reached, durationMs };
      const prev = store.list('pm41Runs').filter(r => r.mode === mode && (mode === 'time' ? r.minutes === minutes : r.target === target));
      store.log('pm41Runs', run);
      sound.play(reached ? 'record' : 'finish');
      if (reached) confetti(1500);
      const key = mode === 'time' ? 'best' : 'tries';
      const bestPrev = prev.length ? (mode === 'time' ? Math.max(...prev.map(r => r.best)) : Math.min(...prev.filter(r => r.reached).map(r => r.tries), Infinity)) : null;
      resultScreen(root, {
        kicker: mode === 'time' ? `${minutes} Minuten 41 ±` : reached ? `Ziel ${target} erreicht` : `Ziel ${target} nicht erreicht`,
        value: mode === 'time' ? best : log.length, unit: mode === 'time' ? 'höchste Zahl' : 'Aufnahmen',
        record: bestPrev != null && Number.isFinite(bestPrev) && (mode === 'time' ? run.best > bestPrev : reached && run.tries < bestPrev),
        best: bestPrev != null && Number.isFinite(bestPrev) ? bestPrev : null,
        rings: [[run.quote, 'Check-Quote']],
        kpis: [['Gecheckt', checks], ['Versuche', log.length], ['Endstand', n], ['Höchste', best], ['Zeit', fmtDuration(durationMs)]],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ mode, best, end: n, checks, tries: log.length, quote: run.quote, reached, [key]: run[key] }),
      });
    }
    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: d.mode === 'time' ? `bis ${d.best}` : `${d.tries} Aufnahmen`, note: `${d.checks}/${d.tries} gecheckt · ${d.quote}%`, bad: d.mode === 'score' ? !d.reached : null }; },
};
