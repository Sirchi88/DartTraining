// Animierbare SVG-Dartscheibe.
// Ziel-Schlüssel: S20 (beide Single-Flächen), S20o/S20i, D20, T20, 25 (Single-Bull), 50 (Bullseye),
// BULL (25 + 50), SEG20 (komplettes Segment).
import { dartSVG } from './dart3d.js';
const NS = 'http://www.w3.org/2000/svg';
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// Radien relativ zu Doppel-außen = 100 (offizielle Maße)
const STD = { be: 3.7, bull: 9.4, tIn: 58.2, tOut: 62.9, dIn: 95.3, dOut: 100, num: 112 };
// Spiel-Board: Doppel/Triple leicht breiter, Proportionen bleiben wie echt
export const MID = { be: 4.2, bull: 10, tIn: 56.8, tOut: 63.4, dIn: 93.4, dOut: 100, num: 112 };
// Lern-Board: Triple- und Double-Ring deutlich breiter (leichter antippbar)
export const WIDE = { be: 5.2, bull: 12.5, tIn: 52, tOut: 63.5, dIn: 86, dOut: 100, num: 112 };

// Board-Stil: 'real' = Turnier-Original (Sisal, Metall-Spinne, TheLeek-Aufdruck), 'classic' = flach
let STYLE = 'real';
export const setBoardStyle = v => { STYLE = v === 'classic' ? 'classic' : v === 'noir' ? 'noir' : 'real'; };
export const boardStyle = () => STYLE;
// Zahlenring-Farbe: [Ring-Farbe je Segment (Funktion i → Farbe), Zahlenfarbe je Segment]
let RING = 'default';
const HUES = i => `hsl(${(i * 360 / 20 + 90) % 360} 80% 60%)`;
export const RING_STYLES = {
  default: null,
  bavaria: { ring: i => (i % 2 ? '#F4F4F4' : '#1E7FD0'), num: i => (i % 2 ? '#1E7FD0' : '#FFFFFF') },
  graphite: { ring: () => '#3A3D40', num: () => '#E8E8E8' },
  white: { ring: () => '#ECECEC', num: () => '#151515' },
  blue: { ring: () => '#174A9C', num: () => '#FFFFFF' },
  green: { ring: () => '#2E9E3E', num: () => '#FFFFFF' },
  darkgreen: { ring: () => '#123F23', num: () => '#E6F2DD' },
  rainbow: { ring: () => '#0E0E0E', num: HUES },
  darkred: { ring: () => '#6B1014', num: () => '#F6E7E7' },
};
export const setRingStyle = v => { RING = RING_STYLES[v] ? v : 'default'; };
export const ringStyle = () => RING;

// Sisal-Struktur einmal als Bild erzeugen (schneller als SVG-Filter, auch beim Zoomen)
let sisalUrl = null;
function sisal() {
  if (sisalUrl !== null) return sisalUrl;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const x = c.getContext('2d');
    for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(0,0,0,${(Math.random() * .5).toFixed(2)})`; x.fillRect(Math.random() * 192, Math.random() * 192, 1 + Math.random(), 1 + Math.random()); }
    x.lineCap = 'round';
    for (let i = 0; i < 900; i++) {
      const px = Math.random() * 192, py = Math.random() * 192, a = Math.random() * Math.PI, l = 1.5 + Math.random() * 3.5;
      x.strokeStyle = `rgba(255,250,235,${(Math.random() * .35).toFixed(2)})`; x.lineWidth = .6;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
    sisalUrl = c.toDataURL('image/png');
  } catch { sisalUrl = ''; }
  return sisalUrl;
}
let bid = 0;

const el = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const pt = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; };

function sector(r1, r2, a1, a2) {
  const [x1, y1] = pt(r2, a1), [x2, y2] = pt(r2, a2), [x3, y3] = pt(r1, a2), [x4, y4] = pt(r1, a1);
  return `M${x1.toFixed(2)},${y1.toFixed(2)} A${r2},${r2} 0 0 1 ${x2.toFixed(2)},${y2.toFixed(2)} L${x3.toFixed(2)},${y3.toFixed(2)} A${r1},${r1} 0 0 0 ${x4.toFixed(2)},${y4.toFixed(2)}Z`;
}

export function createBoard({ numbers = true, className = '', wide = false, mid = false, real = STYLE !== 'classic' } = {}) {
  const R = wide ? WIDE : mid ? MID : STD;
  const svg = el('svg', { viewBox: '-122 -122 244 244', class: `board ${className}${real ? ' real' : ''}${real && STYLE === 'noir' ? ' noir' : ''}`, role: 'img', 'aria-label': 'Dartscheibe' });
  const id = `bd${bid++}`;
  if (real) {
    const defs = el('defs');
    defs.innerHTML = `<radialGradient id="${id}r" r=".5"><stop offset=".8" stop-color="#1b1b1b"/><stop offset=".97" stop-color="#0a0a0a"/><stop offset="1" stop-color="#2e2e2e"/></radialGradient>`
      + (sisal() ? `<pattern id="${id}t" patternUnits="userSpaceOnUse" width="48" height="48"><image href="${sisal()}" width="48" height="48"/></pattern>` : '');
    svg.append(defs);
    svg.append(el('circle', { r: 121, class: 'b-rim', fill: `url(#${id}r)`, style: `fill:url(#${id}r)` }));
  } else svg.append(el('circle', { r: 121, class: 'b-rim' }));
  const parts = {};
  const add = (key, node) => { (parts[key] ||= []).push(node); svg.append(node); };
  const RS = RING_STYLES[RING];
  if (RS && numbers) {
    const rg = el('g', { class: 'b-ringseg' });
    ORDER.forEach((n, i) => rg.append(el('path', { d: sector(R.dOut, 121, i * 18 - 9, i * 18 + 9), fill: RS.ring(i), style: `fill:${RS.ring(i)}` })));
    svg.append(rg);
  }

  ORDER.forEach((n, i) => {
    const a1 = i * 18 - 9, a2 = i * 18 + 9;
    const dark = i % 2 === 0;
    add(`S${n}i`, el('path', { d: sector(R.bull, R.tIn, a1, a2), class: dark ? 'b-dark' : 'b-light' }));
    add(`T${n}`, el('path', { d: sector(R.tIn, R.tOut, a1, a2), class: dark ? 'b-red' : 'b-green' }));
    add(`S${n}o`, el('path', { d: sector(R.tOut, R.dIn, a1, a2), class: dark ? 'b-dark' : 'b-light' }));
    add(`D${n}`, el('path', { d: sector(R.dIn, R.dOut, a1, a2), class: dark ? 'b-red' : 'b-green' }));
    if (numbers) {
      const a = i * 18, [x, y] = pt(real ? 112.6 : R.num, a);
      const t = el('text', { x: x.toFixed(1), y: y.toFixed(1), class: 'b-num', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
      if (real) t.setAttribute('transform', `rotate(${a > 90 && a < 270 ? a - 180 : a} ${x.toFixed(1)} ${y.toFixed(1)})`);
      if (RS) t.style.fill = RS.num(i);
      t.textContent = n; t.dataset.n = n; svg.append(t);
    }
  });
  add('25', el('circle', { r: R.bull, class: 'b-green' }));
  add('50', el('circle', { r: R.be, class: 'b-red' }));
  // Draht
  const wire = el('g', { class: 'b-wire' });
  for (const r of [R.bull, R.tIn, R.tOut, R.dIn, R.dOut]) wire.append(el('circle', { r, fill: 'none' }));
  ORDER.forEach((_, i) => { const [x1, y1] = pt(R.bull, i * 18 - 9), [x2, y2] = pt(R.dOut, i * 18 - 9); wire.append(el('line', { x1, y1, x2, y2 })); });
  if (real) {
    // Sisal über den Feldern, Schatten der Spinne, Zahlendraht, Aufdrucke, Halteklammern
    if (sisal()) svg.append(el('circle', { r: R.dOut, fill: `url(#${id}t)`, class: 'b-tex' }));
    const ws = wire.cloneNode(true); ws.setAttribute('class', 'b-wire-sh'); ws.setAttribute('transform', 'translate(.45 .55)');
    svg.append(ws, wire);
    const deco = el('g', { class: 'b-deco' });
    deco.append(el('circle', { r: 119.2, class: 'b-ring' }));
    const print = (txt, a, cls) => { const [x, y] = pt(104.9, a); const t = el('text', { x: x.toFixed(1), y: y.toFixed(1), class: cls, transform: `rotate(${a > 90 && a < 270 ? a - 180 : a} ${x.toFixed(1)} ${y.toFixed(1)})`, 'text-anchor': 'middle', 'dominant-baseline': 'central' }); t.textContent = txt; deco.append(t); };
    if (numbers) { [0, 72, 144, 216, 288].forEach(a => print('TheLeek', a, 'b-print')); [36, 108, 180, 252, 324].forEach(a => print('180', a, 'b-print s')); }
    [45, 135, 225, 315].forEach(a => { const [x, y] = pt(119.5, a); deco.append(el('rect', { x: -5, y: -2.4, width: 10, height: 4.8, rx: .8, class: 'b-clip', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a})` })); });
    svg.append(deco);
  } else svg.append(wire);
  const marks = el('g', { class: 'b-marks' });
  svg.append(marks);

  function nodes(key) {
    const k = String(key);
    if (k === 'BULL') return [...parts['25'], ...parts['50']];
    if (k === 'Bull') return [...parts['25'], ...parts['50']];
    if (/^S\d+$/.test(k)) return [...(parts[`${k}i`] || []), ...(parts[`${k}o`] || [])];
    if (/^SEG\d+$/.test(k)) { const n = k.slice(3); return [`S${n}i`, `S${n}o`, `D${n}`, `T${n}`].flatMap(x => parts[x] || []); }
    return parts[k] || [];
  }

  const api = {
    el: svg,
    nodes,
    layer: marks,
    clear() {
      svg.querySelectorAll('.hl, .hl-steady, .hl-dim').forEach(n => n.classList.remove('hl', 'hl-steady', 'hl-dim'));
      svg.querySelectorAll('.b-num.on').forEach(n => n.classList.remove('on'));
      marks.replaceChildren();
    },
    // keys: Array von Ziel-Schlüsseln; mode: 'blink' | 'steady'
    highlight(keys = [], mode = 'blink') {
      api.clear();
      for (const k of keys) {
        for (const n of nodes(k)) n.classList.add(mode === 'blink' ? 'hl' : 'hl-steady');
        const num = String(k).match(/\d+/)?.[0];
        if (num && Number(num) <= 20) svg.querySelector(`.b-num[data-n="${num}"]`)?.classList.add('on');
      }
    },
    // kleine „Dart“-Markierung an Position eines Ziels (für Info-Animationen)
    dart(key, ok = true) {
      const k = String(key);
      let r = 0, ang = 0;
      const n = Number(k.match(/\d+/)?.[0]);
      const idx = ORDER.indexOf(n);
      if (k === '50' || k === 'BULL' || k === 'Bull') r = 1.5;
      else if (k === '25') r = (R.be + R.bull) / 2;
      else if (idx >= 0) {
        ang = idx * 18 + (Math.random() * 8 - 4);
        r = k.startsWith('D') ? (R.dIn + R.dOut) / 2 : k.startsWith('T') ? (R.tIn + R.tOut) / 2 : (Math.random() < .5 ? (R.bull + R.tIn) / 2 : (R.tOut + R.dIn) / 2);
      }
      if (!ok) { r = 108; }
      const [x, y] = pt(r, ang);
      const g = el('g', { class: `b-dart${ok ? '' : ' miss'}`, transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` });
      if (real && ok) { g.setAttribute('class', 'b-dart real'); g.innerHTML = dartSVG({ len: .6 }); }
      else g.append(el('circle', { r: 4.2 }), el('circle', { r: 1.6, class: 'tip' }));
      marks.append(g);
    },
  };
  return api;
}

// Wandelt Spiel-Ziele (z. B. "D7", "Bull", "T19", "7") in Board-Schlüssel um
export function boardKeys(target) {
  const t = String(target).trim();
  if (/^bull/i.test(t)) return ['BULL'];
  if (t === '25' || t === '50') return [t];
  if (/^[SDT]\d+$/.test(t)) return [t];
  if (/^\d+$/.test(t) && Number(t) <= 20) return [`S${t}`];
  return [];
}

// Board-Schlüssel für einen Checkout-Weg („T19 D12“)
export function pathKeys(path) {
  return String(path || '').split(/\s+/).filter(Boolean).flatMap(p => boardKeys(p === 'Bull' ? 'Bull' : p));
}
