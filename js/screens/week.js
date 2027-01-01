// Wochentraining: automatische Wochenpläne (Scoring, Doppel, Spielwissen, Gemischt) oder eigene Wochenpläne.
// Jeder Trainingstag ist ein Programm (Spiele + Einstellungen). Erledigte Tage werden pro Kalenderwoche gezählt.
import { h, iconBtn, gameTile, segmented, confirmDialog, toast, swipeRow } from '../ui.js';
import { store, uid } from '../store.js';
import { GAMES, gameById } from '../games/registry.js';
import { defaultParams } from '../plans.js';
import { groupedGrid, gameCatOf, summaryOf, gameList } from '../categories.js';
import { showInfo } from '../info.js';

export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const WD_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

// ---------- Bausteine für automatische Pläne ----------
export const FOCUS = {
  scoring: { name: 'Scoring', glyph: 'Ø', desc: 'Average hochbringen: T20/T19, Treffer zählen, Triple.', pool: [
    ['scoring', { scTarget: 'T20', scRounds: 15 }],
    ['sequence', { seqMode: 'track', seqHits: 9, seqBullHits: 6 }],
    ['switch', { switchMin: 3 }],
    ['atcTriple', { atcMode: 'detailed' }],
    ['survival', { svDifficulty: 'normal' }],
    ['hundred', { hdTarget: 'T20', hdDarts: 60 }],
    ['cricket', { crVariant: 'mpr', crOpp: 'solo' }],
  ] },
  doubles: { name: 'Doppel', glyph: 'D', desc: 'Doppelquote: Doppel 27, Doppel-Runden, ATC Doppel, kleine Checkouts.', pool: [
    ['d27', { d27Mode: 'play', d27Bull: true }],
    ['doubles', { dblMode: 'rounds', dblRounds: 10, dblCustom: ['D20', 'D10', 'D5'] }],
    ['atcDouble', { atcMode: 'detailed' }],
    ['checkouts', { coMode: 'count', coCount: 10, coMin: 2, coMax: 40, coShowPath: true }],
    ['drill', { drillMin: 5 }],
    ['catch40', { c40Count: 20, c40Order: 'rand' }],
    ['bullhunter', { bhMode: 'd30' }],
  ] },
  knowledge: { name: 'Spielwissen', glyph: '@bulb', desc: 'Übergänge in den Finish-Bereich: Stellen, Bogeys vermeiden, Wege kennen.', pool: [
    ['leave', { lvCount: 10 }],
    ['setup', { suRange: 'mid', suRounds: 10 }],
    ['checkouts', { coMode: 'count', coCount: 10, coMin: 41, coMax: 110, coShowPath: true }],
    ['l121', { l121Variant: 'classic' }],
    ['l170', {}],
    ['pressure', { prLevel: 'mid', prCount: 8 }],
    ['lucky', { lkLevel: 'mid', lkRounds: 10 }],
  ] },
};
const MIXED = { name: 'Gemischt', glyph: '@mix', desc: 'Abwechselnd Scoring-, Doppel- und Wissens-Tage.' };
export const DURATIONS = { short: ['Kurz', '~15′', 2, 2], mid: ['Mittel', '~25′', 3, 3], long: ['Lang', '~40′', 4, 3] };
// Trainingstage pro Anzahl (0 = Montag)
const DAY_SLOTS = { 1: [2], 2: [1, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

// Ein Trainingstag mit Schwerpunkt `focus`; `n` = wievielter Tag dieses Schwerpunkts (für Abwechslung)
export function buildDay(focus, n, duration = 'mid') {
  const [, , count, warm] = DURATIONS[duration];
  const pool = FOCUS[focus].pool;
  const picked = [];
  for (let k = 0; picked.length < count && k < pool.length * 2; k++) {
    const e = pool[(n * 2 + k) % pool.length];
    if (!picked.some(p => p[0] === e[0])) picked.push(e);
  }
  // ab „Mittel“: ein Spiel aus einem anderen Bereich zum Abschluss
  if (duration !== 'short') {
    const others = Object.keys(FOCUS).filter(f => f !== focus);
    const o = FOCUS[others[n % others.length]].pool;
    const e = o.find(x => !picked.some(p => p[0] === x[0]) && x[0] !== 'survival');
    if (e) picked[picked.length - 1] = e;
  }
  const games = ['warmup', ...picked.map(p => p[0])];
  const params = Object.assign({ warmupMin: warm }, ...picked.map(p => p[1]));
  return { title: `${FOCUS[focus].name}-Tag`, focus, games, params };
}

export function generateWeek({ focus, days, duration }) {
  const slots = DAY_SLOTS[days] || DAY_SLOTS[3];
  const week = Array(7).fill(null);
  const order = ['scoring', 'doubles', 'knowledge'];
  const seen = {};
  slots.forEach((d, i) => {
    const f = focus === 'mixed' ? order[i % 3] : focus;
    seen[f] = (seen[f] || 0);
    week[d] = buildDay(f, seen[f]++, duration);
  });
  const fname = focus === 'mixed' ? MIXED.name : FOCUS[focus].name;
  return { id: uid(), name: `${fname} · ${slots.length} Tage`, focus, duration, auto: true, days: week, created: Date.now() };
}

// ---------- Kalenderwoche ----------
export function weekStart(ts = Date.now()) {
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
export function kw(ts) {
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - w1) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7);
}
// Erledigte Tage eines Plans in einer Woche
export function doneDays(planId, ws = weekStart()) {
  const set = new Set();
  for (const s of store.sessions) if (s.week && s.week.planId === planId && s.week.weekStart === ws && s.complete) set.add(s.week.day);
  return set;
}
export const plannedDays = plan => plan.days.map((d, i) => (d ? i : -1)).filter(i => i >= 0);
export const estMinutes = day => {
  const p = day.params || {};
  const per = { warmup: p.warmupMin ?? 3, switch: p.switchMin ?? 3, scoring: Math.round((p.scRounds ?? 15) * 0.45), sequence: 8, atcSingle: 6, atcDouble: 9, atcTriple: 9, d27: 8, doubles: p.dblMode === 'time' ? (p.dblMinutes ?? 5) : 6, checkouts: 9, drill: p.drillMin ?? 5, leave: 4, setup: 9, l121: 10, l170: 10, survival: 8 };
  return day.games.reduce((a, id) => a + (per[id] ?? 7), 0);
};

// ---------- Ansicht im Trainingsprogramm (Reiter „Wochentraining“) ----------
export function weekTab(app, refresh) {
  const s = store.settings;
  const plan = s.weekPlans.find(w => w.id === s.weekActive);
  const out = [];
  if (!plan) {
    out.push(h('div', { class: 'card week-intro' },
      h('h3', {}, 'Dein Wochenplan'),
      h('p', { class: 'muted' }, 'Lass dir einen Plan mit Schwerpunkt automatisch zusammenstellen – oder bau dir deine Woche selbst. Erledigte Tage werden abgehakt und in der Auswertung erfasst.')));
  } else {
    const ws = weekStart(), done = doneDays(plan.id, ws), planned = plannedDays(plan);
    const today = (new Date().getDay() + 6) % 7;
    const nDone = planned.filter(d => done.has(d)).length;
    out.push(h('div', { class: 'card week-head' },
      h('div', { class: 'wk-top' },
        h('div', {}, h('div', { class: 'label' }, `KW ${kw(Date.now())} · aktiver Plan`), h('h3', { style: { margin: '2px 0 0' } }, plan.name)),
        h('div', { class: 'wk-count' }, h('b', {}, `${nDone}/${planned.length}`), h('span', {}, 'Tage'))),
      h('div', { class: 'progress' }, h('i', { style: { width: `${(nDone / Math.max(1, planned.length)) * 100}%` } }))));
    out.push(h('div', { class: 'week-list' }, plan.days.map((d, i) => {
      const isDone = done.has(i), isToday = i === today;
      if (!d) return h('div', { class: `wk-day rest${isToday ? ' today' : ''}` }, h('span', { class: 'wk-wd' }, WD_SHORT[i]), h('span', { class: 'wk-t muted' }, 'Ruhetag'));
      return h('button', { class: `wk-day${isDone ? ' done' : ''}${isToday ? ' today' : ''}`, onClick: () => openDay(app, plan, i, refresh) },
        h('span', { class: 'wk-wd' }, WD_SHORT[i]),
        h('span', { class: 'wk-t' }, h('b', {}, d.title), h('small', {}, `${d.games.map(id => gameById(id)?.name).filter(Boolean).join(' · ')}`)),
        h('span', { class: 'wk-st' }, isDone ? '✓' : isToday ? 'Heute' : `~${estMinutes(d)}′`));
    })));
    out.push(h('div', { class: 'btn-row', style: { marginTop: '10px' } },
      h('button', { class: 'btn ghost small', onClick: () => editor(app, JSON.parse(JSON.stringify(plan)), refresh) }, 'Plan bearbeiten'),
      h('button', { class: 'btn ghost small', onClick: async () => {
        if (!(await confirmDialog({ title: 'Plan löschen?', text: `„${plan.name}“ wird gelöscht. Erledigte Trainings bleiben in der Auswertung.`, ok: 'Löschen', danger: true }))) return;
        store.saveSettings({ ...store.settings, weekPlans: store.settings.weekPlans.filter(w => w.id !== plan.id), weekActive: null });
        refresh();
      } }, 'Löschen')));
  }
  const others = s.weekPlans.filter(w => w.id !== s.weekActive);
  if (others.length) {
    out.push(h('div', { class: 'cat-head' }, 'Weitere Wochenpläne'),
      h('div', { class: 'tile-grid' }, others.map(w => swipeRow(gameTile({ glyph: '@calendar', title: w.name, desc: `${plannedDays(w).length} Trainingstage · antippen zum Aktivieren`, onClick: () => { store.saveSettings({ ...store.settings, weekActive: w.id }); toast(`„${w.name}“ aktiv ✓`); refresh(); } }), [
        { label: 'Löschen', icon: 'trash', cls: 'del', onClick: async () => { if (await confirmDialog({ title: 'Plan löschen?', text: `„${w.name}“ wird gelöscht.`, ok: 'Löschen', danger: true })) store.saveSettings({ ...store.settings, weekPlans: store.settings.weekPlans.filter(x => x.id !== w.id) }); refresh(); } },
        { label: 'Bearbeiten', icon: 'pencil', cls: 'edit', onClick: () => editor(app, JSON.parse(JSON.stringify(w)), refresh) }]))));
  }
  out.push(h('div', { class: 'cat-head' }, 'Neuer Wochenplan'),
    h('div', { class: 'tile-grid' },
      gameTile({ glyph: '✨', title: 'Automatisch erstellen', desc: 'Schwerpunkt, Tage und Dauer wählen – fertig.', onClick: () => wizard(app, refresh) }),
      gameTile({ glyph: '✏', title: 'Eigenen Plan bauen', desc: 'Für jeden Wochentag selbst festlegen.', onClick: () => editor(app, { id: null, name: '', days: Array(7).fill(null) }, refresh) })));
  return out;
}

function openDay(app, plan, i, back) {
  const d = plan.days[i];
  app.preview({
    title: `${WEEKDAYS[i]}: ${d.title}`, sub: `${plan.name} · ca. ${estMinutes(d)} Min`, games: d.games, params: { ...store.settings, ...d.params }, back,
    onStart: () => app.startProgram('custom', d.games, d.params, `${WD_SHORT[i]} · ${d.title}`, { week: { planId: plan.id, day: i, weekStart: weekStart(), planned: plannedDays(plan).length, focus: d.focus || null } }),
  });
}

// ---------- Automatischer Plan ----------
function wizard(app, back) {
  let focus = 'mixed', days = 3, duration = 'mid';
  const preview = h('div', {});
  const paint = () => {
    const w = generateWeek({ focus, days, duration });
    preview.replaceChildren(h('div', { class: 'week-list' }, w.days.map((d, i) => d
      ? h('div', { class: 'wk-day' }, h('span', { class: 'wk-wd' }, WD_SHORT[i]), h('span', { class: 'wk-t' }, h('b', {}, d.title), h('small', {}, d.games.map(id => gameById(id).name).join(' · '))), h('span', { class: 'wk-st' }, `~${estMinutes(d)}′`))
      : h('div', { class: 'wk-day rest' }, h('span', { class: 'wk-wd' }, WD_SHORT[i]), h('span', { class: 'wk-t muted' }, 'Ruhetag')))));
    desc.textContent = focus === 'mixed' ? MIXED.desc : FOCUS[focus].desc;
  };
  const desc = h('p', { class: 'muted small-text', style: { margin: '6px 0 0' } });
  app.show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', back), h('h2', {}, 'Wochenplan erstellen', h('span', { class: 'sub' }, 'automatisch zusammengestellt'))),
    h('div', { class: 'scroll stack' },
      h('div', { class: 'card' },
        h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Schwerpunkt'),
          segmented([['scoring', 'Scoring'], ['doubles', 'Doppel'], ['knowledge', 'Wissen'], ['mixed', 'Gemischt']], focus, v => { focus = v; paint(); }), desc),
        h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Trainingstage pro Woche'),
          segmented([2, 3, 4, 5, 6, 7].map(n => [n, String(n)]), days, v => { days = v; paint(); })),
        h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Dauer pro Tag'),
          segmented(Object.entries(DURATIONS).map(([k, [l, t]]) => [k, `${l} ${t}`]), duration, v => { duration = v; paint(); }))),
      h('div', { class: 'label' }, 'Vorschau'),
      preview),
    h('div', { class: 'controls' }, h('button', { class: 'btn huge primary', onClick: () => {
      const w = generateWeek({ focus, days, duration });
      store.saveSettings({ ...store.settings, weekPlans: [...store.settings.weekPlans, w], weekActive: w.id });
      toast('Wochenplan erstellt ✓'); back();
    } }, 'Plan übernehmen'))), { back });
  paint();
}

// ---------- Eigener Plan / Plan bearbeiten ----------
function editor(app, plan, back) {
  const nameInput = h('input', { class: 'text-input', placeholder: 'z. B. „Liga-Woche“', value: plan.name, maxlength: 30 });
  const render = () => app.show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', back), h('h2', {}, plan.id ? 'Wochenplan bearbeiten' : 'Eigener Wochenplan', h('span', { class: 'sub' }, 'Tag antippen zum Festlegen'))),
    h('div', { class: 'scroll stack' },
      h('div', { class: 'card' }, h('div', { class: 'f-label', style: { marginBottom: '6px' } }, 'Name'), nameInput),
      h('div', { class: 'week-list' }, plan.days.map((d, i) => h('button', { class: `wk-day${d ? '' : ' rest'}`, onClick: () => chooser(app, i, plan, day => { plan.days[i] = day; render(); }, render) },
        h('span', { class: 'wk-wd' }, WD_SHORT[i]),
        d ? h('span', { class: 'wk-t' }, h('b', {}, d.title), h('small', {}, d.games.map(id => gameById(id)?.name).filter(Boolean).join(' · '))) : h('span', { class: 'wk-t muted' }, 'Ruhetag – antippen'),
        h('span', { class: 'wk-st' }, d ? `~${estMinutes(d)}′` : '+'))))),
    h('div', { class: 'controls' }, h('button', { class: 'btn huge primary', onClick: () => {
      const name = nameInput.value.trim();
      if (!name) { nameInput.focus(); return toast('Bitte einen Namen eingeben'); }
      if (!plan.days.some(Boolean)) return toast('Mindestens einen Trainingstag festlegen');
      const saved = { ...plan, id: plan.id || uid(), name, created: plan.created || Date.now() };
      store.saveSettings({ ...store.settings, weekPlans: [...store.settings.weekPlans.filter(w => w.id !== saved.id), saved], weekActive: saved.id });
      toast('Wochenplan gespeichert ✓'); back();
    } }, 'Speichern'))), { back });
  render();
}

function chooser(app, i, plan, pick, back) {
  const s = store.settings;
  const n = plan.days.filter(Boolean).length;
  const fromPlan = (title, games, params) => pick({ title, games: [...games], params: { ...defaultParams(s, games), ...params } });
  app.show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', back), h('h2', {}, WEEKDAYS[i], h('span', { class: 'sub' }, 'Was steht an?'))),
    h('div', { class: 'scroll' },
      h('div', { class: 'tile-grid' }, gameTile({ glyph: '😴', title: 'Ruhetag', desc: 'Kein Training an diesem Tag.', onClick: () => pick(null) })),
      h('div', { class: 'cat-head' }, 'Automatische Trainingstage'),
      h('div', { class: 'tile-grid' }, Object.entries(FOCUS).map(([k, f]) => gameTile({ glyph: f.glyph, title: `${f.name}-Tag`, desc: f.desc, onClick: () => pick(buildDay(k, n, plan.duration || 'mid')) }))),
      h('div', { class: 'cat-head' }, 'Feste Programme'),
      h('div', { class: 'tile-grid' }, (app.fixedPrograms?.() || []).map(fp => gameTile({ glyph: fp.glyph, title: fp.name, desc: fp.desc, onClick: () => fromPlan(fp.name, fp.games(), fp.params()) }))),
      s.plans.length ? h('div', { class: 'cat-head' }, 'Eigene Tagespläne') : null,
      s.plans.length ? h('div', { class: 'tile-grid' }, s.plans.map(p => gameTile({ glyph: '@list', title: p.name, desc: `${p.games.length} Spiele`, onClick: () => fromPlan(p.name, p.games, p.params) }))) : null,
      h('div', { class: 'cat-head' }, 'Selbst zusammenstellen'),
      h('div', { class: 'tile-grid' }, gameTile({ glyph: '@plus', title: 'Spiele auswählen', desc: 'Beliebige Spiele für diesen Tag.', onClick: () => gamePicker(app, i, fromPlan, () => chooser(app, i, plan, pick, back)) })))),
  { back });
}

function gamePicker(app, i, done, back) {
  const chosen = [];
  const grid = h('div', {});
  const btn = h('button', { class: 'btn huge primary', onClick: () => done('Individuell', chosen, {}) });
  const paint = () => {
    const y = grid.closest('.scroll')?.scrollTop;
    grid.replaceChildren(gameList({ items: GAMES, cats: store.settings.categories, catOf: gameCatOf(store.settings),
      mark: g => (chosen.includes(g.id) ? String(chosen.indexOf(g.id) + 1) : false),
      onPick: g => { const k = chosen.indexOf(g.id); k >= 0 ? chosen.splice(k, 1) : chosen.push(g.id); paint(); }, onInfo: g => showInfo(g) }));
    if (y != null) grid.closest('.scroll').scrollTop = y;
    btn.disabled = !chosen.length;
    btn.textContent = chosen.length ? `Übernehmen (${chosen.length} Spiele)` : 'Spiele antippen';
  };
  paint();
  app.show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', back), h('h2', {}, `${WEEKDAYS[i]}: Spiele`, h('span', { class: 'sub' }, 'Reihenfolge = Antipp-Reihenfolge'))),
    h('div', { class: 'scroll' }, grid),
    h('div', { class: 'controls' }, btn)), { back });
}
