const CACHE_NAME = 'bbn-game-v2';
const ASSETS = [
  './index.html',
  './style.css',
  './app.js',
  './common.js',
  './manifest.json',
  './logo.png',
  './about.html',
  './privacy.html',
  './terms.html',
  './contact.html',
  './level1.html',
  './level2.html',
  './level3.html',
  './level4.html',
  './level5.html',
  './level6.html',
  './level7.html',
  './level8.html',
  './level9.html',
  './level10.html',
  './level1.js',
  './level2.js',
  './level3.js',
  './level4.js',
  './level5.js',
  './level6.js',
  './level7.js',
  './level8.js',
  './level9.js',
  './level10.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
