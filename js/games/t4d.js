// Triple for Double: Start bei 90. Pro Zahl 3 Aufnahmen (9 Darts) zum Checken.
// Gecheckt → +1. Nicht gecheckt → −1, aber nie unter 90. Spielende: Zeit, Anzahl Versuche oder Check-Ziel.
import { h, icon, Countdown, fmtClock, fmtDuration, pct } from '../ui.js';
import { sound } from '../sound.js';
import { store, uid } from '../store.js';
import { checkoutPath, BOGEYS } from '../checkouts.js';
import { resultScreen } from '../dash.js';
import { endModeSetup, endLabel } from './score65.js';

const START = 90;
const ok = n => n <= 170 && !BOGEYS.has(n);
const up = n => { let v = n + 1; while (!ok(v) && v < 170) v++; return ok(v) ? v : n; };
const down = n => { let v = Math.max(START, n - 1); while (!ok(v) && v > START) v--; return v; };

export default {
  id: 't4d',
  name: 'Triple for Double',
  short: 'Ab 90 checken – 3 Aufnahmen pro Zahl, geschafft +1, sonst −1.',
  tracked: true,
  info: {
    lines: [
      'Du startest bei 90 und hast 3 Aufnahmen (9 Darts), um die Zahl auszuchecken.',
      'Gecheckt: weiter mit der nächsten Zahl (+1). Nach 3 Aufnahmen nicht gecheckt: 1 zurück – aber nie unter 90.',
      'Nach jeder Aufnahme tippen: gecheckt (Enter) oder nicht (Leertaste).',
      'Spielende wählbar: auf Zeit, nach fester Anzahl Versuche oder bis zu einem Check-Ziel. Es geht um Routine im 90er-Bereich und darüber.',
    ],
    steps: [
      { hl: ['T20', 'D15'], cap: '90 = T20 · D15', darts: [['T20', true], ['D15', true]] },
      { hl: ['T17', 'D20'], cap: '91 = T17 · D20', darts: [['T17', true], ['D20', true]] },
      { hl: ['T20', 'D16'], cap: '92 = T20 · D16', darts: [['S20', true], ['T20', false], ['S12', false]] },
    ],
  },
  mount(root, ctx) {
    let cfg = { mode: ctx.settings.t4dMode ?? 'time', minutes: ctx.settings.t4dMin ?? 10, count: ctx.settings.t4dCount ?? 20, hits: ctx.settings.t4dHits ?? 10 };
    let n, visit, log, tries, startedAt, timer = null, phase = 'setup';
    function setup() {
      phase = 'setup';
      root.replaceChildren(h('div', { class: 'game' },
        h('div', { class: 'stage' }, h('div', { class: 'card setup-card' }, ...endModeSetup({ ...cfg, countLabel: 'Versuche', hitLabel: 'Gecheckt', counts: [10, 20, 30, 50], hitOpts: [5, 10, 15, 20] }, v => { cfg = { ...v }; }))),
        h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: start }, 'Start bei 90'))));
    }
    function start() {
      if (!ctx.leek) store.saveSettings({ ...store.settings, t4dMode: cfg.mode, t4dMin: cfg.minutes, t4dCount: cfg.count, t4dHits: cfg.hits });
      phase = 'play'; n = START; visit = 0; log = []; tries = []; startedAt = Date.now();
      timer?.stop();
      if (cfg.mode === 'time') { timer = new Countdown(cfg.minutes * 60000, { onTick: paintClock, onEnd: () => finish() }); timer.start(); }
      render();
    }
    const clock = h('div', { class: 'pm-clock' });
    const paintClock = () => { if (!timer) return; clock.textContent = fmtClock(timer.left); clock.classList.toggle('warn', timer.left < 30000); };
    // log: jede Aufnahme { n, visit, hit, prevVisit } – tries: abgeschlossene Versuche { n, ok, visits }
    function turn(hit) {
      if (phase !== 'play') return;
      log.push({ n, visit, hit });
      if (hit) { tries.push({ n, ok: true, visits: visit + 1 }); sound.play('hit'); n = up(n); visit = 0; }
      else if (visit >= 2) { tries.push({ n, ok: false, visits: 3 }); sound.play('miss'); n = down(n); visit = 0; }
      else { visit++; sound.play('tap'); }
      const checks = tries.filter(t => t.ok).length;
      if (cfg.mode === 'count' && tries.length >= cfg.count) return finish();
      if (cfg.mode === 'hits' && checks >= cfg.hits) return finish();
      render();
    }
    function undo() {
      const l = log.pop(); if (!l) return;
      if (l.hit || l.visit >= 2) tries.pop();
      n = l.n; visit = l.visit; render();
    }
    function render() {
      const checks = tries.filter(t => t.ok).length;
      const best = Math.max(START, ...tries.filter(t => t.ok).map(t => t.n));
      const prog = cfg.mode === 'count' ? tries.length / cfg.count : cfg.mode === 'hits' ? checks / cfg.hits : null;
      paintClock();
      root.replaceChildren(h('div', { class: 'game pm-game fit-screen' },
        h('div', { class: 'stage' },
          cfg.mode === 'time' ? clock : h('div', { class: 'pm-goal' }, h('span', {}, cfg.mode === 'count' ? `Versuch ${Math.min(tries.length + 1, cfg.count)} von ${cfg.count}` : `${checks} von ${cfg.hits} gecheckt`), h('div', { class: 'progress' }, h('i', { style: { width: `${Math.min(100, prog * 100)}%` } }))),
          h('div', { class: 'label' }, 'Checke'),
          h('div', { class: 'big pm-num' }, n),
          h('div', { class: 'pm-path' }, checkoutPath(n) || ''),
          h('div', { class: 'dbl-visit' }, [0, 1, 2].map(k => h('div', { class: `dv${k === visit ? ' cur' : k < visit ? ' miss' : ''}` }, h('small', {}, `Aufnahme ${k + 1}`), h('b', {}, k < visit ? '✕' : k === visit ? '•' : '')))),
          h('div', { class: 'statline' },
            h('div', { class: 'stat' }, h('b', {}, best), h('span', {}, 'Höchste')),
            h('div', { class: 'stat green' }, h('b', {}, `${checks}/${tries.length}`), h('span', {}, 'Gecheckt')),
            h('div', { class: 'stat' }, h('b', {}, `${pct(checks, tries.length)}%`), h('span', {}, 'Quote')))),
        h('div', { class: 'controls' },
          h('div', { class: 'pm-btns' },
            h('button', { 'data-key': 'Space', class: 'btn fail pm-btn txt', 'data-snd': 'none', onClick: () => turn(false) }, h('small', {}, visit >= 2 ? 'Letzte Aufnahme' : `Aufnahme ${visit + 1} von 3`), h('b', {}, visit >= 2 ? 'Nicht gecheckt −1' : 'Nicht gecheckt')),
            h('button', { 'data-key': 'Enter', class: 'btn check pm-btn', 'data-snd': 'none', onClick: () => turn(true) }, h('small', {}, 'Gecheckt'), h('b', {}, '+1'))),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !log.length, onClick: undo }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', disabled: !log.length, onClick: () => finish() }, 'Beenden')))));
    }
    function finish() {
      if (phase !== 'play') return;
      phase = 'result'; timer?.stop();
      const durationMs = Date.now() - startedAt;
      const checks = tries.filter(t => t.ok).length;
      const best = Math.max(START, ...tries.filter(t => t.ok).map(t => t.n + 1));
      const byVisit = [1, 2, 3].map(k => tries.filter(t => t.ok && t.visits === k).length);
      const perNumber = {};
      for (const t of tries) { const x = perNumber[t.n] || (perNumber[t.n] = [0, 0]); x[0]++; if (t.ok) x[1]++; }
      const run = { id: uid(), date: Date.now(), ...cfg, end: n, best, checks, tries: tries.length, visits: log.length, quote: pct(checks, tries.length), byVisit, perNumber, durationMs };
      const prev = store.list('t4dRuns');
      store.log('t4dRuns', run);
      const bestPrev = prev.length ? Math.max(...prev.map(r => r.best)) : null;
      sound.play(bestPrev != null && best > bestPrev ? 'record' : 'finish');
      resultScreen(root, {
        kicker: `Triple for Double · ${endLabel(cfg, 'Versuche', 'gecheckt')}`,
        value: best, unit: 'erreicht (Start 90)',
        record: bestPrev != null && best > bestPrev, best: bestPrev,
        rings: [[run.quote, 'Check-Quote'], [pct(byVisit[0], checks), '1. Aufnahme']],
        kpis: [['Gecheckt', `${checks}/${tries.length}`], ['in Aufn. 1·2·3', byVisit.join('·')], ['Endstand', n], ['Zeit', fmtDuration(durationMs)]],
        onAgain: ctx.leek ? start : setup,
        onDone: () => ctx.finish({ mode: cfg.mode, best, end: n, checks, tries: tries.length, quote: run.quote, byVisit }),
      });
    }
    ctx.onKey(() => {});
    ctx.leek ? start() : setup();
  },
  summary(d) { return { value: `bis ${d.best}`, note: `${d.checks}/${d.tries} gecheckt · ${d.quote}%`, bad: null }; },
};
