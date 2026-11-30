// js/db.js - IndexedDB, Background Sync y Perfil

const DB_NAME = 'DevConnectDB';
const DB_VERSION = 3;

const STORE_NAME = 'posts';
const SYNC_STORE_NAME = 'sync-posts';
const PROFILE_STORE = 'perfil';

// ==========================================
// CONFIGURACIÓN DE INDEXEDDB
// ==========================================

const dbPromise = idb.openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {

        // Publicaciones locales
        if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, {
                keyPath: 'id'
            });
        }

        // Cola de sincronización
        if (!db.objectStoreNames.contains(SYNC_STORE_NAME)) {
            db.createObjectStore(SYNC_STORE_NAME, {
                keyPath: 'id'
            });
        }

        // Nuevo almacén de perfil
        if (!db.objectStoreNames.contains(PROFILE_STORE)) {
            db.createObjectStore(PROFILE_STORE, {
                keyPath: 'id'
            });

            console.log('[IndexedDB] Almacén perfil creado.');
        }
    }
});

// ==========================================
// PUBLICACIONES LOCALES
// ==========================================

async function guardarPost(post) {
    const db = await dbPromise;
    await db.put(STORE_NAME, post);
}

async function obtenerPosts() {
    const db = await dbPromise;
    return await db.getAll(STORE_NAME);
}

async function eliminarPost(id) {
    const db = await dbPromise;
    await db.delete(STORE_NAME, id);
}

async function limpiarPostsLocales() {
    const db = await dbPromise;
    await db.clear(STORE_NAME);
}

// ==========================================
// COLA DE SINCRONIZACIÓN OFFLINE
// ==========================================

async function guardarEnColaSync(post) {
    const db = await dbPromise;

    await db.put(SYNC_STORE_NAME, post);

    console.log(
        '[IndexedDB] Publicación agregada a la cola:',
        post.id
    );
}

async function obtenerColaSync() {
    const db = await dbPromise;
    return await db.getAll(SYNC_STORE_NAME);
}

async function eliminarDeColaSync(id) {
    const db = await dbPromise;
    await db.delete(SYNC_STORE_NAME, id);
}

// ==========================================
// COMPATIBILIDAD CON PRÁCTICAS ANTERIORES
// ==========================================

async function obtenerPostsLocales() {
    return await obtenerPosts();
}

async function guardarPostsLocales(posts) {

    const db = await dbPromise;

    const tx = db.transaction(STORE_NAME, 'readwrite');

    await tx.store.clear();

    for (const post of posts) {
        await tx.store.put(post);
    }

    await tx.done;
}

// ==========================================
// MÓDULO 3: PERFIL DE USUARIO
// ==========================================

async function guardarPerfilLocal(datosPerfil) {

    const db = await dbPromise;

    const tx = db.transaction(PROFILE_STORE, 'readwrite');

    await tx.objectStore(PROFILE_STORE).put(datosPerfil);

    await tx.done;

    console.log('[DB] Perfil guardado en IndexedDB.');
}

async function obtenerPerfilLocal() {

    const db = await dbPromise;

    return await db.get(
        PROFILE_STORE,
        'usuario_activo'
    );
}