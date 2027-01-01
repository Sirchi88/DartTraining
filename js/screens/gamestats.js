// Stats › Spiele: für jedes Spiel alle Runden – egal ob aus Trainingsplan, Einzeltraining oder Zusatzrunde.
import { h, fmtDate, fmtDuration, glyphNode } from '../ui.js';
import { store } from '../store.js';
import { GAMES, gameById } from '../games/registry.js';
import { lineChart } from '../chart.js';

const shortDate = ts => new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
const dec1 = v => String(Math.round(v * 10) / 10).replace('.', ',');

// Hauptkennzahl je Spiel: [Feld, Bezeichnung, Einheit, kleiner = besser, yMax]
const ATC = ['misses', 'Fehlwürfe', '', true];
export const METRIC = {
  sequence: ['quote', 'Trefferquote', '%', false, 100],
  atcSingle: ATC, atcDouble: ATC, atcTriple: ATC, atcBoard: ATC,
  checkouts: ['quote', 'Checkout-Quote', '%', false, 100],
  doubles: ['quote', 'Doppelquote', '%', false, 100],
  l121: ['highest', 'Höchste Zahl', ''], l170: ['highest', 'Weiteste Zahl', ''],
  drill: ['quote', 'Quote', '%', false, 100],
  survival: ['highestRound', 'Runde', ''],
  hilo: ['rounds', 'Runden', ''],
  x01: ['avg', 'Average', ''],
  scoring: ['avg', 'Ø 3 Darts', ''],
  d27: ['score', 'Punkte', ''],
  setup: ['goodPct', 'Gute Reste', '%', false, 100],
  leave: ['quote', 'Richtig', '%', false, 100],
  cricket: ['mpr', 'MPR', ''],
  pressure: ['quote', 'Clutch-Quote', '%', false, 100],
  catch40: ['points', 'Punkte', ''],
  hundred: ['quote', 'Trefferquote', '%', false, 100],
  lucky: ['score', 'Punkte', ''],
  bullhunter: ['quote', 'Bull-Quote', '%', false, 100],
  ratingtest: ['rating', 'Rating', ''],
  pm41: ['quote', 'Check-Quote', '%', false, 100],
  score65: ['quote', 'Quote 65+', '%', false, 100],
  atcx: ['darts', 'Darts', '', true],
  t4d: ['best', 'Erreicht', ''],
  fussball: ['visits', 'Aufnahmen', '', true],
  uebergang: ['avg', 'Ø Aufnahmen', '', true],
  shanghai: ['total', 'Punkte', ''],
  halveit: ['total', 'Punkte', ''],
  jdc: ['total', 'Punkte', ''],
};

// Alle gespielten Runden eines Spiels aus den gespeicherten Sessions
function playsOf(id) {
  const out = [];
  for (const s of store.sessions) for (const r of s.results || []) {
    if (r.gameId !== id) continue;
    out.push({ ...r, at: r.at || s.start, src: s.week ? `Woche · ${s.name || ''}` : s.mode === 'single' ? 'Einzeltraining' : s.mode === 'leek' ? (s.name || 'TheLeek-Programm') : s.mode === 'custom' ? (s.name || 'Eigener Plan') : 'Training' });
  }
  return out.sort((a, b) => a.at - b.at);
}

let picked = null;
try { picked = localStorage.getItem('leek-stats-game'); } catch { /* egal */ }

export function gamesTab(extras = {}) {
  const counts = Object.fromEntries(GAMES.map(g => [g.id, playsOf(g.id).length]));
  if (!picked || !gameById(picked)) picked = [...GAMES].sort((a, b) => counts[b.id] - counts[a.id])[0]?.id;
  const detail = h('div', { class: 'gs-detail' });
  const chips = h('div', { class: 'gs-chips', role: 'listbox', 'aria-label': 'Spiel wählen' });
  const paintChips = () => chips.replaceChildren(...GAMES.map(g => h('button', {
    class: `gs-chip${g.id === picked ? ' on' : ''}${counts[g.id] ? '' : ' none'}`, role: 'option', 'aria-selected': String(g.id === picked),
    onClick: () => { picked = g.id; try { localStorage.setItem('leek-stats-game', g.id); } catch { /* egal */ } paintChips(); paint(); },
  }, glyphNode(g.glyph, 'gs-g'), h('span', { class: 'gs-n' }, g.name), counts[g.id] ? h('small', {}, counts[g.id]) : null)));
  const paint = () => {
    detail.replaceChildren(...gameDetail(picked, extras[picked] || []));
    requestAnimationFrame(() => { const c = chips.querySelector('.on'); if (c) chips.scrollTo({ left: c.offsetLeft - (chips.clientWidth - c.offsetWidth) / 2, behavior: 'smooth' }); });
  };
  paintChips(); paint();
  return [h('div', { class: 'gs-pick' }, chips), detail];
}

function gameDetail(id, extra) {
  const g = gameById(id);
  const plays = playsOf(id);
  const s = store.settings;
  const head = h('div', { class: 'card gs-head' },
    h('div', { class: 'gs-title' }, glyphNode(g.glyph, 'gs-hg'), h('div', {}, h('h3', {}, g.name), h('p', { class: 'muted small-text' }, g.short || ''))));
  if (!plays.length) {
    head.append(h('p', { class: 'empty' }, 'Noch nicht gespielt – sobald du eine Runde spielst (Trainingsplan oder Einzeltraining), erscheint sie hier.'));
    return [head, ...extra];
  }
  const totalMs = plays.reduce((a, r) => a + (r.durationMs || 0), 0);
  const m = METRIC[id];
  let vals = [];
  if (m) {
    vals = plays.map(r => ({ r, y: Number(r.data?.[m[0]]) })).filter(p => Number.isFinite(p.y));
    if (id === 'doubles' && !vals.length) vals = plays.map(r => ({ r, y: Number(r.data?.perMin) })).filter(p => Number.isFinite(p.y));
  }
  const best = vals.length ? (m[3] ? Math.min(...vals.map(v => v.y)) : Math.max(...vals.map(v => v.y))) : null;
  const last10 = vals.slice(-10);
  const avg10 = last10.length ? last10.reduce((a, v) => a + v.y, 0) / last10.length : null;
  const fromPlan = plays.filter(p => p.src !== 'Einzeltraining').length;
  head.append(h('div', { class: 'stat-grid gs-kpis' },
    h('div', { class: 'sg' }, h('b', {}, plays.length), h('span', {}, 'Runden')),
    h('div', { class: 'sg' }, h('b', {}, totalMs >= 3600000 ? `${Math.floor(totalMs / 3600000)} h ${Math.round(totalMs % 3600000 / 60000)} min` : `${Math.max(1, Math.round(totalMs / 60000))} min`), h('span', {}, 'Spielzeit')),
    best != null ? h('div', { class: 'sg' }, h('b', {}, `${dec1(best)}${m[2]}`), h('span', {}, `Bestwert · ${m[1]}`)) : null,
    avg10 != null ? h('div', { class: 'sg' }, h('b', {}, `${dec1(avg10)}${m[2]}`), h('span', {}, `Ø letzte ${last10.length}`)) : null,
    h('div', { class: 'sg' }, h('b', {}, `${plays.length - fromPlan}/${fromPlan}`), h('span', {}, 'Einzel / Plan')),
    h('div', { class: 'sg' }, h('b', {}, shortDate(plays.at(-1).at)), h('span', {}, 'Zuletzt'))));
  const out = [head];
  if (vals.length > 1) {
    const pts = vals.slice(-25);
    out.push(h('div', { class: 'card' }, h('h3', {}, `Verlauf · ${m[1]}${m[3] ? ' (weniger ist besser)' : ''}`),
      lineChart([{ label: m[1], color: '#7CC242', points: pts.map(v => ({ y: v.y, tip: `${fmtDate(v.r.at)}: ${dec1(v.y)}${m[2]}` })) }],
        { yMax: m[4], ySuffix: m[2], xLabels: pts.map(v => shortDate(v.r.at)), height: 170 })));
  }
  out.push(...extra);
  out.push(h('div', { class: 'card' }, h('h3', {}, 'Letzte Runden'),
    h('div', { class: 'gs-list' }, [...plays].reverse().slice(0, 25).map(r => {
      let sum = { value: '–' };
      try { sum = g.summary(r.data || {}, s) || sum; } catch { /* alte Daten */ }
      return h('div', { class: 'gs-row' },
        h('div', { class: 'gs-when' }, h('b', {}, shortDate(r.at)), h('small', {}, new Date(r.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))),
        h('div', { class: 'gs-what' }, h('b', { class: sum.bad ? 'bad' : '' }, sum.value), h('small', {}, [sum.note, r.src].filter(Boolean).join(' · '))),
        h('span', { class: 'gs-dur' }, r.durationMs ? fmtDuration(r.durationMs) : ''));
    }))));
  return out;
}
