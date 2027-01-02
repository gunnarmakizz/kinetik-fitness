const CACHE_NAME = 'kinetik-shell-v44';
// The build fills this in with its JS and CSS files (see vite.config.js)
const BUILD_FILES = [];
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/privacy.html',
  ...BUILD_FILES
];
const SLOW_MS = 3000;

// Save the whole app or nothing. If any file fails, the version already on the phone stays in charge.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Pages come from the network, or from the phone when the network fails, stalls or is too busy
async function openPage(request) {
  const saved = await caches.match(request, { ignoreSearch: true }) || await caches.match('/');
  const live = fetch(request);
  if (!saved) return live;
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS, saved));
  return Promise.race([live.then((res) => (res.status >= 400 ? saved : res)), slow]).catch(() => saved);
}

// Built files have a unique name per version, so a saved one is always right
async function openAsset(request) {
  const saved = await caches.match(request);
  if (saved) return saved;
  // While a new version goes out, its page can arrive a moment before its files do
  let res = await fetch(request);
  for (let tries = 0; !res.ok && tries < 4; tries++) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    res = await fetch(request);
  }
  if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {
    const copy = res.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === '/open' || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') event.respondWith(openPage(request));
  else if (url.pathname.startsWith('/assets/')) event.respondWith(openAsset(request));
  else event.respondWith(fetch(request).catch(async () => await caches.match(request) || Response.error()));
});
