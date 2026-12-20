// Doppel 27: Start mit 27 Punkten, je 3 Darts auf D1 … D20 (+ Bull). Treffer bringen Punkte, kein Treffer kostet.
import { optionCards } from '../setupui.js';
import { h, icon, segmented, fmtDuration, pct } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard } from '../board.js';
import { store, uid } from '../store.js';

export default {
  id: 'd27',
  name: 'Bob’s 27',
  short: 'D1 bis D20 – Treffer bringen Punkte, Nullrunden kosten.',
  tracked: true,
  info: {
    lines: [
      'Du startest mit 27 Punkten und wirfst je 3 Darts auf D1, D2 … D20 (optional Bull).',
      'Jeder Treffer bringt den Wert des Doppels (D7 = 14 Punkte).',
      'Kein einziger Treffer auf ein Doppel? Dann wird sein Wert abgezogen.',
      'Fällst du auf 0 oder darunter, ist das Spiel vorbei (oder du spielst durch). Ziel: möglichst hohe Endpunktzahl.',
    ],
    steps: [
      { hl: ['D1'], cap: 'D1: 1 Treffer → +2', darts: [['D1', true], ['S1', false], ['S20', false]] },
      { hl: ['D2'], cap: 'D2: kein Treffer → −4', darts: [['S2', false], ['S2', false], ['S17', false]] },
      { hl: ['D3'], cap: 'D3: 2 Treffer → +12', darts: [['D3', true], ['D3', true], ['S3', false]] },
    ],
  },
  mount(root, ctx) {
    const s = ctx.settings;
    let stopAtZero = (s.d27Mode ?? 'stop') === 'stop', withBull = s.d27Bull ?? true;
    let targets = [], i = 0, score = 27, per = [], hist = [], startedAt = 0, phase = 'setup', dead = false;
    const board = createBoard({ className: 'mini-board' });
    const name = t => (t === 25 ? 'Bull' : `D${t}`);
    const val = t => (t === 25 ? 50 : t * 2);

    function setup() {
      phase = 'setup';
      board.highlight(['D1', 'D2', 'D3', 'D4', 'D5'], 'steady');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' },
            h('p', { class: 'su-explain' }, 'Du startest mit 27 Punkten und wirfst je 3 Darts auf D1, D2 … D20. Jeder Treffer bringt den Wert des Doppels (D5 = +10). Triffst du keinen, wird der Wert einmal abgezogen.'),
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Was passiert bei 0 Punkten?'), optionCards([
              ['stop', 'Schluss', 'Klassisch: Fällst du auf 0 oder darunter, ist das Spiel vorbei. Echter Druck.'],
              ['play', 'Durchspielen', 'Ideal für Einsteiger: Du spielst immer bis D20 weiter, auch mit Minuspunkten – so siehst du alle Doppel.'],
            ], stopAtZero ? 'stop' : 'play', v => { stopAtZero = v === 'stop'; })),
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Bull zum Schluss?'), optionCards([[true, 'Mit Bull', 'Als 21. Ziel das Bullseye (50).'], [false, 'Ohne Bull', 'Nur D1 bis D20.']], withBull, v => { withBull = v; }, { cols: 2 })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
    }

    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, d27Mode: stopAtZero ? 'stop' : 'play', d27Bull: withBull });
      targets = [...Array.from({ length: 20 }, (_, k) => k + 1), ...(withBull ? [25] : [])];
      phase = 'play'; i = 0; score = 27; per = []; hist = []; dead = false; startedAt = Date.now();
      render();
    }

    function enter(hits) {
      if (phase !== 'play') return;
      hist.push({ i, score, per: [...per] });
      const t = targets[i];
      const delta = hits ? hits * val(t) : -val(t);
      score += delta; per.push({ t, hits });
      sound.play(hits ? 'hit' : 'miss');
      i++;
      if ((stopAtZero && score <= 0) || i >= targets.length) { dead = score <= 0; return finish(); }
      render(delta);
    }
    function undo() {
      const p = hist.pop(); if (!p) return;
      ({ i, score } = p); per = p.per; render();
    }

    function render(lastDelta = null) {
      const t = targets[i];
      board.highlight([t === 25 ? 'BULL' : `D${t}`], 'steady');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, `Ziel ${i + 1} / ${targets.length}`),
          h('div', { class: 'progress', style: { maxWidth: '420px' } }, h('i', { style: { width: `${(i / targets.length) * 100}%` } })),
          h('div', { class: 'seq-row' },
            h('div', {}, h('div', { class: 'label' }, 'Ziel'), h('div', { class: `big${t === 25 ? ' medium' : ''}` }, name(t))),
            board.el),
          h('div', { class: 'statline' },
            h('div', { class: `stat ${score > 0 ? 'green' : ''}` }, h('b', {}, score), h('span', {}, 'Punkte')),
            lastDelta != null ? h('div', { class: 'stat' }, h('b', {}, lastDelta > 0 ? `+${lastDelta}` : lastDelta), h('span', {}, 'letzte Runde')) : null),
          h('p', { class: 'hint' }, 'Wie viele Darts im Doppel?')),
        h('div', { class: 'controls' },
          h('div', { class: 'd27-hits' }, [0, 1, 2, 3].map(n => h('button', { class: `btn huge ${n ? 'check' : 'fail'}`, 'data-key': String(n), 'data-snd': 'none', onClick: () => enter(n) }, n === 0 ? '0' : `${n}`))),
          h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: undo }, icon('undo'), 'Undo'))));
    }

    function finish() {
      phase = 'result';
      sound.play(dead ? 'miss' : 'finish');
      const durationMs = Date.now() - startedAt;
      const darts = per.length * 3, hits = per.reduce((a, x) => a + x.hits, 0);
      for (const x of per) store.addFieldStat(x.t === 25 ? 'BULL' : `D${x.t}`, 3, x.hits);
      const run = { id: uid(), date: Date.now(), score, reached: per.length, total: targets.length, completed: per.length === targets.length, hits, darts, quote: pct(hits, darts), per, durationMs };
      store.log('d27Runs', run);
      const best = Math.max(...store.list('d27Runs').map(r => r.score));
      const weak = per.filter(x => !x.hits).map(x => name(x.t));
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, dead ? `Bei ${name(per[per.length - 1].t)} auf ${score} gefallen` : 'Alle Doppel durch!'),
          h('div', { class: 'big leek' }, score),
          h('div', { class: 'label' }, `Punkte · Bestwert ${best}`),
          h('div', { class: 'stat-grid', style: { width: '100%', marginTop: '12px' } },
            h('div', { class: 'sg' }, h('b', {}, `${run.quote}%`), h('span', {}, 'Doppelquote')),
            h('div', { class: 'sg' }, h('b', {}, `${hits}/${darts}`), h('span', {}, 'Treffer')),
            h('div', { class: 'sg' }, h('b', {}, fmtDuration(durationMs)), h('span', {}, 'Zeit'))),
          weak.length ? h('p', { class: 'muted small-text', style: { marginTop: '10px' } }, `Ohne Treffer: ${weak.join(', ')}`) : null),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn huge ghost', onClick: ctx.leek ? start : setup }, 'Nochmal'),
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: () => ctx.finish({ score, quote: run.quote, reached: per.length, total: targets.length }) }, 'Weiter')))));
    }

    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: `${d.score} Punkte`, note: `${d.quote}% Doppel · ${d.reached}/${d.total} Ziele`, bad: d.score <= 0 ? true : null, badTag: 'raus' }; },
};
