// Scoring-Runden: feste Anzahl Aufnahmen auf ein Ziel (T20, T19 oder frei), Punkte je Aufnahme eintippen.
import { h, icon, segmented, fmtDuration, confetti } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard } from '../board.js';
import { numPad } from '../pads.js';
import { store, uid } from '../store.js';
import { possibleVisit } from '../leave.js';

const TARGETS = [['T20', 'T20'], ['T19', 'T19'], ['free', 'Frei']];
const avgOf = v => (v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : 0);

export default {
  id: 'scoring',
  name: 'Scoring-Runden',
  short: 'Aufnahmen auf T20/T19 – dein Average zählt.',
  tracked: true,
  info: {
    lines: [
      'Wirf eine feste Anzahl Aufnahmen (3 Darts) auf die T20, T19 oder frei aufs Scoring.',
      'Nach jeder Aufnahme die Punkte eintippen.',
      'Am Ende: 3-Dart-Average, 60+, 100+, 140+ und 180er – alles in der Auswertung als Verlauf.',
    ],
    steps: [
      { hl: ['T20'], cap: 'T20 – das Zentrum des Scorings', darts: [['T20', true], ['S20', true], ['T20', true]] },
      { hl: ['T19'], cap: 'Ausweichen auf die T19', darts: [['T19', true], ['S19', true], ['S7', false]] },
    ],
  },
  mount(root, ctx) {
    const s = ctx.settings;
    let rounds = s.scRounds ?? 15, target = s.scTarget ?? 'T20';
    let visits = [], digits = '', startedAt = 0, phase = 'setup';
    const board = createBoard({ className: 'mini-board' });
    const hl = () => board.highlight(target === 'free' ? ['T20', 'T19', 'T18'] : [target], 'steady');

    function setup() {
      phase = 'setup';
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Ziel'), segmented(TARGETS, target, v => { target = v; hl(); })),
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Aufnahmen'), segmented([[10, '10'], [15, '15'], [20, '20'], [30, '30']], rounds, v => { rounds = v; })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
      hl();
    }

    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, scRounds: rounds, scTarget: target });
      phase = 'play'; visits = []; digits = ''; startedAt = Date.now();
      render();
    }

    function submit() {
      const v = Number(digits || 0);
      if (!possibleVisit(v)) { digits = ''; sound.play('miss'); return render(`${v} ist mit 3 Darts nicht möglich`); }
      visits.push(v); digits = '';
      if (v === 180) { confetti(); sound.play('record'); } else sound.play(v >= 100 ? 'hit' : 'tap');
      if (visits.length >= rounds) return finish();
      render();
    }
    function back() {
      if (digits) { digits = digits.slice(0, -1); return render(); }
      if (visits.length) { visits.pop(); render(); }
    }

    function render(msg = '') {
      hl();
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage', style: { gap: '8px' } },
          h('div', { class: 'label' }, `Aufnahme ${visits.length + 1} / ${rounds} · Ziel ${target === 'free' ? 'frei' : target}`),
          h('div', { class: 'progress', style: { maxWidth: '420px' } }, h('i', { style: { width: `${(visits.length / rounds) * 100}%` } })),
          h('div', { class: 'statline' },
            h('div', { class: 'stat green' }, h('b', {}, avgOf(visits) || '–'), h('span', {}, 'Average')),
            h('div', { class: 'stat' }, h('b', {}, visits.length ? visits[visits.length - 1] : '–'), h('span', {}, 'Letzte')),
            h('div', { class: 'stat' }, h('b', {}, visits.filter(v => v >= 100).length), h('span', {}, '100+'))),
          h('div', { class: 'chip-row sc-last' }, visits.slice(-8).map(v => h('span', { class: `pill${v >= 100 ? ' on' : ''}` }, v))),
          msg ? h('p', { class: 'muted small-text' }, msg) : null,
          h('div', { class: 'x01-input' }, h('span', { class: 'lbl' }, 'Punkte'), h('span', { class: `val${digits ? '' : ' empty'}` }, digits || '0'))),
        h('div', { class: 'controls' },
          numPad({ onDigit: d => { if ((digits + d).length <= 3 && Number(digits + d) <= 180) { digits = (digits + d).replace(/^0+(?=\d)/, ''); render(); } }, onBack: back, onOk: submit }),
          h('button', { class: 'btn ghost undo-btn small', disabled: !visits.length && !digits, onClick: back }, icon('undo'), 'Undo'))));
    }

    function finish() {
      phase = 'result';
      sound.play('finish');
      const durationMs = Date.now() - startedAt;
      const avg = avgOf(visits);
      const cnt = min => visits.filter(v => v >= min).length;
      const run = { id: uid(), date: Date.now(), target, rounds: visits.length, avg, total: visits.reduce((a, b) => a + b, 0), best: Math.max(...visits), s60: cnt(60), s100: cnt(100), s140: cnt(140), s180: cnt(180), durationMs };
      store.log('scoringRuns', run);
      const prevBest = Math.max(0, ...store.list('scoringRuns').filter(r => r.id !== run.id).map(r => r.avg));
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, `${visits.length} Aufnahmen · ${target === 'free' ? 'frei' : target}`),
          h('div', { class: 'big leek' }, avg),
          h('div', { class: 'label' }, `3-Dart-Average${avg > prevBest && prevBest ? ' · neuer Bestwert! 🏆' : ''}`),
          h('div', { class: 'stat-grid', style: { width: '100%', marginTop: '12px' } },
            [['60+', run.s60], ['100+', run.s100], ['140+', run.s140], ['180', run.s180], ['Beste', run.best], ['Zeit', fmtDuration(durationMs)]].map(([l, v]) => h('div', { class: 'sg' }, h('b', {}, v), h('span', {}, l))))),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn huge ghost', onClick: ctx.leek ? start : setup }, 'Nochmal'),
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: () => ctx.finish({ avg, rounds: visits.length, s100: run.s100, target }) }, 'Weiter')))));
    }

    ctx.onKey(e => {
      if (phase !== 'play') return;
      if (/^\d$/.test(e.key)) { if ((digits + e.key).length <= 3 && Number(digits + e.key) <= 180) { digits = (digits + e.key).replace(/^0+(?=\d)/, ''); render(); } }
    });
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: `Ø ${d.avg}`, note: `${d.rounds} Aufnahmen · ${d.s100}× 100+`, bad: null }; },
};
