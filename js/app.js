import { h, iconBtn, ICONS, confirmDialog, toast, gameTile, glyphNode } from './ui.js';
import { store, uid, resume } from './store.js';
import { GAMES, GAME_IDS, gameById } from './games/registry.js';
import { wakeLock } from './wakelock.js';
import { keyName, findKeyButton } from './keys.js';
import { sound } from './sound.js';
import { showInfo } from './info.js';
import { renderHistory } from './screens/history.js';
import { renderAdmin, applyTheme } from './screens/admin.js';
import { renderSummary, readiness } from './screens/summary.js';
import { versusFlow } from './screens/versus.js';
import { customFlow, programPreview } from './screens/custom.js';
import { learnFlow } from './screens/learn.js';
import { academyFlow } from './screens/academy.js';
import { gameCatOf, sortCats } from './categories.js';
import { checkBadges } from './badges.js';
import { streak } from './calendar.js';
import { profiles } from './profile.js';

store.init(GAME_IDS);
applyTheme(store.settings.theme);
const isTsv = () => store.settings.theme === 'tsv';
export const brandLogo = () => (isTsv() ? 'icons/tsv.webp' : 'icons/logo.webp');
sound.setEnabled(store.settings.sound);
// Display immer an (Einstellung) – sonst nur während eines Trainings
const syncAwake = () => (store.settings.keepAwake || session) ? wakeLock.on() : wakeLock.off();

const app = document.getElementById('app');
let cleanup = null;          // Aufräumfunktion des aktuellen Screens
let keyHandler = null;       // Tastatur-Handler des aktiven Spiels
let backAction = null;       // Was „Zurück“ (Android/Browser) tun soll
let session = null;          // laufende Trainings-Session
let singleReturn = null;     // Rücksprung nach Einzelspiel (z. B. Academy)

function show(screenEl, { back = null } = {}) {
  cleanup?.(); cleanup = null; keyHandler = null;
  document.querySelectorAll('.prog-tl').forEach(e => e.remove());
  backAction = back;
  app.replaceChildren(screenEl);
  app.scrollTop = 0;
  if (back && !history.state?.inner) history.pushState({ inner: true }, '');
}

window.addEventListener('popstate', () => {
  if (!backAction || document.querySelector('.modal-back')) {
    document.querySelector('.modal-back')?.click();
    if (backAction) history.pushState({ inner: true }, '');
    return;
  }
  const fn = backAction;
  history.pushState({ inner: true }, '');
  fn();
});

// Tastenkürzel: zuerst passender Button (data-key) auf dem aktuellen Screen, sonst Spiel-Handler (Ziffern etc.)
document.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.querySelector('.leek-intro')) { e.preventDefault(); return; }
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') e.target.blur();
    if (e.key !== 'Enter') return;
  }
  const k = keyName(e);
  const btn = findKeyButton(k);
  if (btn) {
    e.preventDefault();
    if (tag === 'BUTTON') e.target.blur();
    btn.click();
    return;
  }
  if (document.querySelector('.modal-back')) return;
  if (['Enter', 'Space', 'Backspace', 'Escape'].includes(k)) { if (k !== 'Enter' && k !== 'Escape') e.preventDefault(); return; }
  if (tag === 'INPUT') return;
  keyHandler?.(e);
});

const appApi = () => { const api = { show, setKey: fn => { keyHandler = fn; }, home: goHome, startProgram, fixedPrograms, playGame: (id, after = null) => { singleReturn = after; newSession('single'); runGame(id); }, learn: () => learnFlow(appApi()).start(), academy: () => academyFlow(appApi()).start() }; api.preview = o => programPreview(api, o); return api; };

// ---------------- Home ----------------
export function goHome() {
  if (session) endSession();
  setTimeout(checkBadges, 500);
  const s = store.settings;
  const st = streak();
  const tile = (cls, art, title, desc, onClick, snd) => h('button', { class: `mode-card ${cls}`, onClick, 'data-snd': snd || null },
    art, h('span', { class: 'title' }, title), h('span', { class: 'desc' }, desc));
  if (s.theme === 'diagonal') return diagonalHome(s, st);
  if (['clean', 'today', 'dash'].includes(s.theme)) return templateHome(s, st);
  show(h('section', { class: 'screen' },
    h('header', { class: 'home-head' },
      h('img', { src: brandLogo(), alt: isTsv() ? 'TSV 1913 Ettringen' : 'DartsOfALeek Logo', width: 72, height: 72 }),
      h('h1', {}, 'Darttraining', h('small', {}, 'mit The Leek')),
      h('div', { class: 'home-actions' },
        iconBtn('gear', 'Auswertung & Einstellungen', () => goHub('stats')))),
    profiles.current.name ? h('button', { class: 'who-chip', onClick: () => goHub('settings') }, h('span', { html: ICONS.user }), `Servus ${profiles.current.name}`) : null,
    s.streakHome && st.days ? h('button', { class: 'streak-chip', onClick: () => goHub('stats') }, `🔥 ${st.days} Tag${st.days === 1 ? '' : 'e'} in Folge${st.today ? '' : ' – heute noch trainieren!'}`) : null,
    resumeCard(),
    h('div', { class: 'mode-cards' },
      tile('', h('img', { class: `tile-art${isTsv() ? ' tsv' : ''}`, src: isTsv() ? 'icons/tsv.webp' : 'icons/mascot.webp', alt: '' }), 'Trainingsprogramm', `TheLeek, TheLeek Extreme${s.plans.length ? ` + ${s.plans.length} eigene${s.plans.length === 1 ? 'r Plan' : ' Pläne'}` : ' und eigene Pläne'}.`, () => customFlow(appApi()).start()),
      tile('', h('img', { class: `tile-art ${isTsv() ? 'tsv' : 'thrower'}`, src: isTsv() ? 'icons/tsv.webp' : 'icons/thrower.webp', alt: '' }), 'Einzeltraining', 'Wenn’s auch mal nur eins sein darf.', () => goSingles()),
      s.versus ? tile('versus', isTsv() ? h('span', { class: 'tile-art tsv-duo' }, h('img', { src: 'icons/tsv.webp', alt: '' }), h('img', { src: 'icons/tsv.webp', alt: '' })) : h('img', { class: 'tile-art duel', src: 'icons/duel.webp', alt: '' }), 'Versus', 'Duell auf einem Gerät.', () => versusFlow(appApi()).start()) : null,
      tile('', h('span', { class: 'tile-art svg', html: ICONS.academy }), 'Leek Academy', 'Vom Anfänger zum Profi: Lektionen, Mental-Tipps, Level-Challenges.', () => academyFlow(appApi()).start()),
      tile('', h('span', { class: 'tile-art svg', html: ICONS.learn }), 'Darts lernen', 'Rechnen, Finish-Wege, Caller, Quiz – auch im Duell.', () => learnFlow(appApi()).start())),
    h('p', { class: 'resume-hint' }, 'Konzentriert aufwärmen – dann ab ins Match. 🎯')));
}

// ---------- Startseiten-Vorlagen: Clean List · Heute-Karte · Dashboard mit Tab-Leiste ----------
const HOME_ITEMS = s => [
  { k: 'prog', ic: 'list', short: 'Programme', title: 'Trainingsprogramm', sub: `TheLeek, Extreme${s.plans.length ? ` · ${s.plans.length} eigene` : ' & eigene Pläne'}`, go: () => customFlow(appApi()).start() },
  { k: 'single', ic: 'dart', title: 'Einzeltraining', sub: `${GAMES.length} Spiele – such dir eins aus`, go: () => goSingles() },
  s.versus ? { k: 'vs', ic: 'duel', title: 'Versus', sub: 'Duell auf einem Gerät', go: () => versusFlow(appApi()).start() } : null,
  { k: 'academy', ic: 'academy', short: 'Academy', title: 'Leek Academy', sub: 'Lektionen, Mental-Tipps, Level-Challenges', go: () => academyFlow(appApi()).start() },
  { k: 'learn', ic: 'learn', short: 'Lernen', title: 'Darts lernen', sub: 'Rechnen, Finish-Wege, Caller, Quiz', go: () => learnFlow(appApi()).start() },
].filter(Boolean);
const lastSession = () => [...store.sessions].sort((a, b) => (b.end || b.start) - (a.end || a.start))[0] || null;
const weekCount = () => { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return store.sessions.filter(x => x.start >= d.getTime()).length; };
const sessName = x => x?.name || ({ leek: 'TheLeek Training', custom: 'Eigener Plan', single: gameById(x?.results?.[0]?.gameId)?.name || 'Einzeltraining' })[x?.mode] || 'Training';
const greet = () => { const hr = new Date().getHours(); return hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Servus' : 'Guten Abend'; };
const hIc = (name, cls = 'hx-ic') => h('span', { class: cls, html: ICONS[name] });

function templateHome(s, st) {
  const t = s.theme;
  const items = HOME_ITEMS(s);
  const brand = h('div', { class: 'hx-brand' }, h('img', { src: 'icons/logo.webp', alt: '', width: 40, height: 40 }), h('div', {}, h('b', {}, 'Darttraining'), h('small', {}, 'mit The Leek')));
  const streakEl = s.streakHome && st.days ? h('span', { class: 'hx-streak' }, hIc('flame', 'hx-mini'), `${st.days} Tag${st.days === 1 ? '' : 'e'}`) : null;
  const row = it => h('button', { class: 'hx-row', onClick: it.go }, hIc(it.ic), h('span', { class: 'hx-txt' }, h('b', {}, it.title), h('small', {}, it.sub)), h('span', { class: 'hx-chev', html: ICONS.back }));
  const last = lastSession();
  if (t === 'clean') {
    return show(h('section', { class: 'screen hx hx-clean' },
      h('header', { class: 'hx-top' }, brand, streakEl),
      resumeCard(),
      h('div', { class: 'hx-list' }, items.map(row)),
      h('div', { class: 'hx-foot' },
        h('button', { class: 'hx-link', onClick: () => goHub('stats') }, hIc('chart', 'hx-mini'), 'Auswertung'),
        h('button', { class: 'hx-link', onClick: () => goHub('settings') }, hIc('gear', 'hx-mini'), 'Einstellungen'))));
  }
  if (t === 'today') {
    const today = h('div', { class: 'hx-today' },
      h('div', { class: 'hxt-label' }, new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })),
      h('div', { class: 'hxt-title' }, st.today ? 'Heute schon trainiert ✓' : 'Heute: TheLeek Training'),
      h('div', { class: 'hxt-sub' }, st.today ? 'Noch eine Runde? Dein Standard-Programm wartet.' : 'Warm-up, 20–17 & Bull, ATC, 20 Switch, Doppel, Checkouts.'),
      h('div', { class: 'hxt-kpis' },
        h('span', {}, h('b', {}, st.days || 0), 'Tage Serie'),
        h('span', {}, h('b', {}, weekCount()), 'diese Woche'),
        h('span', {}, h('b', {}, last ? agoTxt(last.end || last.start) : '–'), 'zuletzt')),
      h('button', { class: 'btn huge primary hxt-go', 'data-snd': 'start', onClick: () => fixedPreview('leek', goHome) }, st.today ? 'Nochmal starten' : 'Training starten'));
    return show(h('section', { class: 'screen hx hx-todayh' },
      h('header', { class: 'hx-top' }, h('div', { class: 'hx-greet' }, h('small', {}, greet()), h('b', {}, profiles.current.name || s.vsNames?.[0] || 'Leek-Fan')),
        h('div', { class: 'hx-acts' }, iconBtn('stats', 'Auswertung', () => goHub('stats')), iconBtn('gear', 'Einstellungen', () => goHub('settings')))),
      resumeCard(), today,
      h('div', { class: 'hx-grid' }, items.map(it => h('button', { class: 'hx-tile', onClick: it.go }, hIc(it.ic), h('b', {}, it.short || it.title))))));
  }
  // Dashboard mit Tab-Leiste
  const kpi = (label, value, ic) => h('div', { class: 'hx-kpi' }, hIc(ic, 'hx-mini'), h('b', {}, value), h('small', {}, label));
  const x01 = store.list('x01Runs').slice(-10);
  const x01Avg = x01.length ? (x01.reduce((a, r) => a + (r.avg || 0), 0) / x01.length).toFixed(1).replace('.', ',') : '–';
  const co = store.checkoutRuns.slice(-10);
  const coQ = co.length ? `${Math.round(co.reduce((a, r) => a + r.checks, 0) / Math.max(1, co.reduce((a, r) => a + r.attempts, 0)) * 100)}%` : '–';
  const tab = (ic, label, go, on = false) => h('button', { class: `hx-tab${on ? ' on' : ''}`, onClick: go }, hIc(ic, 'hx-tabic'), h('span', {}, label));
  return show(h('section', { class: 'screen hx hx-dash' },
    h('header', { class: 'hx-top' }, brand, streakEl),
    resumeCard(),
    h('div', { class: 'hx-kpis' }, kpi('Serie', st.days || 0, 'flame'), kpi('Diese Woche', weekCount(), 'calendar'), kpi('x01 Ø', x01Avg, 'chart'), kpi('Checkout', coQ, 'checkTarget')),
    h('button', { class: 'hx-hero', 'data-snd': 'start', onClick: () => fixedPreview('leek', goHome) },
      h('span', { class: 'hx-hero-txt' }, h('small', {}, 'Schnellstart'), h('b', {}, 'TheLeek Training'), h('span', {}, last ? `Zuletzt: ${sessName(last)} · ${agoTxt(last.end || last.start)}` : 'Dein Standard-Programm')),
      hIc('play', 'hx-play')),
    h('div', { class: 'hx-list' }, items.filter(it => it.k !== 'prog').map(row)),
    h('nav', { class: 'hx-tabbar' },
      tab('dart', 'Start', goHome, true),
      tab('list', 'Training', () => customFlow(appApi()).start()),
      tab('chart', 'Auswertung', () => goHub('stats')),
      tab('gear', 'Mehr', () => goHub('settings')))));
}

// Design „TheLeek Diagonal“: der ganze Bildschirm wird durch schräge Lime-Linien in Flächen geteilt.
// Jede Fläche ist ein Button mit clip-path (= Tap-Bereich), Linien als SVG darüber, Maskottchen ragen über die Linien.
function diagonalHome(s, st) {
  const area = (cls, onClick, ...kids) => h('button', { class: `dz ${cls}`, onClick }, ...kids);
  const label = (cls, ...kids) => h('span', { class: `dz-txt ${cls}` }, ...kids);
  const ic = name => h('span', { class: 'dz-ic', html: ICONS[name] });
  const board = h('div', { class: 'dz-board' },
    area('z-top', () => customFlow(appApi()).start(), label('t-top', ic('list'), h('b', {}, 'Trainings-\nprogramm'))),
    area('z-left', () => academyFlow(appApi()).start(), label('t-left', ic('academy'), h('b', {}, 'Leek\nAcademy'))),
    area('z-right', () => goSingles(), label('t-right', ic('dart'), h('b', {}, 'Einzel-\ntraining'))),
    area('z-stats', () => goHub('stats'), label('t-band', ic('chart'), h('b', {}, 'Auswertung'))),
    area('z-set', () => goHub('settings'), label('t-band', ic('gear'), h('b', {}, 'Einstellungen'))),
    s.versus ? area('z-bottom', () => versusFlow(appApi()).start(), label('t-bottom', ic('duel'), h('b', {}, 'Versus'))) : null,
    h('div', { class: 'dz-lines' }),
    s.streakHome && st.days ? h('span', { class: 'dz-streak' }, `🔥 ${st.days}`) : null);
  show(h('section', { class: 'screen home3' }, resumeCard(), board));
  layoutDiagonal(board);
  // Schriften erst nach dem Laden exakt messbar
  document.fonts?.ready.then(() => layoutDiagonal(board));
  document.fonts?.addEventListener?.('loadingdone', () => layoutDiagonal(board), { once: true });
  for (const t of [250, 900, 2000]) setTimeout(() => layoutDiagonal(board), t);
  const ro = new ResizeObserver(() => (board.isConnected ? layoutDiagonal(board) : ro.disconnect()));
  ro.observe(board);
}

const SLOPE = Math.tan(15 * Math.PI / 180);
function layoutDiagonal(board) {
  if (!board.isConnected) return;
  const W = board.clientWidth, H = board.clientHeight;
  if (!W || !H) return;
  const D = W * SLOPE;                              // Höhenunterschied einer Linie über die ganze Breite
  const hasVs = !!board.querySelector('.z-bottom');
  const band = Math.max(58, Math.min(84, H * 0.105));
  // Mitte (x = W/2) der drei Linien
  const m1 = H * (hasVs ? 0.29 : 0.34), m2 = H * (hasVs ? 0.63 : 0.74), m3 = m2 + band;
  const L = m => m + D / 2;                          // y am linken Rand
  const y = (m, x) => L(m) - SLOPE * x;              // y an Stelle x (steigt nach rechts)
  const xa = W * 0.47, xb = W * 0.55;                // Trennlinie im Mittelband: oben xa, unten xb
  const xs = W * 0.5;                                // Trennung Auswertung | Einstellungen
  const P = pts => `polygon(${pts.map(([a, b]) => `${a.toFixed(1)}px ${b.toFixed(1)}px`).join(',')})`;
  const big = 4 * H; // weit über den Rand hinaus, damit Ecken sicher gefüllt sind
  const set = (cls, pts) => { const el = board.querySelector(cls); if (el) el.style.clipPath = P(pts); };
  set('.z-top', [[0, -big], [W, -big], [W, y(m1, W)], [0, y(m1, 0)]]);
  set('.z-left', [[0, y(m1, 0)], [xa, y(m1, xa)], [xb, y(m2, xb)], [0, y(m2, 0)]]);
  set('.z-right', [[xa, y(m1, xa)], [W, y(m1, W)], [W, y(m2, W)], [xb, y(m2, xb)]]);
  const bandBottom = x => (hasVs ? y(m3, x) : big);
  set('.z-stats', [[0, y(m2, 0)], [xs, y(m2, xs)], [xs, bandBottom(xs)], [0, bandBottom(0)]]);
  set('.z-set', [[xs, y(m2, xs)], [W, y(m2, W)], [W, bandBottom(W)], [xs, bandBottom(xs)]]);
  set('.z-bottom', [[0, y(m3, 0)], [W, y(m3, W)], [W, big], [0, big]]);

  // Linien mit Glow
  const ln = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  const lines = [ln(-10, y(m1, -10), W + 10, y(m1, W + 10)), ln(-10, y(m2, -10), W + 10, y(m2, W + 10)),
    ln(xa, y(m1, xa), xb, y(m2, xb)),
    hasVs ? ln(-10, y(m3, -10), W + 10, y(m3, W + 10)) : '',
    ln(xs, y(m2, xs), xs, hasVs ? y(m3, xs) : H + 10)].join('');
  board.querySelector('.dz-lines').innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g class="glow">${lines}</g><g class="core">${lines}</g></svg>`;

  const pad = Math.max(14, W * 0.055);
  const mtW = 0, mb = null, mbW = 0;
  // Texte in sichere Rechtecke der Flächen setzen und Schrift passend skalieren
  const g = 10;
  const streak = board.querySelector('.dz-streak');
  const sTop = streak ? streak.offsetHeight + 16 : pad;
  const topRight = W - pad;
  const boxes = [
    ['.t-top', { x: pad, top: sTop, w: topRight - pad, bottom: y(m1, topRight) - g }, 'left', 'end'],
    ['.t-left', { x: pad, top: y(m1, 0) + g, w: Math.min(xa, xb) - pad - g, bottom: y(m2, Math.min(xa, xb) - g) - g }, 'left', 'center'],
    ['.t-right', { x: Math.max(xa, xb) + g, top: y(m1, Math.max(xa, xb) + g) + g, w: W - pad - Math.max(xa, xb) - g, bottom: y(m2, W - pad) - g }, 'right', 'center'],
  ];
  if (hasVs) boxes.push(['.t-bottom', { x: pad, top: y(m3, W - pad) + g, w: W - 2 * pad, bottom: H - pad * 0.8 }, 'right', 'end']);
  for (const [sel, b, align, valign] of boxes) {
    const el = board.querySelector(sel);
    if (!el) continue;
    const hgt = Math.max(30, b.bottom - b.top);
    Object.assign(el.style, { left: `${b.x}px`, top: `${b.top}px`, width: `${b.w}px`, height: `${hgt}px`, textAlign: align, alignItems: align === 'right' ? 'flex-end' : 'flex-start', justifyContent: valign === 'end' ? 'flex-end' : 'center', transform: '' });
    fitText(el, 64);
  }
  // Harmonie: alle vier Haupt-Titel in exakt derselben Größe
  const mains = ['.t-top', '.t-left', '.t-right', '.t-bottom'].map(q => board.querySelector(q)).filter(Boolean);
  const mainMin = Math.min(...mains.map(el => parseFloat(el.style.fontSize)));
  mains.forEach(el => { el.style.fontSize = `${mainMin}px`; });
  // Band: Text parallel zur Linie, mittig in jeder Hälfte
  const bandH = hasVs ? band : H - y(m2, W / 2);
  const ang = -Math.atan(SLOPE) * 180 / Math.PI;
  board.querySelectorAll('.t-band').forEach((el, k) => {
    const cx = k ? (xs + W) / 2 : xs / 2;
    const w = (W / 2 - pad) / Math.cos(Math.atan(SLOPE));
    const hh = Math.min(bandH * Math.cos(Math.atan(SLOPE)) - 10, 52);
    const cy = y(m2, cx) + (hasVs ? band / 2 : Math.min(bandH / 2, 60));
    Object.assign(el.style, { left: `${cx - w / 2}px`, top: `${cy - hh / 2}px`, width: `${w}px`, height: `${hh}px`, transform: `rotate(${ang}deg)` });
    fitText(el, 26);
  });
  // beide Band-Texte gleich groß
  const bs = [...board.querySelectorAll('.t-band')].map(el => parseFloat(el.style.fontSize));
  board.querySelectorAll('.t-band').forEach(el => { el.style.fontSize = `${Math.min(...bs)}px`; });
}
// Größte Schrift, bei der der Inhalt komplett in das Element passt (in alle Richtungen geprüft)
function fitsBox(el) {
  const W = el.clientWidth + 1.5, H = el.clientHeight + 1.5; // offset* sind gerundet
  return [...el.children].every(c => c.offsetLeft >= -1 && c.offsetTop >= -1 && c.offsetLeft + c.offsetWidth <= W && c.offsetTop + c.offsetHeight <= H)
    && el.scrollWidth <= W && el.scrollHeight <= H;
}
function fitText(el, max) {
  let lo = 10, hi = max;
  el.style.fontSize = `${hi}px`;
  if (fitsBox(el)) return;
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2;
    el.style.fontSize = `${mid}px`;
    if (fitsBox(el)) lo = mid; else hi = mid;
  }
  el.style.fontSize = `${lo}px`;
}

// Feste Programme: TheLeek und TheLeek Extreme (Reihenfolge jeweils im Admin änderbar)
const FIXED = {
  leek: { name: 'TheLeek Training', key: 'leekOrder', glyph: '@leaf', desc: 'Das Standard-Programm zum Einspielen.' },
  leekX: { name: 'TheLeek Training Extreme', key: 'leekXOrder', glyph: '@flame', desc: 'Mit ATC Doppel, Doppel-Runden und 15 Runden 121.' },
};
function fixedPreview(kind, back = () => customFlow(appApi()).start()) {
  const F = FIXED[kind];
  const games = store.settings[F.key].filter(o => o.on).map(o => o.id);
  if (!games.length) return toast('Keine Spiele aktiviert – in den Einstellungen auswählen');
  const params = leekParams(kind);
  programPreview(appApi(), {
    title: F.name, sub: 'Festes Programm · Reihenfolge in den Einstellungen änderbar', games,
    params: { ...store.settings, ...params }, back,
    onStart: () => startProgram('leek', games, params, F.name),
  });
}
function leekPreview() { fixedPreview('leek', goHome); }
const fixedPrograms = () => Object.entries(FIXED).map(([k, F]) => ({
  name: F.name, glyph: F.glyph, desc: F.desc,
  info: store.settings[F.key].filter(o => o.on).map(o => gameById(o.id).name).join(' → '),
  open: () => fixedPreview(k),
  games: () => store.settings[F.key].filter(o => o.on).map(o => o.id),
  params: () => leekParams(k),
}));
// Fixe Werte in den TheLeek Programmen
const leekParams = (kind = 'leek') => ({
  warmupMin: 3, switchMin: 2, coMode: 'count', coCount: 10, coMissLimit: 10, seqHits: store.settings.seqLeekHits, seqBullHits: store.settings.seqLeekBull,
  dblCustom: ['D20', 'D10', 'D5'],
  ...(kind === 'leekX' ? { dblMode: 'rounds', dblRounds: 10, l121Rounds: 15, l121Variant: 'classic' } : { dblMode: 'time', dblMinutes: 2 }),
});

// ---------------- Session ----------------
function newSession(mode) {
  session = { id: uid(), mode, start: Date.now(), end: null, results: [], queue: [], pos: 0 };
  wakeLock.on();
}
function endSession() {
  session = null;
  syncAwake();
}
function saveSession() {
  if (!session || !session.results.length) return;
  session.end = Date.now();
  const { queue, pos, ...rest } = session;
  store.upsertSession(rest);
}

function startProgram(kind, queue, params = {}, name = '', meta = {}) {
  if (!queue.length) return toast('Keine Spiele ausgewählt');
  newSession(kind);
  session.queue = queue;
  session.params = params;
  session.name = name;
  if (meta.week) session.week = meta.week;
  session.pos = 0;
  runGame(queue[0]);
}

// ---------------- Einzeltraining ----------------
// Letztes Ergebnis je Spiel (aus den gespeicherten Sessions)
function lastResults() {
  const last = {};
  for (const ses of store.sessions) for (const r of ses.results || []) if (!last[r.gameId] || r.at > last[r.gameId].at) last[r.gameId] = r;
  return last;
}
const agoTxt = ts => {
  const d = Math.floor((Date.now() - ts) / 86400000);
  return d <= 0 ? 'heute' : d === 1 ? 'gestern' : d < 7 ? `vor ${d} Tagen` : new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
};
let singlesFilter = { cat: 'all', q: '' };
function goSingles() {
  const s = store.settings;
  const catOf = gameCatOf(s);
  const last = lastResults();
  const cats = sortCats(s.categories).filter(c => GAMES.some(g => catOf(g) === c.id));
  const play = g => { newSession('single'); runGame(g.id); };
  const lastVal = g => {
    const r = last[g.id];
    if (!r) return null;
    try { return g.summary?.(r.data || {}, s)?.value ?? null; } catch { return null; }
  };
  const row = g => {
    const v = lastVal(g);
    return h('button', { class: 'sg-row', onClick: () => play(g), 'data-name': `${g.name} ${g.tile || ''}`.toLowerCase() },
      glyphNode(g.glyph, `sg-ic${String(g.glyph).startsWith('@') ? ' ic' : String(g.glyph).length > 2 ? ' mid' : ''}`),
      h('span', { class: 'sg-txt' }, h('b', {}, g.name), h('small', {}, g.tile || g.short || '')),
      h('span', { class: 'sg-val' }, v ? [h('b', {}, String(v).replace(/^(Höchste|Weiteste): /, '')), h('small', {}, agoTxt(last[g.id].at))] : h('small', { class: 'new' }, 'neu')),
      h('span', { class: 'sg-chev', html: ICONS.back }));
  };
  const list = h('div', { class: 'sg-list' });
  const paint = () => {
    const q = singlesFilter.q.trim().toLowerCase();
    const groups = (singlesFilter.cat === 'all' ? cats : cats.filter(c => c.id === singlesFilter.cat)).map(c => {
      const games = GAMES.filter(g => catOf(g) === c.id && (!q || `${g.name} ${g.tile || ''} ${c.name}`.toLowerCase().includes(q)))
        .sort((a, b) => a.name.localeCompare(b.name, 'de'));
      return games.length ? h('div', { class: 'sg-group' }, h('div', { class: 'sg-head' }, c.name, h('span', {}, games.length)), games.map(row)) : null;
    }).filter(Boolean);
    list.replaceChildren(...(groups.length ? groups : [h('p', { class: 'muted', style: { textAlign: 'center', padding: '20px 0' } }, 'Kein Spiel gefunden.')]));
    chips.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.cat === singlesFilter.cat));
  };
  const chips = h('div', { class: 'sg-chips' },
    [{ id: 'all', name: 'Alle' }, ...cats].map(c => h('button', { class: 'chip-btn', 'data-cat': c.id, onClick: () => { singlesFilter.cat = c.id; paint(); } }, c.name)));
  const search = h('input', { class: 'sg-search', type: 'search', placeholder: 'Spiel suchen …', value: singlesFilter.q, 'aria-label': 'Spiel suchen',
    onInput: e => { singlesFilter.q = e.target.value; paint(); } });
  const recent = Object.values(last).sort((a, b) => b.at - a.at).map(r => gameById(r.gameId)).filter(Boolean).slice(0, 6);
  const recentRow = recent.length ? h('div', { class: 'sg-recent-wrap' },
    h('div', { class: 'label' }, 'Zuletzt gespielt'),
    h('div', { class: 'sg-recent' }, recent.map(g => h('button', { class: 'sg-rc', onClick: () => play(g) },
      glyphNode(g.glyph, `sg-ic small${String(g.glyph).startsWith('@') ? ' ic' : String(g.glyph).length > 2 ? ' mid' : ''}`), h('span', {}, g.name))))) : null;
  paint();
  show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', goHome), h('h2', {}, 'Einzeltraining', h('span', { class: 'sub' }, `${GAMES.length} Spiele · wenn’s auch mal nur eins sein darf.`))),
    h('div', { class: 'scroll sg-screen' },
      h('div', { class: 'sg-search-wrap' }, h('span', { class: 'sg-loupe', html: ICONS.search }), search),
      chips, recentRow, list)),
  { back: goHome });
}

async function leaveSession() {
  if (session?.results.length) {
    const ok = await confirmDialog({ title: 'Training beenden?', text: 'Deine bisherigen Ergebnisse werden ausgewertet und gespeichert.', ok: 'Auswertung', cancel: 'Weiterspielen' });
    if (ok) goSummary();
  } else {
    goHome();
  }
}

// Gespeichertes Spiel auf der Startseite anbieten
function resumeCard() {
  const r = resume.get();
  if (!r || (r.type === 'game' && !gameById(r.gameId))) return null;
  const when = new Date(r.savedAt).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  const go = () => {
    if (r.type === 'versus') versusFlow(appApi()).resume(r);
    else { newSession('single'); runGame(r.gameId, { resumeData: r.data }); }
  };
  return h('div', { class: 'resume-card' },
    h('div', { class: 'rc-txt' }, h('span', { class: 'label' }, '⏸ Laufendes Spiel'), h('b', {}, r.label), h('small', {}, `gespeichert ${when}`)),
    h('div', { class: 'rc-btns' },
      h('button', { class: 'btn ghost small', onClick: async () => { if (await confirmDialog({ title: 'Spielstand verwerfen?', text: r.label, ok: 'Verwerfen', danger: true })) { resume.clear(); goHome(); } } }, 'Verwerfen'),
      h('button', { class: 'btn primary small', 'data-key': 'Enter', 'data-snd': 'start', onClick: go }, 'Fortsetzen')));
}

function runGame(gameId, { autoStart = false, returnTo = null, resumeData = null } = {}) {
  const game = gameById(gameId);
  const startedAt = Date.now();
  const root = h('div', { class: 'game' });
  const inProgram = (session.mode === 'leek' || session.mode === 'custom') && !returnTo;
  const sub = inProgram
    ? `${session.name || (session.mode === 'leek' ? 'TheLeek' : 'Individuell')} · Spiel ${session.pos + 1} von ${session.queue.length}`
    : returnTo === 'summary' ? 'Zusatzrunde' : 'Einzeltraining';

  const exit = async () => {
    const ok = await confirmDialog({
      title: 'Spiel abbrechen?',
      text: inProgram ? 'Das Training wird beendet, bisherige Ergebnisse werden ausgewertet.' : 'Dieses Spiel wird nicht gewertet.',
      ok: inProgram ? 'Training beenden' : 'Abbrechen', cancel: 'Weiterspielen', danger: true,
    });
    if (!ok) return;
    resume.clear();
    if (returnTo === 'summary') goSummary();
    else if (session.mode === 'single') { endSession(); const r = singleReturn; singleReturn = null; r ? r() : goSingles(); }
    else if (session.results.length) goSummary();
    else goHome();
  };

  show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' },
      h('button', { class: 'icon-btn info-btn', 'aria-label': 'Spielerklärung', title: 'So geht’s', html: ICONS.info, onClick: () => showInfo(game) }),
      h('h2', {}, game.name, h('span', { class: 'sub' }, sub)),
      iconBtn('close', 'Spiel verlassen', exit)),
    root),
  { back: exit });

  const ctx = {
    settings: inProgram ? { ...store.settings, ...session.params } : store.settings,
    leek: inProgram,
    program: inProgram ? session.mode : null,
    autoStart,
    resume: resumeData,
    onKey: fn => { keyHandler = fn; },
    finish: data => {
      session.results.push({ gameId, durationMs: Date.now() - startedAt, at: Date.now(), data });
      saveSession();
      if (returnTo === 'summary') return goSummary();
      if (session.mode === 'single') {
        endSession();
        toast(`${game.name}: gespeichert ✓`);
        setTimeout(checkBadges, 900);
        const r = singleReturn; singleReturn = null;
        return r ? r() : goSingles();
      }
      session.pos++;
      if (session.pos < session.queue.length) runGame(session.queue[session.pos]);
      else { session.complete = true; if (session.mode === 'leek' || session.mode === 'custom') leekFinished(() => goSummary(), `${session.name || 'Training'} geschafft`); else { sound.play('finish'); goSummary(); } }
    },
  };
  cleanup = game.mount(root, ctx) || null;
  if (inProgram) {
    document.body.append(progTimeline());
    leekIntro(game, session.pos, session.queue.length, session.name || 'Training');
  }
}

// ---------------- Trainings-Timeline (Handy: rechts einklappbar · PC: unten) ----------------
function progTimeline() {
  const { queue, pos } = session;
  const collapsed = !!session.tlCollapsed;
  const el = h('nav', { class: `prog-tl${collapsed ? ' collapsed' : ''}`, 'aria-label': 'Trainingsablauf' });
  const toggle = () => { session.tlCollapsed = !el.classList.contains('collapsed'); el.classList.toggle('collapsed', session.tlCollapsed); };
  el.addEventListener('click', () => { el.dataset.touched = '1'; toggle(); });
  // Handy: nach dem Intro kurz zeigen, dann von selbst einklappen
  if (!collapsed && !matchMedia('(min-width: 900px) and (hover: hover)').matches)
    setTimeout(() => { if (el.isConnected && !el.dataset.touched) el.classList.add('collapsed'); }, 6500);
  el.append(
    h('div', { class: 'ptl-head' }, h('span', {}, `${pos + 1}/${queue.length}`)),
    h('ol', { class: 'ptl-list', style: { '--prog': `${(pos / Math.max(1, queue.length - 1)) * 100}%` } },
      queue.map((id, i) => {
        const g = gameById(id);
        const st = i < pos ? 'done' : i === pos ? 'cur' : 'next';
        return h('li', { class: `ptl-step ${st}`, style: { '--i': i } },
          h('span', { class: 'ptl-dot' }, st === 'done' ? h('span', { html: ICONS.check }) : glyphNode(g.glyph, 'ptl-g')),
          h('span', { class: 'ptl-name' }, g.name));
      })));
  return el;
}

// ---------------- TheLeek: Intro vor jedem Spiel + Finished ----------------
function leekIntro(game, pos, total, title = 'TheLeek Trainingsprogramm') {
  const next = session?.queue?.[pos + 1] ? gameById(session.queue[pos + 1]) : null;
  const el = h('div', { class: 'leek-intro', 'aria-live': 'polite' },
    h('div', { class: 'li-stripe' }),
    h('div', { class: 'li-count' }, h('b', {}, String(pos + 1).padStart(2, '0')), h('span', {}, `/ ${String(total).padStart(2, '0')}`)),
    h('div', { class: 'li-label' }, title),
    glyphNode(game.glyph || '@checkTarget', 'li-glyph'),
    h('div', { class: 'li-name' }, game.name),
    h('div', { class: 'li-bar' }, Array.from({ length: total }, (_, i) => h('span', { class: i < pos ? 'done' : i === pos ? 'cur' : '' }))),
    next ? h('div', { class: 'li-next' }, 'Danach: ', h('b', {}, next.name)) : h('div', { class: 'li-next' }, h('b', {}, 'Letzte Station')));
  document.body.append(el);
  sound.play('start');
  setTimeout(() => el.classList.add('out'), 2250);
  setTimeout(() => el.remove(), 2600);
}
function leekFinished(next, sub = 'TheLeek Trainingsprogramm geschafft') {
  const el = h('div', { class: 'leek-intro finished' },
    h('img', { class: 'li-logo', src: isTsv() ? 'icons/tsv.webp' : 'icons/logo-wink.webp', alt: '' }),
    h('div', { class: 'li-name' }, 'Finished!'),
    h('div', { class: 'li-label' }, sub));
  document.body.append(el);
  sound.play('record');
  setTimeout(() => el.classList.add('out'), 2300);
  setTimeout(() => { el.remove(); next(); }, 2650);
}

function goSummary() {
  if (!session?.results.length) return goHome();
  session.ready = readiness(session, store.settings).ready;
  saveSession();
  setTimeout(checkBadges, 600);
  show(renderSummary(session, {
    onAddCheckouts: () => runGame('checkouts', { autoStart: true, returnTo: 'summary' }),
    onDone: () => goHome(),
    onHistory: () => { endSession(); goHistory(); },
  }), { back: () => goHome() });
}

function goHistory() { goHub('stats'); }
function goAdmin() { goHub('settings'); }

// Auswertung & Einstellungen als ein Bereich mit zwei Reitern
function goHub(tab = 'stats') {
  const back = () => { sound.setEnabled(store.settings.sound); syncAwake(); goHome(); };
  const body = tab === 'stats' ? renderHistory({ onBack: back }) : renderAdmin({ onBack: back });
  body.classList.add('hub-body');
  show(h('section', { class: 'screen hub' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', back), h('h2', {}, 'Auswertung & Einstellungen')),
    h('div', { class: 'hub-tabs' },
      h('button', { class: tab === 'stats' ? 'on' : '', onClick: () => goHub('stats') }, 'Auswertung'),
      h('button', { class: tab === 'settings' ? 'on' : '', onClick: () => goHub('settings') }, 'Einstellungen')),
    body), { back });
}

// ---------------- Erster Start: Name ----------------
function goWelcome() {
  const inp = h('input', { class: 'text-input wl-input', placeholder: 'Dein Name', value: store.settings.vsNames?.[0] || '', maxlength: 24, autocomplete: 'given-name', 'aria-label': 'Dein Name' });
  const done = (skip = false) => {
    const name = skip ? '' : inp.value.trim();
    profiles.init(name);
    if (name && !store.settings.vsNames?.[0]) store.saveSettings({ ...store.settings, vsNames: [name, store.settings.vsNames?.[1] || ''] });
    goHome();
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(); } });
  show(h('section', { class: 'screen welcome' },
    h('div', { class: 'wl-top' },
      h('img', { src: brandLogo(), alt: '', width: 96, height: 96 }),
      h('h1', {}, 'Servus!'),
      h('p', {}, 'Schön, dass du da bist. Wie dürfen wir dich nennen?')),
    h('div', { class: 'wl-form' }, inp,
      h('button', { class: 'btn huge primary', 'data-snd': 'start', onClick: () => done() }, 'Los geht’s'),
      h('button', { class: 'btn ghost small', onClick: () => done(true) }, 'Überspringen')),
    h('ul', { class: 'wl-list' },
      h('li', {}, h('span', { html: ICONS.list }), 'Trainingsprogramme & eigene Wochenpläne'),
      h('li', {}, h('span', { html: ICONS.academy }), 'Leek Academy: vom Anfänger zum Profi'),
      h('li', {}, h('span', { html: ICONS.chart }), 'Dashboards mit Rating, Trefferbild & Trends'),
      h('li', {}, h('span', { html: ICONS.lock }), 'Alles bleibt auf deinem Gerät – kein Konto nötig')),
    h('p', { class: 'muted small-text', style: { textAlign: 'center' } }, 'Tipp: Unter Einstellungen → „App auf den Homescreen“ wird daraus eine echte App.')));
  setTimeout(() => inp.focus(), 1900);
}

// ---------------- Start ----------------
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__installPrompt = e; });
if (profiles.isNew) goWelcome(); else goHome();
// Einladungs- oder Ergebnislink für ein „Darts lernen“-Duell?
{
  const params = new URLSearchParams(location.search);
  if (params.has('vs')) {
    history.replaceState(null, '', location.pathname);
    learnFlow(appApi()).fromLink(params);
  }
}
syncAwake();
const splash = document.getElementById('splash');
// Ablauf: Logo erscheint → Lauch zwinkert → sanft ausblenden → App
if (!isTsv()) setTimeout(() => splash.classList.add('wink'), 400);
setTimeout(() => splash.classList.remove('wink'), 850);
setTimeout(() => splash.classList.add('hide'), 1150);
setTimeout(() => splash.remove(), 1800);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
  // Neue Version aktiv → einmal neu laden, damit keine alten Dateien gemischt werden
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
}
