// 20 / 19 / 18 / 17 / Bull – feste Trefferzahl pro Feld.
// Modus „Selbst zählen“ (ohne Statistik, nur Weiter) oder „Mitzählen“ (jeden Dart: Treffer / Daneben, mit Statistik).
import { h, icon, segmented, pct, fmtDuration } from '../ui.js';
import { sound } from '../sound.js';
import { createBoard } from '../board.js';
import { store, uid } from '../store.js';

const STATIONS = ['20', '19', '18', '17', 'Bull'];
const MODES = [['count', 'Selbst zählen'], ['track', 'Mitzählen']];

export default {
  id: 'sequence',
  name: '20 / 19 / 18 / 17 / Bull',
  short: 'Treffer pro Feld – selbst zählen oder mitzählen.',
  tracked: true,
  info: {
    lines: [
      'Reihenfolge: 20 → 19 → 18 → 17 → Bull.',
      'Pro Feld eine feste Anzahl Treffer (Single, Doppel oder Triple zählen). Standard 12, im TheLeek WarmUp 9 und Bull 6.',
      'Selbst zählen: Du zählst im Kopf und tippst nur „Weiter“ – ohne Statistik.',
      'Mitzählen: Jeden Dart mit „Treffer“ oder „Daneben“ tippen. Die App wechselt automatisch weiter und zeigt am Ende deine Trefferquote pro Feld.',
    ],
    steps: [
      { hl: ['SEG20'], cap: 'Treffer auf die 20', darts: [['T20', true], ['S20', true], ['S20', true]] },
      { hl: ['SEG19'], cap: 'dann auf die 19', darts: [['S19', true], ['T19', true]] },
      { hl: ['SEG18'], cap: '… 18 …' }, { hl: ['SEG17'], cap: '… 17 …' },
      { hl: ['BULL'], cap: 'zum Schluss Bull', darts: [['25', true], ['50', true]] },
    ],
  },
  mount(root, ctx) {
    let mode = ctx.settings.seqMode || 'count';
    let i = 0, phase = 'setup', startedAt = 0;
    let stats = [], hist = [];
    const need = st => (st === 'Bull' ? ctx.settings.seqBullHits : ctx.settings.seqHits) ?? 12;
    const board = createBoard({ className: 'mini-board' });

    function setup() {
      phase = 'setup';
      const desc = h('p', { class: 'muted small-text', style: { margin: '8px 0 0' } });
      const paintDesc = () => { desc.textContent = mode === 'count' ? 'Du zählst selbst und tippst nur „Weiter“. Keine Statistik.' : 'Jeden Dart mit „Treffer“ oder „Daneben“ tippen – mit Trefferquote pro Feld.'; };
      paintDesc();
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Zählweise'), segmented(MODES, mode, v => { mode = v; paintDesc(); store.saveSettings({ ...store.settings, seqMode: v }); })),
            desc,
            h('p', { class: 'muted small-text', style: { margin: '6px 0 0' } }, `Ziel: ${need('20')} Treffer je Zahl, ${need('Bull')} auf Bull`))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
      board.highlight(['SEG20', 'SEG19', 'SEG18', 'SEG17', 'BULL'], 'steady');
    }

    function start() {
      phase = 'play'; i = 0; hist = []; startedAt = Date.now();
      stats = STATIONS.map(() => ({ hits: 0, darts: 0 }));
      render();
    }

    function render() {
      const cur = STATIONS[i];
      const next = STATIONS[i + 1];
      const st = stats[i];
      board.highlight([cur === 'Bull' ? 'BULL' : `SEG${cur}`], 'steady');
      const top = h('div', { class: 'stage' },
        h('div', { class: 'station-dots' }, STATIONS.map((s, k) => h('span', { class: k < i ? 'done' : k === i ? 'cur' : '' }, s))),
        h('div', { class: 'seq-row' },
          h('div', {}, h('div', { class: 'label' }, 'Ziel'), h('div', { class: `big${cur === 'Bull' ? ' medium' : ''}` }, cur)),
          board.el),
        mode === 'track'
          ? h('div', { class: 'need' }, h('b', {}, `${st.hits}/${need(cur)}`), h('span', {}, 'Treffer'))
          : h('div', { class: 'need' }, h('b', {}, need(cur)), h('span', {}, 'Treffer')),
        mode === 'track'
          ? h('p', { class: 'hint big-hint' }, `${st.darts} Darts · Quote ${pct(st.hits, st.darts)}%`)
          : h('p', { class: 'hint big-hint' }, cur === 'Bull' ? 'auf Bull (Single-Bull oder Bullseye)' : `auf die ${cur} – Single, Doppel oder Triple`));
      const controls = mode === 'track'
        ? h('div', { class: 'controls' },
            h('div', { class: 'btn-row' },
              h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => dart(false) }, 'Daneben'),
              h('button', { 'data-key': 'Enter', class: 'btn huge check', 'data-snd': 'none', onClick: () => dart(true) }, 'Treffer')),
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: undo }, icon('undo'), 'Undo'))
        : h('div', { class: 'controls' },
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'none', onClick: advance }, next ? `Weiter zur ${next}` : 'Abschluss'),
            h('button', { 'data-key': 'Backspace', class: 'btn ghost small', style: { visibility: i > 0 ? 'visible' : 'hidden' }, onClick: () => { i--; render(); } }, 'Zurück'));
      root.replaceChildren(h('div', { class: 'game' }, top, controls));
    }

    // --- Selbst zählen ---
    function advance() {
      if (i === STATIONS.length - 1) { sound.play('finish'); return ctx.finish({ completed: true, mode: 'count' }); }
      sound.play('hit');
      i++; render();
    }

    // --- Mitzählen ---
    function dart(ok) {
      if (phase !== 'play') return;
      hist.push(JSON.stringify({ i, stats }));
      const st = stats[i];
      st.darts++; if (ok) st.hits++;
      sound.play(ok ? 'hit' : 'miss');
      if (st.hits >= need(STATIONS[i])) {
        if (i === STATIONS.length - 1) return finishTracked();
        i++;
      }
      render();
    }
    function undo() {
      const prev = hist.pop();
      if (!prev) return;
      ({ i, stats } = JSON.parse(prev));
      render();
    }
    function finishTracked() {
      phase = 'result';
      sound.play('finish');
      const hits = stats.reduce((a, x) => a + x.hits, 0), darts = stats.reduce((a, x) => a + x.darts, 0);
      const durationMs = Date.now() - startedAt;
      store.log('seqRuns', { id: uid(), date: Date.now(), hits, darts, quote: pct(hits, darts), per: STATIONS.map((s, k) => ({ field: s, ...stats[k] })), durationMs });
      for (const [k, s] of STATIONS.entries()) store.addFieldStat(s === 'Bull' ? 'BULL' : `S${s}`, stats[k].darts, stats[k].hits);
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, 'Geschafft – deine Trefferquote'),
          h('div', { class: 'big leek' }, `${pct(hits, darts)}%`),
          h('div', { class: 'label' }, `${hits} Treffer aus ${darts} Darts · ${fmtDuration(durationMs)}`),
          h('div', { class: 'weak-list', style: { width: '100%', marginTop: '12px' } }, STATIONS.map((s, k) => h('div', { class: `weak ${pct(stats[k].hits, stats[k].darts) >= 40 ? 'good' : 'mixed'}` },
            h('b', {}, s), h('span', {}, `${stats[k].hits}/${stats[k].darts}`), h('div', { class: 'small-text' }, `${pct(stats[k].hits, stats[k].darts)}%`))))),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn huge ghost', onClick: start }, 'Nochmal'),
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: () => ctx.finish({ completed: true, mode: 'track', hits, darts, quote: pct(hits, darts) }) }, 'Weiter')))));
    }

    ctx.onKey(() => {});
    // Im Programm direkt mit der gespeicherten/eingestellten Zählweise starten
    ctx.leek ? start() : setup();
  },
  summary(data) {
    if (data.mode === 'track') return { value: `${data.quote}% Treffer`, note: `${data.hits} aus ${data.darts} Darts`, bad: null };
    return { value: 'absolviert ✓', bad: null };
  },
};
