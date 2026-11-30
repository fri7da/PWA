// sw.js - Cache API y Background Sync hacia Firestore

importScripts('https://cdn.jsdelivr.net/npm/idb@7/build/umd.js');

// ==========================================
// 1. CONFIGURACIÓN DE CACHÉ
// ==========================================

const CACHE_NAME = 'devconnect-shell-v10';

const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/css/style.css',
    '/js/app.js',
    '/js/db.js',
    '/js/firebase-config.js',
    '/manifest.json',
    '/images/gato192.png',
    '/images/naranjas.png'
];

// ==========================================
// 2. CONFIGURACIÓN DE FIRESTORE
// ==========================================

const FIREBASE_PROJECT_ID = 'devconnect-62d7f';

const FIRESTORE_COLLECTION = 'posts';

const FIRESTORE_ENDPOINT =
    `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/${FIRESTORE_COLLECTION}`;

// ==========================================
// 3. INSTALACIÓN
// ==========================================

self.addEventListener('install', event => {

    console.log('[SW] Guardando recursos estáticos...');

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting())
    );
});

// ==========================================
// 4. ACTIVACIÓN
// ==========================================

self.addEventListener('activate', event => {

    console.log('[SW] Activado y listo.');

    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key =>
                        key.startsWith('devconnect-shell-') &&
                        key !== CACHE_NAME
                    )
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

// ==========================================
// 5. ESTRATEGIA CACHE FIRST
// ==========================================

self.addEventListener('fetch', event => {

    if (
        event.request.method !== 'GET' ||
        event.request.url.includes('googleapis.com') ||
        event.request.url.includes('firebaseio.com') ||
        event.request.url.includes('firebaseapp.com')
    ) {
        return;
    }

    event.respondWith(
        caches.open(CACHE_NAME)
            .then(cache => cache.match(event.request))
            .then(cachedResponse => {
                return cachedResponse || fetch(event.request);
            })
    );
});

// ==========================================
// 6. EVENTO BACKGROUND SYNC
// ==========================================

self.addEventListener('sync', event => {

    console.log('[SW-Sync] Evento detectado:', event.tag);

    if (event.tag === 'sync-firebase-posts') {

        event.waitUntil(
            sincronizarPostsConFirestore()
        );
    }
});

// ==========================================
// 7. SINCRONIZACIÓN CON FIRESTORE
// ==========================================

async function sincronizarPostsConFirestore() {

    try {

        const db = await idb.openDB('DevConnectDB', 3);

        const postsPendientes = await db.getAll('sync-posts');

        if (postsPendientes.length === 0) {

            console.log('[SW-Sync] No hay publicaciones pendientes.');

            return;
        }

        console.log(
            `[SW-Sync] Sincronizando ${postsPendientes.length} publicaciones...`
        );

        for (const post of postsPendientes) {

            // Formato requerido por Firestore REST API

            const payloadFirestore = {
                fields: {
                    autor: {
                        stringValue: post.autor || 'Anónimo'
                    },
                    contenido: {
                        stringValue: post.contenido
                    },
                    avatar: {
                        stringValue: post.avatar || '?'
                    },
                    fecha: {
                        timestampValue: post.fecha
                    }
                }
            };

            // Utilizamos el mismo ID para evitar duplicados

            const endpoint =
                `${FIRESTORE_ENDPOINT}/${encodeURIComponent(post.id)}`;

            const respuesta = await fetch(endpoint, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payloadFirestore)
            });

            if (!respuesta.ok) {

                const detalle = await respuesta.text();

                console.error('[SW-Sync] Error de Firestore:', detalle);

                throw new Error('Fallo al sincronizar con Firestore');
            }

            const data = await respuesta.json();

            console.log(
                '[SW-Sync] ¡Éxito! Documento guardado:',
                data.name
            );

            // Actualizar IndexedDB después del envío exitoso

            const tx = db.transaction(
                ['posts', 'sync-posts'],
                'readwrite'
            );

            await tx.objectStore('posts').put({
                ...post,
                pendienteSync: false
            });

            await tx.objectStore('sync-posts').delete(post.id);

            await tx.done;

            console.log(
                `[SW-Sync] Publicación ${post.id} retirada de la cola.`
            );
        }

        console.log('[SW-Sync] Cola sincronizada con éxito.');

        // Notificar a la interfaz

        const clientes = await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true
        });

        for (const cliente of clientes) {

            cliente.postMessage({
                type: 'SYNC_COMPLETADO'
            });
        }

    } catch (error) {

        console.error('[SW-Sync] Fallo de sincronización:', error);

        // Permitir que el navegador reintente posteriormente
        throw error;
    }
}