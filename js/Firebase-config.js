// Configuración de Firebase - DevConnect
const firebaseConfig = {
  apiKey: "AIzaSyCVpWhKwTsD_kE2XOudVxooZ7WbgLqqNBE",
  authDomain: "devconnect-62d7f.firebaseapp.com",
  projectId: "devconnect-62d7f",
  storageBucket: "devconnect-62d7f.firebasestorage.app",
  messagingSenderId: "819966463563",
  appId: "1:819966463563:web:16fab086f424916c0787ce"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);

// Obtener referencia a Cloud Firestore
const dbFirestore = firebase.firestore();

console.log('[Firebase] DevConnect conectado correctamente.');