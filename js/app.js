// js/app.js - DevConnect con Offline-First y Background Sync

console.log('[App] DevConnect inicializado.');

// ==========================================
// 1. REGISTRO DEL SERVICE WORKER
// ==========================================

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
        .then(registro => {
            console.log('[App] Service Worker registrado:', registro);
        })
        .catch(error => {
            console.error('Error al registrar SW:', error);
        });
}

// ==========================================
// 2. RENDERIZADO DEL FEED
// ==========================================

function renderizarFeed(posts) {
    const feed = document.getElementById('feed');

    if (!feed) return;

    feed.innerHTML = '';

    if (!posts || posts.length === 0) {
        feed.textContent = 'Todavía no hay publicaciones.';
        return;
    }

    posts.forEach(post => {
        const tarjeta = document.createElement('article');

        tarjeta.className = 'bg-white p-4 rounded-lg shadow mb-4';

        tarjeta.innerHTML = `
            <div class="flex items-center mb-3">
                <div class="avatar w-10 h-10 shrink-0 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold mr-3">
                </div>
                <div>
                    <h2 class="autor font-bold text-gray-800"></h2>
                    <p class="tiempo text-xs text-gray-500"></p>
                </div>
            </div>

            <p class="contenido text-gray-700 break-words"></p>

            <div class="estado mt-2"></div>
        `;

        tarjeta.querySelector('.avatar').textContent =
            (post.autor || '?').charAt(0).toUpperCase();

        tarjeta.querySelector('.autor').textContent =
            post.autor || 'Anónimo';

        tarjeta.querySelector('.tiempo').textContent =
            post.tiempo || 'Reciente';

        tarjeta.querySelector('.contenido').textContent =
            post.contenido;

        // Insignia de publicación pendiente
        if (post.pendienteSync) {
            tarjeta.querySelector('.estado').innerHTML = `
                <span class="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full font-semibold">
                    <i class="fa-solid fa-clock mr-1"></i>
                    Pendiente de red
                </span>
            `;
        }

        feed.appendChild(tarjeta);
    });

    console.log('[CSR] Publicaciones renderizadas:', posts.length);
}

// ==========================================
// 3. RECUPERAR DATOS DE INDEXEDDB
// ==========================================

async function cargarDesdeIndexedDB() {
    try {
        const posts = await obtenerPosts();
        const pendientes = await obtenerColaSync();

        const feedCompleto = new Map();

        posts.forEach(post => {
            feedCompleto.set(post.id, post);
        });

        pendientes.forEach(post => {
            feedCompleto.set(post.id, {
                ...post,
                pendienteSync: true,
                timestamp: new Date(post.fecha).getTime(),
                tiempo: new Date(post.fecha).toLocaleString('es-MX')
            });
        });

        const publicaciones = Array.from(feedCompleto.values());

        publicaciones.sort((a, b) =>
            (b.timestamp || new Date(b.fecha).getTime() || 0) -
            (a.timestamp || new Date(a.fecha).getTime() || 0)
        );

        renderizarFeed(publicaciones);

    } catch (error) {
        console.error('[IndexedDB] Error:', error);
    }
}

// ==========================================
// 4. SOLICITAR BACKGROUND SYNC
// ==========================================

async function solicitarSincronizacion() {
    try {
        if ('serviceWorker' in navigator && 'SyncManager' in window) {

            const registro = await navigator.serviceWorker.ready;

            await registro.sync.register('sync-firebase-posts');

            console.log('[App] Background Sync registrado.');

        } else {
            console.warn('Background Sync no está disponible.');
        }

    } catch (error) {
        console.error('[App] Error al registrar sync:', error);
    }
}

// ==========================================
// 5. MODAL DE PUBLICACIONES
// ==========================================

document.addEventListener('DOMContentLoaded', () => {

    const modal = document.getElementById('modal-publicacion');
    const btnNuevo = document.getElementById('btn-nueva-publicacion');
    const btnCancelar = document.getElementById('btn-cancelar');
    const formulario = document.getElementById('form-publicacion');

    const inputAutor = document.getElementById('autor');
    const inputContenido = document.getElementById('contenido');

    // Abrir modal
    btnNuevo.addEventListener('click', () => {
        modal.classList.remove('hidden');
        inputAutor.focus();
    });

    // Cerrar modal
    btnCancelar.addEventListener('click', () => {
        modal.classList.add('hidden');
    });

    // Crear publicación
    formulario.addEventListener('submit', async event => {

        event.preventDefault();

        const autor = inputAutor.value.trim();
        const contenido = inputContenido.value.trim();

        if (!autor || !contenido) return;

        const boton = formulario.querySelector('[type="submit"]');

        boton.disabled = true;

        const ahora = new Date();

        const post = {
            id: 'local-' + crypto.randomUUID(),
            autor: autor,
            contenido: contenido,
            avatar: autor.charAt(0).toUpperCase(),
            fecha: ahora.toISOString(),
            tiempo: ahora.toLocaleString('es-MX'),
            timestamp: ahora.getTime(),
            pendienteSync: true
        };

        try {

            // Guardar primero en la cola offline
            await guardarEnColaSync(post);

            // Guardar en el feed local
            await guardarPost(post);

            console.log('[App] Publicación guardada localmente.');

            // Actualizar interfaz inmediatamente
            await cargarDesdeIndexedDB();

            formulario.reset();
            modal.classList.add('hidden');

            // Solicitar envío al Service Worker
            await solicitarSincronizacion();

        } catch (error) {
            console.error('[App] Error al guardar:', error);
            alert('No se pudo completar el guardado local.');

        } finally {
            boton.disabled = false;
        }
    });

    // ==========================================
    // 6. BOTÓN DE SINCRONIZACIÓN MANUAL
    // ==========================================

    document.getElementById('btn-sync')
        .addEventListener('click', async () => {

            await solicitarSincronizacion();

            console.log('[App] Sincronización manual solicitada.');
        });

    // Cuando regrese Internet
    window.addEventListener('online', () => {
        console.log('[App] Conexión recuperada.');
        solicitarSincronizacion();
    });

    // Recibir mensajes del Service Worker
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', event => {

            if (event.data?.type === 'SYNC_COMPLETADO') {
                console.log('[App] Sincronización completada.');
                cargarDesdeIndexedDB();
            }
        });
    }

    // ==========================================
    // 7. CARGA INICIAL Y ONSNAPSHOT
    // ==========================================

    async function iniciarFeed() {

        await cargarDesdeIndexedDB();

        if (typeof dbFirestore === 'undefined') return;

        dbFirestore.collection('posts')
            .orderBy('fecha', 'desc')
            .onSnapshot(
                { includeMetadataChanges: true },
                async snapshot => {

                    if (snapshot.metadata.fromCache) return;

                    try {

                        const postsNube = snapshot.docs.map(doc => {

                            const data = doc.data();

                            const fecha = data.fecha?.toDate
                                ? data.fecha.toDate()
                                : new Date(data.fecha);

                            return {
                                id: doc.id,
                                autor: data.autor,
                                contenido: data.contenido,
                                fecha: fecha.toISOString(),
                                tiempo: fecha.toLocaleString('es-MX'),
                                timestamp: fecha.getTime(),
                                pendienteSync: false
                            };
                        });

                        // Actualizar publicaciones sincronizadas
                        await guardarPostsLocales(postsNube);

                        // Combinar con publicaciones pendientes
                        await cargarDesdeIndexedDB();

                        console.log('[onSnapshot] Feed actualizado.');

                    } catch (error) {
                        console.error('[onSnapshot] Error:', error);
                    }

                }, error => {
                    console.warn('[Firestore] Error de lectura:', error);
                    cargarDesdeIndexedDB();
                }
            );
    }

    iniciarFeed();
});