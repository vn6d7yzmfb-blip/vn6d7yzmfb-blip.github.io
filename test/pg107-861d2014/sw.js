/* Panda Go — offline cache so the game also works from the iPhone / iPad Home Screen without internet. */
const CACHE = 'pandago-v67';
const FILES = ['./', 'assets/apple-touch-icon.png', 'assets/cheer.png', 'assets/dash.png', 'assets/defeated.png', 'assets/dodge.png', 'assets/fall.png', 'assets/guard.png', 'assets/happy.png', 'assets/hero_panda.png', 'assets/icon-512.png', 'assets/idle.png', 'assets/jump.png', 'assets/jumpatk.png', 'assets/land.png', 'assets/ready.png', 'assets/roll.png', 'assets/run.png', 'assets/sad.png', 'assets/slide.png', 'assets/stance.png', 'assets/stunned.png', 'assets/thinking.png', 'assets/title_logo.png', 'assets/walk.png', 'assets/yell.png', 'css/style.css', 'index.html', 'js/art.js', 'js/audio.js', 'js/config.js', 'js/fx.js', 'js/game.js', 'js/story.js', 'js/mood.js', 'js/recon.js', 'js/wild.js', 'js/i18n.js', 'js/i18n_eu.js', 'js/i18n_asia.js', 'js/i18n_more.js', 'js/i18n_shop.js', 'js/i18n_nord.js', 'js/i18n_world.js', 'js/i18n_x5.js', 'js/levels.js', 'js/ui.js', 'js/voice.js', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(res => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
