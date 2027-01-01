// Übergänge: Start zufällig 250–350. Aufnahme-Summen eintippen, bis der Rest ein Finish ist
// (≤ 170, kein Bogey). Dann sofort die nächste Zahl. Endlos, bis „Beenden“.
import { h, icon, fmtDuration } from '../ui.js';
import { scoreEntry, fieldPad, dartValue, dartLabel } from '../pads.js';
import { sound } from '../sound.js';
import { store, uid } from '../store.js';
import { resultScreen } from '../dash.js';
import { possibleVisit } from '../leave.js';
import { checkoutPath, BOGEYS } from '../checkouts.js';

const LO = 250, HI = 350;
const isFinish = n => n >= 2 && n <= 170 && !BOGEYS.has(n);
// Kleinste Aufnahme, die auf ein Finish stellt
function needed(rest) {
  for (let v = Math.max(0, rest - 170); v <= 180; v++) if (possibleVisit(v) && isFinish(rest - v)) return v;
  return null;
}
// Gemerkte Wege: { from, to, darts: ['T20','S20','S20'] } → pro Rest der häufigste Weg
export function waysFor(from) {
  const m = new Map();
  for (const w of store.list('uebergangWays')) if (w.from === from) { const k = w.darts.join(' '); m.set(k, (m.get(k) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1]);
}
const wayText = k => k.split(' ').map(dartLabel).join(' · ');
export function waysCard() {
  const all = store.list('uebergangWays');
  const froms = [...new Set([...all].reverse().map(w => w.from))].sort((a, b) => a - b);
  return h('div', { class: 'card ue-ways' }, h('h3', {}, 'So stellst du dich meistens'),
    froms.length
      ? h('div', { class: 'gs-list' }, froms.map(f => { const [[k, n], ...rest] = waysFor(f); return h('div', { class: 'gs-row' },
          h('b', { class: 'uw-from' }, f), h('span', { class: 'uw-way' }, wayText(k), h('small', {}, ` · ${n}×${rest.length ? ` · ${rest.length} andere` : ''}`))); }))
      : h('p', { class: 'muted small-text' }, 'Noch keine Wege gespeichert. Wenn du bei „Übergänge“ auf ein Finish kommst, kannst du eintragen, wie du es geworfen hast.'));
}
const avgOf = arr => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length * 10) / 10 : 0;

export default {
  id: 'uebergang',
  name: 'Übergänge',
  short: 'Von 250–350 so schnell wie möglich auf ein Finish stellen.',
  tracked: true,
  info: {
    lines: [
      'Du startest mit einem zufälligen Rest zwischen 250 und 350.',
      'Nach jeder Aufnahme die Summe eintippen – wie bei 501.',
      'Sobald dein Rest ein Finish ist (170 oder weniger, kein Bogey wie 169 oder 159), ist die Zahl geschafft und die nächste kommt.',
      'Ziel: mit möglichst wenigen Aufnahmen auf ein Finish kommen. Das Spiel läuft, bis du es beendest.',
    ],
    steps: [
      { hl: ['T19', 'S19'], cap: '303: T19 · 19 · T19 = 133 → Rest 170 ✓', darts: [['T19', true], ['S19', true], ['T19', true]] },
      { hl: ['T20', 'S20'], cap: '303: T20 · 20 · 20 = 100 → Rest 203 – weiter', darts: [['T20', true], ['S20', true], ['S20', true]] },
    ],
  },
  mount(root, ctx) {
    let start = 0, rest = 0, visits = 0, digits = '', phase = 'play', startedAt = 0, msg = null;
    let log = [], hist = [];
    const rnd = () => LO + Math.floor(Math.random() * (HI - LO + 1));

    function begin() {
      log = []; hist = []; msg = null; startedAt = Date.now(); phase = 'play';
      next();
    }
    function next() {
      let n = rnd(); while (n === start) n = rnd();
      start = n; rest = n; visits = 0; digits = '';
      render();
    }
    function submit() {
      if (phase !== 'play') return;
      if (digits === '') return;
      const v = Number(digits); digits = '';
      if (!possibleVisit(v)) { sound.play('miss'); msg = { cls: 'bad', text: `${v} geht mit 3 Darts nicht – bitte neu eingeben` }; return render(); }
      hist.push({ start, rest, visits, msg, logLen: log.length });
      visits++;
      const nr = rest - v;
      if (isFinish(nr)) {
        log.push({ start, visits, rest: nr, ok: true });
        sound.play(visits === 1 ? 'finish' : 'hit');
        msg = null;
        const from = rest; rest = nr;
        return donePopup(start, from, v, nr, visits);
      }
      if (nr < 2) {
        log.push({ start, visits, rest: nr, ok: false });
        sound.play('miss');
        msg = { cls: 'bad', text: `${start}: überworfen (Rest ${nr}) ✗ – nächste Zahl` };
        return next();
      }
      rest = nr;
      sound.play('tap');
      msg = BOGEYS.has(nr) ? { cls: 'mixed', text: `Rest ${nr} ist ein Bogey – kein Finish, weiter` } : null;
      render();
    }
    // Pop-up „Geschafft“: kurze Zusammenfassung + optional die Darts der letzten Aufnahme
    function donePopup(st0, from, v, to, n) {
      phase = 'popup';
      render();
      let darts = [];
      const known = waysFor(from);
      const ov = h('div', { class: 'x01-ask ue-done' });
      const close = save => {
        if (save && darts.length) store.log('uebergangWays', { id: uid(), date: Date.now(), start: st0, from, to, visits: n, darts: [...darts] });
        ov.remove(); phase = 'play';
        msg = { cls: 'good', text: `${st0} → Rest ${to} in ${n} ${n === 1 ? 'Aufnahme' : 'Aufnahmen'} ✓${save && darts.length ? ' · Weg gespeichert' : ''}` };
        next();
      };
      const paint = () => {
        const sum = darts.reduce((a, k) => a + dartValue(k), 0);
        const ok = darts.length && sum === v;
        const wrong = darts.length === 3 && sum !== v;
        ov.replaceChildren(h('div', { class: 'xa-card' },
          h('button', { class: 'xa-x', 'aria-label': 'Überspringen', 'data-key': 'Escape', html: icon('close').innerHTML, onClick: () => close(false) }),
          h('div', { class: 'ue-kick' }, 'Geschafft ✓'),
          h('div', { class: 'ue-path' }, h('span', {}, st0), h('i', {}, '→'), h('b', {}, to)),
          h('div', { class: 'xa-sub' }, `${n} ${n === 1 ? 'Aufnahme' : 'Aufnahmen'} · Checkout ${checkoutPath(to)}`),
          h('div', { class: 'ue-q' }, n > 1 ? `Wie hast du die letzten ${v} geworfen (von ${from})?` : `Wie hast du die ${v} geworfen?`),
          known.length ? h('div', { class: 'ue-known' }, 'Bisher: ', wayText(known[0][0]), ` (${known[0][1]}×)`) : null,
          h('div', { class: 'ue-darts' }, [0, 1, 2].map(i => h('span', { class: darts[i] ? 'on' : '' }, darts[i] ? dartLabel(darts[i]) : '–')),
            h('b', { class: wrong ? 'bad' : ok ? 'ok' : '' }, `${sum} / ${v}`)),
          darts.length < 3 && !ok ? fieldPad({ miss: true, onDart: k => { darts.push(k); paint(); } }) : null,
          wrong ? h('p', { class: 'ue-warn' }, `Das ergibt ${sum}, nicht ${v} – mit ⌫ korrigieren.`) : null,
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn ghost small', disabled: !darts.length, onClick: () => { darts.pop(); paint(); } }, '⌫'),
            known.length && !darts.length ? h('button', { class: 'btn ghost small', onClick: () => { darts = known[0][0].split(' '); paint(); } }, 'Wie bisher') : null,
            h('button', { class: 'btn primary small', 'data-key': 'Enter', onClick: () => close(ok) }, ok ? 'Speichern & weiter' : 'Weiter'))));
      };
      paint();
      root.querySelector('.ue-game')?.append(ov);
    }
    function undo() {
      if (phase !== 'play') return;
      if (digits) { digits = digits.slice(0, -1); return render(); }
      const s = hist.pop(); if (!s) return;
      ({ start, rest, visits, msg } = s); log.length = s.logLen;
      render();
    }

    function render() {
      const done = log.filter(e => e.ok);
      const need = needed(rest);
      const cur = visits + 1;
      root.replaceChildren(h('div', { class: 'game ue-game' },
        h('div', { class: 'stage', style: { gap: '8px' } },
          h('div', { class: 'statline' },
            h('div', { class: 'stat green' }, h('b', {}, done.length), h('span', {}, 'Geschafft')),
            h('div', { class: 'stat' }, h('b', {}, done.length ? String(avgOf(done.map(e => e.visits))).replace('.', ',') : '–'), h('span', {}, 'Ø Aufnahmen')),
            h('div', { class: 'stat' }, h('b', {}, done.filter(e => e.visits === 1).length), h('span', {}, 'In einer'))),
          msg ? h('div', { class: `su-msg ${msg.cls}` }, msg.text) : h('div', { class: 'su-msg empty' }, ' '),
          h('div', { class: 'label' }, visits ? `Start ${start} · Aufnahme ${cur}` : 'Stell dich auf ein Finish'),
          h('div', { class: 'big' }, rest),
          h('p', { class: 'hint' }, need != null ? `Mindestens ${need} für ein Finish (Rest ${rest - need})` : 'Mit einer Aufnahme noch kein Finish möglich'),
          (() => { const w = waysFor(rest)[0]; return w ? h('p', { class: 'ue-mine' }, 'Dein Weg bisher: ', h('b', {}, wayText(w[0])), ` (${w[1]}×)`) : null; })()),
        h('div', { class: 'controls' },
          scoreEntry({ label: 'Geworfen', value: digits, onDigit: (d, v) => { if (phase !== 'play') return; digits = v; render(); }, onBack: undo, onOk: submit }),
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn ghost undo-btn small', disabled: !digits && !hist.length, onClick: undo }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', disabled: !log.length, onClick: finish }, 'Beenden')))));
    }

    function finish() {
      if (phase !== 'play' || !log.length) return;
      phase = 'result';
      const done = log.filter(e => e.ok);
      const avg = avgOf(done.map(e => e.visits));
      const ones = done.filter(e => e.visits === 1).length;
      const durationMs = Date.now() - startedAt;
      const prev = store.list('uebergangRuns').filter(r => r.done >= 3);
      const run = { id: uid(), date: Date.now(), numbers: log.length, done: done.length, busts: log.length - done.length, avg, ones, log, durationMs };
      store.log('uebergangRuns', run);
      const bestPrev = prev.length ? Math.min(...prev.map(r => r.avg)) : null;
      sound.play('finish');
      resultScreen(root, {
        kicker: `Übergänge · ${log.length} Zahlen`,
        value: String(avg || '–').replace('.', ','), unit: 'Ø Aufnahmen bis zum Finish',
        record: bestPrev != null && done.length >= 3 && avg < bestPrev, best: bestPrev != null ? String(bestPrev).replace('.', ',') : null,
        kpis: [['Geschafft', `${done.length}/${log.length}`], ['In einer Aufnahme', ones], ['Zeit', fmtDuration(durationMs)]],
        onAgain: begin,
        onDone: () => ctx.finish({ numbers: log.length, done: done.length, avg, ones, busts: run.busts }),
      });
    }
    ctx.onKey(() => {});
    begin();
  },
  summary(d) { return { value: `Ø ${String(d.avg).replace('.', ',')}`, note: `${d.done}/${d.numbers} gestellt · ${d.ones}× in einer Aufnahme`, bad: null }; },
};
