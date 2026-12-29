// Pantalla: muestra los datos y responde a los botones.
const L = Logica;
const { CATEGORIAS, FACTURAS, formato } = L;
const $ = id => document.getElementById(id);
const forma = $('forma'), dialogo = $('dialogo'), campos = forma.elements;

let perfil = 'personal';
try { if (localStorage.getItem('perfil') === 'trabajo') perfil = 'trabajo'; } catch (e) {}

const dos = n => String(n).padStart(2, '0');
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };
let mes = hoy().slice(0, 7);
let vista = 'inicio';
let movimientos = [], presupuestos = {}, fiscales = {};
let editando = null, foto = null, fotoUrl = null;

const fechaDe = iso => new Date(iso + 'T12:00:00');
const diaCorto = iso => fechaDe(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
const nombreMes = m => fechaDe(m + '-01').toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function crear(etiqueta, texto, clase) {
  const e = document.createElement(etiqueta);
  if (texto !== undefined) e.textContent = texto;
  if (clase) e.className = clase;
  return e;
}

const COLOR = { tengo: 'verde', espera: 'amarillo', falta: 'rojo', noaplica: 'gris' };
const textoPlazo = d => d < 0 ? 'Plazo vencido' : d === 0 ? 'Vence hoy' : `Quedan ${plural(d, 'día', 'días')}`;

function fila(m) {
  const li = crear('li'), b = crear('button'), izq = crear('span'), der = crear('span', undefined, 'der');
  b.type = 'button';
  izq.append(crear('span', m.descripcion), crear('small', `${diaCorto(m.fecha)} · ${L.nombreCategoria(m)}${m.foto ? ' · con foto' : ''}`));
  if (!m.mio) izq.append(crear('small', (m.pagado ? 'Ya me pagaron' : 'Por cobrar') + (m.dequien ? ' · ' + m.dequien : '')));
  der.append(crear('strong', formato(m.centavos)), crear('span', FACTURAS[m.factura], 'chip ' + COLOR[m.factura]));
  if (L.pendiente(m)) {
    const d = L.diasEntre(hoy(), L.fechaLimite(m));
    der.append(crear('span', textoPlazo(d), 'chip ' + L.semaforo(d)));
  }
  b.append(izq, der);
  b.onclick = () => abrirForma(m);
  li.append(b);
  if (L.pendiente(m)) {
    const acciones = crear('div', undefined, 'acciones');
    const otra = m.factura === 'espera' ? 'falta' : 'espera';
    for (const [estado, texto] of [['tengo', '✓ Ya la tengo'], [otra, otra === 'falta' ? 'Marcar: falta' : 'Marcar: en espera']]) {
      const a = crear('button', texto, COLOR[estado]);
      a.type = 'button';
      a.onclick = () => cambiarFactura(m, estado);
      acciones.append(a);
    }
    li.append(acciones);
  }
  return li;
}

async function cambiarFactura(m, factura) {
  try {
    await Datos.guardar({ ...m, factura });
    movimientos = await Datos.todos();
    pintar();
  } catch (err) { alert('No se pudo cambiar. Inténtalo otra vez.'); }
}

function pintarInicio(r) {
  const pres = L.presupuestoDe(presupuestos, perfil, mes), resta = pres - r.mios;
  $('presupuesto').textContent = pres ? formato(pres) : 'Sin definir';
  $('gastado').textContent = formato(r.mios);
  $('resta-titulo').textContent = !pres ? 'Define tu presupuesto' : resta < 0 ? '⚠ Te pasaste del presupuesto por' : `Te resta de ${nombreMes(mes)}`;
  $('resta').textContent = pres ? formato(Math.abs(resta)) : '—';
  $('avance').style.width = (pres ? Math.min(100, 100 * r.mios / pres) : 0) + '%';

  const actual = hoy().slice(0, 7), caja = $('cuenta-mes');
  caja.hidden = mes !== actual;
  if (mes === actual) {
    const d = L.diasEntre(hoy(), L.finDeMes(mes));
    caja.className = 'aviso-caja ' + L.semaforo(d);
    caja.textContent = d === 0 ? 'Hoy termina el mes: factura hoy.' : `${d === 1 ? 'Queda 1 día' : `Quedan ${d} días`} para que termine el mes.`;
  }

  const p = L.pendientes(movimientos, perfil, hoy());
  $('urgentes').replaceChildren(...p.map(x => fila(x.m)));
  $('sin-urgentes').hidden = p.length > 0;

  $('categorias').replaceChildren(...(r.categorias.length ? r.categorias.map(c => {
    const d = crear('div', undefined, 'cat'), l = crear('div', undefined, 'linea'), barra = crear('div', undefined, 'barra'), i = crear('i');
    l.append(crear('span', c.nombre), crear('strong', `${c.pct}% · ${formato(c.centavos)}`));
    i.style.width = c.pct + '%';
    barra.append(i); d.append(l, barra);
    return d;
  }) : [crear('p', 'Sin gastos en este mes.', 'suave')]));

  $('porcentajes').replaceChildren(...['tengo', 'espera', 'falta'].map(k => {
    const [n, c] = r.facturas[k], d = crear('div', undefined, COLOR[k]);
    d.append(crear('span', FACTURAS[k]), crear('b', (r.conFactura ? Math.round(100 * n / r.conFactura) : 0) + '%'),
      crear('small', plural(n, 'gasto', 'gastos')), crear('small', formato(c)));
    return d;
  }));
  $('cobrar').textContent = formato(r.porCobrar);
}

function pintarAnio() {
  const anio = mes.slice(0, 4), a = L.anual(movimientos, perfil, anio);
  const metas = a.meses.map((_, i) => L.presupuestoDe(presupuestos, perfil, `${anio}-${dos(i + 1)}`));
  $('anio-total').textContent = formato(a.total);
  const metaConDatos = a.meses.reduce((s, v, i) => s + (v ? metas[i] : 0), 0);
  $('anio-meta').textContent = metaConDatos ? `Presupuesto de los meses con gastos: ${formato(metaConDatos)}` : '';
  const meta = L.presupuestoDe(presupuestos, perfil, mes);
  const tope = Math.max(meta, ...a.meses, 1);
  const cols = a.meses.map((v, i) => {
    const d = crear('div'), barra = crear('i', undefined, metas[i] && v > metas[i] ? 'pasado' : '');
    barra.style.height = (140 * v / tope) + 'px';
    d.title = formato(v);
    d.append(barra, crear('span', 'EFMAMJJASOND'[i]));
    return d;
  });
  if (meta) { const linea = crear('div', undefined, 'meta'); linea.style.bottom = (17 + 140 * meta / tope) + 'px'; cols.push(linea); }
  $('grafica').replaceChildren(...cols);
  $('leyenda').textContent = meta ? `Línea punteada: presupuesto mensual de ${formato(meta)}. En rojo, los meses que lo pasan.` : '';

  if (!a.conDatos) { $('tendencia').textContent = 'Todavía no hay gastos este año.'; return; }
  let texto = `Promedio por mes con gastos: ${formato(a.promedio)}.`;
  const i = +mes.slice(5, 7) - 1;
  if (i > 0 && a.meses[i - 1]) {
    const cambio = Math.round(100 * (a.meses[i] - a.meses[i - 1]) / a.meses[i - 1]);
    texto += ` ${nombreMes(mes)} va ${Math.abs(cambio)}% ${cambio >= 0 ? 'arriba' : 'abajo'} del mes anterior.`;
  }
  if (a.conDatos < 3) texto += ' Con menos de 3 meses registrados, la tendencia todavía no es confiable.';
  $('tendencia').textContent = texto;
}

function pintar() {
  document.querySelectorAll('[data-perfil]').forEach(b => b.setAttribute('aria-pressed', b.dataset.perfil === perfil));
  document.querySelectorAll('[data-ir]').forEach(b => b.dataset.ir === vista ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  document.querySelectorAll('[data-vista]').forEach(v => v.hidden = v.dataset.vista !== vista);
  $('periodo').textContent = vista === 'anio' ? mes.slice(0, 4) : nombreMes(mes);
  const r = L.resumen(movimientos, perfil, mes);
  pintarInicio(r);
  const filtro = $('filtro').value;
  const visibles = r.lista.filter(m => !filtro || m.factura === filtro);
  $('lista').replaceChildren(...visibles.map(fila));
  $('vacio').textContent = filtro ? 'No hay gastos con ese estatus en este mes.' : 'Sin gastos en este mes. Toca + para registrar.';
  $('vacio').hidden = visibles.length > 0;
  pintarAnio();
}

/* ---------- Registrar y editar ---------- */
const opcion = (valor, texto) => new Option(texto, valor);

function ajustarForma() {
  $('ajeno').hidden = campos.mio.value === 'si';
  $('bloque-plazo').hidden = !(campos.factura.value === 'espera' || campos.factura.value === 'falta');
  $('bloque-limite').hidden = campos.plazo.value !== 'fecha';
}

function ponerFoto(blob) {
  foto = blob || null;
  if (fotoUrl) URL.revokeObjectURL(fotoUrl);
  fotoUrl = foto ? URL.createObjectURL(foto) : null;
  $('foto-vista').hidden = !foto;
  if (foto) $('foto-vista').src = fotoUrl;
  $('acciones-foto').hidden = !foto;
}

// Reduce la foto para no llenar el dispositivo
async function reducir(archivo) {
  const url = URL.createObjectURL(archivo), img = new Image();
  try {
    img.src = url;
    await img.decode();
    const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return await new Promise((ok, mal) => lienzo.toBlob(b => b ? ok(b) : mal(), 'image/jpeg', 0.8));
  } finally { URL.revokeObjectURL(url); }
}

function abrirForma(m) {
  editando = m || null;
  forma.reset();
  $('error').textContent = '';
  $('titulo').textContent = (m ? 'Editar gasto · ' : 'Nuevo gasto · ') + (perfil === 'personal' ? 'Personal' : 'Trabajo');
  const cats = [...CATEGORIAS[perfil]];
  if (m && !cats.includes(L.nombreCategoria(m))) cats.push(L.nombreCategoria(m)); // categoría de la versión anterior
  campos.categoria.replaceChildren(opcion('', 'Elige…'), ...cats.map(c => opcion(c, c)));
  campos.factura.replaceChildren(...Object.entries(FACTURAS).map(([v, t]) => opcion(v, t)));
  campos.importe.value = m ? (m.centavos / 100).toFixed(2) : '';
  campos.descripcion.value = m ? m.descripcion : '';
  campos.fecha.value = m ? m.fecha : hoy();
  campos.categoria.value = m ? L.nombreCategoria(m) : '';
  campos.mio.value = !m || m.mio ? 'si' : 'no';
  campos.pagado.value = m && m.pagado ? 'si' : 'no';
  campos.dequien.value = m ? m.dequien : '';
  campos.factura.value = m ? m.factura : (perfil === 'trabajo' ? 'espera' : 'noaplica');
  campos.plazo.value = (m && m.plazo) || 'mes';
  campos.limite.value = (m && m.limite) || '';
  ponerFoto(m && m.foto);
  ajustarForma();
  $('borrar').hidden = !m;
  dialogo.showModal();
  dialogo.scrollTop = 0;
}

forma.addEventListener('change', ajustarForma);
$('foto').addEventListener('change', async e => {
  const archivo = e.target.files[0];
  e.target.value = '';
  if (!archivo) return;
  try { ponerFoto(await reducir(archivo)); $('error').textContent = ''; }
  catch (err) { $('error').textContent = 'No se pudo leer la foto. Prueba con otra.'; }
});
$('quitar-foto').onclick = () => ponerFoto(null);

document.querySelectorAll('[data-chat]').forEach(b => b.onclick = () => {
  const d = fiscales, v = x => x || '(falta)';
  const texto = `Ayúdame a solicitar la factura de este ticket. Lee negocio, folio, fecha y total de la foto, dime cuál es su portal oficial de facturación y guíame para pedirla. No envíes nada sin que yo lo revise.\n\nMis datos:\nRFC: ${v(d.rfc)}\nNombre o razón social: ${v(d.nombre)}\nCódigo postal fiscal: ${v(d.cp)}\nRégimen fiscal: ${v(d.regimen)}\nUso del CFDI: ${v(d.uso)}\nCorreo: ${v(d.correo)}`;
  const estado = $('estado-chat');
  // Con un enlace guardado, ChatGPT abre ese chat. Un enlace no puede llevar la foto.
  if (b.dataset.chat === 'ChatGPT' && d.chatgpt) {
    const copiado = navigator.clipboard ? navigator.clipboard.writeText(texto).then(() => true, () => false) : Promise.resolve(false);
    window.open(d.chatgpt, '_blank', 'noopener');
    copiado.then(ok => { estado.textContent = (ok ? 'Instrucciones copiadas: pégalas en el chat. ' : '') + 'Adjunta ahí la foto del ticket.'; });
    return;
  }
  const copia = navigator.clipboard ? navigator.clipboard.writeText(texto).then(() => true, () => false) : Promise.resolve(false);
  const archivo = new File([foto], 'ticket.jpg', { type: 'image/jpeg' });
  const avisar = async inicio => { estado.textContent = inicio + ((await copia) ? ' Las instrucciones quedaron copiadas: pégalas en el chat si no aparecen.' : ''); };
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    navigator.share({ files: [archivo], text: texto })
      .then(() => avisar('Listo.'), () => avisar('No se compartió.'));
    estado.textContent = `Elige ${b.dataset.chat} en el menú de compartir.`;
  } else avisar(`Este navegador no permite compartir la foto. Abre ${b.dataset.chat} y adjúntala.`);
});

$('compartir-foto').onclick = () => {
  const archivo = new File([foto], 'ticket.jpg', { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [archivo] }))
    navigator.share({ files: [archivo] }).catch(() => {});
  else $('estado-chat').textContent = 'Este navegador no permite compartir la foto.';
};

forma.addEventListener('submit', async e => {
  e.preventDefault();
  const error = t => { $('error').textContent = t; };
  const centavos = L.aCentavos(campos.importe.value);
  const mio = campos.mio.value === 'si', elegida = campos.categoria.value, plazo = campos.plazo.value;
  const pide = campos.factura.value === 'espera' || campos.factura.value === 'falta';
  if (centavos === null) return error('Escribe un importe mayor que cero, por ejemplo 245.50');
  if (!campos.descripcion.value.trim()) return error('Escribe una descripción.');
  if (!campos.fecha.value) return error('Elige la fecha.');
  if (!elegida) return error('Elige la categoría.');
  if (elegida === 'Casetas') return error('Elige Casetas (efectivo) o Casetas (TDC).');
  const caseta = /^Casetas \((efectivo|TDC)\)$/.exec(elegida);
  const categoria = caseta ? 'Casetas' : elegida;
  if (pide && plazo === 'fecha' && !campos.limite.value) return error('Elige la fecha límite para facturar.');
  const m = {
    id: editando ? editando.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    creado: editando ? editando.creado : Date.now(),
    perfil: editando ? editando.perfil : perfil, centavos, mio, categoria, plazo,
    descripcion: campos.descripcion.value.trim(),
    fecha: campos.fecha.value,
    formaPago: caseta ? (caseta[1] === 'TDC' ? 'TDC' : 'Efectivo') : '',
    pagado: !mio && campos.pagado.value === 'si',
    dequien: mio ? '' : campos.dequien.value.trim(),
    factura: campos.factura.value,
    limite: plazo === 'fecha' ? campos.limite.value : '',
    foto
  };
  try {
    await Datos.guardar(m);
    movimientos = await Datos.todos();
  } catch (err) { return error('No se pudo guardar. Puede que falte espacio; cierra la app e inténtalo otra vez.'); }
  mes = m.fecha.slice(0, 7);
  dialogo.close();
  pintar();
});

$('nuevo').onclick = () => abrirForma();
$('filtro').onchange = () => pintar();
$('cancelar').onclick = () => dialogo.close();
$('borrar').onclick = async () => {
  if (!editando || !confirm('¿Borrar este gasto y su foto? No se puede deshacer.')) return;
  try {
    await Datos.borrar(editando.id);
    movimientos = await Datos.todos();
    dialogo.close();
    pintar();
  } catch (err) { $('error').textContent = 'No se pudo borrar. Inténtalo otra vez.'; }
};

/* ---------- Presupuesto ---------- */
$('editar-presupuesto').onclick = () => {
  const actual = L.presupuestoDe(presupuestos, perfil, mes);
  $('forma-p').elements.monto.value = actual ? (actual / 100).toFixed(2) : '';
  $('error-p').textContent = '';
  $('dialogo-presupuesto').showModal();
};
$('cancelar-p').onclick = () => $('dialogo-presupuesto').close();
$('forma-p').addEventListener('submit', async e => {
  e.preventDefault();
  const c = L.aCentavos(e.target.elements.monto.value);
  if (c === null) return void ($('error-p').textContent = 'Escribe un importe mayor que cero.');
  const nuevo = JSON.parse(JSON.stringify(presupuestos));
  nuevo[perfil] = nuevo[perfil] || {};
  // conserva el valor anterior para los meses pasados
  if (!Object.keys(nuevo[perfil]).length) {
    const antes = L.presupuestoDe(presupuestos, perfil, mes);
    if (antes) nuevo[perfil]['0000-00'] = antes;
  }
  nuevo[perfil][mes] = c;
  try { await Datos.ponerAjuste('presupuestos', nuevo); }
  catch (err) { return void ($('error-p').textContent = 'No se pudo guardar.'); }
  presupuestos = nuevo;
  $('dialogo-presupuesto').close();
  pintar();
});

/* ---------- Exportar ---------- */
function paraExportar() {
  const periodo = $('rango').value === 'anio' ? mes.slice(0, 4) : mes;
  const lista = movimientos.filter(m => m.perfil === perfil && m.fecha.startsWith(periodo));
  if (!lista.length) $('estado-exportar').textContent = 'No hay gastos en ese periodo.';
  return { periodo, lista };
}
$('compartir-csv').onclick = () => {
  const { periodo, lista } = paraExportar();
  if (!lista.length) return;
  const archivo = new File([L.csv(L.filas(lista))], `gastos-${perfil}-${periodo}.csv`, { type: 'text/csv' });
  const descargar = () => {
    const a = crear('a'); a.href = URL.createObjectURL(archivo); a.download = archivo.name;
    document.body.append(a); a.click(); a.remove();
    $('estado-exportar').textContent = 'Archivo descargado: ábrelo con Excel.';
  };
  if (navigator.canShare && navigator.canShare({ files: [archivo] }))
    navigator.share({ files: [archivo] }).catch(e => { if (e.name !== 'AbortError') descargar(); });
  else descargar();
};
$('copiar-tabla').onclick = async () => {
  const { lista } = paraExportar();
  if (!lista.length) return;
  try {
    await navigator.clipboard.writeText(L.tsv(L.filas(lista)));
    $('estado-exportar').textContent = `Copiado (${plural(lista.length, 'gasto', 'gastos')}). Pega en la primera celda de Excel.`;
  } catch (e) { $('estado-exportar').textContent = 'No se pudo copiar. Usa “Compartir archivo para Excel”.'; }
};
$('compartir-resumen').onclick = () => {
  const { periodo, lista } = paraExportar();
  if (!lista.length) return;
  const total = lista.filter(m => m.mio).reduce((s, m) => s + m.centavos, 0);
  const texto = `Gastos ${perfil === 'trabajo' ? 'de trabajo' : 'personales'} ${periodo}\nTotal: ${formato(total)}\n\n` +
    [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map(m => `${diaCorto(m.fecha)} · ${m.descripcion} (${L.nombreCategoria(m)}) ${formato(m.centavos)} · Factura: ${FACTURAS[m.factura]}${m.mio ? '' : ' · No me corresponde'}`).join('\n');
  if (navigator.share) navigator.share({ text: texto }).catch(() => {});
  else window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank');
};

$('fiscales').addEventListener('submit', async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  d.chatgpt = (d.chatgpt || '').trim();
  if (d.chatgpt && !d.chatgpt.startsWith('https://chatgpt.com/'))
    return void ($('estado-fiscales').textContent = 'El enlace debe empezar con https://chatgpt.com/');
  try { await Datos.ponerAjuste('fiscales', d); fiscales = d; $('estado-fiscales').textContent = 'Guardado en este dispositivo.'; }
  catch (err) { $('estado-fiscales').textContent = 'No se pudo guardar.'; }
});

/* ---------- Constancia fiscal (solo en este dispositivo) ---------- */
let constancia = null;
function pintarConstancia(aviso) {
  $('estado-constancia').textContent = aviso || (constancia ? `Guardada en este dispositivo: ${constancia.name}` : 'Sin constancia. Se guarda solo en este dispositivo.');
  $('ver-constancia').hidden = $('compartir-constancia').hidden = $('quitar-constancia').hidden = !constancia;
}
$('constancia').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return pintarConstancia('Elige un archivo PDF.');
  if (f.size > 10 * 1024 * 1024) return pintarConstancia('El archivo es demasiado grande (máximo 10 MB).');
  const nueva = { name: f.name, blob: f.slice(0, f.size, 'application/pdf') };
  try { await Datos.ponerAjuste('constancia', nueva); constancia = nueva; pintarConstancia(); }
  catch (err) { pintarConstancia('No se pudo guardar.'); }
});
$('compartir-constancia').onclick = () => {
  const archivo = new File([constancia.blob], constancia.name, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) navigator.share({ files: [archivo] }).catch(() => {});
  else window.open(URL.createObjectURL(archivo), '_blank');
};
$('cerrar-visor').onclick = () => $('visor').close();
$('ver-constancia').onclick = async () => {
  const paginas = $('paginas');
  paginas.replaceChildren(crear('p', 'Abriendo…', 'suave'));
  $('visor').showModal();
  try {
    const pdf = await import('./pdf.min.js?v=6.2.108');
    pdf.GlobalWorkerOptions.workerSrc = './pdf.worker.min.js?v=6.2.108';
    const tarea = pdf.getDocument({ data: new Uint8Array(await constancia.blob.arrayBuffer()) });
    const doc = await tarea.promise;
    paginas.replaceChildren();
    for (let n = 1; n <= Math.min(doc.numPages, 10); n++) {
      const pagina = await doc.getPage(n);
      const vista = pagina.getViewport({ scale: 1600 / pagina.getViewport({ scale: 1 }).width });
      const lienzo = crear('canvas');
      lienzo.width = vista.width; lienzo.height = vista.height;
      paginas.append(lienzo);
      await pagina.render({ canvas: lienzo, canvasContext: lienzo.getContext('2d'), viewport: vista }).promise;
    }
    await tarea.destroy();
  } catch (err) {
    paginas.replaceChildren(crear('p', 'No se pudo mostrar este PDF. Usa “Compartir constancia” y guárdalo en Archivos para verlo.', 'error'));
  }
};
$('quitar-constancia').onclick = async () => {
  if (!confirm('¿Quitar la constancia de la app?')) return;
  try { await Datos.ponerAjuste('constancia', null); constancia = null; pintarConstancia(); }
  catch (err) { pintarConstancia('No se pudo quitar.'); }
};
pintarConstancia();
Datos.ajuste('constancia').then(c => { constancia = c || null; pintarConstancia(); }).catch(() => {});

/* ---------- Navegación ---------- */
document.querySelectorAll('[data-perfil]').forEach(b => b.onclick = () => {
  perfil = b.dataset.perfil;
  try { localStorage.setItem('perfil', perfil); } catch (e) {}
  pintar();
});
document.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { vista = b.dataset.ir; pintar(); window.scrollTo(0, 0); });
function mover(paso) {
  const d = fechaDe(mes + '-15');
  if (vista === 'anio') d.setFullYear(d.getFullYear() + paso);
  else d.setMonth(d.getMonth() + paso);
  mes = `${d.getFullYear()}-${dos(d.getMonth() + 1)}`;
  pintar();
}
$('antes').onclick = () => mover(-1);
$('despues').onclick = () => mover(1);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pintar(); });

pintar();
Promise.all([Datos.todos(), Datos.ajuste('presupuestos'), Datos.ajuste('fiscales')])
  .then(([t, p, f]) => {
    movimientos = t; presupuestos = p || {}; fiscales = f || {};
    for (const k in fiscales) if ($('fiscales').elements[k]) $('fiscales').elements[k].value = fiscales[k];
    pintar();
  })
  .catch(() => { alert('No se pudieron leer tus datos. Cierra la app y ábrela otra vez.'); $('nuevo').disabled = true; });

if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
