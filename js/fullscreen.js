// Vollbild (Browser). Auf iPhone nicht verfügbar – dort hilft „Zum Home-Bildschirm“.
import { h, ICONS } from './ui.js';

export const canFullscreen = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
export const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export function enterFullscreen() {
  if (!canFullscreen() || isFullscreen()) return;
  const el = document.documentElement;
  try { (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' })?.catch?.(() => {}); } catch { /* vom Browser abgelehnt */ }
}
export function exitFullscreen() {
  if (!isFullscreen()) return;
  try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch { /* egal */ }
}
export const toggleFullscreen = () => (isFullscreen() ? exitFullscreen() : enterFullscreen());

ICONS.fsOpen = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
ICONS.fsClose = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';

// Knopf, der sein Symbol beim Umschalten selbst anpasst
export function fullscreenBtn(cls = 'icon-btn fs-btn') {
  if (!canFullscreen()) return null;
  const b = h('button', { class: cls, 'aria-label': 'Vollbild', title: 'Vollbild (F)', 'data-key': 'f', onClick: () => toggleFullscreen() });
  const paint = () => { b.innerHTML = isFullscreen() ? ICONS.fsClose : ICONS.fsOpen; b.setAttribute('aria-label', isFullscreen() ? 'Vollbild beenden' : 'Vollbild'); };
  paint();
  const on = () => { if (!b.isConnected) return document.removeEventListener('fullscreenchange', on); paint(); };
  document.addEventListener('fullscreenchange', on);
  return b;
}
