// js/app.js - DevConnect - Práctica 11

console.log('App Shell de DevConnect inicializado correctamente.');

// ==========================================
// 1. RENDERIZADO DINÁMICO (CSR)
// ==========================================

function renderizarFeed(posts) {
    const contenedorFeed = document.getElementById('feed');

    if (!contenedorFeed) {
        console.warn('No se encontró el contenedor #feed');
        return;
    }

    contenedorFeed.innerHTML = '';

    if (posts.length === 0) {
        contenedorFeed.textContent = 'Todavía no hay publicaciones.';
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
        `;

        tarjeta.querySelector('.avatar').textContent = post.avatar;
        tarjeta.querySelector('.autor').textContent = post.autor;
        tarjeta.querySelector('.tiempo').textContent = post.tiempo;
        tarjeta.querySelector('.contenido').textContent = post.contenido;

        contenedorFeed.appendChild(tarjeta);
    });

    console.log('CSR: Se renderizaron', posts.length, 'publicaciones.');
}

// Ordenar publicaciones por fecha
function ordenarPosts(posts) {
    return posts.sort((a, b) =>
        new Date(b.fecha) - new Date(a.fecha)
    );
}

// ==========================================
// 2. MODAL DE PUBLICACIONES
// ==========================================

const modal = document.getElementById('modal-publicacion');
const btnNuevaPublicacion = document.getElementById('btn-nueva-publicacion');
const btnCancelar = document.getElementById('btn-cancelar');
const formPublicacion = document.getElementById('form-publicacion');

// Abrir modal
btnNuevaPublicacion.addEventListener('click', () => {
    modal.classList.remove('hidden');
});

// Cerrar modal
btnCancelar.addEventListener('click', () => {
    modal.classList.add('hidden');
});

// Publicar en Cloud Firestore
formPublicacion.addEventListener('submit', async (event) => {
    event.preventDefault();

    const autor = document.getElementById('autor').value.trim();
    const contenido = document.getElementById('contenido').value.trim();

    if (!autor || !contenido) {
        alert('Completa todos los campos.');
        return;
    }

    const nuevaPublicacion = {
        autor: autor,
        contenido: contenido,
        avatar: autor.charAt(0).toUpperCase(),
        fecha: new Date().toISOString()
    };

    const btnPublicar = formPublicacion.querySelector('[type="submit"]');
    btnPublicar.disabled = true;

    try {
        const docRef = await dbFirestore
            .collection('posts')
            .add(nuevaPublicacion);

        console.log('Publicación guardada:', docRef.id);

        formPublicacion.reset();
        modal.classList.add('hidden');

    } catch (error) {
        console.error('Error al publicar:', error);
        alert('No se pudo guardar la publicación.');
    } finally {
        btnPublicar.disabled = false;
    }
});

// ==========================================
// 3. INDEXEDDB Y ONSNAPSHOT
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {

    // Recuperar publicaciones locales
    try {
        const postsLocales = await obtenerPostsLocales();

        renderizarFeed(ordenarPosts(postsLocales));

        console.log('[IndexedDB] Datos locales recuperados.');

    } catch (error) {
        console.error('Error al recuperar datos locales:', error);
    }

    // Escuchar cambios en Firestore
    dbFirestore.collection('posts')
        .orderBy('fecha', 'desc')
        .onSnapshot({ includeMetadataChanges: true }, async (snapshot) => {

            // Evitar sobrescribir los datos locales
            // con una respuesta incompleta de caché
            if (snapshot.metadata.fromCache) {
                return;
            }

            const posts = snapshot.docs.map(doc => ({
                ...doc.data(),
                id: doc.id,
                tiempo: new Date(doc.data().fecha)
                    .toLocaleString('es-MX')
            }));

            try {
                // Guardar publicaciones en IndexedDB
                await guardarPostsLocales(posts);

                // Recuperar publicaciones locales
                const postsActualizados = await obtenerPostsLocales();

                // Actualizar el feed
                renderizarFeed(ordenarPosts(postsActualizados));

                console.log('[onSnapshot] Feed sincronizado.');

            } catch (error) {
                console.error('Error de sincronización local:', error);
            }

        }, error => {
            console.error('Error en onSnapshot:', error);
        });
});

// ==========================================
// 4. BOTÓN DE SINCRONIZACIÓN
// ==========================================

document.getElementById('btn-sync').addEventListener('click', () => {
    alert('Las publicaciones se sincronizan automáticamente.');
});

// ==========================================
// 5. SERVICE WORKER
// ==========================================

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
        .then(registro => {
            console.log('¡Éxito! Service Worker registrado correctamente.', registro);
        })
        .catch(error => {
            console.warn('Error al registrar el Service Worker:', error);
        });
} else {
    console.error('Este navegador no soporta Service Workers.');
}