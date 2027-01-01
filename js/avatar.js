// Profilbild pro Spieler (lokal, verkleinert als JPEG-Data-URL)
import { h } from './ui.js';
import { profiles } from './profile.js';

const key = id => `leek-avatar-${id}`;
export const getAvatar = (id = profiles.current.id) => { try { return localStorage.getItem(key(id)) || ''; } catch { return ''; } };
export const setAvatar = (url, id = profiles.current.id) => { try { url ? localStorage.setItem(key(id), url) : localStorage.removeItem(key(id)); } catch { /* Speicher voll */ } };

// Datei → Zuschneide-Dialog mit Kreis (verschieben + zoomen wie bei WhatsApp) → 320 px JPEG.
// Liefert null, wenn abgebrochen.
export function readAvatar(file, size = 320) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Bild nicht lesbar')); };
    img.onload = () => cropDialog(img, size).then(r => { URL.revokeObjectURL(url); res(r); });
    img.src = url;
  });
}

function cropDialog(img, size) {
  return new Promise(resolve => {
    const V = Math.min(window.innerWidth - 100, 320); // Sichtfeld (Kreis-Durchmesser)
    const base = V / Math.min(img.width, img.height); // Kürzere Seite füllt den Kreis
    let z = 1, x = 0, y = 0; // Zoom, Versatz (px im Sichtfeld, Mitte = 0)
    const pic = h('img', { class: 'cr-img', src: img.src, alt: '', draggable: 'false' });
    const view = h('div', { class: 'cr-view', style: { width: `${V}px`, height: `${V}px` } }, pic, h('div', { class: 'cr-mask' }));
    const clamp = () => {
      const w = img.width * base * z, hh = img.height * base * z;
      const mx = Math.max(0, (w - V) / 2), my = Math.max(0, (hh - V) / 2);
      x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
    };
    const paint = () => { clamp(); pic.style.width = `${img.width * base}px`; pic.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${z})`; };
    const zoom = h('input', { type: 'range', min: 1, max: 4, step: 0.01, value: 1, class: 'cr-zoom', 'aria-label': 'Zoom' });
    zoom.addEventListener('input', () => { z = Number(zoom.value); paint(); });
    // Ziehen & Zwei-Finger-Zoom
    const pts = new Map(); let last = null;
    view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = null; });
    view.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { x += e.clientX - prev.x; y += e.clientY - prev.y; }
      else { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (last) { z = Math.max(1, Math.min(4, z * d / last)); zoom.value = z; } last = d; }
      paint();
    });
    const up = e => { pts.delete(e.pointerId); last = null; };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    view.addEventListener('wheel', e => { e.preventDefault(); z = Math.max(1, Math.min(4, z * (e.deltaY < 0 ? 1.08 : 0.93))); zoom.value = z; paint(); }, { passive: false });
    const done = r => { back.remove(); resolve(r); };
    const ok = () => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const sc = base * z; // Bild-px → Sichtfeld-px
      const sw = V / sc;   // Ausschnittbreite in Bild-px
      const sx = img.width / 2 - (V / 2 + x) / sc, sy = img.height / 2 - (V / 2 + y) / sc;
      c.getContext('2d').drawImage(img, sx, sy, sw, sw, 0, 0, size, size);
      done(c.toDataURL('image/jpeg', 0.88));
    };
    const back = h('div', { class: 'modal-back cr-back' },
      h('div', { class: 'modal cr-modal', role: 'dialog', 'aria-modal': 'true' },
        h('h3', {}, 'Bild ausrichten'),
        h('p', { class: 'muted small-text' }, 'Verschieben und zoomen, bis dein Gesicht im Kreis sitzt.'),
        view,
        h('div', { class: 'cr-zrow' }, h('span', {}, '−'), zoom, h('span', {}, '+')),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn ghost', onClick: () => done(null) }, 'Abbrechen'),
          h('button', { class: 'btn primary', onClick: ok }, 'Übernehmen'))));
    document.getElementById('modal-root').append(back);
    paint();
  });
}

const initials = n => String(n || '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
// Avatar-Inhalt: Bild, sonst Initialen, sonst Icon
export function avatarInner(name, fallback) {
  const src = getAvatar();
  if (src) return h('img', { class: 'av-img', src, alt: '' });
  return name ? initials(name) : fallback;
}
