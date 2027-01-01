// Spiele-Registry: Neues Spiel = Modul mit { id, name, short, tracked, info, mount(root, ctx), summary(data, settings) }
// anlegen und hier eintragen. Es erscheint dann automatisch in Einzel Trainings, im individuellen Programm,
// im Admin (Leek'sches Programm) und in der Statistik.
// ctx: { settings, leek (Setup überspringen, Standardwerte nutzen), autoStart, onKey(fn), finish(data) }
import warmup from './warmup.js';
import sequence from './sequence.js';
import { atcSingle, atcDouble, atcTriple, atcBoard } from './atc.js';
import pm41 from './pm41.js';
import score65 from './score65.js';
import uebergang from './uebergang.js';
import shanghai from './shanghai.js';
import halveit from './halveit.js';
import jdc from './jdc.js';
import t4d from './t4d.js';
import atcx from './atcx.js';
import fussball from './fussball.js';
import switchGame from './switch.js';
import checkouts from './checkouts.js';
import doubles from './doubles.js';
import l121, { l170 } from './l121.js';
import x01 from './x01game.js';
import drill from './drill.js';
import survival from './survival.js';
import hilo from './hilo.js';
import scoring from './scoring.js';
import d27 from './d27.js';
import setup from './setup.js';
import leave from './leave.js';
import cricket from './cricket.js';
import pressure from './pressure.js';
import catch40 from './catch40.js';
import hundred from './hundred.js';
import lucky from './lucky.js';
import bullhunter from './bullhunter.js';
import ratingtest from './ratingtest.js';

export const GAMES = [warmup, sequence, atcSingle, atcDouble, atcTriple, atcBoard, switchGame, checkouts, doubles, l121, drill, survival, hilo, l170, x01, scoring, d27, setup, leave, cricket, pressure, catch40, hundred, lucky, bullhunter, ratingtest, pm41, score65, atcx, t4d, fussball, uebergang, shanghai, halveit, jdc];

// Kachel-Grafik + minimale Erklärung
const META = {
  warmup: ['@flame', 'Locker einwerfen – nur ein Timer.'],
  sequence: ['20', 'Je 12 Treffer: 20, 19, 18, 17, Bull.'],
  atcSingle: ['@clockRun', '1 bis 20 + Bull, Fehlwürfe zählen.'],
  atcDouble: ['D', 'D1 bis D20 + Bull.'],
  atcTriple: ['T', 'T1 bis T20 + Bull.'],
  switch: ['@swap', '1. Dart 20, Dart 2 + 3 auf 19.'],
  checkouts: ['@checkTarget', 'Zufällige Restzahl, 3 Darts.'],
  doubles: ['@dblRing', 'Doppel-Reihen, jeden Treffer zählen.'],
  l121: ['121', '9 Darts pro Zahl – wie hoch kommst du?'],
  drill: ['@wrench', 'Deine Schwächen gezielt üben.'],
  survival: ['@pulse', 'Endlos mit Leben – Rekord jagen.'],
  hilo: ['@updown', '2–8 Spieler: höher oder tiefer – sonst raus.'],
  l170: ['170', 'Von 170 abwärts – 9 Darts pro Zahl.'],
  scoring: ['Ø', 'Aufnahmen auf T20/T19 – Average zählt.'],
  d27: ['27', 'Bob’s 27: D1–D20, Treffer bringen, Nullen kosten.'],
  setup: ['@stepDown', 'Rest stellen, kein Bogey, dann checken.'],
  leave: ['@bulb', 'Spielwissen: Stellen, Bogeys, Finish-Darts.'],
  cricket: ['@cricket', 'Standard, Cut-Throat, Tactics, Random, MPR – solo oder vs. Computer.'],
  pressure: ['@pressure', 'Simulierte Matchsituationen aus deinen Schwächen.'],
  catch40: ['C40', 'Finishes 61–100, je 6 Darts – Punkte sammeln.'],
  hundred: ['100', '100 Darts auf ein Ziel – Dart für Dart.'],
  lucky: ['@clover', '3 Ziele pro Aufnahme – sinnvolle Muster.'],
  bullhunter: ['@bullseye', 'Nur Bull & Bullseye – Punkte oder Sudden Death.'],
  ratingtest: ['@gauge', '6 Stationen → dein Leek-Rating.'],
  atcBoard: ['@clockwise', '1 → 18 → 4 → 13 … im Uhrzeigersinn + Bull.'],
  pm41: ['41±', 'Start 41: gecheckt +10, nicht gecheckt −1.'],
  score65: ['65+', 'Jede Aufnahme 65+ – geschafft oder nicht.'],
  atcx: ['3×', 'Jedes Feld 3× treffen – Extreme: sonst zurück.'],
  t4d: ['90+', 'Ab 90: 3 Aufnahmen pro Zahl, +1 oder −1.'],
  fussball: ['@ball', 'Anstoß aufs Bull, dann Tore schießen.'],
  uebergang: ['@stepDown', '250–350: schnellstmöglich aufs Finish stellen.'],
  shanghai: ['SDT', '1, 2, 3 … – Single, Double & Triple = Sofortsieg.'],
  halveit: ['½', 'Ziel verfehlt? Punkte halbiert.'],
  jdc: ['JDC', 'Shanghai 10–15, alle Doppel, Shanghai 15–20.'],
  x01: ['501', '301/501/701 – allein oder gegen den Computer.'],
};
for (const g of GAMES) if (META[g.id]) { g.glyph = META[g.id][0]; g.tile = META[g.id][1]; }
export const GAME_IDS = GAMES.map(g => g.id);
export const gameById = id => GAMES.find(g => g.id === id);
