// Drucktraining: simulierte Matchsituationen auf Basis deiner Schwächen. Fehler kosten Leben und Strafpunkte.
import { optionCards } from '../setupui.js';
import { h, icon, segmented, fmtDuration, pct, pick, heartImg, confetti } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard, pathKeys, boardKeys } from '../board.js';
import { checkoutPath, BOGEYS } from '../checkouts.js';
import { minDarts } from '../learn/finishmath.js';
import { leaveRating, leaveValue, possibleVisit } from '../leave.js';
import { analyzeWeaknesses } from '../weakness.js';
import { numPad } from '../pads.js';
import { store, uid } from '../store.js';
import { resultScreen, bars, card, ring } from '../dash.js';

export const PR_LEVELS = { easy: 'Leicht', mid: 'Mittel', hard: 'Schwer' };
export const PR_TYPES = {
  check: 'Checken oder verlieren',
  matchdart: 'Matchdart',
  setup: 'Stellen unter Druck',
  score: 'Dagegenhalten',
  bull: 'Bull fürs Match',
};
const OPP_FLAVOR = ['Entscheidungsleg', 'Matchdarts gegen dich', 'Letztes Leg im Ligaspiel', 'Finale, 5:5', 'Der Gegner steht schon am Oche', 'Alles oder nichts'];
const STRAFEN = ['10 Darts auf D16 – jeder Fehler zählt', '9 Darts Bull – mind. 2 Treffer', 'Doppel 1 bis 5 nacheinander', '3 Aufnahmen: jede 60+', '20 Kniebeugen und weiter 😅', '6 Darts auf D20 – mind. 1 Treffer'];
const toKey = p => (p === 'Bull' ? 'BULL' : p);

function bestLeaveHint(R, maxScore = 140) {
  let best = null;
  for (let s = 26; s <= Math.min(180, maxScore); s++) {
    const r = R - s;
    if (!possibleVisit(s) || r < 2 || r > 170) continue;
    const v = leaveValue(r);
    if (!best || v > best.v || (v === best.v && s < best.s)) best = { s, r, v };
  }
  return best ? `${best.s} werfen → ${best.r} Rest${checkoutPath(best.r) ? ` (${checkoutPath(best.r)})` : ''}` : '';
}

export default {
  id: 'pressure',
  name: 'Drucktraining',
  short: 'Matchsituationen simuliert – Fehler kosten Leben.',
  tracked: true,
  info: {
    lines: [
      'Die App simuliert Spielstände: „67 Rest, Gegner steht auf D20 – checken!“ oder „Gegner auf 170, du hast 235 – stell dir ein Finish“.',
      'Die Situationen kommen bevorzugt aus deinen Schwächen (schwache Doppel und Checkouts aus der Statistik).',
      'Geschafft = Punkte (mit Serien-Bonus). Nicht geschafft = ein Leben weg, Strafpunkte – und optional eine Strafaufgabe.',
      'Am Ende siehst du deine Clutch-Quote: Wie gut bist du, wenn es zählt?',
    ],
    steps: [
      { hl: pathKeys('T17 D8'), cap: '67 Rest – Gegner auf D20', darts: [['T17', true], ['D8', true]] },
      { hl: ['D16'], cap: 'Matchdart D16 – ein Dart', darts: [['D16', true]] },
    ],
  },
  mount(root, ctx) {
    const s = ctx.settings;
    let level = s.prLevel ?? 'mid', count = s.prCount ?? 12, strafe = s.prStrafe ?? true;
    let lives = 3, pts = 0, streak = 0, done = [], sc = null, digits = '', phase = 'setup', startedAt = 0, feedback = null;
    const board = createBoard({ className: 'mini-board', mid: true });
    const weak = analyzeWeaknesses({ maxFields: 8, maxCheckouts: 8 });
    const weakDoubles = weak.list.filter(w => w.type === 'field' && /^D\d+$/.test(w.key)).map(w => w.key);
    const weakCo = weak.list.filter(w => w.type === 'co').map(w => w.key);

    function makeScenario() {
      const r = Math.random();
      const oppOn = pick(['D20', 'D16', 'D18', 'D10', '40', '32', 'Bull', '170', '100', '81']);
      const flavor = pick(OPP_FLAVOR);
      const types = level === 'easy' ? ['check', 'check', 'matchdart', 'setup', 'score'] : level === 'mid' ? ['check', 'check', 'matchdart', 'setup', 'setup', 'score', 'bull'] : ['check', 'check', 'check', 'matchdart', 'setup', 'setup', 'score', 'bull'];
      const type = pick(types);
      if (type === 'check') {
        const hi = level === 'easy' ? 60 : level === 'mid' ? 100 : 170;
        let n = weakCo.length && r < 0.5 ? pick(weakCo.filter(x => x <= hi)) : null;
        if (!n) { do { n = 2 + Math.floor(Math.random() * (hi - 1)); } while (BOGEYS.has(n) || minDarts(n) > 3); }
        const darts = level === 'hard' && n <= 60 && Math.random() < 0.4 ? 2 : 3;
        return { type, n, darts, flavor, opp: oppOn, title: `${n} Rest`, task: `Checken mit ${darts} Darts`, path: checkoutPath(n), keys: pathKeys(checkoutPath(n)), worth: minDarts(n) + (darts < 3 ? 2 : 0) };
      }
      if (type === 'matchdart') {
        const d = weakDoubles.length && r < 0.6 ? pick(weakDoubles) : pick(['D20', 'D16', 'D8', 'D10', 'D12', 'D18', 'D4', 'D14']);
        const darts = level === 'hard' ? 1 : level === 'mid' ? pick([1, 2]) : 2;
        return { type, n: Number(d.slice(1)) * 2, d, darts, flavor: 'Matchdart', opp: oppOn, title: d, task: `${darts === 1 ? 'Ein Dart' : `${darts} Darts`} – triff das Doppel`, path: d, keys: [d], worth: darts === 1 ? 3 : 2 };
      }
      if (type === 'setup') {
        const R = level === 'easy' ? 171 + Math.floor(Math.random() * 40) : level === 'mid' ? 180 + Math.floor(Math.random() * 80) : 200 + Math.floor(Math.random() * 101);
        const opp = pick(['170', '40', '32', '100', '36', '121']);
        return { type, R, flavor: `Gegner steht auf ${opp}`, opp, title: `${R} Rest`, task: level === 'hard' ? 'Stell dir ein 2-Dart-Finish (≤ 110, kein Bogey)' : 'Bring dich auf ein Finish (≤ 170, kein Bogey)', keys: ['T20', 'T19'], worth: 2 };
      }
      if (type === 'score') {
        const need = level === 'easy' ? 60 : level === 'mid' ? 81 : 100;
        return { type, need, flavor: 'Gegner hat 9-Darter-Kurs', opp: '81', title: `${need}+`, task: `Wirf mindestens ${need} – sonst checkt er`, keys: ['T20'], worth: 2 };
      }
      const darts = level === 'hard' ? 2 : 3;
      return { type: 'bull', n: 50, flavor: 'Bull fürs Match', opp: 'D20', title: 'Bull', task: `Bullseye mit ${darts} Darts`, darts, path: 'Bull', keys: ['50'], worth: 3 };
    }

    function setup() {
      phase = 'setup';
      board.highlight(weakDoubles.slice(0, 4), 'steady');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'scroll stack', style: { paddingTop: '8px' } },
          h('div', { class: 'card pr-intro' },
            h('div', { class: 'pr-kicker' }, 'Auf deine Schwächen zugeschnitten'),
            weak.fromData ? h('div', { class: 'chip-row' }, weak.list.slice(0, 8).map(w => h('span', { class: 'pill' }, w.label, w.quote != null ? ` · ${Math.round(w.quote * 100)}%` : ''))) : h('p', { class: 'muted small-text' }, 'Noch wenig Daten – es geht mit typischen Problemzonen los. Je mehr du spielst, desto persönlicher wird es.'),
            h('div', { class: 'board-wrap small' }, board.el)),
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Wie viel Druck?'), optionCards([
              ['easy', 'Leicht', 'Machbare Reste, du hast etwas Luft.'],
              ['mid', 'Mittel', 'Typische Ligasituationen – der Gegner steht auf einem Finish.'],
              ['hard', 'Schwer', 'Ein Dart, alles oder nichts. Matchdarts und Bogey-Gefahr.'],
            ], level, v => { level = v; })),
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Situationen'), segmented([[8, '8'], [12, '12'], [20, '20']], count, v => { count = v; })),
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Strafaufgaben'), segmented([[true, 'An'], [false, 'Aus']], strafe, v => { strafe = v; })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Druck aufbauen'))));
    }
    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, prLevel: level, prCount: count, prStrafe: strafe });
      lives = 3; pts = 0; streak = 0; done = []; startedAt = Date.now(); phase = 'play';
      next();
    }
    function next() { sc = makeScenario(); digits = ''; feedback = null; render(); }

    function resolve(ok, extra = '') {
      if (phase !== 'play' || feedback) return;
      const mult = 1 + Math.min(2, Math.floor(streak / 2)) * 0.5;
      const gain = ok ? Math.round(sc.worth * 10 * mult) : -15;
      pts += gain;
      streak = ok ? streak + 1 : 0;
      if (!ok) lives--;
      done.push({ type: sc.type, ok, n: sc.n ?? null, d: sc.d ?? null, R: sc.R ?? null });
      sound.play(ok ? (streak >= 3 ? 'record' : 'hit') : 'miss');
      if (ok && streak === 4) confetti(1200);
      feedback = { ok, gain, extra, strafe: !ok && strafe ? pick(STRAFEN) : null };
      render();
    }
    function advance() {
      if (lives <= 0 || done.length >= count) return finish();
      next();
    }

    function scenarioCard() {
      return h('div', { class: `pr-card t-${sc.type}` },
        h('div', { class: 'pr-flavor' }, sc.flavor),
        h('div', { class: 'pr-board' },
          h('div', { class: 'pr-side me' }, h('small', {}, 'Du'), h('b', {}, sc.type === 'score' ? '–' : sc.R ?? sc.n ?? '–')),
          h('div', { class: 'pr-vs' }, 'vs'),
          h('div', { class: 'pr-side opp' }, h('small', {}, 'Gegner'), h('b', {}, sc.opp))),
        h('div', { class: 'pr-title' }, sc.title),
        h('div', { class: 'pr-task' }, sc.task),
        sc.path && sc.type === 'check' ? h('div', { class: 'path' }, sc.path) : null);
    }

    function render() {
      board.highlight((sc.keys || []).map(toKey), feedback ? 'steady' : 'blink');
      const top = h('div', { class: 'pr-top' },
        h('div', { class: 'hearts' }, Array.from({ length: 3 }, (_, i) => (i < lives ? heartImg() : h('span', { class: 'heart-off' }, '♡')))),
        h('div', { class: 'pr-score' }, h('b', {}, pts), h('small', {}, 'Punkte')),
        h('div', { class: 'pr-streak' }, streak >= 2 ? `🔥 ×${(1 + Math.min(2, Math.floor(streak / 2)) * 0.5).toString().replace('.', ',')}` : `${done.length + (feedback ? 0 : 1)}/${count}`));
      let controls;
      if (feedback) {
        controls = h('div', { class: 'controls' },
          h('div', { class: `pr-fb ${feedback.ok ? 'ok' : 'bad'}` },
            h('b', {}, feedback.ok ? `Gecheckt! +${feedback.gain}` : `Druck verloren ${feedback.gain}`),
            feedback.extra ? h('small', {}, feedback.extra) : null,
            feedback.strafe ? h('div', { class: 'pr-strafe' }, h('small', {}, 'Strafaufgabe'), h('span', {}, feedback.strafe)) : null),
          h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: advance }, lives <= 0 ? 'Auswertung' : 'Nächste Situation'));
      } else if (sc.type === 'setup' || sc.type === 'score') {
        const val = h('div', { class: 'x01-input' }, h('span', { class: 'lbl' }, sc.type === 'setup' ? 'Geworfen' : 'Punkte'), h('span', { class: `val${digits ? '' : ' empty'}` }, digits || '0'));
        controls = h('div', { class: 'controls' }, val,
          numPad({ onDigit: d => { if ((digits + d).length <= 3 && Number(digits + d) <= 180) { digits = (digits + d).replace(/^0+(?=\d)/, ''); render(); } }, onBack: () => { digits = digits.slice(0, -1); render(); }, onOk: submitScore }));
      } else {
        controls = h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => resolve(false, sc.path ? `Weg: ${sc.path}` : '') }, 'Nicht geschafft'),
            h('button', { 'data-key': 'Enter', class: 'btn huge check', 'data-snd': 'none', onClick: () => resolve(true) }, 'Geschafft')));
      }
      root.replaceChildren(h('div', { class: 'game pressure' },
        h('div', { class: 'stage', style: { gap: '10px', justifyContent: 'flex-start' } }, top, scenarioCard(), h('div', { class: 'board-wrap tiny' }, board.el)),
        controls));
    }
    function submitScore() {
      const v = Number(digits || 0);
      if (!possibleVisit(v)) { digits = ''; sound.play('miss'); return render(); }
      if (sc.type === 'score') return resolve(v >= sc.need, `${v} geworfen`);
      const rest = sc.R - v;
      const lr = leaveRating(rest);
      const ok = level === 'hard' ? lr.tier >= 3 && rest <= 110 : lr.tier >= 2;
      const hint = bestLeaveHint(sc.R);
      resolve(ok, `${rest} Rest: ${lr.label}${lr.path ? ` (${lr.path})` : ''}${ok ? '' : ` · Besser z. B.: ${hint}`}`);
    }

    function finish() {
      phase = 'result';
      const ok = done.filter(x => x.ok).length;
      sound.play(lives > 0 ? 'finish' : 'miss');
      // zurück in die Statistik
      const perNumber = {};
      for (const x of done) {
        if (x.type === 'check' && x.n) { const p = perNumber[x.n] || (perNumber[x.n] = [0, 0]); p[0]++; if (x.ok) p[1]++; }
        if (x.type === 'matchdart' && x.d) store.addFieldStat(x.d, 1, x.ok ? 1 : 0);
        if (x.type === 'bull') store.addFieldStat('50', 1, x.ok ? 1 : 0);
      }
      const coA = Object.values(perNumber).reduce((a, [y]) => a + y, 0);
      if (coA) { const coC = Object.values(perNumber).reduce((a, [, y]) => a + y, 0); store.addCheckoutRun({ id: uid(), date: Date.now(), source: 'pressure', attempts: coA, checks: coC, fails: coA - coC, quote: pct(coC, coA), perNumber }); }
      const byType = {};
      for (const x of done) { const t = byType[x.type] || (byType[x.type] = [0, 0]); t[0]++; if (x.ok) t[1]++; }
      const durationMs = Date.now() - startedAt;
      const run = { id: uid(), date: Date.now(), level, played: done.length, ok, quote: pct(ok, done.length), points: pts, survived: lives > 0, byType, durationMs };
      const prev = store.list('pressureRuns');
      store.log('pressureRuns', run);
      const best = Math.max(-999, ...prev.filter(r => r.level === level).map(r => r.points));
      resultScreen(root, {
        kicker: lives > 0 ? `Druck standgehalten · ${PR_LEVELS[level]}` : `Nach ${done.length} Situationen eingeknickt`,
        value: pts, unit: 'Druck-Punkte', bad: lives <= 0,
        record: prev.some(r => r.level === level) && pts > best, best: prev.some(r => r.level === level) ? best : null,
        rings: [[run.quote, 'Clutch-Quote']],
        kpis: [['Geschafft', `${ok}/${done.length}`], ['Leben übrig', Math.max(0, lives)], ['Zeit', fmtDuration(durationMs)]],
        extra: [card('Nach Situation', bars(Object.entries(byType).map(([k, [a, c]]) => ({ label: PR_TYPES[k], v: pct(c, a), txt: `${c}/${a}`, tone: c / a < 0.5 ? 'bad' : '' })), { max: 100 }))],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ level, quote: run.quote, ok, played: done.length, points: pts, survived: run.survived }),
      });
    }

    ctx.onKey(e => {
      if (phase !== 'play' || feedback || !sc || (sc.type !== 'setup' && sc.type !== 'score')) return;
      if (/^\d$/.test(e.key) && (digits + e.key).length <= 3 && Number(digits + e.key) <= 180) { digits = (digits + e.key).replace(/^0+(?=\d)/, ''); render(); }
    });
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: `${d.quote}% Clutch`, note: `${d.ok}/${d.played} · ${d.points} Punkte · ${PR_LEVELS[d.level] || ''}`, bad: d.survived === false ? true : null, badTag: 'eingeknickt' }; },
};
