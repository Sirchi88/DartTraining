// Stellen & Checken: Übergang in den Finish-Bereich üben. Von einem Rest über 100 so stellen,
// dass ein guter Checkout bleibt (kein Bogey!) – dann den Checkout versuchen.
import { h, icon, segmented, stepper, fmtDuration, pct } from '../ui.js';
import { sound } from '../sound.js';
import { numPad } from '../pads.js';
import { store, uid } from '../store.js';
import { leaveRating, leaveValue, possibleVisit, LEAVE_COLORS } from '../leave.js';

export const SU_RANGES = { low: [101, 170], mid: [171, 230], high: [231, 301] };
const PTS = { top: 3, good: 2, ok: 1, high: 0, bogey: 0, bust: 0, check: 3 };
const rnd = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));

// Bester realistischer Stellwurf (bis 140 Punkte) von `start` aus
export function bestSetup(start) {
  let best = null;
  for (let v = 20; v <= Math.min(140, start); v++) {
    if (!possibleVisit(v)) continue;
    const rest = start - v;
    if (rest < 2) continue;
    const val = leaveValue(rest);
    if (!best || val > best.val || (val === best.val && Math.abs(v - 60) < Math.abs(best.v - 60))) best = { v, rest, val };
  }
  return best;
}

export default {
  id: 'setup',
  name: 'Stellen & Checken',
  short: 'In den Finish-Bereich stellen – ohne Bogey – und checken.',
  tracked: true,
  info: {
    lines: [
      'Du bekommst einen Rest über 100 (z. B. 214). Ziel: dir mit deinen Aufnahmen einen guten Checkout stellen.',
      'Gut sind Ein- und Zwei-Dart-Finishes (z. B. 40, 32, 80, 100). Schlecht sind Bogeys (159, 162, 163, 165, 166, 168, 169) und Reste über 170.',
      'Nach dem Stellen versuchst du in einer Aufnahme den Checkout und tippst „Gecheckt“ oder „Nicht gecheckt“.',
      'Punkte: Top-Doppel 3, Zwei-Dart-Finish 2, Drei-Dart-Finish 1, Bogey/Überworfen 0, Checkout +3.',
    ],
    steps: [
      { hl: ['T20'], cap: '214: erst scoren …', darts: [['T20', true], ['T20', true], ['S20', true]] },
      { hl: ['T18', 'D20'], cap: '… Rest 74 → T18 · D10', darts: [['T18', true], ['D10', true]] },
    ],
  },
  mount(root, ctx) {
    const s = ctx.settings;
    let rounds = s.suRounds ?? 10, range = s.suRange ?? 'mid';
    let r = 0, start = 0, rest = 0, visits = 0, digits = '', phase = 'setup', startedAt = 0, msg = null;
    let log = [];

    function setup() {
      phase = 'setup';
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Start-Rest'), segmented([['low', '101–170'], ['mid', '171–230'], ['high', '231–301']], range, v => { range = v; })),
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Runden'), stepper(rounds, { min: 3, max: 30 }, v => { rounds = v; })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: begin }, 'Start'))));
    }
    function begin() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, suRounds: rounds, suRange: range });
      r = 0; log = []; msg = null; startedAt = Date.now();
      nextRound();
    }
    function nextRound() {
      if (r >= rounds) return finish();
      start = rnd(SU_RANGES[range] || SU_RANGES.mid);
      rest = start; visits = 0; digits = ''; phase = 'set';
      render();
    }

    function submit() {
      const v = Number(digits || 0); digits = '';
      if (!possibleVisit(v)) { sound.play('miss'); msg = { cls: 'bad', text: `${v} geht nicht – bitte neu eingeben` }; return render(); }
      visits++;
      const nr = rest - v;
      const rating = leaveRating(nr);
      if (rating.key === 'high') { rest = nr; sound.play('tap'); msg = { cls: 'mixed', text: `Rest ${nr} – noch über 170, weiter stellen` }; return render(); }
      const tip = bestSetup(rest);
      const entry = { start, from: rest, score: v, rest: nr, key: rating.key, visits, tip: tip ? tip.rest : null, checked: null };
      log.push(entry);
      if (rating.key === 'check') { entry.checked = true; sound.play('finish'); msg = { cls: 'good', text: `Direkt gecheckt! ${start} weg 🎯` }; r++; return nextRound(); }
      if (rating.key === 'bust' || rating.key === 'bogey') {
        sound.play('miss');
        msg = { cls: 'bad', text: `${rating.key === 'bust' ? 'Überworfen' : `Rest ${nr}: Bogey`} ✗${tip ? ` · Besser: ${tip.v} werfen → Rest ${tip.rest}${tip.rest <= 170 ? ` (${leaveRating(tip.rest).path})` : ''}` : ''}` };
        r++; return nextRound();
      }
      sound.play(rating.tier >= 3 ? 'hit' : 'tap');
      rest = nr; phase = 'check';
      msg = { cls: LEAVE_COLORS[rating.key], text: `${rating.label}${tip && leaveValue(tip.rest) > leaveValue(nr) ? ` · noch besser: Rest ${tip.rest}` : ' ✓'}` };
      render();
    }
    function checked(ok) {
      log[log.length - 1].checked = ok;
      sound.play(ok ? 'hit' : 'miss');
      msg = ok ? { cls: 'good', text: `Rest ${rest} gecheckt ✓` } : { cls: 'mixed', text: `Rest ${rest} nicht gecheckt` };
      r++; nextRound();
    }
    function undo() {
      if (digits) { digits = digits.slice(0, -1); return render(); }
    }

    function render() {
      const rating = phase === 'check' ? leaveRating(rest) : null;
      const pts = log.reduce((a, e) => a + PTS[e.key] + (e.checked && e.key !== 'check' ? PTS.check : 0), 0);
      const top = h('div', { class: 'stage', style: { gap: '8px' } },
        h('div', { class: 'label' }, `Runde ${r + 1} / ${rounds} · ${pts} Punkte`),
        h('div', { class: 'progress', style: { maxWidth: '420px' } }, h('i', { style: { width: `${(r / rounds) * 100}%` } })),
        msg ? h('div', { class: `su-msg ${msg.cls}` }, msg.text) : h('div', { class: 'su-msg empty' }, ' '),
        h('div', { class: 'label' }, phase === 'check' ? 'Checkout-Versuch' : visits ? `Start ${start} · Aufnahme ${visits + 1}` : 'Stell dir einen guten Rest'),
        h('div', { class: 'big' }, rest),
        phase === 'check'
          ? h('p', { class: 'hint big-hint' }, rating.path || '')
          : h('div', { class: 'x01-input' }, h('span', { class: 'lbl' }, 'Geworfen'), h('span', { class: `val${digits ? '' : ' empty'}` }, digits || '0')));
      const controls = phase === 'check'
        ? h('div', { class: 'controls' },
            h('div', { class: 'btn-row' },
              h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => checked(false) }, 'Nicht gecheckt'),
              h('button', { 'data-key': 'Enter', class: 'btn huge check', 'data-snd': 'none', onClick: () => checked(true) }, 'Gecheckt ✓')))
        : h('div', { class: 'controls' },
            numPad({ onDigit: d => { if ((digits + d).length <= 3 && Number(digits + d) <= 180) { digits = (digits + d).replace(/^0+(?=\d)/, ''); render(); } }, onBack: undo, onOk: submit }));
      root.replaceChildren(h('div', { class: 'game' }, top, controls));
    }

    function finish() {
      phase = 'result';
      sound.play('finish');
      const cnt = k => log.filter(e => e.key === k).length;
      const leaves = { top: cnt('top'), good: cnt('good'), ok: cnt('ok'), bogey: cnt('bogey'), bust: cnt('bust'), check: cnt('check') };
      const goodLeaves = leaves.top + leaves.good + leaves.check;
      const attempts = log.filter(e => e.checked !== null && e.key !== 'check').length;
      const checks = log.filter(e => e.checked === true && e.key !== 'check').length + leaves.check;
      const points = log.reduce((a, e) => a + PTS[e.key] + (e.checked && e.key !== 'check' ? PTS.check : 0), 0);
      const durationMs = Date.now() - startedAt;
      const run = { id: uid(), date: Date.now(), range, rounds: log.length, leaves, goodPct: pct(goodLeaves, log.length), checks, attempts: attempts + leaves.check, checkPct: pct(checks, attempts + leaves.check), points, maxPoints: log.length * 6, log, durationMs };
      store.log('setupRuns', run);
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, `${log.length} Runden · Start ${SU_RANGES[range].join('–')}`),
          h('div', { class: 'big leek' }, points),
          h('div', { class: 'label' }, `Punkte von ${run.maxPoints}`),
          h('div', { class: 'stat-grid', style: { width: '100%', marginTop: '12px' } },
            h('div', { class: 'sg' }, h('b', {}, `${run.goodPct}%`), h('span', {}, 'gute Reste')),
            h('div', { class: 'sg' }, h('b', {}, `${run.checkPct}%`), h('span', {}, `Checks ${checks}/${run.attempts}`)),
            h('div', { class: 'sg' }, h('b', {}, leaves.bogey + leaves.bust), h('span', {}, 'Bogey/Überworfen')),
            h('div', { class: 'sg' }, h('b', {}, fmtDuration(durationMs)), h('span', {}, 'Zeit'))),
          h('div', { class: 'weak-list', style: { width: '100%', marginTop: '12px' } }, log.map(e => h('div', { class: `weak ${LEAVE_COLORS[e.key]}` },
            h('b', {}, e.key === 'check' ? '✓' : e.rest < 2 ? '✗' : e.rest), h('span', {}, `von ${e.from}${e.checked ? ' · ✓' : ''}`))))),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn huge ghost', onClick: ctx.leek ? begin : setup }, 'Nochmal'),
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: () => ctx.finish({ points, maxPoints: run.maxPoints, goodPct: run.goodPct, checkPct: run.checkPct, checks, attempts: run.attempts }) }, 'Weiter')))));
    }

    ctx.onKey(() => {});
    ctx.leek ? begin() : setup();
  },
  summary(d) { return { value: `${d.goodPct}% gute Reste`, note: `${d.points}/${d.maxPoints} Punkte · Checks ${d.checks}/${d.attempts}`, bad: null }; },
};
