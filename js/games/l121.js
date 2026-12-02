// 121 – 9 Darts pro Zahl. Varianten: Klassisch, Leek (Einloggen), GROB Boys (Leben).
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

export const next121 = n => { let x = n + 1; while (BOGEYS.has(x)) x++; return x > 170 ? null : x; };

// Reine Spiellogik (auch für 1vs1). darts = 3 | 6 | 9 (gecheckt) oder 0 (nicht gecheckt).
export function create121(variant, { maxDarts = 9 } = {}) {
  const max = variant === 'grob' ? maxDarts : 9;
  const st = { variant, maxDarts: max, n: 121, base: 121, lives: 0, maxLives: 0, highest: 0, checks: 0, attempts: 0, darts: 0, laps: 0, history: [] };
  return {
    st,
    attempt(darts) {
      st.history.push(JSON.stringify({ ...st, history: undefined }));
      st.attempts++;
      st.darts += darts || max;
      const ev = { ok: darts > 0, darts };
      if (darts > 0) {
        st.checks++;
        st.highest = Math.max(st.highest, st.n);
        if (variant === 'leek' && darts === 3 && st.n > st.base) { st.base = st.n; ev.locked = st.n; }
        if (variant === 'grob') { const g = grobLives(darts, max); st.lives += g; ev.lives = g; st.maxLives = Math.max(st.maxLives, st.lives); }
        const nx = next121(st.n);
        if (nx == null) { st.laps++; st.n = 121; st.base = 121; ev.lap = true; } else st.n = nx;
      } else if (variant === 'grob' && st.lives > 0) {
        st.lives--; ev.lifeLost = true;
      } else {
        ev.fallback = variant === 'grob' ? 121 : st.base;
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

// Die vier Eingabe-Buttons (auch im 1vs1 genutzt)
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
      h('span', { class: 'dn-top' }, 'nicht'), h('b', { class: 'dn dn-fail' }, 'gecheckt'), h('small', { class: 'btn-sub dn-reward' }, variant === 'grob' ? heartText('−1 ♥') : 'zurück')), () => onAttempt(0)));
}

export function lifeHearts(n) {
  return h('span', { class: 'green-hearts' }, n <= 0 ? '' : n <= 5 ? Array.from({ length: n }, () => heartImg()) : [heartImg(), '×']);
}

export const sound121 = (ev) => sound.play(ev.locked ? 'lock' : ev.lives ? 'lifeGain' : ev.lap ? 'record' : ev.ok ? 'hit' : (ev.lifeLost || ev.fallback) ? 'lifeLost' : 'miss');

export default {
  id: 'l121',
  name: '121',
  short: '9 Darts pro Zahl – wie hoch kommst du?',
  tracked: true,
  info: {
    lines: [
      'Start bei 121. Du hast 9 Darts (3 Aufnahmen), um die Zahl auszuchecken.',
      'Geschafft → nächste Zahl (122, 123 …). Nicht geschafft → zurück.',
      'Leek: Check mit den ersten 3 Darts loggt die Zahl ein – tiefer fällst du nicht mehr.',
      'GROB Boys: 3 Darts = +2 Leben, 6 Darts = +1 Leben. Fehlversuch kostet ein Leben, ohne Leben zurück auf 121.',
      'GROB Boys mit 12 Darts: 3 Darts = +3, 6 Darts = +2, 9 Darts = +1 Leben, 12 Darts = nur weiter.',
      'Nach jeder Zahl tippst du, mit wie vielen Darts du gecheckt hast. „Fertig“ beendet das Spiel.',
    ],
    steps: [
      { hl: pathKeys('T20 T11 D14'), cap: '121 = T20 · T11 · D14', darts: [['T20', true], ['T11', true], ['D14', true]] },
      { hl: pathKeys('T18 T20 D4'), cap: 'Geschafft → 122', darts: [['T18', true], ['S20', true], ['S4', false]] },
      { hl: ['T20', 'T11', 'D14'], cap: 'Nicht in 9 Darts? Zurück!' },
    ],
  },
  mount(root, ctx) {
    let variant = ctx.settings.l121Variant;
    let grobMax = ctx.settings.l121GrobDarts ?? 9;
    let game, startedAt, phase = 'setup', flash = '';

    function setup() {
      phase = 'setup';
      const cards = h('div', { class: 'vtile-grid' });
      const grobBox = h('div', { class: 'card' });
      const paint = (scroll = false) => {
        cards.replaceChildren(...Object.entries(VARIANTS_121).map(([k, v]) =>
          h('button', { class: `vtile${k === variant ? ' on' : ''}`, onClick: () => { variant = k; paint(k === 'grob'); } },
            infoDot(`121 ${v.label}`, k === 'grob' ? grobDesc(grobMax) : v.desc),
            h('span', { class: 'v-emoji' }, k === 'grob' ? heartImg('v-heart') : v.emoji),
            h('b', {}, v.label))));
        grobBox.hidden = variant !== 'grob';
        if (scroll) requestAnimationFrame(() => grobBox.scrollIntoView({ behavior: 'smooth', block: 'center' }));
        grobBox.replaceChildren(h('div', { class: 'field' },
          h('div', { class: 'f-label' }, 'GROB Boys: Darts pro Zahl', h('small', {}, grobMax === 12 ? '3 → +3 · 6 → +2 · 9 → +1 · 12 → weiter' : '3 → +2 · 6 → +1 · 9 → weiter')),
          segmented([[9, '9 Darts'], [12, '12 Darts']], grobMax, v => { grobMax = v; store.saveSettings({ ...store.settings, l121GrobDarts: v }); paint(); })));
      };
      paint();
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'scroll stack', style: { paddingTop: '6px' } }, h('div', { class: 'label' }, 'Variante wählen'), cards, grobBox),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start bei 121'))));
    }

    function start() {
      game = create121(variant, { maxDarts: grobMax }); startedAt = Date.now(); phase = 'play'; flash = '';
      render();
    }

    function act(darts) {
      const ev = game.attempt(darts);
      sound121(ev);
      flash = ev.locked ? `🔒 ${ev.locked} eingeloggt` : ev.lives ? `+${ev.lives} ♥` : ev.lap ? '170 gecheckt! Neue Runde ab 121'
        : ev.ok ? 'Sauber – weiter!' : ev.lifeLost ? '−1 ♥' : `Zurück auf ${ev.fallback}`;
      render();
    }

    function render() {
      const st = game.st;
      root.replaceChildren(h('div', { class: 'game fit-screen' },
        h('div', { class: 'stage s121' },
          h('div', { class: 'info121' },
            h('div', { class: 'i-item small' }, h('span', {}, 'Variante'), h('b', {}, VARIANTS_121[variant].label, variant === 'grob' ? ` (${grobMax})` : '')),
            variant === 'grob' ? h('div', { class: 'i-item main' }, h('span', {}, 'Leben'), h('b', {}, lifeHearts(st.lives), h('em', {}, st.lives)))
              : variant === 'leek' ? h('div', { class: 'i-item main' }, h('span', {}, 'Eingeloggt'), h('b', {}, `🔒 ${st.base}`))
              : null,
            h('div', { class: 'i-item small' }, h('span', {}, 'Bestes'), h('b', {}, st.highest || '–'))),
          h('div', { class: 'label' }, 'Checke'),
          h('div', { class: 'big n121' }, st.n),
          h('div', { class: 'path' }, checkoutPath(st.n)),
          h('div', { class: `flash ${flash ? '' : 'empty'}` }, flash ? heartText(flash) : '\u00a0')),
        h('div', { class: 'controls' },
          buttons121(variant, act, grobMax),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost small', disabled: !st.history.length, onClick: () => { game.undo(); flash = ''; render(); } }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', onClick: finish }, 'Fertig')))));
      resume.save({ type: 'game', gameId: 'l121', label: `121 ${VARIANTS_121[variant].label}${variant === 'grob' ? ` (${grobMax} Darts)` : ''} – bei ${st.n}`, data: { variant, grobMax, st: { ...st, history: [] }, startedAt } });
    }

    function finish() {
      phase = 'result';
      resume.clear();
      const st = game.st;
      const prevBest = Math.max(0, ...store.list('l121Runs').filter(r => r.variant === variant).map(r => r.highest || 0));
      const run = { id: uid(), date: Date.now(), variant, grobDarts: variant === 'grob' ? grobMax : null, highest: st.highest, checks: st.checks, attempts: st.attempts, darts: st.darts, maxLives: st.maxLives, durationMs: Date.now() - startedAt };
      if (st.attempts) store.log('l121Runs', run);
      const record = st.highest > prevBest && st.highest > 0;
      sound.play(record ? 'record' : 'finish');
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, `121 · ${VARIANTS_121[variant].label}`),
          h('div', { class: 'ok-badge', style: { visibility: record ? 'visible' : 'hidden' } }, 'Neuer Rekord! 🏆'),
          h('div', { class: 'big leek' }, st.highest || '–'),
          h('div', { class: 'label' }, 'Höchste gecheckte Zahl'),
          h('div', { class: 'statline', style: { marginTop: '12px' } },
            h('div', { class: 'stat green' }, h('b', {}, st.checks), h('span', {}, 'Checks')),
            h('div', { class: 'stat' }, h('b', {}, st.attempts), h('span', {}, 'Versuche')),
            h('div', { class: 'stat' }, h('b', {}, Math.max(prevBest, st.highest) || '–'), h('span', {}, 'Rekord'))),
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
      game = create121(variant, { maxDarts: grobMax });
      Object.assign(game.st, r.st, { history: [] });
      startedAt = r.startedAt || Date.now(); phase = 'play'; flash = 'Spielstand wiederhergestellt';
      render();
    } else ctx.leek ? start() : setup();
  },
  summary(data) {
    return { value: `Höchste: ${data.highest || '–'}`, note: `${VARIANTS_121[data.variant]?.label ?? ''} · ${data.checks} Checks`, bad: null };
  },
};
