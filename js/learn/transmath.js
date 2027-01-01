// Übergänge üben: Aus einem Rest über 170 (z. B. 265–320) mit drei Darts ein Finish stellen.
// Modell: Jeder Dart aufs Triple/Doppel trifft mit Wahrscheinlichkeit p, sonst landet er im Single
// derselben Zahl (Bullseye verfehlt → Single-Bull). Bewertet wird die Chance, nach der Aufnahme
// einen Rest ≤ 170 zu haben, der in 3 Darts checkbar ist (keine Bogey-Zahl). Gemittelt über
// drei Spielstärken, damit die Empfehlung für Anfänger und Fortgeschrittene passt.
import { finishable, minDarts } from './finishmath.js';
import { dartValue } from '../pads.js';

// Reihenfolge = Vorrang bei Gleichstand (T20 ist der Standard)
export const TARGETS = [
  ...[20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(n => `T${n}`),
  '50', '25',
  ...[20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(n => `S${n}`),
  ...[20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(n => `D${n}`),
];
// Trefferquote aufs Triple/Doppel: im Setup wählbar. Ohne Wahl: Mittel über drei Spielstärken.
const PS_DEFAULT = [0.25, 0.35, 0.5];
let PS = PS_DEFAULT;
export let SIM_P = 0.5;
export function setHitRate(p) { SIM_P = p || 0.5; PS = p ? [p] : PS_DEFAULT; }

// Was passiert, wenn man auf key zielt: [[Wahrscheinlichkeit, Ergebnis-Key], …]
// Triple verfehlt → Single derselben Zahl. Doppel verfehlt → halb Single, halb daneben.
// Single gezielt → meist Single, selten das Triple. Bull ist kleiner als ein Triple.
// 'S~' = irgendein Single (Ø 10 Punkte) beim verfehlten Bull.
export function outcomes(key, p) {
  if (key === 'MISS') return [[1, 'MISS']];
  if (p >= 1) return [[1, key]]; // „Immer treffen“: der Dart landet genau im getippten Feld
  if (key === '50') return [[p * 0.5, '50'], [0.55, '25'], [0.45 - p * 0.5, 'S~']];
  if (key === '25') return [[0.6, '25'], [p * 0.25, '50'], [0.4 - p * 0.25, 'S~']];
  const m = /^([SDT])(\d+)$/.exec(key);
  if (m[1] === 'S') return [[0.9, key], [0.1, `T${m[2]}`]];
  if (m[1] === 'D') return [[p, key], [(1 - p) / 2, `S${m[2]}`], [(1 - p) / 2, 'MISS']];
  return [[p, key], [1 - p, `S${m[2]}`]];
}
const valOf = k => (k === 'S~' ? 10 : dartValue(k));
// Ergebnis eines simulierten Wurfs
export function simulate(key, rng, p = SIM_P) {
  if (!key) return 'MISS';
  let x = rng();
  for (const [q, res] of outcomes(key, p)) {
    if ((x -= q) <= 0) return res === 'S~' ? `S${1 + Math.floor(rng() * 20)}` : res;
  }
  const o = outcomes(key, p); const res = o[o.length - 1][1];
  return res === 'S~' ? `S${1 + Math.floor(rng() * 20)}` : res;
}

const fin = r => r >= 2 && r <= 170 && finishable(r);
// Qualität des Rests (bei gleicher Finish-Chance): 2-Dart-Finish > ≤ 130 > Rest
const quality = r => (!fin(r) ? 0 : minDarts(r) <= 2 ? 1.2 : r <= 130 ? 1.1 : 1);

const memo = new Map();
function V(r, d, p, kind) { // kind: 'P' = Finish-Chance, 'Q' = Qualität
  if (r < 2) return 0;
  if (d === 0) return kind === 'P' ? (fin(r) ? 1 : 0) : quality(r);
  const k = `${kind}|${p}|${r}|${d}`;
  if (memo.has(k)) return memo.get(k);
  let best = 0;
  for (const t of TARGETS) { const v = EV(r, d, t, p, kind); if (v > best) best = v; }
  memo.set(k, best);
  return best;
}
function EV(r, d, t, p, kind) {
  let s = 0;
  for (const [q, res] of outcomes(t, p)) s += q * V(r - valOf(res), d - 1, p, kind);
  return s;
}
const avg = f => PS.reduce((a, p) => a + f(p), 0) / PS.length;
// Finish-Chance (0..1) und Qualität, wenn man jetzt auf t zielt (danach optimal weiter)
export const chance = (r, d, t) => avg(p => EV(r, d, t, p, 'P'));
const qual = (r, d, t) => avg(p => EV(r, d, t, p, 'Q'));

const EPS = 0.005;
// Bewertung aller Ziele: sortiert, bestes zuerst
// Rettung: Wie gut ist es noch, wenn statt des Triples nur die Single derselben Zahl kommt?
// (Denkweise der Profis: z. B. 305 → T18, weil nach S18 = 287 mit T20 + T19 noch 170 geht, nach S20 = 285 nicht.)
const robMemo = new Map();
function rescue(r, d, t) {
  if (t[0] !== 'T') return 0;
  const k = `${r}|${d}|${t}`;
  if (robMemo.has(k)) return robMemo.get(k);
  const left = r - Number(t.slice(1));
  const v = d <= 1 ? (isFinish(left) ? 1 : 0) : Math.max(...TARGETS.map(x => chance(left, d - 1, x)));
  robMemo.set(k, v);
  return v;
}
export function rankTargets(r, d) {
  return TARGETS.map((t, i) => ({ t, c: chance(r, d, t), rob: rescue(r, d, t), q: qual(r, d, t), i }))
    .sort((a, b) => (Math.abs(b.c - a.c) > EPS ? b.c - a.c : Math.abs(b.rob - a.rob) > EPS ? b.rob - a.rob : Math.abs(b.q - a.q) > 0.01 ? b.q - a.q : a.i - b.i));
}
export function bestTarget(r, d) { return rankTargets(r, d)[0]; }
// Ist die Wahl gut genug? (gleiche Finish-Chance wie das beste Ziel)
export function judge(r, d, pick) {
  const rank = rankTargets(r, d);
  const best = rank[0];
  const mine = rank.find(x => x.t === pick) || { t: pick || 'MISS', c: pick ? chance(r, d, pick) : avg(p => V(r, d - 1, p, 'P')), q: 0 };
  const ok = mine.c >= best.c - EPS && (mine.rob ?? 0) >= best.rob - EPS;
  // weitere gleichwertige Ziele (für die Erklärung)
  const alts = rank.filter(x => x.c >= best.c - EPS && x.rob >= best.rob - EPS && x.t !== best.t).slice(0, 2).map(x => x.t);
  return { ok, best, mine, alts };
}

// Beispiel-Verlauf: Ziel t jetzt, dann bestes Ziel; Treffer-Muster pat (true = Triple/Doppel getroffen)
// ---------- Profi-Wege (vom Spieler vorgegeben) ----------
// h = bisherige Treffer dieser Aufnahme, Rückgabe = Ziel für den nächsten Dart
const EXPERT = {
  268: h => !h.length ? 'T20' : h[0] === 'S20' ? (h.length === 1 ? 'T18' : h[1] === 'S18' ? 'T20' : null) : null,
  273: h => !h.length ? 'T19' : h[0] === 'S19' ? 'T20' : null,
  302: h => !h.length ? 'T18' : h.includes('T18') ? 'T20' : 'T18',
  306: h => !h.length ? 'T19' : h.includes('T19') ? 'T20' : 'T19',
  308: h => !h.length ? 'T18' : h[0] !== 'T18' ? 'T20' : h.length === 1 ? 'T18' : h[1] === 'T18' ? 'T18' : 'T20',
  309: h => !h.length ? 'T19' : h[0] !== 'T19' ? 'T20' : h.length === 1 ? 'T19' : h[1] === 'T19' ? '25' : 'T20',
};
export const EXPERT_NOTE = {
  268: 'T20 – kommt nur die 20, einen auf T18. Kommt wieder nur die 18, zurück auf T20.',
  273: 'T19 – kommt nur die 19, zweimal zurück auf T20.',
  302: 'T18 – kommt nur die 18, weiter auf T18. Sobald eine T18 sitzt, auf T20.',
  306: 'T19 – kommt nur die 19, weiter auf T19, danach T20 fürs Finish.',
  308: 'T18 – sitzt sie nicht, direkt auf T20. Sitzt T18, weiter T18; kommt dann nur die 18, wieder auf T20.',
  309: 'T19 – sitzt sie nicht, auf T20. Sitzt T19, weiter T19; kommt dann nur die 19, auf T20. Sitzen zwei T19, weiter T19 oder Bull (25) für ein sicheres Finish (195 − 25 = 170).',
};
const numOf = k => k === '25' || k === '50' ? 'B' : k === 'MISS' ? null : k.slice(1);
// Profi-Ziel, solange der bisherige Verlauf zum Profi-Weg passt (gleiche Zahl getroffen), sonst null
export function expertAim(start, hits = []) {
  const fn = EXPERT[start];
  if (!fn) return null;
  for (let i = 0; i < hits.length; i++) { const a = fn(hits.slice(0, i)); if (!a || numOf(a) !== numOf(hits[i])) return null; }
  return fn(hits);
}
export const hasExpert = start => !!EXPERT[start];

function follow(r, d, first, pat, start = null) {
  const steps = [], aims = [], rests = [];
  let rest = r, t = first;
  for (let i = 0; i < d; i++) {
    if (i > 0) {
      if (fin(rest)) break; // steht schon auf Finish → nicht weiter stellen
      t = (start != null && expertAim(start, steps)) || bestTarget(rest, d - i).t;
    }
    const o = outcomes(t, SIM_P >= 1 ? 1 : 0.5);
    const res = o.length === 1 ? o[0][1] : (pat[i] ? o[0][1] : o[1][1]);
    rest -= valOf(res);
    steps.push(res); aims.push(t); rests.push(rest);
  }
  return { steps, aims, rests, rest, ok: fin(rest) };
}
// Plan für den Lernmodus: Ziel t – was passiert bei Triple, was bei nur Single (danach immer Treffer)?
export function plan(r, d, t, start = null) {
  return { hit: follow(r, d, t, [true, true, true], start), miss: t[0] === 'T' ? follow(r, d, t, [false, true, true], start) : null };
}
export { rescue };
// Warum ist best besser als mine? Sucht ein typisches Treffer-Muster, bei dem best ein Finish stellt, mine nicht.
export function whyExample(r, d, best, mine) {
  const pats = [];
  for (let m = 0; m < (1 << d); m++) pats.push(Array.from({ length: d }, (_, i) => !!((m >> i) & 1)));
  const hits = p => p.filter(Boolean).length;
  // typisch: erster Dart sitzt, insgesamt zwei Treffer (wie T19 · 19 · T19)
  const order = [2, 1, 3, 0];
  pats.sort((a, b) => (b[0] - a[0]) || order.indexOf(hits(a)) - order.indexOf(hits(b)));
  for (const pat of pats) {
    const a = follow(r, d, best, pat);
    const b = mine && mine !== 'MISS' ? follow(r, d, mine, pat) : null;
    if (a.ok && (!b || !b.ok)) return { best: a, mine: b };
  }
  return null;
}
// Bei letztem Dart: was bleibt bei Treffer / Single?
export function lastDartView(r, t) {
  return outcomes(t, SIM_P >= 1 ? 1 : 0.5).slice(0, 2).map(([, res]) => ({ res, rest: r - valOf(res), ok: fin(r - valOf(res)) }));
}
export const isFinish = fin;
