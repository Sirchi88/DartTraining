// Shanghai: Runde für Runde eine Zahl (1–7, 1–10 oder 1–20), 3 Darts. Punkte = Treffer × Wert.
// Single + Double + Triple derselben Zahl in einer Aufnahme = Shanghai → Sofortsieg.
import { mountRounds, isShanghai, dartPts, segField } from './rounds.js';

const RANGES = { 7: 'Kurz 1–7', 10: '1–10', 20: 'Lang 1–20' };
export default {
  id: 'shanghai',
  name: 'Shanghai',
  short: 'Runde für Runde eine Zahl – Single, Double & Triple = Sofortsieg.',
  tracked: true,
  info: {
    lines: [
      'Jede Runde hat eine Zahl: erst die 1, dann die 2, 3 … – je 3 Darts.',
      'Gezählt werden nur Treffer auf die Zahl der Runde: Single ×1, Double ×2, Triple ×3.',
      'Triffst du in einer Aufnahme Single, Double und Triple derselben Zahl, ist das ein Shanghai – Sofortsieg!',
      'Ziel: möglichst viele Punkte – oder ein Shanghai.',
    ],
    steps: [
      { hl: ['S5', 'D5', 'T5'], cap: 'Runde 5: 5 · D5 · T5 = Shanghai!', darts: [['S5', true], ['D5', true], ['T5', true]] },
      { hl: ['S3', 'T3'], cap: 'Runde 3: 3 · T3 · daneben = 12 Punkte', darts: [['S3', true], ['T3', true], ['S19', false]] },
    ],
  },
  mount(root, ctx) {
    mountRounds(root, ctx, {
      runsKey: 'shanghaiRuns', cfgKey: 'shanghaiCfg', defaults: { to: 7 }, shanghaiWins: true,
      kicker: c => `Shanghai · ${RANGES[c.to]}`,
      setupFields: (c, set) => [segField('Zahlen', Object.entries(RANGES).map(([k, l]) => [Number(k), l]), c.to, v => set({ to: v }))],
      rounds: c => Array.from({ length: c.to }, (_, j) => ({ kind: 'num', n: j + 1 })),
      settle(r, ds, total) {
        const g = ds.reduce((a, k) => a + dartPts(r, k), 0);
        if (isShanghai(ds)) return { total: total + g, shanghai: true, note: `Shanghai auf der ${r.n}!` };
        return { total: total + g, bad: g === 0, note: g ? null : `Keine ${r.n} getroffen` };
      },
      extra: log => ({ hits: log.reduce((a, l) => a + l.darts.filter(k => k !== 'MISS').length, 0), darts: log.length * 3 }),
      kpis: r => [['Treffer', `${r.hits}/${r.darts}`], ['Runden', `${r.rounds}/${r.of}`]],
    });
  },
  summary(d) { return { value: d.shanghai ? 'Shanghai!' : String(d.total), note: d.shanghai ? `Sofortsieg auf der ${d.shanghai} · ${d.total} Punkte` : `${d.total} Punkte · ${d.rounds}/${d.of} Runden`, bad: null }; },
};
