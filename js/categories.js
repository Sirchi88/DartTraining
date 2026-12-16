// Spiel-Kategorien: Namen und Zuordnung sind im Admin-Bereich einstellbar.
import { h } from './ui.js';

export const DEFAULT_CATS = [
  { id: 'warm', name: 'Warm-up' },
  { id: 'praez', name: 'Präzision' },
  { id: 'finish', name: 'Finish' },
  { id: 'fun', name: 'Challenge & Mehrspieler' },
];
export const DEFAULT_GAME_CATS = {
  warmup: 'warm', switch: 'warm', sequence: 'warm',
  atcSingle: 'praez', atcDouble: 'praez', atcTriple: 'praez', doubles: 'praez',
  checkouts: 'finish', l121: 'finish', drill: 'finish',
  survival: 'fun', hilo: 'fun', l170: 'finish', x01: 'fun',
  scoring: 'praez', d27: 'finish', setup: 'finish', leave: 'finish',
  cricket: 'fun', pressure: 'finish', catch40: 'finish', hundred: 'praez', lucky: 'praez', bullhunter: 'praez', ratingtest: 'fun',
};

// Gruppiertes Kachel-Raster: items = [{ id, cat?, ... }], tile(item) → Element
export function groupedGrid(items, tile, cats, catOf) {
  const wrap = h('div', { class: 'cat-groups' });
  const used = new Set();
  for (const c of sortCats(cats)) {
    const list = items.filter(it => catOf(it) === c.id);
    if (!list.length) continue;
    list.forEach(it => used.add(it.id));
    wrap.append(h('div', { class: 'cat-head' }, c.name), h('div', { class: 'tile-grid' }, list.map(tile)));
  }
  const rest = items.filter(it => !used.has(it.id));
  if (rest.length) wrap.append(h('div', { class: 'cat-head' }, 'Weitere'), h('div', { class: 'tile-grid' }, rest.map(tile)));
  return wrap;
}

export const sortCats = cats => [...cats].sort((a, b) => a.name.localeCompare(b.name, 'de'));
export const gameCatOf = settings => g => settings.gameCats?.[g.id] ?? DEFAULT_GAME_CATS[g.id] ?? settings.categories?.[0]?.id;
export const summaryOf = g => (g.info?.lines?.slice(0, 2).join(' ') || g.short || g.tile || '');
