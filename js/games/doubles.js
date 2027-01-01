// „Lieblingsdoppel“ – Doppel-Reihenfolge werfen, nur Treffer zählen (Check-Button).
import { h, icon, Countdown, fmtClock, fmtDuration, segmented, stepper } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard, ORDER } from '../board.js';
import { store, uid } from '../store.js';

export const DOUBLE_PRESETS = [
  ['D20', 'D10', 'D5'],
  ['D16', 'D8', 'D4'],
  ['D4', 'D2', 'D1'],
];
const ALL_DOUBLES = [...Array.from({ length: 20 }, (_, i) => `D${i + 1}`), 'Bull'];
const keyOf = d => (d === 'Bull' ? 'BULL' : d);
// Ausschnitt-Board: auf ein Doppel herangezoomt
function zoomBoard(d) {
  const b = createBoard({ className: 'dbl-zoom-board', numbers: true });
  const key = keyOf(d);
  let x = 0, y = 0, w = 44;
  const n = Number(String(d).replace(/\D/g, ''));
  if (key !== 'BULL' && n) { const a = (ORDER.indexOf(n) * 18 - 90) * Math.PI / 180; x = 99 * Math.cos(a); y = 99 * Math.sin(a); w = 40; }
  b.el.setAttribute('viewBox', `${(x - w / 2).toFixed(1)} ${(y - w / 2).toFixed(1)} ${w} ${w}`);
  b.highlight([key], 'steady');
  return b;
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export default {
  id: 'doubles',
  name: 'Lieblingsdoppel',
  short: 'Doppel-Reihenfolge werfen, jeden Dart Treffer/Fehlwurf – Doppelquote.',
  tracked: true,
  info: {
    lines: [
      'Wähle eine Doppel-Reihenfolge (z. B. D20 · D10 · D5) oder stell dir eine eigene zusammen.',
      'Wirf die Doppel der Reihe nach – Dart 1 auf das erste, Dart 2 aufs zweite …',
      'Jeden Dart quittieren: Treffer (Enter) oder Fehlwurf (Leertaste). Welches Doppel du getroffen hast, ist egal.',
      'Daraus kommt deine Doppelquote – pro Dart und pro Aufnahme.',
      'Auf Zeit (3/5/7 Min) oder bis zur Treffer-Anzahl.',
    ],
    steps: [
      { hl: ['D20', 'D10', 'D5'], cap: 'D20 → D10 → D5', darts: [['D20', true], ['S10', false], ['D5', true]] },
      { hl: ['D16', 'D8', 'D4'], cap: 'D16 → D8 → D4', darts: [['D16', true], ['D8', true], ['S4', false]] },
      { hl: ['D4', 'D2', 'D1'], cap: 'D4 → D2 → D1', darts: [['D4', true], ['D2', false], ['D1', true]] },
    ],
  },
  mount(root, ctx) {
    const s = ctx.settings;
    let seq = [...s.dblCustom];
    let mode = s.dblMode, minutes = s.dblMinutes, target = s.dblHits, rounds = s.dblRounds || 10, round = 0;
    if (ctx.leek && s.dblCustom) seq = [...s.dblCustom];
    let hits, timer, startedAt, phase = 'setup', elapsedIv;
    const board = createBoard();

    function setup() {
      phase = 'setup';
      const seqView = h('div', { class: 'seq-pills' });
      const paintSeq = () => {
        seqView.replaceChildren(...(seq.length ? seq.map(d => h('span', { class: 'pill' }, d)) : [h('span', { class: 'muted' }, 'Doppel antippen …')]));
        board.highlight(seq.map(keyOf), 'steady');
        presetRow.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i < DOUBLE_PRESETS.length && same(seq, DOUBLE_PRESETS[i])));
        historyRow.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', same(seq, hist[i])));
      };
      const hist = store.settings.dblHistory;
      const historyRow = h('div', { class: 'chip-row' }, hist.map(p => h('button', { class: 'chip-btn', onClick: () => { seq = [...p]; customGrid.hidden = true; paintSeq(); } }, p.join(' · '))));
      const presetRow = h('div', { class: 'chip-row' },
        DOUBLE_PRESETS.map(p => h('button', { class: 'chip-btn', onClick: () => { seq = [...p]; customGrid.hidden = true; paintSeq(); } }, p.join(' · '))),
        h('button', { class: 'chip-btn', onClick: () => { customGrid.hidden = !customGrid.hidden; if (!customGrid.hidden) { seq = []; paintSeq(); } } }, 'Eigene Reihenfolge'));
      const customGrid = h('div', { class: 'dbl-grid', hidden: true },
        ALL_DOUBLES.map(d => h('button', { onClick: () => { if (seq.length < 6) { seq.push(d); paintSeq(); } } }, d)),
        h('button', { class: 'wide', onClick: () => { seq = []; paintSeq(); } }, 'Leeren'));

      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'scroll stack', style: { paddingTop: '8px' } },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' }, h('h3', {}, 'Reihenfolge'), seqView, presetRow, customGrid,
            hist.length ? h('div', { class: 'label', style: { margin: '14px 0 6px' } }, 'Bereits gespielt') : null, historyRow),
          h('div', { class: 'card' }, h('h3', {}, 'Spielen nach'),
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Modus'), segmented([['time', 'Zeit'], ['hits', 'Treffer'], ['rounds', 'Runden']], mode, v => { mode = v; setup(); })),
            mode === 'time'
              ? h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Dauer'), segmented([[3, '3 Min'], [5, '5 Min'], [7, '7 Min']], minutes, v => { minutes = v; }))
              : mode === 'rounds' ? h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Runden', h('small', {}, 'je 3 Darts')), stepper(rounds, { min: 1, max: 50 }, v => { rounds = v; }))
              : h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Treffer-Ziel'), stepper(target, { min: 1, max: 200 }, v => { target = v; })))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'none', onClick: start }, 'Start'))));
      paintSeq();
    }

    // Jeder Dart wird quittiert: Treffer (Enter) oder Fehlwurf (Leertaste). 3 Darts = 1 Aufnahme.
    let log = [];
    const darts = () => log.length;
    const hitsOf = () => log.filter(Boolean).length;
    function start() {
      if (!seq.length) seq = [...DOUBLE_PRESETS[0]];
      const isPreset = DOUBLE_PRESETS.some(p => same(p, seq));
      const dblHistory = isPreset ? store.settings.dblHistory : [seq, ...store.settings.dblHistory.filter(p => !same(p, seq))].slice(0, 6);
      store.saveSettings({ ...store.settings, dblCustom: seq, dblHistory });
      sound.play('start');
      phase = 'play'; log = []; hits = 0; round = 0; startedAt = Date.now();
      const count = h('div', { class: 'big' }, '0');
      const quote = h('div', { class: 'dbl-quote' });
      const status = h('div', { class: 'label' });
      const bar = h('i');
      const visit = h('div', { class: 'dbl-visit' });
      board.highlight(seq.map(keyOf), 'blink');
      board.el.classList.add('dbl-hl');
      const zooms = seq.map(d => ({ d, b: zoomBoard(d) }));
      const zoomBox = h('div', { class: 'dbl-zooms' }, zooms.map(z => h('div', { class: 'dbl-zoom' }, z.b.el, h('b', {}, z.d))));
      const paint = () => {
        hits = hitsOf(); round = Math.floor(darts() / 3);
        count.textContent = hits;
        quote.textContent = darts() ? `${Math.round((hits / darts()) * 100)} % Quote · ${hits}/${darts()} Darts` : 'Quote kommt mit dem ersten Dart';
        const inVisit = darts() % 3, from = darts() - inVisit;
        const curD = seq[darts() % seq.length];
        board.el.querySelectorAll('.dbl-cur').forEach(n => n.classList.remove('dbl-cur'));
        board.nodes(keyOf(curD)).forEach(n => n.classList.add('dbl-cur'));
        [...zoomBox.children].forEach((c, k) => c.classList.toggle('cur', seq[k] === curD && seq.indexOf(curD) === k));
        visit.replaceChildren(...[0, 1, 2].map(k => {
          const v = log[from + k];
          return h('span', { class: `dv${k === inVisit ? ' cur' : ''}${v === true ? ' hit' : v === false ? ' miss' : ''}` }, h('small', {}, `Dart ${k + 1}`), h('b', {}, v === true ? '✓' : v === false ? '✕' : seq[(from + k) % seq.length] || ''));
        }));
        if (mode === 'time') { status.textContent = `${fmtClock(timer.left)} · Aufnahme ${round + 1}`; bar.style.width = `${100 - (timer.left / timer.total) * 100}%`; }
        else if (mode === 'rounds') { status.textContent = `Aufnahme ${Math.min(round + 1, rounds)} / ${rounds}`; bar.style.width = `${(round / rounds) * 100}%`; }
        else { status.textContent = `Treffer ${hits} / ${target} · ${fmtClock(Date.now() - startedAt + 999)}`; bar.style.width = `${(hits / target) * 100}%`; }
      };
      const undoBtn = h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', onClick: () => { if (log.length) { log.pop(); paint(); } } }, icon('undo'), 'Undo');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          status, h('div', { class: 'progress', style: { maxWidth: '420px' } }, bar),
          h('div', { class: 'seq-pills big-pills dbl-pills' }, seq.map(d => h('span', { class: 'pill' }, d))),
          h('div', { class: 'dbl-boards' }, h('div', { class: 'board-wrap small' }, board.el), zoomBox),
          h('div', { class: 'dbl-count' }, count, h('span', {}, 'Treffer')), quote, visit),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Space', class: 'btn huge fail stacked', 'data-snd': 'none', onClick: () => dart(false) }, 'Fehlwurf', h('small', { class: 'btn-sub' }, 'Leertaste')),
            h('button', { 'data-key': 'Enter', class: 'btn huge check stacked', 'data-snd': 'none', onClick: () => dart(true) }, 'Treffer', h('small', { class: 'btn-sub' }, 'ein Doppel getroffen'))),
          h('div', { class: 'btn-row' }, undoBtn, h('button', { class: 'btn ghost small', onClick: () => finish() }, 'Beenden')))));
      function dart(hit) {
        if (phase !== 'play') return;
        log.push(hit);
        const n = hitsOf();
        if (mode === 'hits' && n >= target) { sound.play('finish'); return finish(); }
        if (mode === 'rounds' && darts() >= rounds * 3) { sound.play('finish'); return finish(); }
        sound.play(hit ? 'hit' : 'miss'); paint();
      }
      el.hit = () => dart(true); el.miss = () => dart(false); el.undo = () => undoBtn.click();
      if (mode === 'time') { timer = new Countdown(minutes * 60000, { onTick: paint, onEnd: () => finish() }); timer.start(); }
      else elapsedIv = setInterval(paint, 500);
      paint();
    }
    const el = {};

    function finish() {
      if (phase !== 'play') return;
      phase = 'result';
      timer?.stop(); clearInterval(elapsedIv);
      hits = hitsOf();
      const n = darts(), q = n ? Math.round((hits / n) * 100) : 0;
      const visits = []; for (let k = 0; k < n; k += 3) visits.push(log.slice(k, k + 3));
      const checked = visits.filter(v => v.some(Boolean)).length;
      const durationMs = Date.now() - startedAt;
      const perMin = durationMs ? Math.round((hits / (durationMs / 60000)) * 10) / 10 : 0;
      // Position im Ablauf (Dart 1/2/3 → 1./2./3. Doppel) als Feldstatistik
      const per = seq.map(() => [0, 0]);
      log.forEach((v, k) => { const x = per[k % seq.length]; if (x) { x[0]++; if (v) x[1]++; } });
      if (n) seq.forEach((d, k) => per[k][0] && store.addFieldStat(keyOf(d), per[k][0], per[k][1]));
      const run = { id: uid(), date: Date.now(), seq, mode, setting: mode === 'time' ? minutes : mode === 'rounds' ? rounds : target, hits, darts: n, quote: q, visits: visits.length, checked, durationMs, perMin };
      const prevQ = store.list('doublesRuns').filter(r => r.darts >= 9).map(r => r.quote);
      if (n) store.log('doublesRuns', run);
      const best = prevQ.length ? Math.max(...prevQ) : null;
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, seq.join(' · ')),
          h('div', { class: 'big leek' }, `${q}%`),
          h('div', { class: 'label' }, `Doppelquote · ${hits} von ${n} Darts`),
          h('div', { class: 'statline', style: { marginTop: '12px' } },
            h('div', { class: 'stat green' }, h('b', {}, `${checked}/${visits.length}`), h('span', {}, 'Aufnahmen mit Treffer')),
            h('div', { class: 'stat' }, h('b', {}, fmtDuration(durationMs)), h('span', {}, 'Zeit')),
            h('div', { class: 'stat' }, h('b', {}, perMin), h('span', {}, 'Treffer/Min'))),
          h('div', { class: 'miss-box' }, h('div', { class: 'label' }, 'Quote pro Doppel'),
            h('div', { class: 'miss-rows' }, seq.map((d, k) => h('div', { class: 'miss-row good' }, h('b', {}, d), h('span', { class: 'mr-bar' }, h('i', { style: { width: `${per[k][0] ? (per[k][1] / per[k][0]) * 100 : 0}%` } })), h('span', { class: 'mr-n' }, per[k][0] ? `${Math.round((per[k][1] / per[k][0]) * 100)}%` : '–'))))),
          best != null ? h('div', { class: 'res-best' }, q > best ? '★ Neue Bestquote' : `Bestquote ${best}%`) : null),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn huge ghost', onClick: setup }, 'Nochmal'),
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: () => ctx.finish({ hits, darts: n, quote: q, checked, visits: visits.length, perMin, durationMs, seq }) }, 'Weiter')))));
    }

    ctx.onKey(e => {
      if (phase === 'setup' && e.key === 'Enter') { e.preventDefault(); start(); }
      else if (phase === 'play' && e.key === 'Enter') { e.preventDefault(); el.hit(); }
      else if (phase === 'play' && e.key === ' ') { e.preventDefault(); el.miss(); }
      else if (phase === 'play' && e.key === 'Backspace') { e.preventDefault(); el.undo(); }
    });
    ctx.leek ? start() : setup();
    return () => { timer?.stop(); clearInterval(elapsedIv); };
  },
  summary(data) {
    return data.darts != null ? { value: `${data.quote}% Doppelquote`, note: `${data.hits}/${data.darts} Darts · ${data.checked}/${data.visits} Aufnahmen` , bad: null } : { value: `${data.hits} Treffer`, note: `${data.perMin} pro Minute`, bad: null };
  },
};
