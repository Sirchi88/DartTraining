// x01 (301/501/701 …): gemeinsamer Spielkern für Versus und Einzeltraining (allein oder gegen Computer).
// Optionen: Legs/Sets zum Sieg, Single/Double-In, Single/Double-Out, Eingabe per Ziffern, Feldern oder Dartboard,
// Ausbullen, Sprach-Eingabe (Mikro), Computergegner mit wählbarem Average.
import { cpuPicker, cpuLabel } from './cpu.js';
import { h, icon, ICONS, segmented, stepper, toggleSwitch, confetti, toast, fastTap, pick } from './ui.js';
import { caller } from './caller.js';
import { playerIntro } from './playercard.js';
import { minDarts } from './learn/finishmath.js';
import { sound } from './sound.js';
import { store } from './store.js';
import { checkoutPath, BOGEYS } from './checkouts.js';
import { fieldPad, dartValue, dartLabel, isDoubleKey } from './pads.js';
import { interactiveBoard } from './learn/iboard.js';
import { createBoard } from './board.js';

export const CPU_LEVELS = [[30, '30'], [40, '40'], [50, '50'], [60, '60'], [70, '70'], [80, '80'], [95, 'TheLeek 90+']];
const IMPOSSIBLE = new Set([163, 166, 169, 172, 173, 175, 176, 178, 179]);
const LEGS_PER_SET = 3;

export const defaultX01Opts = () => {
  const o = { start: 501, legs: 1, sets: 0, inMode: 'single', outMode: 'double', input: 'sum', bullOff: false, ...(store.settings.x01Opts || {}) };
  o.fun = { on: false, rules: true, players: [], ...(o.fun || {}) };
  return o;
};

// Strafen & Belohnungen (Fun Mode) – Beispiele für das „i“
export const FUN_EXAMPLES = [
  ['Strafe', 'Unter 26 Punkte bei Rest ab 100 → Aufgabe (z. B. Bull, ein Doppel oder ein Triple treffen). Erst danach zählen deine Punkte wieder.'],
  ['Strafe', '3 Aufnahmen in Folge unter 40 (Rest ab 100) → +20 Punkte auf deinen Rest.'],
  ['Belohnung', '140 oder mehr → deine nächste Aufnahme darfst du Single-Out beenden.'],
  ['Belohnung', '180 → 25 Punkte Bonus, sofort vom Rest abgezogen.'],
  ['Belohnung', 'Zweimal hintereinander 100+ → Joker: die nächste Strafe entfällt.'],
  ['Belohnung', 'Checkout ab 100 → du startest das nächste Leg 25 Punkte tiefer.'],
];

const startChoice = (val, onChange) => {
  const preset = [301, 501, 701].includes(val);
  const inp = h('input', { type: 'number', inputmode: 'numeric', class: 'text-input small x01-dist', min: 101, max: 1001, value: val, hidden: preset });
  const set = v => { v = Math.min(1001, Math.max(101, Math.round(Number(v) || 501))); inp.value = v; onChange(v); };
  inp.addEventListener('change', () => set(inp.value));
  const seg = segmented([[301, '301'], [501, '501'], [701, '701'], ['own', 'Eigene']], preset ? val : 'own', v => {
    if (v === 'own') { inp.hidden = false; inp.focus(); set(inp.value); } else { inp.hidden = true; onChange(v); }
  });
  return h('div', { class: 'x01-startpick' }, seg, inp);
};

// ---------- Einstellungs-Formular (Reiter „Klassisch“ und – nur im Versus – „Fun Mode“) ----------
export function x01OptionsForm(opts, { withOpponent = false, funPlayers = null } = {}) {
  const box = h('div', { class: 'stack' });
  let tab = funPlayers && opts.fun?.on ? 'fun' : 'classic';
  const paint = () => {
    const tabs = funPlayers ? h('div', { class: 'x01-tabs' }, segmented([['classic', 'Klassisch'], ['fun', 'Fun Mode']], tab, v => { tab = v; opts.fun.on = v === 'fun'; paint(); })) : null;
    const common = [
      h('div', { class: 'card setup-card' },
        h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Distanz', h('small', {}, 'oder eigene: 101 – 1001')), startChoice(opts.start, v => { opts.start = v; })),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Legs zum Sieg', h('small', {}, opts.sets ? `pro Set: ${LEGS_PER_SET} Legs` : 'First to …')),
          opts.sets ? h('span', { class: 'muted small-text' }, `${LEGS_PER_SET} Legs = 1 Set`) : stepper(opts.legs, { min: 1, max: 21 }, v => { opts.legs = v; })),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Sets zum Sieg', h('small', {}, '0 = ohne Sets')), stepper(opts.sets, { min: 0, max: 13 }, v => { const had = !!opts.sets; opts.sets = v; if (had !== !!v) paint(); })),
        tab === 'classic' ? [
          h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Eröffnen'), segmented([['single', 'Single In'], ['double', 'Double In']], opts.inMode, v => { opts.inMode = v; })),
          h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Beenden'), segmented([['single', 'Single Out'], ['double', 'Double Out']], opts.outMode, v => { opts.outMode = v; }))] : null),
    ];
    const fun = tab === 'fun' ? funCard() : null;
    box.replaceChildren(...[tabs,
      withOpponent ? h('div', { class: 'card' },
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Gegner'), segmented([['solo', 'Allein'], ['cpu', 'Computer']], opts.opponent, v => { opts.opponent = v; paint(); })),
        opts.opponent === 'cpu' ? h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Stärke des Computers', h('small', {}, 'Stufe wählen oder fein per Regler (3-Dart-Average)')),
          cpuPicker(opts.cpuAvg, v => { opts.cpuAvg = v; })) : null) : null,
      ...common, ...(fun || []),
      h('div', { class: 'card' },
        h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Eingabe der Punkte'),
          segmented([['sum', 'Ziffern'], ['fields', 'Felder'], ['board', 'Dartscheibe']], opts.input, v => { opts.input = v; })),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Darts aufs Doppel abfragen', h('small', {}, 'Für deine Doppelquote – nach Aufnahmen mit Finish-Chance')),
          toggleSwitch(store.settings.x01AskDoubles !== false, v => store.saveSettings({ ...store.settings, x01AskDoubles: v }), 'Darts aufs Doppel abfragen')),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Ausbullen', h('small', {}, 'Wer näher am Bull ist, beginnt')), segmented([[false, 'Nein'], [true, 'Ja']], opts.bullOff, v => { opts.bullOff = v; })))].filter(Boolean));
  };
  function funCard() {
    const F = opts.fun;
    F.players = funPlayers.map((p, i) => ({ start: opts.start, inMode: opts.inMode, outMode: opts.outMode, ...(F.players[i] || {}) }));
    const info = h('div', { class: 'fun-info', hidden: true }, FUN_EXAMPLES.map(([k, t]) => h('div', { class: `fi ${k === 'Strafe' ? 'bad' : 'good'}` }, h('b', {}, k), h('span', {}, t))));
    return [
      h('div', { class: 'card' }, h('h3', {}, 'Handicaps pro Spieler'),
        h('p', { class: 'muted small-text' }, 'Der Stärkere startet höher oder muss Double-In spielen, der Schwächere darf z. B. Single-Out.'),
        funPlayers.map((p, i) => h('div', { class: 'fun-player' },
          h('div', { class: 'fp-name' }, `${p.ch?.emoji ? `${p.ch.emoji} ` : ''}${p.name}`),
          h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Start'), startChoice(F.players[i].start, v => { F.players[i].start = v; })),
          h('div', { class: 'fp-row' },
            segmented([['single', 'Single In'], ['double', 'Double In']], F.players[i].inMode, v => { F.players[i].inMode = v; }),
            segmented([['single', 'Single Out'], ['double', 'Double Out']], F.players[i].outMode, v => { F.players[i].outMode = v; }))))),
      h('div', { class: 'card' },
        h('div', { class: 'field' },
          h('div', { class: 'f-label' }, h('span', { class: 'fl-row' }, 'Strafen & Belohnungen',
            h('button', { class: 'info-dot inline', 'aria-label': 'Beispiele', onClick: () => { info.hidden = !info.hidden; } }, 'i')),
            h('small', {}, 'Die App entscheidet automatisch im Spiel')),
          toggleSwitch(F.rules, v => { F.rules = v; }, 'Strafen & Belohnungen')),
        info),
    ];
  }
  paint();
  return box;
}
export const saveX01Opts = opts => store.saveSettings({ ...store.settings, x01Opts: { ...opts, fun: { ...opts.fun } } });
export const optsLabel = o => o.fun?.on
  ? `Fun Mode · ${o.sets ? `First to ${o.sets} Sets` : `First to ${o.legs} Leg${o.legs > 1 ? 's' : ''}`}${o.fun.rules ? ' · Strafen & Belohnungen' : ''}`
  : `${o.start} · ${o.sets ? `First to ${o.sets} Sets` : `First to ${o.legs} Leg${o.legs > 1 ? 's' : ''}`} · ${o.inMode === 'double' ? 'Double' : 'Single'} In · ${o.outMode === 'double' ? 'Double' : 'Single'} Out`;

// ---------- Sprache: deutsche Zahlwörter ----------
const U = { null: 0, ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9 };
const T = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
const S = { zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 };
function below100(s) {
  if (s === '') return 0;
  if (S[s] != null) return S[s];
  if (T[s] != null) return T[s];
  if (U[s] != null) return U[s];
  const m = s.match(/^(.+?)und(.+)$/);
  if (m && U[m[1]] != null && T[m[2]] != null) return U[m[1]] + T[m[2]];
  return null;
}
export function parseGermanNumber(str) {
  const d = String(str).match(/\d+/);
  if (d) return Number(d[0]);
  let s = String(str).toLowerCase().replace(/[\s\-.,!?]/g, '');
  let hundreds = 0;
  const i = s.indexOf('hundert');
  if (i >= 0) { const pre = s.slice(0, i); hundreds = pre === '' ? 1 : U[pre]; if (hundreds == null) return null; s = s.slice(i + 7); }
  const r = below100(s);
  return r == null ? null : hundreds * 100 + r;
}

function makeVoice(onText, onState) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  let rec = null, on = false, running = false, timer = null, fails = 0, soundsWere = true;
  // Hinweis: Safari (iPhone) beendet die Erkennung nach jeder Äußerung bzw. kurzer Stille.
  // Daher: kein Endlos-Sofortneustart (das hat die App eingefroren), sondern kurze Pause + Bremse.
  const schedule = (ms = 350) => { clearTimeout(timer); if (on) timer = setTimeout(begin, ms); };
  function begin() {
    if (!on || running) return;
    try { running = true; rec.start(); } catch { running = false; schedule(800); }
  }
  function init() {
    rec = new SR();
    rec.lang = 'de-DE';
    rec.continuous = false;       // eine Äußerung pro Durchgang – stabil auf iOS
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    rec.onresult = e => {
      fails = 0;
      const r = e.results[e.results.length - 1];
      if (r && r.isFinal) { const alts = [...r].map(a => a.transcript); setTimeout(() => onText(alts), 0); }
    };
    rec.onend = () => { running = false; schedule(fails > 4 ? 1500 : 300); };
    rec.onerror = e => {
      running = false;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { off('Mikrofon nicht erlaubt – bitte in den Einstellungen erlauben'); return; }
      if (e.error === 'audio-capture') { off('Kein Mikrofon gefunden'); return; }
      if (e.error !== 'no-speech' && e.error !== 'aborted') fails++;
      if (fails > 8) off('Spracherkennung reagiert nicht – Mikro aus');
    };
  }
  function off(msg) {
    on = false; clearTimeout(timer);
    try { rec?.abort(); } catch { /* egal */ }
    running = false;
    sound.setEnabled(soundsWere);
    onState(false, msg);
  }
  return {
    toggle() {
      if (on) { off(); return false; }
      on = true; fails = 0;
      // App-Töne während des Zuhörens aus (stören auf dem iPhone die Audio-Sitzung)
      soundsWere = store.settings.sound !== false; sound.setEnabled(false);
      if (!rec) init();
      begin();          // erster Start direkt im Tipp (Nutzer-Geste) – nötig für Safari
      onState(true);
      return true;
    },
    stop() { if (on) off(); },
    get on() { return on; },
  };
}

// ---------- Computergegner ----------
const CO_CHANCE = { 30: 0.04, 40: 0.08, 50: 0.14, 60: 0.2, 70: 0.27, 80: 0.34, 95: 0.48 };
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
export function cpuVisit(avg, rem, { outMode, needIn }) {
  const checkable = outMode === 'double' ? rem >= 2 && rem <= 170 && !BOGEYS.has(rem) : rem <= 180;
  let co = CO_CHANCE[avg] ?? 0.2;
  if (rem <= 40) co *= 1.35;
  if (rem > 100) co *= 0.55;
  if (!needIn && checkable && Math.random() < co) return rem;
  if (needIn && Math.random() > 0.35 + avg / 200) return 0;
  let v = Math.round(avg + gauss() * avg * 0.38);
  v = Math.max(0, Math.min(180, v));
  while (IMPOSSIBLE.has(v)) v--;
  if (rem <= 170 || v >= rem - 1) {
    // Rest stellen statt überwerfen: auf ein gängiges Doppel (32, 40, 16 …) spielen
    const leaves = [40, 32, 36, 24, 20, 16, 8, 50].filter(l => l < rem);
    const target = leaves.find(l => rem - l <= Math.max(v, 20)) ?? 0;
    v = target ? Math.min(rem - target, 180) : Math.max(0, Math.min(v, rem - 2));
    if (Math.random() < 0.25) v = Math.max(0, v - (1 + Math.floor(Math.random() * 12)));
    if (outMode === 'double' && rem - v === 1) v = Math.max(0, v - 1);
  }
  return Math.max(0, v);
}

// ---------- Spiel ----------
const dblChance = n => n === 50 || (n >= 2 && n <= 40 && n % 2 === 0);
const PENALTY_TASKS = [
  { id: 'bull', label: 'Bull treffen', what: 'das Bull', q: 'Bull (25 oder 50) getroffen?' },
  { id: 'double', label: 'Ein Doppel treffen', what: 'ein Doppel', q: 'Ein Doppel getroffen?' },
  { id: 'triple', label: 'Ein Triple treffen', what: 'ein Triple', q: 'Ein Triple getroffen?' },
];

// players: [{ name, ch?, cpu?: average }]
export function mountX01(root, { players, opts, restore = null, onSave = () => {}, onDone, setKey, onExitVoice }) {
  const N = players.length;
  const { legs: legsToWin, sets: setsToWin } = opts;
  const funOn = !!opts.fun?.on;
  const rules = funOn && opts.fun.rules;
  // Handicaps: pro Spieler eigener Start, In und Out
  const P = players.map((_, i) => (funOn && opts.fun.players?.[i]) ? { start: opts.fun.players[i].start, inMode: opts.fun.players[i].inMode, outMode: opts.fun.players[i].outMode } : { start: opts.start, inMode: opts.inMode, outMode: opts.outMode });
  const ask = store.settings.x01AskDoubles !== false;
  let inputMode = opts.input;
  const blank = () => ({
    rem: P.map(p => p.start), legs: players.map(() => 0), sets: players.map(() => 0), cur: 0, legStarter: 0,
    scored: players.map(() => 0), visits: players.map(() => 0), last: players.map(() => null), tons: players.map(() => 0),
    max: players.map(() => 0), isIn: P.map(p => p.inMode !== 'double'), legsTotal: 0,
  });
  let st = restore || blank();
  const fill = () => {
    st.log ||= players.map(() => []);
    st.legNo ??= 0;
    st.fx ||= players.map(() => ({ task: null, bonusOut: false, shield: false, low: 0, tonRow: 0, startBonus: 0 }));
    st.startedAt ||= Date.now();
  };
  fill();
  let input = '', darts = [], busy = false, diHit = false;
  const hist = [];
  const shortcuts = (Array.isArray(store.settings.x01Shortcuts) && store.settings.x01Shortcuts.length ? store.settings.x01Shortcuts : [41, 45, 58, 59, 60, 100]).slice(0, 6);
  const outOf = p => (st.fx[p].bonusOut ? 'single' : P[p].outMode);
  const checkOutOk = (n, p = st.cur) => (outOf(p) === 'double' ? n >= 2 && n <= 170 && !BOGEYS.has(n) : n >= 1 && n <= 180 && !IMPOSSIBLE.has(n));

  // --- feste Bausteine (werden nur aktualisiert → nichts verspringt) ---
  const cards = players.map(() => {
    const c = { rem: h('div', { class: 'rem' }), co: h('div', { class: 'co' }), meta: h('button', { class: 'meta x01-stat', 'data-snd': 'tap', 'aria-label': 'Statistik' }), head: h('div', { class: 'meta head' }), fx: h('div', { class: 'x01-fx' }) };
    c.el = h('div', { class: 'x01-card' }, c.head, c.rem, c.meta, c.co, c.fx);
    return c;
  });
  cards.forEach((c, i) => c.meta.addEventListener('click', () => statsPopup(i)));
  const legsLine = h('div', { class: 'x01-legs' });
  const inVal = h('span', { class: 'val' });
  const inLbl = h('span', { class: 'lbl' }, 'Aufnahme');
  const diBtn = h('button', { class: 'chip-btn di-btn', onClick: () => { diHit = !diHit; paint(); } }, 'Double-In getroffen');
  const okBtn = fastTap(h('button', { class: 'x01-ok', 'data-snd': 'none', 'data-key': 'Enter' }, 'OK'), () => submit(Number(input || 0)));
  const inputRow = h('div', { class: 'x01-input big' }, h('div', { class: 'x01-in-main' }, inLbl, inVal), diBtn, okBtn);
  const slots = h('div', { class: 'dart-slots' });
  const micBtn = h('button', { class: 'btn ghost small mic-btn', 'aria-label': 'Mikrofon', 'data-snd': 'none', html: ICONS.mic });
  const undoBtn = h('button', { class: 'btn ghost undo-btn small undo-btn', onClick: () => undo() }, icon('undo'), 'Undo');
  const checkBtn = h('button', { 'data-key': 'c', class: 'btn check', 'data-snd': 'none', onClick: () => check() });
  const doneBtn = h('button', { class: 'btn primary', 'data-snd': 'none', onClick: () => submitDarts() }, 'Aufnahme fertig');
  const inputBox = h('div', { class: 'x01-inputbox' });
  const key = (label, fn, cls = '', k = null) => fastTap(h('button', { class: cls, 'data-snd': 'none', 'data-key': k ?? (/^\d$/.test(String(label)) ? String(label) : null) }, label), fn);
  const sumPad = h('div', { class: 'keypad' },
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(n, () => type(String(n)))),
    key('⌫', () => (input ? back() : undo()), 'del', 'Backspace'), key('0', () => type('0'), 'zero'));
  const shortRow = h('div', { class: 'shortcuts' });
  const fPad = fieldPad({ miss: true, onDart: k => addDart(k) });
  const board = interactiveBoard({ onPick: k => addDart(k) });

  const voice = makeVoice(alts => onVoice(alts), (on, err) => { micBtn.classList.toggle('on', on); micBtn.innerHTML = ICONS.mic + (on ? ' an' : ''); if (err) toast(err); });
  if (voice) micBtn.addEventListener('click', () => { const on = voice.toggle(); toast(on ? 'Mikro an – sag z. B. „hundertvierzig“, „Check“ oder „zurück“' : 'Mikro aus'); });
  else micBtn.hidden = true;
  onExitVoice?.(() => voice?.stop());
  const onHide = () => { if (document.visibilityState === 'hidden') voice?.stop(); };
  document.addEventListener('visibilitychange', onHide);
  const watch = setInterval(() => { if (!root.isConnected) { voice?.stop(); caller.stop(); clearInterval(watch); document.removeEventListener('visibilitychange', onHide); } }, 1000);

  const gameEl = h('div', { class: `game x01-game fit-screen${funOn ? ' fun' : ''}` },
    h('div', { class: 'stage x01-stage' },
      h('div', { class: `x01-scores n${N}` }, cards.map(c => c.el)),
      legsLine,
      inputRow, slots),
    h('div', { class: 'controls x01-controls' },
      inputBox,
      h('div', { class: 'btn-row x01-actions' }, undoBtn, micBtn, checkBtn, doneBtn)));
  root.replaceChildren(gameEl);

  // --- kleine Overlays: Frage (Antwort-Buttons) und Hinweis (Strafe/Belohnung) ---
  function askOverlay(title, sub, options) {
    return new Promise(res => {
      const cancel = () => { ov.remove(); keyAsk = null; res(CANCEL); };
      const ov = h('div', { class: 'x01-ask' }, h('div', { class: 'xa-card' },
        h('button', { class: 'xa-x', 'aria-label': 'Abbrechen', 'data-key': 'Escape', html: icon('close').innerHTML, onClick: cancel }),
        h('div', { class: 'xa-title' }, title), sub ? h('div', { class: 'xa-sub' }, sub) : null,
        h('div', { class: `xa-opts n${options.length}` }, options.map(([v, l, cls], i) => h('button', { class: `btn ${cls || (i === options.length - 1 ? 'primary' : 'ghost')}`, 'data-snd': 'tap', 'data-key': String(i + 1), onClick: () => { ov.remove(); keyAsk = null; res(v); } }, l)))));
      keyAsk = e => { if (e.key === 'Escape') { e.preventDefault(); return cancel(); } const i = Number(e.key) - 1; if (options[i]) { e.preventDefault(); ov.remove(); keyAsk = null; res(options[i][0]); } };
      gameEl.append(ov);
    });
  }
  let keyAsk = null;
  // Checkout-Abfrage in einem Fenster: je Zeile die Darts gesamt, Knöpfe = Darts aufs Doppel
  function askGrid(title, rows) {
    return new Promise(res => {
      const flat = rows.flatMap(([t, ds]) => ds.map(x => [t, x]));
      const done = v => { ov.remove(); keyAsk = null; res(v); };
      const cancel = () => done(CANCEL);
      let n = 0;
      const ov = h('div', { class: 'x01-ask' }, h('div', { class: 'xa-card xa-grid' },
        h('button', { class: 'xa-x', 'aria-label': 'Abbrechen', 'data-key': 'Escape', html: icon('close').innerHTML, onClick: cancel }),
        h('div', { class: 'xa-title' }, title),
        h('div', { class: 'xa-sub' }, 'Darts gesamt – und wie viele davon aufs Doppel?'),
        h('div', { class: 'xg-head' }, h('span', {}, 'Gesamt'), h('span', {}, 'davon aufs Doppel')),
        rows.map(([t, ds]) => h('div', { class: 'xg-row' },
          h('b', {}, `${t} ${t === 1 ? 'Dart' : 'Darts'}`),
          h('div', { class: 'xg-btns' }, ds.map(x => { n++; return h('button', { class: `btn ${x === 1 ? 'primary' : 'ghost'}`, 'data-snd': 'tap', 'data-key': String(n), onClick: () => done([t, x]) }, String(x)); }))))));
      keyAsk = e => { if (e.key === 'Escape') { e.preventDefault(); return cancel(); } const i = Number(e.key) - 1; if (flat[i]) { e.preventDefault(); done(flat[i]); } };
      gameEl.append(ov);
    });
  }
  const CANCEL = Symbol('cancel');
  // Abfrage mit X weggeklickt → Aufnahme zurücknehmen, Eingabe bleibt stehen
  function abortTurn(restore = '') { hist.pop(); busy = false; input = restore; paint(); }
  const notes = [];
  let noteBusy = false;
  function note(kind, title, text) {
    notes.push([kind, title, text]);
    if (!noteBusy) nextNote();
  }
  function nextNote() {
    const n = notes.shift();
    if (!n) { noteBusy = false; return; }
    noteBusy = true;
    const [kind, title, text] = n;
    sound.play(kind === 'bad' ? 'lifeLost' : 'lifeGain');
    const ov = h('div', { class: `x01-note ${kind}` }, h('div', { class: 'xn-card' }, h('div', { class: 'xn-kind' }, kind === 'bad' ? 'Strafe' : kind === 'good' ? 'Belohnung' : 'Hinweis'), h('div', { class: 'xn-title' }, title), h('div', { class: 'xn-text' }, text)));
    const close = () => { if (!ov.isConnected) return; ov.classList.add('out'); setTimeout(() => { ov.remove(); nextNote(); }, 250); };
    ov.addEventListener('click', close);
    gameEl.append(ov);
    setTimeout(close, 2800);
  }

  function paintMode() {
    inputBox.replaceChildren(...(inputMode === 'sum' ? [shortRow, sumPad] : inputMode === 'fields' ? [fPad] : [h('div', { class: 'x01-board' }, board.el)]));
    gameEl.dataset.mode = inputMode;
  }

  // Statistik-Popup (Tipp auf Ø/Letzte): aktuelle & letzte Aufnahme, Match gesamt, jedes Leg einzeln
  function statsPopup(focus) {
    const root = document.getElementById('modal-root');
    const L = st.log;
    const fmtAvg = es => { const d = es.reduce((a, v) => a + (v.d || 3), 0); return d ? ((es.reduce((a, v) => a + (v.b ? 0 : v.s || 0), 0) / d) * 3).toFixed(1) : '–'; };
    const dq = es => { const dd = es.reduce((a, v) => a + (v.dd || 0), 0); const hit = es.filter(v => v.co).length; return dd ? `${Math.round((hit / dd) * 100)} % (${hit}/${dd})` : '–'; };
    const visitTxt = v => (v ? (v.b ? 'Bust' : v.co ? `${v.s} ✓ Check` : String(v.s ?? 0)) : '–');
    const cols = players.map((_, i) => i);
    const row = (label, fn, cls = '') => h('div', { class: `xs-row ${cls}` }, h('span', { class: 'xs-l' }, label), ...cols.map(i => h('b', { class: i === focus ? 'me' : '' }, fn(i))));
    const legNos = [...new Set(L.flat().map(v => v.g ?? 0))].sort((a, b) => a - b);
    if (!legNos.includes(st.legNo)) legNos.push(st.legNo);
    const legBlock = g => {
      const es = i => L[i].filter(v => (v.g ?? 0) === g);
      const won = cols.find(i => es(i).some(v => v.co));
      return h('div', { class: 'xs-leg' },
        h('div', { class: 'xs-leg-h' }, `Leg ${g + 1}`, h('small', {}, won != null ? `an ${players[won].name}` : g === st.legNo ? 'läuft' : '')),
        row('Ø', i => fmtAvg(es(i))),
        row('Darts', i => String(es(i).reduce((a, v) => a + (v.d || 3), 0))),
        row('Höchste', i => String(Math.max(0, ...es(i).map(v => (v.b ? 0 : v.s || 0))))),
        row('Checkout', i => { const c = es(i).find(v => v.co); return c ? String(c.s) : g === st.legNo ? `Rest ${st.rem[i]}` : '–'; }));
    };
    const all = i => L[i];
    const bestLeg = i => { const ds = [...new Set(L[i].filter(v => v.co).map(v => v.g ?? 0))].map(g => L[i].filter(v => (v.g ?? 0) === g).reduce((a, v) => a + (v.d || 3), 0)); return ds.length ? `${Math.min(...ds)} Darts` : '–'; };
    const typedNow = i => (i === st.cur ? (inputMode === 'sum' ? (input || '–') : darts.length ? String(darts.reduce((a, k) => a + dartValue(k), 0)) : '–') : '–');
    const close = () => back.remove();
    const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) close(); } },
      h('div', { class: 'modal x01-stats', role: 'dialog', 'aria-modal': 'true', style: { '--n': N } },
        h('div', { class: 'xs-top' }, h('h3', {}, 'Statistik'), h('button', { class: 'icon-btn', 'aria-label': 'Schließen', 'data-key': 'Escape', html: icon('close').innerHTML, onClick: close })),
        N > 1 ? h('div', { class: 'xs-row xs-names' }, h('span', { class: 'xs-l' }, ''), ...cols.map(i => h('b', { class: i === focus ? 'me' : '' }, players[i].name))) : null,
        h('div', { class: 'xs-sec' }, 'Das Wichtigste'),
        row('Bestes Leg', i => bestLeg(i), 'xs-big'),
        row('Ø gesamt', i => avg(i), 'xs-big'),
        row('Ø Scoring', i => fmtAvg(all(i).filter(v => (v.r ?? 999) > 170)), 'xs-big'),
        row('Ø First 9', i => fmtAvg([...new Set(L[i].map(v => v.g ?? 0))].flatMap(g => L[i].filter(v => (v.g ?? 0) === g).slice(0, 3))), 'xs-big'),
        row('Doppelquote', i => dq(all(i)), 'xs-big'),
        h('div', { class: 'xs-sec' }, 'Aufnahmen'),
        row('Aktuell', typedNow, 'xs-big'),
        row('Letzte', i => visitTxt(L[i][L[i].length - 1]), 'xs-big'),
        row('Vorletzte', i => visitTxt(L[i][L[i].length - 2])),
        h('div', { class: 'xs-sec' }, 'Match'),
        row('Höchste', i => String(st.max[i] || '–')),
        row('100+ / 140+ / 180', i => `${all(i).filter(v => !v.b && v.s >= 100).length} / ${all(i).filter(v => !v.b && v.s >= 140).length} / ${all(i).filter(v => !v.b && v.s === 180).length}`),
        row('Legs', i => String(st.legsWon?.[i] ?? 0)),
        h('div', { class: 'xs-sec' }, 'Legs'),
        h('div', { class: 'xs-legs' }, legNos.slice().reverse().map(legBlock))));
    root.append(back);
  }
  const avg = i => { const d = st.log[i].reduce((a, v) => a + (v.d || 3), 0); return d ? ((st.scored[i] / d) * 3).toFixed(1) : '–'; };
  const avgOf = es => { const d = es.reduce((a, v) => a + (v.d || 3), 0); return d ? ((es.reduce((a, v) => a + (v.b ? 0 : v.s || 0), 0) / d) * 3).toFixed(1) : '–'; };
  const legEs = i => st.log[i].filter(v => (v.g ?? 0) === (st.legNo ?? 0));
  const f9 = i => avgOf([...new Set(st.log[i].map(v => v.g ?? 0))].flatMap(g => st.log[i].filter(v => (v.g ?? 0) === g).slice(0, 3)));
  // Live-Abzug: was gerade eingetippt wird, ist schon vom Rest abgezogen (bestätigt wird mit OK)
  function livePreview(i) {
    if (i !== st.cur || players[i].cpu || busy) return null;
    const typed = inputMode === 'sum' ? (input ? Number(input) : null) : (darts.length ? darts.reduce((a, k) => a + dartValue(k), 0) : null);
    if (typed == null) return null;
    if (inputMode === 'sum' && !st.isIn[i] && !diHit) return null;
    if (inputMode !== 'sum') { const r = evalDarts(i, darts); return r.kind === 'bust' ? { bust: true, v: typed } : { left: st.rem[i] - (r.kind === 'open' || r.kind === 'out' ? r.sum : 0), v: typed }; }
    const left = st.rem[i] - typed;
    if (left < 0 || (outOf(i) === 'double' && left === 1)) return { bust: true, v: typed };
    return { left, v: typed };
  }
  function paint() {
    const p = st.cur;
    cards.forEach((c, i) => {
      c.el.classList.toggle('active', i === p);
      c.head.textContent = `${players[i].cpu ? '🤖 ' : players[i].ch ? `${players[i].ch.emoji} ` : ''}${players[i].name}`;
      const lp = livePreview(i);
      const shown = lp && !lp.bust ? lp.left : st.rem[i];
      c.rem.textContent = lp?.bust ? 'BUST' : shown;
      c.rem.classList.toggle('live', !!lp && !lp.bust);
      c.rem.classList.toggle('bust', !!lp?.bust);
      c.rem.classList.toggle('out', !!lp && !lp.bust && lp.left === 0);
      c.co.textContent = lp ? `${st.rem[i]} − ${lp.v}${lp.bust ? '' : lp.left === 0 ? ' · Checkout!' : (st.isIn[i] || diHit) && outOf(i) === 'double' && checkOutOk(lp.left, i) ? ` · ${checkoutPath(lp.left) || ''}` : ''}`
        : (st.isIn[i] && checkOutOk(st.rem[i], i) && outOf(i) === 'double') ? checkoutPath(st.rem[i]) || ' ' : (outOf(i) === 'single' && st.rem[i] <= 60 ? 'Single-Out' : ' ');
      const fx = st.fx[i];
      c.fx.replaceChildren(...[fx.task ? h('span', { class: 'bad' }, `⚠ ${fx.task.label}`) : null, fx.bonusOut ? h('span', { class: 'good' }, '★ Single-Out') : null, fx.shield ? h('span', { class: 'good' }, '🛡 Joker') : null].filter(Boolean));
      c.fx.hidden = !c.fx.childElementCount;
      // Fest unter dem Rest: Leg-Ø groß, Match-Ø klein darunter, rechts First-9-Ø
      c.meta.replaceChildren(
        h('div', { class: 'xm-avg' },
          h('div', { class: 'xm-main' }, h('span', { class: 'xm-lg' }, h('small', {}, 'Leg Ø'), h('b', {}, avgOf(legEs(i)))), h('span', { class: 'xm-match' }, 'Match Ø ', h('b', {}, avg(i)))),
          h('div', { class: 'xm-f9' }, h('small', {}, 'First 9 Ø'), h('b', {}, f9(i)))),
        ...[!st.isIn[i] ? h('small', {}, 'noch nicht eröffnet') : null, funOn && P[i].start !== opts.start ? h('small', {}, `Start ${P[i].start}`) : null].filter(Boolean));
    });
    legsLine.textContent = setsToWin
      ? `First to ${setsToWin} Sets · Sets ${st.sets.join(' : ')} · Legs ${st.legs.join(' : ')}`
      : `First to ${legsToWin} · Legs ${st.legs.join(' : ')}`;
    const sum = darts.reduce((a, k) => a + dartValue(k), 0);
    const cpuTurn = !!players[p].cpu;
    inLbl.textContent = cpuTurn ? `${players[p].name} wirft …` : 'Aufnahme';
    inVal.textContent = inputMode === 'sum' ? (input || '0') : String(sum);
    okBtn.hidden = inputMode !== 'sum';
    okBtn.disabled = busy || cpuTurn;
    inVal.classList.toggle('empty', inputMode === 'sum' ? !input : !darts.length);
    diBtn.hidden = !(inputMode === 'sum' && !st.isIn[p] && !cpuTurn);
    diBtn.classList.toggle('on', diHit);
    slots.hidden = inputMode === 'sum';
    slots.replaceChildren(...[0, 1, 2].map(i => h('span', { class: darts[i] ? 'on' : '' }, darts[i] ? dartLabel(darts[i]) : `Dart ${i + 1}`)));
    shortRow.replaceChildren(...shortcuts.map(v => key(v, () => submit(v))));
    const can = checkOutOk(st.rem[p]) && st.isIn[p];
    checkBtn.textContent = can ? `Check (${st.rem[p]})` : 'Check';
    checkBtn.disabled = !can || busy || cpuTurn;
    checkBtn.hidden = inputMode !== 'sum';
    doneBtn.hidden = inputMode === 'sum';
    doneBtn.disabled = busy || cpuTurn;
    undoBtn.disabled = busy || !hist.length;
    gameEl.classList.toggle('cpu-turn', cpuTurn);
  }

  // --- Eingabe ---
  const type = d => { if (busy || players[st.cur].cpu) return; if ((input + d).length > 3 || Number(input + d) > 180) return; input = (input + d).replace(/^0+(?=\d)/, ''); sound.play('tap'); paint(); };
  const back = () => { input = input.slice(0, -1); paint(); };
  function addDart(k) {
    if (busy || players[st.cur].cpu || darts.length >= 3) return;
    darts.push(k);
    if (inputMode === 'board') board.throwDart(k);
    sound.play('tap');
    const r = evalDarts(st.cur, darts);
    if (darts.length === 3 || r.kind !== 'open') { paint(); setTimeout(() => submitDarts(), 220); } else paint();
  }
  function evalDarts(p, ds) {
    let isIn = st.isIn[p], sum = 0, dd = 0;
    for (let i = 0; i < ds.length; i++) {
      const k = ds[i];
      if (!isIn) { if (isDoubleKey(k)) isIn = true; else continue; }
      const before = st.rem[p] - sum;
      if (outOf(p) === 'double' && dblChance(before)) dd++;
      sum += dartValue(k);
      const left = st.rem[p] - sum;
      if (left === 0) return (outOf(p) === 'single' || isDoubleKey(k)) ? { kind: 'out', sum, isIn, dd, n: i + 1 } : { kind: 'bust', isIn, dd };
      if (left < 0 || (outOf(p) === 'double' && left === 1)) return { kind: 'bust', isIn, dd };
    }
    return { kind: 'open', sum, isIn, dd };
  }
  // Strafe aktiv? → erst Ja/Nein, ob die Aufgabe erfüllt wurde
  async function penaltyGate(p) {
    const t = st.fx[p].task;
    if (!t) return true;
    busy = true;
    const ok = await askOverlay(t.q, 'Strafe aktiv – erst danach zählen deine Punkte wieder.', [[false, 'Nein', 'fail'], [true, 'Ja', 'check']]);
    busy = false;
    if (ok === CANCEL) return CANCEL;
    if (ok) { st.fx[p].task = null; note('good', 'Strafe erledigt', 'Deine Punkte zählen wieder.'); }
    return ok;
  }
  async function submitDarts() {
    if (busy || players[st.cur].cpu) return;
    const p = st.cur;
    const ds = darts;
    hist.push(JSON.stringify(st));
    darts = [];
    board.clearDarts();
    const r = evalDarts(p, ds);
    const total = ds.reduce((a, k) => a + dartValue(k), 0);
    const gate = await penaltyGate(p);
    if (gate === CANCEL) { darts = ds; ds.forEach(k => board.throwDart(k)); return abortTurn(); }
    if (!gate) { st.isIn[p] = r.isIn; return scoreVisit(p, 0, total, { d: 3, penalty: true }); }
    st.isIn[p] = r.isIn;
    const dd = outOf(p) === 'double' ? r.dd : null;
    if (r.kind === 'out') return legWon(p, r.sum, { d: r.n, dd, dh: 1 });
    if (r.kind === 'bust') return bust(p, { dd });
    scoreVisit(p, r.sum, total, { d: 3, dd });
  }
  async function submit(v) {
    if (busy || players[st.cur].cpu) return;
    const p = st.cur;
    if (v > 180 || IMPOSSIBLE.has(v)) { toast(`${v} ist mit 3 Darts nicht möglich`); input = ''; return paint(); }
    hist.push(JSON.stringify(st)); input = '';
    const gate = await penaltyGate(p);
    if (gate === CANCEL) return abortTurn(String(v));
    if (!gate) return scoreVisit(p, 0, v, { d: 3, penalty: true });
    if (!st.isIn[p]) {
      if (v > 0 && diHit) st.isIn[p] = true;
      else { diHit = false; if (v > 0) toast('Noch nicht eröffnet – erst ein Doppel treffen'); return scoreVisit(p, 0, v, { d: 3 }); }
    }
    diHit = false;
    const rem = st.rem[p], left = rem - v;
    if (left === 0 && checkOutOk(v, p)) return finishCheck(p, v, String(v));
    if (left <= 1 && (left !== 1 || outOf(p) === 'double')) { const a = await dblAsk(p, rem, null, true); return a === CANCEL ? abortTurn(String(v)) : bust(p, a); }
    const a = await dblAsk(p, rem, left);
    if (a === CANCEL) return abortTurn(String(v));
    scoreVisit(p, v, v, { d: 3, ...a });
  }
  // Darts aufs Doppel abfragen (ausschaltbar in den Einstellungen)
  async function dblAsk(p, before, after, isBust = false) {
    if (!ask || players[p].cpu || outOf(p) !== 'double') return {};
    let max = dblChance(before) ? 3 : (after != null && after !== before && dblChance(after)) ? 2 : 0;
    if (isBust && before <= 50) max = 3;
    if (!max) return {};
    busy = true; paint();
    const dd = await askOverlay('Darts aufs Doppel?', `Rest ${before}${after != null && after !== before ? ` → ${after}` : ''}`, Array.from({ length: max + 1 }, (_, i) => [i, String(i)]));
    busy = false;
    return dd === CANCEL ? CANCEL : { dd };
  }
  async function finishCheck(p, v, restore = '') {
    let d = 3, dd = null, dh = null;
    if (ask && !players[p].cpu) {
      const min = outOf(p) === 'double' ? Math.max(1, minDarts(v)) : 1;
      busy = true; paint();
      if (outOf(p) === 'double') {
        // Eine Abfrage: Zeile = Darts gesamt, Knopf = davon aufs Doppel
        const rows = [];
        for (let t = min; t <= 3; t++) rows.push([t, Array.from({ length: t - (min - 1) }, (_, i) => i + 1)]);
        const a = rows.length === 1 && rows[0][1].length === 1 ? [rows[0][0], 1] : await askGrid(`Checkout ${v}! 🎯`, rows);
        if (a === CANCEL) return abortTurn(restore);
        [d, dd] = a; dh = 1;
      } else if (min < 3) {
        d = await askOverlay(`Checkout ${v}! 🎯`, 'Mit wie vielen Darts?', Array.from({ length: 4 - min }, (_, i) => [min + i, `${min + i} ${min + i === 1 ? 'Dart' : 'Darts'}`]));
        if (d === CANCEL) return abortTurn(restore);
      }
      busy = false;
    }
    legWon(p, v, { d, dd, dh });
  }
  function check() {
    const p = st.cur;
    if (busy || players[p].cpu || !checkOutOk(st.rem[p]) || !st.isIn[p]) return;
    hist.push(JSON.stringify(st)); input = '';
    penaltyGate(p).then(ok => (ok === CANCEL ? abortTurn() : ok ? finishCheck(p, st.rem[p]) : scoreVisit(p, 0, 0, { d: 3, penalty: true })));
  }
  const logVisit = (p, e) => { st.log[p].push({ g: st.legNo, r: st.rem[p], ...e }); };
  function scoreVisit(p, v, raw, { d = 3, dd = null, penalty = false } = {}) {
    logVisit(p, { s: v, d, ...(dd != null ? { dd, dh: 0 } : {}) });
    const before = st.rem[p];
    st.visits[p]++; st.rem[p] -= v; st.scored[p] += v; st.last[p] = penalty ? 'Strafe' : v; st.max[p] = Math.max(st.max[p], v);
    if (v >= 100) st.tons[p]++;
    if (!players[p].cpu) store.bumpScore(players[p].name, raw);
    if (v === 180) { confetti(2000); sound.play('record'); } else sound.play(v >= 100 ? 'hit' : 'tap');
    caller.score(v);
    st.fx[p].bonusOut = false;
    if (rules && !penalty) funRules(p, v, before);
    nextPlayer();
  }
  function funRules(p, v, before) {
    const fx = st.fx[p], name = players[p].name;
    if (before >= 100 && v < 26 && !fx.task) {
      if (fx.shield) { fx.shield = false; note('good', 'Joker eingesetzt', `${name}: Die Strafe für unter 26 entfällt.`); }
      else { fx.task = pick(PENALTY_TASKS); note('bad', fx.task.label, `${name} hat unter 26 geworfen (Rest ab 100). Erst ${fx.task.what} treffen – dann zählen die Punkte wieder.`); }
    }
    fx.low = before >= 100 && v < 40 ? fx.low + 1 : 0;
    if (fx.low >= 3) {
      fx.low = 0;
      const add = Math.min(20, P[p].start - st.rem[p]);
      if (add > 0) { st.rem[p] += add; note('bad', '+20 auf den Rest', `${name}: 3 Aufnahmen in Folge unter 40.`); }
    }
    fx.tonRow = v >= 100 ? fx.tonRow + 1 : 0;
    if (fx.tonRow >= 2 && !fx.shield) { fx.shield = true; fx.tonRow = 0; note('good', 'Joker!', `${name}: Zweimal 100+ – die nächste Strafe entfällt.`); }
    if (v === 180 && st.rem[p] - 25 >= 2) { st.rem[p] -= 25; note('good', '180 = 25 Bonus', `${name}: 25 Punkte vom Rest abgezogen.`); }
    else if (v >= 140) { fx.bonusOut = true; note('good', 'Single-Out!', `${name}: ${v} – die nächste Aufnahme darf Single-Out beendet werden.`); }
  }
  function bust(p, { dd = null } = {}) {
    logVisit(p, { s: 0, d: 3, b: 1, ...(dd != null ? { dd, dh: 0 } : {}) });
    st.visits[p]++; st.last[p] = 'Bust';
    st.fx[p].bonusOut = false;
    sound.play('lifeLost'); toast(`Bust! ${players[p].name} bleibt auf ${st.rem[p]}`);
    caller.bust();
    nextPlayer();
  }
  function legWon(p, v, { d = 3, dd = null, dh = null } = {}) {
    logVisit(p, { s: v, d, co: 1, ...(dd != null ? { dd, dh: dh ?? 1 } : {}) });
    st.visits[p]++; st.scored[p] += v; st.last[p] = v; st.max[p] = Math.max(st.max[p], v); st.rem[p] = 0;
    if (v >= 100) st.tons[p]++;
    if (!players[p].cpu) store.bumpScore(players[p].name, v);
    st.legs[p]++; st.legsTotal++; st.legNo++;
    st.legsWon ||= players.map(() => 0); st.legsWon[p]++;
    let matchWon = false;
    if (setsToWin) {
      if (st.legs[p] >= LEGS_PER_SET) { st.sets[p]++; st.legs = st.legs.map(() => 0); toast(`Set für ${players[p].name}!`); }
      matchWon = st.sets[p] >= setsToWin;
    } else matchWon = st.legs[p] >= legsToWin;
    caller.gameShot(matchWon);
    if (rules && v >= 100) { st.fx[p].startBonus = 25; note('good', 'High Finish!', `${players[p].name} startet das nächste Leg 25 Punkte tiefer.`); }
    if (matchWon) {
      voice?.stop();
      sound.play('record');
      const detail = `${setsToWin ? `Sets ${st.sets.join(' : ')}` : `Legs ${st.legs.join(' : ')}`} · ${players.map((pl, i) => `Ø ${pl.name} ${avg(i)}`).join(' · ')} · Checkout ${v}`;
      onSave(null);
      st.durationMs = Date.now() - st.startedAt;
      return onDone(p, detail, st);
    }
    sound.play('finish');
    toast(`Leg für ${players[p].name} – Checkout ${v}!`);
    st.rem = P.map((x, i) => x.start - (st.fx[i].startBonus || 0));
    st.fx.forEach(f => { f.startBonus = 0; f.bonusOut = false; f.task = null; f.low = 0; });
    st.last = players.map(() => null); st.isIn = P.map(x => x.inMode !== 'double');
    st.legStarter = (st.legStarter + 1) % N; st.cur = st.legStarter;
    after();
  }
  function nextPlayer() { st.cur = (st.cur + 1) % N; after(); }
  function after() {
    paint(); onSave(st);
    const p = st.cur;
    if (players[p].cpu) return cpuThrow();
  }
  function cpuThrow() {
    busy = true; paint();
    setTimeout(() => {
      busy = false;
      const p = st.cur;
      const v = cpuVisit(players[p].cpu, st.rem[p], { outMode: outOf(p), needIn: !st.isIn[p] });
      hist.push(JSON.stringify(st));
      if (!st.isIn[p]) { if (v > 0) st.isIn[p] = true; else return scoreVisit(p, 0, 0); }
      const left = st.rem[p] - v;
      if (left === 0) { const min = Math.min(3, Math.max(1, minDarts(v) === Infinity ? 3 : minDarts(v))); return legWon(p, v, { d: min + Math.floor(Math.random() * (4 - min)) }); }
      if (left < 0 || (outOf(p) === 'double' && left === 1)) return bust(p);
      scoreVisit(p, v, v);
    }, 3500);
  }
  function undo() {
    if (busy) return;
    if (darts.length) { darts.pop(); board.clearDarts(); darts.forEach(k => board.throwDart(k)); return paint(); }
    let s = hist.pop();
    while (s && players[JSON.parse(s).cur].cpu) s = hist.pop();
    if (s) { st = JSON.parse(s); fill(); input = ''; paint(); onSave(st); }
  }

  // --- Sprache ---
  function onVoice(alts) {
    if (busy || players[st.cur].cpu) return;
    for (const t of alts) {
      const s = t.toLowerCase();
      if (/check|aus\s*gemacht|checkout/.test(s)) return check();
      if (/zurück|rückgängig|undo/.test(s)) return undo();
      if (/bust|überworfen|nichts|null punkte/.test(s)) { toast('🎤 0'); return submit(0); }
      const n = parseGermanNumber(s);
      if (n != null && n <= 180) { toast(`🎤 ${n}`); return submit(n); }
    }
    toast(`🎤 nicht verstanden: „${alts[0]}“`);
  }

  setKey?.(e => {
    if (keyAsk) return keyAsk(e);
    if (inputMode !== 'sum') return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); type(e.key); }
  });

  // --- Ausbullen ---
  function bullOff(done) {
    const order = [];
    let i = 0;
    const ov = h('div', { class: 'bulloff' });
    gameEl.append(ov);
    const next = () => {
      if (i >= N) {
        const ranking = [...order].sort((a, b) => a.d - b.d);
        const tie = ranking.length > 1 && Math.abs(ranking[0].d - ranking[1].d) < 0.3;
        if (tie) { toast('Gleich nah – nochmal!'); order.length = 0; i = 0; return next(); }
        const w = ranking[0].p;
        ov.replaceChildren(h('div', { class: 'bo-card' },
          h('div', { class: 'label' }, 'Ausbullen'),
          h('div', { class: 'win-title' }, `${players[w].name} beginnt!`),
          h('div', { class: 'bo-list' }, order.map(o => h('div', {}, h('b', {}, players[o.p].name), ` ${o.val ? `${o.val} · ` : ''}${o.d.toFixed(1).replace('.', ',')} mm vom Mittelpunkt`))),
          h('button', { class: 'btn huge primary', 'data-key': 'Enter', onClick: () => { ov.remove(); st.cur = w; st.legStarter = w; playerIntro(players.filter(pl => !pl.cpu).map(pl => pl.name)).then(() => { caller.gameOn(); done(); }); } }, 'Game on!')));
        return;
      }
      const p = i;
      const b = createBoard({ className: 'bo-board' });
      b.el.setAttribute('viewBox', '-30 -30 60 60');
      const result = h('div', { class: 'bo-result' }, ' ');
      ov.replaceChildren(h('div', { class: 'bo-card' },
        h('div', { class: 'label' }, `Ausbullen · ${i + 1}/${N}`),
        h('div', { class: 'win-title' }, players[p].name),
        h('p', { class: 'muted small-text' }, players[p].cpu ? 'Der Computer wirft …' : 'Tippe dorthin, wo dein Dart steckt.'),
        b.el, result));
      const finish = (x, y) => {
        const r = Math.hypot(x, y);
        const mm = r * 1.7; // Board-Einheit ≈ 1,7 mm (Double außen = 170 mm)
        const val = r <= 3.7 ? 50 : r <= 9.4 ? 25 : 0;
        b.dart(val === 50 ? '50' : val === 25 ? '25' : 'S20', true);
        const mark = b.el.querySelector('.b-marks g:last-child'); if (mark) mark.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
        result.textContent = `${val ? `${val === 50 ? 'Bullseye' : 'Bull'}! ` : ''}${mm.toFixed(1).replace('.', ',')} mm vom Mittelpunkt`;
        sound.play(val ? 'hit' : 'tap');
        order.push({ p, d: mm, val });
        i++;
        setTimeout(next, 1100);
      };
      if (players[p].cpu) {
        const spread = Math.max(2.5, 24 - players[p].cpu / 5);
        setTimeout(() => finish(gauss() * spread / 1.7, gauss() * spread / 1.7), 700);
      } else {
        let used = false;
        b.el.addEventListener('pointerup', e => {
          if (used) return; used = true;
          const pt = b.el.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
          const q = pt.matrixTransform(b.el.getScreenCTM().inverse());
          finish(q.x, q.y);
        });
      }
    };
    next();
  }

  paintMode();
  paint();
  if (!restore && opts.bullOff && N > 1) bullOff(() => after());
  else {
    if (!restore) setTimeout(() => caller.gameOn(), 400);
    if (players[st.cur].cpu) cpuThrow();
  }
  return { stop: () => voice?.stop() };
}
