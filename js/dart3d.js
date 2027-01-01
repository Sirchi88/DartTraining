// Realistischer Dartpfeil (Leek Black) als SVG-String: kleine 3D-Projektion (orthografisch).
// Achse a zeigt von der Spitze (im Board) zum Heck, z = zum Betrachter.
// Flights sind Ebenen mit affiner Matrix → Aufdrucke liegen perspektivisch richtig.
export const LEEK = {
  barrel: ['#6b716c', '#2b2f2c', '#151816', '#050605'], grip: 'rings', gripCol: '#7CC242', shape: 'straight',
  shaft: ['#9ad65e', '#3f7a1d'], ring: '#d7f0b8', flight: 'std', fl: '#5fa52e', flEdge: '#2c5512', print: 'leekLeaf',
};
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const f = n => n.toFixed(2);
let uid = 0;

// Maße entlang der Achse (Einheiten wie Board: Doppel außen = 100 ≈ 170 mm)
const G = { L: 80, tip: 12, bEnd: 34, sEnd: 54, fStart: 50, fEnd: 80 };
const flightShape = {
  std: 'M0 0 C6 3 14 9 21 12.6 L30 13 L30 0Z',
  slim: 'M0 0 C7 2.5 15 6.5 22 8.6 L30 8.8 L30 0Z',
  kite: 'M0 0 C6 5 11 9.5 16 12 L30 7 L30 0Z',
};

// opts: x,y = Einschlag; a = Achse; len = Faktor; light = Lichtrichtung für Schatten
export function dartSVG({ st = LEEK,  x = 0, y = 0, a = [0.38, -0.5, 0.78], len = 1, shadow = true, spin = 45 } = {}) {
  const id = 'dt' + (uid++);
  a = norm(a);
  let u = cross(a, [0, 0, 1]); if (Math.hypot(...u) < 1e-3) u = [0, 1, 0]; u = norm(u);
  const v = norm(cross(a, u));
  const k = len;
  const P = s => [x + a[0] * s * k, y + a[1] * s * k, a[2] * s * k];
  const S2 = p => [p[0], p[1]];
  const pa = norm([a[0], a[1]]); const lenxy = Math.hypot(a[0], a[1]);
  const n = lenxy < 1e-3 ? [1, 0] : [-pa[1], pa[0]];       // Bildschirm-Senkrechte zur Achse
  const az = Math.abs(a[2]);
  let defs = '', out = '';

  // --- Schatten (Licht von oben links vorne) auf z = 0
  const Ld = [-0.55, -0.9];
  const sh = p => [p[0] + p[2] * 0.22, p[1] + p[2] * 0.42];
  if (shadow) {
    const t0 = sh(P(0)), t1 = sh(P(G.sEnd)), t2 = sh(P(G.fEnd));
    out += `<g opacity=".34" filter="url(#${id}b)"><path d="M${f(t0[0])} ${f(t0[1])}L${f(t1[0])} ${f(t1[1])}" stroke="#000" stroke-width="${f(4.2 * k)}" stroke-linecap="round"/><path d="M${f(t1[0])} ${f(t1[1])}L${f(t2[0])} ${f(t2[1])}" stroke="#000" stroke-width="${f(6 * k)}" stroke-linecap="round"/></g>`;
    defs += `<filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f(2.2 * k)}"/></filter>`;
  }

  // Zylinder-/Kegelstück von s1 bis s2 mit Radien r1→r2, Verlauf quer zur Achse
  const seg = (s1, s2, r1, r2, stops, cap = true) => {
    const A = S2(P(s1)), B = S2(P(s2)); r1 *= k; r2 *= k;
    const gid = `${id}g${uid++}`, m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], rm = Math.max(r1, r2);
    defs += `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${f(m[0] + n[0] * rm)}" y1="${f(m[1] + n[1] * rm)}" x2="${f(m[0] - n[0] * rm)}" y2="${f(m[1] - n[1] * rm)}">${stops.map((c, i) => `<stop offset="${(i / (stops.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
    let d = `M${f(A[0] + n[0] * r1)} ${f(A[1] + n[1] * r1)}L${f(B[0] + n[0] * r2)} ${f(B[1] + n[1] * r2)}L${f(B[0] - n[0] * r2)} ${f(B[1] - n[1] * r2)}L${f(A[0] - n[0] * r1)} ${f(A[1] - n[1] * r1)}Z`;
    let s = `<path d="${d}" fill="url(#${gid})"/>`;
    if (cap && az > 0.05) {
      const rot = Math.atan2(pa[1], pa[0]) * 180 / Math.PI;
      s += `<ellipse cx="${f(B[0])}" cy="${f(B[1])}" rx="${f(r2 * az)}" ry="${f(r2)}" transform="rotate(${f(rot)} ${f(B[0])} ${f(B[1])})" fill="url(#${gid})"/>`;
    }
    return s;
  };
  // Rille um den Zylinder (sichtbare Hälfte)
  const ring = (s, r, col, w = .45, op = .8) => {
    const C = S2(P(s)); r *= k;
    const rot = Math.atan2(pa[1], pa[0]) * 180 / Math.PI;
    const p1 = [C[0] + n[0] * r, C[1] + n[1] * r], p2 = [C[0] - n[0] * r, C[1] - n[1] * r];
    const ry = Math.max(r * az, .15);
    return `<path d="M${f(p1[0])} ${f(p1[1])}A${f(ry)} ${f(r)} ${f(rot)} 0 0 ${f(p2[0])} ${f(p2[1])}" fill="none" stroke="${col}" stroke-width="${f(w * k)}" stroke-opacity="${op}"/>`;
  };

  // --- Flights (4 Flügel), affine Matrix: Spalte1 = Achse, Spalte2 = Flügelrichtung
  const wings = [];
  for (let i = 0; i < 4; i++) {
    const th = (spin + i * 90) * Math.PI / 180;
    const dk = [Math.cos(th) * u[0] + Math.sin(th) * v[0], Math.cos(th) * u[1] + Math.sin(th) * v[1], Math.cos(th) * u[2] + Math.sin(th) * v[2]];
    const O = P(G.fStart);
    const M = [a[0] * k, a[1] * k, dk[0] * k, dk[1] * k, O[0], O[1]];
    const nrm = cross(a, dk);
    const lit = Math.abs(nrm[0] * -0.4 + nrm[1] * -0.55 + nrm[2] * 0.73);
    wings.push({ depth: dk[2], M, lit });
  }
  const shp = flightShape[st.flight];
  const printArt = (flip) => {
    switch (st.print) {
      case 'leekW': return `<text x="20" y="8.2" text-anchor="middle" dominant-baseline="central" font-family="Rajdhani,Inter,sans-serif" font-weight="700" font-size="4.2" fill="#fff" ${flip ? 'transform="translate(0 16.4) scale(1 -1)"' : ''}>TheLeek</text>`;
      case 'leekLeaf': return `<path d="M13 3.5 C16 10 22 11 27 9 C24 5 18 3 13 3.5Z" fill="#d9f2bd" opacity=".9"/><path d="M13.6 3.9 C18 6.5 22 8 26.4 8.8" stroke="#3f7a1d" stroke-width=".5" fill="none"/>`;
      case 'stripes': return `<path d="M9 0 L17 12.5 L20 12.5 L12 0Z" fill="#d42a22"/><path d="M14 0 L22 12.5 L25 12.5 L17 0Z" fill="#d42a22"/>`;
      case 'yellow': return `<path d="M4 0 L10 8.5 L30 8.5 L30 5.5 L12 5.5 L8 0Z" fill="#ffd21f"/>`;
      case 'x': return `<path d="M8 2 L28 10 M8 10 L28 2" stroke="#111" stroke-width="2.2" stroke-linecap="round" opacity=".85" transform="scale(1,${st.flight === 'kite' ? .8 : 1})"/>`;
      default: return '';
    }
  };
  const clipId = `${id}fc`;
  defs += `<clipPath id="${clipId}"><path d="${shp}"/></clipPath>`;
  const wing = w => `<g transform="matrix(${w.M.map(f).join(' ')})" opacity="${st.flOp || 1}"><path d="${shp}" fill="${st.fl}" stroke="${st.flEdge}" stroke-width=".35" stroke-linejoin="round"/><g clip-path="url(#${clipId})">${printArt(w.M[0] * w.M[3] - w.M[1] * w.M[2] < 0)}</g><path d="${shp}" fill="#000" opacity="${(0.55 - w.lit * 0.55).toFixed(2)}"/><path d="M0 0 L30 0" stroke="#000" stroke-opacity=".35" stroke-width=".6"/></g>`;
  wings.sort((p, q) => p.depth - q.depth);
  const back = wings.filter(w => w.depth < 0), front = wings.filter(w => w.depth >= 0);

  // --- Spitze
  const tipStops = ['#ffffff', '#c7ccd0', '#7a8288', '#3c4247'];
  out += seg(0, 1.2, 0.18, 0.45, tipStops, false) + seg(1.2, G.tip, 0.45, 0.95, tipStops);
  // --- Barrel
  const bs = st.barrel;
  if (st.shape === 'torpedo') {
    out += seg(G.tip, G.tip + 4, 1.4, 2.5, bs, false) + seg(G.tip + 4, G.tip + 12, 2.5, 2.85, bs, false) + seg(G.tip + 12, G.bEnd - 2, 2.85, 2.1, bs, false) + seg(G.bEnd - 2, G.bEnd, 2.1, 1.7, bs);
  } else {
    out += seg(G.tip, G.tip + 3, 1.5, 2.35, bs, false) + seg(G.tip + 3, G.bEnd - 2, 2.35, 2.35, bs, false) + seg(G.bEnd - 2, G.bEnd, 2.35, 1.8, bs);
  }
  const rAt = s => st.shape === 'torpedo' ? (s < G.tip + 12 ? 2.5 + (s - G.tip - 4) / 8 * .35 : 2.85 - (s - G.tip - 12) / 8 * .75) : 2.35;
  if (st.grip === 'rings') for (let s = G.tip + 5; s < G.bEnd - 3; s += 2.3) out += ring(s, rAt(s) + .02, st.gripCol, .75, .9);
  if (st.grip === 'rear') for (let s = G.tip + 12; s < G.bEnd - 3; s += 1.6) out += ring(s, 2.37, st.gripCol, .5, .85);
  if (st.grip === 'knurl') for (let s = G.tip + 6; s < G.bEnd - 4; s += 1.05) out += ring(s, rAt(s) + .02, st.gripCol, .32, .55);
  if (st.grip === 'shark') for (let s = G.tip + 5; s < G.bEnd - 3; s += 2.8) { out += ring(s, 2.37, st.gripCol, 1.1, .95) + ring(s + .9, 2.37, '#fff', .25, .35); }
  // Glanzlicht
  {
    const A = S2(P(G.tip + 3)), B = S2(P(G.bEnd - 2)), o = 2.35 * k * 0.45;
    out += `<path d="M${f(A[0] + n[0] * o)} ${f(A[1] + n[1] * o)}L${f(B[0] + n[0] * o)} ${f(B[1] + n[1] * o)}" stroke="#fff" stroke-opacity=".55" stroke-width="${f(.45 * k)}" stroke-linecap="round"/>`;
  }
  // --- hintere Flights, Schaft, vordere Flights
  out += back.map(wing).join('');
  out += seg(G.bEnd, G.bEnd + 2.5, 1.05, 1.05, [st.ring, '#555', st.ring], false) + seg(G.bEnd + 2.5, G.sEnd, 1.0, 1.15, [st.shaft[0], st.shaft[1], st.shaft[1]]);
  out += ring(G.sEnd - 3.5, 1.15, st.ring, .5, .9);
  out += front.map(wing).join('');
  // Einschlag
  out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(.7 * k)}" fill="#000" opacity=".55"/>`;
  return `<defs>${defs}</defs><g class="dart3d">${out}</g>`;
}
