// Abschluss-Statistik nach dem Training inkl. „Bereit fürs Match?“-Check.
import { h, fmtDuration, glyphNode } from '../ui.js';
import { kpi, countUp } from '../dash.js';
import { gameById } from '../games/registry.js';
import { store } from '../store.js';

// Für den Ready-Check zählt pro Spiel das jeweils letzte Ergebnis.
export function readiness(session, settings) {
  const latest = new Map();
  for (const r of session.results) latest.set(r.gameId, r);
  const reasons = [];
  for (const r of latest.values()) {
    const g = gameById(r.gameId);
    const sum = g?.summary(r.data, settings);
    if (sum?.bad) reasons.push(`${g.name}: ${sum.value}${sum.note ? ` (${sum.note})` : ''}`);
  }
  return { ready: reasons.length === 0, reasons };
}

export function renderSummary(session, { onAddCheckouts, onDone, onHistory }) {
  const settings = store.settings;
  const total = (session.end || Date.now()) - session.start;
  const { ready, reasons } = readiness(session, settings);

  return h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, h('h2', {}, 'Auswertung', h('span', { class: 'sub' }, session.week ? `Wochentraining · ${session.name}` : ({ leek: 'TheLeek Trainingsprogramm', custom: 'Individuelles Trainingsprogramm', single: 'Einzel Training' })[session.mode] || 'Training'))),
    h('div', { class: 'scroll' },
      h('div', { class: 'res-hero' },
        h('div', { class: 'res-kicker' }, session.name || 'Training beendet'),
        h('div', { class: 'res-val' }, countUp(session.results.length, { ms: 800 })),
        h('div', { class: 'res-unit' }, `Spiel${session.results.length === 1 ? '' : 'e'} in ${fmtDuration(total)}`)),
      h('div', { class: 'kpi-grid' },
        kpi('Dauer', fmtDuration(total).replace(/ \d+ s$/, '')),
        kpi('Spiele', session.results.length),
        kpi('Ø pro Spiel', fmtDuration(total / Math.max(1, session.results.length)).replace(/ \d+ s$/, ''))),
      ready
        ? h('div', { class: 'ready yes' }, h('div', { class: 'head' }, 'Bereit fürs Match! 🎯'), h('p', {}, 'Gut eingespielt – viel Erfolg!'))
        : h('div', { class: 'ready no' },
            h('div', { class: 'head' }, 'Noch nicht ganz –'),
            h('p', {}, 'eine Runde Checkouts dranhängen?'),
            h('p', { class: 'muted small-text' }, reasons.join(' · ')),
            h('button', { class: 'btn primary', onClick: onAddCheckouts }, 'Checkouts starten')),
      h('div', { class: 'card' },
        h('h3', {}, 'Spiele'),
        session.results.map(r => {
          const g = gameById(r.gameId);
          const sum = g ? g.summary(r.data, settings) : { value: '–' };
          return h('div', { class: 'result-row sum-row' },
            glyphNode(g?.glyph, `sg-ic small${String(g?.glyph).startsWith('@') ? ' ic' : String(g?.glyph).length > 2 ? ' mid' : ''}`),
            h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'name' }, g?.name ?? r.gameId), h('div', { class: 'muted small-text' }, `Dauer ${fmtDuration(r.durationMs)}`)),
            h('div', { class: 'val' },
              h('div', {}, sum.value, sum.bad === true ? h('span', { class: 'tag bad' }, sum.badTag || 'über') : sum.bad === false ? h('span', { class: 'tag ok' }, sum.okTag || 'ok') : null),
              sum.note ? h('div', { class: 'muted small-text' }, sum.note) : null));
        }))),
    h('div', { class: 'controls' },
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn ghost', onClick: onHistory }, 'Verlauf'),
        h('button', { 'data-key': 'Enter', class: 'btn primary', onClick: onDone }, 'Fertig'))));
}
