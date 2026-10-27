
// sw.js - DevConnect con estrategia Cache First
const CACHE_NAME = 'devconnect-shell-v5';

const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/css/style.css',
    '/js/app.js',
    '/manifest.json',
    '/images/naranjas.png',
    '/images/gato192.png'
];

// FASE 1: Instalación y precaché
self.addEventListener('install', event => {
    console.log('SW: Instalando y guardando archivos...');

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(STATIC_ASSETS))
            .then(() => {
                console.log('SW: Archivos guardados correctamente.');
                return self.skipWaiting();
            })
    );
});

// FASE 2: Activación
self.addEventListener('activate', event => {
    console.log('SW: Activado.');

    event.waitUntil(
        caches.keys().then(names =>
            Promise.all(
                names
                    .filter(name =>
                        name.startsWith('devconnect-shell-') &&
                        name !== CACHE_NAME
                    )
                    .map(name => caches.delete(name))
            )
        ).then(() => self.clients.claim())
    );
});

// FASE 3: Fetch - Estrategia Cache First
self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;

    event.respondWith(
        caches.match(event.request)
            .then(responseInCache => {
                if (responseInCache) {
                    console.log(
                        'SW: Sirviendo desde Caché ->',
                        event.request.url
                    );
                    return responseInCache;
                }

                console.log(
                    'SW: No está en caché. Buscando en Red ->',
                    event.request.url
                );

                return fetch(event.request);
            })
            .catch(error => {
                console.error(
                    'SW: Recurso no disponible:',
                    error
                );

                return Response.error();
            })
    );
});
