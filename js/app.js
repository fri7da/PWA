// js/app.js - DevConnect
// Offline-First, Background Sync y módulos de interfaz

console.log('[App] DevConnect inicializado.');

let postsCache = [];

// =====================================================
// REGISTRO DEL SERVICE WORKER
// =====================================================

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
        .then(registro => {
            console.log('[App] Service Worker registrado:', registro);
        })
        .catch(error => {
            console.error('Error al registrar SW:', error);
        });
}

// =====================================================
// RENDERIZADO DEL FEED
// =====================================================

function renderizarFeed(posts) {

    const feed = document.getElementById('feed');

    if (!feed) return;

    feed.innerHTML = '';

    if (!posts || posts.length === 0) {
        feed.textContent = 'No se encontraron publicaciones.';
        return;
    }

    posts.forEach(post => {

        const tarjeta = document.createElement('article');

        tarjeta.className = 'bg-white p-4 rounded-lg shadow mb-4';

        tarjeta.innerHTML = `
            <div class="flex items-center mb-3">
                <div class="avatar w-10 h-10 shrink-0 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold mr-3"></div>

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
            post.contenido || '';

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

// =====================================================
// RECUPERAR PUBLICACIONES DE INDEXEDDB
// =====================================================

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

        postsCache = Array.from(feedCompleto.values());

        postsCache.sort((a, b) =>
            (b.timestamp || new Date(b.fecha).getTime() || 0) -
            (a.timestamp || new Date(a.fecha).getTime() || 0)
        );

        aplicarFiltroBusqueda();

    } catch (error) {

        console.error('[IndexedDB] Error:', error);
    }
}

// =====================================================
// BACKGROUND SYNC
// =====================================================

async function solicitarSincronizacion() {

    if ('serviceWorker' in navigator && 'SyncManager' in window) {

        const registro = await navigator.serviceWorker.ready;

        await registro.sync.register('sync-firebase-posts');

        console.log('[App] Background Sync registrado.');

    } else {

        console.warn('Background Sync no disponible.');
    }
}

// =====================================================
// MÓDULO 1: BOTÓN RECARGAR / SINCRONIZAR
// =====================================================

function inicializarBotonRecargar() {

    const btnRecargar = document.getElementById('btn-recargar');
    const iconoRecargar = document.getElementById('icono-recargar');

    if (!btnRecargar) return;

    btnRecargar.addEventListener('click', async () => {

        console.log('[UI] Botón Recargar presionado.');

        btnRecargar.disabled = true;

        iconoRecargar?.classList.add('fa-spin');

        try {

            await cargarDesdeIndexedDB();

            await solicitarSincronizacion();

            console.log('[UI] Feed recargado con éxito.');

        } catch (error) {

            console.warn('[UI] Error durante la recarga:', error);

        } finally {

            setTimeout(() => {

                iconoRecargar?.classList.remove('fa-spin');

                btnRecargar.disabled = false;

            }, 800);
        }
    });
}

// =====================================================
// MÓDULO 2: BÚSQUEDA REACTIVA
// =====================================================

function aplicarFiltroBusqueda() {

    const inputBusqueda = document.getElementById('input-busqueda');

    const termino = (inputBusqueda?.value || '')
        .toLowerCase()
        .trim();

    const filtrados = postsCache.filter(post => {

        const autor = (post.autor || '').toLowerCase();
        const contenido = (post.contenido || '').toLowerCase();

        return autor.includes(termino) ||
               contenido.includes(termino);
    });

    renderizarFeed(filtrados);
}

function inicializarBuscador() {

    const navBuscar = document.getElementById('nav-buscar');
    const navInicio = document.getElementById('nav-inicio');

    const barraBusqueda = document.getElementById('barra-busqueda');
    const inputBusqueda = document.getElementById('input-busqueda');
    const btnLimpiar = document.getElementById('btn-limpiar-busqueda');

    if (!navBuscar || !barraBusqueda || !inputBusqueda || !btnLimpiar) {
        return;
    }

    function limpiarBusqueda() {

        inputBusqueda.value = '';

        btnLimpiar.classList.add('hidden');

        aplicarFiltroBusqueda();
    }

    // Mostrar u ocultar buscador
    navBuscar.addEventListener('click', () => {

        barraBusqueda.classList.toggle('hidden');

        if (!barraBusqueda.classList.contains('hidden')) {

            inputBusqueda.focus();

        } else {

            limpiarBusqueda();
        }
    });

    // Filtrado mientras el usuario escribe
    inputBusqueda.addEventListener('input', () => {

        const termino = inputBusqueda.value.trim();

        btnLimpiar.classList.toggle(
            'hidden',
            termino.length === 0
        );

        aplicarFiltroBusqueda();
    });

    // Limpiar búsqueda
    btnLimpiar.addEventListener('click', () => {

        limpiarBusqueda();

        inputBusqueda.focus();
    });

    // Regresar al inicio
    navInicio?.addEventListener('click', event => {

        event.preventDefault();

        barraBusqueda.classList.add('hidden');

        limpiarBusqueda();

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
}

// =====================================================
// MÓDULO 3: PERFIL DE USUARIO
// =====================================================

function inicializarPerfil() {

    const navPerfil = document.getElementById('nav-perfil');
    const modalPerfil = document.getElementById('modal-perfil');
    const btnCerrar = document.getElementById('btn-cerrar-perfil');

    const formPerfil = document.getElementById('form-perfil');

    const inputNombre = document.getElementById('perfil-nombre');
    const inputRol = document.getElementById('perfil-rol');
    const inputBio = document.getElementById('perfil-bio');

    const avatar = document.getElementById('avatar-perfil');

    const inputAutor = document.getElementById('autor');

    const btnGuardar = document.getElementById('btn-guardar-perfil');

    if (!navPerfil || !modalPerfil || !formPerfil) return;

    function actualizarAvatarVisual(nombre) {

        avatar.textContent = nombre
            ? nombre.charAt(0).toUpperCase()
            : 'U';
    }

    // Abrir modal y recuperar perfil local
    navPerfil.addEventListener('click', async () => {

        modalPerfil.classList.remove('hidden');

        try {

            const perfil = await obtenerPerfilLocal();

            if (perfil) {

                inputNombre.value = perfil.nombre || '';
                inputRol.value = perfil.rol || '';
                inputBio.value = perfil.bio || '';

                actualizarAvatarVisual(perfil.nombre);
            }

        } catch (error) {

            console.error('[Perfil] Error de lectura:', error);
        }
    });

    // Cerrar modal
    btnCerrar?.addEventListener('click', () => {

        modalPerfil.classList.add('hidden');
    });

    modalPerfil.addEventListener('click', event => {

        if (event.target === modalPerfil) {

            modalPerfil.classList.add('hidden');
        }
    });

    // Actualizar avatar mientras se escribe
    inputNombre.addEventListener('input', () => {

        actualizarAvatarVisual(inputNombre.value.trim());
    });

    // Guardar perfil
    formPerfil.addEventListener('submit', async event => {

        event.preventDefault();

        const nombre = inputNombre.value.trim();
        const rol = inputRol.value.trim();
        const bio = inputBio.value.trim();

        if (!nombre) return;

        btnGuardar.disabled = true;

        const datosPerfil = {
            id: 'usuario_activo',
            nombre: nombre,
            rol: rol,
            bio: bio,
            actualizado: new Date().toISOString()
        };

        try {

            // PASO 1: Guardar en IndexedDB
            await guardarPerfilLocal(datosPerfil);

            actualizarAvatarVisual(nombre);

            if (inputAutor) {
                inputAutor.value = nombre;
            }

            modalPerfil.classList.add('hidden');

            // PASO 2: Guardar en Firestore
            if (navigator.onLine &&
                typeof dbFirestore !== 'undefined') {

                try {

                    const envio = dbFirestore
                        .collection('perfiles')
                        .doc('usuario_activo')
                        .set({
                            nombre: nombre,
                            rol: rol,
                            bio: bio,
                            fechaActualizacion:
                                firebase.firestore.FieldValue.serverTimestamp()
                        });

                    // Evitar que la interfaz quede bloqueada
                    // si la conexión falla durante el envío
                    await Promise.race([
                        envio,
                        new Promise((_, reject) =>
                            setTimeout(() =>
                                reject(new Error('Tiempo de espera agotado')),
                                5000
                            )
                        )
                    ]);

                    console.log(
                        '[Firestore] Perfil sincronizado correctamente.'
                    );

                    alert('¡Perfil guardado localmente y en Firebase!');

                } catch (error) {

                    console.warn(
                        '[Firestore] Perfil guardado localmente; envío no confirmado:',
                        error
                    );

                    alert('Perfil guardado localmente. No se confirmó el envío a Firebase.');
                }

            } else {

                alert('Perfil guardado localmente en modo offline.');
            }

        } catch (error) {

            console.error('[Perfil] Error al guardar:', error);

            alert('No se pudo guardar el perfil.');

        } finally {

            btnGuardar.disabled = false;
        }
    });
}

// =====================================================
// MODAL DE PUBLICACIONES
// =====================================================

function inicializarPublicaciones() {

    const modal = document.getElementById('modal-publicacion');
    const btnNuevo = document.getElementById('btn-nueva-publicacion');
    const btnCancelar = document.getElementById('btn-cancelar');

    const formulario = document.getElementById('form-publicacion');

    const inputAutor = document.getElementById('autor');
    const inputContenido = document.getElementById('contenido');

    if (!modal || !formulario || !btnNuevo) return;

    // Abrir modal y recuperar nombre del perfil
    btnNuevo.addEventListener('click', async () => {

        modal.classList.remove('hidden');

        try {

            const perfil = await obtenerPerfilLocal();

            if (perfil?.nombre) {

                inputAutor.value = perfil.nombre;

                inputContenido.focus();

            } else {

                inputAutor.focus();
            }

        } catch (error) {

            console.warn('[Perfil] No se pudo recuperar el nombre:', error);
        }
    });

    btnCancelar?.addEventListener('click', () => {

        modal.classList.add('hidden');
    });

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

            await guardarEnColaSync(post);

            await guardarPost(post);

            await cargarDesdeIndexedDB();

            formulario.reset();

            modal.classList.add('hidden');

            console.log('[App] Publicación guardada localmente.');

            solicitarSincronizacion().catch(error => {

                console.warn('[App] Sincronización pendiente:', error);
            });

        } catch (error) {

            console.error('[App] Error al guardar:', error);

            alert('No se pudo completar el guardado local.');

        } finally {

            boton.disabled = false;
        }
    });
}

// =====================================================
// FIRESTORE: ESCUCHA EN TIEMPO REAL
// =====================================================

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

                        let fecha = data.fecha?.toDate
                            ? data.fecha.toDate()
                            : new Date(data.fecha);

                        if (Number.isNaN(fecha.getTime())) {

                            fecha = new Date();
                        }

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

                    await guardarPostsLocales(postsNube);

                    await cargarDesdeIndexedDB();

                    console.log('[onSnapshot] Feed actualizado.');

                } catch (error) {

                    console.error('[onSnapshot] Error:', error);
                }
            },

            error => {

                console.warn('[Firestore] Error de lectura:', error);

                cargarDesdeIndexedDB();
            }
        );
}

// =====================================================
// INICIALIZACIÓN GENERAL
// =====================================================

document.addEventListener('DOMContentLoaded', () => {

    inicializarBotonRecargar();

    inicializarBuscador();

    inicializarPerfil();

    inicializarPublicaciones();

    iniciarFeed();

    // Recuperar conexión
    window.addEventListener('online', () => {

        console.log('[App] Conexión recuperada.');

        solicitarSincronizacion().catch(console.warn);
    });

    // Recibir notificaciones del Service Worker
    if ('serviceWorker' in navigator) {

        navigator.serviceWorker.addEventListener('message', event => {

            if (event.data?.type === 'SYNC_COMPLETADO') {

                console.log('[App] Sincronización completada.');

                cargarDesdeIndexedDB();
            }
        });
    }
});