// x01-Caller (nur Englisch): Gerätestimme (Speech Synthesis) oder selbst eingesprochene Bausteine.
import { store } from './store.js';

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function englishNumber(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  const rest = n % 100;
  return `one hundred${rest ? ` and ${englishNumber(rest)}` : ''}`;
}

// Bausteine zum Einsprechen
export const CLIP_LIST = [
  ...Array.from({ length: 19 }, (_, i) => [`n${i + 1}`, ONES[i + 1]]),
  ...[20, 30, 40, 50, 60, 70, 80, 90].map(t => [`n${t}`, TENS[t / 10]]),
  ['h100', 'one hundred'], ['and', 'and'], ['n180', 'one hundred and eighty!'], ['noscore', 'no score'],
  ['gameon', 'game on'], ['gameshot', 'game shot'], ['match', 'game shot, and the match'], ['bust', 'bust'],
];
const clipsFor = n => {
  if (n === 180) return ['n180'];
  if (n === 0) return ['noscore'];
  const out = [];
  let r = n;
  if (r >= 100) { out.push('h100'); r -= 100; if (r) out.push('and'); }
  if (r >= 20) { out.push(`n${Math.floor(r / 10) * 10}`); r %= 10; }
  if (r) out.push(`n${r}`);
  return out;
};

// ---------- IndexedDB für eigene Aufnahmen ----------
let dbP = null;
const db = () => (dbP ||= new Promise((res, rej) => {
  const r = indexedDB.open('leek-caller', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('clips');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('clips', mode); const q = fn(t.objectStore('clips')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };
export const clipStore = {
  put: (k, blob) => tx('readwrite', s => s.put(blob, k)),
  del: k => tx('readwrite', s => s.delete(k)),
  get: k => tx('readonly', s => s.get(k)),
  keys: () => tx('readonly', s => s.getAllKeys()),
};
const cache = new Map();
async function clipUrl(k) {
  if (cache.has(k)) return cache.get(k);
  const b = await clipStore.get(k).catch(() => null);
  const u = b ? URL.createObjectURL(b) : null;
  cache.set(k, u);
  return u;
}
export const forgetClip = k => { const u = cache.get(k); if (u) URL.revokeObjectURL(u); cache.delete(k); };

function playUrls(urls) {
  return urls.reduce((p, u) => p.then(() => new Promise(res => {
    const a = new Audio(u); a.onended = res; a.onerror = res; a.play().catch(res);
  })), Promise.resolve());
}

// ---------- Stimme ----------
export const englishVoices = () => (window.speechSynthesis?.getVoices() || []).filter(v => /^en(-|_|$)/i.test(v.lang));
function speakSynth(text) {
  const ss = window.speechSynthesis;
  if (!ss) return;
  try { ss.cancel(); ss.resume(); } catch { /* egal */ }
  const u = new SpeechSynthesisUtterance(text);
  const pref = store.settings.callerVoice;
  const voices = englishVoices();
  u.voice = voices.find(v => v.voiceURI === pref) || voices.find(v => /en-GB/i.test(v.lang)) || voices[0] || null;
  u.lang = u.voice?.lang || 'en-GB';
  u.rate = 0.95; u.pitch = 0.9;
  ss.speak(u);
}
window.speechSynthesis?.getVoices();
// iOS/Safari: Sprachausgabe erst nach einer Berührung „freischalten“ – sonst bleibt sie im Spiel stumm
let unlocked = false;
const unlock = () => {
  if (unlocked || !window.speechSynthesis) return;
  unlocked = true;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch { /* egal */ }
};
['pointerdown', 'keydown', 'touchend'].forEach(ev => document.addEventListener(ev, unlock, { once: true, capture: true }));

// Leek-Stimme: fertige Ansagen (voice/leek/*.mp3), ein Audio-Element für iOS
const leekAudio = typeof Audio !== 'undefined' ? new Audio() : null;
let leekUnlocked = false;
const leekUnlock = () => {
  if (leekUnlocked || !leekAudio) return;
  leekUnlocked = true;
  leekAudio.src = 'voice/leek/n0.mp3'; leekAudio.muted = true;
  leekAudio.play().then(() => { leekAudio.pause(); leekAudio.muted = false; }).catch(() => { leekAudio.muted = false; });
};
['pointerdown', 'keydown', 'touchend'].forEach(ev => document.addEventListener(ev, leekUnlock, { once: true, capture: true }));
function playLeek(key) {
  if (!leekAudio) return;
  leekAudio.pause(); leekAudio.muted = false;
  leekAudio.src = `voice/leek/${key}.mp3`;
  leekAudio.play().catch(() => {});
}

async function say(text, keys, leekKey = null) {
  const mode = store.settings.caller;
  if (mode === 'off') return;
  if (mode === 'leek' && leekKey) return playLeek(leekKey);
  // Eigene Stimme: nur ansagen, was eingesprochen wurde – fehlt ein Baustein, bleibt es still
  if (mode === 'own') {
    if (!keys) return;
    const urls = await Promise.all(keys.map(clipUrl));
    if (urls.every(Boolean)) return playUrls(urls);
    return;
  }
  speakSynth(text);
}

export const caller = {
  score: v => say(v === 180 ? 'One hundred and eighty!' : v === 0 ? 'No score' : englishNumber(v), clipsFor(v), v >= 0 && v <= 180 ? `n${v}` : null),
  bust: () => say('Bust', ['bust'], 'bust'),
  gameOn: () => say('Game on!', ['gameon'], 'gameon'),
  gameShot: (match = false) => say(match ? 'Game shot, and the match!' : 'Game shot!', [match ? 'match' : 'gameshot'], match ? 'match' : 'gameshot'),
  test: async () => {
    if (store.settings.caller === 'leek') return playLeek('n180');
    if (store.settings.caller === 'own') { const u = await clipUrl('n180'); if (u) return playUrls([u]); }
    speakSynth('One hundred and eighty!');
  },
  stop: () => { window.speechSynthesis?.cancel(); leekAudio?.pause(); },
};
