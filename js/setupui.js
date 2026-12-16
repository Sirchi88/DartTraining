// Einheitliche, einladende Setup-Screens: Kopf mit Icon + Kurz-Erklärung, Options-Kacheln mit Erklärung
import { h, glyphNode } from './ui.js';
import { showInfo } from './info.js';

// Große Auswahl-Kacheln: opts = [[value, label, desc, art?]]
export function optionCards(opts, value, onChange, { cols = 0 } = {}) {
  const wrap = h('div', { class: 'ocards', style: cols ? { '--cols': cols } : null });
  const paint = () => wrap.replaceChildren(...opts.map(([v, label, desc, art]) => h('button', {
    class: `ocard${String(v) === String(value) ? ' on' : ''}`, 'aria-pressed': String(String(v) === String(value)),
    onClick: () => { value = v; paint(); onChange(v); },
  }, h('span', { class: 'oc-top' }, art ? h('span', { class: 'oc-art' }, art) : null, h('b', {}, label), h('span', { class: 'oc-dot' })), desc ? h('small', {}, desc) : null)));
  paint();
  return wrap;
}

// Setup-Kopf: wird automatisch über jede .setup-card gesetzt (alle Spiele gleich)
export function setupHead(game) {
  const lines = (game.info?.lines || [game.short || '']).slice(0, 2);
  return h('div', { class: 'su-head' },
    glyphNode(game.glyph || '@dart', `su-ic${String(game.glyph || '').startsWith('@') ? ' ic' : String(game.glyph || '').length > 2 ? ' mid' : ''}`),
    h('div', { class: 'su-txt' },
      h('b', {}, game.name),
      h('span', {}, lines[0] || ''),
      h('button', { class: 'su-more', onClick: () => showInfo(game) }, 'So geht’s – mit Animation')));
}
export function enhanceSetups(root, game) {
  const apply = () => {
    root.querySelectorAll('.setup-card').forEach(card => {
      const stage = card.closest('.stage') || card.parentElement;
      if (!stage || stage.querySelector(':scope > .su-head')) return;
      stage.classList.add('su-stage');
      stage.prepend(setupHead(game));
    });
  };
  apply();
  const mo = new MutationObserver(apply);
  mo.observe(root, { childList: true, subtree: true });
  return () => mo.disconnect();
}
