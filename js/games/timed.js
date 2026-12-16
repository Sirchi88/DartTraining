// Baustein für reine Timer-Spiele (Warm-up, 20-Switch): großer Ring-Timer.
// Im Programm läuft die Zeit sofort los. Ab 30 Sekunden wird die Uhr rot (kurzer Signalton).
import { h, Countdown, fmtClock, segmented } from '../ui.js';
import { sound } from '../sound.js';

const WARN = 30000;
const R = 46, C = 2 * Math.PI * R;

export function ringTimer() {
  const time = h('div', { class: 'rt-time' });
  const sub = h('div', { class: 'rt-sub' });
  const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  arc.setAttribute('class', 'rt-arc'); arc.setAttribute('r', R); arc.setAttribute('cx', 50); arc.setAttribute('cy', 50);
  arc.setAttribute('stroke-dasharray', C.toFixed(2));
  const svg = h('div', { class: 'rt-svg', html: `<svg viewBox="0 0 100 100"><circle class="rt-track" r="${R}" cx="50" cy="50"/></svg>` });
  svg.firstChild.append(arc);
  const el = h('div', { class: 'ring-timer' }, svg, h('div', { class: 'rt-center' }, time, sub));
  return {
    el,
    set(left, total, { paused = false, done = false, label = '' } = {}) {
      time.textContent = fmtClock(left);
      sub.textContent = label;
      arc.setAttribute('stroke-dashoffset', (C * (1 - left / total)).toFixed(2));
      el.classList.toggle('last', left <= WARN && left > 0);
      el.classList.toggle('paused', paused);
      el.classList.toggle('done', done);
    },
  };
}

export function timedGame({ id, name, short, settingKey, title, renderHint, info, options = [3, 5] }) {
  return {
    id, name, short, info, tracked: false,
    mount(root, ctx) {
      let minutes = ctx.settings[settingKey];
      let started = false, ended = false;
      const ring = ringTimer();
      const paint = (left = timer.left, extra = {}) => ring.set(left, minutes * 60000, { paused: started && !timer.running && !ended, label: ended ? 'Zeit um!' : started && !timer.running ? 'Pausiert' : '', ...extra });
      const chooser = h('div', { class: 'chooser' }, segmented(options.map(m => [m, `${m} Min`]), minutes, v => {
        minutes = v; timer.stop(); timer = makeTimer(); paint(minutes * 60000);
      }));
      const mainBtn = h('button', { 'data-key': 'Enter Space', class: 'btn huge primary', 'data-snd': 'none', onClick: () => main() }, 'Start');
      const nextBtn = h('button', { class: 'btn huge ghost', onClick: () => ctx.finish({ minutes, completed: ended }) }, 'Überspringen');

      const makeTimer = () => new Countdown(minutes * 60000, {
        warnAt: WARN,
        onTick: left => paint(left),
        onEnd: () => {
          ended = true; paint(0, { done: true });
          mainBtn.textContent = 'Weiter'; mainBtn.className = 'btn huge primary';
          nextBtn.hidden = true;
        },
      });
      let timer = makeTimer();
      if (ctx.leek) chooser.hidden = true;

      function main() {
        if (ended) { sound.play('tap'); return ctx.finish({ minutes, completed: true }); }
        if (!started) {
          sound.play('start');
          started = true; chooser.hidden = true; nextBtn.textContent = ctx.leek ? 'Weiter' : 'Beenden';
          timer.start(); mainBtn.textContent = 'Pause'; mainBtn.className = 'btn huge ghost';
          return;
        }
        sound.play('tap');
        timer.toggle();
        mainBtn.textContent = timer.running ? 'Pause' : 'Fortsetzen';
        mainBtn.className = `btn huge ${timer.running ? 'ghost' : 'primary'}`;
        paint();
      }

      ctx.onKey(() => {});
      root.append(h('div', { class: `game timed-game t-${id}` },
        h('div', { class: 'stage' }, h('div', { class: 'label' }, title), ring.el, renderHint(), chooser),
        h('div', { class: 'controls' }, h('div', { class: 'btn-row' }, mainBtn, nextBtn))));
      paint(minutes * 60000);
      // Im Trainingsprogramm läuft die Zeit direkt los (nach der Intro-Einblendung)
      let auto = null;
      if (ctx.leek) auto = setTimeout(() => { if (!started) main(); }, 2600);
      return () => { clearTimeout(auto); timer.stop(); };
    },
    summary() {
      return { value: 'absolviert ✓', bad: null };
    },
  };
}
