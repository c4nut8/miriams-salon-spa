{
const C = window.CONFIG;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wa = texto => `https://wa.me/${C.WHATSAPP}?text=${encodeURIComponent(texto)}`;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fechaTxt = d => `${d.getDate()} de ${MESES[d.getMonth()]}`;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const servicio = cod => SERVICIOS.find(s => s.codigo === cod);
const hoy = new Date();

// Contacto
$('navWa').href = wa(`Hola, quisiera información sobre los servicios de ${C.NEGOCIO}.`);
$('pWa').href = $('navWa').href; $('pWa').textContent = C.WHATSAPP_VISIBLE;
$('pHorario').textContent = C.HORARIO; $('pCiudad').textContent = C.CIUDAD;
$('modoDatos').textContent = Datos.modo === 'nube'
  ? 'Tus datos se guardan de forma segura y solo los usa el consultorio para atenderte.'
  : 'Versión de demostración: los registros se guardan solo en este navegador.';

// Aviso de la próxima festividad
const prox = proximaFestividad(hoy);
if (prox) {
  const dias = Math.round((prox.ini - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 864e5);
  $('avisoFiesta').innerHTML = dias <= 0
    ? `Ahora: <b>${esc(prox.nombre)}</b>, ${prox.descuento} % en servicios seleccionados hasta el ${fechaTxt(prox.fin)}.`
    : `Próxima temporada: <b>${esc(prox.nombre)}</b>, desde el ${fechaTxt(prox.ini)}. Reserva con anticipación.`;
}

// Promociones de temporada
function pintarPromos() {
  let fiestas = festivasCercanas(hoy, 30);
  if (!fiestas.length && prox) fiestas = [{ ...prox, vigente: false }];
  const tarjetas = fiestas.map(f => {
    const nombres = f.servicios.map(c => servicio(c)?.nombre).filter(Boolean);
    return `<article class="promo">
      <span class="estado ${f.vigente ? 'on' : ''}">${f.vigente ? 'Vigente' : 'Próximamente'}</span>
      <div class="pct">${f.descuento}<small> %</small></div>
      <h3>${esc(f.nombre)}</h3>
      <p>${esc(f.texto)}</p>
      <div class="fechas">Del ${fechaTxt(f.ini)} al ${fechaTxt(f.fin)}</div>
      <a class="btn btn-fucsia" href="${wa(`Hola, quiero separar mi cita por la promoción de ${f.nombre} (${f.descuento} %). Me interesa: ${nombres.slice(0, 3).join(', ')}.`)}">Separar mi cita</a>
    </article>`;
  });
  tarjetas.push(`<article class="promo">
      <span class="estado on">Todo el año</span>
      <div class="pct">20<small> %</small></div>
      <h3>Tu mes de cumpleaños</h3>
      <p>20 % en un servicio durante el mes de tu cumpleaños. Regístrate con tu fecha de nacimiento.</p>
      <div class="fechas">Para clientes registrados</div>
      <a class="btn btn-fucsia" href="#registro">Registrarme</a>
    </article>`);
  $('listaPromos').innerHTML = tarjetas.join('');
}

// Servicios por categoría
let catActiva = CATEGORIAS[0].nombre;
function pintarServicios() {
  $('chipsCat').innerHTML = CATEGORIAS.map(c =>
    `<button class="chip" role="tab" aria-selected="${c.nombre === catActiva}" data-cat="${esc(c.nombre)}">${esc(c.nombre)}</button>`).join('');
  $('descCat').textContent = CATEGORIAS.find(c => c.nombre === catActiva).texto;
  $('listaServicios').innerHTML = SERVICIOS.filter(s => s.categoria === catActiva).map(s => `<li>
      <span>${esc(s.nombre)}</span><span class="min">${s.minutos} min</span><span class="precio">S/ ${s.precio}</span>
      <button type="button" data-reservar="${s.codigo}">Reservar este servicio →</button></li>`).join('');
}
$('chipsCat').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (b) { catActiva = b.dataset.cat; pintarServicios(); } });
$('listaServicios').addEventListener('click', e => {
  const b = e.target.closest('[data-reservar]'); if (!b) return;
  $('vServicio').value = b.dataset.reservar; mostrarPromo(); location.hash = 'reservar'; $('vCelular').focus({ preventScroll: true });
});

// Niveles del Club (segmentos K-Means)
const CLASE = { 'Fieles VIP': 'vip', 'Habituales': 'frecuente', 'Inactivos (en riesgo)': 'extrano' };
$('listaNiveles').innerHTML = ['Nueva', 'Recientes ocasionales', 'Habituales', 'Fieles VIP', 'Inactivos (en riesgo)'].map(k => {
  const n = NIVELES[k];
  return `<article class="nivel ${CLASE[k] || ''}"><span class="tag">${esc(n.perfil)}</span><h3>${esc(n.nombre)}</h3>
    <p class="benef">${esc(n.titulo)}</p><p>${esc(n.detalle)}</p></article>`;
}).join('');

// Registro de clientes
$('rIntereses').innerHTML = CATEGORIAS.map(c => `<label><input type="checkbox" value="${esc(c.nombre)}"> ${esc(c.nombre)}</label>`).join('');
const celValido = c => /^9\d{8}$/.test(String(c).replace(/\D/g, '').slice(-9));
$('formRegistro').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('rError'); err.textContent = '';
  const nombre = $('rNombre').value.trim(), celular = $('rCelular').value;
  if (!nombre) return (err.textContent = 'Escribe tu nombre.');
  if (!celValido(celular)) return (err.textContent = 'Escribe un celular de 9 dígitos que empiece con 9.');
  if (!$('rDatos').checked) return (err.textContent = 'Necesitamos tu autorización para guardar tus datos.');
  const datos = {
    nombre, apellidos: $('rApellidos').value.trim(), celular, nacimiento: $('rNacimiento').value || null,
    sexo: $('rSexo').value || null, distrito: $('rDistrito').value || null, origen: $('rOrigen').value || null,
    intereses: [...$('rIntereses').querySelectorAll('input:checked')].map(i => i.value),
    acepta_datos: true, acepta_whatsapp: $('rWhats').checked,
  };
  try {
    const r = await Datos.registrarCliente(datos);
    if (r.duplicado) return (err.textContent = 'Ese celular ya está registrado. Puedes reservar directamente.');
    const codigo = 'BIENVENIDA-' + String(datos.celular).replace(/\D/g, '').slice(-4);
    const res = $('rResultado'); res.hidden = false;
    res.innerHTML = `<strong>¡Bienvenida al Club Miriam's, ${esc(nombre)}!</strong>
      <p>Tu beneficio: <b>10 % en tu primera cita</b>, válido por 60 días. Menciona este código al reservar:</p>
      <div class="codigo">${esc(codigo)}</div>
      <a class="btn btn-fucsia" href="${wa(`Hola, soy ${nombre}. Me registré en la página y quiero usar mi código ${codigo}.`)}">Usar mi código por WhatsApp</a>`;
    e.target.querySelectorAll('input:not([type=checkbox]),select').forEach(i => (i.value = ''));
    $('vCelular').value = datos.celular; $('vNombre').value = nombre; mostrarPromo();
  } catch (x) { err.textContent = 'No se pudo guardar el registro. Inténtalo de nuevo o escríbenos por WhatsApp.'; console.error(x); }
});

// Reserva
$('vServicio').innerHTML = '<option value="">Elegir servicio</option>' + CATEGORIAS.map(c =>
  `<optgroup label="${esc(c.nombre)}">${SERVICIOS.filter(s => s.categoria === c.nombre).map(s => `<option value="${s.codigo}">${esc(s.nombre)} · S/ ${s.precio}</option>`).join('')}</optgroup>`).join('');
const horas = []; for (let h = 10; h <= 20; h++) { horas.push(`${h}:00`); horas.push(`${h}:30`); }
$('vHora').innerHTML = '<option value="">Elegir hora</option>' + horas.map(h => `<option>${h}</option>`).join('');
const manana = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + (hoy.getDay() === 6 ? 2 : 1));
$('vFecha').min = iso(hoy); $('vFecha').value = iso(manana);

let clienteActual = null;
async function mostrarPromo() {
  const caja = $('vPromo');
  const cel = $('vCelular').value; const cod = $('vServicio').value || null;
  const fecha = $('vFecha').value ? new Date($('vFecha').value + 'T12:00') : hoy;
  clienteActual = celValido(cel) ? await Datos.nivelPorCelular(cel).catch(() => null) : null;
  if (clienteActual && !$('vNombre').value) $('vNombre').value = clienteActual.nombre;
  if (!celValido(cel) && !cod) { caja.innerHTML = ''; return; }
  const p = promocionesPara(clienteActual || { nivel: 'Nueva' }, fecha, cod);
  const quien = clienteActual ? `Nivel ${esc(NIVELES[clienteActual.nivel]?.nombre || clienteActual.nivel)}` : (celValido(cel) ? 'Aún no estás registrada(o): regístrate para recibir 10 % en tu primera cita.' : 'Escribe tu celular para ver tu beneficio.');
  const conDesc = p.lista.filter(x => x.descuento > 0);
  caja.innerHTML = `<strong>${quien}</strong>
    ${conDesc.length ? `<p class="mejor">Se aplica: ${esc(p.aplicada.titulo)}</p>` : ''}
    <ul>${p.lista.filter(x => clienteActual || x.tipo !== 'segmento').map(x => `<li>${esc(x.titulo)}. ${esc(x.detalle)}</li>`).join('')}</ul>
    ${p.cortesiaVIP ? '<p>Además recibes tu cortesía VIP.</p>' : ''}`;
}
['vCelular', 'vServicio', 'vFecha'].forEach(id => $(id).addEventListener(id === 'vCelular' ? 'input' : 'change', mostrarPromo));

$('formReserva').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('vError'); err.textContent = '';
  const nombre = $('vNombre').value.trim(), celular = $('vCelular').value, cod = $('vServicio').value, fecha = $('vFecha').value, hora = $('vHora').value;
  if (!celValido(celular)) return (err.textContent = 'Escribe un celular de 9 dígitos que empiece con 9.');
  if (!nombre) return (err.textContent = 'Escribe tu nombre.');
  if (!cod) return (err.textContent = 'Elige un servicio.');
  if (!fecha || fecha < iso(hoy)) return (err.textContent = 'Elige una fecha desde hoy.');
  if (new Date(fecha + 'T12:00').getDay() === 0) return (err.textContent = 'Los domingos no atendemos. Elige otro día.');
  if (!hora) return (err.textContent = 'Elige una hora.');
  const s = servicio(cod);
  const p = promocionesPara(clienteActual || { nivel: 'Nueva' }, new Date(fecha + 'T12:00'), cod);
  const promo = p.aplicada.descuento > 0 ? p.aplicada.titulo : '';
  try {
    await Datos.solicitarReserva({ nombre, celular, servicio: s.codigo, fecha, hora, nota: $('vNota').value.trim(), promocion: promo });
    const f = new Date(fecha + 'T12:00');
    const texto = `Hola, soy ${nombre}. Quisiera reservar ${s.nombre} el ${fechaTxt(f)} a las ${hora}.${promo ? ` Promoción: ${promo}.` : ''}${$('vNota').value.trim() ? ` Nota: ${$('vNota').value.trim()}` : ''}`;
    const res = $('vResultado'); res.hidden = false;
    res.innerHTML = `<strong>Solicitud registrada.</strong>
      <p>${esc(s.nombre)} · ${fechaTxt(f)} · ${esc(hora)}${promo ? ` · ${esc(promo)}` : ''}</p>
      <p>Envíanos el mensaje para confirmar tu horario:</p>
      <a class="btn btn-fucsia" href="${wa(texto)}">Confirmar por WhatsApp</a>
      <p class="sub">Si no se abre, escríbenos al ${esc(C.WHATSAPP_VISIBLE)}.</p>`;
  } catch (x) { err.textContent = 'No se pudo registrar la solicitud. Escríbenos por WhatsApp.'; console.error(x); }
});

pintarPromos(); pintarServicios();
}
