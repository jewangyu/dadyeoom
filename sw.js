/* 다녀옴 service worker: keeps the app working offline.
   The app itself is cached on install; fonts and the ticket reader from the CDN are cached the first time they load.
   7367f3f4208a is replaced by build.ps1 with a hash of the build, so every new build installs a fresh cache. */
const VERSION = '7367f3f4208a';
const APP = 'dy-app-' + VERSION;
const CDN = 'dy-cdn-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'tessdata.projectnaptha.com'];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(APP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
  // wait for the page to say so before taking over, so an open session isn't swapped mid-use
});
self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('dy-app-') && k !== APP) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', ev => { if (ev.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // the app: page navigations get index.html (the app routes with #), everything else cache-first
    if (req.mode === 'navigate') {
      ev.respondWith(caches.match('./index.html', { cacheName: APP }).then(r => r || fetch(req)));
      return;
    }
    ev.respondWith(caches.match(req, { cacheName: APP }).then(r => r || fetch(req)));
    return;
  }
  if (CDN_HOSTS.includes(url.hostname)) {
    // fonts and OCR files never change at a pinned version: serve from cache, fetch and keep on a miss
    ev.respondWith((async () => {
      const c = await caches.open(CDN);
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone()).catch(() => {});
      return res;
    })());
  }
});
