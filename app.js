const $ = id => document.getElementById(id);

// Base de datos local (IndexedDB)
function abrirBD() {
  return new Promise((ok, mal) => {
    const pet = indexedDB.open('finanzas', 1);
    pet.onupgradeneeded = () => pet.result.createObjectStore('prueba');
    pet.onsuccess = () => ok(pet.result);
    pet.onerror = () => mal(pet.error);
  });
}

async function guardar(texto) {
  const bd = await abrirBD();
  return new Promise((ok, mal) => {
    const tx = bd.transaction('prueba', 'readwrite');
    tx.objectStore('prueba').put(texto, 'nota');
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => mal(tx.error);
  });
}

async function leer() {
  const bd = await abrirBD();
  return new Promise((ok, mal) => {
    const pet = bd.transaction('prueba').objectStore('prueba').get('nota');
    pet.onsuccess = () => ok(pet.result);
    pet.onerror = () => mal(pet.error);
  });
}

async function mostrar() {
  try { $('guardado').textContent = (await leer()) || 'nada todavía'; }
  catch (e) { $('guardado').textContent = 'Error: ' + e.message; }
}

$('guardar').addEventListener('click', async () => {
  const texto = $('nota').value.trim();
  if (!texto) return;
  try { await guardar(texto); $('nota').value = ''; await mostrar(); }
  catch (e) { $('guardado').textContent = 'Error: ' + e.message; }
});

const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('instalada').textContent = instalada ? 'Sí' : 'No';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => $('offline').textContent = 'Sí')
    .catch(() => $('offline').textContent = 'No');
} else {
  $('offline').textContent = 'No';
}

(async () => {
  if (!navigator.storage?.persist) { $('persistente').textContent = 'No disponible'; return; }
  const ok = await navigator.storage.persisted() || await navigator.storage.persist();
  $('persistente').textContent = ok ? 'Sí' : 'No';
})();

mostrar();
