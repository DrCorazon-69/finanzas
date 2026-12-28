// Cálculos de dinero. Todo se guarda en centavos (enteros) para no perder precisión.
(function (global) {
  const CATEGORIAS = {
    personal: ['Vivienda', 'Alimentación', 'Transporte', 'Suscripciones', 'Salud', 'Otros'],
    trabajo: ['Viajes y hospedaje', 'Combustible', 'Comidas', 'Materiales', 'Otros']
  };
  const FACTURAS = { tengo: '✓ Ya tengo', espera: '◷ En espera', falta: '✕ Falta', noaplica: 'No aplica' };

  // "1,234.50" -> 123450. Devuelve null si no es un importe válido.
  function aCentavos(texto) {
    const t = String(texto).replace(/[$\s]/g, '');
    if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(t)) return null;
    const [enteros, dec = ''] = t.replace(/,/g, '').split('.');
    const c = Number(enteros) * 100 + Number(dec.padEnd(2, '0'));
    return c > 0 && c <= 99999999999 ? c : null;
  }

  function formato(centavos) {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(centavos / 100);
  }

  // Resumen de un perfil en un mes ("2026-12")
  function resumen(movimientos, perfil, mes) {
    const lista = movimientos
      .filter(m => m.perfil === perfil && m.fecha.startsWith(mes))
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado);
    let mios = 0, porCobrar = 0;
    for (const m of lista) {
      if (m.mio) mios += m.centavos;
      else if (!m.pagado) porCobrar += m.centavos;
    }
    return { lista, mios, porCobrar };
  }

  const api = { CATEGORIAS, FACTURAS, aCentavos, formato, resumen };
  if (typeof module !== 'undefined') module.exports = api;
  else global.Logica = api;
})(this);
