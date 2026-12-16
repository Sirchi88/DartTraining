// x01 im Einzeltraining: allein oder gegen den Computer (Average 30–80 oder TheLeek 90+).
import { h } from '../ui.js';
import { store, uid } from '../store.js';
import { pathKeys } from '../board.js';
import { cpuLabel } from '../cpu.js';
import { profiles } from '../profile.js';
import { mountX01, x01OptionsForm, defaultX01Opts, saveX01Opts, CPU_LEVELS } from '../x01.js';
import { recordFromLog, quickStats, x01StatsView } from '../x01stats.js';

export default {
  id: 'x01',
  name: 'x01',
  short: '301/501/701 – allein oder gegen den Computer.',
  tracked: true,
  info: {
    lines: [
      'Der Klassiker: von 301, 501 oder 701 auf genau 0 spielen.',
      'Legs oder Sets (3 Legs = 1 Set) zum Sieg, Single- oder Double-In, Single- oder Double-Out.',
      'Eingabe per Ziffern, Feldern oder direkt auf der Dartscheibe – mit 🎤 auch per Sprache.',
      'Gegen den Computer wählst du seinen Average: 30 bis 80 oder TheLeek (90+). Er wirft sofort nach dir.',
    ],
    steps: [
      { hl: ['T20'], cap: '180!', darts: [['T20', true], ['T20', true], ['T20', true]] },
      { hl: pathKeys('T20 T19 D12'), cap: '141 = T20 · T19 · D12', darts: [['T20', true], ['T19', true], ['D12', true]] },
    ],
  },
  mount(root, ctx) {
    const opts = { opponent: 'solo', cpuAvg: 50, ...defaultX01Opts(), ...(store.settings.x01Single || {}) };
    opts.fun = { ...opts.fun, on: false };
    let stop = () => {};
    function setup() {
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'scroll stack', style: { paddingTop: '6px' } }, x01OptionsForm(opts, { withOpponent: true })),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: play }, 'Game on!'))));
    }
    function play() {
      saveX01Opts(opts);
      store.saveSettings({ ...store.settings, x01Single: { opponent: opts.opponent, cpuAvg: opts.cpuAvg } });
      const me = profiles.current.name || store.settings.vsNames?.[0] || 'Ich';
      const lvl = cpuLabel(opts.cpuAvg);
      const players = opts.opponent === 'cpu' ? [{ name: me }, { name: lvl, cpu: opts.cpuAvg }] : [{ name: me }];
      const startedAt = Date.now();
      const r = mountX01(root, {
        players, opts: { ...opts, fun: { on: false }, bullOff: opts.opponent === 'cpu' && opts.bullOff },
        setKey: ctx.onKey,
        onDone: (w, detail, st) => {
          const rec = recordFromLog(st.log?.[0] || [], { durationMs: st.durationMs || Date.now() - startedAt, won: w === 0, setsWon: st.sets?.[0] || 0 });
          const q = quickStats(rec);
          const avg = Number(q.avg.replace(',', '.')) || 0;
          const legsWon = st.legsWon?.[0] ?? 0;
          store.log('x01Runs', { id: uid(), date: Date.now(), opponent: opts.opponent, cpuAvg: opts.opponent === 'cpu' ? opts.cpuAvg : null, won: w === 0, avg, start: opts.start, durationMs: rec.durationMs, legsWon, legsTotal: st.legsTotal, st: rec });
          root.replaceChildren(h('div', { class: 'game' },
            h('div', { class: 'scroll x01-result' },
              h('div', { class: 'xr-hero' },
                h('div', { class: 'char-emoji big-emoji win' }, w === 0 ? '🏆' : '🤖'),
                h('div', { class: 'win-title' }, players.length === 1 ? 'Geschafft!' : w === 0 ? 'Du gewinnst!' : `${players[w].name} gewinnt!`),
                h('div', { class: 'statline' },
                  h('div', { class: 'stat green' }, h('b', {}, q.avg), h('span', {}, 'Average')),
                  h('div', { class: 'stat' }, h('b', {}, q.f9), h('span', {}, 'First 9')),
                  h('div', { class: 'stat' }, h('b', {}, q.dbl), h('span', {}, 'Doppel')),
                  h('div', { class: 'stat' }, h('b', {}, q.hi), h('span', {}, 'Höchste'))),
                h('p', { class: 'muted small-text' }, detail)),
              h('div', { class: 'btn-row', style: { margin: '6px 0 14px' } },
                h('button', { class: 'btn huge ghost', onClick: setup }, 'Nochmal'),
                h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: () => ctx.finish({ won: w === 0, avg, opponent: opts.opponent, cpuAvg: opts.cpuAvg }) }, 'Weiter')),
              x01StatsView(rec))));
        },
      });
      stop = r.stop;
    }
    setup();
    return () => stop();
  },
  summary(data) {
    return { value: `Ø ${data.avg || '–'}`, note: data.opponent === 'cpu' ? `gegen ${cpuLabel(data.cpuAvg)} · ${data.won ? 'gewonnen' : 'verloren'}` : 'allein', bad: null };
  },
};
