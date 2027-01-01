// Icons für eigene Trainingspläne (gleicher Strich-Stil wie die App-Icons)
import { ICONS } from './ui.js';

const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const PLAN_ICONS = [
  ['pl_double', 'Doppeltraining', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6.5" stroke-dasharray="3 2.2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>'],
  ['pl_score', 'Scoring', '<path d="M4 20V14M9.3 20V9M14.6 20V12M20 20V4"/><path d="M16.5 4H20v3.5"/>'],
  ['pl_mix', 'Mix-Training', '<path d="M3 7h3.5c4 0 6 10 10 10H21"/><path d="M3 17h3.5c1.6 0 2.8-1.5 3.8-3.4M13.7 10.4C14.7 8.5 15.9 7 17.5 7H21"/><path d="m18.5 4.5 2.5 2.5-2.5 2.5M18.5 14.5l2.5 2.5-2.5 2.5"/>'],
  ['pl_week', 'Wochentraining', '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M10 13h4l-2.5 5"/>'],
  ['pl_days', 'Wochentage', '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="m7 14.5 1.5 1.5 2.5-2.5M13 14.5l1.5 1.5 2.5-2.5"/>'],
  ['pl_fun', 'Spaßtraining', '<circle cx="12" cy="12" r="9"/><path d="M8 14.5c1 1.6 2.4 2.4 4 2.4s3-.8 4-2.4"/><path d="M8.5 9.5h.01M15.5 9.5h.01" stroke-width="3"/>'],
  ['pl_test', 'Testtraining', '<rect x="5" y="3.5" width="14" height="18" rx="2.5"/><path d="M9 3.5V2h6v1.5"/><path d="m8.5 12 2.2 2.2 4.8-4.8M8.5 18h7"/>'],
  ['pl_finish', 'Finishen', '<path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/><path d="M9 4v8M13 4v8" stroke-dasharray="2 2"/>'],
  ['pl_bull', 'Bull-Training', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>'],
  ['pl_fire', 'Intensiv', '<path d="M12 21c4 0 7-2.8 7-6.8 0-3.2-2-5.5-3.6-7.2-.3 2-1.3 3-2.4 3.4C13.5 7 12.5 4.5 10 3c.3 3.2-5 5.5-5 11.2C5 18.2 8 21 12 21Z"/><path d="M12 21c-1.7 0-3-1.2-3-2.9 0-1.9 1.6-2.8 2.2-4.1.9 1 3.8 2.1 3.8 4.1 0 1.7-1.3 2.9-3 2.9Z"/>'],
  ['pl_mental', 'Mental & Druck', '<path d="M9 21v-3.2c-2.7-1-4.5-3.5-4.5-6.6a7.5 7.5 0 0 1 15 0c0 1.1-.3 2-.7 2.8l1.7 2.8-2 .6V20h-3.5"/><path d="M12 7.5a3 3 0 0 1 3 3c0 1.6-1.5 2-1.5 3.5"/>'],
  ['pl_trophy', 'Turnier-Vorbereitung', '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8 21h8M9.5 17.5h5V21h-5z"/>'],
  ['pl_morning', 'Morgens', '<path d="M4 18h16M7 14.5a5 5 0 0 1 10 0"/><path d="M12 4.5V7M5.6 7.6l1.6 1.6M18.4 7.6l-1.6 1.6M2.5 14.5H4M20 14.5h1.5"/><path d="M8 21h8"/>'],
  ['pl_evening', 'Abends', '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/><path d="M16 3.5v3M14.5 5h3"/>'],
  ['pl_quick', 'Kurz & knackig', '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4M19 5.5l1.5 1.5"/>'],
  ['pl_leek', 'Lauch-Power', '<path d="M12 21c-3.5-2.5-5-6-5-10 0-3 1.5-6 5-8 3.5 2 5 5 5 8 0 4-1.5 7.5-5 10Z"/><path d="M12 21V9M12 13l-2.5-2.5M12 16.5l2.5-2.5"/>'],
];
for (const [k, , p] of PLAN_ICONS) ICONS[k] = svg(p);
export const planGlyph = p => `@${p?.icon && ICONS[p.icon] ? p.icon : 'list'}`;
