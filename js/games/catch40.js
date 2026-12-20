// Catch 40: Finishes 61–100, je 6 Darts. 2 Darts = 3 Punkte, 3 Darts = 2, 4–6 Darts = 1, nicht gecheckt = 0.
import { optionCards } from '../setupui.js';
import { h, icon, segmented, fmtDuration, pct, shuffle } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard, pathKeys } from '../board.js';
import { checkoutPath } from '../checkouts.js';
import { store, uid } from '../store.js';
import { resultScreen, columns, card, bars } from '../dash.js';

const pointsFor = d => (d === 2 ? 3 : d === 3 ? 2 : d >= 4 && d <= 6 ? 1 : 0);

export default {
  id: 'catch40',
  name: 'Catch 40',
  short: 'Finishes 61–100 mit je 6 Darts – Punkte für schnelle Checks.',
  tracked: true,
  info: {
    lines: [
      'Du spielst die Finishes 61 bis 100 durch – pro Zahl hast du 6 Darts (2 Aufnahmen).',
      'Gecheckt mit 2 Darts = 3 Punkte, mit 3 Darts = 2 Punkte, mit 4–6 Darts = 1 Punkt.',
      'Nicht gecheckt = 0 Punkte. Maximal 120 Punkte bei allen 40 Zahlen.',
      'Profi-Richtwert: 60+ Punkte sind stark, 80+ ist Weltklasse.',
    ],
    steps: [
      { hl: pathKeys('T15 D8'), cap: '61: T15 D8 – in 2 Darts = 3 Punkte', darts: [['T15', true], ['D8', true]] },
      { hl: pathKeys('T20 D20'), cap: '100: T20 D20', darts: [['S20', true], ['T20', true], ['D20', true]] },
    ],
  },
  mount(root, ctx) {
    let order = ctx.settings.c40Order ?? 'up', count = ctx.settings.c40Count ?? 40;
    let list = [], i = 0, res = [], startedAt = 0, phase = 'setup';
    const board = createBoard({ className: 'mini-board', mid: true });

    function setup() {
      phase = 'setup';
      board.highlight(pathKeys('T20 D20'), 'steady');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' },
            h('p', { class: 'su-explain' }, 'Fang die Finishes von 61 bis 100 – pro Zahl hast du 6 Darts. Je schneller gecheckt, desto mehr Punkte: 2 Darts = 3 Punkte, 3 Darts = 2, 4–6 Darts = 1.'),
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Reihenfolge'), optionCards([['up', '61 → 100', 'Aufsteigend – gut zum Lernen der Wege.'], ['rand', 'Zufall', 'Wie im Match: Du weißt nie, was kommt.']], order, v => { order = v; }, { cols: 2 })),
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Wie viele Zahlen?'), optionCards([[10, '10', 'ca. 10 Min'], [20, '20', 'ca. 20 Min'], [40, 'Alle 40', 'Die volle Runde']], count, v => { count = v; }, { cols: 3 })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
    }
    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, c40Order: order, c40Count: count });
      const all = Array.from({ length: 40 }, (_, k) => 61 + k);
      list = order === 'rand' ? shuffle(all).slice(0, count) : count === 40 ? all : shuffle(all).slice(0, count).sort((a, b) => a - b);
      phase = 'play'; i = 0; res = []; startedAt = Date.now(); render();
    }
    function enter(d) {
      if (phase !== 'play') return;
      res.push({ n: list[i], d });
      sound.play(d ? 'hit' : 'miss');
      i++;
      if (i >= list.length) return finish();
      render();
    }
    const total = () => res.reduce((a, r) => a + pointsFor(r.d), 0);
    function render() {
      const n = list[i], path = checkoutPath(n);
      board.highlight(pathKeys(path), 'steady');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage', style: { gap: '6px' } },
          h('div', { class: 'label' }, `Finish ${i + 1} / ${list.length} · ${total()} Punkte`),
          h('div', { class: 'progress', style: { maxWidth: '420px' } }, h('i', { style: { width: `${(i / list.length) * 100}%` } })),
          h('div', { class: 'seq-row' }, h('div', {}, h('div', { class: 'label' }, 'Checke'), h('div', { class: 'big co-num' }, n)), board.el),
          h('div', { class: 'path' }, path),
          h('p', { class: 'hint' }, 'Mit wie vielen Darts gecheckt?')),
        h('div', { class: 'controls' },
          h('div', { class: 'c40-btns' },
            [2, 3, 4, 5, 6].map(d => h('button', { class: `btn huge check p${pointsFor(d)}`, 'data-key': String(d), 'data-snd': 'none', onClick: () => enter(d) }, h('b', {}, d), h('small', {}, `+${pointsFor(d)}`))),
            h('button', { class: 'btn huge fail', 'data-key': '0 Space', 'data-snd': 'none', onClick: () => enter(0) }, h('b', {}, '✕'), h('small', {}, 'nicht'))),
          h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !res.length, onClick: () => { res.pop(); i--; render(); } }, icon('undo'), 'Undo'))));
    }
    function finish() {
      phase = 'result'; sound.play('finish');
      const durationMs = Date.now() - startedAt;
      const checks = res.filter(r => r.d).length;
      const perNumber = {};
      for (const r of res) perNumber[r.n] = [1, r.d ? 1 : 0];
      store.addCheckoutRun({ id: uid(), date: Date.now(), source: 'catch40', attempts: res.length, checks, fails: res.length - checks, quote: pct(checks, res.length), perNumber });
      const run = { id: uid(), date: Date.now(), count: res.length, points: total(), checks, res, durationMs };
      const prev = store.list('catch40Runs').filter(r => r.count === res.length);
      store.log('catch40Runs', run);
      const best = Math.max(0, ...prev.map(r => r.points));
      // Bereiche 61–70, 71–80 …
      const ranges = [61, 71, 81, 91].map(a => { const rs = res.filter(r => r.n >= a && r.n < a + 10); return { label: `${a}–${a + 9}`, v: pct(rs.filter(r => r.d).length, rs.length), txt: rs.length ? `${rs.filter(r => r.d).length}/${rs.length}` : '–', tone: '' }; }).filter(x => x.txt !== '–');
      const missed = res.filter(r => !r.d).map(r => r.n);
      resultScreen(root, {
        kicker: `Catch ${res.length}`,
        value: run.points, unit: `von ${res.length * 3} Punkten`,
        record: prev.length && run.points > best, best: prev.length ? best : null,
        rings: [[pct(checks, res.length), 'Checkout-Quote'], [pct(res.filter(r => r.d && r.d <= 3).length, res.length), 'in 1 Aufnahme']],
        kpis: [['2-Dart-Checks', res.filter(r => r.d === 2).length], ['3-Dart-Checks', res.filter(r => r.d === 3).length], ['4–6 Darts', res.filter(r => r.d >= 4).length], ['Zeit', fmtDuration(durationMs)]],
        extra: [
          card('Quote nach Bereich', bars(ranges, { max: 100 })),
          card('Punkte pro Finish', columns(res.map(r => pointsFor(r.d)), { max: 3, labels: res.map(r => (r.n % 5 === 0 || res.length <= 10 ? r.n : '')), tone: v => (v >= 2 ? 'good' : v ? '' : 'bad') })),
          missed.length ? h('p', { class: 'muted small-text' }, `Nicht gecheckt: ${missed.join(', ')}`) : null,
        ],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ points: run.points, count: res.length, checks }),
      });
    }
    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: `${d.points} Punkte`, note: `${d.checks}/${d.count} gecheckt`, bad: null }; },
};
