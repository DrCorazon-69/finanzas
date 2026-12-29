// Guardado en el dispositivo (IndexedDB). Nada se envía a internet.
(function (global) {
  let conexion;
  function abrir() {
    if (!conexion) conexion = new Promise((ok, mal) => {
      const p = indexedDB.open('finanzas', 3);
      p.onupgradeneeded = () => {
        const db = p.result; // los gastos ya guardados no se tocan
        if (db.objectStoreNames.contains('prueba')) db.deleteObjectStore('prueba');
        if (!db.objectStoreNames.contains('movimientos')) db.createObjectStore('movimientos', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('ajustes')) db.createObjectStore('ajustes');
      };
      p.onsuccess = () => { p.result.onversionchange = () => p.result.close(); ok(p.result); };
      p.onerror = () => mal(p.error);
      p.onblocked = () => mal(new Error('Cierra las otras ventanas de la app.'));
    });
    return conexion;
  }
  async function operar(almacen, modo, accion) {
    const db = await abrir();
    return new Promise((ok, mal) => {
      const tx = db.transaction(almacen, modo);
      const pedido = accion(tx.objectStore(almacen));
      tx.oncomplete = () => ok(pedido.result);
      tx.onerror = tx.onabort = () => mal(tx.error);
    });
  }
  global.Datos = {
    todos: () => operar('movimientos', 'readonly', s => s.getAll()),
    guardar: m => operar('movimientos', 'readwrite', s => s.put(m)),
    borrar: id => operar('movimientos', 'readwrite', s => s.delete(id)),
    ajuste: clave => operar('ajustes', 'readonly', s => s.get(clave)),
    ponerAjuste: (clave, valor) => operar('ajustes', 'readwrite', s => s.put(valor, clave))
  };
})(this);
