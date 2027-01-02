// Die Lernspiele: Finish-Wege, Übergänge üben, Ich werde Caller, Dart-Quiz.
import { h, icon } from '../ui.js';
import { sound } from '../sound.js';
import { fieldPad, numPad, dartValue, dartLabel } from '../pads.js';
import { rpick, rshuffle } from '../rng.js';
import { interactiveBoard, pointIn } from './iboard.js';
import { finishPool, solution, validStatus, conventional } from './finishmath.js';
import { judge, whyExample, isFinish, setHitRate, rankTargets, bestTarget, plan, rescue, expertAim, EXPERT_NOTE } from './transmath.js';
import { BOGEYS } from '../checkouts.js';
import { DIFFS, timeBar, tracker, fmtSec } from './common.js';
import { loadQuiz, CAT_COLORS } from './quizdata.js';

const chipsOf = keys => keys.length ? keys.map(dartLabel).join(' · ') : ' ';

// ======================= Finish-Wege =======================
export function runFinish({ root, cfg, rng, onDone, setCleanup }) {
  const pool = finishPool(cfg.min, cfg.max);
  const tasks = [];
  for (let i = 0, prev = null; i < cfg.rounds; i++) { let n; do { n = rpick(rng, pool); } while (n === prev && pool.length > 1); tasks.push(n); prev = n; }
  const tr = tracker(cfg.rounds);
  const bar = timeBar();
  const ib = interactiveBoard({ onPick: (k, at) => pick(k, at) });
  let i = 0, keys = [], done = false, autoT = null;

  const el = {
    head: h('div', { class: 'lg-head' }), rest: h('div', { class: 'big lg-rest' }),
    chips: h('div', { class: 'lg-chips' }), fb: h('div', { class: 'lg-feedback' }),
    undo: h('button', { class: 'btn ghost undo-btn small', 'data-key': 'Backspace', onClick: () => { if (!done && keys.length) { keys.pop(); ib.clearDarts(); keys.forEach((k, n) => { ib.throwDart(k); ib.markHit(n); }); userPath(); paint(); } } }, icon('undo'), 'Undo'),
    next: h('button', { class: 'btn primary small', 'data-key': 'Enter', onClick: () => next() }, 'Weiter'),
  };
  root.replaceChildren(h('div', { class: 'game learn-game finish-game fit-screen' },
    h('div', { class: 'stage lg-stage' }, el.head, bar.el,
      h('div', { class: 'fin-row' }, h('div', { class: 'fin-lbl' }, 'Rest'), el.rest, el.chips), el.fb),
    h('div', { class: 'fin-board' }, ib.el),
    h('div', { class: 'btn-row fin-btns' }, el.undo, el.next)));

  function paint() {
    el.head.replaceChildren(h('span', {}, `Aufgabe ${i + 1}/${cfg.rounds}`), h('span', { class: 'lg-score' }, `✓ ${tr.correct}`), h('span', {}, tr.streak >= 2 ? `🔥 ${tr.streak}` : ''));
    el.rest.textContent = tasks[i];
    el.chips.textContent = chipsOf(keys);
    el.next.style.visibility = done ? 'visible' : 'hidden';
    el.undo.disabled = done || !keys.length;
  }
  function startTask() {
    keys = []; done = false; clearTimeout(autoT);
    ib.clearDarts(); ib.unmarkAll();
    el.fb.className = 'lg-feedback'; el.fb.textContent = 'Jeder gültige Weg zählt – letzter Dart aufs Doppel';
    paint();
    bar.start(DIFFS[cfg.diff].sec * 1000, () => finishTask(false, true));
  }
  // Treffer-Glühen + Label und eigener Weg als Linie
  const userPath = () => {}; // keine 1-2-3-Nummern mehr – nur Pfeile + Label
  function pick(k, at = null) {
    if (done) return;
    keys.push(k);
    ib.throwDart(k, Math.random, at);
    ib.markHit(keys.length - 1);
    userPath();
    const st = validStatus(tasks[i], keys);
    if (st === 'ok') finishTask(true);
    else if (st === 'wrong') finishTask(false);
    else { sound.play('tap'); paint(); }
  }
  function finishTask(ok, timeout = false) {
    if (done) return;
    done = true;
    const ms = timeout ? DIFFS[cfg.diff].sec * 1000 : bar.stop();
    if (timeout) bar.stop();
    tr.add(ok, ms, { n: tasks[i] });
    const fast = solution(tasks[i]);
    const conv = conventional(tasks[i]);
    const same = fast.join() === conv.join();
    sound.play(ok ? 'hit' : 'miss');
    const way = (label, ks, cls) => h('div', { class: `fin-way ${cls}` }, h('span', {}, label), h('b', {}, ks.map(dartLabel).join(' · ')));
    el.fb.className = `lg-feedback ${ok ? 'ok' : 'bad'}`;
    el.fb.replaceChildren(
      h('div', { class: 'fin-verdict' }, ok ? `Richtig! ✓ ${fmtSec(ms)}${keys.length > fast.length ? ' – geht auch schneller' : ''}` : timeout ? 'Zeit abgelaufen' : 'Leider kein gültiger Weg'),
      same ? way('Schnellster & konventioneller Weg', fast, 'fast') : [way('Schnellster Weg', fast, 'fast'), way('Konventionell', conv, 'conv')]);
    if (!ok) { conv.forEach(k => ib.mark(k, 'ib-good')); ib.drawPath(conv.map(k => pointIn(k)), { alt: true }); }
    paint();
    autoT = setTimeout(next, ok ? 2200 : 4000);
  }
  function next() {
    clearTimeout(autoT);
    if (!done) return;
    i++;
    if (i >= tasks.length) {
      const errors = {};
      tr.items.filter(x => !x.ok).forEach(x => { errors[x.n] = (errors[x.n] || 0) + 1; });
      return onDone({ points: tr.correct, total: tr.total, avgMs: tr.avgMs(), totalMs: tr.totalMs(), bestStreak: tr.bestStreak, errors });
    }
    startTask();
  }
  setCleanup(() => { bar.stop(); clearTimeout(autoT); });
  startTask();
}

// ======================= Ich werde Caller =======================
// Werfer-Typen: amateur = wild übers Board, gut = Scoring-Bereich mit Ausreißern (7, 1, 5 …), leek = immer straight T20/T19
export const THROWERS = {
  amateur: { label: 'Amateur', desc: 'Komplett verrückte Würfe – überall auf dem Board, auch mal daneben.' },
  gut: { label: 'Gut', desc: 'Standard-Würfe in 20 und 19 – aber oft auch mal 1, 5, 7 oder 3.' },
  leek: { label: 'The Leek', desc: 'Einfachster Modus: wirft immer straight gute Zahlen (20er und 19er).' },
};
function callerDart(rng, level = 'gut') {
  const r = rng();
  const ring = (t, d) => { const q = rng(); return q < t ? 'T' : q < t + d ? 'D' : 'S'; };
  if (level === 'leek') {
    const num = r < .75 ? 20 : 19;
    return `${rng() < .55 ? 'T' : 'S'}${num}`;
  }
  if (level === 'amateur') {
    if (r < .12) return 'MISS';
    if (r < .18) return rng() < .3 ? '50' : '25';
    const num = r < .4 ? [20, 1, 5][Math.floor(rng() * 3)] : 1 + Math.floor(rng() * 20);
    return `${ring(.1, .12)}${num}`;
  }
  // gut
  const w = (a, b, c) => { const x = rng(); return x < .5 ? a : x < .75 ? b : c; };
  if (r < .07) return rng() < .35 ? '50' : '25';
  if (r < .09) return 'MISS';
  const num = r < .56 ? w(20, 1, 5) : r < .9 ? w(19, 7, 3) : 1 + Math.floor(rng() * 20);
  return `${ring(.2, .07)}${num}`;
}

export function runCaller({ root, cfg, rng, onDone, setCleanup }) {
  const tasks = Array.from({ length: cfg.rounds }, () => [callerDart(rng, cfg.thrower), callerDart(rng, cfg.thrower), callerDart(rng, cfg.thrower)]);
  const tr = tracker(cfg.rounds);
  const bar = timeBar();
  const ib = interactiveBoard({ view: cfg.view || 'front' });
  let i = 0, input = '', phase = 'throw', timers = [], autoT = null;

  const el = {
    head: h('div', { class: 'lg-head' }), sum: h('div', { class: 'x01-input' }), fb: h('div', { class: 'lg-feedback' }),
    next: h('button', { class: 'btn primary small fb-next', 'data-key': 'Enter', onClick: () => next() }, 'Weiter'),
  };
  const pad = numPad({
    onDigit: d => { if (phase !== 'input' || (input + d).length > 3) return; input = (input + d).replace(/^0+(?=\d)/, ''); paint(); },
    onBack: () => { if (phase === 'input') { input = input.slice(0, -1); paint(); } },
    onOk: () => { if (phase === 'input') answer(false); },
  });
  root.replaceChildren(h('div', { class: 'game learn-game caller-game fit-screen' },
    h('div', { class: 'stage lg-stage' }, el.head, bar.el),
    h('div', { class: 'fin-board' }, ib.el),
    h('div', { class: 'caller-io' }, el.sum, el.fb),
    h('div', { class: 'controls' }, pad)));

  function paint() {
    el.head.replaceChildren(h('span', {}, `Aufnahme ${i + 1}/${cfg.rounds}`), h('span', { class: 'lg-score' }, `✓ ${tr.correct}`), h('span', {}, tr.streak >= 2 ? `🔥 ${tr.streak}` : ''));
    el.sum.replaceChildren(h('span', { class: 'lbl' }, phase === 'throw' ? 'Darts fliegen …' : 'Summe'), h('span', { class: `val${input ? '' : ' empty'}` }, input || '0'));
    pad.classList.toggle('locked', phase !== 'input');
  }
  function startTask() {
    phase = 'throw'; input = ''; clearTimeout(autoT);
    ib.zoomReset(); ib.clearDarts(); ib.unmarkAll(); bar.idle();
    el.fb.className = 'lg-feedback'; el.fb.textContent = ' ';
    paint();
    tasks[i].forEach((k, n) => timers.push(setTimeout(() => { ib.throwDart(k, rng); sound.play('tap'); }, 350 + n * cfg.interval)));
    timers.push(setTimeout(() => ib.zoomToDarts(), 350 + 2 * cfg.interval + 380));
    timers.push(setTimeout(() => {
      phase = 'input'; paint();
      bar.start(DIFFS[cfg.diff].sec * 1000, () => answer(true));
    }, 350 + 2 * cfg.interval + 420));
  }
  function answer(timeout) {
    if (phase !== 'input') return;
    phase = 'result';
    const ms = timeout ? DIFFS[cfg.diff].sec * 1000 : bar.stop();
    if (timeout) bar.stop();
    const total = tasks[i].reduce((a, k) => a + dartValue(k), 0);
    const ok = !timeout && Number(input || -1) === total;
    tr.add(ok, ms, { total });
    sound.play(ok ? 'hit' : 'miss');
    ib.darts.forEach((_, n) => ib.markHit(n));
    el.fb.className = `lg-feedback ${ok ? 'ok' : 'bad'}`;
    el.fb.replaceChildren(h('span', {}, ok ? `Richtig! ${fmtSec(ms)} · ` : timeout ? 'Zeit abgelaufen · ' : `Falsch (${input || '–'}) · `),
      h('b', {}, `${total}`), h('span', {}, ` = ${tasks[i].map(dartLabel).join(' + ')}`), el.next);
    paint();
    if (ok) autoT = setTimeout(next, 1100);
  }
  function next() {
    clearTimeout(autoT);
    if (phase !== 'result') return;
    i++;
    if (i >= tasks.length) return onDone({ points: tr.correct, total: tr.total, avgMs: tr.avgMs(), totalMs: tr.totalMs(), bestStreak: tr.bestStreak });
    startTask();
  }
  setCleanup(() => { timers.forEach(clearTimeout); bar.stop(); clearTimeout(autoT); });
  startTask();
}


// ======================= Übergänge üben =======================
// Rest über 170 (Standard 265–320): Mit drei Darts ein Finish stellen. Du tippst dein Ziel,
// die App würfelt Treffer oder Single derselben Zahl. Jede Entscheidung wird bewertet und erklärt.
const stepsTxt = st => st.map(dartLabel).join(' · ');
export function runTrans({ root, cfg, rng, onDone, setCleanup }) {
  setHitRate(0); // Bewertung: Mittel über drei Spielstärken, keine simulierten Fehlwürfe
  return cfg.mode === 'train' ? transTrain({ root, cfg, rng, onDone, setCleanup }) : transLearn({ root, cfg, rng, onDone, setCleanup });
}
const sl = k => k === 'MISS' ? '0' : k === '50' ? 'Bull' : k[0] === 'S' ? k.slice(1) : k; // kurz: T20 · 20 · D20
const whyDead = left => left > 170 ? 'zu hoch' : BOGEYS.has(left) ? 'Bogey' : left < 2 ? 'überworfen' : '';
// Zeile „T18 → 251 · T20 → 191 · T20 → 131 ✓“
const flow = f => h('span', { class: 'tr-flow' }, ...f.steps.flatMap((k, n) => [n ? h('i', {}, ' · ') : '', h('b', {}, sl(k)), ` → ${f.rests[n]}`]), f.ok ? h('em', { class: 'ok' }, ' ✓') : h('em', { class: 'no' }, ` ✗ ${whyDead(f.rest)}`));

// ---------- Lernen: Rest eingeben → bester Weg mit Begründung ----------
function transLearn({ root, cfg, rng, onDone, setCleanup }) {
  const lo = Math.max(171, Math.min(cfg.min, cfg.max)), hi = Math.min(400, Math.max(cfg.min, cfg.max));
  const ib = interactiveBoard({ onPick: k => compare(k) });
  let digits = '', rest = 0, seen = 0, best = null, mode = 'input';
  const t0 = performance.now();
  const el = { val: h('span', { class: 'val empty' }, '0'), out: h('div', { class: 'tr-out' }) };
  const rndBtn = () => h('button', { class: 'btn ghost small', onClick: () => { digits = String(lo + Math.floor(rng() * (hi - lo + 1))); show(); } }, 'Zufall');
  const doneBtn = () => h('button', { class: 'btn ghost small', onClick: () => onDone({ points: seen, total: seen, avgMs: seen ? (performance.now() - t0) / seen : 0, totalMs: performance.now() - t0, bestStreak: seen, errors: {}, finishes: null }) }, 'Fertig');
  const pad = numPad({ onDigit: d => { if ((digits + d).length <= 3) { digits = (digits + d).replace(/^0+(?=\d)/, ''); paintVal(); } }, onBack: () => { digits = digits.slice(0, -1); paintVal(); }, onOk: show, okLabel: 'Zeigen' });
  const input = h('div', { class: 'x01-input tr-input' }, h('span', { class: 'lbl' }, 'Dein Rest'), el.val);
  const boardBox = h('div', { class: 'fin-board tr-board' }, ib.el);
  const ctl = h('div', { class: 'controls' });
  root.replaceChildren(h('div', { class: 'game learn-game trans-game trans-learn fit-screen' },
    h('div', { class: 'stage lg-stage' }, input, el.out), boardBox, ctl));
  function layout() {
    root.firstChild.classList.toggle('tl-show', mode === 'show');
    boardBox.style.display = mode === 'show' ? '' : 'none';
    ctl.replaceChildren(...(mode === 'input'
      ? [pad, h('div', { class: 'btn-row' }, rndBtn(), doneBtn())]
      : [h('div', { class: 'btn-row' }, h('button', { class: 'btn primary small', onClick: newRest }, 'Neuer Rest'), rndBtn(), doneBtn())]));
  }
  function newRest() { digits = ''; mode = 'input'; paintVal(); el.out.replaceChildren(line('dim', 'Gib deinen Rest ein (z. B. 305) oder tippe auf „Zufall“.')); layout(); }
  // Ziffern auf der Tastatur starten auch im Ergebnis direkt einen neuen Rest
  const onKey = e => { if (mode === 'show' && /^[0-9]$/.test(e.key)) { digits = ''; mode = 'input'; layout(); } };
  document.addEventListener('keydown', onKey, true);
  setCleanup(() => document.removeEventListener('keydown', onKey, true));
  function paintVal() { el.val.textContent = digits || '0'; el.val.classList.toggle('empty', !digits); }
  const line = (cls, ...kids) => h('div', { class: `tr-line ${cls}` }, ...kids);
  function show() {
    const r = Number(digits); paintVal();
    if (!r) return;
    rest = r;
    ib.clearDarts(); ib.unmarkAll();
    if (r > 400) { el.out.replaceChildren(line('bad', 'Bitte einen Rest bis 400 eingeben.')); return; }
    seen++; mode = 'show';
    if (r <= 170) {
      best = null;
      el.out.replaceChildren(isFinish(r) ? line('ok', h('b', {}, `${r} ist schon ein Finish`), ` – ${conventional(r).map(sl).join(' · ')}`) : line('bad', h('b', {}, `${r} ist ein Bogey`), ' – mit 3 Darts nicht zu checken. Stell dir mit einem Dart ein Finish.'));
      return layout();
    }
    const rank = rankTargets(r, 3);
    const ex = expertAim(r);
    best = ex ? (rank.find(x => x.t === ex) || rank[0]) : rank[0];
    const p = plan(r, 3, best.t, ex ? r : null);
    const kids = [line('head', h('span', {}, `Bei ${r} gehst du auf`), h('b', { class: 'tr-best' }, sl(best.t)))];
    if (ex) kids.push(line('pro', h('small', {}, 'Profi-Weg'), EXPERT_NOTE[r]));
    if (best.c < 0.005) kids.push(line('bad', 'Mit 3 Darts ist hier kein Finish mehr zu stellen – einfach maximal scoren (T20).'));
    else {
      kids.push(line('why', h('small', {}, 'Triple sitzt'), flow(p.hit)));
      if (p.miss) kids.push(line('why', h('small', {}, `Nur ${sl('S' + best.t.slice(1))}`), flow(p.miss)));
      const alts = ex ? [] : rank.slice(1).filter(x => Math.abs(x.c - best.c) < 0.005 && Math.abs(x.rob - best.rob) < 0.005).slice(0, 2).map(x => sl(x.t));
      if (alts.length) kids.push(line('dim', `Genauso gut: ${alts.join(', ')}`));
      if (best.t !== 'T20') kids.push(reason(r, 'T20'));
    }
    kids.push(line('dim tr-hint', 'Tipp ein Feld aufs Board, um es zu vergleichen.'));
    el.out.replaceChildren(...kids);
    ib.mark(best.t, 'ib-good');
    layout();
  }
  // Warum ist best besser als t?
  function reason(r, t) {
    const j = judge(r, 3, t);
    if (j.ok) return line('ok tr-cmp', h('b', {}, `${sl(t)} ist genauso gut ✓`));
    const kids = [h('b', {}, `Warum nicht ${sl(t)}?`)];
    if (t[0] === 'T' && rescue(r, 3, t) < 0.005 && best.rob > 0.005) {
      kids.push(h('span', { class: 'tr-why' }, `Kommt nur die ${t.slice(1)}, stehst du auf ${r - Number(t.slice(1))} – mit zwei Darts kein Finish mehr möglich.`));
    } else {
      const ex = whyExample(r, 3, best.t, t);
      kids.push(ex?.mine ? h('span', { class: 'tr-why dim' }, 'z. B. ', flow(ex.mine)) : h('span', { class: 'tr-why dim' }, `${sl(best.t)} lässt dir mehr Wege aufs Finish.`));
    }
    return line('bad tr-cmp', ...kids);
  }
  function compare(k) {
    if (!best) return;
    ib.unmarkAll(); ib.mark(best.t, 'ib-good');
    el.out.querySelectorAll('.tr-cmp').forEach(n => n.remove());
    if (k === best.t) return;
    el.out.querySelector('.tr-hint')?.before(reason(rest, k));
  }
  paintVal();
  newRest();
}

// ---------- Üben: Rest vorgegeben, echte Würfe eingeben ----------
function transTrain({ root, cfg, rng, onDone, setCleanup }) {
  const lo = Math.max(182, Math.min(cfg.min, cfg.max)), hi = Math.min(350, Math.max(cfg.min, cfg.max));
  const tasks = [];
  for (let n = 0, prev = null; n < cfg.rounds; n++) { let r; do { r = lo + Math.floor(rng() * (hi - lo + 1)); } while (r === prev && hi > lo); tasks.push(r); prev = r; }
  const tr = tracker(cfg.rounds * 3);
  const ib = interactiveBoard({ onPick: (k, at) => enter(k, at) });
  let i = 0, rest = 0, d = 0, keys = [], phase = 'aim', t0 = 0, finishes = 0, tipOpen = false;
  const errors = {};
  const el = {
    head: h('div', { class: 'lg-head' }), rest: h('div', { class: 'big lg-rest' }),
    chips: h('div', { class: 'lg-chips' }), fb: h('div', { class: 'lg-feedback tr-fb' }),
    tip: h('button', { class: 'btn ghost small', 'data-key': 't', onClick: () => { tipOpen = true; paintTip(); } }, 'Tipp'),
    miss: h('button', { class: 'btn ghost small', onClick: () => enter('MISS') }, 'Daneben'),
    next: h('button', { class: 'btn primary small', 'data-key': 'Enter', onClick: () => next() }, 'Weiter'),
    undo: h('button', { class: 'btn ghost small undo-btn', 'data-key': 'Backspace', onClick: () => undo() }, icon('undo'), 'Undo'),
  };
  // Undo: Zustand vor jedem Dart merken (inkl. Bewertung & Zählung), Board wird neu gezeichnet
  let hist = [];
  const snap = () => ({ rest, d, keys: [...keys], phase, finishes, errors: { ...errors }, tr: { done: tr.done, correct: tr.correct, streak: tr.streak, bestStreak: tr.bestStreak, times: [...tr.times], items: [...tr.items] },
    fbCls: el.fb.className, fb: [...el.fb.childNodes].map(n => n.cloneNode(true)), darts: ib.darts.map(x => ({ ...x })) });
  function undo() {
    const s0 = hist.pop();
    if (!s0) return;
    ({ rest, d, phase, finishes } = s0); keys = s0.keys;
    Object.keys(errors).forEach(k => delete errors[k]); Object.assign(errors, s0.errors);
    Object.assign(tr, s0.tr);
    ib.clearDarts();
    s0.darts.forEach((x, n) => { ib.throwDart(x.key, rng, [x.x, x.y]); ib.markHit(n, sl(x.key)); });
    el.fb.className = s0.fbCls; el.fb.replaceChildren(...s0.fb);
    tipOpen = false; t0 = performance.now();
    sound.play('tap');
    paint();
  }
  root.replaceChildren(h('div', { class: 'game learn-game finish-game trans-game fit-screen' },
    h('div', { class: 'stage lg-stage' }, el.head,
      h('div', { class: 'fin-row' }, h('div', { class: 'fin-lbl' }, 'Rest'), el.rest, el.chips), el.fb),
    h('div', { class: 'fin-board' }, ib.el),
    h('div', { class: 'btn-row fin-btns' }, el.undo, el.tip, el.miss, el.next)));
  const line = (cls, ...kids) => h('div', { class: `tr-line ${cls}` }, ...kids);
  function paint() {
    el.undo.disabled = !hist.length;
    el.head.replaceChildren(h('span', {}, `Aufgabe ${i + 1}/${cfg.rounds}`), h('span', { class: 'lg-score' }, `✓ ${tr.correct}/${tr.done}`), h('span', {}, phase === 'done' ? 'Aufnahme fertig' : `Dart ${d + 1}/3`));
    el.rest.textContent = rest;
    el.chips.textContent = keys.map(sl).join(' · ') || ' ';
    el.next.style.display = phase === 'done' ? '' : 'none';
    el.tip.style.display = el.miss.style.display = phase === 'done' ? 'none' : '';
  }
  function paintTip() {
    el.fb.querySelector('.tr-tip')?.remove();
    if (!tipOpen || phase === 'done') return;
    const t = expertAim(tasks[i], keys) || bestTarget(rest, 3 - d).t;
    el.fb.append(line('tr-tip', 'Tipp: ', h('b', {}, sl(t))));
  }
  function startTask() {
    rest = tasks[i]; d = 0; keys = []; phase = 'aim'; tipOpen = false; t0 = performance.now(); hist = [];
    ib.clearDarts(); ib.unmarkAll();
    el.fb.className = 'lg-feedback tr-fb';
    el.fb.replaceChildren(line('ask', 'Wirf deine Aufnahme und tipp jeden Treffer aufs Board.'));
    paint();
  }
  function enter(k, at = null) {
    if (phase !== 'aim') return;
    hist.push(snap());
    const left = 3 - d;
    const exA = expertAim(tasks[i], keys);
    const b = exA ? { t: exA } : bestTarget(rest, left);
    const num = x => x === 'MISS' ? null : x === '25' || x === '50' ? 'B' : x.slice(1);
    const bn = num(b.t);
    // passt: gleiche Zahl wie empfohlen (Triple oder die Single daneben) – oder gleich gute Alternative
    const aimGuess = k === 'MISS' ? null : k[0] === 'S' ? `T${k.slice(1)}` : k;
    const ok = num(k) === bn || (!exA && aimGuess && judge(rest, left, aimGuess).ok) || (exA === '25' && num(k) === '19');
    tr.add(ok, performance.now() - t0, { n: tasks[i] });
    if (!ok) errors[tasks[i]] = (errors[tasks[i]] || 0) + 1;
    if (k !== 'MISS') { ib.throwDart(k, rng, at); ib.markHit(ib.darts.length - 1, sl(k)); }
    const before = rest;
    rest -= k === 'MISS' ? 0 : dartValue(k);
    keys.push(k); d++;
    const kids = [ok ? line('ok', h('b', {}, `✓ ${sl(k)}`), num(k) === bn ? ` – passt, ${sl(b.t)} war richtig.` : ` – passt, genauso gut wie ${sl(b.t)}.`) : line('bad', h('b', {}, `Empfohlen war ${sl(b.t)}`), aimGuess ? ` statt ${sl(aimGuess)}` : '')];
    if (!ok && aimGuess && left > 1) {
      const ex = whyExample(before, left, b.t, aimGuess);
      if (ex?.mine) kids.push(line('dim', 'z. B. ', flow(ex.mine), ' statt ', flow(ex.best)));
    }
    kids.push(line('res', `Rest ${rest}`));
    sound.play(ok ? 'hit' : 'miss');
    if (d >= 3) {
      phase = 'done';
      const okFin = isFinish(rest);
      if (okFin) finishes++;
      kids.push(line(okFin ? 'fin ok' : 'fin bad', okFin ? h('b', {}, `Finish gestellt ✓ ${rest}: ${conventional(rest).map(sl).join(' · ')}`) : h('b', {}, `Kein Finish – Rest ${rest}${rest > 170 ? ' ist zu hoch' : BOGEYS.has(rest) ? ' ist ein Bogey' : ''}`)));
      sound.play(okFin ? 'finish' : 'miss');
    }
    tipOpen = false;
    el.fb.className = `lg-feedback tr-fb ${ok ? 'ok' : 'bad'}`;
    el.fb.replaceChildren(...kids);
    t0 = performance.now();
    paint();
  }
  function next() {
    if (phase !== 'done') return;
    i++;
    if (i >= tasks.length) return onDone({ points: tr.correct, total: tr.total, avgMs: tr.avgMs(), totalMs: tr.totalMs(), bestStreak: tr.bestStreak, errors, finishes });
    startTask();
  }
  setCleanup(() => {});
  startTask();
}

// ======================= Dart-Quiz =======================
export async function runQuiz({ root, cfg, rng, onDone }) {
  const data = await loadQuiz();
  const cats = cfg.cats?.length ? cfg.cats : Object.keys(data.categories);
  const pool = data.questions.filter(q => cats.includes(q.cat));
  const qs = rshuffle(rng, pool).slice(0, Math.min(cfg.rounds, pool.length)).map(q => ({ ...q, answers: rshuffle(rng, [q.a, ...q.wrong]) }));
  if (!qs.length) { root.replaceChildren(h('p', { class: 'empty' }, 'Keine Fragen in den gewählten Kategorien.')); return; }
  const tr = tracker(qs.length);
  const perCat = {};
  let i = 0, t0 = 0, answered = false;

  function render() {
    const q = qs[i];
    answered = false; t0 = performance.now();
    const fb = h('div', { class: 'lg-feedback' }, ' ');
    const next = h('button', { class: 'btn primary', 'data-key': 'Enter', style: { visibility: 'hidden' }, onClick: () => { i++; i >= qs.length ? done() : render(); } }, i + 1 >= qs.length ? 'Auswertung' : 'Nächste Frage');
    const btns = q.answers.map((a, k) => h('button', { class: 'qz-answer', 'data-key': String(k + 1), 'data-snd': 'none', onClick: () => choose(k) },
      h('span', { class: 'qz-letter' }, 'ABCD'[k]), h('span', {}, a)));
    function choose(k) {
      if (answered) return;
      answered = true;
      const ok = q.answers[k] === q.a;
      const ms = performance.now() - t0;
      tr.add(ok, ms, { cat: q.cat, id: q.id });
      score.textContent = `✓ ${tr.correct}`;
      const c = perCat[q.cat] || (perCat[q.cat] = [0, 0]); c[0]++; if (ok) c[1]++;
      sound.play(ok ? 'hit' : 'miss');
      btns.forEach((b, j) => { b.disabled = true; if (q.answers[j] === q.a) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
      fb.className = `lg-feedback ${ok ? 'ok' : 'bad'}`;
      fb.textContent = ok ? 'Richtig! ✓' : `Leider falsch – richtig: ${q.a}`;
      next.style.visibility = 'visible';
      bar.style.width = `${((i + 1) / qs.length) * 100}%`;
    }
    const bar = h('i', { style: { width: `${(i / qs.length) * 100}%` } });
    const score = h('span', { class: 'lg-score' }, `✓ ${tr.correct}`);
    root.replaceChildren(h('div', { class: 'game learn-game' },
      h('div', { class: 'scroll' },
        h('div', { class: 'lg-head' }, h('span', {}, `Frage ${i + 1}/${qs.length}`), score, h('span', {}, tr.streak >= 2 ? `🔥 ${tr.streak}` : '')),
        h('div', { class: 'progress' }, bar),
        h('div', { class: 'qz-card' },
          h('span', { class: 'qz-cat', style: { background: CAT_COLORS[q.cat] || 'var(--leek)' } }, data.categories[q.cat] || q.cat),
          h('div', { class: 'qz-q' }, q.q)),
        h('div', { class: 'qz-answers' }, btns),
        fb),
      h('div', { class: 'controls' }, next)));
  }
  function done() {
    onDone({ points: tr.correct, total: tr.total, avgMs: tr.avgMs(), totalMs: tr.totalMs(), bestStreak: tr.bestStreak, perCat });
  }
  render();
}
