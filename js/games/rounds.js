// Gemeinsame Runden-Logik für Shanghai, Halve It und JDC Challenge.
// Eine Runde = ein Ziel (Zahl, beliebiges Doppel/Triple, Bull oder ein einzelnes Doppel für 1 Dart).
// Eingabe Dart für Dart, danach automatisch die nächste Runde.
import { h, icon, fmtDuration, segmented } from '../ui.js';
import { sound } from '../sound.js';
import { store, uid } from '../store.js';
import { resultScreen } from '../dash.js';

const M = { S: 1, D: 2, T: 3 };
// Punkte eines Darts für eine Runde
export function dartPts(r, k) {
  if (k === 'MISS') return 0;
  if (r.kind === 'num') return r.n * M[k];
  if (r.kind === 'dbl') return k === '50' ? 50 : 2 * Number(k.slice(1));
  if (r.kind === 'tpl') return 3 * Number(k.slice(1));
  if (r.kind === 'bull') return Number(k);
  if (r.kind === 'one') return k === 'HIT' ? (r.pts ?? 50) : 0;
  return 0;
}
export const roundLabel = r => r.kind === 'num' ? String(r.n) : r.kind === 'dbl' ? 'Doppel' : r.kind === 'tpl' ? 'Triple' : r.kind === 'bull' ? 'Bull' : r.label;
const dartTxt = (r, k) => k === 'MISS' ? '–' : r.kind === 'num' ? `${k === 'S' ? '' : k}${r.n}` : r.kind === 'one' ? (k === 'HIT' ? '✓' : '–') : k === '25' ? '25' : k === '50' ? 'Bull' : k;
export const isShanghai = ds => ['S', 'D', 'T'].every(x => ds.includes(x));

// game: { id, runsKey, kicker, rounds(cfg), settle(round, darts, total) → { total, note?, bad?, shanghai? }, setupFields?(cfg, set), cfgKey, defaults }
export function mountRounds(root, ctx, game) {
  let cfg = { ...game.defaults, ...(ctx.settings[game.cfgKey] || {}) };
  let rounds = [], i = 0, darts = [], total = 0, log = [], hist = [], startedAt = 0, phase = 'setup', msg = null, shanghai = null;

  function setup() {
    phase = 'setup';
    const fields = game.setupFields ? game.setupFields(cfg, v => { cfg = { ...cfg, ...v }; }) : [];
    root.replaceChildren(h('div', { class: 'game' },
      h('div', { class: 'stage' }, fields.length ? h('div', { class: 'card setup-card' }, ...fields) : h('div', { class: 'card setup-card' }, h('p', { class: 'muted' }, game.setupNote || ''))),
      h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
  }
  function start() {
    if (!ctx.leek) store.saveSettings({ ...store.settings, [game.cfgKey]: cfg });
    rounds = game.rounds(cfg); i = 0; darts = []; total = game.startTotal ?? 0; log = []; hist = []; msg = null; shanghai = null;
    startedAt = Date.now(); phase = 'play';
    render();
  }
  const snap = () => JSON.stringify({ i, darts, total, log, msg });
  function dart(k) {
    if (phase !== 'play') return;
    const r = rounds[i];
    hist.push(snap());
    darts = [...darts, k];
    sound.play(k === 'MISS' ? 'miss' : 'hit');
    if (darts.length < (r.darts ?? 3)) return render();
    const res = game.settle(r, darts, total);
    log.push({ t: roundLabel(r), darts, gain: res.total - total, total: res.total, bad: !!res.bad, sh: !!res.shanghai });
    total = res.total; darts = [];
    msg = res.note ? { cls: res.bad ? 'bad' : 'good', text: res.note } : null;
    if (res.shanghai && game.shanghaiWins) { shanghai = roundLabel(r); return finish(); }
    i++;
    if (i >= rounds.length) return finish();
    render();
  }
  function undo() {
    if (phase !== 'play') return;
    const s = hist.pop(); if (!s) return;
    ({ i, darts, total, log, msg } = JSON.parse(s));
    render();
  }

  function pad(r) {
    const b = (label, k, cls = '', key = null) => h('button', { class: `btn ${cls}`, 'data-snd': 'none', 'data-key': key, onClick: () => dart(k) }, label);
    if (r.kind === 'num') return h('div', { class: 'rd-pad n4' },
      b('Daneben', 'MISS', 'fail', '0'), b(h('span', {}, h('small', {}, 'Single'), h('b', {}, r.n)), 'S', 'ghost', '1'),
      b(h('span', {}, h('small', {}, 'Double'), h('b', {}, `D${r.n}`)), 'D', 'ghost', '2'), b(h('span', {}, h('small', {}, 'Triple'), h('b', {}, `T${r.n}`)), 'T', 'check', '3'));
    if (r.kind === 'one') return h('div', { class: 'rd-pad n2' }, b('Daneben', 'MISS', 'fail', 'Space'), b(`${r.label} getroffen`, 'HIT', 'check', 'Enter'));
    if (r.kind === 'bull') return h('div', { class: 'rd-pad n3' }, b('Daneben', 'MISS', 'fail', '0'), b('25', '25', 'ghost', '1'), b('Bull 50', '50', 'check', '2'));
    const p = r.kind === 'dbl' ? 'D' : 'T';
    return h('div', { class: 'rd-grid' },
      Array.from({ length: 20 }, (_, j) => b(`${p}${j + 1}`, `${p}${j + 1}`, 'ghost')),
      r.kind === 'dbl' ? b('Bull', '50', 'ghost') : null,
      b('Daneben', 'MISS', 'fail', '0'));
  }

  function render() {
    const r = rounds[i];
    const gain = darts.reduce((a, k) => a + dartPts(r, k), 0);
    root.replaceChildren(h('div', { class: 'game rd-game fit-screen' },
      h('div', { class: 'stage', style: { gap: '8px' } },
        h('div', { class: 'rd-rounds' }, rounds.map((x, j) => h('span', { class: j < i ? (log[j]?.bad ? 'bad' : log[j]?.sh ? 'sh' : 'done') : j === i ? 'cur' : '' }, roundLabel(x)))),
        h('div', { class: 'statline' },
          h('div', { class: 'stat green' }, h('b', {}, total), h('span', {}, 'Punkte')),
          h('div', { class: 'stat' }, h('b', {}, `${i + 1}/${rounds.length}`), h('span', {}, 'Runde')),
          h('div', { class: 'stat' }, h('b', {}, log.length ? log.at(-1).gain >= 0 ? `+${log.at(-1).gain}` : log.at(-1).gain : '–'), h('span', {}, 'Letzte'))),
        msg ? h('div', { class: `su-msg ${msg.cls}` }, msg.text) : h('div', { class: 'su-msg empty' }, ' '),
        h('div', { class: 'label' }, r.hint || (r.kind === 'num' ? 'Ziel' : 'Ziel')),
        h('div', { class: 'big rd-target' }, roundLabel(r)),
        (r.darts ?? 3) > 1 ? h('div', { class: 'rd-darts' }, Array.from({ length: r.darts ?? 3 }, (_, j) => h('span', { class: darts[j] ? (darts[j] === 'MISS' ? 'miss' : 'on') : '' }, darts[j] ? dartTxt(r, darts[j]) : '')), h('b', {}, `+${gain}`)) : null),
      h('div', { class: 'controls' },
        pad(r),
        h('div', { class: 'btn-row' },
          h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: undo }, icon('undo'), 'Undo'),
          h('button', { class: 'btn ghost small', disabled: !log.length, onClick: () => finish() }, 'Beenden')))));
    const cur = root.querySelector('.rd-rounds .cur');
    if (cur) cur.parentElement.scrollLeft = cur.offsetLeft - cur.parentElement.clientWidth / 2 + cur.offsetWidth / 2;
  }

  function finish() {
    if (phase !== 'play') return;
    phase = 'result';
    const durationMs = Date.now() - startedAt;
    const prev = [...store.list(game.runsKey)];
    const full = i >= rounds.length || !!shanghai;
    const run = { id: uid(), date: Date.now(), cfg, total, rounds: log.length, of: rounds.length, full, shanghai, log, durationMs, ...(game.extra?.(log) || {}) };
    store.log(game.runsKey, run);
    const bestPrev = prev.filter(p => p.full).length ? Math.max(...prev.filter(p => p.full).map(p => p.total)) : null;
    sound.play('finish');
    resultScreen(root, {
      kicker: game.kicker(cfg),
      value: total, unit: shanghai ? `Punkte · Shanghai auf der ${shanghai} – Sofortsieg! 🏆` : 'Punkte',
      record: !shanghai && full && bestPrev != null && total > bestPrev, best: bestPrev != null ? String(bestPrev) : null,
      kpis: [...(game.kpis?.(run) || []), ['Zeit', fmtDuration(durationMs)]],
      onAgain: ctx.leek ? start : setup,
      onDone: () => ctx.finish({ total, rounds: log.length, of: rounds.length, full, shanghai, ...(game.extra?.(log) || {}) }),
    });
  }
  ctx.onKey(() => {});
  ctx.leek ? start() : setup();
}

// Kleine Setup-Helfer
export const segField = (label, opts, value, on) => h('div', { class: 'field' }, h('div', { class: 'f-label' }, label), segmented(opts, value, on));
