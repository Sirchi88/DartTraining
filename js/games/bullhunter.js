// Bullseye Hunter: nur Bull & Bullseye. Punkte sammeln, Serien jagen – oder Sudden Death.
import { optionCards } from '../setupui.js';
import { h, icon, segmented, fmtDuration, pct, confetti } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard } from '../board.js';
import { store, uid } from '../store.js';
import { resultScreen, ring, columns, card } from '../dash.js';

const MODES = { d30: ['30 Darts', 30], d60: ['60 Darts', 60], sd: ['Sudden Death', Infinity] };

export default {
  id: 'bullhunter',
  name: 'Bullseye Hunter',
  short: 'Bull & Bullseye jagen – Punkte, Serien, Sudden Death.',
  tracked: true,
  info: {
    lines: [
      'Alles geht aufs Bull: Bullseye = 50 Punkte, Bull (grün) = 25 Punkte, daneben = 0.',
      'Modus 30 oder 60 Darts: möglichst viele Punkte sammeln.',
      'Sudden Death: Drei Fehlwürfe hintereinander und du bist raus – wie weit kommst du?',
      'Am PC: B = Bullseye, Enter = Bull, Leertaste = daneben.',
    ],
    steps: [
      { hl: ['50'], cap: 'Bullseye = 50', darts: [['50', true]] },
      { hl: ['25'], cap: 'Bull = 25', darts: [['25', true]] },
    ],
  },
  mount(root, ctx) {
    let mode = ctx.settings.bhMode ?? 'd30';
    let log = [], startedAt = 0, phase = 'setup';
    const board = createBoard({ className: 'mini-board', mid: true });
    const limit = () => MODES[mode][1];
    const pts = () => log.reduce((a, r) => a + (r === 2 ? 50 : r ? 25 : 0), 0);
    const missRun = () => { let n = 0; for (let i = log.length - 1; i >= 0 && !log[i]; i--) n++; return n; };
    const bestStreak = () => { let b = 0, c = 0; for (const r of log) { c = r ? c + 1 : 0; b = Math.max(b, c); } return b; };

    function setup() {
      phase = 'setup';
      board.highlight(['BULL'], 'steady');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' }, h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Modus'), optionCards([
            ['d30', '30 Darts', 'Kurz & knackig: Bullseye = 2 Punkte, Single-Bull = 1.'],
            ['d60', '60 Darts', 'Die lange Jagd – Konstanz zählt.'],
            ['sd', 'Sudden Death', 'Jeder Dart muss ins Bull. Der erste Fehlwurf beendet die Jagd.'],
          ], mode, v => { mode = v; })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Jagd starten'))));
    }
    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, bhMode: mode });
      phase = 'play'; log = []; startedAt = Date.now(); render();
    }
    function dart(r) {
      if (phase !== 'play') return;
      log.push(r);
      sound.play(r === 2 ? 'record' : r ? 'hit' : 'miss');
      if (r === 2 && log.length >= 3 && log.slice(-3).every(x => x === 2)) confetti(1200);
      if (log.length >= limit() || (mode === 'sd' && missRun() >= 3)) return finish();
      render();
    }
    function render() {
      board.highlight(['BULL'], 'blink');
      const n = log.length;
      const lives = mode === 'sd' ? 3 - missRun() : null;
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage', style: { gap: '8px' } },
          h('div', { class: 'label' }, mode === 'sd' ? `Dart ${n + 1} · Sudden Death` : `Dart ${n + 1} / ${limit()}`),
          mode !== 'sd' ? h('div', { class: 'progress', style: { maxWidth: '420px' } }, h('i', { style: { width: `${(n / limit()) * 100}%` } })) : h('div', { class: 'lives' }, [0, 1, 2].map(i => h('i', { class: i < lives ? 'on' : '' }))),
          h('div', { class: 'seq-row' }, h('div', {}, h('div', { class: 'label' }, 'Punkte'), h('div', { class: 'big medium leek' }, pts())), board.el),
          h('div', { class: 'statline' },
            h('div', { class: 'stat' }, h('b', {}, log.filter(r => r === 2).length), h('span', {}, 'Bullseye')),
            h('div', { class: 'stat' }, h('b', {}, log.filter(r => r === 1).length), h('span', {}, 'Bull')),
            h('div', { class: 'stat green' }, h('b', {}, `${pct(log.filter(Boolean).length, n)}%`), h('span', {}, 'Quote'))),
          h('div', { class: 'dart-dots' }, log.slice(-20).map(r => h('i', { class: r === 2 ? 'hit' : r ? 'semi' : 'miss' })))),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row three' },
            h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => dart(0) }, 'Daneben'),
            h('button', { 'data-key': 'Enter', class: 'btn huge check', 'data-snd': 'none', onClick: () => dart(1) }, 'Bull 25'),
            h('button', { 'data-key': 'b', class: 'btn huge bullseye', 'data-snd': 'none', onClick: () => dart(2) }, 'Bullseye')),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !n, onClick: () => { log.pop(); render(); } }, icon('undo'), 'Undo'),
            mode === 'sd' ? null : h('button', { class: 'btn ghost small', disabled: !n, onClick: finish }, 'Beenden')))));
    }
    function finish() {
      phase = 'result'; sound.play('finish');
      const durationMs = Date.now() - startedAt;
      const be = log.filter(r => r === 2).length, bu = log.filter(r => r === 1).length, n = log.length;
      store.addFieldStat('BULL', n, be + bu);
      store.addFieldStat('50', n, be);
      const run = { id: uid(), date: Date.now(), mode, darts: n, points: pts(), be, bu, quote: pct(be + bu, n), ppd: n ? Math.round((pts() / n) * 10) / 10 : 0, bestStreak: bestStreak(), durationMs };
      const prev = store.list('bullRuns').filter(r => r.mode === mode);
      store.log('bullRuns', run);
      const key = mode === 'sd' ? 'darts' : 'points';
      const best = Math.max(0, ...prev.map(r => r[key]));
      const bl = []; for (let i = 0; i < n; i += 10) bl.push(log.slice(i, i + 10).filter(Boolean).length);
      resultScreen(root, {
        kicker: mode === 'sd' ? 'Sudden Death – überlebt' : `${n} Darts aufs Bull`,
        value: mode === 'sd' ? n : run.points, unit: mode === 'sd' ? 'Darts' : 'Punkte',
        record: prev.length && run[key] > best, best: prev.length ? best : null,
        rings: [[run.quote, 'Bull-Quote'], [pct(be, n), 'Bullseye', { color: 'var(--red)' }]],
        kpis: [['Bullseye', be], ['Bull', bu], ['Punkte/Dart', run.ppd, { dec: 1 }], ['Beste Serie', run.bestStreak], ['Zeit', fmtDuration(durationMs)]],
        extra: bl.length > 1 ? [card('Treffer pro 10 Darts', columns(bl, { max: 10, labels: bl.map((_, i) => `${i * 10 + 1}`), tone: v => (v >= 4 ? 'good' : v >= 2 ? '' : 'bad') }))] : [],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ mode, points: run.points, darts: n, quote: run.quote, be }),
      });
    }
    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: d.mode === 'sd' ? `${d.darts} Darts` : `${d.points} Punkte`, note: `${d.quote}% Bull · ${d.be}× Bullseye`, bad: null }; },
};
