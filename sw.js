// Service Worker: alles vorab cachen → App läuft offline.
const CACHE = 'leek-darttraining-v57';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/ui.js', 'js/store.js', 'js/settings.js', 'js/checkouts.js', 'js/chart.js', 'js/wakelock.js', 'js/x01stats.js', 'js/caller.js', 'js/avatar.js', 'js/planicons.js', 'js/fullscreen.js',
  'js/sound.js', 'js/board.js', 'js/dart3d.js', 'js/info.js', 'js/weakness.js', 'js/plans.js', 'js/categories.js', 'js/calendar.js', 'js/badges.js', 'js/keys.js', 'js/pads.js', 'js/rng.js', 'js/learn/iboard.js', 'js/learn/finishmath.js', 'js/learn/transmath.js', 'js/learn/common.js', 'js/learn/games.js', 'js/learn/quizdata.js', 'data/quiz.json',
  'js/games/registry.js', 'js/games/timed.js', 'js/games/warmup.js', 'js/games/sequence.js', 'js/games/atc.js', 'js/games/pm41.js', 'js/games/switch.js',
  'js/games/checkouts.js', 'js/games/doubles.js', 'js/games/l121.js', 'js/games/drill.js', 'js/games/survival.js', 'js/games/hilo.js',
  'js/screens/summary.js', 'js/screens/history.js', 'js/screens/gamestats.js', 'js/games/score65.js', 'js/games/t4d.js', 'js/games/atcx.js', 'js/games/fussball.js', 'js/games/uebergang.js', 'js/games/rounds.js', 'js/games/shanghai.js', 'js/games/halveit.js', 'js/games/jdc.js', 'js/news.js', 'js/screens/admin.js', 'js/screens/versus.js', 'js/screens/custom.js', 'js/screens/learn.js', 'js/screens/week.js', 'js/leave.js', 'js/games/scoring.js', 'js/games/d27.js', 'js/games/setup.js', 'js/games/leave.js', 'js/x01.js', 'js/playercard.js', 'js/kpis.js', 'js/setupui.js', 'js/gameintro.js', 'js/learn/theory.js', 'js/games/x01game.js',
  'js/dash.js', 'js/cpu.js', 'js/profile.js', 'js/screens/dashboard.js', 'js/screens/academy.js', 'js/games/cricket.js', 'js/games/pressure.js', 'js/games/catch40.js', 'js/games/hundred.js', 'js/games/lucky.js', 'js/games/bullhunter.js', 'js/games/ratingtest.js',
  'fonts/bebas-neue.woff2', 'fonts/rajdhani-600.woff2', 'fonts/rajdhani-700.woff2', 'fonts/sora-600.woff2', 'fonts/inter-400.woff2', 'fonts/inter-600.woff2', 'fonts/caveat-slogan.woff2',
  'media/awake.mp4', 'icons/porro-wort.svg', 'icons/mascot.webp', 'icons/duel.webp', 'icons/thrower.webp', 'icons/tsv.webp', 'icons/heart.webp', 'icons/mascot-learn.webp', 'icons/mascot-board.webp',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/porro-icon.svg',
];

// Caller-Stimme: eigener Cache, bleibt über App-Updates erhalten und wird im Hintergrund geladen
const VOICE = 'leek-voice-v2';
const VOICE_KEYS = [...Array.from({ length: 181 }, (_, n) => `n${n}`), 'gameon', 'gameshot', 'match', 'bust'];
const fillVoice = () => caches.open(VOICE).then(async c => { for (const k of VOICE_KEYS) { const u = `voice/leek/${k}.mp3`; if (!(await c.match(u))) await c.add(u).catch(() => {}); } });

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
  fillVoice();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== VOICE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Netzwerk zuerst (für Updates), bei Offline aus dem Cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes('/voice/')) {
    e.respondWith(caches.open(VOICE).then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  const fresh = e.request.mode === 'navigate' ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request, { cache: 'no-cache' });
  e.respondWith(
    fresh
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
