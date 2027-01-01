// Halve It: feste Zielreihe. Punkte auf dem Ziel zählen – triffst du es in einer Runde gar nicht,
// wird dein Punktestand halbiert.
import { mountRounds, dartPts, segField } from './rounds.js';

const SETS = {
  classic: ['Klassisch', [{ kind: 'num', n: 15 }, { kind: 'num', n: 16 }, { kind: 'dbl' }, { kind: 'num', n: 17 }, { kind: 'num', n: 18 }, { kind: 'tpl' }, { kind: 'num', n: 19 }, { kind: 'num', n: 20 }, { kind: 'bull' }]],
  short: ['Kurz', [{ kind: 'num', n: 20 }, { kind: 'dbl' }, { kind: 'num', n: 19 }, { kind: 'tpl' }, { kind: 'bull' }]],
  pro: ['Profi', [{ kind: 'num', n: 20 }, { kind: 'num', n: 16 }, { kind: 'dbl' }, { kind: 'num', n: 17 }, { kind: 'tpl' }, { kind: 'num', n: 18 }, { kind: 'dbl' }, { kind: 'num', n: 19 }, { kind: 'tpl' }, { kind: 'num', n: 20 }, { kind: 'bull' }]],
};
export default {
  id: 'halveit',
  name: 'Halve It',
  short: 'Feste Ziele – wer ein Ziel verfehlt, halbiert seine Punkte.',
  tracked: true,
  info: {
    lines: [
      'Du spielst eine feste Zielreihe, z. B. 15 · 16 · Doppel · 17 · 18 · Triple · 19 · 20 · Bull – je 3 Darts.',
      'Nur Treffer auf das Ziel zählen. Bei „Doppel“ zählt jedes Doppel, bei „Triple“ jedes Triple.',
      'Triffst du das Ziel in einer Runde gar nicht, wird dein Punktestand halbiert (abgerundet).',
      'Ziel: konstant treffen – ein Loch kostet die Hälfte.',
    ],
    steps: [
      { hl: ['S17', 'T17'], cap: 'Ziel 17: 17 · T17 · daneben = +68', darts: [['S17', true], ['T17', true], ['S2', false]] },
      { hl: [], cap: 'Ziel Triple: nichts getroffen → 240 wird 120', darts: [['S20', false], ['S1', false], ['S5', false]] },
    ],
  },
  mount(root, ctx) {
    mountRounds(root, ctx, {
      runsKey: 'halveRuns', cfgKey: 'halveCfg', defaults: { set: 'classic' },
      kicker: c => `Halve It · ${SETS[c.set][0]}`,
      setupFields: (c, set) => [segField('Zielreihe', Object.entries(SETS).map(([k, [l]]) => [k, l]), c.set, v => set({ set: v }))],
      rounds: c => SETS[c.set][1].map(r => ({ ...r, hint: r.kind === 'dbl' ? 'Jedes Doppel zählt' : r.kind === 'tpl' ? 'Jedes Triple zählt' : 'Ziel' })),
      settle(r, ds, total) {
        const g = ds.reduce((a, k) => a + dartPts(r, k), 0);
        if (!g) { const t = Math.floor(total / 2); return { total: t, bad: true, note: `Verfehlt – halbiert: ${total} → ${t}` }; }
        return { total: total + g, note: `+${g}` };
      },
      extra: log => ({ halves: log.filter(l => l.bad).length }),
      kpis: r => [['Halbiert', `${r.halves}×`], ['Runden', `${r.rounds}/${r.of}`]],
    });
  },
  summary(d) { return { value: String(d.total), note: `${d.halves}× halbiert · ${d.rounds}/${d.of} Ziele`, bad: null }; },
};
