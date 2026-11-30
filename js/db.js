// js/db.js - IndexedDB y cola de Background Sync

const dbPromise = idb.openDB('DevConnectDB', 2, {
    upgrade(db) {

        // Almacén de publicaciones locales
        if (!db.objectStoreNames.contains('posts')) {
            db.createObjectStore('posts', {
                keyPath: 'id'
            });
        }

        // Cola de publicaciones pendientes
        if (!db.objectStoreNames.contains('sync-posts')) {
            db.createObjectStore('sync-posts', {
                keyPath: 'id'
            });
        }
    }
});

// ==========================================
// PUBLICACIONES LOCALES
// ==========================================

async function guardarPost(post) {
    const db = await dbPromise;
    await db.put('posts', post);
}

async function obtenerPosts() {
    const db = await dbPromise;
    return await db.getAll('posts');
}

async function eliminarPost(id) {
    const db = await dbPromise;
    await db.delete('posts', id);
}

async function limpiarPostsLocales() {
    const db = await dbPromise;
    await db.clear('posts');
}

// ==========================================
// COLA DE SINCRONIZACIÓN OFFLINE
// ==========================================

async function guardarEnColaSync(post) {
    const db = await dbPromise;
    await db.put('sync-posts', post);

    console.log('[IndexedDB] Publicación agregada a la cola:', post.id);
}

async function obtenerColaSync() {
    const db = await dbPromise;
    return await db.getAll('sync-posts');
}

async function eliminarDeColaSync(id) {
    const db = await dbPromise;
    await db.delete('sync-posts', id);
}

// ==========================================
// COMPATIBILIDAD CON LA PRÁCTICA ANTERIOR
// ==========================================

async function obtenerPostsLocales() {
    return await obtenerPosts();
}

async function guardarPostsLocales(posts) {
    const db = await dbPromise;
    const tx = db.transaction('posts', 'readwrite');

    await tx.store.clear();

    for (const post of posts) {
        await tx.store.put(post);
    }

    await tx.done;
}