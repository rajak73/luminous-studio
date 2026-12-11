// LuminosBook service worker.
//
// - Page navigations (index.html) are NETWORK-FIRST, so a new deploy is picked
//   up on the next visit; the cached shell is used only when offline.
// - Vite's hashed build files under /assets/ never change, so they are
//   cache-first.
// - API calls, cross-origin requests and non-GET requests are not touched.
// - Bump CACHE_VERSION to drop every old cache on activation.
const CACHE_VERSION = 'v3';
const CACHE_NAME = `luminosbook-${CACHE_VERSION}`;
const APP_SHELL = ['/', '/index.html', '/favicon.svg', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('luminosbook-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

const putInCache = (request, response) => {
  if (response && response.status === 200 && response.type === 'basic') {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // API host, CDNs, images elsewhere
  if (url.pathname.startsWith('/api/')) return;

  // HTML navigations: network first, fall back to the cached shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => putInCache('/index.html', response))
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Fingerprinted build assets: cache first.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => putInCache(request, response)))
    );
    return;
  }

  // Everything else (icons, manifest, public files): network first, cache as fallback.
  event.respondWith(
    fetch(request)
      .then((response) => putInCache(request, response))
      .catch(() => caches.match(request))
  );
});
