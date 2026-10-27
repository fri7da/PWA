
// js/app.js - DevConnect con renderizado dinámico (CSR)

// Inicialización de la aplicación
console.log('App Shell de DevConnect inicializado correctamente.');

// Publicaciones de ejemplo
const postsDeEjemplo = [
    {
        autor: "Ana Martínez",
        tiempo: "Hace 5 minutos",
        contenido: "¡Logré configurar mi Service Worker con Cache First! 🚀",
        avatar: "A"
    },
    {
        autor: "Carlos López",
        tiempo: "Hace 15 minutos",
        contenido: "Probando el renderizado dinámico de DevConnect. 💻",
        avatar: "C"
    },
    {
        autor: "Sofía Hernández",
        tiempo: "Hace 30 minutos",
        contenido: "¡Mi PWA ya funciona sin conexión a Internet! 🐱✨",
        avatar: "S"
    }
];

// Renderizado dinámico de publicaciones (CSR)
function renderizarFeed(posts) {
    const contenedorFeed = document.getElementById('feed');

    if (!contenedorFeed) {
        console.warn('No se encontró el contenedor #feed');
        return;
    }

    // Eliminar el mensaje de carga
    contenedorFeed.innerHTML = '';

    // Generar las tarjetas dinámicamente
    posts.forEach(post => {
        const tarjetaHTML = `
            <article class="bg-white p-4 rounded-lg shadow mb-4">
                <div class="flex items-center mb-3">
                    <div class="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold mr-3">
                        ${post.avatar}
                    </div>
                    <div>
                        <h2 class="font-bold text-gray-800">${post.autor}</h2>
                        <p class="text-xs text-gray-500">${post.tiempo}</p>
                    </div>
                </div>
                <p class="text-gray-700">${post.contenido}</p>
            </article>
        `;

        contenedorFeed.insertAdjacentHTML('beforeend', tarjetaHTML);
    });

    console.log('CSR: Se renderizaron', posts.length, 'publicaciones.');
}

// Ejecutar cuando el HTML esté listo
document.addEventListener('DOMContentLoaded', () => {
    renderizarFeed(postsDeEjemplo);
});

// Botón de sincronización (prácticas anteriores)
document.getElementById('btn-sync').addEventListener('click', () => {
    alert('Pronto aquí implementaremos la sincronización con Background Sync.');
});

// Registro del Service Worker (prácticas anteriores)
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
