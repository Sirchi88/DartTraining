// Cricket in allen Varianten: Standard, Cut-Throat, No Score, Tactics (10–20), Random – solo oder gegen den Computer.
import { h, icon, segmented, fmtDuration, pct, shuffle, confetti } from '../ui.js';
import { sound } from '../sound.js';
import { store, uid } from '../store.js';
import { cpuPicker, mprOf, cpuLabel } from '../cpu.js';
import { profiles } from '../profile.js';
import { resultScreen, bars, card, spark } from '../dash.js';

export const CR_VARIANTS = {
  standard: { label: 'Standard', desc: '15–20 + Bull. Schließen, dann punkten.' },
  cut: { label: 'Cut-Throat', desc: 'Punkte gehen an den Gegner – wenig Punkte gewinnen.' },
  noscore: { label: 'No Score', desc: 'Nur schließen – wer zuerst alles zu hat.' },
  tactics: { label: 'Tactics', desc: '10–20 + Bull – der Marathon.' },
  random: { label: 'Random', desc: '6 zufällige Zahlen + Bull.' },
  mpr: { label: 'MPR-Training', desc: 'Solo: 10 Aufnahmen, nur Marks zählen.' },
};
const B = 25;
const nm = n => (n === B ? 'Bull' : n);

export default {
  id: 'cricket',
  name: 'Cricket',
  short: 'Alle Varianten – solo oder gegen den Computer.',
  tracked: true,
  info: {
    lines: [
      'Ziel: Die Zahlen (meist 15–20 und Bull) mit je 3 Marks schließen. Single = 1, Double = 2, Triple = 3 Marks.',
      'Standard: Ist deine Zahl zu, der Gegner aber noch offen, bringen weitere Marks Punkte. Wer alles zu hat und nicht hinten liegt, gewinnt.',
      'Cut-Throat: Deine Überschuss-Punkte bekommt der Gegner – wenige Punkte sind gut. No Score: Nur schließen.',
      'Tactics: 10–20 + Bull. Random: 6 Zufallszahlen. MPR-Training: 10 Aufnahmen solo, gemessen wird Marks pro Runde (MPR).',
      'Eingabe pro Dart: erst Double/Triple wählen (optional), dann Zahl tippen. Miss = daneben.',
    ],
    steps: [
      { hl: ['T20'], cap: 'T20 = 20 sofort zu', darts: [['T20', true]] },
      { hl: ['S19', 'D19'], cap: '19: Single + Double = zu', darts: [['S19', true], ['D19', true]] },
      { hl: ['BULL'], cap: 'Bullseye zählt 2 Marks', darts: [['50', true]] },
    ],
  },
  mount(root, ctx) {
    const s = ctx.settings;
    let variant = s.crVariant ?? 'standard', opp = s.crOpp ?? 'cpu', cpuAvg = s.crCpu ?? 55;
    let nums = [], P = [], cur = 0, darts = [], hist = [], mult = 1, startedAt = 0, phase = 'setup', busy = false, rounds = 0;
    const solo = () => opp === 'solo' || variant === 'mpr';

    function setup() {
      phase = 'setup';
      const desc = h('p', { class: 'muted small-text' }, CR_VARIANTS[variant].desc);
      const cpuBox = h('div', {});
      const paintCpu = () => cpuBox.replaceChildren(!solo() ? h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Computer'), cpuPicker(cpuAvg, v => { cpuAvg = v; }, { cricket: true })) : h('span'));
      paintCpu();
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'scroll stack', style: { paddingTop: '8px' } },
          h('div', { class: 'card setup-card' },
            h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Variante'),
              h('div', { class: 'chip-row' }, Object.entries(CR_VARIANTS).map(([k, v]) => h('button', { class: `chip-btn${k === variant ? ' on' : ''}`, onClick: e => { variant = k; desc.textContent = v.desc; e.target.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); paintCpu(); } }, v.label))), desc),
            h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Gegner'), segmented([['solo', 'Allein'], ['cpu', 'Computer']], opp, v => { opp = v; paintCpu(); })),
            cpuBox)),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start'))));
    }

    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, crVariant: variant, crOpp: opp, crCpu: cpuAvg });
      nums = variant === 'tactics' ? [20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, B]
        : variant === 'random' ? [...shuffle(Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, 6).sort((a, b) => b - a), B]
          : [20, 19, 18, 17, 16, 15, B];
      const mk = (name, cpu) => ({ name, cpu, marks: Object.fromEntries(nums.map(n => [n, 0])), pts: 0, darts: 0, totalMarks: 0, visits: [] });
      P = [mk(profiles.current.name || store.settings.vsNames?.[0] || 'Du', null)];
      if (!solo()) P.push(mk('Computer', cpuAvg));
      cur = 0; darts = []; hist = []; mult = 1; rounds = 0; startedAt = Date.now(); phase = 'play';
      render();
    }

    const closed = (p, n) => P[p].marks[n] >= 3;
    const allClosed = p => nums.every(n => closed(p, n));
    const other = p => (p ? 0 : 1);
    function applyDart(p, n, m) {
      const pl = P[p];
      pl.darts++;
      if (n == null) return 0;
      if (variant === 'mpr') { pl.totalMarks += m; return m; }
      const before = pl.marks[n];
      const add = Math.min(m, 3 - before);
      const extra = m - add;
      pl.marks[n] = before + add;
      let counted = add;
      if (extra > 0 && P.length > 1 && !closed(other(p), n) && variant !== 'noscore') {
        if (variant === 'cut') P[other(p)].pts += extra * n; else pl.pts += extra * n;
        counted += extra;
      }
      pl.totalMarks += counted;
      return counted;
    }
    function winner() {
      if (variant === 'mpr') return rounds >= 10 ? 0 : null;
      if (P.length === 1) return allClosed(0) ? 0 : null;
      for (const p of [0, 1]) {
        if (!allClosed(p)) continue;
        const o = other(p);
        if (variant === 'noscore') return p;
        if (variant === 'cut' ? P[p].pts <= P[o].pts : P[p].pts >= P[o].pts) return p;
      }
      return null;
    }
    const snap = () => JSON.stringify({ P, cur, darts, rounds });

    function dart(n, m) {
      if (phase !== 'play' || busy || P[cur].cpu) return;
      if (n === B && m === 3) m = 2;
      hist.push(snap());
      const got = applyDart(cur, n, n == null ? 0 : m);
      darts.push({ n, m: n == null ? 0 : m, got });
      sound.play(n == null ? 'miss' : got >= 3 ? 'record' : 'hit');
      mult = 1;
      if (winner() != null) return endVisit();
      if (darts.length >= 3) return endVisit();
      render();
    }
    function endVisit() {
      const pl = P[cur];
      pl.visits.push(darts.reduce((a, d) => a + d.got, 0));
      if (cur === 0) rounds++;
      darts = [];
      const w = winner();
      if (w != null) return finish(w);
      if (P.length > 1) cur = other(cur);
      render();
      if (P[cur].cpu) cpuTurn();
    }
    function undo() {
      const sn = hist.pop(); if (!sn) return;
      ({ P, cur, darts, rounds } = JSON.parse(sn)); render();
    }

    // ---- Computer ----
    function cpuTarget(p) {
      const o = other(p), me = P[p], op = P[o];
      if (variant !== 'noscore' && variant !== 'cut') {
        const scoreOn = nums.find(n => closed(p, n) && !closed(o, n));
        if (me.pts <= op.pts) { const open = nums.find(n => !closed(p, n)); if (open != null) return open; }
        if (scoreOn != null && me.pts <= op.pts + 40) return scoreOn;
      }
      const open = nums.find(n => !closed(p, n));
      return open ?? nums.find(n => !closed(o, n)) ?? nums[0];
    }
    function cpuDart(p) {
      const m = mprOf(P[p].cpu) / 3; // erwartete Marks pro Dart
      const t = cpuTarget(p), r = Math.random();
      if (t === B) { const be = 0.1 * m, bu = 0.42 * m; return r < be ? [B, 2] : r < be + bu ? [B, 1] : [null, 0]; }
      const pt = Math.min(0.55, 0.2 * m + 0.02), pd = 0.05 * m, ps = Math.min(0.9 - pt - pd, 0.45 * m + 0.05);
      return r < pt ? [t, 3] : r < pt + pd ? [t, 2] : r < pt + pd + ps ? [t, 1] : [null, 0];
    }
    function cpuTurn() {
      busy = true;
      let k = 0;
      const step = () => {
        if (phase !== 'play') { busy = false; return; }
        const [n, m] = cpuDart(cur);
        const got = applyDart(cur, n, m);
        darts.push({ n, m, got });
        render();
        k++;
        if (winner() != null || k >= 3) { setTimeout(() => { busy = false; endVisit(); }, 650); return; }
        setTimeout(step, 520);
      };
      setTimeout(step, 600);
    }

    const markGlyph = m => h('span', { class: `cr-mark m${Math.min(3, m)}` }, m >= 3 ? 'Ⓧ' : m === 2 ? '╳' : m === 1 ? '╱' : '');
    function render() {
      const p = P[cur];
      const mprNow = pl => (pl.darts ? Math.round((pl.totalMarks / pl.darts) * 3 * 100) / 100 : 0);
      const table = h('div', { class: `cr-table${P.length > 1 ? ' two' : ''}` },
        h('div', { class: 'cr-row head' },
          h('div', { class: `cr-p${cur === 0 ? ' on' : ''}` }, h('b', {}, P[0].name), variant === 'mpr' || variant === 'noscore' || P.length === 1 ? h('small', {}, `${String(mprNow(P[0])).replace('.', ',')} MPR`) : h('span', { class: 'cr-pts' }, P[0].pts)),
          h('div', { class: 'cr-n' }, ''),
          P[1] ? h('div', { class: `cr-p${cur === 1 ? ' on' : ''}` }, h('b', {}, '🤖 ', cpuLabel(P[1].cpu).replace(/ \(.+/, '')), variant === 'noscore' ? h('small', {}, `${String(mprNow(P[1])).replace('.', ',')} MPR`) : h('span', { class: 'cr-pts' }, P[1].pts)) : null),
        variant === 'mpr' ? null : nums.map(n => h('div', { class: `cr-row${P.every((_, i) => closed(i, n)) ? ' dead' : ''}` },
          h('div', { class: 'cr-cell' }, markGlyph(P[0].marks[n])),
          h('div', { class: 'cr-n' }, nm(n)),
          P[1] ? h('div', { class: 'cr-cell' }, markGlyph(P[1].marks[n])) : null)));
      const multBtn = (m, l) => h('button', { class: `${mult === m ? 'on' : ''} m-${l[0]}`, 'data-key': l[0].toLowerCase(), 'data-snd': 'none', onClick: () => { mult = mult === m ? 1 : m; render(); } }, l);
      const pad = h('div', { class: 'cr-pad' },
        h('div', { class: 'fp-mult' }, multBtn(2, 'Double'), multBtn(3, 'Triple')),
        h('div', { class: `cr-nums n${nums.length}` },
          nums.map(n => h('button', { class: `${closed(cur, n) && (P.length === 1 || closed(other(cur), n)) && variant !== 'mpr' ? 'done' : ''}`, 'data-snd': 'tap', disabled: busy || !!p.cpu, onClick: () => dart(n, mult) }, nm(n))),
          h('button', { class: 'miss', 'data-key': '0', 'data-snd': 'none', disabled: busy || !!p.cpu, onClick: () => dart(null, 0) }, 'Miss')));
      root.replaceChildren(h('div', { class: `game cricket${p.cpu ? ' cpu-turn' : ''}` },
        h('div', { class: 'stage', style: { gap: '8px', justifyContent: 'flex-start' } },
          h('div', { class: 'label' }, variant === 'mpr' ? `Aufnahme ${Math.min(10, rounds + 1)} / 10` : `${CR_VARIANTS[variant].label} · Runde ${rounds + 1}`),
          variant === 'mpr' ? h('div', { class: 'big medium leek' }, String(mprNow(P[0])).replace('.', ',')) : table,
          h('div', { class: 'cr-visit' }, [0, 1, 2].map(k => { const d = darts[k]; return h('span', { class: d ? (d.n == null ? 'miss' : 'hit') : '' }, d ? (d.n == null ? '–' : `${d.m === 3 ? 'T' : d.m === 2 ? 'D' : ''}${nm(d.n)}`) : '·'); })),
          p.cpu ? h('p', { class: 'muted small-text' }, 'Der Computer wirft …') : null),
        h('div', { class: 'controls' }, pad,
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length || busy, onClick: undo }, icon('undo'), 'Undo'),
            h('button', { 'data-key': 'Enter', class: 'btn ghost small', disabled: busy || !!p.cpu || !darts.length, onClick: () => { while (darts.length < 3) { P[cur].darts++; darts.push({ n: null, m: 0, got: 0 }); } endVisit(); } }, 'Aufnahme fertig')))));
    }

    function finish(w) {
      phase = 'result';
      const me = P[0];
      const won = P.length === 1 || w === 0;
      sound.play(won ? 'finish' : 'miss');
      if (won && P.length > 1) confetti();
      const mpr = me.darts ? Math.round((me.totalMarks / me.darts) * 3 * 100) / 100 : 0;
      const durationMs = Date.now() - startedAt;
      const run = { id: uid(), date: Date.now(), variant, opp: P.length > 1 ? 'cpu' : 'solo', cpu: P[1]?.cpu ?? null, won, mpr, darts: me.darts, marks: me.totalMarks, pts: me.pts, oppPts: P[1]?.pts ?? null, visits: me.visits, durationMs };
      const prev = store.list('cricketRuns');
      store.log('cricketRuns', run);
      const bestMpr = Math.max(0, ...prev.map(r => r.mpr));
      const vMarks = me.visits;
      const dist = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => vMarks.filter(v => v === k).length);
      resultScreen(root, {
        kicker: P.length > 1 ? (won ? `Sieg gegen ${cpuLabel(P[1].cpu)}` : `Niederlage gegen ${cpuLabel(P[1].cpu)}`) : `${CR_VARIANTS[variant].label} · solo`,
        value: mpr, dec: 2, unit: 'Marks pro Runde (MPR)', bad: !won,
        record: prev.length && mpr > bestMpr, best: prev.length ? String(bestMpr).replace('.', ',') : null,
        kpis: [['Darts', me.darts], ['Marks', me.totalMarks], ...(P.length > 1 && variant !== 'noscore' ? [['Punkte', `${me.pts} : ${P[1].pts}`]] : []), ['5+ Marks', vMarks.filter(v => v >= 5).length], ['Zeit', fmtDuration(durationMs)]],
        extra: [
          card('Marks pro Aufnahme', bars(dist.map((c, k) => ({ label: `${k} M`, v: c, txt: c })).filter(x => x.v), {})),
          prev.length ? card('MPR-Verlauf', spark([...prev.slice(-11).map(r => r.mpr), mpr], { w: 300, hgt: 60 })) : null,
        ],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ variant, mpr, won, darts: me.darts, cpu: P[1]?.cpu ?? null }),
      });
    }

    ctx.onKey(e => {
      if (phase !== 'play') return;
      const k = e.key;
      if (/^[1-9]$/.test(k)) { /* Ziffern: 1 = höchste Zahl … */ const n = nums[Number(k) - 1]; if (n != null) dart(n, mult); }
    });
    ctx.leek ? start() : setup();
    return () => { phase = 'gone'; };
  },
  summary(d) { return { value: `${String(d.mpr).replace('.', ',')} MPR`, note: `${CR_VARIANTS[d.variant]?.label || 'Cricket'}${d.cpu ? ` · ${d.won ? 'Sieg' : 'Niederlage'} vs ${cpuLabel(d.cpu)}` : ''}`, bad: d.cpu ? !d.won : null, badTag: 'verloren' }; },
};
