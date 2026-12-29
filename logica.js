// Cálculos. El dinero se guarda en centavos (enteros) para no perder precisión.
(function (global) {
  const orden = l => [...l].sort((a, b) => a.localeCompare(b, 'es'));
  const CATEGORIAS = {
    personal: orden(['Vivienda', 'Alimentación', 'Transporte', 'Suscripciones', 'Salud', 'Otros']),
    trabajo: orden(['Casetas (efectivo)', 'Casetas (TDC)', 'Comida', 'Competitivo', 'Cubetas', 'EPP', 'Gasolina', 'Herramientas', 'Hotel', 'Misceláneos', 'Otros', 'Papelería', 'Uber'])
  };
  const FACTURAS = { tengo: '✓ Ya tengo', espera: '◷ En espera', falta: '✕ Falta', noaplica: 'No aplica' };
  const PRESUPUESTO_INICIAL = { trabajo: 3550000, personal: 0 };

  function aCentavos(texto) {
    const t = String(texto).replace(/[$\s]/g, '');
    if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(t)) return null;
    const [enteros, dec = ''] = t.replace(/,/g, '').split('.');
    const c = Number(enteros) * 100 + Number(dec.padEnd(2, '0'));
    return c > 0 && c <= 99999999999 ? c : null;
  }
  const formato = c => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(c / 100);

  // Fechas "AAAA-MM-DD" (en UTC para que el horario no mueva el día)
  const aNum = f => Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)) / 86400000;
  const aTexto = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const finDeMes = mes => aTexto(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0) / 86400000);
  const diasEntre = (desde, hasta) => aNum(hasta) - aNum(desde);

  // Fecha límite para facturar. plazo: "mes", "fecha" o un número de días desde la compra
  function fechaLimite(m) {
    if (m.plazo === 'fecha' && m.limite) return m.limite;
    if (/^\d+$/.test(m.plazo || '')) return aTexto(aNum(m.fecha) + Number(m.plazo));
    return finDeMes(m.fecha.slice(0, 7));
  }
  // Rojo: menos de 3 días. Amarillo: de 3 a 7. Verde: más de 7.
  const semaforo = dias => dias < 0 ? 'vencida' : dias < 3 ? 'rojo' : dias <= 7 ? 'amarillo' : 'verde';
  const pendiente = m => m.factura === 'espera' || m.factura === 'falta';

  const porFecha = (a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado;

  // Las casetas se separan según cómo se pagaron
  const nombreCategoria = m => m.categoria === 'Casetas' && m.formaPago ? `Casetas (${m.formaPago === 'TDC' ? 'TDC' : 'efectivo'})` : m.categoria;

  function presupuestoDe(guardados, perfil, mes) {
    const p = (guardados && guardados[perfil]) || {};
    const meses = Object.keys(p).sort();
    if (!meses.length) return PRESUPUESTO_INICIAL[perfil];
    const previos = meses.filter(m => m <= mes);
    return p[previos.length ? previos[previos.length - 1] : meses[0]];
  }

  function resumen(movimientos, perfil, mes) {
    const lista = movimientos.filter(m => m.perfil === perfil && m.fecha.startsWith(mes)).sort(porFecha);
    let mios = 0, porCobrar = 0;
    const cats = {}, facturas = { tengo: [0, 0], espera: [0, 0], falta: [0, 0] };
    for (const m of lista) {
      if (m.mio) { mios += m.centavos; const c = nombreCategoria(m); cats[c] = (cats[c] || 0) + m.centavos; }
      else if (!m.pagado) porCobrar += m.centavos;
      if (facturas[m.factura]) { facturas[m.factura][0]++; facturas[m.factura][1] += m.centavos; }
    }
    const categorias = Object.entries(cats).sort((a, b) => b[1] - a[1])
      .map(([nombre, centavos]) => ({ nombre, centavos, pct: Math.round(100 * centavos / mios) }));
    const conFactura = facturas.tengo[0] + facturas.espera[0] + facturas.falta[0];
    return { lista, mios, porCobrar, categorias, facturas, conFactura };
  }

  // Facturas pendientes de todos los meses, la más urgente primero
  function pendientes(movimientos, perfil, hoy) {
    return movimientos.filter(m => m.perfil === perfil && pendiente(m))
      .map(m => ({ m, limite: fechaLimite(m), dias: diasEntre(hoy, fechaLimite(m)) }))
      .sort((a, b) => (a.dias < 0) - (b.dias < 0) || a.dias - b.dias);
  }

  function anual(movimientos, perfil, anio) {
    const meses = Array(12).fill(0);
    for (const m of movimientos)
      if (m.perfil === perfil && m.mio && m.fecha.startsWith(anio + '-')) meses[+m.fecha.slice(5, 7) - 1] += m.centavos;
    const total = meses.reduce((a, b) => a + b, 0);
    const conDatos = meses.filter(x => x > 0).length;
    return { meses, total, conDatos, promedio: conDatos ? Math.round(total / conDatos) : 0 };
  }

  // Tabla para Excel. Las celdas que empiezan como fórmula se neutralizan.
  function filas(movimientos) {
    const limpio = t => { const s = String(t || '').replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(s) ? "'" + s : s; };
    const cab = ['Fecha', 'Perfil', 'Descripción', 'Categoría', 'Forma de pago', 'Importe', 'Me corresponde', 'De quién', 'Ya me pagaron', 'Factura', 'Fecha límite factura'];
    return [cab, ...[...movimientos].sort(porFecha).reverse().map(m => [
      m.fecha, m.perfil === 'trabajo' ? 'Trabajo' : 'Personal', limpio(m.descripcion), limpio(m.categoria), m.formaPago || '',
      (m.centavos / 100).toFixed(2), m.mio ? 'Sí' : 'No', limpio(m.dequien), m.mio ? '' : (m.pagado ? 'Sí' : 'No'),
      FACTURAS[m.factura].replace(/^\S /, ''), pendiente(m) ? fechaLimite(m) : ''
    ])];
  }
  const csv = f => '\ufeff' + f.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const tsv = f => f.map(r => r.join('\t')).join('\n');

  const api = { nombreCategoria, CATEGORIAS, FACTURAS, aCentavos, formato, finDeMes, diasEntre, fechaLimite, semaforo, pendiente, presupuestoDe, resumen, pendientes, anual, filas, csv, tsv };
  if (typeof module !== 'undefined') module.exports = api;
  else global.Logica = api;
})(this);
