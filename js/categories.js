// Spiel-Kategorien: Namen und Zuordnung sind im Admin-Bereich einstellbar.
import { h, glyphNode, ICONS, onLongPress } from './ui.js';

export const DEFAULT_CATS = [
  { id: 'warm', name: 'Warm-up' },
  { id: 'score', name: 'Scoring & Triple' },
  { id: 'dbl', name: 'Doppel & Bull' },
  { id: 'finish', name: 'Checkout' },
  { id: 'match', name: 'Match & Druck' },
];
export const DEFAULT_GAME_CATS = {
  warmup: 'warm', atcSingle: 'warm', sequence: 'warm', atcBoard: 'warm', pm41: 'finish', atcx: 'warm', score65: 'score', t4d: 'finish', fussball: 'dbl', uebergang: 'finish', shanghai: 'score', halveit: 'score', jdc: 'dbl',
  scoring: 'score', hundred: 'score', switch: 'score', atcTriple: 'score', lucky: 'score',
  d27: 'dbl', doubles: 'dbl', atcDouble: 'dbl', bullhunter: 'dbl',
  checkouts: 'finish', catch40: 'finish', l121: 'finish', l170: 'finish', setup: 'finish', drill: 'finish', leave: 'finish',
  pressure: 'match', x01: 'match', cricket: 'match', survival: 'match', hilo: 'match', ratingtest: 'match',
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

// Reihenfolge wie angelegt (Standard: vom Einspielen bis zum Match)
export const sortCats = cats => [...cats];
export const gameCatOf = settings => g => settings.gameCats?.[g.id] ?? DEFAULT_GAME_CATS[g.id] ?? settings.categories?.[0]?.id;
export const summaryOf = g => (g.info?.lines?.slice(0, 2).join(' ') || g.short || g.tile || '');

// Einheitliche Spieleliste (Einzeltraining, Plan-Auswahl, Wochenplan, Versus)
// items: [{ id, glyph, name, tile|desc }] · mark(item) → null (nicht wählbar) | false (abgewählt) | true/String (ausgewählt, ggf. Nummer)
// Lange drücken → onInfo(item)
export function gameList({ items, cats, catOf, onPick, mark = null, onInfo = null, filter = 'all' }) {
  const wrap = h('div', { class: 'sg-list' });
  const groups = [...sortCats(cats), { id: '__rest', name: 'Weitere' }];
  const known = new Set(cats.map(c => c.id));
  for (const c of groups) {
    if (filter !== 'all' && c.id !== filter) continue;
    const list = items.filter(it => (c.id === '__rest' ? !known.has(catOf(it)) : catOf(it) === c.id));
    if (!list.length) continue;
    wrap.append(h('div', { class: 'sg-group' },
      h('div', { class: 'sg-head' }, c.name, h('span', {}, list.length)),
      h('div', { class: 'bt-grid' }, list.map(it => bigTile({ glyph: it.glyph, title: it.name, desc: it.tile || it.desc || it.short || '', badge: it.saved ? 'Spielstand' : null,
        mark: mark ? mark(it) : null, onClick: () => onPick(it), onInfo: onInfo ? () => onInfo(it) : null })))));
  }
  return wrap;
}
// Große Kachel (2 nebeneinander): Name groß, Spiel-Logo transparent dahinter
export function bigTile({ glyph, title, desc = '', badge = null, mark = null, onClick, onInfo = null, cls = '' }) {
  const g = String(glyph ?? '');
  const sel = mark != null && mark !== false;
  const el = h('button', { class: `bt${mark != null ? ' pickable' : ''}${sel ? ' on' : ''} ${cls}`, onClick, 'aria-pressed': mark != null ? String(sel) : null },
    glyphNode(g, `bt-wm${g.startsWith('@') ? ' ic' : g.length > 2 ? ' long' : ''}`),
    badge ? h('em', { class: 'bt-badge' }, badge) : null,
    h('b', { class: 'bt-name' }, title),
    desc ? h('small', { class: 'bt-desc' }, desc) : null,
    mark != null ? h('span', { class: 'bt-check' }, sel ? (typeof mark === 'string' ? h('b', {}, mark) : h('span', { html: ICONS.check })) : null) : null);
  if (onInfo) onLongPress(el, () => { lpLearned(true); onInfo(); });
  return el;
}
// Hinweis „lange drücken = Erklärung“: nur bis man es einmal benutzt hat (höchstens 10× gezeigt)
const LP_KEY = 'leek-lp-hint';
export function lpLearned(set = false) {
  try {
    if (set) localStorage.setItem(LP_KEY, 'done');
    return localStorage.getItem(LP_KEY) === 'done';
  } catch { return true; }
}
export function lpHint() {
  try {
    if (lpLearned()) return null;
    const n = Number(localStorage.getItem(`${LP_KEY}-n`) || 0) + 1;
    localStorage.setItem(`${LP_KEY}-n`, String(n));
    if (n > 10) { lpLearned(true); return null; }
  } catch { return null; }
  const el = h('div', { class: 'lp-hint' },
    h('span', { class: 'lp-finger', 'aria-hidden': 'true' }, h('i')),
    h('span', {}, h('b', {}, 'Tipp: '), 'Kachel ', h('b', {}, 'lange drücken'), ' – dann siehst du, wie das Spiel geht.'),
    h('button', { class: 'lp-x', 'aria-label': 'Hinweis ausblenden', html: ICONS.close, onClick: () => { lpLearned(true); el.remove(); } }));
  return el;
}
export function gameRow(it, { onPick, mark = null, onInfo = null }) {
  const m = mark ? mark(it) : null;
  const g = String(it.glyph ?? '');
  const sel = m != null && m !== false;
  const row = h('button', { class: `sg-row${m != null ? ' pickable' : ''}${sel ? ' on' : ''}`, onClick: () => onPick(it), 'aria-pressed': m != null ? String(sel) : null },
    glyphNode(g, `sg-ic${g.startsWith('@') ? ' ic' : g.length > 2 ? ' mid' : ''}`),
    h('span', { class: 'sg-txt' }, h('b', {}, it.name, it.saved ? h('em', { class: 'sg-saved' }, 'Spielstand') : null), h('small', {}, it.tile || it.desc || it.short || '')),
    m != null
      ? h('span', { class: 'sg-check' }, sel ? (typeof m === 'string' ? h('b', {}, m) : h('span', { html: ICONS.check })) : null)
      : h('span', { class: 'sg-chev', html: ICONS.back }));
  if (onInfo) onLongPress(row, () => onInfo(it));
  return row;
}
// Kategorie-Chips über der Liste
export function catChips(cats, value, onChange) {
  return h('div', { class: 'sg-chips' },
    [{ id: 'all', name: 'Alle' }, ...cats].map(c => h('button', { class: `chip-btn${value === c.id ? ' on' : ''}`, onClick: () => onChange(c.id) }, c.name)));
}

// Favoriten-Leiste oben: eigene Lieblingsspiele, „+“ öffnet die Auswahl
export function favBar({ favs, items, cats, catOf, onPick, onChange, label = 'Favoriten' }) {
  const byId = id => items.find(it => it.id === id);
  const list = favs.map(byId).filter(Boolean);
  const edit = () => {
    const sel = new Set(favs);
    const root = document.getElementById('modal-root');
    const box = h('div', {});
    const paint = () => box.replaceChildren(gameList({ items, cats, catOf, mark: it => sel.has(it.id), onPick: it => { sel.has(it.id) ? sel.delete(it.id) : sel.add(it.id); paint(); } }));
    const done = () => { back.remove(); onChange(items.map(it => it.id).filter(id => sel.has(id)).sort((a, b) => (favs.indexOf(a) + 1 || 999) - (favs.indexOf(b) + 1 || 999))); };
    const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) done(); } },
      h('div', { class: 'modal fav-modal', role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'xs-top' }, h('h3', {}, 'Favoriten wählen'), h('button', { class: 'btn primary small', 'data-key': 'Enter Escape', onClick: done }, 'Fertig')),
        h('p', { class: 'muted small-text' }, 'Antippen zum Hinzufügen oder Entfernen.'), box));
    paint();
    root.append(back);
  };
  return h('div', { class: 'fav-wrap' },
    h('div', { class: 'label' }, label),
    h('div', { class: 'fav-row' },
      list.map(it => h('button', { class: 'fav-chip', onClick: () => onPick(it) }, glyphNode(it.glyph, `fav-ic${String(it.glyph).startsWith('@') ? ' ic' : String(it.glyph).length > 2 ? ' mid' : ''}`), h('span', {}, it.name))),
      h('button', { class: 'fav-chip add', onClick: edit, 'aria-label': 'Favoriten bearbeiten' }, h('span', { class: 'fav-ic plus', html: ICONS.plus }), h('span', {}, list.length ? 'Bearbeiten' : 'Favorit hinzufügen'))));
}
