/* Offline cache for Kokan. Bump VERSION when this file or PRECACHE changes. */
const VERSION = 'v3';
const CACHE = `kokan-${VERSION}`;
const scopeUrl = new URL('./', self.registration.scope);
const abs = (path) => new URL(path, scopeUrl).href;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './fonts/ebgaramond-italic-latin.woff2',
  './fonts/ebgaramond-latin.woff2',
  './fonts/vazirmatn-arabic.woff2',
  './fonts/vazirmatn-latin.woff2',
  './notation/0221cfcb46.png',
  './notation/06e8fe4f34.png',
  './notation/12c9bc3ffa.png',
  './notation/1541ae33af.png',
  './notation/17a82c09f9.png',
  './notation/21469062d7.png',
  './notation/25d21c556c.png',
  './notation/2822a61659.png',
  './notation/3291d16314.png',
  './notation/3c427c2b7d.png',
  './notation/44783dcbb9.png',
  './notation/4cde117c9f.png',
  './notation/5905c46b24.png',
  './notation/5959930730.png',
  './notation/5ae1434e8b.png',
  './notation/5f23f1b501.png',
  './notation/62f783c111.png',
  './notation/6a6dad5b05.png',
  './notation/6c55b3e519.png',
  './notation/6ddee0e501.png',
  './notation/7db6fd75cf.png',
  './notation/889944cdb6.png',
  './notation/898b7cb557.png',
  './notation/8d62e6d08f.png',
  './notation/8d9945f66c.png',
  './notation/8ebf3b3156.png',
  './notation/8ece38c3e3.png',
  './notation/937453ad44.png',
  './notation/98f21f671a.png',
  './notation/9c836c6125.png',
  './notation/9d1b86c823.png',
  './notation/9f0d4f8513.png',
  './notation/9f331ed868.png',
  './notation/a25a426406.png',
  './notation/a37f9f08a4.png',
  './notation/a52595ee28.png',
  './notation/b226fa413c.png',
  './notation/b4931cb926.png',
  './notation/b9155d2474.png',
  './notation/c0fa838c9f.png',
  './notation/c6a814073a.png',
  './notation/c8c5369513.png',
  './notation/cbb1c73b4d.png',
  './notation/d46c0a6211.png',
  './notation/d7894cbf8b.png',
  './notation/d840ca9271.png',
  './notation/dd363ff22d.png',
  './notation/e14caf5063.png',
  './notation/e4ee49373f.png',
  './notation/e9a09ef394.png',
  './notation/ef8de4150e.png',
  './notation/f766c4145f.png',
  './notation/f7745d0337.png',
  './notation/fd4a5900ca.png',
  './notation/ff164ded9a.png',
  './symbols/koron.png',
  './symbols/sori.png',
  './refs/original-references.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const urls = new Set(PRECACHE.map(abs));

      // Cache the page and the built script and style files it links to.
      try {
        const page = await fetch(abs(''), { cache: 'no-cache' });
        if (page.ok) {
          const html = await page.clone().text();
          await cache.put(abs(''), page.clone());
          await cache.put(abs('index.html'), page.clone());
          for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
            const raw = match[1];
            if (/^(data:|https?:|#)/.test(raw)) continue;
            const url = new URL(raw, abs('index.html')).href;
            if (url.startsWith(scopeUrl.href)) urls.add(url);
          }
        }
      } catch (error) {
        /* offline install: keep only what the list gives */
      }

      await Promise.all(
        [...urls].map(async (url) => {
          try {
            if (await cache.match(url)) return;
            const response = await fetch(url, { cache: 'no-cache' });
            if (response.ok) await cache.put(url, response);
          } catch (error) {
            /* one missing file must not stop the install */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('kokan-') && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

/** Hashed build files never change, so the cache is the first choice. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const fallback = await cache.match(request, { ignoreSearch: true });
    return fallback || Response.error();
  }
}

/** Other files keep their names, so the network is the first choice. */
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached =
      (await cache.match(request)) ||
      (await cache.match(request, { ignoreSearch: true }));
    return cached || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scopeUrl.origin) return;

  // Book PDFs are large downloads: let the browser handle them.
  const books = new URL('./pdf/', scopeUrl).pathname;
  if (url.pathname.startsWith(books)) return;

  // Pages: try the network first so a new build shows up, fall back to cache.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(CACHE);
            await cache.put(abs(''), response.clone());
            await cache.put(abs('index.html'), response.clone());
          }
          return response;
        } catch (error) {
          const cache = await caches.open(CACHE);
          const cached =
            (await cache.match(abs(''))) ||
            (await cache.match(abs('index.html'))) ||
            (await cache.match(request, { ignoreSearch: true }));
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  // Built files have a hash in the name: cache first.
  // Manifest, icons, notation and fonts keep their names: network first,
  // with the cached copy for offline use.
  const assets = new URL('./assets/', scopeUrl).pathname;
  event.respondWith(
    url.pathname.startsWith(assets)
      ? cacheFirst(request)
      : networkFirst(request),
  );
});
