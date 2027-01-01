// Dashboard-Bausteine: animierte Zahlen, Ringe, Radar, Balken, Sparkline, Board-Heatmap, Ergebnis-Screen.
import { h } from './ui.js';
import { createBoard } from './board.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fmtNum = (v, dec = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });

// Zahl zählt hoch (easeOut)
export function countUp(value, { dec = 0, suffix = '', ms = 900, cls = '' } = {}) {
  const el = h('span', { class: `cu ${cls}` }, `${fmtNum(reduce() ? value : 0, dec)}${suffix}`);
  if (reduce() || !Number.isFinite(value)) { el.textContent = Number.isFinite(value) ? `${fmtNum(value, dec)}${suffix}` : String(value); return el; }
  const t0 = performance.now() + 120;
  const step = now => {
    const p = Math.min(1, Math.max(0, (now - t0) / ms));
    const e = 1 - (1 - p) ** 3;
    el.textContent = `${fmtNum(value * e, dec)}${suffix}`;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return el;
}

// Fortschrittsring 0–100
export function ring(value, { label = '', center = null, color = 'var(--leek-light)', size = 'md', dec = 0, suffix = '%' } = {}) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const r = 42, C = 2 * Math.PI * r;
  const svg = sv('svg', { viewBox: '0 0 100 100', class: 'ring-svg' });
  svg.append(sv('circle', { cx: 50, cy: 50, r, class: 'ring-bg' }));
  const fg = sv('circle', { cx: 50, cy: 50, r, class: 'ring-fg', stroke: color, 'stroke-dasharray': C, 'stroke-dashoffset': C, transform: 'rotate(-90 50 50)' });
  svg.append(fg);
  requestAnimationFrame(() => requestAnimationFrame(() => fg.setAttribute('stroke-dashoffset', C * (1 - v / 100))));
  return h('div', { class: `ring ring-${size}` }, svg,
    h('div', { class: 'ring-c' }, center ?? countUp(Number(value) || 0, { dec, suffix }), label ? h('small', {}, label) : null));
}

// KPI-Kachel
export function kpi(label, value, { dec = 0, suffix = '', sub = null, tone = '' } = {}) {
  return h('div', { class: `kpi ${tone}` }, h('b', {}, typeof value === 'number' ? countUp(value, { dec, suffix }) : value), h('span', {}, label), sub ? h('small', {}, sub) : null);
}

// Radar-Chart: axes [{ label, v (0–100), prev? }]
export function radar(axes, { size = 260 } = {}) {
  const n = axes.length, R = 88, cx = 120, cy = 112;
  const svg = sv('svg', { viewBox: '0 0 240 230', class: 'radar', width: size });
  const pt = (i, f) => { const a = -Math.PI / 2 + (i / n) * 2 * Math.PI; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
  for (const f of [0.25, 0.5, 0.75, 1]) svg.append(sv('polygon', { points: axes.map((_, i) => pt(i, f).join(',')).join(' '), class: 'rd-grid' }));
  axes.forEach((a, i) => {
    const [x, y] = pt(i, 1); svg.append(sv('line', { x1: cx, y1: cy, x2: x, y2: y, class: 'rd-axis' }));
    const [lx, ly] = pt(i, 1.2);
    const t = sv('text', { x: lx, y: ly, 'text-anchor': Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end', 'dominant-baseline': 'central', class: 'rd-lbl' });
    t.textContent = a.label; svg.append(t);
  });
  if (axes.some(a => a.prev != null)) svg.append(sv('polygon', { points: axes.map((a, i) => pt(i, (a.prev ?? 0) / 100).join(',')).join(' '), class: 'rd-prev' }));
  const shape = sv('polygon', { points: axes.map((a, i) => pt(i, Math.max(0.03, a.v / 100)).join(',')).join(' '), class: 'rd-shape' });
  svg.append(shape);
  axes.forEach((a, i) => { const [x, y] = pt(i, Math.max(0.03, a.v / 100)); svg.append(sv('circle', { cx: x, cy: y, r: 3.5, class: 'rd-dot' })); });
  return h('div', { class: 'radar-wrap' }, svg);
}

// Horizontale Balken: items [{ label, v, max?, txt?, tone? }]
export function bars(items, { max = null } = {}) {
  const m = max ?? Math.max(1, ...items.map(i => i.v));
  return h('div', { class: 'hbars' }, items.map((it, k) => h('div', { class: `hb ${it.tone || ''}` },
    h('span', { class: 'hb-l' }, it.label),
    h('span', { class: 'hb-track' }, h('i', { style: { '--w': `${Math.max(2, (it.v / (it.max ?? m)) * 100)}%`, '--d': `${k * 60}ms` } })),
    h('span', { class: 'hb-v' }, it.txt ?? it.v))));
}

// Säulen (z. B. Trefferverlauf in 10er-Blöcken)
export function columns(values, { max = null, labels = [], tone = (v) => '' } = {}) {
  const m = max ?? Math.max(1, ...values);
  return h('div', { class: 'cols' }, values.map((v, k) => h('div', { class: `cbar ${tone(v)}` },
    h('i', { style: { '--hgt': `${Math.max(3, (v / m) * 100)}%`, '--d': `${k * 40}ms` } }),
    h('small', {}, labels[k] ?? ''))));
}

// Sparkline
export function spark(values, { w = 120, hgt = 34, color = 'var(--leek-light)' } = {}) {
  const svg = sv('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'spark', preserveAspectRatio: 'none' });
  if (values.length < 2) return svg;
  const mn = Math.min(...values), mx = Math.max(...values), rg = mx - mn || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, hgt - 3 - ((v - mn) / rg) * (hgt - 6)]);
  svg.append(sv('path', { d: `M0,${hgt} ${pts.map(p => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} L${w},${hgt}Z`, class: 'spark-fill' }));
  svg.append(sv('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '), class: 'spark-line', stroke: color }));
  return svg;
}

// Board-Heatmap aus Feldstatistik { key: [versuche, treffer] } → Quote farbig
export function boardHeat(stats, { minAttempts = 3 } = {}) {
  const b = createBoard({ className: 'heat-board', mid: true, real: false });
  const tone = q => (q >= 0.5 ? 'heat-4' : q >= 0.35 ? 'heat-3' : q >= 0.2 ? 'heat-2' : q >= 0.1 ? 'heat-1' : 'heat-0');
  for (const [k, [a, c]] of Object.entries(stats || {})) {
    if (a < minAttempts) continue;
    for (const n of b.nodes(k)) n.classList.add('heat', tone(c / a));
  }
  return h('div', { class: 'heat-wrap' }, b.el,
    h('div', { class: 'heat-legend' }, h('span', {}, 'schwach'), ['heat-0', 'heat-1', 'heat-2', 'heat-3', 'heat-4'].map(c => h('i', { class: c })), h('span', {}, 'stark')));
}

// Einheitlicher Ergebnis-Screen für Spiele
// opts: { kicker, value, dec, suffix, unit, best, record, rings: [[v,label]], kpis: [[label, value, opts]], extra: [nodes], onAgain, onDone }
export function resultScreen(root, o) {
  const hero = h('div', { class: `res-hero${o.record ? ' rec' : ''}${o.bad ? ' bad' : ''}` },
    h('div', { class: 'res-kicker' }, o.kicker || 'Ergebnis'),
    h('div', { class: 'res-val' }, typeof o.value === 'number' ? countUp(o.value, { dec: o.dec || 0, suffix: o.suffix || '', ms: 1100 }) : o.value),
    o.unit ? h('div', { class: 'res-unit' }, o.unit) : null,
    o.record ? h('div', { class: 'res-badge' }, '★ Neuer Bestwert') : o.best != null ? h('div', { class: 'res-best' }, `Bestwert ${o.best}`) : null);
  root.replaceChildren(h('div', { class: 'game' },
    h('div', { class: 'scroll res-screen' },
      hero,
      o.rings?.length ? h('div', { class: 'res-rings' }, o.rings.map(([v, l, opt]) => ring(v, { label: l, ...(opt || {}) }))) : null,
      o.kpis?.length ? h('div', { class: 'kpi-grid' }, o.kpis.map(([l, v, opt]) => kpi(l, v, opt))) : null,
      ...(o.extra || [])),
    h('div', { class: 'controls' },
      h('div', { class: 'btn-row' },
        o.onAgain ? h('button', { class: 'btn huge ghost', onClick: o.onAgain }, 'Nochmal') : null,
        h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: o.onDone }, 'Weiter')))));
}

export const card = (title, ...kids) => h('div', { class: 'card dcard' }, title ? h('h3', {}, title) : null, ...kids);
