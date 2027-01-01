// Display immer an: Screen Wake Lock API + Fallback (stummes Loop-Video, z. B. ältere iPhones).
let sentinel = null;
let wanted = false;
let video = null;

async function acquire() {
  if (!wanted || document.visibilityState !== 'visible') return;
  if ('wakeLock' in navigator) {
    if (sentinel) return;
    try {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => { sentinel = null; if (wanted) setTimeout(acquire, 400); });
      return;
    } catch { sentinel = null; }
  }
  playVideo();
}

function playVideo() {
  if (!video) {
    video = document.createElement('video');
    video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); video.setAttribute('aria-hidden', 'true');
    video.muted = true; video.loop = true; video.src = 'media/awake.mp4';
    Object.assign(video.style, { position: 'fixed', width: '1px', height: '1px', opacity: '0.01', pointerEvents: 'none', left: '0', bottom: '0' });
    document.body.append(video);
  }
  if (video.paused) video.play().catch(() => {});
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(acquire, 350);
  else video?.pause();
});
// Manche Browser erlauben Wake Lock / Video erst nach einer Berührung
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (wanted && !sentinel) acquire(); }, { passive: true }));

export const wakeLock = {
  on() { wanted = true; acquire(); },
  async off() {
    wanted = false;
    try { await sentinel?.release(); } catch { /* egal */ }
    sentinel = null;
    video?.pause();
  },
};
