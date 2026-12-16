// Dashboard: Leek-Rating, Fähigkeiten-Radar aus allen Daten, Board-Heatmap, Stärken/Schwächen, Trends, Rekorde.
import { h, pct, fmtDuration } from '../ui.js';
import { store } from '../store.js';
import { streak } from '../calendar.js';
import { ring, kpi, radar, bars, columns, spark, boardHeat, card, countUp } from '../dash.js';
import { ratingTier } from '../games/ratingtest.js';
import { weakNumbers } from './history.js';

const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
const sumQ = (keys) => { let a = 0, c = 0; for (const k of keys) { const x = store.fieldStats[k]; if (x) { a += x[0]; c += x[1]; } } return a ? { a, c, q: c / a } : null; };
const D_KEYS = Array.from({ length: 20 }, (_, i) => `D${i + 1}`);
const T_KEYS = Array.from({ length: 20 }, (_, i) => `T${i + 1}`);
const fieldName = k => (k === 'BULL' ? 'Bull' : k === '50' ? 'Bullseye' : k.startsWith('S') ? k.slice(1) : k);

// Fähigkeiten 0–100 aus allen gespeicherten Daten (gleiche Skalen wie der Leistungstest)
export function skillProfile() {
  const x01 = store.list('x01Runs').slice(-15), sc = store.list('scoringRuns').slice(-15);
  const avgs = [...x01.map(r => r.avg), ...sc.map(r => r.avg)].filter(Boolean);
  const avg = avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null;
  const dq = sumQ(D_KEYS), tq = sumQ(T_KEYS), bq = sumQ(['BULL']);
  const co = store.checkoutRuns.slice(-30); const coA = co.reduce((a, r) => a + r.attempts, 0), coC = co.reduce((a, r) => a + r.checks, 0);
  const pr = store.list('pressureRuns').slice(-10); const prA = pr.reduce((a, r) => a + r.played, 0), prC = pr.reduce((a, r) => a + r.ok, 0);
  const cr = store.list('cricketRuns').slice(-10); const mpr = cr.length ? cr.reduce((a, r) => a + r.mpr, 0) / cr.length : null;
  return [
    { id: 'scoring', label: 'Scoring', v: avg != null ? clamp((avg - 15) / 80 * 100) : null, raw: avg != null ? `Ø ${avg.toFixed(1).replace('.', ',')}` : null },
    { id: 'triple', label: 'Triple', v: tq && tq.a >= 9 ? clamp(tq.q / 0.5 * 100) : null, raw: tq ? `${pct(tq.c, tq.a)}%` : null },
    { id: 'double', label: 'Doppel', v: dq && dq.a >= 9 ? clamp(dq.q / 0.4 * 100) : null, raw: dq ? `${pct(dq.c, dq.a)}%` : null },
    { id: 'checkout', label: 'Checkout', v: coA >= 5 ? clamp((coC / coA) / 0.7 * 100) : null, raw: coA ? `${pct(coC, coA)}%` : null },
    { id: 'bull', label: 'Bull', v: bq && bq.a >= 9 ? clamp(bq.q / 0.45 * 100) : null, raw: bq ? `${pct(bq.c, bq.a)}%` : null },
    { id: 'clutch', label: 'Druck', v: prA >= 5 ? clamp((prC / prA) / 0.75 * 100) : null, raw: prA ? `${pct(prC, prA)}%` : null },
    { id: 'cricket', label: 'Cricket', v: mpr != null ? clamp(mpr / 3.5 * 100) : null, raw: mpr != null ? `${mpr.toFixed(2).replace('.', ',')} MPR` : null },
  ];
}

const TIPS = {
  scoring: ['100 Darts auf T20', 'Scoring-Runden', '20 Switch'],
  triple: ['100 Darts (T19/T18)', 'ATC Triple', 'Lucky Dart · Schwer'],
  double: ['Bob’s 27', 'Doppel-Runden', 'Catch 40'],
  checkout: ['Catch 40', 'Random Checkouts', '121'],
  bull: ['Bullseye Hunter', '100 Darts auf Bull'],
  clutch: ['Drucktraining', 'x01 gegen Computer'],
  cricket: ['Cricket · MPR-Training', 'Cricket gegen Computer'],
};

export function dashboardTab() {
  const st = streak();
  const sessions = store.sessions;
  const totalMs = sessions.reduce((a, s) => a + ((s.end || s.start) - s.start), 0);
  const rating = store.list('ratingRuns');
  const lastR = rating.slice(-1)[0];
  const skills = skillProfile();
  const known = skills.filter(s => s.v != null);

  // Hero
  const hero = h('div', { class: 'dash-hero' },
    h('div', { class: 'dh-left' },
      h('div', { class: 'res-kicker' }, 'Leek-Rating'),
      lastR ? h('div', { class: 'dh-rating' }, countUp(lastR.rating, { ms: 1200 })) : h('div', { class: 'dh-rating empty' }, '–'),
      h('div', { class: 'dh-tier' }, lastR ? ratingTier(lastR.rating) : 'Noch kein Leistungstest'),
      rating.length > 1 ? h('div', { class: 'dh-delta' }, `${lastR.rating - rating[rating.length - 2].rating >= 0 ? '▲ +' : '▼ '}${lastR.rating - rating[rating.length - 2].rating} seit letztem Test`) : h('small', { class: 'muted' }, lastR ? 'Wiederhole den Test in 2–4 Wochen.' : 'Einzeltraining → Leistungstest (ca. 10 Min).')),
    ring(known.length ? Math.round(known.reduce((a, x) => a + x.v, 0) / known.length) : 0, { size: 'lg', label: 'Form', suffix: '' }));

  const kpis = h('div', { class: 'kpi-grid' },
    kpi('Tage Serie', st.days || 0, { tone: st.days ? 'good' : '' }),
    kpi('Sessions', sessions.length),
    kpi('Training', totalMs >= 3600000 ? `${Math.floor(totalMs / 3600000)}:${String(Math.floor(totalMs / 60000) % 60).padStart(2, '0')} h` : `${Math.round(totalMs / 60000)} min`),
    kpi('Spiele', sessions.reduce((a, s) => a + (s.results?.length || 0), 0)));

  // Aktivität letzte 14 Tage (Minuten)
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d; });
  const mins = days.map(d => Math.round(sessions.filter(s => s.start >= d.getTime() && s.start < d.getTime() + 86400000).reduce((a, s) => a + ((s.end || s.start) - s.start), 0) / 60000));
  const activity = card('Aktivität · 14 Tage', columns(mins, { labels: days.map(d => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()]), tone: v => (v >= 20 ? 'good' : '') }),
    h('p', { class: 'muted small-text' }, `${mins.reduce((a, b) => a + b, 0)} Minuten · ${mins.filter(Boolean).length} Trainingstage`));

  // Radar
  const radarCard = known.length >= 3
    ? card('Dein Profil', radar(skills.map(s => ({ label: s.label, v: s.v ?? 0 }))),
      h('div', { class: 'skill-chips' }, skills.map(s => h('span', { class: `sk${s.v == null ? ' off' : s.v < 35 ? ' bad' : s.v >= 70 ? ' good' : ''}` }, h('b', {}, s.label), s.raw || 'keine Daten'))))
    : card('Dein Profil', h('p', { class: 'muted small-text' }, 'Das Radar füllt sich, sobald du ein paar verschiedene Spiele gespielt hast (z. B. Scoring-Runden, Bob’s 27, Catch 40, Bullseye Hunter, Drucktraining).'));

  // Empfehlung
  const weakest = [...known].sort((a, b) => a.v - b.v)[0];
  const tip = weakest ? card('Empfehlung für heute', h('div', { class: 'tip-box' },
    h('div', {}, h('div', { class: 'res-kicker' }, 'Größte Baustelle'), h('div', { class: 'tip-big' }, weakest.label), h('small', { class: 'muted' }, weakest.raw)),
    h('ul', {}, TIPS[weakest.id].map(t => h('li', {}, t))))) : null;

  // Heatmap + Felder
  const fs = Object.entries(store.fieldStats).filter(([, [a]]) => a >= 5).map(([k, [a, c]]) => ({ k, a, c, q: c / a }));
  const strong = [...fs].sort((a, b) => b.q - a.q).slice(0, 5);
  const weak = [...fs].sort((a, b) => a.q - b.q).slice(0, 5);
  const heat = fs.length ? card('Trefferbild', boardHeat(store.fieldStats, { minAttempts: 3 }),
    h('div', { class: 'two-col' },
      h('div', {}, h('div', { class: 'label' }, 'Stärken'), bars(strong.map(x => ({ label: fieldName(x.k), v: Math.round(x.q * 100), txt: `${Math.round(x.q * 100)}%`, tone: 'good' })), { max: 100 })),
      h('div', {}, h('div', { class: 'label' }, 'Schwächen'), bars(weak.map(x => ({ label: fieldName(x.k), v: Math.round(x.q * 100), txt: `${Math.round(x.q * 100)}%`, tone: 'bad' })), { max: 100 })))) : null;

  // Doppel-Tabelle
  const dbl = D_KEYS.map(k => ({ k, x: store.fieldStats[k] })).filter(d => d.x && d.x[0] >= 3).sort((a, b) => b.x[1] / b.x[0] - a.x[1] / a.x[0]);
  const dblCard = dbl.length >= 3 ? card('Doppel-Ranking', bars(dbl.map(d => ({ label: d.k, v: pct(d.x[1], d.x[0]), txt: `${pct(d.x[1], d.x[0])}% · ${d.x[0]}`, tone: d.x[1] / d.x[0] < 0.2 ? 'bad' : d.x[1] / d.x[0] >= 0.4 ? 'good' : '' })), { max: 100 })) : null;

  const wn = weakNumbers(store.checkoutRuns, 2, 8);
  const coCard = wn.length ? card('Checkouts, die hängen', h('div', { class: 'chip-row' }, wn.map(w => h('span', { class: 'pill bad-pill' }, `${w.n} · ${Math.round(w.quote * 100)}%`)))) : null;

  // Trends
  const trend = (title, vals, fmt) => (vals.length >= 2 ? h('div', { class: 'trend' }, h('div', { class: 'tr-h' }, h('span', {}, title), h('b', {}, fmt(vals[vals.length - 1]))), spark(vals.slice(-20), { w: 300, hgt: 46 })) : null);
  const trends = [
    trend('x01 Average', store.list('x01Runs').map(r => r.avg).filter(Boolean), v => String(v).replace('.', ',')),
    trend('Checkout-Quote', store.checkoutRuns.map(r => r.quote), v => `${v}%`),
    trend('Scoring Ø', store.list('scoringRuns').map(r => r.avg), v => String(v).replace('.', ',')),
    trend('Cricket MPR', store.list('cricketRuns').map(r => r.mpr), v => String(v).replace('.', ',')),
    trend('Bob’s 27', store.list('d27Runs').map(r => r.score), v => v),
    trend('Leek-Rating', rating.map(r => r.rating), v => v),
  ].filter(Boolean);
  const trendCard = trends.length ? card('Trends', h('div', { class: 'trend-grid' }, trends)) : null;

  // Rekorde
  const best = (kind, key, fmt = v => v, filter = () => true) => { const rs = store.list(kind).filter(filter); return rs.length ? fmt(Math.max(...rs.map(r => r[key]))) : null; };
  const recs = [
    ['Catch 40', best('catch40Runs', 'points', v => `${v} P`, r => r.count === 40)],
    ['Bob’s 27', best('d27Runs', 'score')],
    ['100 Darts T20', best('hundredRuns', 'quote', v => `${v}%`, r => r.target === 'T20' && r.darts >= 100)],
    ['Bullseye Hunter', best('bullRuns', 'points', v => `${v} P`, r => r.mode === 'd30')],
    ['Sudden Death', best('bullRuns', 'darts', v => `${v} Darts`, r => r.mode === 'sd')],
    ['Cricket MPR', best('cricketRuns', 'mpr', v => String(v).replace('.', ','))],
    ['Drucktraining', best('pressureRuns', 'points', v => `${v} P`)],
    ['Lucky Dart', best('luckyRuns', 'score', v => `${v} P`)],
    ['Leek-Rating', best('ratingRuns', 'rating')],
  ].filter(([, v]) => v != null);
  const recCard = recs.length ? card('Rekorde', h('div', { class: 'rec-grid' }, recs.map(([l, v]) => h('div', { class: 'rec' }, h('b', {}, v), h('span', {}, l))))) : null;

  if (!sessions.length) return [h('div', { class: 'dash' }, hero, card('Willkommen', h('p', { class: 'muted' }, 'Noch keine Trainings gespeichert. Leg los – hier entsteht dein persönliches Dashboard mit Rating, Profil, Trefferbild und Trends.')))];
  return [h('div', { class: 'dash' }, hero, kpis, radarCard, tip, activity, heat, dblCard, coCard, trendCard, recCard)];
}
