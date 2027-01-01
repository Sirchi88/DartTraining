// Kleine UI-Helfer ohne Framework.
import { sound } from './sound.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const svg = (path, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${path}</svg>`;
export const ICONS = {
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
  pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  stats: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  close: svg('<path d="M18 6 6 18M6 6l12 12"/>', 'class="ic-close"'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  up: svg('<path d="M18 15l-6-6-6 6"/>'),
  down: svg('<path d="M6 9l6 6 6-6"/>'),
  grip: svg('<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>', 'stroke-width="3.2"'),
  info: svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-5M12 8h.01"/>', 'stroke-width="2.4"'),
  sliders: svg('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
  dart: svg('<path d="M3 21l7.5-7.5"/><path d="M14 4l6 6-4.5 1.5L12.5 8.5 14 4z"/><path d="M10.5 13.5l2-5 3 3-5 2z"/><path d="M3 21l2.5-1 .5-2-2 .5z"/>'),
  heart: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>'),
  chart: svg('<path d="M3 3v18h18"/><path d="m7 15 4-5 3 3 6-7"/>'),
  learn: svg('<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2.5 9 2.5 12 0v-5"/><path d="M22 10v6"/>'),
  targetLine: svg('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M19 5l-5.5 5.5M19 5h-3M19 5v3"/>'),
  play: svg('<path d="M6 4l14 8-14 8z"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  target: `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#D7262B"/><circle cx="50" cy="50" r="36" fill="#F3EEDC"/><circle cx="50" cy="50" r="24" fill="#D7262B"/><circle cx="50" cy="50" r="12" fill="#F3EEDC"/></svg>`,
};
// Einheitliche Linien-Icons für Spiele/Programme (Glyph-Schreibweise: '@name')
Object.assign(ICONS, {
  flame: svg('<path d="M12 22c4 0 7-2.8 7-6.8 0-3-1.8-5.2-3.6-7-.4 2-1.4 3.2-2.6 3.6.6-3.4-.6-6.6-3.3-8.8 0 3.4-2.2 5.6-3.8 7.6A7.5 7.5 0 0 0 5 15.2C5 19.2 8 22 12 22z"/>'),
  clockRun: svg('<path d="M12 3a9 9 0 1 1-8.5 6"/><path d="M3 3.5V9h5.5"/><path d="M12 7.5V12l3 2"/>'),
  swap: svg('<path d="M4 8h15l-4-4"/><path d="M20 16H5l4 4"/>'),
  checkTarget: svg('<circle cx="11" cy="13" r="8.5"/><circle cx="11" cy="13" r="3.5"/><path d="m14.5 5 2.5 2.5L22 2.5"/>'),
  wrench: svg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>'),
  ball: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.6 2.6-1.4 4.2H9.8L8.4 10.1z"/><path d="M12 3v4.5M15.6 10.1l4.9-1.6M14.2 14.3l3 4.1M9.8 14.3l-3 4.1M8.4 10.1 3.5 8.5"/>'),
  star: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'),
  clockwise: svg('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20.5 3.5v4h-4"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>'),
  dblRing: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="M12 3a9 9 0 0 1 6.4 2.6L16.2 7.8A6 6 0 0 0 12 6z" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>'),
  pulse: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/><path d="M3.5 11.5h4.5l1.5-2.5 3 5 1.5-2.5h6"/>'),
  updown: svg('<path d="M8 21V3M4 7l4-4 4 4"/><path d="M16 3v18M12 17l4 4 4-4"/>'),
  stepDown: svg('<path d="M3 5h6a4 4 0 0 1 4 4v1a4 4 0 0 0 4 4h0"/><path d="M17 9v10"/><path d="m13 15 4 4 4-4"/>'),
  bulb: svg('<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/>'),
  mic: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>'),
  leaf: svg('<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6C9.5 14.5 12 13 13 12"/>'),
  lock: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>', 'stroke-width="2.6"'),
  calendar: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  question: svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  duel: svg('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4M7 17l-3 3M3 19l2 2"/>'),
  cricket: svg('<path d="M4 5l5 5M9 5l-5 5"/><path d="M15 5l5 5M20 5l-5 5"/><circle cx="6.5" cy="17" r="3.5"/><path d="M4 17l5 0M17.5 13.5v7M14 17h7"/>'),
  pressure: svg('<path d="M12 21a9 9 0 1 1 9-9"/><path d="M12 12l5-5"/><path d="M16 21h5M18.5 18.5v5"/><circle cx="12" cy="12" r="1.5"/>'),
  clover: svg('<path d="M12 12c-3-1-5-3-5-5.5A2.5 2.5 0 0 1 12 5a2.5 2.5 0 0 1 5 1.5C17 9 15 11 12 12z"/><path d="M12 12c1 3 3 5 5.5 5A2.5 2.5 0 0 0 19 12a2.5 2.5 0 0 0-1.5-5"/><path d="M12 12c-1 3-3 5-5.5 5A2.5 2.5 0 0 1 5 12a2.5 2.5 0 0 1 1.5-5"/><path d="M12 12l1 9"/>'),
  bullseye: svg('<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>'),
  gauge: svg('<path d="M3.5 17a9 9 0 1 1 17 0"/><path d="M12 13l4.5-5"/><circle cx="12" cy="13.5" r="1.5"/><path d="M6 17h12"/>'),
  academy: svg('<path d="M12 3 2 8l10 5 10-5-10-5z"/><path d="M6 10.5V16c3.5 2.5 8.5 2.5 12 0v-5.5"/><path d="M12 13v8"/><circle cx="12" cy="21" r=".5"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'),
  phone: svg('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  share: svg('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
  trophy: svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/>'),
  more: svg('<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>'),
  lasso: svg('<ellipse cx="12" cy="8" rx="8" ry="4.5"/><path d="M7 11.5c-1 2-1 4 1 5.5 1.5 1.2 1 3-.5 4"/>'),
  mix: svg('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
});
export const glyphNode = (g, cls = '') => {
  const str = String(g ?? '');
  return str.startsWith('@') && ICONS[str.slice(1)]
    ? h('span', { class: `glyph-ic ${cls}`, html: ICONS[str.slice(1)], 'aria-hidden': 'true' })
    : h('span', { class: cls, 'aria-hidden': 'true' }, str);
};
export const icon = name => h('span', { html: ICONS[name], style: { display: 'contents' } });

export function iconBtn(name, label, onClick) {
  return h('button', { class: `icon-btn ib-${name}`, 'aria-label': label, title: label, onClick, html: ICONS[name], 'data-key': name === 'back' ? 'Escape' : null });
}

export function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function fmtDuration(ms) {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60), sec = s % 60;
  if (m >= 60) return `${Math.floor(m / 60)} h ${m % 60} min`;
  return m ? `${m} min ${String(sec).padStart(2, '0')} s` : `${sec} s`;
}
export function fmtDate(ts, withTime = true) {
  const d = new Date(ts);
  const date = d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return withTime ? `${date}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : date;
}
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export function confirmDialog({ title, text, ok = 'OK', cancel = 'Abbrechen', danger = false }) {
  return new Promise(resolve => {
    const root = document.getElementById('modal-root');
    const close = v => { back.remove(); resolve(v); };
    const okBtn = h('button', { 'data-key': 'Enter', class: `btn ${danger ? 'fail' : 'primary'}`, onClick: () => close(true) }, ok);
    const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) close(false); } },
      h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
        h('h3', {}, title),
        text ? h('p', {}, text) : null,
        h('div', { class: 'btn-row' }, h('button', { 'data-key': 'Escape', class: 'btn ghost', onClick: () => close(false) }, cancel), okBtn)));
    root.append(back);
    okBtn.focus();
  });
}

// Auswahl-Dialog mit mehreren Knöpfen: options = [[wert, beschriftung, klasse]] – X/Hintergrund = null
export function choiceDialog({ title, text = '', options }) {
  return new Promise(resolve => {
    const root = document.getElementById('modal-root');
    const close = v => { back.remove(); resolve(v); };
    const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) close(null); } },
      h('div', { class: 'modal choice-modal', role: 'dialog', 'aria-modal': 'true' },
        h('h3', {}, title), text ? h('p', {}, text) : null,
        h('div', { class: 'choice-col' }, options.map(([v, l, cls], i) => h('button', { class: `btn ${cls || 'ghost'}`, 'data-key': v === null ? 'Escape' : i === 0 ? 'Enter' : null, onClick: () => close(v) }, l)))));
    root.append(back);
  });
}
export function toast(msg) {
  const t = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 2200);
}

// Präziser Countdown mit Pause. Spielt leisen Ton zu Beginn der letzten Minute und am Ende.
export class Countdown {
  static live = new Set(); // laufende/pausierte Countdowns → Spiel ist "auf Zeit"
  constructor(ms, { onTick, onEnd, sounds = true, warnAt = 30000 } = {}) {
    this.total = ms; this.left = ms; this.running = false;
    this.onTick = onTick; this.onEnd = onEnd; this.iv = null;
    this.sounds = sounds; this.warnAt = warnAt; this.warned = ms <= warnAt;
  }
  start() {
    if (this.running || this.left <= 0) return;
    this.running = true; this.last = performance.now(); Countdown.live.add(this);
    this.iv = setInterval(() => this._tick(), 200);
    this.onTick?.(this.left);
  }
  pause() { if (!this.running) return; this._tick(); this.running = false; clearInterval(this.iv); this.onTick?.(this.left); }
  toggle() { this.running ? this.pause() : this.start(); }
  stop() { this.running = false; clearInterval(this.iv); Countdown.live.delete(this); }
  _tick() {
    const now = performance.now();
    this.left -= now - this.last; this.last = now;
    if (!this.warned && this.left <= this.warnAt) { this.warned = true; if (this.sounds) sound.play('warn'); }
    if (this.left <= 0) { this.left = 0; this.stop(); if (this.sounds) sound.play('end'); this.onTick?.(0); this.onEnd?.(); return; }
    this.onTick?.(this.left);
  }
}

// Einfache Segmented-Control
export function segmented(options, value, onChange) {
  const wrap = h('div', { class: 'seg', role: 'group' });
  const render = () => {
    wrap.replaceChildren(...options.map(([v, label]) =>
      h('button', { class: v === value ? 'on' : '', 'aria-pressed': String(v === value), onClick: () => { value = v; render(); onChange(v); } }, label)));
  };
  render();
  return wrap;
}

export function stepper(value, { min, max, step = 1 }, onChange) {
  const input = h('input', { type: 'number', inputmode: 'numeric', min, max, step, value });
  const set = v => {
    v = Math.min(max, Math.max(min, Math.round(Number(v) || min)));
    input.value = v; onChange(v);
  };
  input.addEventListener('change', () => set(input.value));
  return h('div', { class: 'stepper' },
    h('button', { 'aria-label': 'weniger', onClick: () => set(Number(input.value) - step) }, '−'),
    input,
    h('button', { 'aria-label': 'mehr', onClick: () => set(Number(input.value) + step) }, '+'));
}

export function toggleSwitch(on, onChange, label) {
  const b = h('button', { class: `toggle${on ? ' on' : ''}`, role: 'switch', 'aria-checked': String(on), 'aria-label': label });
  b.addEventListener('click', () => { on = !on; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); onChange(on); });
  return b;
}

export function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const a = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Schwebendes Verschieben: Element hebt sich ab, die anderen rutschen live zur Seite
export function dragLift(list, item, handle, i, onDrop) {
  let lpT = null;
  const begin = e => {
    e.preventDefault();
    try { item.setPointerCapture(e.pointerId); } catch {}
    const kids = [...list.children];
    const rects = kids.map(el => el.getBoundingClientRect());
    const gap = kids.length > 1 ? rects[1].top - rects[0].bottom : 8;
    const hgt = rects[i].height + gap;
    const startY = e.clientY; let to = i;
    navigator.vibrate?.(12);
    item.classList.add('dragging', 'lifted');
    list.classList.add('drag-on');
    kids.forEach(k => { if (k !== item) k.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; });
    const onMove = ev => {
      const dy = Math.max(rects[0].top - rects[i].top, Math.min(rects.at(-1).top - rects[i].top, ev.clientY - startY));
      item.style.transform = `translateY(${dy}px) scale(1.035) rotate(-.6deg)`;
      const mid = rects[i].top + rects[i].height / 2 + dy;
      to = rects.findIndex(r => mid < r.bottom); if (to === -1) to = rects.length - 1;
      kids.forEach((k, j) => {
        if (k === item) return;
        const shift = i < to && j > i && j <= to ? -hgt : i > to && j < i && j >= to ? hgt : 0;
        k.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };
    const onUp = () => {
      item.removeEventListener('pointermove', onMove); item.removeEventListener('pointerup', onUp); item.removeEventListener('pointercancel', onUp);
      const dyTo = rects[to].top - rects[i].top;
      item.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
      item.style.transform = `translateY(${dyTo}px)`;
      item.classList.remove('lifted');
      setTimeout(() => {
        kids.forEach(k => { k.style.transition = ''; k.style.transform = ''; });
        item.classList.remove('dragging'); list.classList.remove('drag-on');
        if (to !== i) onDrop(to);
      }, 200);
    };
    item.addEventListener('pointermove', onMove); item.addEventListener('pointerup', onUp); item.addEventListener('pointercancel', onUp);
  };
  handle.addEventListener('pointerdown', begin);
  handle.style.touchAction = 'none';
  // Lange drücken auf das ganze Element startet ebenfalls das Verschieben
  item.addEventListener('pointerdown', e => {
    if (e.target.closest('button, .handle')) return;
    const sx = e.clientX, sy = e.clientY;
    const mv = ev => { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) cancel(); };
    const cancel = () => { clearTimeout(lpT); item.removeEventListener('pointermove', mv); item.removeEventListener('pointerup', cancel); };
    item.addEventListener('pointermove', mv); item.addEventListener('pointerup', cancel);
    lpT = setTimeout(() => { cancel(); if (!item.classList.contains('sw-moving')) begin(e); }, 380);
  });
}

// Wisch-Aktionen: nach links wischen → Buttons (z. B. Löschen) erscheinen; ganz durchwischen = erste Aktion
export function swipeRow(content, actions) {
  const wrap = h('div', { class: 'sw-wrap' }, content);
  swipeRow.attach(content, actions, wrap);
  return wrap;
}
swipeRow.attach = (front, actions, wrap = null) => {
  if (!wrap) { wrap = h('div', { class: 'sw-wrap inline' }); front.replaceWith?.(wrap); }
  const acts = h('div', { class: 'sw-acts' }, actions.map(a => h('button', { class: `sw-act ${a.cls || ''}`, onClick: e => { e.stopPropagation(); close(); a.onClick(); } },
    a.icon && ICONS[a.icon] ? h('span', { class: 'sw-ic', html: ICONS[a.icon] }) : null, h('small', {}, a.label))));
  if (!wrap.contains(front)) wrap.append(front);
  wrap.prepend(acts);
  front.classList.add('sw-front');
  const W = () => acts.offsetWidth || 84 * actions.length;
  let x = 0, open = false;
  const set = (v, anim = true) => { x = v; front.style.transition = anim ? 'transform .25s cubic-bezier(.2,.8,.2,1)' : 'none'; front.style.transform = v ? `translateX(${v}px)` : ''; acts.style.opacity = v ? Math.min(1, -v / 40) : 0; };
  const close = () => { open = false; set(0); };
  front.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const sx = e.clientX, sy = e.clientY, base = x; let mode = null;
    const mv = ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!mode) { if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.3) { mode = 'x'; front.classList.add('sw-moving'); try { front.setPointerCapture(ev.pointerId); } catch {} document.querySelectorAll('.sw-front').forEach(f => f !== front && f._swClose?.()); } else if (Math.abs(dy) > 10) { mode = 'y'; return end(); } else return; }
      let v = Math.min(0, base + dx);
      const full = wrap.offsetWidth * .72;
      if (v < -W()) v = -W() + (v + W()) * .55;
      set(v, false);
      wrap.classList.toggle('sw-full', -v > full);
    };
    const end = () => {
      front.removeEventListener('pointermove', mv); front.removeEventListener('pointerup', up); front.removeEventListener('pointercancel', up);
    };
    const up = () => {
      end();
      if (mode !== 'x') return;
      front._swJust = true; setTimeout(() => { front.classList.remove('sw-moving'); front._swJust = false; }, 60);
      if (wrap.classList.contains('sw-full')) { wrap.classList.remove('sw-full'); close(); actions[0].onClick(); return; }
      if (-x > W() / 2) { open = true; set(-W()); } else close();
    };
    front.addEventListener('pointermove', mv); front.addEventListener('pointerup', up); front.addEventListener('pointercancel', up);
  });
  // Klick nach dem Wischen nicht als Antippen werten
  front.addEventListener('click', e => { if (front._swJust || front.classList.contains('sw-moving')) { e.stopPropagation(); e.preventDefault(); return; } if (open) { e.stopPropagation(); e.preventDefault(); close(); } }, true);
  front._swClose = close;
  return wrap;
};

// Liste mit Haken + Reihenfolge (Pfeile & Drag am Griff)
export function orderEditor(getOrder, setOrder, nameOf, { removable = false } = {}) {
  const list = h('div', { class: 'order-list' });
  const move = (arr, from, to) => { const a = arr.map(x => ({ ...x })); const [it] = a.splice(from, 1); a.splice(Math.max(0, Math.min(a.length, to)), 0, it); return a; };
  const save = order => { setOrder(order); paint(); };
  function paint() {
    const order = getOrder();
    list.replaceChildren(...order.map((o, i) => {
      const handle = h('span', { class: 'handle', html: ICONS.grip, 'aria-hidden': 'true' });
      const item = h('div', { class: `order-item${o.on ? '' : ' off'}` },
        handle,
        h('button', { class: `chk${o.on ? ' on' : ''}`, role: 'checkbox', 'aria-checked': String(o.on), 'aria-label': nameOf(o.id), html: o.on ? ICONS.check : '',
          onClick: () => save(order.map((x, k) => k === i ? { ...x, on: !x.on } : x)) }),
        h('span', { class: 'name' }, nameOf(o.id)),
        h('span', { class: 'arrows' },
          h('button', { 'aria-label': 'nach oben', disabled: i === 0, html: ICONS.up, onClick: () => save(move(order, i, i - 1)) }),
          h('button', { 'aria-label': 'nach unten', disabled: i === order.length - 1, html: ICONS.down, onClick: () => save(move(order, i, i + 1)) })));
      const node = removable && order.length > 1 ? swipeRow(item, [{ label: 'Entfernen', icon: 'trash', cls: 'del', onClick: () => save(order.filter((_, k) => k !== i)) }]) : item;
      dragLift(list, node, handle, i, to => save(move(getOrder(), i, to)));
      return node;
    }));
  }
  paint();
  list.repaint = paint;
  return list;
}

// Doppel-Schieberegler (min/max)
export function rangeSlider({ min, max, from, to, onChange }) {
  const lo = h('input', { type: 'range', min, max, value: from, 'aria-label': 'von' });
  const hi = h('input', { type: 'range', min, max, value: to, 'aria-label': 'bis' });
  const fill = h('i', { class: 'rs-fill' });
  const out = h('div', { class: 'rs-out' });
  const update = src => {
    let a = Number(lo.value), b = Number(hi.value);
    if (a > b) { if (src === lo) { b = a; hi.value = b; } else { a = b; lo.value = a; } }
    fill.style.left = `${((a - min) / (max - min)) * 100}%`;
    fill.style.right = `${100 - ((b - min) / (max - min)) * 100}%`;
    out.textContent = `${a} – ${b}`;
    onChange(a, b);
  };
  lo.addEventListener('input', () => update(lo));
  hi.addEventListener('input', () => update(hi));
  const wrap = h('div', { class: 'rs' }, out, h('div', { class: 'rs-track' }, fill, lo, hi),
    h('div', { class: 'rs-scale' }, [min, 40, 80, 120, max].map(v => h('span', { style: { left: `${((v - min) / (max - min)) * 100}%` } }, v))));
  wrap.set = (a, b) => { lo.value = a; hi.value = b; update(lo); };
  queueMicrotask(() => update(lo));
  return wrap;
}

// Zufallsauswahl
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Einheitliche Spiel-Kachel (Einzeltraining, Individuell, Versus)
export function gameTile({ glyph, title, desc, info = null, selected = false, mark = null, onClick, extraClass = '' }) {
  const g = String(glyph ?? '');
  const isIc = g.startsWith('@');
  return h('button', { class: `gtile lc-tile${selected ? ' sel' : ''} ${extraClass}`, onClick, 'aria-pressed': selected ? 'true' : null },
    glyphNode(g, `lc-art lc-glyph${isIc ? ' ic' : g.length > 3 ? ' long' : g.length > 2 ? ' mid' : ''}`),
    h('span', { class: 'lc-txt' },
      h('b', {}, title),
      desc ? h('span', {}, desc) : null,
      h('span', { class: 'lc-go' }, selected ? '✓ Ausgewählt' : mark != null ? 'Auswählen' : 'Los →')),
    info ? infoDot(title, info) : null);
}

// Konfetti-Regen (z. B. bei 180)
export function confetti(ms = 2000) {
  const colors = ['#7CC242', '#5FA82A', '#F3EEDC', '#D7262B', '#FFC56E'];
  const wrap = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < 140; i++) {
    const d = (ms / 1000) * (0.7 + Math.random() * 0.5);
    wrap.append(h('i', { style: {
      left: `${Math.random() * 100}%`, background: colors[i % colors.length],
      animationDuration: `${d}s`, animationDelay: `${Math.random() * 0.35}s`,
      transform: `rotate(${Math.random() * 360}deg)`, width: `${6 + Math.random() * 6}px`, height: `${8 + Math.random() * 8}px`,
    } }));
  }
  document.body.append(wrap);
  setTimeout(() => wrap.remove(), ms + 600);
}

// Neues Lauch-Herz für Leben
export const heartImg = (cls = '') => h('img', { class: `heart-img ${cls}`, src: 'icons/heart.webp', alt: '♥', draggable: 'false' });
// Text mit ♥-Platzhaltern → Knoten mit Herz-Bildern
export const heartText = str => String(str).split('♥').flatMap((part, i) => (i ? [heartImg(), part] : [part]));

// Sofort auslösen beim Antippen (pointerdown) – nicht erst beim Loslassen. Klick (z. B. per Tastatur) bleibt möglich.
let lastFastTap = 0;
export function fastTap(btn, fn) {
  btn.addEventListener('pointerdown', e => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || btn.disabled) return;
    lastFastTap = Date.now();
    fn(e);
  });
  // Der nachfolgende Klick derselben Berührung wird ignoriert (auch wenn der Button inzwischen neu gezeichnet wurde)
  btn.addEventListener('click', e => { if (e.detail > 0 && Date.now() - lastFastTap < 700) return; fn(e); });
  return btn;
}

// Kurzinfo-Popup (kleines „i“ auf Kacheln)
export function miniInfo(title, text) {
  const root = document.getElementById('modal-root');
  const close = () => back.remove();
  const back = h('div', { class: 'modal-back mini', onClick: e => { if (e.target === back) close(); } },
    h('div', { class: 'modal mini-info', role: 'dialog' },
      h('h3', {}, title), h('p', {}, text),
      h('button', { class: 'btn primary small', 'data-key': 'Enter Escape', onClick: close }, 'OK')));
  root.append(back);
}
export function infoDot(title, text) {
  const dot = h('span', { class: 'info-dot', role: 'button', tabindex: '0', 'aria-label': `Info zu ${title}` }, 'i');
  const open = e => { e.stopPropagation(); e.preventDefault(); miniInfo(title, text); };
  dot.addEventListener('click', open);
  dot.addEventListener('pointerdown', e => e.stopPropagation());
  return dot;
}

// Ziffernblock-Dialog (statt Textfeld): liefert Zahl, '' (geleert) oder null (abgebrochen)
export function numpadDialog({ title, sub = '', value = '', max = 999, allowClear = true }) {
  return new Promise(resolve => {
    let v = value === '' || value == null ? '' : String(value);
    const disp = h('div', { class: 'np-disp' });
    const paint = () => { disp.textContent = v || '–'; disp.classList.toggle('empty', !v); };
    const finish = res => { back.remove(); resolve(res); };
    const press = d => { const n = (v + d).replace(/^0+(?=\d)/, ''); if (Number(n) <= max) v = n; paint(); };
    const key = (label, fn, cls = '', dk = label) => h('button', { class: `np-key ${cls}`, 'data-key': dk, onClick: fn }, label);
    const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) finish(null); } },
      h('div', { class: 'modal np-modal', role: 'dialog' },
        h('h3', {}, title), sub ? h('p', { class: 'muted small-text' }, sub) : null,
        disp,
        h('div', { class: 'np-grid' },
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => key(String(d), () => press(String(d)))),
          key('⌫', () => { v = v.slice(0, -1); paint(); }, 'ghost', 'Backspace'),
          key('0', () => press('0')),
          key('OK', () => finish(v === '' ? (allowClear ? '' : null) : Number(v)), 'ok', 'Enter')),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn ghost small', 'data-key': 'Escape', onClick: () => finish(null) }, 'Abbrechen'),
          allowClear ? h('button', { class: 'btn ghost small', onClick: () => finish('') }, 'Leeren') : null)));
    paint();
    document.getElementById('modal-root').append(back);
  });
}

// Lange drücken (ca. 0,5 s) → fn; normaler Klick bleibt unberührt
export function onLongPress(el, fn, ms = 480) {
  let t = null, fired = false, sx = 0, sy = 0;
  const cancel = () => { clearTimeout(t); t = null; };
  el.addEventListener('pointerdown', e => { fired = false; sx = e.clientX; sy = e.clientY; cancel(); t = setTimeout(() => { fired = true; navigator.vibrate?.(15); fn(e); }, ms); });
  el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, cancel));
  el.addEventListener('contextmenu', e => { e.preventDefault(); if (!fired) { fired = true; fn(e); } });
  el.addEventListener('click', e => { if (fired) { e.stopImmediatePropagation(); e.preventDefault(); fired = false; } }, true);
  return el;
}
