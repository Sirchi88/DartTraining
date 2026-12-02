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

const appApi = () => ({ show, setKey: fn => { keyHandler = fn; }, home: goHome, startProgram });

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
      tile('', h('img', { class: `tile-art${isTsv() ? ' tsv' : ''}`, src: isTsv() ? 'icons/tsv.webp' : 'icons/mascot.webp', alt: '' }), 'TheLeek Trainingsprogramm', 'Festes Programm – läuft automatisch durch.', () => leekPreview()),
      tile('', h('span', { class: 'tile-art svg', html: ICONS.sliders }), 'Individuelles Trainingsprogramm', s.plans.length ? `${s.plans.length} gespeicherte${s.plans.length === 1 ? 'r Plan' : ' Pläne'}` : 'Eigenen Plan bauen und speichern.', () => customFlow(appApi()).start()),
      tile('', h('span', { class: 'tile-art svg', html: ICONS.learn }), 'Darts lernen', 'Rechnen, Finish-Wege, Caller, Quiz – auch im Duell.', () => learnFlow(appApi()).start()),
      tile('', h('img', { class: `tile-art ${isTsv() ? 'tsv' : 'thrower'}`, src: isTsv() ? 'icons/tsv.webp' : 'icons/thrower.webp', alt: '' }), 'Einzeltraining', 'Wenn’s auch mal nur eins sein darf.', () => goSingles()),
      s.versus ? tile('', isTsv() ? h('span', { class: 'tile-art tsv-duo' }, h('img', { src: 'icons/tsv.webp', alt: '' }), h('img', { src: 'icons/tsv.webp', alt: '' })) : h('img', { class: 'tile-art duel', src: 'icons/duel.webp', alt: '' }), '1vs1', 'Duell auf einem Gerät.', () => versusFlow(appApi()).start()) : null),
    h('p', { class: 'resume-hint' }, 'Konzentriert aufwärmen – dann ab ins Match. 🎯')));
}

// Design „TheLeek Diagonal“: Startseite mit schrägen, ineinandergreifenden Feldern
function diagonalHome(s, st) {
  const panel = (title, art, onClick, i) => h('button', { class: `diag ${i % 2 ? 'right' : 'left'}`, onClick },
    h('span', { class: 'diag-in' }, h('span', { class: 'diag-title' }, title), art));
  const items = [
    ['TheLeek Trainings­programm', h('img', { class: 'diag-art', src: 'icons/mascot.webp', alt: '' }), () => leekPreview()],
    ['Individuelles Trainings­programm', h('span', { class: 'diag-art svg', html: ICONS.sliders }), () => customFlow(appApi()).start()],
    ['Darts lernen', h('span', { class: 'diag-art svg', html: ICONS.learn }), () => learnFlow(appApi()).start()],
    ['Einzel­training', h('img', { class: 'diag-art', src: 'icons/thrower.webp', alt: '' }), () => goSingles()],
    ...(s.versus ? [['1vs1', h('img', { class: 'diag-art duel', src: 'icons/duel.webp', alt: '' }), () => versusFlow(appApi()).start()]] : []),
  ];
  show(h('section', { class: 'screen diag-home' },
    h('header', { class: 'home-head compact' },
      h('img', { src: 'icons/logo.webp', alt: 'DartsOfALeek Logo', width: 48, height: 48 }),
      h('h1', {}, 'Darttraining', h('small', {}, s.streakHome && st.days ? `🔥 ${st.days} Tag${st.days === 1 ? '' : 'e'} in Folge` : 'mit The Leek')),
      h('div', { class: 'home-actions' }, iconBtn('stats', 'Statistik', () => goHistory()), iconBtn('gear', 'Einstellungen', () => goAdmin()))),
    resumeCard(),
    h('div', { class: 'diag-stack' }, items.map(([t, art, fn], i) => panel(t, art, fn, i)))));
}

function leekPreview() {
  const games = store.settings.leekOrder.filter(o => o.on).map(o => o.id);
  if (!games.length) return toast('Keine Spiele aktiviert – im Admin-Bereich auswählen');
  programPreview(appApi(), {
    title: 'TheLeek Trainingsprogramm', sub: 'Festes Programm · Reihenfolge im Admin änderbar', games,
    params: { ...store.settings, ...leekParams() }, back: goHome,
    onStart: () => startProgram('leek', games, leekParams(), 'TheLeek Trainingsprogramm'),
  });
}
// Fixe Werte im TheLeek Programm
const leekParams = () => ({ warmupMin: 3, switchMin: 2, coMode: 'count', coCount: 10, seqHits: store.settings.seqLeekHits, seqBullHits: store.settings.seqLeekBull });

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
    ? `${session.mode === 'leek' ? 'TheLeek' : session.name || 'Individuell'} · Spiel ${session.pos + 1} von ${session.queue.length}`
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
      else { session.complete = true; if (session.mode === 'leek' || session.mode === 'custom') leekFinished(() => goSummary(), session.mode === 'leek' ? 'TheLeek Trainingsprogramm geschafft' : `${session.name || 'Individuelles Training'} geschafft`); else { sound.play('finish'); goSummary(); } }
    },
  };
  cleanup = game.mount(root, ctx) || null;
  if ((session.mode === 'leek' || session.mode === 'custom') && !returnTo) leekIntro(game, session.pos, session.queue.length, session.mode === 'leek' ? 'TheLeek Trainingsprogramm' : (session.name || 'Individuelles Training'));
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
