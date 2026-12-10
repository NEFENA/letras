const CORE = 'genios-core-v2';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE);

    await c.addAll(
      ['./', './index.html', './icono.jpg']
        .map(x => new Request(x, {
          cache: 'reload'
        }))
    );

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);

  if (
    r.method !== 'GET' ||
    !u.href.startsWith(self.registration.scope)
  ) return;

  if (u.pathname.endsWith('.mp3')) return;

  e.respondWith((async () => {
    const c = await caches.open(CORE);

    try {
      const res = await fetch(r);

      if (res.ok && res.status === 200) {
        await c.put(
          r.mode === 'navigate' ? './index.html' : r,
          res.clone()
        );
      }

      return res;

    } catch {
      return await c.match(
        r.mode === 'navigate' ? './index.html' : r
      ) || Response.error();
    }
  })());
});
