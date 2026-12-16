// Kurze Einstiegs-Animation pro Spiel (nur Einzeltraining): minimalistisch, gleicher Stil, ein Augenzwinkern.
import { h, glyphNode } from './ui.js';

const BOARD = '<circle cx="60" cy="60" r="44" class="gi-ring"/><circle cx="60" cy="60" r="28" class="gi-ring"/><circle cx="60" cy="60" r="11" class="gi-ring"/><circle cx="60" cy="60" r="4" class="gi-bull"/>';
const DART = '<g class="gi-dart"><path d="M0 0 L-26 -26" /><path d="M-26 -26 l-8 -2 m8 2 l-2 -8" /></g>';
const svg = (inner, cls = '') => `<svg viewBox="0 0 120 120" class="gi-svg ${cls}" aria-hidden="true">${inner}</svg>`;

// Szenen: SVG-Markup; Animation steckt im CSS (Klassen)
const SCENES = {
  // Fadenkreuz jagt das Bull und rastet ein
  bullhunter: () => svg(`${BOARD}<g class="gi-cross"><circle cx="60" cy="60" r="16"/><path d="M60 36v14M60 70v14M36 60h14M70 60h14"/></g>`, 'hunt'),
  // Lasso wirbelt und fängt die 40
  catch40: () => svg(`<text x="60" y="78" class="gi-num">40</text><ellipse cx="60" cy="64" rx="34" ry="14" class="gi-lasso"/><path d="M26 64 C 14 90, 20 108, 6 118" class="gi-rope"/>`, 'lasso'),
  // Uhrzeiger rennt einmal rum
  atcSingle: () => svg(`<circle cx="60" cy="60" r="44" class="gi-ring"/><g class="gi-hand"><path d="M60 60 V22"/></g><circle cx="60" cy="60" r="4" class="gi-bull"/>`, 'clock'),
  // Tacho schlägt in den roten Bereich aus
  pressure: () => svg(`<path d="M16 84 A 46 46 0 0 1 104 84" class="gi-ring"/><path d="M86 40 A 46 46 0 0 1 104 84" class="gi-red"/><g class="gi-needle"><path d="M60 84 L60 44"/></g><circle cx="60" cy="84" r="5" class="gi-bull"/>`, 'gauge'),
  ratingtest: () => SCENES.pressure(),
  // Kleeblatt dreht sich, drei Darts fallen
  lucky: () => svg(`${BOARD}<g class="gi-darts3"><g transform="translate(40 44)">${DART}</g><g transform="translate(78 50)">${DART}</g><g transform="translate(58 80)">${DART}</g></g>`, 'three'),
  // Cricket: Strich, Kreuz, Kreis
  cricket: () => svg(`<path d="M34 40 L50 80" class="gi-mark m1"/><path d="M58 40 L74 80 M74 40 L58 80" class="gi-mark m2"/><circle cx="96" cy="60" r="14" class="gi-mark m3"/><path d="M86 50 L106 70 M106 50 L86 70" class="gi-mark m3"/>`, 'marks'),
};
// Zähler-Szenen: Zahl läuft hoch/runter
const COUNT = { hundred: [0, 100], scoring: [0, 180], x01: [501, 0], l121: [121, 125], l170: [170, 166], d27: [27, 27], sequence: [20, 17] };

export function gameIntro(game) {
  return new Promise(resolve => {
    const scene = SCENES[game.id];
    const cnt = COUNT[game.id];
    let art;
    if (scene) art = h('div', { class: 'gi-art', html: scene() });
    else if (cnt) {
      const b = h('b', { class: 'gi-count' }, String(cnt[0]));
      art = h('div', { class: 'gi-art' }, b);
      const t0 = performance.now(), dur = 900;
      const tick = now => { const p = Math.min(1, (now - t0) / dur); const e = 1 - (1 - p) ** 3; b.textContent = String(Math.round(cnt[0] + (cnt[1] - cnt[0]) * e)); if (p < 1 && b.isConnected) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    } else art = h('div', { class: 'gi-art' }, h('div', { class: 'gi-default', html: svg(`${BOARD}<g transform="translate(60 60)">${DART}</g>`, 'throw') }), glyphNode(game.glyph, 'gi-glyph'));
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.remove(); resolve(); }, 260); };
    const el = h('div', { class: 'game-intro', onClick: close, 'aria-hidden': 'true' }, art, h('div', { class: 'gi-name' }, game.name));
    document.body.append(el);
    setTimeout(close, 1500);
  });
}
