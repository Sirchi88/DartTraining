// 100 Darts: N Darts auf ein Ziel – jeder Dart wird einzeln bestätigt (Enter = Treffer, Leertaste = daneben).
import { h, icon, segmented, fmtDuration, pct } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard } from '../board.js';
import { store, uid } from '../store.js';
import { resultScreen, columns, spark, card } from '../dash.js';

const TARGETS = ['T20', 'T19', 'T18', 'S20', 'D20', 'D16', 'D8', 'Bull'];
const label = t => (t === 'Bull' ? 'Bull' : t.startsWith('S') ? `Single ${t.slice(1)}` : t);

export default {
  id: 'hundred',
  name: '100 Darts',
  short: '100 Darts auf ein Ziel – jeder Dart zählt.',
  tracked: true,
  info: {
    lines: [
      'Such dir ein Ziel aus (z. B. T20, D16 oder Bull) und wirf 30, 60 oder 100 Darts darauf.',
      'Jeden Dart einzeln bestätigen: Treffer, richtige Zahl (bei Triple/Doppel) oder daneben.',
      'Am PC: Enter = Treffer, S = richtige Zahl, Leertaste = daneben, ⌫ = rückgängig.',
      'Am Ende: Trefferquote, längste Serie und Verlauf in 10er-Blöcken – so siehst du, wann die Konzentration nachlässt.',
    ],
    steps: [
      { hl: ['T20'], cap: 'Ziel T20 – Treffer', darts: [['T20', true]] },
      { hl: ['T20'], cap: 'Single 20 – richtige Zahl', darts: [['S20', true]] },
      { hl: ['T20'], cap: 'Daneben', darts: [['S5', false]] },
    ],
  },
  mount(root, ctx) {
    const s = ctx.settings;
    let target = s.hdTarget ?? 'T20', total = s.hdDarts ?? 100;
    let log = [], startedAt = 0, phase = 'setup';
    const board = createBoard({ className: 'mini-board', mid: true });
    const ring = () => (target === 'Bull' ? false : /^[DT]/.test(target));
    const hl = () => board.highlight([target === 'Bull' ? 'BULL' : target], 'steady');

    function setup() {
      phase = 'setup';
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Ziel'),
              h('div', { class: 'chip-row' }, TARGETS.map(t => h('button', { class: `chip-btn${t === target ? ' on' : ''}`, onClick: e => { target = t; hl(); e.target.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); } }, t)))),
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Darts'), segmented([[30, '30'], [60, '60'], [100, '100']], total, v => { total = v; })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
      hl();
    }

    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, hdTarget: target, hdDarts: total });
      phase = 'play'; log = []; startedAt = Date.now();
      render();
    }

    // r: 2 = Treffer, 1 = richtige Zahl/Bull (bei Bull: 2 = Bullseye, 1 = Bull), 0 = daneben
    function dart(r) {
      if (phase !== 'play') return;
      log.push(r);
      sound.play(r === 2 ? 'hit' : r ? 'tap' : 'miss');
      if (log.length >= total) return finish();
      render();
    }
    const hitOf = r => (target === 'Bull' ? r > 0 : r === 2);
    const streaks = () => { let best = 0, cur = 0; for (const r of log) { cur = hitOf(r) ? cur + 1 : 0; best = Math.max(best, cur); } return { best, cur }; };
    const blocks = () => { const b = []; for (let i = 0; i < log.length; i += 10) b.push(log.slice(i, i + 10).filter(hitOf).length); return b; };

    function render() {
      hl();
      const hits = log.filter(hitOf).length;
      const { best, cur } = streaks();
      const isBull = target === 'Bull';
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage', style: { gap: '8px' } },
          h('div', { class: 'label' }, `Dart ${log.length + 1} / ${total} · Ziel ${label(target)}`),
          h('div', { class: 'progress', style: { maxWidth: '420px' } }, h('i', { style: { width: `${(log.length / total) * 100}%` } })),
          h('div', { class: 'seq-row' }, h('div', {}, h('div', { class: 'label' }, 'Quote'), h('div', { class: 'big medium' }, `${pct(hits, log.length)}%`)), board.el),
          h('div', { class: 'statline' },
            h('div', { class: 'stat green' }, h('b', {}, hits), h('span', {}, 'Treffer')),
            h('div', { class: 'stat' }, h('b', {}, cur), h('span', {}, 'Serie')),
            h('div', { class: 'stat' }, h('b', {}, best), h('span', {}, 'Beste Serie'))),
          h('div', { class: 'dart-dots' }, log.slice(-20).map(r => h('i', { class: hitOf(r) ? (r === 2 ? 'hit' : 'semi') : r ? 'semi' : 'miss' })))),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row three' },
            h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => dart(0) }, 'Daneben'),
            ring() || isBull ? h('button', { 'data-key': isBull ? 'Enter' : 's', class: `btn huge ${isBull ? 'check' : 'ghost'}`, 'data-snd': 'none', onClick: () => dart(1) }, isBull ? 'Bull' : 'Zahl') : null,
            h('button', { 'data-key': isBull ? 'b' : 'Enter', class: 'btn huge check', 'data-snd': 'none', onClick: () => dart(2) }, isBull ? 'Bullseye' : 'Treffer')),
          h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !log.length, onClick: () => { log.pop(); render(); } }, icon('undo'), 'Undo'))));
    }

    function finish() {
      phase = 'result';
      sound.play('finish');
      const durationMs = Date.now() - startedAt;
      const hits = log.filter(hitOf).length, semi = log.filter(r => r === 1).length;
      const { best } = streaks();
      const bl = blocks();
      store.addFieldStat(target === 'Bull' ? 'BULL' : target, log.length, hits);
      const run = { id: uid(), date: Date.now(), target, darts: log.length, hits, semi, quote: pct(hits, log.length), bestStreak: best, blocks: bl, durationMs };
      const prev = store.list('hundredRuns').filter(r => r.target === target);
      store.log('hundredRuns', run);
      const bestQ = Math.max(0, ...prev.map(r => r.quote));
      const firstHalf = bl.slice(0, Math.ceil(bl.length / 2)), secondHalf = bl.slice(Math.ceil(bl.length / 2));
      const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
      const drift = secondHalf.length ? Math.round((avg(secondHalf) - avg(firstHalf)) * 10) : 0;
      resultScreen(root, {
        kicker: `${log.length} Darts auf ${label(target)}`,
        value: run.quote, suffix: '%', unit: 'Trefferquote',
        record: prev.length && run.quote > bestQ, best: prev.length ? `${bestQ}%` : null,
        kpis: [['Treffer', hits], [target === 'Bull' ? 'davon Bullseye' : 'richtige Zahl', target === 'Bull' ? log.filter(r => r === 2).length : semi], ['Beste Serie', best], ['Zeit', fmtDuration(durationMs)]],
        extra: [
          card('Verlauf in 10er-Blöcken', columns(bl, { max: 10, labels: bl.map((_, i) => `${i * 10 + 1}`), tone: v => (v >= 5 ? 'good' : v >= 3 ? '' : 'bad') }),
            h('p', { class: 'muted small-text' }, drift > 0 ? `Zweite Hälfte besser (+${drift}% pro Block) – du wirst warm.` : drift < 0 ? `Zweite Hälfte schwächer (${drift}% pro Block) – Konzentration hält nicht ganz. Pausen oder Routine checken.` : 'Konstant über die ganze Strecke.')),
          prev.length >= 1 ? card(`Deine letzten Läufe auf ${label(target)}`, spark([...prev.slice(-9).map(r => r.quote), run.quote], { w: 300, hgt: 60 })) : null,
        ],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ target, quote: run.quote, hits, darts: log.length, bestStreak: best }),
      });
    }

    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: `${d.quote}%`, note: `${d.hits}/${d.darts} auf ${d.target} · Serie ${d.bestStreak}`, bad: null }; },
};
