// Fußball (allein): Erster Dart jeder Aufnahme aufs Bull („Anstoß“).
// Bull getroffen → draufbleiben: jeder weitere Bull = 1 Tor, Bullseye = 2 Tore.
// Bull verfehlt → das getroffene Feld als Doppel nachwerfen: jeder Treffer = 1 Tor.
// Zu zweit gibt es Fußball im Versus.
import { h, icon, segmented, fmtDuration, pct } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard } from '../board.js';
import { store, uid } from '../store.js';
import { resultScreen } from '../dash.js';

export const FB_INFO = {
  lines: [
    'Allein: Der erste Dart jeder Aufnahme muss ins Bull oder Bullseye (Anstoß).',
    'Anstoß getroffen: Bleib drauf! Jeder weitere Bull bringt 1 Tor, ein Bullseye 2 Tore.',
    'Anstoß verfehlt: Das Feld, in dem der Dart gelandet ist, wird mit den restlichen Darts als Doppel nachgeworfen – z. B. 17 getroffen → D17. Jeder Treffer = 1 Tor.',
    'Zu zweit (Versus): Wer am Wurf ist, muss erst Bull treffen, um den Ball zu erobern, und wirft dann auf ein Doppel seiner Wahl. Schafft der Gegner sein Bull nicht, behält der andere den Ball und wirft direkt aufs Doppel.',
    'Wer zuerst die eingestellte Anzahl Tore hat, gewinnt.',
  ],
  steps: [
    { hl: ['BULL'], cap: 'Anstoß: Bull', darts: [['25', true]] },
    { hl: ['BULL'], cap: 'Drauf bleiben: Bullseye = 2 Tore', darts: [['25', true], ['50', true]] },
    { hl: ['D17'], cap: '17 statt Bull → D17', darts: [['S17', false], ['D17', true]] },
  ],
};

export default {
  id: 'fussball',
  name: 'Fußball',
  short: 'Anstoß aufs Bull, dann Tore schießen – allein oder im Versus.',
  tracked: true,
  info: FB_INFO,
  mount(root, ctx) {
    let goal = ctx.settings.fbGoals ?? 10;
    let st, hist, startedAt, phase = 'setup';
    const board = createBoard({ mid: true });
    function setup() {
      phase = 'setup';
      board.highlight(['BULL'], 'steady');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Spiel bis', h('small', {}, 'Tore')), segmented([5, 10, 15, 20].map(n => [n, String(n)]), goal, v => { goal = v; })),
            h('p', { class: 'muted small-text', style: { margin: '6px 0 0' } }, 'Zu zweit spielen? Fußball gibt es auch im Versus.'))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Anpfiff'))));
    }
    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, fbGoals: goal });
      st = { goals: 0, visits: 0, dart: 0, mode: 'kick', field: null, kicks: 0, kickHits: 0, bullTries: 0, bullGoals: 0, dblTries: 0, dblHits: 0, last: '' };
      hist = []; startedAt = Date.now(); phase = 'play';
      render();
    }
    const nextDart = () => {
      st.dart++;
      if (st.dart >= 3) { st.dart = 0; st.mode = 'kick'; st.field = null; st.visits++; }
    };
    function act(kind, val) {
      if (phase !== 'play') return;
      hist.push(JSON.stringify(st));
      if (st.mode === 'kick') {
        st.kicks++;
        if (kind === 'bull') { st.kickHits++; st.mode = 'bull'; st.last = 'Anstoß sitzt – drauf bleiben!'; sound.play('hit'); nextDart(); }
        else if (kind === 'field') { st.mode = 'dbl'; st.field = val; st.last = `${val} getroffen → jetzt D${val}`; sound.play('miss'); nextDart(); }
        else { st.last = 'Daneben – Aufnahme vorbei'; sound.play('miss'); st.dart = 0; st.mode = 'kick'; st.visits++; }
      } else if (st.mode === 'bull') {
        st.bullTries++;
        if (val) { st.goals += val; st.bullGoals += val; st.last = val === 2 ? 'Bullseye – Doppelpack!' : 'Tor!'; sound.play(val === 2 ? 'lifeGain' : 'hit'); } else { st.last = 'Daneben'; sound.play('miss'); }
        nextDart();
      } else {
        st.dblTries++;
        if (val) { st.goals++; st.dblHits++; st.last = `D${st.field} – Tor!`; sound.play('hit'); } else { st.last = 'Daneben'; sound.play('miss'); }
        nextDart();
      }
      if (st.goals >= goal) return finish();
      render();
    }
    function undo() { const s = hist.pop(); if (s) { st = JSON.parse(s); render(); } }
    function render() {
      const fieldBtns = h('div', { class: 'fb-fields' }, Array.from({ length: 20 }, (_, k) => h('button', { class: 'btn ghost', 'data-snd': 'none', onClick: () => act('field', k + 1) }, k + 1)));
      let title, sub, buttons;
      if (st.mode === 'kick') {
        board.highlight(['BULL'], 'blink');
        title = 'Anstoß'; sub = 'Dart 1 aufs Bull – sonst: in welchem Feld gelandet?';
        buttons = [h('div', { class: 'btn-row' },
          h('button', { 'data-key': 'Space', class: 'btn fail', 'data-snd': 'none', onClick: () => act('out') }, 'Kein Feld'),
          h('button', { 'data-key': 'Enter', class: 'btn huge check stacked', 'data-snd': 'none', onClick: () => act('bull') }, 'Bull getroffen', h('small', { class: 'btn-sub' }, 'Bull oder Bullseye'))), fieldBtns];
      } else if (st.mode === 'bull') {
        board.highlight(['BULL'], 'blink');
        title = 'Bull'; sub = `Dart ${st.dart + 1} · Bull = 1 Tor, Bullseye = 2 Tore`;
        buttons = [h('div', { class: 'btn-row three' },
          h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => act('bull', 0) }, 'Daneben'),
          h('button', { 'data-key': 'Enter', class: 'btn huge check stacked', 'data-snd': 'none', onClick: () => act('bull', 1) }, 'Bull', h('small', { class: 'btn-sub' }, '+1')),
          h('button', { 'data-key': 'e', class: 'btn huge check stacked', 'data-snd': 'none', onClick: () => act('bull', 2) }, 'Bullseye', h('small', { class: 'btn-sub' }, '+2')))];
      } else {
        board.highlight([`D${st.field}`], 'blink');
        title = `D${st.field}`; sub = `Dart ${st.dart + 1} · jeder Treffer = 1 Tor`;
        buttons = [h('div', { class: 'btn-row' },
          h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => act('dbl', 0) }, 'Daneben'),
          h('button', { 'data-key': 'Enter', class: 'btn huge check stacked', 'data-snd': 'none', onClick: () => act('dbl', 1) }, `D${st.field} getroffen`, h('small', { class: 'btn-sub' }, '+1 Tor')))];
      }
      root.replaceChildren(h('div', { class: 'game fb-game' },
        h('div', { class: 'stage' },
          h('div', { class: 'fb-score' }, h('b', {}, st.goals), h('span', {}, `/ ${goal} Tore`)),
          h('div', { class: 'progress' }, h('i', { style: { width: `${Math.min(100, (st.goals / goal) * 100)}%` } })),
          h('div', { class: 'fb-target' }, h('small', {}, `Aufnahme ${st.visits + 1} · Dart ${st.dart + 1}`), h('b', {}, title), h('span', {}, sub)),
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'fb-last' }, st.last || '\u00a0')),
        h('div', { class: 'controls' }, ...buttons,
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: undo }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', disabled: !hist.length, onClick: () => finish(true) }, 'Beenden')))));
    }
    function finish(aborted = false) {
      if (phase !== 'play') return;
      phase = 'result';
      const durationMs = Date.now() - startedAt;
      const visits = st.visits + (st.dart || st.mode !== 'kick' ? 1 : 0);
      const done = !aborted;
      const run = { id: uid(), date: Date.now(), goal, goals: st.goals, visits, done, kickQuote: pct(st.kickHits, st.kicks), kicks: st.kicks, kickHits: st.kickHits, bullTries: st.bullTries, bullGoals: st.bullGoals, dblTries: st.dblTries, dblHits: st.dblHits, durationMs };
      const prev = store.list('fbRuns').filter(r => r.done && r.goal === goal);
      store.log('fbRuns', run);
      store.addFieldStat('BULL', st.kicks, st.kickHits);
      const bestPrev = prev.length ? Math.min(...prev.map(r => r.visits)) : null;
      sound.play(done && bestPrev != null && visits < bestPrev ? 'record' : 'finish');
      resultScreen(root, {
        kicker: done ? `Fußball · ${goal} Tore geschossen` : `Fußball · abgebrochen bei ${st.goals} Toren`,
        value: done ? visits : st.goals, unit: done ? 'Aufnahmen' : 'Tore',
        record: done && bestPrev != null && visits < bestPrev, best: bestPrev, bad: !done,
        rings: [[run.kickQuote, 'Anstoß-Quote'], [pct(st.dblHits, st.dblTries), 'Doppelquote']],
        kpis: [['Tore', st.goals], ['Anstoß', `${st.kickHits}/${st.kicks}`], ['Tore vom Bull', st.bullGoals], ['Doppel', `${st.dblHits}/${st.dblTries}`], ['Zeit', fmtDuration(durationMs)]],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ goal, goals: st.goals, visits, done, kickQuote: run.kickQuote, dblHits: st.dblHits, dblTries: st.dblTries }),
      });
    }
    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: d.done ? `${d.visits} Aufnahmen` : `${d.goals} Tore`, note: `bis ${d.goal} Tore · Anstoß ${d.kickQuote}%`, bad: d.done === false ? true : null, badTag: 'abgebrochen' }; },
};
