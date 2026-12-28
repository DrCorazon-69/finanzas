// Guardado en el dispositivo (IndexedDB). Nada se envía a internet.
(function (global) {
  let conexion;
  function abrir() {
    if (!conexion) conexion = new Promise((ok, mal) => {
      const p = indexedDB.open('finanzas', 2);
      p.onupgradeneeded = () => {
        const db = p.result;
        if (db.objectStoreNames.contains('prueba')) db.deleteObjectStore('prueba'); // prueba 0.1
        if (!db.objectStoreNames.contains('movimientos')) db.createObjectStore('movimientos', { keyPath: 'id' });
      };
      p.onsuccess = () => { p.result.onversionchange = () => p.result.close(); ok(p.result); };
      p.onerror = () => mal(p.error);
      p.onblocked = () => mal(new Error('Cierra las otras ventanas de la app y vuelve a abrirla.'));
    });
    return conexion;
  }
  async function operar(modo, accion) {
    const db = await abrir();
    return new Promise((ok, mal) => {
      const tx = db.transaction('movimientos', modo);
      const pedido = accion(tx.objectStore('movimientos'));
      tx.oncomplete = () => ok(pedido.result);
      tx.onerror = tx.onabort = () => mal(tx.error);
    });
  }
  global.Datos = {
    todos: () => operar('readonly', s => s.getAll()),
    guardar: m => operar('readwrite', s => s.put(m)),
    borrar: id => operar('readwrite', s => s.delete(id))
  };
})(this);
