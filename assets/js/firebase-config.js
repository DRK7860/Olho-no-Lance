// ========================================================
// CONFIGURAÇÃO GLOBAL DO FIREBASE (ÚNICA FONTE)
// ========================================================

const firebaseConfig = {
    apiKey: "AIzaSyCxWK8_GMj6K75p3_scifj5w5M42UrizoU",
    authDomain: "bolao-bec5c.firebaseapp.com",
    databaseURL: "https://bolao-bec5c-default-rtdb.firebaseio.com",
    projectId: "bolao-bec5c",
    storageBucket: "bolao-bec5c.firebasestorage.app",
    messagingSenderId: "852932005889",
    appId: "1:852932005889:web:136229dd5162783d963000",
    measurementId: "G-WLEEYS1EVQ"
};

// Inicializa o Firebase de forma segura e global
if (typeof firebase !== 'undefined' && !firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}