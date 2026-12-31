'use strict';
// Cache only this application's static assets. Never cache Google or private Drive responses.
// Bump the cache version and asset URLs on each application release.
const CACHE = 'pasta-musical-shell-offline-1';
const scope = new URL(self.registration.scope);
const assets = [
  './', './index.html', './style.css?v=offline-1', './music.js?v=chords-2',
  './offline.js?v=offline-1', './library.js?v=offline-1', './google-config.js',
  './drive.js?v=offline-1', './app.js?v=offline-1', './assets/mark.png',
  './assets/nunito.woff2', './assets/piano.jpg'
].map(path => new URL(path, scope).href);
const assetSet = new Set(assets);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(assets.map(url => new Request(url, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('pasta-musical-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (req.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL('./index.html', scope).pathname)) {
    // Prefer the published page online; the precached coherent release is the offline fallback.
    event.respondWith((async () => {
      const fallback = (await (await caches.open(CACHE)).match(new URL('./index.html', scope).href));
      if (self.navigator.onLine === false && fallback) return fallback;
      const controller = new AbortController();
      const deadline = setTimeout(() => controller.abort(), 3500);
      try { const response = await fetch(req, {signal: controller.signal}); return response.ok ? response : fallback || response; }
      catch { return fallback || Response.error(); }
      finally { clearTimeout(deadline); }
    })());
    return;
  }
  if (assetSet.has(url.href)) event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(req)) || fetch(req)));
});