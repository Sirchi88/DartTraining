// Bewertung von Resten („Stellen“): Wie gut ist der Übergang in den Finish-Bereich?
import { BOGEYS, checkoutPath } from './checkouts.js';
import { minDarts } from './learn/finishmath.js';

// Lieblings-Doppel: lassen sich oft halbieren (40 → 20 → 10 …)
export const TOP_DOUBLES = new Set([40, 32, 36, 24, 16, 20, 8]);

export function leaveRating(rest) {
  if (rest === 0) return { key: 'check', tier: 5, label: 'Gecheckt', path: '' };
  if (rest < 0 || rest === 1) return { key: 'bust', tier: 0, label: 'Überworfen', path: '' };
  if (rest > 170) return { key: 'high', tier: 1, label: 'Noch zu hoch', path: '' };
  if (BOGEYS.has(rest) || minDarts(rest) === Infinity) return { key: 'bogey', tier: 1, label: 'Bogey – nicht checkbar', path: '' };
  const m = minDarts(rest);
  const path = checkoutPath(rest);
  if (m === 1) return { key: 'top', tier: 4, label: TOP_DOUBLES.has(rest) ? 'Top-Doppel' : rest === 50 ? 'Bullseye-Finish' : 'Ein-Dart-Finish', path };
  if (m === 2) return { key: 'good', tier: 3, label: 'Zwei-Dart-Finish', path };
  return { key: 'ok', tier: 2, label: 'Drei-Dart-Finish', path };
}

// Feinere Punktzahl für Vergleiche (Quiz): Lieblingsdoppel > andere gerade Doppel > …
export function leaveValue(rest) {
  const r = leaveRating(rest);
  let v = r.tier * 10;
  if (r.key === 'top') v += TOP_DOUBLES.has(rest) ? 4 : rest === 50 ? 0 : 2;
  if (r.key === 'good' && rest <= 100) v += 1;
  return v;
}

export const LEAVE_COLORS = { check: 'good', top: 'good', good: 'good', ok: 'mixed', high: 'bad', bogey: 'bad', bust: 'bad' };

// In 3 Darts nicht erreichbare Summen
const IMPOSSIBLE = new Set([163, 166, 169, 172, 173, 175, 176, 178, 179]);
export const possibleVisit = n => n >= 0 && n <= 180 && !IMPOSSIBLE.has(n);
