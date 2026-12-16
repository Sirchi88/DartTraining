// 121 – 9 Darts pro Zahl. Varianten: Klassisch, Leek (Einloggen), GROB Boys (Leben).
import { optionCards, setupHead } from '../setupui.js';
import { h, icon, fmtDuration, segmented, heartImg, heartText, fastTap, infoDot } from '../ui.js';
import { sound } from '../sound.js';
import { checkoutPath, BOGEYS } from '../checkouts.js';
import { store, uid, resume } from '../store.js';
import { pathKeys } from '../board.js';

export const VARIANTS_121 = {
  classic: { label: 'Klassisch', emoji: '🎯', desc: 'In 9 Darts gecheckt → nächste Zahl. Nicht geschafft → zurück auf 121.' },
  leek: { label: 'Leek', emoji: '🔒', desc: 'Checkst du mit den ersten 3 Darts, wird die Zahl eingeloggt – tiefer fällst du nicht mehr.' },
  grob: { label: 'GROB Boys', emoji: '💚', desc: 'Mit Leben: 3 Darts = +2 Leben, 6 Darts = +1 Leben. Nicht geschafft = −1 Leben, ohne Leben zurück auf 121.' },
};

// GROB Boys: 9 oder 12 Darts pro Zahl. Leben = übrige Aufnahmen (12 Darts: 3 → +3, 6 → +2, 9 → +1, 12 → 0)
export const grobLives = (darts, max = 9) => Math.max(0, (max - darts) / 3);
export const grobDesc = (max = 9) => `Mit Leben, ${max} Darts pro Zahl: ${Array.from({ length: max / 3 - 1 }, (_, i) => `${(i + 1) * 3} Darts = +${grobLives((i + 1) * 3, max)} Leben`).join(', ')}, ${max} Darts = nur weiter. Nicht geschafft = −1 Leben, ohne Leben zurück auf 121.`;

// Alle Zahlen zählen mit – auch Bogeys (mit 9 Darts trotzdem checkbar)
export const next121 = n => (n + 1 > 170 ? null : n + 1);
export const isBogey = n => BOGEYS.has(n);
// Weg-Anzeige: bei Bogeys einen Stell-Vorschlag zeigen
export const path121 = n => BOGEYS.has(n) ? `T20 → ${n - 60}` : checkoutPath(n);

// Reine Spiellogik (auch für Versus). darts = 3 | 6 | 9 (gecheckt) oder 0 (nicht gecheckt).
const nextFrom = (n, dir, start) => {
  const x = n + dir;
  return x > 170 || x < 2 ? null : x;
};
export function create121(variant, { maxDarts = 9, start = 121, dir = 1 } = {}) {
  const max = variant === 'grob' ? maxDarts : 9;
  const better = (a, b) => (dir > 0 ? a > b : a < b);
  const st = { variant, maxDarts: max, start, dir, n: start, base: start, lives: 0, maxLives: 0, highest: 0, checks: 0, attempts: 0, darts: 0, laps: 0, history: [] };
  return {
    st,
    attempt(darts) {
      st.history.push(JSON.stringify({ ...st, history: undefined }));
      st.attempts++;
      st.darts += darts || max;
      const ev = { ok: darts > 0, darts };
      if (darts > 0) {
        st.checks++;
        st.highest = !st.highest || better(st.n, st.highest) ? st.n : st.highest;
        if (variant === 'leek' && darts === 3 && better(st.n, st.base)) { st.base = st.n; ev.locked = st.n; }
        if (variant === 'grob') { const g = grobLives(darts, max); st.lives += g; ev.lives = g; st.maxLives = Math.max(st.maxLives, st.lives); }
        const nx = nextFrom(st.n, dir, start);
        if (nx == null) { st.laps++; st.n = start; st.base = start; ev.lap = true; } else st.n = nx;
      } else if (variant === 'grob' && st.lives > 0) {
        st.lives--; ev.lifeLost = true;
      } else {
        ev.fallback = variant === 'grob' ? start : st.base;
        st.n = ev.fallback;
      }
      return ev;
    },
    undo() {
      const prev = st.history.pop();
      if (!prev) return false;
      const hist = st.history; Object.assign(st, JSON.parse(prev)); st.history = hist;
      return true;
    },
  };
}

// Die vier Eingabe-Buttons (auch im Versus genutzt)
export function buttons121(variant, onAttempt, maxDarts = 9) {
  const max = variant === 'grob' ? maxDarts : 9;
  const sub = d => variant === 'grob' ? (grobLives(d, max) ? heartText(`+${grobLives(d, max)} ♥`) : 'nur weiter')
    : variant === 'leek' ? (d === 3 ? 'Zahl einloggen 🔒' : 'weiter') : 'weiter';
  const okBtn = d => fastTap(h('button', { 'data-key': String(d / 3), class: 'btn check c121', 'data-snd': 'none' },
    h('span', { class: 'dn-top' }, 'gecheckt in'),
    h('span', { class: 'dn-row' }, h('b', { class: 'dn' }, d), h('span', { class: 'dn-unit' }, 'Darts')),
    h('small', { class: 'btn-sub dn-reward' }, sub(d))), () => onAttempt(d));
  return h('div', { class: `grid121${max === 12 ? ' g12' : ''}` },
    ...Array.from({ length: max / 3 }, (_, i) => okBtn((i + 1) * 3)),
    fastTap(h('button', { 'data-key': 'Space', class: 'btn fail c121', 'data-snd': 'none' },
      h('span', { class: 'dn-top' }, '✕ nicht'), h('b', { class: 'dn dn-fail' }, 'gecheckt'), h('small', { class: 'btn-sub dn-reward' }, variant === 'grob' ? heartText('−1 ♥') : 'zurück')), () => onAttempt(0)));
}

export function lifeHearts(n) {
  return h('span', { class: 'green-hearts' }, n <= 0 ? '' : n <= 5 ? Array.from({ length: n }, () => heartImg()) : [heartImg(), '×']);
}

export const sound121 = (ev) => sound.play(ev.locked ? 'lock' : ev.lives ? 'lifeGain' : ev.lap ? 'record' : ev.ok ? 'hit' : (ev.lifeLost || ev.fallback) ? 'lifeLost' : 'miss');

export function make121Game({ id, name, start: START, dir: DIR, logKey, short, steps }) {
  const start = START, dir = DIR;
  const S = String(start);
  const nextTxt = dir > 0 ? `${start + 1}, ${start + 2} …` : `${start - 1}, ${start - 2} …`;
  const better = (a, b) => (dir > 0 ? a > b : a < b);
  return {
  id,
  name,
  short,
  tracked: true,
  info: {
    lines: [
      `Start bei ${S}. Du hast 9 Darts (3 Aufnahmen), um die Zahl auszuchecken.`,
      `Geschafft → nächste Zahl (${nextTxt}). Nicht geschafft → zurück.`,
      'Leek: Check mit den ersten 3 Darts loggt die Zahl ein – tiefer fällst du nicht mehr.',
      `GROB Boys: 3 Darts = +2 Leben, 6 Darts = +1 Leben. Fehlversuch kostet ein Leben, ohne Leben zurück auf ${S}.`,
      'GROB Boys mit 12 Darts: 3 Darts = +3, 6 Darts = +2, 9 Darts = +1 Leben, 12 Darts = nur weiter.',
      'Nach jeder Zahl tippst du, mit wie vielen Darts du gecheckt hast. „Fertig“ beendet das Spiel.',
    ],
    steps,
  },
  mount(root, ctx) {
    const game0 = this;
    let variant = ctx.settings.l121Variant;
    let grobMax = ctx.settings.l121GrobDarts ?? 9;
    const maxRounds = ctx.leek ? (ctx.settings.l121Rounds || 0) : 0;
    let game, startedAt, phase = 'setup', flash = '', flashBad = false;

    function setup() {
      phase = 'setup';
      const cards = h('div', { class: 'vtile-grid' });
      const grobBox = h('div', { class: 'card' });
      const paint = (scroll = false) => {
        cards.replaceChildren(optionCards(Object.entries(VARIANTS_121).map(([k, v]) => [k, v.label, (k === 'grob' ? grobDesc(grobMax) : v.desc).replace(/121/g, S), k === 'grob' ? heartImg('v-heart') : v.emoji]), variant, v => { variant = v; paint(v === 'grob'); }));
        grobBox.hidden = variant !== 'grob';
        if (scroll) requestAnimationFrame(() => grobBox.scrollIntoView({ behavior: 'smooth', block: 'center' }));
        grobBox.replaceChildren(h('div', { class: 'field' },
          h('div', { class: 'f-label' }, 'GROB Boys: Darts pro Zahl', h('small', {}, grobMax === 12 ? '3 → +3 · 6 → +2 · 9 → +1 · 12 → weiter' : '3 → +2 · 6 → +1 · 9 → weiter')),
          segmented([[9, '9 Darts'], [12, '12 Darts']], grobMax, v => { grobMax = v; store.saveSettings({ ...store.settings, l121GrobDarts: v }); paint(); })));
      };
      paint();
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'scroll stack', style: { paddingTop: '6px' } }, setupHead({ id, name: game0.name, glyph: S, info: game0.info, short: game0.short }), h('div', { class: 'label' }, 'Variante wählen'), cards, grobBox),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, `Start bei ${S}`))));
    }

    function start() {
      game = create121(variant, { maxDarts: grobMax, start: START, dir: DIR }); startedAt = Date.now(); phase = 'play'; flash = '';
      render();
    }

    function act(darts) {
      const ev = game.attempt(darts);
      sound121(ev);
      flashBad = !ev.ok;
      flash = ev.locked ? `🔒 ${ev.locked} eingeloggt` : ev.lives ? `+${ev.lives} ♥` : ev.lap ? `Durch! Neue Runde ab ${S}`
        : ev.ok ? 'Sauber – weiter!' : ev.lifeLost ? '−1 ♥' : `Zurück auf ${ev.fallback}`;
      if (maxRounds && game.st.attempts >= maxRounds) return finish();
      render();
    }

    function render() {
      const st = game.st;
      root.replaceChildren(h('div', { class: 'game fit-screen' },
        h('div', { class: 'stage s121' },
          variant === 'classic' ? h('div', { class: 'mini121' }, maxRounds ? `Runde ${Math.min(st.attempts + 1, maxRounds)}/${maxRounds}` : `Bestes ${st.highest || '–'}`) : h('div', { class: 'info121' },
            variant === 'grob' ? h('div', { class: 'i-item main' }, h('span', {}, 'Leben'), h('b', {}, lifeHearts(st.lives), h('em', {}, st.lives)))
              : variant === 'leek' ? h('div', { class: 'i-item main' }, h('span', {}, 'Eingeloggt'), h('b', {}, `🔒 ${st.base}`))
              : null,
            h('div', { class: 'i-item small' }, h('span', {}, maxRounds ? 'Runde' : 'Bestes'), h('b', {}, maxRounds ? `${Math.min(st.attempts + 1, maxRounds)}/${maxRounds}` : st.highest || '–'))),
          isBogey(st.n) ? h('div', { class: 'bogey-tag' }, 'Bogey · nicht mit 3 Darts') : null,
          h('div', { class: `big n121${isBogey(st.n) ? ' bogey' : ''}` }, st.n),
          h('div', { class: 'path' }, path121(st.n)),
          h('div', { class: `flash ${flash ? '' : 'empty'}${flashBad && flash ? ' bad' : ''}` }, flash ? heartText(flash) : '\u00a0')),
        h('div', { class: 'controls' },
          buttons121(variant, act, grobMax),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost small', disabled: !st.history.length, onClick: () => { game.undo(); flash = ''; render(); } }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', onClick: finish }, 'Fertig')))));
      resume.save({ type: 'game', gameId: id, label: `${S} ${VARIANTS_121[variant].label}${variant === 'grob' ? ` (${grobMax} Darts)` : ''} – bei ${st.n}`, data: { variant, grobMax, st: { ...st, history: [] }, startedAt } });
    }

    function finish() {
      phase = 'result';
      resume.clear(id);
      const st = game.st;
      const prevList = store.list(logKey).filter(r => r.variant === variant).map(r => r.highest || 0).filter(Boolean);
      const prevBest = prevList.length ? (dir > 0 ? Math.max(...prevList) : Math.min(...prevList)) : 0;
      const run = { id: uid(), date: Date.now(), variant, grobDarts: variant === 'grob' ? grobMax : null, highest: st.highest, checks: st.checks, attempts: st.attempts, darts: st.darts, maxLives: st.maxLives, durationMs: Date.now() - startedAt };
      if (st.attempts) store.log(logKey, run);
      const record = st.highest > 0 && (!prevBest || better(st.highest, prevBest));
      sound.play(record ? 'record' : 'finish');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, `${S} · ${VARIANTS_121[variant].label}`),
          h('div', { class: 'ok-badge', style: { visibility: record ? 'visible' : 'hidden' } }, 'Neuer Rekord! 🏆'),
          h('div', { class: 'big leek' }, st.highest || '–'),
          h('div', { class: 'label' }, dir > 0 ? 'Höchste gecheckte Zahl' : 'Weiteste gecheckte Zahl'),
          h('div', { class: 'statline', style: { marginTop: '12px' } },
            h('div', { class: 'stat green' }, h('b', {}, st.checks), h('span', {}, 'Checks')),
            h('div', { class: 'stat' }, h('b', {}, st.attempts), h('span', {}, 'Versuche')),
            h('div', { class: 'stat' }, h('b', {}, (record ? st.highest : prevBest) || st.highest || '–'), h('span', {}, 'Rekord'))),
          h('p', { class: 'muted small-text' }, `${st.darts} Darts · ${fmtDuration(run.durationMs)}`)),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn huge ghost', onClick: ctx.leek ? start : setup }, 'Nochmal'),
            h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: () => ctx.finish({ variant, highest: st.highest, checks: st.checks, attempts: st.attempts }) }, 'Weiter')))));
    }

    ctx.onKey(e => {
      if (phase === 'setup' && e.key === 'Enter') { e.preventDefault(); sound.play('start'); start(); }
      else if (phase === 'play') {
        const map = { 1: 3, 2: 6, 3: 9, 0: 0, ' ': 0 };
        if (e.key in map) { e.preventDefault(); act(map[e.key]); }
        else if (e.key === 'Backspace') { e.preventDefault(); game.undo(); flash = ''; render(); }
      }
    });
    if (ctx.resume) {
      const r = ctx.resume;
      variant = r.variant; grobMax = r.grobMax ?? 9;
      game = create121(variant, { maxDarts: grobMax, start: START, dir: DIR });
      Object.assign(game.st, r.st, { history: [] });
      startedAt = r.startedAt || Date.now(); phase = 'play'; flash = 'Spielstand wiederhergestellt';
      render();
    } else ctx.leek ? start() : setup();
  },
  summary(data) {
    return { value: `${dir > 0 ? 'Höchste' : 'Weiteste'}: ${data.highest || '–'}`, note: `${VARIANTS_121[data.variant]?.label ?? ''} · ${data.checks} Checks`, bad: null };
  },
  };
}

export default make121Game({
  id: 'l121', name: '121', start: 121, dir: 1, logKey: 'l121Runs',
  short: '9 Darts pro Zahl – wie hoch kommst du?',
  steps: [
    { hl: pathKeys('T20 T11 D14'), cap: '121 = T20 · T11 · D14', darts: [['T20', true], ['T11', true], ['D14', true]] },
    { hl: pathKeys('T18 T20 D4'), cap: 'Geschafft → 122', darts: [['T18', true], ['S20', true], ['S4', false]] },
    { hl: ['T20', 'T11', 'D14'], cap: 'Nicht in 9 Darts? Zurück!' },
  ],
});

export const l170 = make121Game({
  id: 'l170', name: '170', start: 170, dir: -1, logKey: 'l170Runs',
  short: 'Von 170 abwärts – 9 Darts pro Zahl.',
  steps: [
    { hl: pathKeys('T20 T20 Bull'), cap: '170 = T20 · T20 · Bull', darts: [['T20', true], ['T20', true], ['50', true]] },
    { hl: pathKeys('T20 T19 Bull'), cap: 'Geschafft → 167', darts: [['T20', true], ['T19', true], ['25', false]] },
    { hl: ['T20', 'T20', 'BULL'], cap: 'Nicht in 9 Darts? Zurück auf 170!' },
  ],
});
