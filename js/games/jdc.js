// JDC Challenge: 1) Shanghai 10–15, 2) je ein Dart auf D1–D20 + Bull (50 Punkte pro Treffer),
// 3) Shanghai 15–20. Shanghai (Single + Double + Triple in einer Aufnahme) = +100 Bonus.
import { mountRounds, isShanghai, dartPts } from './rounds.js';

const sh = n => ({ kind: 'num', n, hint: n < 15 || n === 15 ? 'Teil 1 · Shanghai' : 'Teil 3 · Shanghai' });
export default {
  id: 'jdc',
  name: 'JDC Challenge',
  short: 'Shanghai 10–15, alle Doppel, Shanghai 15–20 – die Nachwuchs-Challenge.',
  tracked: true,
  info: {
    lines: [
      'Teil 1: Shanghai auf 10 bis 15 – je 3 Darts, Single ×1, Double ×2, Triple ×3.',
      'Teil 2: je ein Dart auf D1 bis D20 und Bull – jeder Treffer 50 Punkte.',
      'Teil 3: Shanghai auf 15 bis 20.',
      'Single, Double und Triple derselben Zahl in einer Aufnahme bringen +100 Bonus. Maximal sind 1.560 Punkte drin.',
    ],
    steps: [
      { hl: ['S12', 'D12', 'T12'], cap: 'Runde 12: Shanghai = 72 + 100 Bonus', darts: [['S12', true], ['D12', true], ['T12', true]] },
      { hl: ['D7'], cap: 'Teil 2: D7 getroffen = 50 Punkte', darts: [['D7', true]] },
    ],
  },
  mount(root, ctx) {
    mountRounds(root, ctx, {
      runsKey: 'jdcRuns', cfgKey: 'jdcCfg', defaults: {},
      setupNote: 'Drei Teile: Shanghai 10–15, ein Dart auf jedes Doppel und Bull, Shanghai 15–20.',
      kicker: () => 'JDC Challenge',
      rounds: () => [
        ...[10, 11, 12, 13, 14, 15].map(sh),
        ...Array.from({ length: 20 }, (_, j) => ({ kind: 'one', label: `D${j + 1}`, darts: 1, pts: 50, hint: 'Teil 2 · ein Dart' })),
        { kind: 'one', label: 'Bull', darts: 1, pts: 50, hint: 'Teil 2 · ein Dart' },
        ...[15, 16, 17, 18, 19, 20].map(n => ({ kind: 'num', n, hint: 'Teil 3 · Shanghai' })),
      ],
      settle(r, ds, total) {
        const g = ds.reduce((a, k) => a + dartPts(r, k), 0);
        if (r.kind === 'num' && isShanghai(ds)) return { total: total + g + 100, shanghai: true, note: `Shanghai auf der ${r.n}! +100 Bonus` };
        return { total: total + g };
      },
      extra: log => ({ dbl: log.filter(l => l.t.startsWith('D') || l.t === 'Bull').filter(l => l.gain > 0).length, sh: log.filter(l => l.sh).length }),
      kpis: r => [['Doppel', `${r.dbl}/21`], ['Shanghais', r.sh]],
    });
  },
  summary(d) { return { value: String(d.total), note: `Doppel ${d.dbl}/21 · ${d.sh}× Shanghai`, bad: null }; },
};
