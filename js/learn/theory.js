// Leek Academy · Theorie: Fragen-Generator (Rechnen, Doppel, Checkout-Wege, Bogeys, Setup-Darts, Reste)
// Jede Frage: { q, a, wrong: [3], why }
import { checkoutPath, BOGEYS } from '../checkouts.js';
import { minDarts } from './finishmath.js';
import { leaveValue, leaveRating } from '../leave.js';

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = a => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const uniq = arr => [...new Set(arr)];
const VAL = k => (k === 'Bull' || k === '50' ? 50 : k === '25' ? 25 : k[0] === 'T' ? 3 * +k.slice(1) : k[0] === 'D' ? 2 * +k.slice(1) : +k.replace('S', ''));
const NAME = k => (k === '50' ? 'Bull' : k === '25' ? 'Single-Bull (25)' : k.startsWith('S') ? k.slice(1) : k);
const finishOk = r => r >= 2 && r <= 170 && !BOGEYS.has(r) && minDarts(r) <= 3;

// Rechnen: Rest nach einer Aufnahme
function mathRest() {
  const pool = ['T20', 'T20', 'S20', 'T19', 'S19', 'S5', 'S1', 'T18', 'S18', 'T5', 'T1', 'S3', 'S7', '25'];
  const darts = [pick(pool), pick(pool), pick(pool)];
  const sum = darts.reduce((s, k) => s + VAL(k), 0);
  const R = rnd(sum + 40, 501);
  const a = R - sum;
  const wrong = uniq(shuffle([a + 10, a - 10, a + 2, a - 2, a + 20, a - 1, a + 1]).filter(v => v !== a && v > 0)).slice(0, 3);
  return { q: `Rest ${R}. Du wirfst ${darts.map(NAME).join(' · ')}. Wie viel bleibt stehen?`, a: String(a), wrong: wrong.map(String), why: `${darts.map(VAL).join(' + ')} = ${sum} → ${R} − ${sum} = ${a}.` };
}
// Welches Doppel?
function whichDouble() {
  const d = pick([20, 16, 18, 12, 10, 8, 14, 6, 4, 19, 17, 15, 13, 11, 9, 7, 5, 3, 2]);
  const r = d * 2;
  const wrong = uniq([`D${d + 1}`, `D${d - 1}`, `D${Math.max(1, Math.round(d / 2))}`, `D${d + 2}`, `T${Math.max(1, Math.round(r / 3))}`].filter(x => x !== `D${d}` && !/D0|D2[1-9]/.test(x))).slice(0, 3);
  return { q: `Rest ${r}. Welches Feld checkt mit einem Dart?`, a: `D${d}`, wrong, why: `${r} : 2 = ${d} → Doppel ${d}.` };
}
// Single statt Doppel getroffen
function splitSingle() {
  const d = pick([20, 16, 12, 8, 18, 10, 14, 6]);
  const r = d * 2; const left = r - d;
  const ok = left % 2 === 0 ? `D${left / 2}` : null;
  if (!ok) return whichDouble();
  const wrong = uniq([`D${d}`, `D${left / 2 + 1}`, `D${Math.max(1, left / 2 - 1)}`, `S${left / 2}`]).filter(x => x !== ok).slice(0, 3);
  return { q: `Rest ${r}. Dein Dart landet in der Single ${d} statt im Doppel. Worauf gehst du jetzt?`, a: ok, wrong, why: `${r} − ${d} = ${left} → ${ok}. Darum sind D16/D20 beliebt: Man kann oft halbieren.` };
}
// Checkout-Weg (2 oder 3 Darts)
function pathQ(lo, hi) {
  let n, path;
  for (let i = 0; i < 50; i++) { n = rnd(lo, hi); path = checkoutPath(n); if (path && !BOGEYS.has(n) && path.split(' ').length >= 2) break; }
  const ks = path.split(' ').map(k => (k === 'Bull' ? '50' : k));
  const show = arr => arr.map(k => (k === '50' ? 'Bull' : k === '25' ? '25' : k)).join(' · ');
  const bump = (k, d) => { if (k[0] === 'T' || k[0] === 'D') { const v = +k.slice(1) + d; return v >= 1 && v <= 20 ? `${k[0]}${v}` : null; } if (/^\d+$/.test(k) && k !== '25' && k !== '50') { const v = +k + d; return v >= 1 && v <= 20 ? String(v) : null; } return null; };
  const wrongs = [];
  for (const d of shuffle([1, -1, 2, -2])) { const w = [...ks]; const b = bump(w[0], d); if (b) { w[0] = b; wrongs.push(show(w)); } }
  if (ks.length === 2 && ks[1].startsWith('D')) wrongs.push(show([ks[1], ks[0]]));
  for (const d of [1, -1]) { const w = [...ks]; const b = bump(w[w.length - 1], d); if (b) { w[w.length - 1] = b; wrongs.push(show(w)); } }
  const wrong = uniq(wrongs).filter(w => w !== show(ks)).slice(0, 3);
  if (wrong.length < 3) return pathQ(lo, hi);
  return { q: `Wie checkst du ${n}?`, a: show(ks), wrong, why: `${ks.map(VAL).join(' + ')} = ${n}, letzter Dart aufs Doppel.` };
}
// Bogey erkennen
function bogeyQ() {
  const b = pick([...BOGEYS]);
  const ok = shuffle([170, 167, 164, 161, 160, 158, 157, 156, 155, 154, 153, 152, 151, 150]).slice(0, 3);
  return { q: 'Welchen Rest kannst du mit 3 Darts NICHT checken?', a: String(b), wrong: ok.map(String), why: `Die „Bogeys“ über 158: ${[...BOGEYS].join(', ')}. Dort nie stehen lassen!` };
}
// Setup-Dart: was bleibt als Finish stehen? (z. B. 235, zweimal 20 → Bull für 170)
function setupQ() {
  const leaves = [170, 167, 164, 161, 160, 158, 157, 156, 155, 154, 152, 150, 140, 136];
  const CAND = ['T20', 'T19', 'T18', 'S20', 'S19', 'S18', '25', '50', 'S5', 'S1', 'T17'];
  for (let i = 0; i < 200; i++) {
    const L = pick(leaves);
    const v = pick(['25', 'S20', 'S19', 'T20', 'T19', '50', 'S18']);
    const R = L + VAL(v);
    if (R <= 170) continue;
    const wrong = shuffle(CAND.filter(k => k !== v && !finishOk(R - VAL(k)))).slice(0, 3);
    if (wrong.length < 3) continue;
    const first = pick([['S20', 'S20'], ['S20', 'S1'], ['S20', 'S5'], ['T20', 'S20'], ['S19', 'S19'], ['T20', 'S5'], ['S20', 'T20']]);
    const R0 = R + VAL(first[0]) + VAL(first[1]);
    if (R0 > 501) continue;
    return { q: `Rest ${R0}. Deine ersten zwei Darts: ${first.map(NAME).join(' und ')}. Was wirfst du mit dem dritten Dart, damit ein Finish stehen bleibt?`, a: NAME(v), wrong: wrong.map(NAME), why: `Nach zwei Darts bleiben ${R}. ${NAME(v)} → Rest ${L} (${checkoutPath(L)}). Die anderen lassen ${wrong.map(k => R - VAL(k)).join(' / ')} – kein Finish.` };
  }
  return bogeyQ();
}
// Bester Rest
function leaveQ() {
  for (let i = 0; i < 100; i++) {
    const opts = uniq(Array.from({ length: 4 }, () => pick([32, 40, 36, 24, 16, 33, 35, 37, 31, 39, 41, 43, 51, 55, 57, 3, 5, 7, 23, 50, 61, 99, 101, 159, 162, 171]))).slice(0, 4);
    if (opts.length < 4) continue;
    const vals = opts.map(leaveValue);
    const best = Math.max(...vals);
    if (vals.filter(v => v === best).length !== 1) continue;
    const a = opts[vals.indexOf(best)];
    return { q: 'Welchen Rest lässt du dir am liebsten stehen?', a: String(a), wrong: opts.filter(o => o !== a).map(String), why: `${a}: ${leaveRating(a).label}${checkoutPath(a) ? ` (${checkoutPath(a)})` : ''}.` };
  }
  return bogeyQ();
}
// Feste Fakten
const FACTS = [
  { q: 'Höchstes Finish im Darts?', a: '170', wrong: ['180', '167', '160'], why: 'T20 · T20 · Bull – der „Big Fish“.' },
  { q: 'Höchstes Zwei-Dart-Finish?', a: '110', wrong: ['100', '120', '107'], why: 'T20 · Bull.' },
  { q: 'Wie viele Darts braucht ein perfektes 501-Leg mindestens?', a: '9', wrong: ['8', '10', '12'], why: 'Der Neun-Darter, z. B. 180 · 180 · 141.' },
  { q: 'Wie viel zählt das Single-Bull (grüner Ring)?', a: '25', wrong: ['50', '20', '15'], why: 'Das rote Bullseye zählt 50 und gilt als Doppel.' },
  { q: 'Was ist „Madhouse“?', a: 'Rest 2 – Doppel 1', wrong: ['Rest 40 – D20', 'Rest 50 – Bull', 'Drei Darts im Bull'], why: 'Das ungeliebte D1.' },
  { q: 'Zahlen links und rechts neben der 20?', a: '5 und 1', wrong: ['1 und 18', '5 und 12', '19 und 3'], why: 'Deshalb tut ein Fehlwurf an der T20 weh.' },
  { q: 'Zahlen neben der 19?', a: '7 und 3', wrong: ['3 und 17', '7 und 16', '1 und 5'], why: 'Gutmütigere Nachbarn als bei der 20.' },
  { q: 'Wie hoch hängt die Bullmitte?', a: '1,73 m', wrong: ['1,70 m', '1,80 m', '1,63 m'], why: 'Abwurflinie (Oche): 2,37 m Abstand zur Scheibe.' },
  { q: 'Welcher Rest gilt als „Lieblingsdoppel“, weil er sich oft halbieren lässt?', a: '32', wrong: ['38', '34', '30'], why: '32 → 16 → 8 → 4 → 2.' },
  { q: 'Rest 1 nach deiner Aufnahme – was passiert?', a: 'Bust – Aufnahme zählt 0', wrong: ['Rest bleibt 1', 'Du hast gewonnen', 'Du musst Bull treffen'], why: 'Rest 1 ist bei Double-Out unmöglich.' },
  { q: 'Höchstes Finish, das mit einem Dart möglich ist?', a: '50', wrong: ['40', '60', '25'], why: 'Das Bullseye zählt als Doppel.' },
  { q: 'Welche dieser Zahlen ist ein Bogey?', a: '169', wrong: ['170', '167', '164'], why: '159, 162, 163, 165, 166, 168, 169 sind nicht checkbar.' },
];

const POOLS = {
  rookie: [mathRest, mathRest, whichDouble, whichDouble, splitSingle, () => pathQ(41, 70), () => pick(FACTS)],
  pro2: [splitSingle, () => pathQ(61, 110), () => pathQ(61, 110), bogeyQ, leaveQ, mathRest, () => pick(FACTS), setupQ],
  pro3: [setupQ, setupQ, () => pathQ(101, 170), () => pathQ(101, 170), leaveQ, bogeyQ, () => pathQ(61, 110), mathRest],
};
export const THEORY_STAGES = Object.keys(POOLS);

export function theoryQuestions(stage = 'rookie', n = 10) {
  const out = []; const seen = new Set();
  for (let i = 0; out.length < n && i < n * 20; i++) {
    const q = pick(POOLS[stage] || POOLS.rookie)();
    if (seen.has(q.q) || !q.wrong || q.wrong.length < 3) continue;
    seen.add(q.q);
    out.push({ ...q, options: shuffle([q.a, ...q.wrong.slice(0, 3)]) });
  }
  return out;
}
