// x01 (301/501/701 …): gemeinsamer Spielkern für Versus und Einzeltraining (allein oder gegen Computer).
// Optionen: Legs/Sets zum Sieg, Single/Double-In, Single/Double-Out, Eingabe per Ziffern, Feldern oder Dartboard,
// Ausbullen, Sprach-Eingabe (Mikro), Computergegner mit wählbarem Average.
import { h, icon, segmented, stepper, toggleSwitch, confetti, toast, fastTap } from './ui.js';
import { sound } from './sound.js';
import { store } from './store.js';
import { checkoutPath, BOGEYS } from './checkouts.js';
import { fieldPad, dartValue, dartLabel, isDoubleKey } from './pads.js';
import { interactiveBoard } from './learn/iboard.js';
import { createBoard } from './board.js';

export const CPU_LEVELS = [[30, '30'], [40, '40'], [50, '50'], [60, '60'], [70, '70'], [80, '80'], [95, 'TheLeek 90+']];
const IMPOSSIBLE = new Set([163, 166, 169, 172, 173, 175, 176, 178, 179]);
const LEGS_PER_SET = 3;

export const defaultX01Opts = () => ({ start: 501, legs: 1, sets: 0, inMode: 'single', outMode: 'double', input: 'sum', bullOff: false, ...(store.settings.x01Opts || {}) });

// ---------- Einstellungs-Formular ----------
export function x01OptionsForm(opts, { withOpponent = false } = {}) {
  const box = h('div', { class: 'stack' });
  const paint = () => {
    const startSeg = segmented([[301, '301'], [501, '501'], [701, '701']], opts.start, v => { opts.start = v; });
    box.replaceChildren(
      withOpponent ? h('div', { class: 'card' },
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Gegner'), segmented([['solo', 'Allein'], ['cpu', 'Computer']], opts.opponent, v => { opts.opponent = v; paint(); })),
        opts.opponent === 'cpu' ? h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Average des Computers', h('small', {}, 'Punkte pro Aufnahme (3 Darts)')),
          segmented(CPU_LEVELS, opts.cpuAvg, v => { opts.cpuAvg = v; })) : null) : null,
      h('div', { class: 'card' },
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Startpunkte'), startSeg),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Legs zum Sieg', h('small', {}, opts.sets ? `pro Set: ${LEGS_PER_SET} Legs` : 'First to …')),
          opts.sets ? h('span', { class: 'muted small-text' }, `${LEGS_PER_SET} Legs = 1 Set`) : stepper(opts.legs, { min: 1, max: 21 }, v => { opts.legs = v; })),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Sets zum Sieg', h('small', {}, '0 = ohne Sets')), stepper(opts.sets, { min: 0, max: 13 }, v => { const had = !!opts.sets; opts.sets = v; if (had !== !!v) paint(); })),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Eröffnen'), segmented([['single', 'Single In'], ['double', 'Double In']], opts.inMode, v => { opts.inMode = v; })),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Beenden'), segmented([['single', 'Single Out'], ['double', 'Double Out']], opts.outMode, v => { opts.outMode = v; }))),
      h('div', { class: 'card' },
        h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Eingabe der Punkte'),
          segmented([['sum', 'Ziffern'], ['fields', 'Felder'], ['board', 'Dartscheibe']], opts.input, v => { opts.input = v; })),
        h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Ausbullen', h('small', {}, 'Wer näher am Bull ist, beginnt')), segmented([[false, 'Nein'], [true, 'Ja']], opts.bullOff, v => { opts.bullOff = v; }))));
  };
  paint();
  return box;
}
export const saveX01Opts = opts => store.saveSettings({ ...store.settings, x01Opts: { ...opts } });
export const optsLabel = o => `${o.start} · ${o.sets ? `First to ${o.sets} Sets` : `First to ${o.legs} Leg${o.legs > 1 ? 's' : ''}`} · ${o.inMode === 'double' ? 'Double' : 'Single'} In · ${o.outMode === 'double' ? 'Double' : 'Single'} Out`;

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
// players: [{ name, ch?, cpu?: average }]
export function mountX01(root, { players, opts, restore = null, onSave = () => {}, onDone, setKey, onExitVoice }) {
  const N = players.length;
  const { start, legs: legsToWin, sets: setsToWin, inMode, outMode } = opts;
  let inputMode = opts.input;
  const blank = () => ({
    rem: players.map(() => start), legs: players.map(() => 0), sets: players.map(() => 0), cur: 0, legStarter: 0,
    scored: players.map(() => 0), visits: players.map(() => 0), last: players.map(() => null), tons: players.map(() => 0),
    max: players.map(() => 0), isIn: players.map(() => inMode !== 'double'), legsTotal: 0,
  });
  let st = restore || blank();
  let input = '', darts = [], busy = false, diHit = false;
  const hist = [];
  const shortcuts = players.map(p => (p.cpu ? [] : store.topScores(p.name)));
  const checkOutOk = n => (outMode === 'double' ? n >= 2 && n <= 170 && !BOGEYS.has(n) : n >= 1 && n <= 180 && !IMPOSSIBLE.has(n));

  // --- feste Bausteine (werden nur aktualisiert → nichts verspringt) ---
  const cards = players.map((p, i) => {
    const c = { rem: h('div', { class: 'rem' }), co: h('div', { class: 'co' }), meta: h('div', { class: 'meta' }), head: h('div', { class: 'meta head' }) };
    c.el = h('div', { class: 'x01-card' }, c.head, c.rem, c.co, c.meta);
    return c;
  });
  const legsLine = h('div', { class: 'x01-legs' });
  const inVal = h('span', { class: 'val' });
  const inLbl = h('span', { class: 'lbl' }, 'Aufnahme');
  const diBtn = h('button', { class: 'chip-btn di-btn', onClick: () => { diHit = !diHit; paint(); } }, 'Double-In getroffen');
  const inputRow = h('div', { class: 'x01-input' }, inLbl, diBtn, inVal);
  const slots = h('div', { class: 'dart-slots' });
  const micBtn = h('button', { class: 'btn ghost small mic-btn', 'aria-label': 'Mikrofon', 'data-snd': 'none' }, '🎤');
  const undoBtn = h('button', { class: 'btn ghost small', onClick: () => undo() }, icon('undo'), 'Undo');
  const checkBtn = h('button', { 'data-key': 'c', class: 'btn check', 'data-snd': 'none', onClick: () => check() });
  const doneBtn = h('button', { class: 'btn primary', 'data-snd': 'none', onClick: () => submitDarts() }, 'Aufnahme fertig');
  const inputBox = h('div', { class: 'x01-inputbox' });
  const modeSeg = h('div', { class: 'x01-mode' });
  const key = (label, fn, cls = '', k = null) => fastTap(h('button', { class: cls, 'data-snd': 'none', 'data-key': k ?? (/^\d$/.test(String(label)) ? String(label) : null) }, label), fn);
  const sumPad = h('div', { class: 'keypad' },
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(n, () => type(String(n)))),
    key('⌫', () => (input ? back() : undo()), 'del', 'Backspace'), key('0', () => type('0')), key('OK', () => submit(Number(input || 0)), 'ok', 'Enter'));
  const shortRow = h('div', { class: 'shortcuts' });
  const fPad = fieldPad({ miss: true, onDart: k => addDart(k) });
  const board = interactiveBoard({ onPick: k => addDart(k) });

  const voice = makeVoice(alts => onVoice(alts), (on, err) => { micBtn.classList.toggle('on', on); micBtn.textContent = on ? '🎤 an' : '🎤'; if (err) toast(err); });
  if (voice) micBtn.addEventListener('click', () => { const on = voice.toggle(); toast(on ? 'Mikro an – sag z. B. „hundertvierzig“, „Check“ oder „zurück“' : 'Mikro aus'); });
  else micBtn.hidden = true;
  onExitVoice?.(() => voice?.stop());
  // App im Hintergrund / Screen gewechselt → Mikro sauber aus
  const onHide = () => { if (document.visibilityState === 'hidden') voice?.stop(); };
  document.addEventListener('visibilitychange', onHide);
  const watch = setInterval(() => { if (!root.isConnected) { voice?.stop(); clearInterval(watch); document.removeEventListener('visibilitychange', onHide); } }, 1000);

  root.replaceChildren(h('div', { class: 'game x01-game fit-screen' },
    h('div', { class: 'stage x01-stage' },
      h('div', { class: `x01-scores n${N}` }, cards.map(c => c.el)),
      legsLine,
      inputRow, slots),
    h('div', { class: 'controls x01-controls' },
      modeSeg, inputBox,
      h('div', { class: 'btn-row x01-actions' }, undoBtn, micBtn, checkBtn, doneBtn))));

  function paintMode() {
    modeSeg.replaceChildren(segmented([['sum', 'Ziffern'], ['fields', 'Felder'], ['board', 'Scheibe']], inputMode, v => { inputMode = v; darts = []; input = ''; paintMode(); paint(); }));
    inputBox.replaceChildren(...(inputMode === 'sum' ? [shortRow, sumPad] : inputMode === 'fields' ? [fPad] : [h('div', { class: 'x01-board' }, board.el)]));
    root.querySelector('.x01-game').dataset.mode = inputMode;
  }

  const avg = i => (st.visits[i] ? (st.scored[i] / st.visits[i]).toFixed(1) : '–');
  function paint() {
    const p = st.cur;
    cards.forEach((c, i) => {
      c.el.classList.toggle('active', i === p);
      c.head.textContent = `${players[i].cpu ? '🤖 ' : players[i].ch ? `${players[i].ch.emoji} ` : ''}${players[i].name}`;
      c.rem.textContent = st.rem[i];
      c.co.textContent = (st.isIn[i] && checkOutOk(st.rem[i]) && outMode === 'double') ? checkoutPath(st.rem[i]) || ' ' : ' ';
      c.meta.textContent = `Ø ${avg(i)} · Letzte ${st.last[i] ?? '–'}${!st.isIn[i] ? ' · noch nicht eröffnet' : ''}`;
    });
    legsLine.textContent = setsToWin
      ? `First to ${setsToWin} Sets · Sets ${st.sets.join(' : ')} · Legs ${st.legs.join(' : ')}`
      : `First to ${legsToWin} · Legs ${st.legs.join(' : ')}`;
    const sum = darts.reduce((a, k) => a + dartValue(k), 0);
    const cpuTurn = !!players[p].cpu;
    inLbl.textContent = cpuTurn ? `${players[p].name} wirft …` : 'Aufnahme';
    inVal.textContent = inputMode === 'sum' ? (input || '0') : String(sum);
    inVal.classList.toggle('empty', inputMode === 'sum' ? !input : !darts.length);
    diBtn.hidden = !(inputMode === 'sum' && !st.isIn[p] && !cpuTurn);
    diBtn.classList.toggle('on', diHit);
    slots.hidden = inputMode === 'sum';
    slots.replaceChildren(...[0, 1, 2].map(i => h('span', { class: darts[i] ? 'on' : '' }, darts[i] ? dartLabel(darts[i]) : `Dart ${i + 1}`)));
    shortRow.replaceChildren(...shortcuts[p].map(v => key(v, () => submit(v))));
    shortRow.hidden = !shortcuts[p].length;
    const can = checkOutOk(st.rem[p]) && st.isIn[p];
    checkBtn.textContent = can ? `Check (${st.rem[p]})` : 'Check';
    checkBtn.disabled = !can || busy || cpuTurn;
    checkBtn.hidden = inputMode !== 'sum';
    doneBtn.hidden = inputMode === 'sum';
    doneBtn.disabled = busy || cpuTurn;
    undoBtn.disabled = busy || !hist.length;
    root.querySelector('.x01-game').classList.toggle('cpu-turn', cpuTurn);
  }

  // --- Eingabe ---
  const type = d => { if (busy || players[st.cur].cpu) return; if ((input + d).length > 3 || Number(input + d) > 180) return; input = (input + d).replace(/^0+(?=\d)/, ''); sound.play('tap'); paint(); };
  const back = () => { input = input.slice(0, -1); paint(); };
  function addDart(k) {
    if (busy || players[st.cur].cpu || darts.length >= 3) return;
    darts.push(k);
    if (inputMode === 'board') board.throwDart(k);
    sound.play('tap');
    // automatisch abschließen: 3 Darts, Checkout oder Bust
    const r = evalDarts(st.cur, darts);
    if (darts.length === 3 || r.kind !== 'open') { paint(); setTimeout(() => submitDarts(), 220); } else paint();
  }
  function evalDarts(p, ds) {
    let isIn = st.isIn[p], sum = 0, lastCounted = null;
    for (const k of ds) {
      if (!isIn) { if (isDoubleKey(k)) isIn = true; else continue; }
      sum += dartValue(k); lastCounted = k;
      const left = st.rem[p] - sum;
      if (left === 0) return (outMode === 'single' || isDoubleKey(k)) ? { kind: 'out', sum, isIn } : { kind: 'bust', isIn };
      if (left < 0 || (outMode === 'double' && left === 1)) return { kind: 'bust', isIn };
    }
    return { kind: 'open', sum, isIn, lastCounted };
  }
  function submitDarts() {
    if (busy || players[st.cur].cpu) return;
    const p = st.cur;
    const r = evalDarts(p, darts);
    hist.push(JSON.stringify(st));
    st.isIn[p] = r.isIn;
    const total = darts.reduce((a, k) => a + dartValue(k), 0);
    darts = [];
    board.clearDarts();
    if (r.kind === 'out') return legWon(p, r.sum);
    if (r.kind === 'bust') return bust(p);
    scoreVisit(p, r.sum, total);
  }
  function submit(v) {
    if (busy || players[st.cur].cpu) return;
    const p = st.cur;
    if (v > 180 || IMPOSSIBLE.has(v)) { toast(`${v} ist mit 3 Darts nicht möglich`); input = ''; return paint(); }
    hist.push(JSON.stringify(st)); input = '';
    if (!st.isIn[p]) {
      if (v > 0 && diHit) st.isIn[p] = true;
      else { diHit = false; if (v > 0) toast('Noch nicht eröffnet – erst ein Doppel treffen'); return scoreVisit(p, 0, v); }
    }
    diHit = false;
    const left = st.rem[p] - v;
    if (left === 0) return checkOutOk(v) || outMode === 'single' ? legWon(p, v) : bust(p);
    if (left < 0 || (outMode === 'double' && left === 1)) return bust(p);
    scoreVisit(p, v, v);
  }
  function check() {
    const p = st.cur;
    if (busy || players[p].cpu || !checkOutOk(st.rem[p]) || !st.isIn[p]) return;
    hist.push(JSON.stringify(st)); input = '';
    legWon(p, st.rem[p]);
  }
  function scoreVisit(p, v, raw) {
    st.visits[p]++; st.rem[p] -= v; st.scored[p] += v; st.last[p] = v; st.max[p] = Math.max(st.max[p], v);
    if (v >= 100) st.tons[p]++;
    if (!players[p].cpu) store.bumpScore(players[p].name, raw);
    if (v === 180) { confetti(2000); sound.play('record'); } else sound.play(v >= 100 ? 'hit' : 'tap');
    nextPlayer();
  }
  function bust(p) {
    st.visits[p]++; st.last[p] = 'Bust';
    sound.play('lifeLost'); toast(`Bust! ${players[p].name} bleibt auf ${st.rem[p]}`);
    nextPlayer();
  }
  function legWon(p, v) {
    st.visits[p]++; st.scored[p] += v; st.last[p] = v; st.max[p] = Math.max(st.max[p], v); st.rem[p] = 0;
    if (v >= 100) st.tons[p]++;
    if (!players[p].cpu) store.bumpScore(players[p].name, v);
    st.legs[p]++; st.legsTotal++;
    let matchWon = false;
    if (setsToWin) {
      if (st.legs[p] >= LEGS_PER_SET) { st.sets[p]++; st.legs = st.legs.map(() => 0); toast(`Set für ${players[p].name}!`); }
      matchWon = st.sets[p] >= setsToWin;
    } else matchWon = st.legs[p] >= legsToWin;
    if (matchWon) {
      voice?.stop();
      sound.play('record');
      const detail = `${setsToWin ? `Sets ${st.sets.join(' : ')}` : `Legs ${st.legs.join(' : ')}`} · ${players.map((pl, i) => `Ø ${pl.name} ${avg(i)}`).join(' · ')} · Checkout ${v}`;
      onSave(null);
      return onDone(p, detail, st);
    }
    sound.play('finish');
    toast(`Leg für ${players[p].name} – Checkout ${v}!`);
    st.rem = players.map(() => start); st.last = players.map(() => null); st.isIn = players.map(() => inMode !== 'double');
    st.legStarter = (st.legStarter + 1) % N; st.cur = st.legStarter;
    after();
  }
  function nextPlayer() { st.cur = (st.cur + 1) % N; after(); }
  function after() {
    paint(); onSave(st);
    if (players[st.cur].cpu) cpuThrow();
  }
  function cpuThrow() {
    busy = true; paint();
    setTimeout(() => {
      busy = false;
      const p = st.cur;
      const v = cpuVisit(players[p].cpu, st.rem[p], { outMode, needIn: !st.isIn[p] });
      hist.push(JSON.stringify(st));
      if (!st.isIn[p]) { if (v > 0) st.isIn[p] = true; else return scoreVisit(p, 0, 0); }
      const left = st.rem[p] - v;
      toast(`${players[p].name}: ${v}${left === 0 ? ' – Checkout!' : ''}`);
      if (left === 0) return legWon(p, v);
      if (left < 0 || (outMode === 'double' && left === 1)) return bust(p);
      scoreVisit(p, v, v);
    }, 750);
  }
  function undo() {
    if (busy) return;
    if (darts.length) { darts.pop(); board.clearDarts(); darts.forEach(k => board.throwDart(k)); return paint(); }
    // bei Computergegner bis zum eigenen Zug zurück
    let s = hist.pop();
    while (s && players[JSON.parse(s).cur].cpu) s = hist.pop();
    if (s) { st = JSON.parse(s); input = ''; paint(); onSave(st); }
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
    if (inputMode !== 'sum') return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); type(e.key); }
  });

  // --- Ausbullen ---
  function bullOff(done) {
    const order = [];
    let i = 0;
    const ov = h('div', { class: 'bulloff' });
    root.querySelector('.x01-game').append(ov);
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
          h('button', { class: 'btn huge primary', 'data-key': 'Enter', onClick: () => { ov.remove(); st.cur = w; st.legStarter = w; done(); } }, 'Game on!')));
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
  else if (players[st.cur].cpu) cpuThrow();
  return { stop: () => voice?.stop() };
}
