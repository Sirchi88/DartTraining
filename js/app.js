import { setBoardStyle, setRingStyle } from './board.js';
import { h, iconBtn, ICONS, confirmDialog, choiceDialog, toast, gameTile, glyphNode, Countdown, fmtClock, swipeRow } from './ui.js';
import { store, uid, resume } from './store.js';
import { GAMES, GAME_IDS, gameById } from './games/registry.js';
import { wakeLock } from './wakelock.js';
import { keyName, findKeyButton } from './keys.js';
import { sound } from './sound.js';
import { showInfo } from './info.js';
import { renderHistory } from './screens/history.js';
import { renderAdmin, applyTheme, profileCard, installCard } from './screens/admin.js';
import { playerCardEditor } from './playercard.js';
import { kpiTile } from './kpis.js';
import { enhanceSetups } from './setupui.js';
import { gameIntro } from './gameintro.js';
import { skillProfile } from './screens/dashboard.js';
import { renderSummary, readiness } from './screens/summary.js';
import { versusFlow, DUELS } from './screens/versus.js';
import { customFlow, programPreview } from './screens/custom.js';
import { learnFlow } from './screens/learn.js';
import { academyFlow } from './screens/academy.js';
import { gameCatOf, sortCats, gameList, catChips, favBar, lpHint } from './categories.js';
import { checkBadges } from './badges.js';
import { streak } from './calendar.js';
import { profiles } from './profile.js';
import { avatarInner, getAvatar } from './avatar.js';
import { fullscreenBtn, enterFullscreen } from './fullscreen.js';
import { planGlyph } from './planicons.js';
import { newsPill, newsDialog } from './news.js';

store.init(GAME_IDS);
applyTheme(store.settings.theme);
setBoardStyle(store.settings.boardStyle);
setRingStyle(store.settings.ringStyle);
const isTsv = () => store.settings.theme === 'tsv';
// Kopfzeile: TSV behält seinen Titel, sonst Wortmarke PORRO
const brandTitle = () => (isTsv() ? ['Darttraining', h('small', {}, 'mit PORRO')] : [h('img', { class: 'po-name', src: 'icons/porro-wort.svg', alt: 'PORRO', width: 300, height: 33 }), h('small', {}, 'Dein Darttraining')]);
export const brandLogo = () => (isTsv() ? 'icons/tsv.webp' : 'icons/porro-icon.svg');
sound.setEnabled(store.settings.sound);
// Display immer an (Einstellung) – sonst nur während eines Trainings
const syncAwake = () => (store.settings.keepAwake || session) ? wakeLock.on() : wakeLock.off();

const app = document.getElementById('app');

// Echte Displayhöhe messen: iOS-Homescreen-Apps (Statusleiste transparent) melden für 100 %/100dvh
// zu wenig Höhe → unten blieb ein leerer Streifen. Im Vollbild ist die App so hoch wie der Bildschirm.
function fitViewport() {
  let hgt = window.innerHeight;
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (standalone && ios) {
    const portrait = matchMedia('(orientation: portrait)').matches;
    const sh = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    if (sh > hgt && sh - hgt < 160) hgt = sh;
  }
  document.documentElement.style.setProperty('--app-h', `${hgt}px`);
}
fitViewport();
['resize', 'orientationchange', 'pageshow'].forEach(ev => window.addEventListener(ev, () => { fitViewport(); setTimeout(fitViewport, 300); }));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { requestAnimationFrame(fitViewport); return; }
  // Beim Wechsel in eine andere App: Sprachausgabe & Audio stoppen (iOS blockiert sonst beim Zurückkehren)
  try { window.speechSynthesis?.cancel(); } catch { /* egal */ }
  document.querySelectorAll('audio, video').forEach(m => { try { m.pause(); } catch { /* egal */ } });
});
let cleanup = null;          // Aufräumfunktion des aktuellen Screens
let keyHandler = null;       // Tastatur-Handler des aktiven Spiels
let backAction = null;       // Was „Zurück“ (Android/Browser) tun soll
let session = null;          // laufende Trainings-Session
let singleReturn = null;
let curTab = 'home';          // aktiver Reiter der Tab-Leiste     // Rücksprung nach Einzelspiel (z. B. Academy)

function show(screenEl, { back = null } = {}) {
  cleanup?.(); cleanup = null; keyHandler = null;
  // Fokus zurücksetzen: Tastatur-Eingaben landen direkt im neuen Screen
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
  document.querySelectorAll('.prog-tl').forEach(e => e.remove());
  backAction = back;
  // Tab-Leiste bleibt in allen Menüs stehen – nur in Spielen, Quiz und laufenden Trainings nicht
  const noTab = session || screenEl.classList.contains('no-tab') || screenEl.classList.contains('home3')
    || screenEl.querySelector('.game, .ib-close, .pro-tabbar')
    // Screens mit großem Start-Knopf unten: keine Tab-Leiste, damit nichts den Knopf verdeckt
    || screenEl.querySelector(':scope > .controls .btn.huge');
  app.replaceChildren(screenEl, ...(noTab ? [] : [tabbar(curTab)]));
  app.classList.toggle('with-tabbar', !noTab);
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
  // Ziffern gehen immer durch – auch während einer Intro-Animation (sonst wird die erste Zahl verschluckt)
  const isDigit = /^[0-9]$/.test(e.key);
  if (document.querySelector('.leek-intro') && !isDigit) { e.preventDefault(); return; }
  const gi = document.querySelector('.game-intro'); if (gi) { gi.click(); if (!isDigit) { e.preventDefault(); return; } }
  let tag = e.target?.tagName;
  // Unsichtbares oder entferntes Eingabefeld hat noch den Fokus → ignorieren, Taste geht an das Spiel
  if ((tag === 'INPUT' || tag === 'TEXTAREA') && (!e.target.isConnected || e.target.offsetParent === null || (document.querySelector('#app .sc-entry, #app .keypad') && !e.target.closest('.modal')))) { e.target.blur?.(); tag = 'BODY'; }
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

const appApi = () => { const api = { show, setKey: fn => { keyHandler = fn; }, home: goHome, startProgram, fixedPrograms, playGame: (id, after = null) => openSingle(id, after), learn: () => learnFlow(appApi()).start(), academy: () => academyFlow(appApi()).start() }; api.preview = o => programPreview(api, o); return api; };

// ---------------- Home ----------------
export function goHome() {
  goHomeInner();
  // Release Notes: dezente Pille oben auf der Startseite
  const pill = newsPill(id => openSingle(id, goHome));
  const scr = document.querySelector('#app .screen');
  if (pill && scr) {
    const anchor = scr.querySelector('.pro-hello, .home-head, header, .topbar');
    if (anchor) anchor.after(pill); else scr.prepend(pill);
  }
}
function goHomeInner() {
  curTab = 'home';
  if (session) endSession();
  setTimeout(checkBadges, 500);
  const s = store.settings;
  const st = streak();
  const tile = (cls, art, title, desc, onClick, snd) => h('button', { class: `mode-card ${cls}`, onClick, 'data-snd': snd || null },
    art, h('span', { class: 'title' }, title), h('span', { class: 'desc' }, desc));
  if (s.theme === 'pro') return proHome(s, st);
  if (s.theme === 'diagonal') return diagonalHome(s, st);
  if (['clean', 'today', 'dash'].includes(s.theme)) return templateHome(s, st);
  show(h('section', { class: 'screen' },
    h('header', { class: 'home-head' },
      h('img', { src: brandLogo(), alt: isTsv() ? 'TSV 1913 Ettringen' : 'PORRO', class: isTsv() ? '' : 'home-icon', width: 72, height: 72 }),
      h('h1', {}, ...brandTitle()),
      h('div', { class: 'home-actions' },
        iconBtn('gear', 'Auswertung & Einstellungen', () => goHub('stats')))),
    profiles.current.name ? h('button', { class: 'who-chip', onClick: () => goHub('settings') }, h('span', { html: ICONS.user }), `Servus ${profiles.current.name}`) : null,
    s.streakHome && st.days ? h('button', { class: 'streak-chip', onClick: () => goHub('stats') }, `🔥 ${st.days} Tag${st.days === 1 ? '' : 'e'} in Folge${st.today ? '' : ' – heute noch trainieren!'}`) : null,
    h('div', { class: 'mode-cards' },
      tile('', h('img', { class: `tile-art${isTsv() ? ' tsv' : ''}`, src: isTsv() ? 'icons/tsv.webp' : 'icons/mascot.webp', alt: '' }), 'Trainingsprogramm', `TheLeek WarmUp${s.plans.length ? ` + ${s.plans.length} eigene${s.plans.length === 1 ? 'r Plan' : ' Pläne'}` : ' und eigene Pläne'}.`, () => customFlow(appApi()).start()),
      tile('', h('img', { class: `tile-art ${isTsv() ? 'tsv' : 'thrower'}`, src: isTsv() ? 'icons/tsv.webp' : 'icons/thrower.webp', alt: '' }), 'Einzeltraining', 'Wenn’s auch mal nur eins sein darf.', () => goSingles()),
      s.versus ? tile('versus', isTsv() ? h('span', { class: 'tile-art tsv-duo' }, h('img', { src: 'icons/tsv.webp', alt: '' }), h('img', { src: 'icons/tsv.webp', alt: '' })) : h('img', { class: 'tile-art duel', src: 'icons/duel.webp', alt: '' }), 'Versus', 'Duell auf einem Gerät.', () => versusFlow(appApi()).start()) : null,
      tile('', h('span', { class: 'tile-art svg', html: ICONS.academy }), 'Leek Academy', 'Vom Anfänger zum Profi: Lektionen, Mental-Tipps, Level-Challenges.', () => academyFlow(appApi()).start()),
      tile('', h('span', { class: 'tile-art svg', html: ICONS.learn }), 'Darts Theorie', 'Rechnen, Finish-Wege, Caller, Quiz – auch im Duell.', () => learnFlow(appApi()).start())),
    h('p', { class: 'resume-hint' }, 'Konzentriert aufwärmen – dann ab ins Match. 🎯')));
}

// ---------- Design „Pro“ (Standard): Kopf mit Profil, 3 eigene Kennzahlen, Fokus, Kacheln, Tab-Leiste ----------
const FOCUS_GAME = { scoring: 'hundred', triple: 'atcTriple', double: 'd27', checkout: 'catch40', bull: 'bullhunter', clutch: 'pressure', cricket: 'cricket' };
const initials = n => String(n || '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
function tabbar(active) {
  const s = store.settings;
  const tab = (k, ic, label, go) => h('button', { class: `pt-tab${active === k ? ' on' : ''}`, onClick: () => { curTab = k; go(); }, 'aria-current': active === k ? 'page' : null }, hIc(ic, 'pt-ic'), h('span', {}, label));
  return h('nav', { class: 'pro-tabbar' },
    tab('home', 'home', 'Home', goHome),
    tab('stats', 'chart', 'Stats', goStats),
    tab('set', 'gear', 'Einstellungen', goSettings),
    tab('more', 'more', 'Mehr', goMore));
}
function proHome(s, st) {
  curTab = 'home';
  const name = profiles.current.name || s.vsNames?.[0] || '';
  const kpiBox = h('div', { class: 'pro-kpis' });
  const paintKpis = () => kpiBox.replaceChildren(...store.settings.homeKpis.map((k, i) => kpiTile(k, i, paintKpis)));
  paintKpis();
  const tile = (ic, title, sub, go, cls = '') => h('button', { class: `pro-tile ${cls}`, onClick: go }, hIc(ic, 'pt-tile-ic'), h('b', {}, title), h('small', {}, sub));
  const qs = quickStartBar();
  const first = name ? name.split(' ')[0] : '';
  show(h('section', { class: 'screen pro' },
    h('div', { class: 'pro-scroll' },
      h('header', { class: 'pro-top' },
        h('div', { class: 'pro-brand' }, h('span', { class: 'pb-wrap' }, h('img', { src: isTsv() ? brandLogo() : 'icons/porro-icon.svg', alt: '', width: 42, height: 42, class: isTsv() ? '' : 'pb-icon' }), introDart()), h('div', {}, ...(isTsv() ? [h('b', {}, 'Darttraining'), h('small', {}, 'mit PORRO')] : brandTitle()))),
        h('div', { class: 'pro-top-r' }, fullscreenBtn('icon-btn fs-btn'), getAvatar() ? null : h('button', { class: 'pro-avatar', onClick: goMore, 'aria-label': 'Profil & Mehr' }, avatarInner(name, hIc('user', 'pa-ic'))))),
      h('div', { class: 'pro-hello' },
        getAvatar() ? h('button', { class: 'ph-av', onClick: () => subPage('Profil', () => profileCard(goMore)), 'aria-label': 'Profilbild' }, h('img', { src: getAvatar(), alt: '' })) : null,
        h('div', { class: 'ph-txt' },
          h('h1', {}, `${greet()}${first ? `, ${first}` : ''}`),
          st.days ? h('span', { class: 'pro-streak' }, hIc('flame', 'ps-ic flame-live'), `${st.days} Tag${st.days === 1 ? '' : 'e'} in Folge${st.today ? ' ✓' : ' · heute noch nicht'}`) : h('span', { class: 'pro-streak dim' }, st.today ? 'Heute schon trainiert ✓' : 'Bereit fürs Board?'))),
      kpiBox,
      h('p', { class: 'pro-hint' }, 'Kennzahl antippen → Wert & Ziel selbst wählen'),
      qs.el,
      h('div', { class: 'pro-grid' },
        tile('list', 'Trainingspläne', s.plans.length ? `${s.plans.length} eigene · Wochenplan` : 'Eigene Tages- & Wochenpläne', () => customFlow(appApi()).start()),
        tile('dart', 'Einzeltraining', `${GAMES.length} Spiele`, () => goSingles()),
        s.versus ? tile('duel', 'Versus', 'Duell auf einem Gerät', () => versusFlow(appApi()).start()) : null,
        tile('academy', 'Leek Academy', 'Lektionen, Theorie, Level', () => academyFlow(appApi()).start()),
        tile('learn', 'Darts Theorie', 'Rechnen, Finish-Wege, Quiz', () => learnFlow(appApi()).start())))));
  countUp(kpiBox);
  cleanup = qs.stop;
}
// Dart fliegt beim ersten Öffnen einmal ins Logo
let dartShown = false;
function introDart() {
  if (dartShown || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  dartShown = true;
  return h('span', { class: 'pb-dart', 'aria-hidden': 'true', html: '<svg viewBox="0 0 60 12"><path d="M0 6h14" stroke="#cfd3c8" stroke-width="2"/><rect x="14" y="3.5" width="20" height="5" rx="2" fill="#8d938a"/><path d="M34 6h6" stroke="#5c625a" stroke-width="3"/><path d="M40 6 60 0v12z" fill="#7CC242"/></svg>' });
}
// Kennzahlen zählen kurz hoch
function countUp(box) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  box.querySelectorAll('.pk-val').forEach(el => {
    const tn = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.textContent));
    if (!tn) return;
    const txt = tn.textContent, m = txt.match(/-?\d+(?:[.,]\d+)?/);
    if (!m) return;
    const dec = (m[0].split(/[.,]/)[1] || '').length, sep = m[0].includes(',') ? ',' : '.';
    const to = parseFloat(m[0].replace(',', '.'));
    const t0 = performance.now(), dur = 700;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), v = to * (1 - Math.pow(1 - k, 3));
      tn.textContent = txt.replace(m[0], v.toFixed(dec).replace('.', sep));
      if (k < 1 && tn.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
// Schnellstart-Leiste: bis zu 3 Plätze, wischbar, wechselt alle 5 s
function quickStartBar() {
  const list = store.settings.quickStarts.map(quickItem).filter(Boolean);
  const edit = i => editQuickStart(i);
  if (!list.length) {
    return { stop: () => {}, el: h('section', { class: 'qs-bar empty' },
      h('div', { class: 'qs-head' }, h('span', { class: 'label' }, 'Schnellstart')),
      h('button', { class: 'qs-empty', onClick: () => edit(0) },
        h('span', { class: 'qs-plus', html: ICONS.plus }),
        h('span', { class: 'qs-et' }, h('b', {}, 'Leg deinen Schnellstart fest'), h('small', {}, 'Bis zu 5 Spiele, Trainings oder Versus-Duelle – auf der Startseite mit einem Tipp starten.')))) };
  }
  const track = h('div', { class: 'qs-track' },
    list.map((q, i) => h('div', { class: 'qs-slide' },
      h('button', { class: 'qs-card', 'data-snd': 'start', onClick: () => q.go() },
        glyphNode(q.glyph, `qs-wm${String(q.glyph).startsWith('@') ? ' ic' : String(q.glyph).length > 2 ? ' long' : ''}`),
        glyphNode(q.glyph, `qs-glyph${String(q.glyph).startsWith('@') ? ' ic' : String(q.glyph).length > 2 ? ' mid' : ''}`),
        h('span', { class: 'qs-txt' }, h('small', {}, `Schnellstart${list.length > 1 ? ` ${i + 1}/${list.length}` : ''}`), h('b', {}, q.name),
          q.kind ? h('span', { class: 'qs-meta' }, h('em', { class: `qs-chip ${q.kind === 'Versus' ? 'vs' : ''}` }, q.kind), q.info ? h('i', {}, q.info) : null) : h('span', {}, q.sub)),
        hIc('play', 'qs-go')))),
    list.length < 5 ? h('div', { class: 'qs-slide add' }, h('button', { class: 'qs-add', onClick: () => edit(list.length) }, h('span', { class: 'qs-plus', html: ICONS.plus }), h('span', {}, 'Platz hinzufügen'))) : null);
  const n = track.children.length;
  const dots = h('div', { class: 'qs-dots' }, Array.from({ length: n }, (_, i) => h('button', { class: 'qs-dot', 'aria-label': `Platz ${i + 1}`, onClick: () => { go(i); pause(); } })));
  let cur = 0, timer = null, resumeAt = 0;
  const go = i => { cur = (i + n) % n; const sl = track.children[cur]; if (track.scrollWidth > track.clientWidth + 4) track.scrollTo({ left: sl.offsetLeft - track.offsetLeft - (track.clientWidth - sl.clientWidth) / 2, behavior: 'smooth' }); mark(); };
  const mark = () => { [...dots.children].forEach((d, i) => d.classList.toggle('on', i === cur)); [...track.children].forEach((c, i) => c.classList.toggle('on', i === cur)); };
  const pause = () => { resumeAt = Date.now() + 10000; };
  track.addEventListener('pointerdown', pause, { passive: true });
  track.addEventListener('scroll', () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0, bd = 1e9;
    [...track.children].forEach((c, i) => { const d = Math.abs(c.offsetLeft - track.offsetLeft + c.clientWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
    if (best !== cur) { cur = best; mark(); }
  }, { passive: true });
  const rotN = list.length; // nur echte Plätze automatisch durchwechseln
  if (rotN > 1) timer = setInterval(() => { if (!track.isConnected) return clearInterval(timer); if (Date.now() < resumeAt || document.hidden) return; go(cur + 1 >= rotN ? 0 : cur + 1); }, 5000);
  mark();
  return { stop: () => clearInterval(timer), el: h('section', { class: 'qs-bar', style: { '--qs-n': n } },
    h('div', { class: 'qs-head' }, h('span', { class: 'label qs-lbl' }, 'Schnellstart', h('button', { class: 'qs-gear', 'aria-label': 'Schnellstart einstellen', html: ICONS.gear, onClick: quickManager })), n > 1 ? dots : null), track) };
}
// Stats als eigener Reiter (Pro-Design)
function goStats() {
  if (store.settings.theme !== 'pro') return goHub('stats');
  curTab = 'stats';
  const body = renderHistory({ onBack: goHome });
  body.classList.add('hub-body');
  show(h('section', { class: 'screen hub pro-sub' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', goHome), h('h2', {}, 'Statistik')),
    body), { back: goHome });
}
// „Mehr“: Profil, Spielerkarte, Einstellungen, Academy, Lernen, App installieren
function goMore() {
  curTab = 'more';
  const s = store.settings;
  const name = profiles.current.name || s.vsNames?.[0] || '';
  const row = (ic, title, sub, go) => h('button', { class: 'hx-row', onClick: go }, hIc(ic), h('span', { class: 'hx-txt' }, h('b', {}, title), h('small', {}, sub)), h('span', { class: 'hx-chev', html: ICONS.back }));
  const back = goHome;
  show(h('section', { class: 'screen pro-sub more' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', back), h('h2', {}, 'Mehr')),
    h('div', { class: 'scroll' },
      h('div', { class: 'more-head' }, h('span', { class: 'pro-avatar big' }, avatarInner(name, hIc('user', 'pa-ic'))), h('div', {}, h('b', {}, name || 'Ohne Name'), h('small', {}, profiles.list.length > 1 ? `${profiles.list.length} Spieler auf diesem Gerät` : 'Lokales Profil – alles bleibt auf dem Gerät'))),
      h('div', { class: 'hx-list' },
        row('user', 'Profil', 'Name ändern, Spieler wechseln oder anlegen', () => subPage('Profil', () => profileCard(goMore))),
        row('trophy', 'Spielerkarte', 'Spitzname, Darts, Walk-on – wie bei der WM', () => subPage('Spielerkarte', () => playerCardEditor())),
        row('gear', 'Einstellungen', 'Darstellung, Caller, Programme, Daten', goSettings),
        row('chart', 'Statistik', 'Dashboard, Verlauf, Rekorde', goStats),
        row('star', 'Neuigkeiten', 'Neue Spiele & Änderungen', () => newsDialog(id => openSingle(id, goMore))),
        row('academy', 'Leek Academy', 'Einstufung, Lektionen, Theorie', () => academyFlow(appApi()).start()),
        row('learn', 'Darts Theorie', 'Rechnen, Finish-Wege, Caller, Quiz', () => learnFlow(appApi()).start()),
        row('phone', 'App auf den Homescreen', 'Vollbild & offline', () => subPage('App installieren', () => installCard(goMore)))),
      h('a', { class: 'donate', href: 'https://www.paypal.me/sirchdani', target: '_blank', rel: 'noopener' }, '♥ Spende – danke für deine Unterstützung'))), { back });
}
// Einstellungen als eigener Reiter
function goSettings() {
  curTab = 'set';
  const back = () => { sound.setEnabled(store.settings.sound); syncAwake(); goHome(); };
  show(h('section', { class: 'screen pro-sub flush' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', back), h('h2', {}, 'Einstellungen')),
    renderAdmin({ onBack: back, embedded: true })), { back });
}
function subPage(title, build, flush = false) {
  const back = () => { sound.setEnabled(store.settings.sound); syncAwake(); goMore(); };
  const content = build();
  show(h('section', { class: `screen pro-sub${flush ? ' flush' : ''}` },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', back), h('h2', {}, title)),
    flush ? content : h('div', { class: 'scroll' }, content)), { back });
}

// ---------- Startseiten-Vorlagen: Clean List · Heute-Karte · Dashboard mit Tab-Leiste ----------
const HOME_ITEMS = s => [
  { k: 'prog', ic: 'list', short: 'Programme', title: 'Trainingsprogramm', sub: `TheLeek WarmUp${s.plans.length ? ` · ${s.plans.length} eigene` : ' & eigene Pläne'}`, go: () => customFlow(appApi()).start() },
  { k: 'single', ic: 'dart', title: 'Einzeltraining', sub: `${GAMES.length} Spiele – such dir eins aus`, go: () => goSingles() },
  s.versus ? { k: 'vs', ic: 'duel', title: 'Versus', sub: 'Duell auf einem Gerät', go: () => versusFlow(appApi()).start() } : null,
  { k: 'academy', ic: 'academy', short: 'Academy', title: 'Leek Academy', sub: 'Lektionen, Mental-Tipps, Level-Challenges', go: () => academyFlow(appApi()).start() },
  { k: 'learn', ic: 'learn', short: 'Lernen', title: 'Darts Theorie', sub: 'Rechnen, Finish-Wege, Caller, Quiz', go: () => learnFlow(appApi()).start() },
].filter(Boolean);
const lastSession = () => [...store.sessions].sort((a, b) => (b.end || b.start) - (a.end || a.start))[0] || null;
const weekCount = () => { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return store.sessions.filter(x => x.start >= d.getTime()).length; };
const sessName = x => x?.name || ({ leek: 'TheLeek WarmUp', custom: 'Eigener Plan', single: gameById(x?.results?.[0]?.gameId)?.name || 'Einzeltraining' })[x?.mode] || 'Training';
const greet = () => { const hr = new Date().getHours(); return hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Servus' : 'Guten Abend'; };
const hIc = (name, cls = 'hx-ic') => h('span', { class: cls, html: ICONS[name] });

// Schnellstart-Platz → Anzeige + Start (TheLeek-Programm, eigener Plan oder Einzelspiel)
function quickItem(q) {
  if (!q) return null;
  if (q.t === 'game') { const g = gameById(q.id); return g ? { kind: 'Einzeltraining', info: g.tile || '', name: g.name, sub: 'Einzeltraining', glyph: g.glyph, go: () => openSingle(g.id, goHome) } : null; }
  if (q.t === 'plan') { const p = store.settings.plans.find(x => x.id === q.id); return p ? { name: p.name, sub: `Eigener Plan · ${p.games.length} Spiele`, glyph: planGlyph(p), go: () => startProgram('custom', p.games, p.params, p.name, { icon: p.icon }) } : null; }
  if (q.t === 'vs') { const d = DUELS.find(x => x.id === q.id); return d ? { kind: 'Versus', info: String(d.desc || '').replace('X', store.settings.vsChecks), name: d.name, sub: 'Versus-Duell', glyph: d.glyph || '@duel', go: () => versusFlow(appApi()).quick(d.id) } : null; }
  if (q.t === 'leek' || q.t === 'fixed') { const k = q.id || 'leek'; const F = FIXED[k]; return F ? { name: F.name, sub: 'TheLeek-Programm', glyph: F.glyph || '@leaf', go: () => fixedPreview(k, goHome) } : null; }
  return null;
}
const quickStart = () => quickItem(store.settings.quickStarts[0]) || quickItem({ t: 'leek' });
// Schnellstart verwalten: 5 Plätze, antippen = ändern, nach links wischen = leeren
function quickManager() {
  const root = document.getElementById('modal-root');
  const paint = () => {
    const qs = store.settings.quickStarts;
    body.replaceChildren(...[0, 1, 2, 3, 4].map(i => {
      const q = qs[i] ? quickItem(qs[i]) : null;
      if (i > qs.length) return null;
      const row = h('button', { class: `qm-row${q ? '' : ' empty'}`, onClick: () => { back.remove(); editQuickStart(i); } },
        h('span', { class: 'qm-n' }, i + 1),
        q ? glyphNode(q.glyph, `qm-g${String(q.glyph).startsWith('@') ? ' ic' : ''}`) : h('span', { class: 'qm-g plus', html: ICONS.plus }),
        h('span', { class: 'qm-t' }, h('b', {}, q ? q.name : 'Platz hinzufügen'), h('small', {}, q ? q.sub : 'Spiel oder Training wählen')),
        h('span', { class: 'qm-chev', html: ICONS.back }));
      return q ? swipeRow(row, [{ label: 'Leeren', icon: 'trash', cls: 'del', onClick: () => { const a = [...store.settings.quickStarts]; a.splice(i, 1); store.saveSettings({ ...store.settings, quickStarts: a }); paint(); rerender(); } }]) : row;
    }));
  };
  const rerender = () => { if (curTab === 'home' || !curTab) goHome(); };
  const body = h('div', { class: 'qm-list' });
  const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) back.remove(); } },
    h('div', { class: 'modal qm-modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'xs-top' }, h('h3', {}, 'Schnellstart'), h('button', { class: 'icon-btn', 'aria-label': 'Schließen', html: ICONS.close, onClick: () => back.remove() })),
      h('p', { class: 'muted small-text' }, 'Bis zu 5 Plätze. Antippen = ändern · nach links wischen = leeren.'),
      body));
  paint();
  root.append(back);
}
function editQuickStart(idx = 0) {
  const root = document.getElementById('modal-root');
  const qs = [...store.settings.quickStarts];
  const cur = qs[idx] || {};
  const set = q => { back.remove(); if (q) qs[idx] = q; else qs.splice(idx, 1); store.saveSettings({ ...store.settings, quickStarts: qs.filter(Boolean).slice(0, 5) }); if (q) toast(`Schnellstart ${Math.min(idx + 1, qs.length)}: ${quickItem(q)?.name || ''}`); goHome(); };
  const isCur = (t, id) => cur.t === t && cur.id === id;
  const progs = [...Object.entries(FIXED).map(([k, F]) => ({ id: `__${k}`, k, glyph: F.glyph || '@leaf', name: F.name, tile: 'TheLeek-Programm' })), ...store.settings.plans.map(p => ({ id: p.id, glyph: planGlyph(p), name: p.name, tile: `${p.games.length} Spiele` }))];
  const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) back.remove(); } },
    h('div', { class: 'modal fav-modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'xs-top' }, h('h3', {}, `Schnellstart ${idx + 1} wählen`), h('button', { class: 'icon-btn', 'aria-label': 'Schließen', 'data-key': 'Escape', html: ICONS.close, onClick: () => back.remove() })),
      h('p', { class: 'muted small-text' }, 'Was soll auf diesem Platz mit einem Tipp losgehen?'),
      qs[idx] ? h('button', { class: 'btn ghost small danger-text', style: { marginBottom: '8px' }, onClick: () => set(null) }, 'Platz leeren') : null,
      gameList({ items: progs, cats: [{ id: 'prog', name: 'Trainingsprogramme' }], catOf: () => 'prog', mark: it => (it.k ? (cur.t === 'leek' || cur.t === 'fixed') && (cur.id || 'leek') === it.k : isCur('plan', it.id)),
        onPick: it => set(it.k ? { t: 'fixed', id: it.k } : { t: 'plan', id: it.id }) }),
      gameList({ items: GAMES, cats: sortCats(store.settings.categories), catOf: gameCatOf(store.settings), mark: g => isCur('game', g.id), onPick: g => set({ t: 'game', id: g.id }) }),
      gameList({ items: DUELS.map(d => ({ ...d, desc: String(d.desc || '').replace('X', store.settings.vsChecks) })), cats: [{ id: 'vs', name: 'Versus-Duelle' }], catOf: () => 'vs', mark: d => isCur('vs', d.id), onPick: d => set({ t: 'vs', id: d.id }) })));
  root.append(back);
}
function templateHome(s, st) {
  const t = s.theme;
  const items = HOME_ITEMS(s);
  const brand = h('div', { class: 'hx-brand' }, h('img', { src: brandLogo(), class: 'pb-icon', alt: '', width: 40, height: 40 }), h('div', {}, ...(isTsv() ? [h('b', {}, 'Darttraining'), h('small', {}, 'mit PORRO')] : brandTitle())));
  const streakEl = s.streakHome && st.days ? h('span', { class: 'hx-streak' }, hIc('flame', 'hx-mini'), `${st.days} Tag${st.days === 1 ? '' : 'e'}`) : null;
  const row = it => h('button', { class: 'hx-row', onClick: it.go }, hIc(it.ic), h('span', { class: 'hx-txt' }, h('b', {}, it.title), h('small', {}, it.sub)), h('span', { class: 'hx-chev', html: ICONS.back }));
  const last = lastSession();
  if (t === 'clean') {
    return show(h('section', { class: 'screen hx hx-clean' },
      h('header', { class: 'hx-top' }, brand, streakEl),
        h('div', { class: 'hx-list' }, items.map(row)),
      h('div', { class: 'hx-foot' },
        h('button', { class: 'hx-link', onClick: () => goHub('stats') }, hIc('chart', 'hx-mini'), 'Auswertung'),
        h('button', { class: 'hx-link', onClick: () => goHub('settings') }, hIc('gear', 'hx-mini'), 'Einstellungen'))));
  }
  if (t === 'today') {
    const today = h('div', { class: 'hx-today' },
      h('div', { class: 'hxt-label' }, new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })),
      h('div', { class: 'hxt-title' }, st.today ? 'Heute schon trainiert ✓' : 'Heute: TheLeek WarmUp'),
      h('div', { class: 'hxt-sub' }, st.today ? 'Noch eine Runde? Dein Standard-Programm wartet.' : 'Warm-up, 20–17 & Bull, ATC, 20 Switch, Doppel, Checkouts.'),
      h('div', { class: 'hxt-kpis' },
        h('span', {}, h('b', {}, st.days || 0), 'Tage Serie'),
        h('span', {}, h('b', {}, weekCount()), 'diese Woche'),
        h('span', {}, h('b', {}, last ? agoTxt(last.end || last.start) : '–'), 'zuletzt')),
      h('button', { class: 'btn huge primary hxt-go', 'data-snd': 'start', onClick: () => fixedPreview('leek', goHome) }, st.today ? 'Nochmal starten' : 'Training starten'));
    return show(h('section', { class: 'screen hx hx-todayh' },
      h('header', { class: 'hx-top' }, h('div', { class: 'hx-greet' }, h('small', {}, greet()), h('b', {}, profiles.current.name || s.vsNames?.[0] || 'Leek-Fan')),
        h('div', { class: 'hx-acts' }, iconBtn('stats', 'Auswertung', () => goHub('stats')), iconBtn('gear', 'Einstellungen', () => goHub('settings')))),
      today,
      h('div', { class: 'hx-grid' }, items.map(it => h('button', { class: 'hx-tile', onClick: it.go }, hIc(it.ic), h('b', {}, it.short || it.title))))));
  }
  // Dashboard mit Tab-Leiste
  const kpi = (label, value, ic) => h('div', { class: 'hx-kpi' }, hIc(ic, 'hx-mini'), h('b', {}, value), h('small', {}, label));
  const x01 = store.list('x01Runs').slice(-10);
  const x01Avg = x01.length ? (x01.reduce((a, r) => a + (r.avg || 0), 0) / x01.length).toFixed(1).replace('.', ',') : '–';
  const co = store.checkoutRuns.slice(-10);
  const coQ = co.length ? `${Math.round(co.reduce((a, r) => a + r.checks, 0) / Math.max(1, co.reduce((a, r) => a + r.attempts, 0)) * 100)}%` : '–';
  const qs = quickStart();
  return show(h('section', { class: 'screen hx hx-dash' },
    h('header', { class: 'hx-top' }, brand, h('div', { class: 'hx-right' }, isTsv() ? null : h('span', { class: 'hx-slogan', 'aria-label': 'Grown on the oche.' }, 'Grown on the oche.'), streakEl)),
    h('div', { class: 'hx-kpis' }, kpi('Serie', st.days || 0, 'flame'), kpi('Diese Woche', weekCount(), 'calendar'), kpi('x01 Ø', x01Avg, 'chart'), kpi('Checkout', coQ, 'checkTarget')),
    quickStartBar().el,
    // Kacheln im Einzeltraining-Stil: großes Symbol im Eck, nach hinten versetzt
    h('div', { class: 'bt-grid hx-tiles' }, items.map((it, k) => h('button', { class: `bt${k === 0 ? ' accent' : ''}`, onClick: it.go },
      h('span', { class: 'bt-wm ic', html: ICONS[it.ic] || '' }),
      h('b', { class: 'bt-name' }, it.title === 'Trainingsprogramm' ? 'Trainings\u00ADprogramm' : it.title),
      h('small', { class: 'bt-desc' }, it.sub))))));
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
  show(h('section', { class: 'screen home3' }, board));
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

// Festes Programm: TheLeek WarmUp (Reihenfolge jeweils im Admin änderbar)
const FIXED = {
  leek: { name: 'TheLeek WarmUp', key: 'leekOrder', glyph: '@leaf', desc: 'Das Standard-Programm zum Einspielen.' },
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
  if (meta.icon) session.icon = meta.icon;
  session.pos = 0;
  runGame(queue[0]);
}

// ---------------- Einzeltraining ----------------
const agoTxt = ts => {
  const d = Math.floor((Date.now() - ts) / 86400000);
  return d <= 0 ? 'heute' : d === 1 ? 'gestern' : d < 7 ? `vor ${d} Tagen` : new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
};
let singlesCat = 'all';
function lastPlayed() {
  const last = {};
  for (const ses of store.sessions) for (const r of ses.results || []) if (!last[r.gameId] || r.at > last[r.gameId]) last[r.gameId] = r.at;
  return last;
}
function goSingles() {
  const s = store.settings;
  const catOf = gameCatOf(s);
  const cats = sortCats(s.categories).filter(c => GAMES.some(g => catOf(g) === c.id));
  if (singlesCat !== 'all' && !cats.some(c => c.id === singlesCat)) singlesCat = 'all';
  const play = g => openSingle(g.id);
  const listBox = h('div', {});
  const chipsBox = h('div', {});
  const paint = () => {
    chipsBox.replaceChildren(catChips(cats, singlesCat, c => { singlesCat = c; paint(); }));
    listBox.replaceChildren(gameList({ items: GAMES.map(g => ({ ...g, saved: !!resume.get(g.id) })), cats, catOf, onPick: play, onInfo: g => showInfo(g), filter: singlesCat }));
  };
  const favs = Array.isArray(s.singleFavs) ? s.singleFavs : [];
  const recentRow = favBar({ favs, items: GAMES, cats, catOf, onPick: play, onChange: f => { store.saveSettings({ ...store.settings, singleFavs: f }); goSingles(); } });
  paint();
  show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', goHome), h('h2', {}, 'Einzeltraining', h('span', { class: 'sub' }, `${GAMES.length} Spiele`))),
    h('div', { class: 'scroll sg-screen' }, lpHint(), chipsBox, recentRow, listBox)),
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

// Einzelspiel öffnen: gibt es einen gespeicherten Spielstand für genau diesen Modus → fragen
function openSingle(gameId, after = null) {
  const r = resume.get(gameId);
  const start = data => { singleReturn = after; newSession('single'); runGame(gameId, { resumeData: data }); };
  if (!r) return start(null);
  const when = new Date(r.savedAt).toLocaleString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const close = () => back.remove();
  const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) close(); } },
    h('div', { class: 'modal arch-modal', role: 'dialog' },
      glyphNode(gameById(gameId)?.glyph || '@play', 'arch-ic'),
      h('h3', {}, 'Spielstand im Archiv'),
      h('p', {}, h('b', {}, r.label)),
      h('p', { class: 'muted small-text' }, `gespeichert ${when}`),
      h('div', { class: 'btn-col' },
        h('button', { class: 'btn primary', 'data-key': 'Enter', 'data-snd': 'start', onClick: () => { close(); start(r.data); } }, 'Fortsetzen'),
        h('button', { class: 'btn ghost', 'data-key': 'n', onClick: () => { close(); start(null); } }, 'Neu starten'),
        h('button', { class: 'btn ghost small', 'data-key': 'Escape', onClick: close }, 'Zurück'))));
  document.getElementById('modal-root').append(back);
}

function runGame(gameId, { autoStart = false, returnTo = null, resumeData = null } = {}) {
  const game = gameById(gameId);
  const startedAt = Date.now();
  const root = h('div', { class: 'game' });
  const inProgram = (session.mode === 'leek' || session.mode === 'custom') && !returnTo;
  const sub = inProgram
    ? `${session.name || (session.mode === 'leek' ? 'TheLeek' : 'Individuell')} · Spiel ${session.pos + 1} von ${session.queue.length}`
    : returnTo === 'summary' ? 'Zusatzrunde' : 'Einzeltraining';

  let dirty = false; // erst nachfragen, wenn wirklich etwas eingestellt oder gespielt wurde
  const exit = async () => {
    const saved = !inProgram && resume.get(gameId)?.savedAt > startedAt;
    if (dirty || inProgram && session.results.length) {
      if (saved) {
        const v = await choiceDialog({ title: 'Spiel verlassen?', text: 'Unterbrechen: Spielstand bleibt im Archiv. Abbrechen: Spielstand wird gelöscht und nicht gewertet.',
          options: [[null, 'Weiterspielen', 'primary'], ['pause', 'Unterbrechen'], ['quit', 'Abbrechen & löschen', 'fail']] });
        if (!v) return;
        if (v === 'quit') resume.clear(gameId);
      } else {
        const ok = await confirmDialog({
          title: inProgram ? 'Training beenden?' : 'Spiel abbrechen?',
          text: inProgram ? 'Das Training wird beendet, bisherige Ergebnisse werden ausgewertet.' : 'Dieses Spiel wird nicht gewertet.',
          ok: inProgram ? 'Training beenden' : 'Abbrechen', cancel: 'Weiterspielen', danger: true,
        });
        if (!ok) return;
      }
    }
    if (returnTo === 'summary') goSummary();
    else if (session.mode === 'single') { endSession(); const r = singleReturn; singleReturn = null; r ? r() : goSingles(); }
    else if (session.results.length) goSummary();
    else goHome();
  };

  // Uhren im Trainingsplan: Gesamtzeit (dezent) + Spieluhr für Spiele ohne Countdown
  Countdown.live.clear();
  const totalEl = h('span', { class: 'sess-total', title: 'Gesamtzeit des Trainings' });
  const gameClock = h('span', { class: 'game-clock', title: 'Dauer dieses Spiels', hidden: true }, h('span', { class: 'gc-ic', html: ICONS.clockRun }), h('b', {}, '0:00'));
  let playMs = 0, lastT = Date.now();
  const paintClocks = () => {
    const now = Date.now(), dt = now - lastT; lastT = now;
    const total = fmtClock(now - session.start);
    totalEl.textContent = matchMedia('(min-width: 700px)').matches ? total : `Gesamt ${total}`;
    document.querySelectorAll('.ptl-total').forEach(e => { e.textContent = total; });
    const inSetup = !!root.querySelector('.setup-card');
    const timed = Countdown.live.size > 0 || root.querySelector('.is-timed');
    if (!inSetup && !root.querySelector('.result-screen, .res-hero')) playMs += dt;
    gameClock.hidden = inSetup || !!timed || playMs < 1000;
    gameClock.lastChild.textContent = fmtClock(playMs);
  };
  const clockIv = inProgram ? setInterval(() => root.isConnected ? paintClocks() : clearInterval(clockIv), 1000) : null;

  // Automatisches Vollbild nur einmal pro Training – wer es verlässt, bleibt draußen
  if (store.settings.fullscreenGames && !session.fsAuto) { session.fsAuto = true; enterFullscreen(); }
  show(h('section', { class: 'screen' },
    h('div', { class: 'topbar' },
      h('button', { class: 'icon-btn info-btn', 'aria-label': 'Spielerklärung', title: 'So geht’s', html: ICONS.info, onClick: () => showInfo(game) }),
      h('h2', {}, game.name, h('span', { class: 'sub' }, sub, inProgram ? totalEl : null)),
      inProgram ? gameClock : null,
      fullscreenBtn(),
      iconBtn('close', 'Spiel verlassen', exit)),
    root),
  { back: exit });

  const ctx = {
    settings: inProgram ? { ...store.settings, ...session.params } : store.settings,
    leek: inProgram,
    program: inProgram ? session.mode : null,
    autoStart,
    resume: resumeData,
    onKey: fn => { keyHandler = fn ? e => { dirty = true; return fn(e); } : null; },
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
      else { session.complete = true; if (session.mode === 'leek' || session.mode === 'custom') leekFinished(() => goSummary()); else { sound.play('finish'); goSummary(); } }
    },
  };
  const c0 = game.mount(root, ctx) || null;
  const unSetup = enhanceSetups(root, game);
  cleanup = () => { c0?.(); unSetup(); if (clockIv) clearInterval(clockIv); };
  if (!inProgram && !returnTo && !resumeData) gameIntro(game);
  const markDirty = e => { if (!e.target.closest?.('.info-btn')) dirty = true; };
  root.addEventListener('click', markDirty);
  root.addEventListener('input', markDirty);

  if (inProgram) {
    document.body.append(progTimeline());
    paintClocks();
    leekIntro(game, session.pos, session.queue.length, session.name || 'Training');
  }
}

// ---------------- Trainings-Timeline (Handy: rechts einklappbar · PC: unten) ----------------
function progTimeline() {
  const { queue, pos } = session;
  // Handy: standardmäßig eingeklappt (antippen öffnet), PC: offen
  const wide = matchMedia('(min-width: 900px) and (hover: hover)').matches;
  const collapsed = session.tlCollapsed ?? !wide;
  const el = h('nav', { class: `prog-tl${collapsed ? ' collapsed' : ''}`, 'aria-label': 'Trainingsablauf' });
  const toggle = () => { session.tlCollapsed = !el.classList.contains('collapsed'); el.classList.toggle('collapsed', session.tlCollapsed); };
  el.addEventListener('click', () => { el.dataset.touched = '1'; toggle(); });
  el.append(
    h('div', { class: 'ptl-head' }, h('span', {}, `${pos + 1}/${queue.length}`), h('span', { class: 'ptl-total', title: 'Gesamtzeit' })),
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
function leekIntro(game, pos, total, title = 'TheLeek WarmUp') {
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
// Training geschafft: Dart fliegt ins Bull, der Lauch springt heraus (ca. 2 s, ohne Text)
function leekFinished(next) {
  if (isTsv()) {
    const el = h('div', { class: 'leek-intro finished' }, h('img', { class: 'li-logo', src: 'icons/tsv.webp', alt: '' }), h('div', { class: 'li-name' }, 'Finished!'));
    document.body.append(el); sound.play('record');
    setTimeout(() => el.classList.add('out'), 1900);
    setTimeout(() => { el.remove(); next(); }, 2250);
    return;
  }
  // Ladekreis → Kreis schließt sich → Haken zeichnet sich, darunter PORRO
  const el = h('div', { class: 'train-fin ck', role: 'status', 'aria-label': 'Training geschafft' },
    h('div', { class: 'ck-stage' },
      h('div', { class: 'ck-svg', html: '<svg viewBox="0 0 120 120"><circle class="ck-track" cx="60" cy="60" r="46"/><circle class="ck-spin" cx="60" cy="60" r="46"/><circle class="ck-full" cx="60" cy="60" r="46"/><path class="ck-mark" d="M38 61l15 15 30-32"/></svg>' }),
      h('i', { class: 'ck-halo' }),
      h('img', { class: 'ck-word', src: 'icons/porro-wort.svg', alt: 'PORRO' }),
      h('b', { class: 'ck-txt' }, 'Training geschafft')));
  document.body.append(el);
  setTimeout(() => sound.play('hit'), 1050);
  setTimeout(() => sound.play('record'), 1350);
  let done = false;
  const finish = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.remove(); next(); }, 320); };
  el.addEventListener('click', finish);
  setTimeout(finish, 2700);
}

function goSummary() {
  if (!session?.results.length) return goHome();
  session.ready = readiness(session, store.settings).ready;
  saveSession();
  setTimeout(checkBadges, 600);
  show(renderSummary(session, {
    onAddCheckouts: () => runGame('checkouts', { autoStart: true, returnTo: 'summary' }),
    onReplay: id => runGame(id, { autoStart: true, returnTo: 'summary' }),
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
  const F = [
    ['list', 'Trainingsprogramme', 'TheLeek WarmUp oder eigene Pläne – Spiel für Spiel durchgetaktet.'],
    ['calendar', 'Täglich & wöchentlich', 'Tages- und Wochenpläne, Serien und Erinnerung an dein Ziel.'],
    ['chart', 'Statistiken', 'Rating, Trefferbild, Trends und Rekorde – für jedes Spiel.'],
    ['mic', 'Eigener Caller', 'Die Leek-Stimme ruft deine Scores – wie auf der großen Bühne.'],
    ['learn', 'Zählen üben', 'Ich werde Caller, Rechnen, Übergänge – Kopf trainieren.'],
    ['target', 'Finishen', 'Random Checkouts, 121, 170 und Finish-Wege bis zur Doppel.'],
    ['dart', `${GAMES.length} Spiele`, 'Von Around the Clock bis JDC Challenge – alles drin.'],
    ['academy', 'Leek Academy', 'Einstufung, Lektionen und Level – vom Anfänger zum Profi.'],
  ];
  show(h('section', { class: 'screen welcome no-tab' },
    h('div', { class: 'wl-glow', 'aria-hidden': 'true' }),
    h('div', { class: 'wl-main' },
      h('div', { class: 'wl-top' },
        h('span', { class: 'wl-logo' }, h('img', { src: brandLogo(), alt: '', width: 96, height: 96 })),
        h('span', { class: 'wl-free' }, hIc('heart', 'wf-ic'), '100 % kostenlos · ohne Werbung · ohne Konto'),
        h('h1', {}, 'Servus!'),
        h('p', { class: 'wl-claim' }, 'Dein Dart-Training. ', h('b', {}, 'Jeden Tag ein bisschen besser.')),
        h('p', {}, 'Schön, dass du da bist. Wie dürfen wir dich nennen?')),
      h('div', { class: 'wl-form' }, inp,
        h('button', { class: 'btn huge primary', 'data-snd': 'start', onClick: () => done() }, 'Los geht’s'),
        h('button', { class: 'btn ghost small', onClick: () => done(true) }, 'Überspringen')),
      h('p', { class: 'wl-lock' }, hIc('lock', 'wf-ic'), 'Alles bleibt auf deinem Gerät – funktioniert auch offline.')),
    h('div', { class: 'wl-side' },
      h('div', { class: 'wl-feats' }, F.map(([ic, t, d], i) => h('div', { class: 'wl-feat', style: { '--i': i } }, hIc(ic, 'wl-fic'), h('b', {}, t), h('span', {}, d)))),
      h('div', { class: 'wl-mascot', 'aria-hidden': 'true' }, h('img', { src: 'icons/mascot.webp', alt: '' }), h('span', { class: 'wl-bubble' }, 'Auf geht’s – ab ans Board!'))),
    h('p', { class: 'muted small-text wl-tip' }, 'Tipp: Unter Mehr → „App auf den Homescreen“ wird daraus eine echte App.')));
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
// Splash: PORRO baut sich in gut 1,1 s auf und steht dann kurz; TSV wie bisher 1,5 s
// Nach einem automatischen Update-Neuladen kein zweites Mal zeigen
let skipSplash = false;
try { skipSplash = sessionStorage.getItem('porro-upd') === '1'; sessionStorage.removeItem('porro-upd'); } catch {}
if (skipSplash) splash.remove();
else {
  setTimeout(() => {
    // PORRO: Logo fliegt zum Schluss nach oben links an seinen Platz im App-Kopf
    const mark = splash.querySelector('.po-mark');
    const target = !isTsv() && [...document.querySelectorAll('#app img')].find(i => /porro-icon/.test(i.src) && i.getBoundingClientRect().width > 0);
    if (!mark || !target) { splash.classList.add('hide'); setTimeout(() => splash.remove(), 350); return; }
    const m = mark.getBoundingClientRect(), t = target.getBoundingClientRect();
    const u = m.width / 120, cx = m.left + 53.26 * u, cy = m.top + 56.86 * u;
    const sc = (t.width * 0.86) / m.width;
    mark.style.transformOrigin = `${53.26 * u}px ${56.86 * u}px`;
    mark.style.transition = 'transform .62s cubic-bezier(.6,-0.05,.25,1)';
    splash.classList.add('fly');
    target.style.opacity = '0';
    requestAnimationFrame(() => { mark.style.transform = `translate(${t.left + t.width / 2 - cx}px, ${t.top + t.height / 2 - cy}px) scale(${sc})`; });
    setTimeout(() => { target.style.transition = 'opacity .15s'; target.style.opacity = ''; splash.classList.add('hide'); }, 640);
    setTimeout(() => splash.remove(), 900);
  }, isTsv() ? 1700 : 2200);
  if (isTsv()) setTimeout(() => splash.remove(), 2050);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
  // Neue Version aktiv → einmal neu laden, damit keine alten Dateien gemischt werden
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    try { sessionStorage.setItem('porro-upd', '1'); } catch {}
    // Läuft der Splash noch, erst danach neu laden – dann sieht man ihn genau einmal
    const go = () => location.reload();
    if (document.getElementById('splash')) setTimeout(go, 2600); else go();
  });
}
