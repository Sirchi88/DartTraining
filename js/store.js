// Lokale Datenhaltung (localStorage). Keine Cloud, kein Login.
import { normalizeSettings } from './settings.js';
import { profiles } from './profile.js';

const KEY = `leek-darttraining-v1${profiles.suffix}`;
// Weitere Protokolle (einfach erweiterbar)
const LOGS = ['checkoutRuns', 'atcRuns', 'l121Runs', 'doublesRuns', 'drillRuns', 'survivalRuns', 'versusMatches', 'hiloGames', 'learnRuns', 'x01Runs', 'l170Runs', 'seqRuns', 'scoringRuns', 'd27Runs', 'setupRuns', 'leaveRuns', 'cricketRuns', 'pressureRuns', 'catch40Runs', 'hundredRuns', 'luckyRuns', 'bullRuns', 'ratingRuns', 'academy', 'pm41Runs', 'score65Runs', 't4dRuns', 'atcxRuns', 'fbRuns', 'uebergangRuns', 'uebergangWays', 'shanghaiRuns', 'halveRuns', 'jdcRuns'];

function load() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { raw = {}; }
  const d = { settings: raw.settings || null, sessions: Array.isArray(raw.sessions) ? raw.sessions : [], fieldStats: raw.fieldStats || {}, badges: raw.badges || {}, scoreFreq: raw.scoreFreq || {}, quiz: raw.quiz || null, learnDuels: raw.learnDuels || {} };
  for (const k of LOGS) d[k] = Array.isArray(raw[k]) ? raw[k] : [];
  return d;
}

let data = load();
let gameIds = [];

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('Speichern fehlgeschlagen', e); }
}

export const store = {
  init(ids) {
    gameIds = ids;
    data.settings = normalizeSettings(data.settings, gameIds);
    persist();
  },
  get settings() { return data.settings; },
  saveSettings(next) {
    data.settings = normalizeSettings(next, gameIds);
    persist();
    return data.settings;
  },
  get sessions() { return data.sessions; },
  get checkoutRuns() { return data.checkoutRuns; },
  get fieldStats() { return data.fieldStats; },
  get badges() { return data.badges; },
  unlockBadge(id) { if (data.badges[id]) return false; data.badges[id] = Date.now(); persist(); return true; },
  list(kind) { return data[kind] || []; },
  // Quiz: eigener Fragenpool (null = Standard aus data/quiz.json)
  get quiz() { return data.quiz; },
  saveQuiz(q) { data.quiz = q; persist(); },
  // Versus „Darts lernen“: Duelle nach Seed
  get learnDuels() { return data.learnDuels; },
  saveDuel(key, patch) { data.learnDuels[key] = { ...(data.learnDuels[key] || {}), ...patch }; persist(); return data.learnDuels[key]; },
  // Häufigste Aufnahmen pro Spieler (für 501-Schnelltasten)
  bumpScore(name, v) {
    const m = data.scoreFreq[name] || (data.scoreFreq[name] = {});
    m[v] = (m[v] || 0) + 1; persist();
  },
  topScores(name, n = 6, fallback = [26, 41, 45, 60, 81, 100]) {
    const m = data.scoreFreq[name] || {};
    const top = Object.entries(m).sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(([v]) => Number(v)).filter(v => v > 0).slice(0, n);
    for (const f of fallback) { if (top.length >= n) break; if (!top.includes(f)) top.push(f); }
    return top.slice(0, n).sort((a, b) => a - b);
  },
  log(kind, entry) {
    (data[kind] ||= []).push(entry);
    persist();
  },
  // Trefferstatistik pro Feld/Ziel (für „Dran bleiben Junge“)
  addFieldStat(key, attempts, hits) {
    const x = data.fieldStats[key] || (data.fieldStats[key] = [0, 0]);
    x[0] += attempts; x[1] += hits;
    persist();
  },
  upsertSession(session) {
    const i = data.sessions.findIndex(s => s.id === session.id);
    const copy = JSON.parse(JSON.stringify(session));
    if (i >= 0) data.sessions[i] = copy; else data.sessions.push(copy);
    persist();
  },
  addCheckoutRun(run) { this.log('checkoutRuns', run); },
  resetStats() {
    data.sessions = [];
    data.fieldStats = {};
    data.badges = {};
    data.learnDuels = {};
    for (const k of LOGS) data[k] = [];
    persist();
  },
  exportAll() {
    return { app: 'Darttraining mit The Leek', exportedAt: new Date().toISOString(), ...data };
  },
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Spielstand-Archiv: pro Modus genau EIN gespeichertes Spiel (Slot = Spiel-ID bzw. „versus“)
const RESUME_KEY = `leek-darttraining-resume${profiles.suffix}`;
const slotOf = o => (o?.type === 'versus' ? 'versus' : o?.gameId);
function readSlots() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(RESUME_KEY) || 'null'); } catch { raw = null; }
  if (!raw) return {};
  if (raw.v === 2 && raw.slots) return raw.slots;
  return slotOf(raw) ? { [slotOf(raw)]: raw } : {}; // altes Format: ein einzelnes Spiel
}
const writeSlots = slots => { try { localStorage.setItem(RESUME_KEY, JSON.stringify({ v: 2, slots })); } catch { /* voll */ } };
export const resume = {
  save(obj) { const slots = readSlots(); const k = slotOf(obj); if (!k) return; slots[k] = { ...obj, savedAt: Date.now() }; writeSlots(slots); },
  get(slot) { const slots = readSlots(); return slot ? slots[slot] || null : null; },
  all() { return Object.values(readSlots()).sort((a, b) => b.savedAt - a.savedAt); },
  clear(slot) { const slots = readSlots(); if (!slot) return; delete slots[slot]; writeSlots(slots); },
};
