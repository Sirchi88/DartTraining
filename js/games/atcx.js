// Around the Clock Extreme: Jedes Feld braucht 3 Treffer.
// Normal: Treffer sammeln, so viele Aufnahmen wie nötig. Extreme: alle 3 Darts einer Aufnahme müssen sitzen –
// sonst geht es ein Feld zurück.
import { h, icon, fmtDuration, pct } from '../ui.js';
import { optionCards } from '../setupui.js';
import { sound } from '../sound.js';
import { createBoard } from '../board.js';
import { store, uid } from '../store.js';
import { resultScreen } from '../dash.js';
import { ATC_VARIANTS, BOARD_CLOCKWISE, atcTargets, dirOptions, missBreakdown } from './atc.js';

const NUMS = Array.from({ length: 20 }, (_, k) => k + 1);
const NEED = 3;

export default {
  id: 'atcx',
  name: 'Around the Clock Extreme',
  short: 'Jedes Feld 3× treffen – im Extreme-Modus sonst ein Feld zurück.',
  tracked: true,
  info: {
    lines: [
      'Around the Clock von 1 bis 20 und Bull – aber jedes Feld musst du 3× treffen, bevor es weitergeht.',
      'Normal: Du hast so viele Aufnahmen, wie du brauchst, und sammelst die 3 Treffer.',
      'Extreme: Alle 3 Darts einer Aufnahme müssen sitzen. Ein Fehlwurf und es geht ein Feld zurück.',
      'Einstellbar wie gewohnt: Single, Doppel oder Triple, Reihenfolge 1–20 oder im Uhrzeigersinn, Normal oder Reverse (ab Bull rückwärts).',
    ],
    steps: [
      { hl: ['S1'], cap: '3× die 1 …', darts: [['S1', true], ['S1', true], ['S1', true]] },
      { hl: ['S2'], cap: '… dann 3× die 2', darts: [['S2', true], ['S2', true], ['S2', true]] },
      { hl: ['S3'], cap: 'Extreme: Fehlwurf → zurück zur 2', darts: [['S3', true], ['S17', false]] },
    ],
  },
  mount(root, ctx) {
    const S = ctx.settings;
    let cfg = { v: ATC_VARIANTS[S.atcxVar] ? S.atcxVar : 'S', order: S.atcxOrder === 'board' ? 'board' : 'nums', rev: !!S.atcxRev, extreme: !!S.atcxExtreme };
    let targets, st, hist, startedAt, phase = 'setup';
    const board = createBoard({ mid: true });
    const orderOf = () => (cfg.order === 'board' ? BOARD_CLOCKWISE : NUMS);
    const makeTargets = () => atcTargets(cfg.v, orderOf(), cfg.rev);

    function setup() {
      phase = 'setup';
      const dirWrap = h('div', {});
      const paintDir = () => dirWrap.replaceChildren(optionCards(dirOptions(orderOf(), ATC_VARIANTS[cfg.v].show), cfg.rev, r => { cfg.rev = r; save(); }, { cols: 2 }));
      const save = () => { targets = makeTargets(); board.highlight(targets.map(t => t.key).slice(0, 20), 'steady'); if (!ctx.leek) store.saveSettings({ ...store.settings, atcxVar: cfg.v, atcxOrder: cfg.order, atcxRev: cfg.rev, atcxExtreme: cfg.extreme }); };
      paintDir(); save();
      root.replaceChildren(h('div', { class: 'game atc-game' },
        h('div', { class: 'stage' },
          h('div', { class: 'board-wrap' }, board.el),
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Modus'), optionCards([
              [false, 'Normal', '3 Treffer pro Feld sammeln – beliebig viele Aufnahmen.'],
              [true, 'Extreme', 'Alle 3 Darts einer Aufnahme müssen sitzen, sonst ein Feld zurück.'],
            ], cfg.extreme, x => { cfg.extreme = x; save(); }, { cols: 2 })),
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Ring'),
              optionCards(Object.entries(ATC_VARIANTS).map(([k, X]) => [k, X.label, `${X.show(1)} … ${X.show(20)}`]), cfg.v, k => { cfg.v = k; save(); paintDir(); }, { cols: 3 })),
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Reihenfolge'),
              optionCards([['nums', '1 bis 20', '1 → 2 → 3 …'], ['board', 'Uhrzeigersinn', '1 → 18 → 4 → 13 …']], cfg.order, o => { cfg.order = o; save(); paintDir(); }, { cols: 2 })),
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Richtung'), dirWrap))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
    }
    function start() {
      targets = makeTargets();
      st = { idx: 0, got: 0, dart: 0, darts: 0, backs: 0, fieldMiss: {}, fieldDarts: {}, maxIdx: 0 };
      hist = []; startedAt = Date.now(); phase = 'play';
      render();
    }
    function dart(hit) {
      if (phase !== 'play') return;
      hist.push(JSON.stringify(st));
      const t = targets[st.idx];
      st.darts++; st.fieldDarts[t.key] = (st.fieldDarts[t.key] || 0) + 1;
      if (hit) {
        st.got++;
        if (st.got >= NEED) {
          st.idx++; st.got = 0; st.dart = 0; st.maxIdx = Math.max(st.maxIdx, st.idx);
          if (st.idx >= targets.length) { sound.play('finish'); return finish(); }
          sound.play('lifeGain');
        } else { sound.play('hit'); st.dart = (st.dart + 1) % 3; }
      } else {
        st.fieldMiss[t.key] = (st.fieldMiss[t.key] || 0) + 1;
        if (cfg.extreme) {
          // Aufnahme verloren → ein Feld zurück
          if (st.idx > 0) st.idx--;
          st.got = 0; st.dart = 0; st.backs++;
          sound.play('lifeLost');
        } else { st.dart = (st.dart + 1) % 3; sound.play('miss'); }
      }
      render();
    }
    function undo() { const s = hist.pop(); if (s) { st = JSON.parse(s); render(); } }
    function render() {
      const t = targets[st.idx];
      board.highlight([t.key], 'blink');
      root.replaceChildren(h('div', { class: 'game atc-game' },
        h('div', { class: 'stage' },
          h('div', { class: 'atc-head' },
            h('div', {}, h('div', { class: 'label' }, `Feld ${st.idx + 1}/${targets.length}${cfg.extreme ? ' · Extreme' : ''}`), h('div', { class: 'big medium' }, t.label)),
            h('div', { class: 'stat' }, h('b', {}, st.darts), h('span', {}, cfg.extreme ? `Darts · ${st.backs}× zurück` : 'Darts'))),
          h('div', { class: 'atcx-pips' }, Array.from({ length: NEED }, (_, k) => h('i', { class: k < st.got ? 'on' : '' })), h('span', {}, `${st.got}/${NEED} Treffer`)),
          h('div', { class: 'board-wrap' }, board.el),
          h('p', { class: 'hint' }, t.key === 'BULL' ? 'Bull oder Bullseye – 3× treffen' : cfg.extreme ? `Dart ${st.got + 1} der Aufnahme – ein Fehlwurf und es geht zurück` : 'So viele Aufnahmen wie nötig')),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Space', class: 'btn huge fail stacked', 'data-snd': 'none', onClick: () => dart(false) }, 'Fehlwurf', cfg.extreme && st.idx > 0 ? h('small', { class: 'btn-sub' }, `zurück zu ${targets[st.idx - 1].label}`) : null),
            h('button', { 'data-key': 'Enter', class: 'btn huge check stacked', 'data-snd': 'none', onClick: () => dart(true) }, 'Treffer', h('small', { class: 'btn-sub' }, st.got === NEED - 1 ? '→ nächstes Feld' : `${st.got + 1}/${NEED}`))),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', onClick: undo, disabled: !hist.length }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', disabled: !hist.length, onClick: () => finish(true) }, 'Beenden')))));
    }
    function finish(aborted = false) {
      if (phase !== 'play') return;
      phase = 'result';
      const durationMs = Date.now() - startedAt;
      const done = !aborted;
      const hits = Object.values(st.fieldDarts).reduce((a, b) => a + b, 0) - Object.values(st.fieldMiss).reduce((a, b) => a + b, 0);
      const quote = pct(hits, st.darts);
      const run = { id: uid(), date: Date.now(), v: cfg.v, order: cfg.order, rev: cfg.rev, extreme: cfg.extreme, done, fields: done ? targets.length : st.maxIdx, darts: st.darts, backs: st.backs, quote, fieldMiss: st.fieldMiss, durationMs };
      const prev = store.list('atcxRuns').filter(r => r.done && r.v === cfg.v && r.extreme === cfg.extreme);
      store.log('atcxRuns', run);
      for (const tg of targets) if (st.fieldDarts[tg.key]) store.addFieldStat(tg.key, st.fieldDarts[tg.key], st.fieldDarts[tg.key] - (st.fieldMiss[tg.key] || 0));
      const bestPrev = prev.length ? Math.min(...prev.map(r => r.darts)) : null;
      if (done && bestPrev != null && st.darts < bestPrev) sound.play('record');
      resultScreen(root, {
        kicker: `ATC Extreme · ${ATC_VARIANTS[cfg.v].label}${cfg.extreme ? ' · Extreme' : ''}${cfg.rev ? ' · Reverse' : ''}${done ? '' : ' · abgebrochen'}`,
        value: done ? st.darts : `${st.maxIdx}/${targets.length}`, unit: done ? 'Darts' : 'Felder geschafft',
        record: done && bestPrev != null && st.darts < bestPrev, best: bestPrev, bad: !done,
        rings: [[quote, 'Trefferquote']],
        kpis: [['Darts/Feld', (Math.round((st.darts / Math.max(1, done ? targets.length : st.maxIdx || 1)) * 10) / 10).toLocaleString('de-DE')], ...(cfg.extreme ? [['Zurückgefallen', `${st.backs}×`]] : []), ['Zeit', fmtDuration(durationMs)]],
        extra: missBreakdown(targets, st.fieldMiss),
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ v: cfg.v, extreme: cfg.extreme, rev: cfg.rev, done, fields: run.fields, darts: st.darts, backs: st.backs, quote }),
      });
    }
    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: d.done ? `${d.darts} Darts` : `${d.fields} Felder`, note: `${ATC_VARIANTS[d.v]?.label || ''}${d.extreme ? ' · Extreme' : ''} · ${d.quote}%${d.extreme ? ` · ${d.backs}× zurück` : ''}`, bad: d.done === false ? true : null, badTag: 'abgebrochen' }; },
};
