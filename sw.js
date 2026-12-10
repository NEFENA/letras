const CACHE_NAME = 'pequenos-genios-v1';

const ARCHIVOS = [
  './',
  './index.html',
  './icono.jpg',
  './audios/menu.mp3',
  './audios/1.mp3',
  './audios/2.mp3',
  './audios/3.mp3',
  './audios/4.mp3',
  './audios/5.mp3'
];

// Descargar y almacenar todos los recursos.
self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(
        ARCHIVOS.map(url =>
          new Request(url, { cache: 'reload' })
        )
      );

      await self.skipWaiting();
    })()
  );
});

// Eliminar versiones antiguas de la caché.
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith('pequenos-genios-') &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// Permitir reproducción offline de archivos MP3.
async function audioParcial(request, response) {
  const buffer = await response.arrayBuffer();
  const total = buffer.byteLength;
  const range = request.headers.get('range');
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);

  if (!match || (!match[1] && !match[2])) {
    return new Response(null, {
      status: 416,
      headers: {
        'Content-Range': `bytes */${total}`
      }
    });
  }

  let inicio = match[1]
    ? Number(match[1])
    : Math.max(0, total - Number(match[2]));

  let fin = match[1] && match[2]
    ? Math.min(Number(match[2]), total - 1)
    : total - 1;

  if (inicio >= total || inicio > fin) {
    return new Response(null, {
      status: 416,
      headers: {
        'Content-Range': `bytes */${total}`
      }
    });
  }

  return new Response(
    buffer.slice(inicio, fin + 1),
    {
      status: 206,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(fin - inicio + 1),
        'Content-Range': `bytes ${inicio}-${fin}/${total}`,
        'Accept-Ranges': 'bytes'
      }
    }
  );
}

// Cargar recursos con o sin internet.
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (
    url.origin !== self.location.origin ||
    !url.href.startsWith(self.registration.scope)
  ) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // Reproducir música almacenada.
      if (url.pathname.endsWith('.mp3')) {
        const audio = await cache.match(request, {
          ignoreSearch: true
        });

        if (audio) {
          if (request.headers.has('range')) {
            return audioParcial(request, audio);
          }

          return audio;
        }

        return fetch(request);
      }

      // Buscar actualizaciones del HTML.
      if (request.mode === 'navigate') {
        try {
          const response = await fetch(request);

          if (response.ok) {
            await cache.put(
              './index.html',
              response.clone()
            );
          }

          return response;
        } catch {
          return (
            await cache.match('./index.html') ||
            await cache.match('./') ||
            Response.error()
          );
        }
      }

      // Utilizar recursos guardados.
      const guardado = await cache.match(request);

      if (guardado) return guardado;

      const response = await fetch(request);

      if (response.ok && response.status === 200) {
        await cache.put(request, response.clone());
      }

      return response;
    })()
  );
});
