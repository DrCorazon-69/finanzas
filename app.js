// Pantalla: muestra los datos y responde a los botones.
const { CATEGORIAS, FACTURAS, aCentavos, formato, resumen } = Logica;
const $ = id => document.getElementById(id);
const forma = $('forma'), dialogo = $('dialogo'), campos = forma.elements;

let perfil = 'personal';
try { if (localStorage.getItem('perfil') === 'trabajo') perfil = 'trabajo'; } catch (e) {}

const dos = n => String(n).padStart(2, '0');
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };
let mes = hoy().slice(0, 7);
let movimientos = [];
let editando = null;

const fechaDe = iso => new Date(iso + 'T12:00:00');

function crear(etiqueta, texto, clase) {
  const e = document.createElement(etiqueta);
  if (texto !== undefined) e.textContent = texto;
  if (clase) e.className = clase;
  return e;
}

function pintar() {
  document.querySelectorAll('[data-perfil]').forEach(b => b.setAttribute('aria-pressed', b.dataset.perfil === perfil));
  const r = resumen(movimientos, perfil, mes);
  $('total').textContent = formato(r.mios);
  $('cobrar').textContent = formato(r.porCobrar);
  $('mes').textContent = fechaDe(mes + '-01').toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  $('vacio').hidden = r.lista.length > 0;
  $('lista').replaceChildren(...r.lista.map(m => {
    const li = crear('li'), b = crear('button'), izq = crear('span'), der = crear('span', undefined, 'importe');
    b.type = 'button';
    const dia = fechaDe(m.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    izq.append(crear('span', m.descripcion), crear('small', `${dia} · ${m.categoria}`));
    if (!m.mio) izq.append(crear('small', (m.pagado ? 'Ya me pagaron' : 'Por cobrar') + (m.dequien ? ' · ' + m.dequien : '')));
    der.append(crear('span', formato(m.centavos)), crear('small', 'Factura: ' + FACTURAS[m.factura]));
    b.append(izq, der);
    b.onclick = () => abrirForma(m);
    li.append(b);
    return li;
  }));
}

const opcion = (valor, texto) => new Option(texto, valor);

function abrirForma(m) {
  editando = m || null;
  forma.reset();
  $('error').textContent = '';
  $('titulo').textContent = (m ? 'Editar gasto · ' : 'Nuevo gasto · ') + (perfil === 'personal' ? 'Personal' : 'Trabajo');
  campos.categoria.replaceChildren(...CATEGORIAS[perfil].map(c => opcion(c, c)));
  campos.factura.replaceChildren(...Object.entries(FACTURAS).map(([v, t]) => opcion(v, t)));
  campos.importe.value = m ? (m.centavos / 100).toFixed(2) : '';
  campos.descripcion.value = m ? m.descripcion : '';
  campos.fecha.value = m ? m.fecha : hoy();
  if (m) campos.categoria.value = m.categoria;
  campos.mio.value = !m || m.mio ? 'si' : 'no';
  campos.pagado.value = m && m.pagado ? 'si' : 'no';
  campos.dequien.value = m ? m.dequien : '';
  campos.factura.value = m ? m.factura : (perfil === 'trabajo' ? 'espera' : 'noaplica');
  $('ajeno').hidden = campos.mio.value === 'si';
  $('borrar').hidden = !m;
  dialogo.showModal();
}

forma.addEventListener('submit', async e => {
  e.preventDefault();
  const centavos = aCentavos(campos.importe.value);
  if (centavos === null) return void ($('error').textContent = 'Escribe un importe mayor que cero, por ejemplo 245.50');
  if (!campos.descripcion.value.trim()) return void ($('error').textContent = 'Escribe una descripción.');
  if (!campos.fecha.value) return void ($('error').textContent = 'Elige la fecha.');
  const mio = campos.mio.value === 'si';
  const m = {
    id: editando ? editando.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    creado: editando ? editando.creado : Date.now(),
    perfil, centavos, mio,
    descripcion: campos.descripcion.value.trim(),
    fecha: campos.fecha.value,
    categoria: campos.categoria.value,
    pagado: !mio && campos.pagado.value === 'si',
    dequien: mio ? '' : campos.dequien.value.trim(),
    factura: campos.factura.value
  };
  try {
    await Datos.guardar(m);
    movimientos = await Datos.todos();
  } catch (err) {
    return void ($('error').textContent = 'No se pudo guardar. Cierra la app, ábrela e inténtalo otra vez.');
  }
  mes = m.fecha.slice(0, 7);
  dialogo.close();
  pintar();
});

campos.mio.addEventListener('change', () => { $('ajeno').hidden = campos.mio.value === 'si'; });
$('nuevo').onclick = () => abrirForma();
$('cancelar').onclick = () => dialogo.close();
$('borrar').onclick = async () => {
  if (!editando || !confirm('¿Borrar este gasto? No se puede deshacer.')) return;
  try {
    await Datos.borrar(editando.id);
    movimientos = await Datos.todos();
    dialogo.close();
    pintar();
  } catch (err) { $('error').textContent = 'No se pudo borrar. Inténtalo otra vez.'; }
};

document.querySelectorAll('[data-perfil]').forEach(b => b.onclick = () => {
  perfil = b.dataset.perfil;
  try { localStorage.setItem('perfil', perfil); } catch (e) {}
  pintar();
});

function moverMes(paso) {
  const d = fechaDe(mes + '-15');
  d.setMonth(d.getMonth() + paso);
  mes = `${d.getFullYear()}-${dos(d.getMonth() + 1)}`;
  pintar();
}
$('antes').onclick = () => moverMes(-1);
$('despues').onclick = () => moverMes(1);

pintar();
Datos.todos().then(t => { movimientos = t; pintar(); })
  .catch(() => { $('vacio').textContent = 'No se pudieron leer tus datos. Cierra la app y ábrela otra vez.'; $('nuevo').disabled = true; });

if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
