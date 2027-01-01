// Profilbild pro Spieler (lokal, verkleinert als JPEG-Data-URL)
import { h } from './ui.js';
import { profiles } from './profile.js';

const key = id => `leek-avatar-${id}`;
export const getAvatar = (id = profiles.current.id) => { try { return localStorage.getItem(key(id)) || ''; } catch { return ''; } };
export const setAvatar = (url, id = profiles.current.id) => { try { url ? localStorage.setItem(key(id), url) : localStorage.removeItem(key(id)); } catch { /* Speicher voll */ } };

// Datei → quadratisch zugeschnitten, 320 px, JPEG
export function readAvatar(file, size = 320) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Bild nicht lesbar')); };
    img.src = url;
  });
}

const initials = n => String(n || '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
// Avatar-Inhalt: Bild, sonst Initialen, sonst Icon
export function avatarInner(name, fallback) {
  const src = getAvatar();
  if (src) return h('img', { class: 'av-img', src, alt: '' });
  return name ? initials(name) : fallback;
}
