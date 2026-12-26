const scope = new URL(self.registration.scope);
const index = new URL('index.html', scope);
const cachePrefix = `readflow:${scope.pathname}:`;
const cacheName = `${cachePrefix}${buildVersion}`;
const assets = new Set(buildFiles.map((path) => new URL(path, scope).href));

self.addEventListener('install', (event) => {
  const requests = [...assets].map((url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isReader = request.mode === 'navigate' && url.origin === scope.origin &&
    (url.pathname === scope.pathname || url.pathname === index.pathname);
  if (!isReader && !assets.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const response = await cache.match(isReader ? index.href : request);
    return response ?? fetch(request);
  })());
});
