import { h, iconBtn, ICONS, confirmDialog, toast, gameTile } from './ui.js';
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
import { groupedGrid, gameCatOf, summaryOf } from './categories.js';
import { checkBadges } from './badges.js';
import { streak } from './calendar.js';

store.init(GAME_IDS);
applyTheme(store.settings.theme);
const isTsv = () => store.settings.theme === 'tsv';
export const brandLogo = () => (isTsv() ? 'icons/tsv.webp' : 'icons/logo.webp');
sound.setEnabled(store.settings.sound);

const app = document.getElementById('app');
let cleanup = null;          // Aufräumfunktion des aktuellen Screens
let keyHandler = null;       // Tastatur-Handler des aktiven Spiels
let backAction = null;       // Was „Zurück“ (Android/Browser) tun soll
let session = null;          // laufende Trainings-Session

function show(screenEl, { back = null } = {}) {
  cleanup?.(); cleanup = null; keyHandler = null;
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

const appApi = () => ({ show, setKey: fn => { keyHandler = fn; }, home: goHome, startProgram, fixedPrograms });

// ---------------- Home ----------------
export function goHome() {
  if (session) endSession();
  setTimeout(checkBadges, 500);
  const s = store.settings;
  const st = streak();
  const tile = (cls, art, title, desc, onClick, snd) => h('button', { class: `mode-card ${cls}`, onClick, 'data-snd': snd || null },
    art, h('span', { class: 'title' }, title), h('span', { class: 'desc' }, desc));
  if (s.theme === 'diagonal') return diagonalHome(s, st);
  show(h('section', { class: 'screen' },
    h('header', { class: 'home-head' },
      h('img', { src: brandLogo(), alt: isTsv() ? 'TSV 1913 Ettringen' : 'DartsOfALeek Logo', width: 72, height: 72 }),
      h('h1', {}, 'Darttraining', h('small', {}, 'mit The Leek')),
      h('div', { class: 'home-actions' },
        iconBtn('stats', 'Statistik', () => goHistory()),
        iconBtn('gear', 'Einstellungen', () => goAdmin()))),
    s.streakHome && st.days ? h('button', { class: 'streak-chip', onClick: () => goHistory() }, `🔥 ${st.days} Tag${st.days === 1 ? '' : 'e'} in Folge${st.today ? '' : ' – heute noch trainieren!'}`) : null,
    resumeCard(),
    h('div', { class: 'mode-cards' },
      tile('', h('img', { class: `tile-art${isTsv() ? ' tsv' : ''}`, src: isTsv() ? 'icons/tsv.webp' : 'icons/mascot.webp', alt: '' }), 'Trainingsprogramm', `TheLeek, TheLeek Extreme${s.plans.length ? ` + ${s.plans.length} eigene${s.plans.length === 1 ? 'r Plan' : ' Pläne'}` : ' und eigene Pläne'}.`, () => customFlow(appApi()).start()),
      tile('', h('img', { class: `tile-art ${isTsv() ? 'tsv' : 'thrower'}`, src: isTsv() ? 'icons/tsv.webp' : 'icons/thrower.webp', alt: '' }), 'Einzeltraining', 'Wenn’s auch mal nur eins sein darf.', () => goSingles()),
      s.versus ? tile('versus', isTsv() ? h('span', { class: 'tile-art tsv-duo' }, h('img', { src: 'icons/tsv.webp', alt: '' }), h('img', { src: 'icons/tsv.webp', alt: '' })) : h('img', { class: 'tile-art duel', src: 'icons/duel.webp', alt: '' }), '1vs1', 'Duell auf einem Gerät.', () => versusFlow(appApi()).start()) : null,
      tile('', h('span', { class: 'tile-art svg', html: ICONS.learn }), 'Darts lernen', 'Rechnen, Finish-Wege, Caller, Quiz – auch im Duell.', () => learnFlow(appApi()).start())),
    h('p', { class: 'resume-hint' }, 'Konzentriert aufwärmen – dann ab ins Match. 🎯'),
    donateLink()));
}

// Kleiner Spenden-Button (PayPal)
function donateLink() {
  return h('a', { class: 'donate', href: 'https://www.paypal.me/sirchdani', target: '_blank', rel: 'noopener' }, '♥ Spende');
}
// Design „TheLeek Diagonal“: Startseite mit schrägen, ineinandergreifenden Feldern
function diagonalHome(s, st) {
  // Vollbild-Startseite: Felder mit schrägen Trennlinien (rechts höher als links), über den ganzen Bildschirm
  const items = [
    { t: 'Trainings­programm', art: h('img', { class: 'dg-art mascot', src: 'icons/mascot.webp', alt: '' }), fn: () => customFlow(appApi()).start(), lay: 'l-title r-art top' },
    { t: 'Einzel­training', art: h('span', { class: 'dg-art board-ill', html: boardIllustration() }), fn: () => goSingles(), lay: 'r-title' },
    ...(s.versus ? [{ t: '1vs1', art: h('img', { class: 'dg-art thrower', src: 'icons/thrower.webp', alt: '' }), fn: () => versusFlow(appApi()).start(), lay: 'l-title r-art vs' }] : []),
    { t: 'Darts lernen', art: h('span', { class: 'dg-art svg', html: ICONS.learn }), fn: () => learnFlow(appApi()).start(), lay: 'r-title' },
  ];
  const n = items.length;
  // Feldhöhen gewichtet: erstes und letztes Feld größer (Maskottchen), Einzeltraining mit Board ebenfalls
  const w = items.map((it, k) => (k === 0 ? 1.35 : it.lay.includes('vs') ? 1.3 : it.fn === goSingles ? 1.15 : 0.8));
  const wSum = w.reduce((x, y) => x + y, 0);
  // Grundhöhe pro Kachel: großzügig, die Seite darf scrollen
  const unit = Math.round(Math.min(200, Math.max(150, window.innerHeight * 0.23)));
  const boardH = Math.round(wSum * unit);
  const d = (20 / boardH) * 100; // Schräge: ~20 px pro Seite
  const bounds = [0]; w.forEach(x => bounds.push(bounds[bounds.length - 1] + (100 * x) / wSum));
  const yL = k => (k === 0 ? 0 : k === n ? 100 : bounds[k] + d);
  const yR = k => (k === 0 ? 0 : k === n ? 100 : bounds[k] - d);
  const g = (5 / boardH) * 100; // halber Abstand zwischen den Kacheln (~10 px)
  const NS = 'http://www.w3.org/2000/svg';
  const panels = items.map((it, k) => {
    const tl = yL(k) + (k ? g : 0), tr = yR(k) + (k ? g : 0);
    const bl = yL(k + 1) - (k < n - 1 ? g : 0), br = yR(k + 1) - (k < n - 1 ? g : 0);
    const top = Math.min(tl, tr), bot = Math.max(bl, br), hgt = bot - top;
    const lv = v => ((v - top) / hgt) * 100;
    const pts = [[0, lv(tl)], [100, lv(tr)], [100, lv(br)], [0, lv(bl)]];
    const clip = `polygon(${pts.map(([x, y]) => `${x}% ${y.toFixed(2)}%`).join(', ')})`;
    // Kachel-Rahmen als SVG (grüner Rand, graue Füllung)
    const frame = document.createElementNS(NS, 'svg');
    frame.setAttribute('class', 'dg-frame'); frame.setAttribute('viewBox', '0 0 100 100'); frame.setAttribute('preserveAspectRatio', 'none');
    const poly = document.createElementNS(NS, 'polygon');
    poly.setAttribute('points', pts.map(([x, y]) => `${x},${y.toFixed(2)}`).join(' '));
    poly.setAttribute('vector-effect', 'non-scaling-stroke');
    frame.append(poly);
    const safeTop = Math.max(tl, tr), safeBot = Math.min(bl, br);
    return h('button', { class: `dg-panel ${it.lay}${k === 0 ? ' first' : ''}`, style: { top: `${top}%`, height: `${hgt}%`, clipPath: clip, WebkitClipPath: clip }, onClick: it.fn },
      frame,
      h('span', { class: 'dg-in', style: { top: `${lv(safeTop).toFixed(2)}%`, bottom: `${(100 - lv(safeBot)).toFixed(2)}%` } },
        h('span', { class: 'dg-title' }, it.t), it.art));
  });
  show(h('section', { class: 'screen dg-home' },
    resumeCard(),
    h('div', { class: 'dg-board', style: { height: `${boardH}px` } },
      ...panels,
      h('div', { class: 'dg-tools' },
        iconBtn('stats', 'Statistik', () => goHistory()), iconBtn('gear', 'Einstellungen', () => goAdmin()),
        s.streakHome && st.days ? h('span', { class: 'dg-streak' }, `🔥 ${st.days}`) : null)),
    donateLink(),
    h('div', { class: 'dg-scroll-hint', 'aria-hidden': 'true' }, h('span', {}, 'mehr'), h('i'))));
  fitDiagonal();
  // Scroll-Hinweis ausblenden, sobald gescrollt wird
  const appEl = document.getElementById('app');
  const hint = document.querySelector('.dg-scroll-hint');
  const onScroll = () => { if (appEl.scrollTop > 40) { hint?.classList.add('gone'); appEl.removeEventListener('scroll', onScroll); } };
  appEl.addEventListener('scroll', onScroll, { passive: true });
}

// Einheitliche Titelgröße: größte Schrift, bei der in JEDER Kachel Titel + Symbol innerhalb des Rahmens bleiben
function fitDiagonal() {
  const board = document.querySelector('.dg-board');
  if (!board) return;
  const fits = () => [...board.querySelectorAll('.dg-in')].every(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1
    && [...el.children].every(c => { const r = c.getBoundingClientRect(), p = el.getBoundingClientRect(); return r.top >= p.top - 1 && r.bottom <= p.bottom + 1 && r.left >= p.left - 1 && r.right <= p.right + 1; }));
  let size = 42;
  board.style.setProperty('--dg-fs', `${size}px`);
  while (size > 14 && !fits()) { size -= 1; board.style.setProperty('--dg-fs', `${size}px`); }
}
window.addEventListener('resize', () => requestAnimationFrame(fitDiagonal));

// Dartboard-Illustration (Comic-Look): dunkle Segmente, leuchtend grüne Konturen, Pfeil im Bullseye
function boardIllustration() {
  const seg = [];
  for (let i = 0; i < 20; i++) {
    const a1 = (i * 18 - 99) * Math.PI / 180, a2 = ((i + 1) * 18 - 99) * Math.PI / 180;
    const p = (r, a) => `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
    const dark = i % 2 === 0;
    seg.push(`<path d="M50,50 L${p(40, a1)} A40,40 0 0 1 ${p(40, a2)} Z" fill="${dark ? '#141814' : '#2C3529'}"/>`);
    seg.push(`<path d="M${p(40, a1)} A40,40 0 0 1 ${p(40, a2)} L${p(36, a2)} A36,36 0 0 0 ${p(36, a1)} Z" fill="${dark ? '#5E9E2E' : '#1E3A12'}"/>`);
    seg.push(`<path d="M${p(25, a1)} A25,25 0 0 1 ${p(25, a2)} L${p(22, a2)} A22,22 0 0 0 ${p(22, a1)} Z" fill="${dark ? '#5E9E2E' : '#1E3A12'}"/>`);
    seg.push(`<line x1="50" y1="50" x2="${p(40, a1).split(',')[0]}" y2="${p(40, a1).split(',')[1]}" stroke="#8BCF48" stroke-opacity=".35" stroke-width=".5"/>`);
  }
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="60%" stop-color="#8BCF48" stop-opacity=".25"/><stop offset="100%" stop-color="#8BCF48" stop-opacity="0"/></radialGradient></defs>
    <circle cx="50" cy="50" r="49" fill="url(#glow)"/>
    <circle cx="50" cy="50" r="46" fill="#0B0E0B" stroke="#8BCF48" stroke-width="2.2"/>
    ${seg.join('')}
    <circle cx="50" cy="50" r="40" fill="none" stroke="#8BCF48" stroke-width="1.2"/>
    <circle cx="50" cy="50" r="25" fill="none" stroke="#8BCF48" stroke-width=".8" stroke-opacity=".7"/>
    <circle cx="50" cy="50" r="6.5" fill="#1E3A12" stroke="#8BCF48" stroke-width="1"/>
    <circle cx="50" cy="50" r="3" fill="#8BCF48"/>
    <g transform="translate(50 50) rotate(-38)">
      <line x1="0" y1="0" x2="0" y2="-7" stroke="#E6EBE0" stroke-width="1.4" stroke-linecap="round"/>
      <rect x="-2.3" y="-22" width="4.6" height="15" rx="2" fill="#2A2F2A" stroke="#8BCF48" stroke-width="1"/>
      <line x1="-2.3" y1="-11" x2="2.3" y2="-11" stroke="#8BCF48" stroke-width=".7"/><line x1="-2.3" y1="-14" x2="2.3" y2="-14" stroke="#8BCF48" stroke-width=".7"/><line x1="-2.3" y1="-17" x2="2.3" y2="-17" stroke="#8BCF48" stroke-width=".7"/>
      <rect x="-1" y="-31" width="2" height="9" fill="#0E120E" stroke="#8BCF48" stroke-width=".6"/>
      <path d="M0,-29 L-8,-40 L-2,-38 L0,-42 L2,-38 L8,-40 Z" fill="#8BCF48" stroke="#2E5A17" stroke-width=".9" stroke-linejoin="round"/>
    </g>
    <circle cx="50" cy="50" r="1.3" fill="#fff"/>
  </svg>`;
}

// Feste Programme: TheLeek und TheLeek Extreme (Reihenfolge jeweils im Admin änderbar)
const FIXED = {
  leek: { name: 'TheLeek Training', key: 'leekOrder', glyph: '🥬', desc: 'Das Standard-Programm zum Einspielen.' },
  leekX: { name: 'TheLeek Training Extreme', key: 'leekXOrder', glyph: '🔥', desc: 'Mit ATC Doppel, Doppel-Runden und 15 Runden 121.' },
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
}));
// Fixe Werte in den TheLeek Programmen
const leekParams = (kind = 'leek') => ({
  warmupMin: 3, switchMin: 2, coMode: 'count', coCount: 10, seqHits: store.settings.seqLeekHits, seqBullHits: store.settings.seqLeekBull,
  ...(kind === 'leekX' ? { dblCustom: ['D20', 'D10', 'D5'], dblMode: 'rounds', dblRounds: 10, l121Rounds: 15, l121Variant: 'classic' } : {}),
});

// ---------------- Session ----------------
function newSession(mode) {
  session = { id: uid(), mode, start: Date.now(), end: null, results: [], queue: [], pos: 0 };
  wakeLock.on();
}
function endSession() {
  session = null;
  wakeLock.off();
}
function saveSession() {
  if (!session || !session.results.length) return;
  session.end = Date.now();
  const { queue, pos, ...rest } = session;
  store.upsertSession(rest);
}

function startProgram(kind, queue, params = {}, name = '') {
  if (!queue.length) return toast('Keine Spiele ausgewählt');
  newSession(kind);
  session.queue = queue;
  session.params = params;
  session.name = name;
  session.pos = 0;
  runGame(queue[0]);
}

// ---------------- Einzeltraining ----------------
function goSingles() {
  show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', goHome), h('h2', {}, 'Einzeltraining', h('span', { class: 'sub' }, 'Wenn’s auch mal nur eins sein darf.'))),
    h('div', { class: 'scroll' },
      groupedGrid(GAMES, g => gameTile({
        glyph: g.glyph, title: g.name, desc: g.tile, info: summaryOf(g),
        onClick: () => { newSession('single'); runGame(g.id); },
      }), store.settings.categories, gameCatOf(store.settings)))),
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
    else if (session.mode === 'single') { endSession(); goSingles(); }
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
        return goSingles();
      }
      session.pos++;
      if (session.pos < session.queue.length) runGame(session.queue[session.pos]);
      else { session.complete = true; if (session.mode === 'leek' || session.mode === 'custom') leekFinished(() => goSummary(), `${session.name || 'Training'} geschafft`); else { sound.play('finish'); goSummary(); } }
    },
  };
  cleanup = game.mount(root, ctx) || null;
  if ((session.mode === 'leek' || session.mode === 'custom') && !returnTo) leekIntro(game, session.pos, session.queue.length, session.name || 'Training');
}

// ---------------- TheLeek: Intro vor jedem Spiel + Finished ----------------
function leekIntro(game, pos, total, title = 'TheLeek Trainingsprogramm') {
  const el = h('div', { class: 'leek-intro', 'aria-live': 'polite' },
    h('div', { class: 'li-label' }, `${title} · ${pos + 1}/${total}`),
    h('div', { class: 'li-glyph' }, game.glyph || '🎯'),
    h('div', { class: 'li-name' }, game.name),
    h('div', { class: 'li-dots' }, Array.from({ length: total }, (_, i) => h('span', { class: i < pos ? 'done' : i === pos ? 'cur' : '' }))));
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

function goHistory() {
  show(renderHistory({ onBack: () => goHome() }), { back: () => goHome() });
}

function goAdmin() {
  show(renderAdmin({ onBack: () => { sound.setEnabled(store.settings.sound); goHome(); } }), { back: () => goHome() });
}

// ---------------- Start ----------------
goHome();
// Einladungs- oder Ergebnislink für ein „Darts lernen“-Duell?
{
  const params = new URLSearchParams(location.search);
  if (params.has('vs')) {
    history.replaceState(null, '', location.pathname);
    learnFlow(appApi()).fromLink(params);
  }
}
const splash = document.getElementById('splash');
// Ablauf: Logo erscheint → Lauch zwinkert → sanft ausblenden → App
if (!isTsv()) setTimeout(() => splash.classList.add('wink'), 750);
setTimeout(() => splash.classList.remove('wink'), 1300);
setTimeout(() => splash.classList.add('hide'), 1650);
setTimeout(() => splash.remove(), 2300);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
  // Neue Version aktiv → einmal neu laden, damit keine alten Dateien gemischt werden
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
}
