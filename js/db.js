// js/db.js - Base de datos local de DevConnect

const dbPromise = idb.openDB('DevConnectDB', 1, {
    upgrade(db) {
        if (!db.objectStoreNames.contains('posts')) {
            db.createObjectStore('posts', {
                keyPath: 'id'
            });
        }
    }
});

// Guardar publicaciones en IndexedDB
async function guardarPostsLocales(posts) {
    const db = await dbPromise;
    const tx = db.transaction('posts', 'readwrite');

    await tx.store.clear();

    for (const post of posts) {
        await tx.store.put(post);
    }

    await tx.done;

    console.log('[IndexedDB] Publicaciones guardadas localmente.');
}

// Recuperar publicaciones locales
async function obtenerPostsLocales() {
    const db = await dbPromise;
    return await db.getAll('posts');
}