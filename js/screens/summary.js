import { METRIC } from './gamestats.js';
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

export function renderSummary(session, { onAddCheckouts, onReplay, onDone, onHistory }) {
  const settings = store.settings;
  const total = (session.end || Date.now()) - session.start;
  const { ready, reasons } = readiness(session, settings);

  return h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, h('h2', {}, 'Auswertung', h('span', { class: 'sub' }, session.week ? `Wochentraining · ${session.name}` : ({ leek: 'TheLeek WarmUp', custom: 'Individuelles Trainingsprogramm', single: 'Einzel Training' })[session.mode] || 'Training'))),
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
        : null,
      compareCard(session),
      h('div', { class: 'card' },
        h('h3', {}, 'Spiele'),
        session.results.map((r, i, all) => {
          const g = gameById(r.gameId);
          const sum = g ? g.summary(r.data, settings) : { value: '–' };
          const isLast = all.findLastIndex(x => x.gameId === r.gameId) === i;
          const notYet = sum.bad && isLast ? h('div', { class: 'ready no inline' },
            h('div', { class: 'head' }, 'Noch nicht ganz –'),
            h('p', {}, `${sum.value}${sum.note ? ` (${sum.note})` : ''}. Willst du ${g.name} nochmal spielen?`),
            h('button', { class: 'btn primary small', onClick: () => (onReplay ? onReplay(r.gameId) : onAddCheckouts()) }, 'Nochmal spielen')) : null;
          return [h('div', { class: 'result-row sum-row' },
            glyphNode(g?.glyph, `sg-ic small${String(g?.glyph).startsWith('@') ? ' ic' : String(g?.glyph).length > 2 ? ' mid' : ''}`),
            h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'name' }, g?.name ?? r.gameId), h('div', { class: 'muted small-text' }, `Dauer ${fmtDuration(r.durationMs)}`)),
            h('div', { class: 'val' },
              h('div', {}, sum.value, sum.bad === true ? h('span', { class: 'tag bad' }, sum.badTag || 'über') : sum.bad === false ? h('span', { class: 'tag ok' }, sum.okTag || 'ok') : null),
              sum.note ? h('div', { class: 'muted small-text' }, sum.note) : null)), notYet];
        }))),
    h('div', { class: 'controls' },
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn ghost', onClick: onHistory }, 'Verlauf'),
        h('button', { 'data-key': 'Enter', class: 'btn primary', onClick: onDone }, 'Fertig'))));
}

// Vergleich mit dem letzten gleichen Training: Dauer + vergleichbare Spielwerte
const dec1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
function compareCard(session) {
  if (session.mode === 'single') return null;
  const same = x => x.id !== session.id && x.mode === session.mode && (x.name || '') === (session.name || '') && x.results?.length;
  const prev = [...store.sessions].filter(same).sort((a, b) => (b.end || b.start) - (a.end || a.start))[0];
  if (!prev) return h('div', { class: 'card cmp-card' }, h('h3', {}, 'Vergleich zum letzten Mal'), h('p', { class: 'muted small-text' }, 'Das ist dein erstes Mal mit diesem Training – beim nächsten Mal siehst du hier, ob du besser geworden bist.'));
  const rows = [];
  const tNow = (session.end || Date.now()) - session.start, tPrev = (prev.end || prev.start) - prev.start;
  if (tPrev > 0) rows.push({ name: 'Trainingszeit', now: fmtDuration(tNow).replace(/ \d+ s$/, ''), before: fmtDuration(tPrev).replace(/ \d+ s$/, ''), diff: null, neutral: true, pct: tNow / tPrev });
  for (const r of session.results) {
    const m = METRIC[r.gameId]; if (!m) continue;
    const p = [...prev.results].reverse().find(x => x.gameId === r.gameId);
    const a = Number(r.data?.[m[0]]), b = Number(p?.data?.[m[0]]);
    if (!p || !Number.isFinite(a) || !Number.isFinite(b)) continue;
    const d = a - b, better = m[3] ? d < 0 : d > 0;
    rows.push({ name: gameById(r.gameId)?.name || r.gameId, label: m[1], now: `${dec1(a)}${m[2]}`, before: `${dec1(b)}${m[2]}`, diff: d, better, same: Math.abs(d) < 1e-9, unit: m[2] });
  }
  const when = new Date(prev.end || prev.start).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  const ups = rows.filter(r => r.diff != null && !r.same && r.better).length, downs = rows.filter(r => r.diff != null && !r.same && !r.better).length;
  return h('div', { class: 'card cmp-card' },
    h('h3', {}, 'Vergleich zum letzten Mal', h('span', { class: 'muted small-text' }, ` · ${when}`)),
    ups + downs ? h('p', { class: 'cmp-sum' }, ups >= downs ? `🔥 ${ups} von ${ups + downs} Werten besser als letztes Mal` : `${ups} von ${ups + downs} Werten besser – nächstes Mal holst du dir den Rest`) : null,
    h('div', { class: 'cmp-list' }, rows.map((r, i) => h('div', { class: `cmp-row${r.neutral || r.same ? '' : r.better ? ' up' : ' down'}`, style: { '--i': i } },
      h('span', { class: 'cmp-n' }, h('b', {}, r.name), r.label ? h('small', {}, r.label) : null),
      h('span', { class: 'cmp-b' }, r.before),
      h('span', { class: 'cmp-arrow', 'aria-hidden': 'true' }, '→'),
      h('span', { class: 'cmp-a' }, r.now),
      h('span', { class: 'cmp-d' }, r.neutral ? (r.pct < .97 ? 'schneller' : r.pct > 1.03 ? 'länger' : 'gleich') : r.same ? '=' : `${r.diff > 0 ? '+' : '−'}${dec1(Math.abs(r.diff))}${r.unit}`)))));
}
