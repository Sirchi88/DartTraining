// Interaktives Dartboard für „Darts lernen“: antippbare Segmente, Lupe (Touch), Hover-Label (PC), fliegende Darts.
import { dartSVG } from '../dart3d.js';
import { h } from '../ui.js';
import { createBoard, ORDER, WIDE } from '../board.js';
import { dartLabel } from '../pads.js';

const R = WIDE;
// Toleranz: knapp neben Triple/Double zählt noch (in Board-Einheiten)
const TOL = 2.2;
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
// Kurz-Label: T20 · 20 · D20 · 25 · Bull
const shortLabel = k => k === 'MISS' ? '0' : k === '50' ? 'Bull' : k[0] === 'S' ? k.slice(1) : k;
const polar = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; };

// Segment an Board-Koordinate (Mittelpunkt 0/0, Doppel außen = 100)
export function segmentAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= R.be) return '50';
  if (r <= R.bull) return '25';
  if (r > R.dOut + 6) return null;
  let deg = (Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360;
  const n = ORDER[Math.floor(((deg + 9) % 360) / 18)];
  if (r >= R.dIn - TOL) return `D${n}`;
  if (r >= R.tIn - TOL && r <= R.tOut + TOL) return `T${n}`;
  return `S${n}`;
}

// Zufälliger Punkt im Segment (rng = Funktion 0..1)
export function pointIn(key, rng = Math.random) {
  if (key === '50') return polar(rng() * R.be * .55, rng() * 360);
  const mid = (a, b, k = .6) => (a + b) / 2 + (rng() - .5) * (b - a) * k; // Mitte des Rings, Rand gemieden
  if (key === '25') return polar(mid(R.be, R.bull), rng() * 360);
  if (key === 'MISS') return polar(R.dOut + 4 + rng() * 12, rng() * 360);
  const m = /^([SDT])(\d+)$/.exec(key);
  const idx = ORDER.indexOf(Number(m[2]));
  const ang = idx * 18 + (rng() * 9 - 4.5); // klar im Segment, Abstand zu den Drähten
  let r;
  if (m[1] === 'T') r = mid(R.tIn, R.tOut, .5);
  else if (m[1] === 'D') r = mid(R.dIn, R.dOut, .5);
  else r = rng() < .5 ? mid(R.bull, R.tIn, .55) : mid(R.tOut, R.dIn, .55);
  return polar(r, ang);
}

// view: 'front' (flach, wie bisher) | 'tv' (leicht gekippt, 3D-Pfeile) | 'caller' (seitlich neben dem Board, 3D-Pfeile)
const VIEWS = { tv: { ry: -12, rx: 10, zs: 1.9 }, caller: { ry: -54, rx: 4, zs: 1.6 } };
// Pfeil seitlich als Fläche für die 3D-Ansichten (zwei gekreuzte Ebenen)
const realPlane = spin => `<svg viewBox="0 -13.33 80 26.66" preserveAspectRatio="none" aria-hidden="true">${dartSVG({ a: [1, 0, 0], shadow: false, spin })}</svg>`;
const dartPlane = (fl, line) => `<svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="ib-brl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f3f0"/><stop offset=".5" stop-color="#8d928d"/><stop offset="1" stop-color="#3a3e3a"/></linearGradient></defs><path d="M0 10L16 9.3L16 10.7Z" fill="#dcdcdc"/><rect x="16" y="7.6" width="28" height="4.8" rx="2" fill="url(#ib-brl)"/>${[20, 24, 28, 32, 36, 40].map(x => `<rect x="${x}" y="7.6" width="1.1" height="4.8" fill="#000" opacity=".3"/>`).join('')}<rect x="44" y="8.9" width="22" height="2.2" fill="#1a1a1a"/><path d="M60 10L76 .5L100 .5L97 10L100 19.5L76 19.5Z" fill="${fl}"/><path d="M60 10L100 10" stroke="${line}" stroke-width="1"/></svg>`;

export function interactiveBoard({ onPick = null, view = 'front' } = {}) {
  const board = createBoard({ className: 'iboard', wide: true });
  const svg = board.el;
  const v3 = VIEWS[view] || null;
  const label = h('div', { class: 'ib-label' });
  const loupeSvg = svg.cloneNode(true);
  loupeSvg.setAttribute('class', 'board ib-loupe-svg');
  const loupe = h('div', { class: 'ib-loupe' }, loupeSvg, h('i', { class: 'ib-cross' }));
  // Ebenen: Wege unter den Pfeilen, Labels obendrauf
  const gPath = el('g', { class: 'ib-paths' }), gDarts = el('g', { class: 'ib-darts' }), gLbl = el('g', { class: 'ib-lbls' });
  board.layer.append(gPath, gDarts, gLbl);
  let d3Host = null, zoomEl = null, content = svg;
  if (v3) {
    d3Host = h('div', { class: 'ib-d3host' });
    // Aufbautiefe: gestapelte Scheiben hinter dem Board = Rand + zurückgesetzte Bodenplatte
    const depth = h('div', { class: 'ib-depth', 'aria-hidden': 'true' }, Array.from({ length: 12 }, (_, n) => h('i', { class: n >= 8 ? 'base' : '', style: { transform: `translateZ(${(-(n + 1) * 0.5).toFixed(2)}cqw)` } })));
    const bw = h('div', { class: 'ib-bw', style: { transform: `rotateY(${v3.ry}deg) rotateX(${v3.rx}deg)` } }, depth, svg, d3Host);
    zoomEl = h('div', { class: 'ib-zoom' }, bw);
    content = h('div', { class: `ib-scene v-${view}` }, zoomEl);
  }
  const wrap = h('div', { class: `ib-wrap${onPick ? ' pickable' : ''}${v3 ? ' is3d' : ''}` }, content, label, loupe);
  let hoverKey = null;
  const darts = []; // { key, x, y }

  const toBoard = (cx, cy) => {
    const pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return [p.x, p.y];
  };
  const setHover = key => {
    if (key === hoverKey) return;
    if (hoverKey) board.nodes(hoverKey).forEach(n => n.classList.remove('ib-hover'));
    hoverKey = key;
    if (key) board.nodes(key).forEach(n => n.classList.add('ib-hover'));
  };
  const showLabel = (key, cx, cy) => {
    const r = wrap.getBoundingClientRect();
    label.textContent = key ? dartLabel(key) : '';
    label.style.display = key ? 'block' : 'none';
    label.style.left = `${cx - r.left}px`;
    label.style.top = `${cy - r.top}px`;
  };

  if (onPick) {
    let touching = false;
    const move = (e, isTouch) => {
      const [x, y] = toBoard(e.clientX, e.clientY);
      const key = segmentAt(x, y);
      setHover(key);
      if (isTouch) {
        const r = wrap.getBoundingClientRect();
        loupe.style.display = 'block';
        loupe.style.left = `${e.clientX - r.left}px`;
        loupe.style.top = `${e.clientY - r.top}px`;
        loupeSvg.setAttribute('viewBox', `${x - 22} ${y - 22} 44 44`);
        label.classList.add('above');
      }
      showLabel(key, e.clientX, e.clientY);
      return key;
    };
    svg.addEventListener('pointerdown', e => {
      e.preventDefault();
      touching = e.pointerType !== 'mouse';
      svg.setPointerCapture(e.pointerId);
      move(e, touching);
    });
    svg.addEventListener('pointermove', e => move(e, touching));
    svg.addEventListener('pointerup', e => {
      const key = move(e, false);
      loupe.style.display = 'none';
      label.classList.remove('above');
      if (touching) { setHover(null); showLabel(null); }
      touching = false;
      if (key) { flash(key); onPick(key, toBoard(e.clientX, e.clientY)); }
    });
    svg.addEventListener('pointercancel', () => { loupe.style.display = 'none'; touching = false; setHover(null); showLabel(null); });
    svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { setHover(null); showLabel(null); } });
  }

  function flash(key) {
    const nodes = board.nodes(key);
    nodes.forEach(n => { n.classList.remove('ib-picked'); void n.getBBox(); n.classList.add('ib-picked'); });
    setTimeout(() => nodes.forEach(n => n.classList.remove('ib-picked')), 450);
  }

  // Fliegender Dart, steckt danach im Segment. Gibt die Position zurück.
  // at = [x, y]: genaue Stelle (z. B. angetippt), sonst zufällig im Segment
  function throwDart(key, rng = Math.random, at = null) {
    const [x, y] = at && segmentAt(at[0], at[1]) === key ? at : pointIn(key, rng);
    darts.push({ key, x, y });
    // Spitze leicht hervorheben: genau hier steckt der Pfeil
    gLbl.append(el('circle', { cx: x.toFixed(2), cy: y.toFixed(2), r: 1.25, class: 'ib-tip' }));
    if (v3) {
      // Schatten + Einschlag im Board, Pfeil als echte 3D-Ebenen (Barrel, Schaft, gekreuzte Flights)
      gDarts.append(el('line', { x1: x.toFixed(2), y1: y.toFixed(2), x2: (x + 15).toFixed(2), y2: (y + 9).toFixed(2), class: 'd3-shadow' }),
        el('circle', { cx: x.toFixed(2), cy: y.toFixed(2), r: 1.5, class: 'fd-hit' }));
      const L = view === 'caller' ? 30 : 34;
      const real = board.el.classList.contains('real');
      const node = h('div', { class: 'd3', style: { left: `${((x + 122) / 244) * 100}%`, top: `${((y + 122) / 244) * 100}%`, transform: `rotateX(12deg) rotateY(${(x * 0.04).toFixed(1)}deg)` } });
      const inner = h('div', { class: 'd3i' });
      inner.innerHTML = real
        ? `<div class="pl a" style="--L:${L}cqw;--h:${L / 3}cqw">${realPlane(0)}</div><div class="pl b" style="--L:${L}cqw;--h:${L / 3}cqw">${realPlane(90)}</div>`
        : `<div class="pl a" style="--L:${L}cqw;--h:${L * 0.2}cqw">${dartPlane('#7CC242', '#3d6b22')}</div><div class="pl b" style="--L:${L}cqw;--h:${L * 0.2}cqw">${dartPlane('#69ad34', '#3d6b22')}</div>`;
      node.append(inner);
      d3Host.append(node);
      return [x, y];
    }
    const g = el('g', { transform: `translate(${x.toFixed(2)},${y.toFixed(2)})`, class: 'fly-dart' });
    const inner = el('g', { class: 'fd-inner' });
    if (board.el.classList.contains('real')) {
      // realistischer Pfeil, leicht unterschiedliche Winkel wie echte Würfe
      const j = () => (rng() - .5) * .14;
      inner.innerHTML = dartSVG({ a: [0.38 + j(), -0.5 + j(), 0.78], len: 1.05, spin: 30 + rng() * 30 });
      g.append(inner); gDarts.append(g);
      return [x, y];
    }
    // Großer, klar erkennbarer Pfeil: Schatten, Spitze, Barrel, Schaft, Flights + Einschlagpunkt
    inner.append(
      el('line', { x1: 3, y1: 3, x2: 33, y2: -27, class: 'fd-shadow' }),
      el('line', { x1: 0, y1: 0, x2: 7, y2: -7, class: 'fd-tip' }),
      el('line', { x1: 7, y1: -7, x2: 19, y2: -19, class: 'fd-barrel' }),
      el('line', { x1: 9, y1: -9, x2: 17, y2: -17, class: 'fd-grip' }),
      el('line', { x1: 19, y1: -19, x2: 28, y2: -28, class: 'fd-shaft' }),
      el('path', { d: 'M24 -24 L38 -22 L33 -29 Z', class: 'fd-flight' }),
      el('path', { d: 'M24 -24 L26 -38 L29 -33 Z', class: 'fd-flight b' }),
      el('circle', { r: 1.8, class: 'fd-hit' }));
    g.append(inner);
    gDarts.append(g);
    return [x, y];
  }

  // Treffer-Glühen + Label unter dem Dart i
  function markHit(i, text = null) {
    const d = darts[i];
    if (!d) return;
    if (d.key !== 'MISS') board.nodes(d.key).forEach(n => n.classList.add('ib-hit'));
    const t = text ?? shortLabel(d.key);
    const w = Math.max(11, t.length * 4.1 + 5);
    const g = el('g', { class: 'ib-chip', transform: `translate(${d.x.toFixed(1)},${(d.y + 8.5).toFixed(1)})` });
    const r = el('rect', { x: -w / 2, y: -4.5, width: w, height: 9, rx: 4.5 });
    const tx = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }); tx.textContent = t;
    g.append(r, tx);
    gLbl.append(g);
  }

  // Weg als gestrichelte Linie mit Nummern; pts: [[x,y],…]; alt = zweiter (richtiger) Weg
  function drawPath(pts, { alt = false } = {}) {
    if (!pts.length) return;
    const g = el('g', { class: `ib-path${alt ? ' alt' : ''}` });
    if (pts.length > 1) g.append(el('polyline', { points: pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ') }));
    pts.forEach(([x, y]) => g.append(el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 2.2, class: 'ib-pd' })));
    gPath.append(g);
  }

  // Kamera fährt auf die Gruppe (nur 3D-Ansichten)
  function zoomToDarts() {
    if (!v3 || !darts.length) return;
    let cx = darts.reduce((a, d) => a + d.x, 0) / darts.length, cy = darts.reduce((a, d) => a + d.y, 0) / darts.length;
    if (view === 'caller') cx = cx * 0.6 - 14; else cy -= 14;
    const clamp = (vv, m) => Math.max(-m, Math.min(m, vv));
    cx = clamp(cx, 70); cy = clamp(cy, 70);
    // weit gestreute Darts → weniger zoomen, damit alle im Bild bleiben
    const xs = darts.map(d => d.x), ys = darts.map(d => d.y);
    const spread = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 80;
    const sc = Math.max(1, Math.min(v3.zs, 244 / spread));
    if (sc < 1.15) return;
    zoomEl.style.transform = `scale(${sc.toFixed(2)}) translate(${(-cx / 244 * 100).toFixed(2)}%, ${(-cy / 244 * 100).toFixed(2)}%)`;
  }
  const zoomReset = () => { if (zoomEl) zoomEl.style.transform = ''; };

  return {
    el: wrap, board, darts,
    throwDart, markHit, drawPath, zoomToDarts, zoomReset,
    clearPaths() { gPath.replaceChildren(); },
    clearDarts() {
      gPath.replaceChildren(); gDarts.replaceChildren(); gLbl.replaceChildren(); d3Host?.replaceChildren();
      darts.length = 0;
      svg.querySelectorAll('.ib-hit').forEach(n => n.classList.remove('ib-hit'));
    },
    mark(key, cls = 'ib-good') { board.nodes(key).forEach(n => n.classList.add(cls)); },
    unmarkAll() { svg.querySelectorAll('.ib-good,.ib-bad').forEach(n => n.classList.remove('ib-good', 'ib-bad')); },
  };
}
