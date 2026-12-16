// x01-Statistik: Aufnahmen protokollieren → summierbarer Datensatz → Tabelle „Spiel · Best · Heute · Gesamt“ + Diagramme.
import { cpuLabel } from './cpu.js';
import { h, segmented, fmtDuration } from './ui.js';
import { store } from './store.js';

// Eintrag pro Aufnahme: { g: Leg-Nr., s: Punkte, r: Rest vorher, d: Darts, b: Bust, co: Checkout, dd: Darts aufs Doppel, dh: Doppel getroffen }
export function recordFromLog(log, { durationMs = 0, won = null, legsWon = 0, setsWon = 0 } = {}) {
  const rec = {
    games: 1, legs: 0, legsWon: 0, darts: 0, scored: 0, f9: [0, 0], f12: [0, 0], f15: [0, 0], to100: [0, 0], to170: [0, 0],
    coSum: 0, coN: 0, hiCo: 0, dd: 0, dh: 0, bestLeg: 0, hi: 0, busts: 0, hist: Array(181).fill(0),
    rounds: Array.from({ length: 10 }, () => [0, 0]), rest: Array.from({ length: 10 }, () => [0, 0]),
    cos: [], wonDarts: 0, durationMs, wins: won ? 1 : 0, setsWon,
  };
  const legs = new Map();
  for (const v of log) { if (!legs.has(v.g)) legs.set(v.g, []); legs.get(v.g).push(v); }
  for (const vs of legs.values()) {
    rec.legs++;
    let darts = 0;
    vs.forEach((v, i) => {
      const s = v.b ? 0 : v.s;
      rec.darts += v.d; rec.scored += s; darts += v.d;
      rec.hist[Math.min(180, s)]++;
      if (v.b) rec.busts++;
      rec.hi = Math.max(rec.hi, s);
      if (i < 3) { rec.f9[0] += s; rec.f9[1] += v.d; }
      if (i < 4) { rec.f12[0] += s; rec.f12[1] += v.d; }
      if (i < 5) { rec.f15[0] += s; rec.f15[1] += v.d; }
      if (v.r > 100) { rec.to100[0] += s; rec.to100[1] += v.d; }
      if (v.r > 170) { rec.to170[0] += s; rec.to170[1] += v.d; }
      if (i < 10) { rec.rounds[i][0] += s; rec.rounds[i][1]++; }
      if (v.dd != null) { rec.dd += v.dd; rec.dh += v.dh ? 1 : 0; }
      if (v.co) { rec.coSum += s; rec.coN++; rec.hiCo = Math.max(rec.hiCo, s); rec.cos.push(s); }
    });
    // Rest nach 3, 6, … 30 Darts (Aufnahmen 1–10); fertige Legs zählen mit Rest 0
    const start = vs[0].r;
    let rem = start;
    for (let k = 0; k < 10; k++) {
      const v = vs[k];
      if (v) rem = v.co ? 0 : v.r - (v.b ? 0 : v.s);
      if (!v && !vs.at(-1).co) break;
      rec.rest[k][0] += rem; rec.rest[k][1]++;
    }
    if (vs.at(-1).co) { rec.legsWon++; rec.wonDarts += darts; rec.bestLeg = rec.bestLeg ? Math.min(rec.bestLeg, darts) : darts; }
  }
  if (legsWon) rec.legsWon = legsWon;
  return rec;
}

export function aggregate(recs) {
  const out = recordFromLog([]); out.games = 0; out.wins = 0;
  for (const r of recs) {
    if (!r) continue;
    for (const k of ['games', 'legs', 'legsWon', 'darts', 'scored', 'coSum', 'coN', 'dd', 'dh', 'busts', 'wonDarts', 'durationMs', 'wins', 'setsWon']) out[k] += r[k] || 0;
    for (const k of ['f9', 'f12', 'f15', 'to100', 'to170']) { out[k][0] += r[k][0]; out[k][1] += r[k][1]; }
    out.hiCo = Math.max(out.hiCo, r.hiCo || 0); out.hi = Math.max(out.hi, r.hi || 0);
    if (r.bestLeg) out.bestLeg = out.bestLeg ? Math.min(out.bestLeg, r.bestLeg) : r.bestLeg;
    r.hist.forEach((n, i) => { out.hist[i] += n; });
    r.rounds.forEach(([s, n], i) => { out.rounds[i][0] += s; out.rounds[i][1] += n; });
    r.rest.forEach(([s, n], i) => { out.rest[i][0] += s; out.rest[i][1] += n; });
    out.cos.push(...(r.cos || []));
  }
  return out;
}

const avg3 = ([s, d]) => (d ? (s / d) * 3 : null);
const one = v => (v == null ? '–' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ','));
const int = v => (v == null || v === 0 ? '–' : String(v));
const pctF = v => (v == null ? '–' : `${Math.round(v)}%`);
const visits = r => r.hist.reduce((a, b) => a + b, 0);

// Zeilen der Übersicht: [Label, Wert(rec), Format, besser: 'max' | 'min' | null]
const ROWS = [
  ['Allgemein'],
  ['Spiele', r => r.games, int, null],
  ['Legs', r => r.legs, int, 'max'],
  ['Darts', r => r.darts, int, null],
  ['Spieldauer', r => r.durationMs || null, v => (v ? fmtDuration(v) : '–'), null],
  ['Average'],
  ['3-Dart-Average', r => avg3([r.scored, r.darts]), one, 'max'],
  ['First 9', r => avg3(r.f9), one, 'max'],
  ['First 12', r => avg3(r.f12), one, 'max'],
  ['First 15', r => avg3(r.f15), one, 'max'],
  ['Ø bis Rest 170', r => avg3(r.to170), one, 'max'],
  ['Ø bis Rest 100', r => avg3(r.to100), one, 'max'],
  ['Checkout'],
  ['Doppelquote', r => (r.dd ? (r.dh / r.dd) * 100 : null), pctF, 'max'],
  ['Doppel getroffen / Darts', r => (r.dd ? `${r.dh}/${r.dd}` : null), v => v ?? '–', null],
  ['Checkout-Ø', r => (r.coN ? r.coSum / r.coN : null), one, 'max'],
  ['Höchster Checkout', r => r.hiCo || null, int, 'max'],
  ['Legs'],
  ['Bestes Leg (Darts)', r => r.bestLeg || null, int, 'min'],
  ['Darts pro Leg', r => (r.legsWon ? r.wonDarts / r.legsWon : null), one, 'min'],
  ['Höchste Aufnahme', r => r.hi || null, int, 'max'],
  ['100+', r => r.hist.slice(100).reduce((a, b) => a + b, 0), int, 'max'],
  ['140+', r => r.hist.slice(140).reduce((a, b) => a + b, 0), int, 'max'],
  ['180er', r => r.hist[180], int, 'max'],
];

const BANDS = {
  std: [['No Score', 0, 0], ['1–19', 1, 19], ['20+', 20, 39], ['40+', 40, 59], ['60+', 60, 79], ['80+', 80, 99], ['100+', 100, 119], ['120+', 120, 139], ['140+', 140, 159], ['160+', 160, 179], ['180', 180, 180]],
  alt: [['No Score', 0, 0], ['1–29', 1, 29], ['30+', 30, 49], ['50+', 50, 69], ['70+', 70, 89], ['90+', 90, 109], ['110+', 110, 129], ['130+', 130, 159], ['160+', 160, 179], ['180', 180, 180]],
};

// Alle x01-Datensätze (Einzeltraining) mit Statistik
export const x01Records = () => store.list('x01Runs').filter(r => r.st);
const isToday = ts => new Date(ts).toDateString() === new Date().toDateString();

// Kompletter Statistik-Bereich. game = Datensatz dieses Spiels (oder null → nur Heute/Gesamt)
export function x01StatsView(game = null, { title = 'Statistik' } = {}) {
  const all = x01Records();
  const cols = [
    game ? ['Spiel', game] : null,
    ['Best', null],
    ['Heute', aggregate(all.filter(r => isToday(r.date)).map(r => r.st))],
    ['Gesamt', aggregate(all.map(r => r.st))],
  ].filter(Boolean);
  const recs = all.map(r => r.st);
  const best = (fn, dir) => {
    if (!dir) return null;
    const vals = recs.map(fn).filter(v => typeof v === 'number' && v > 0);
    if (!vals.length) return null;
    return dir === 'max' ? Math.max(...vals) : Math.min(...vals);
  };
  const body = h('div', { class: 'xs-body' });
  const tabs = [['over', 'Übersicht'], ['visits', 'Aufnahmen'], ['flow', 'Verlauf'], ['top', 'Top & Checkouts'], ['cpu', 'Computer']];
  let tab = 'over', bandSet = 'std', bandCol = game ? 0 : cols.length - 1;

  const table = () => h('div', { class: 'xs-table', style: { '--cols': cols.length } },
    h('div', { class: 'xs-tr xs-th' }, h('span', {}, ''), cols.map(([l]) => h('span', {}, l))),
    ROWS.map(([label, fn, fmt, dir]) => (fn
      ? h('div', { class: 'xs-tr' }, h('span', { class: 'xs-l' }, label), cols.map(([l, rec]) => h('span', { class: l === 'Spiel' ? 'xs-me' : '' }, l === 'Best' ? (dir ? fmt(best(fn, dir)) : '–') : fmt(rec ? fn(rec) : null))))
      : h('div', { class: 'xs-sec' }, label))));

  const colPick = () => segmented(cols.map((c, i) => [i, c[0]]).filter(([i]) => cols[i][0] !== 'Best'), bandCol, v => { bandCol = v; paint(); });
  const recOf = () => cols[bandCol]?.[1] || cols.at(-1)[1];

  function bands() {
    const r = recOf(); const total = visits(r) || 1;
    const rows = BANDS[bandSet].map(([l, a, b]) => [l, r.hist.slice(a, b + 1).reduce((x, y) => x + y, 0)]);
    const max = Math.max(1, ...rows.map(x => x[1]));
    return h('div', { class: 'stack' },
      h('div', { class: 'xs-tools' }, colPick(), segmented([['std', '20er'], ['alt', 'Alternativ']], bandSet, v => { bandSet = v; paint(); })),
      h('div', { class: 'xs-bars' }, rows.map(([l, n]) => h('div', { class: 'xs-bar' },
        h('span', { class: 'xs-bl' }, l),
        h('span', { class: 'xs-track' }, h('i', { style: { width: `${(n / max) * 100}%` } })),
        h('b', {}, n), h('small', {}, `${Math.round((n / total) * 100)}%`)))));
  }
  function columns(values, { fmt = one, label = i => i + 1, invert = false } = {}) {
    const nums = values.map(v => v ?? 0);
    const max = Math.max(1, ...nums);
    return h('div', { class: `xs-cols${invert ? ' inv' : ''}` }, values.map((v, i) => h('div', { class: 'xs-col' },
      h('small', {}, v == null ? '' : fmt(v)),
      h('span', { class: 'xs-ctrack' }, h('i', { style: { height: `${((v ?? 0) / max) * 100}%` } })),
      h('em', {}, label(i)))));
  }
  function flow() {
    const r = recOf();
    return h('div', { class: 'stack' },
      h('div', { class: 'xs-tools' }, colPick()),
      h('div', { class: 'card' }, h('h3', {}, 'Ø pro Aufnahme (Runde 1–10)'), columns(r.rounds.map(([s, n]) => (n ? s / n : null)), { fmt: v => Math.round(v) })),
      h('div', { class: 'card' }, h('h3', {}, 'Ø Rest nach … Darts'), columns(r.rest.map(([s, n]) => (n ? s / n : null)), { fmt: v => Math.round(v), label: i => (i + 1) * 3, invert: true })));
  }
  function top() {
    const r = recOf();
    const tops = [];
    for (let s = 180; s >= 0 && tops.length < 10; s--) for (let k = 0; k < r.hist[s] && tops.length < 10; k++) tops.push(s);
    const cos = [...r.cos].sort((a, b) => b - a);
    return h('div', { class: 'stack' },
      h('div', { class: 'xs-tools' }, colPick()),
      h('div', { class: 'card' }, h('h3', {}, 'Top 10 Aufnahmen'),
        tops.length ? h('div', { class: 'xs-chips' }, tops.map((s, i) => h('span', { class: s >= 140 ? 'hot' : '' }, h('small', {}, `${i + 1}.`), s))) : h('p', { class: 'muted' }, 'Noch keine Aufnahmen.')),
      h('div', { class: 'card' }, h('h3', {}, `Checkouts (${cos.length})`),
        cos.length ? h('div', { class: 'xs-chips co' }, cos.slice(0, 40).map(s => h('span', { class: s >= 100 ? 'hot' : '' }, s))) : h('p', { class: 'muted' }, 'Noch keine Checkouts.'),
        r.legsWon ? h('p', { class: 'muted small-text' }, `${r.legsWon} Legs gewonnen · Ø ${one(r.wonDarts / r.legsWon)} Darts pro Leg`) : null));
  }
  function cpu() {
    const runs = store.list('x01Runs').filter(r => r.opponent === 'cpu' && r.cpuAvg);
    const lv = [...new Set(runs.map(r => r.cpuAvg))].sort((a, b) => a - b);
    if (!lv.length) return h('p', { class: 'muted', style: { textAlign: 'center', padding: '16px 0' } }, 'Noch keine Spiele gegen den Computer.');
    return h('div', { class: 'xs-table cpu', style: { '--cols': 5 } },
      h('div', { class: 'xs-tr xs-th' }, h('span', {}, 'Stufe'), h('span', {}, 'Spiele'), h('span', {}, 'Siege'), h('span', {}, 'Sieg %'), h('span', {}, 'Legs %')),
      lv.map(a => {
        const rs = runs.filter(r => r.cpuAvg === a);
        const wins = rs.filter(r => r.won).length;
        const lw = rs.reduce((s, r) => s + (r.legsWon ?? (r.won ? 1 : 0)), 0), lt = rs.reduce((s, r) => s + (r.legsTotal ?? 1), 0);
        return h('div', { class: 'xs-tr' }, h('span', { class: 'xs-l' }, cpuLabel(a)), h('span', {}, rs.length), h('span', {}, wins), h('span', {}, `${Math.round((wins / rs.length) * 100)}%`), h('span', {}, lt ? `${Math.round((lw / lt) * 100)}%` : '–'));
      }));
  }
  function paint() {
    tabBar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    body.replaceChildren(tab === 'over' ? table() : tab === 'visits' ? bands() : tab === 'flow' ? flow() : tab === 'top' ? top() : cpu());
  }
  const tabBar = h('div', { class: 'xs-tabs' }, tabs.map(([k, l]) => h('button', { class: 'chip-btn', 'data-t': k, onClick: () => { tab = k; paint(); } }, l)));
  paint();
  return h('div', { class: 'xs-wrap' }, h('div', { class: 'label' }, title), tabBar, body);
}

// Kompakte Werte für ein einzelnes Spiel (z. B. Versus pro Spieler)
export function quickStats(rec) {
  return {
    avg: one(avg3([rec.scored, rec.darts])),
    f9: one(avg3(rec.f9)),
    dbl: rec.dd ? `${Math.round((rec.dh / rec.dd) * 100)}%` : '–',
    hi: rec.hi || '–',
    hiCo: rec.hiCo || '–',
    tons: rec.hist.slice(100).reduce((a, b) => a + b, 0),
    darts: rec.darts,
  };
}
