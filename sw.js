const CACHE_NAME = 'tecdea-steamakers-users-pwa-v1';

// Recursos locales (bajo /steamakers/) y externos (CDN) a almacenar en caché
const ASSETS_TO_CACHE = [
  '/steamakers/',
  '/steamakers/index.html',
  '/steamakers/manifest.json',
  '/steamakers/img/icon.svg',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap',
  'https://unpkg.com/lucide@latest'
];

// Evento de instalación: guarda los recursos iniciales en caché
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        ASSETS_TO_CACHE.map((url) =>
          cache.add(url).catch((err) => console.warn('No se pudo cachear recurso inicial:', url, err))
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// Evento de activación: limpia únicamente las versiones antiguas de ESTA sub-aplicación
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith('tecdea-steamakers-users-pwa-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Estrategia Stale-While-Revalidate aislada al ámbito /steamakers/ y CDNs necesarios
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  const isSameOrigin = requestUrl.origin === self.location.origin;

  // Ignorar peticiones del mismo dominio que no pertenezcan a /steamakers/ para no interferir con el portal
  if (isSameOrigin && !requestUrl.pathname.startsWith('/steamakers/')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          // Guardar respuestas válidas (incluidas opacas de CDNs) en caché
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Si no hay red y es navegación dentro de /steamakers/, devolver la página principal cacheada
          if (event.request.mode === 'navigate') {
            return caches.match('/steamakers/index.html');
          }
        });

      return cachedResponse || fetchPromise;
    })
  );
});