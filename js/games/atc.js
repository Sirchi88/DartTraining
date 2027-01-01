// Around the Clock (Single/Doppel/Triple) – Modus „Aus dem Kopf“ (selbst zählen) oder „Zum Mitklicken“ (jeden Dart quittieren).
import { h, icon, segmented, fmtDuration, confirmDialog } from '../ui.js';
import { optionCards } from '../setupui.js';
import { sound } from '../sound.js';
import { createBoard } from '../board.js';
import { store, uid } from '../store.js';

export const ATC_VARIANTS = {
  S: { label: 'Single', prefix: 'S', show: n => `${n}` },
  D: { label: 'Doppel', prefix: 'D', show: n => `D${n}` },
  T: { label: 'Triple', prefix: 'T', show: n => `T${n}` },
};
// Fehlwürfe pro Feld als Balken (schwierigste zuerst)
export function missBreakdown(targets, fieldMiss, title = 'Fehlwürfe pro Feld') {
  const rows = targets.map(t => ({ t, m: fieldMiss[t.key] || 0 })).filter(x => x.m).sort((a, b) => b.m - a.m);
  if (!rows.length) return h('div', { class: 'ok-badge' }, 'Kein einziger Fehlwurf – jedes Feld im ersten Versuch!');
  const max = rows[0].m;
  return h('div', { class: 'miss-box' }, h('div', { class: 'label' }, title),
    h('div', { class: 'miss-rows' }, rows.slice(0, 8).map(({ t, m }) => h('div', { class: 'miss-row' },
      h('b', {}, t.label), h('span', { class: 'mr-bar' }, h('i', { style: { width: `${(m / max) * 100}%` } })), h('span', { class: 'mr-n' }, `${m}×`)))),
    rows.length > 8 ? h('small', { class: 'muted' }, `+ ${rows.length - 8} weitere Felder mit Fehlwürfen`) : null);
}
const NUMS = Array.from({ length: 20 }, (_, k) => k + 1);
// Reihenfolge auf der Scheibe im Uhrzeigersinn, Start bei der 1
export const BOARD_CLOCKWISE = [1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5, 20];
export const atcTargets = (v, order = NUMS, reverse = false) => {
  const t = [...order.map(n => ({ key: `${ATC_VARIANTS[v].prefix}${n}`, label: ATC_VARIANTS[v].show(n) })), { key: 'BULL', label: 'Bull' }];
  // Reverse: Bull zuerst, dann rückwärts (20, 19 … bzw. gegen den Uhrzeigersinn)
  return reverse ? [t[t.length - 1], ...t.slice(0, -1).reverse()] : t;
};
// Richtungs-Auswahl (Normal / Reverse) für alle Around-the-Clock-Varianten
export const dirOptions = (order, show = n => `${n}`) => [
  [false, 'Normal', `${order.slice(0, 3).map(show).join(' → ')} … → Bull`],
  [true, 'Reverse', `Bull → ${[...order].reverse().slice(0, 3).map(show).join(' → ')} …`],
];

function atcGame({ id, v, limitKey, order = NUMS, title = null, varKey = null }) {
  let V = ATC_VARIANTS[v];
  const name = title || `Around the Clock ${V.label}`;
  let targets = atcTargets(v, order);
  const first = order[0], last = order[order.length - 1];

  return {
    id, name, tracked: true,
    short: order === NUMS ? `${V.show(1)}–${V.show(20)} + Bull, Fehlwürfe zählen.` : 'Feld für Feld im Uhrzeigersinn: 1, 18, 4, 13 … 20 + Bull.',
    info: {
      lines: [
        order === NUMS ? `Alle Felder von ${V.show(1)} bis ${V.show(20)} der Reihe nach treffen, zum Schluss Bull oder Bullseye.`
          : 'Start bei der 1, dann immer das Nachbarfeld im Uhrzeigersinn: 1 → 18 → 4 → 13 → 6 … → 5 → 20, zum Schluss Bull oder Bullseye.',
        'Gezählt werden nur die Fehlwürfe (jeder Dart, der das Zielfeld verfehlt).',
        'Aus dem Kopf: Du zählst selbst und tippst nur „Fehlwurf“ und am Ende „Geschafft“.',
        'Zum Mitklicken: Das Zielfeld blinkt, du quittierst jeden Dart.',
      ],
      steps: [
        { hl: [`${V.prefix}${order[0]}`], cap: `Start: ${V.show(order[0])}`, darts: [[`${V.prefix}${order[0]}`, true]] },
        { hl: [`${V.prefix}${order[1]}`], cap: `weiter: ${V.show(order[1])}`, darts: [['S17', false], [`${V.prefix}${order[1]}`, true]] },
        { hl: [`${V.prefix}${order[2]}`], cap: `… bis ${V.show(last)}`, darts: [[`${V.prefix}${order[2]}`, true]] },
        { hl: ['BULL'], cap: 'Abschluss: Bull oder Bullseye', darts: [['25', true]] },
      ],
    },
    mount(root, ctx) {
      const limitOn = ctx.settings.atcLimitOn !== false;
      const limit = limitOn ? (ctx.settings[limitKey] ?? 5) : Infinity;
      let mode = ctx.settings.atcMode;
      if (varKey) { const vv = ATC_VARIANTS[ctx.settings[varKey]] ? ctx.settings[varKey] : v; V = ATC_VARIANTS[vv]; }
      const revKey = `${id}Rev`;
      let reverse = !!ctx.settings[revKey];
      let vv0 = v;
      if (varKey && ATC_VARIANTS[ctx.settings[varKey]]) vv0 = ctx.settings[varKey];
      targets = atcTargets(vv0, order, reverse);
      let idx, misses, history, attempts = 0, fieldMiss, startedAt;
      const board = createBoard({ mid: true });

      function setup() {
        root.replaceChildren(h('div', { class: 'game atc-game' },
          h('div', { class: 'stage' },
            h('div', { class: 'board-wrap' }, board.el),
            h('div', { class: 'card setup-card' },
              varKey ? h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Ring'),
                optionCards(Object.entries(ATC_VARIANTS).map(([k, X]) => [k, X.label, `${X.show(first)} → ${X.show(order[1])} → …`]), Object.keys(ATC_VARIANTS).find(k => ATC_VARIANTS[k] === V), k => {
                  V = ATC_VARIANTS[k]; vv0 = k; targets = atcTargets(k, order, reverse); store.saveSettings({ ...store.settings, [varKey]: k });
                  board.highlight(targets.map(t => t.key).slice(0, 20), 'steady');
                }, { cols: 3 })) : null,
              h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Richtung'),
                optionCards(dirOptions(order, V.show), reverse, r => { reverse = r; targets = atcTargets(vv0, order, r); store.saveSettings({ ...store.settings, [revKey]: r }); desc.textContent = modeDesc(); }, { cols: 2 })),
              h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Modus'),
                segmented([['simple', 'Aus dem Kopf'], ['detailed', 'Zum Mitklicken']], mode, m => { mode = m; desc.textContent = modeDesc(); })),
              desc)),
          h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
        board.highlight(targets.map(t => t.key).slice(0, 20), 'steady');
      }
      const desc = h('p', { class: 'muted small-text', style: { margin: '6px 0 0' } });
      const modeDesc = () => mode === 'simple'
        ? `Du zählst selbst. Tippe bei jedem Fehlwurf auf „Fehlwurf“ und am Ende auf „Geschafft“. ${limitOn ? `Grenze: ${limit} Fehlwürfe.` : 'Ohne Fehlwurf-Grenze.'}`
        : `Das Zielfeld blinkt auf der Scheibe. Jeden Dart mit „Treffer“ oder „Fehlwurf“ quittieren. ${limitOn ? `Grenze: ${limit}.` : 'Ohne Grenze.'}`;
      desc.textContent = modeDesc();

      function start() {
        idx = 0; misses = 0; history = []; attempts++; fieldMiss = {}; startedAt = Date.now();
        render();
      }

      const done = () => (mode === 'simple' ? idx === 1 : idx >= targets.length);
      const hit = () => {
        if (done()) return;
        history.push('hit'); idx++;
        sound.play(done() ? 'finish' : 'hit');
        render();
      };
      const miss = () => {
        if (done()) return;
        history.push('miss'); misses++;
        if (mode === 'detailed') { const k = targets[idx].key; fieldMiss[k] = (fieldMiss[k] || 0) + 1; }
        sound.play('miss');
        render();
        if (limitOn && ctx.settings.atcRetryOffer !== false && misses === limit + 1) {
          confirmDialog({ title: 'Fehlwurf-Grenze überschritten', text: `${misses} Fehlwürfe – deine Grenze liegt bei ${limit}. Willst du nochmal von vorne beginnen?`, ok: 'Nochmal', cancel: 'Weiterspielen' })
            .then(ok => { if (ok) { store.log('atcRuns', { id: uid(), date: Date.now(), game: id, mode, misses, limit, repeated: true }); start(); } });
        }
      };
      const undo = () => {
        const last = history.pop();
        if (last === 'hit') idx--;
        else if (last === 'miss') { misses--; if (mode === 'detailed') { const k = targets[idx].key; fieldMiss[k] = Math.max(0, (fieldMiss[k] || 0) - 1); } }
        render();
      };
      const result = () => ({ misses, limit: limitOn ? limit : null, over: misses > limit, attempts, mode, reverse });
      const leave = () => {
        // Statistik sichern
        store.log('atcRuns', { id: uid(), date: Date.now(), game: id, mode, reverse, misses, limit: limitOn ? limit : null, durationMs: Date.now() - startedAt, ...(mode === 'detailed' ? { fieldMiss: { ...fieldMiss } } : {}) });
        if (mode === 'detailed') for (const t of targets) store.addFieldStat(t.key, 1 + (fieldMiss[t.key] || 0), 1);
        ctx.finish(result());
      };

      function render() {
        root.replaceChildren();
        if (done()) {
          const over = misses > limit;
          root.append(h('div', { class: 'game atc-game' },
            h('div', { class: 'stage' },
              h('div', { class: 'label' }, `${name} – geschafft`),
              h('div', { class: `big${over ? '' : ' leek'}` }, misses),
              h('p', { class: 'hint' }, misses === 1 ? 'Fehlwurf' : 'Fehlwürfe', h('br'), h('span', { class: 'small-text' }, limitOn ? `Grenzwert: ${limit}` : 'ohne Grenze')),
              over ? h('div', { class: 'recommend' }, 'Empfehlung: Nochmal machen')
                   : h('div', { class: 'ok-badge' }, 'Im grünen Bereich ✓'),
              h('div', { class: 'statline' },
                h('div', { class: 'stat' }, h('b', {}, fmtDuration(Date.now() - startedAt)), h('span', {}, 'Zeit')),
                h('div', { class: 'stat green' }, h('b', {}, `${Math.round((targets.length / (targets.length + misses)) * 100)}%`), h('span', {}, 'Trefferquote')),
                h('div', { class: 'stat' }, h('b', {}, (Math.round(((targets.length + misses) / targets.length) * 10) / 10).toLocaleString('de-DE')), h('span', {}, 'Darts/Feld'))),
              mode === 'detailed' ? missBreakdown(targets, fieldMiss) : null),
            h('div', { class: 'controls' },
              h('div', { class: 'btn-row' },
                h('button', { class: `btn huge ${over ? 'fail' : 'ghost'}`, 'data-snd': 'start', onClick: () => { store.log('atcRuns', { id: uid(), date: Date.now(), game: id, mode, misses, limit, repeated: true }); start(); } }, 'Nochmal'),
                h('button', { 'data-key': 'Enter', class: `btn huge ${over ? 'ghost' : 'primary'}`, onClick: leave }, 'Weiter')),
              h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', onClick: undo }, icon('undo'), 'Letzte Eingabe rückgängig'))));
          return;
        }

        if (mode === 'simple') {
          board.highlight(targets.map(t => t.key), 'steady');
          root.append(h('div', { class: 'game atc-game' },
            h('div', { class: 'stage' },
              h('div', { class: 'board-wrap small' }, board.el),
              h('div', { class: 'label' }, `${targets.slice(0, 4).map(t => t.label).join(' → ')} … ${targets.at(-1).label}${reverse ? ' · Reverse' : ''}`),
              h('div', { class: `big medium${misses > limit ? ' warn' : ''}` }, misses),
              h('div', { class: 'label' }, limitOn ? `Fehlwürfe · Grenze ${limit}` : 'Fehlwürfe')),
            h('div', { class: 'controls' },
              h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: miss }, 'Fehlwurf'),
              h('div', { class: 'btn-row' },
                h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn', onClick: undo, disabled: !history.length }, icon('undo'), 'Undo'),
                h('button', { 'data-key': 'Enter', class: 'btn check', 'data-snd': 'none', onClick: hit }, 'Geschafft')))));
          return;
        }

        const t = targets[idx];
        board.highlight([t.key], 'blink');
        root.append(h('div', { class: 'game atc-game' },
          h('div', { class: 'stage' },
            h('div', { class: 'atc-head' },
              h('div', {}, h('div', { class: 'label' }, `Feld ${idx + 1}/${targets.length}`), h('div', { class: 'big medium' }, t.label)),
              h('div', { class: `stat${misses > limit ? ' red' : ''}` }, h('b', {}, misses), h('span', {}, limitOn ? `Fehl · max ${limit}` : 'Fehlwürfe'))),
            h('div', { class: 'board-wrap' }, board.el),
            h('p', { class: 'hint', style: { visibility: t.key === 'BULL' ? 'visible' : 'hidden' } }, 'Bull ', h('strong', {}, 'oder'), ' Bullseye – eins reicht')),
          h('div', { class: 'controls' },
            h('div', { class: 'btn-row' },
              h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: miss }, 'Fehlwurf'),
              h('button', { 'data-key': 'Enter', class: 'btn huge check stacked', 'data-snd': 'none', onClick: hit }, 'Treffer', h('small', { class: 'btn-sub' }, '→ nächstes Feld'))),
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', onClick: undo, disabled: !history.length }, icon('undo'), 'Undo'))));
      }

      ctx.onKey(e => {
        if (idx === undefined) { if (e.key === 'Enter') { e.preventDefault(); sound.play('start'); start(); } return; }
        if (e.key === 'Enter') { e.preventDefault(); done() ? leave() : hit(); }
        else if (e.key === ' ') { e.preventDefault(); if (!done()) miss(); }
        else if (e.key === 'Backspace' || (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); if (history.length) undo(); }
      });
      ctx.leek ? start() : setup();
    },
    summary(data, settings) {
      if (data.limit === null) return { value: `${data.misses} Fehlwürfe`, note: 'ohne Grenze' };
      const limit = data.limit ?? settings[limitKey];
      const over = data.misses > limit;
      return { value: `${data.misses} Fehlwürfe`, note: over ? `über Grenze ${limit}` : `unter Grenze ${limit}`, bad: over, badTag: 'über', okTag: 'unter' };
    },
  };
}

export const atcSingle = atcGame({ id: 'atcSingle', v: 'S', limitKey: 'atcSingleLimit' });
export const atcDouble = atcGame({ id: 'atcDouble', v: 'D', limitKey: 'atcDoubleLimit' });
export const atcTriple = atcGame({ id: 'atcTriple', v: 'T', limitKey: 'atcTripleLimit' });
export const atcBoard = atcGame({ id: 'atcBoard', v: 'S', limitKey: 'atcBoardLimit', order: BOARD_CLOCKWISE, title: 'Around the Uhrzeigersinn', varKey: 'atcBoardVar' });
