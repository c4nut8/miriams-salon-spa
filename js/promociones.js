// Motor de promociones: une la segmentación K-Means con las fechas festivas y el cumpleaños.
// Regla: las promociones con descuento no se acumulan; se aplica la de mayor descuento.

// 1) Promoción por segmento (grupos obtenidos con K-Means; "Nueva" = cliente sin historial)
window.NIVELES = {
  'Nueva': {
    nombre: 'Bienvenida', segmento: 'Cliente nuevo (sin historial)', descuento: 10, vigencia: 60,
    titulo: '10 % en tu primera cita', detalle: 'Al registrarte recibes 10 % de descuento en tu primera cita.',
    perfil: 'Te registras y aún no tienes citas.',
  },
  'Recientes ocasionales': {
    nombre: 'Ocasional', segmento: 'Recientes ocasionales', descuento: 10, vigencia: 30,
    titulo: '10 % en tu segunda visita', detalle: 'Si vuelves dentro de los 30 días siguientes a tu última cita.',
    perfil: 'Pocas visitas y una cita reciente.',
  },
  'Habituales': {
    nombre: 'Frecuente', segmento: 'Habituales', descuento: 15, vigencia: 30,
    titulo: 'Combo dúo con 15 %', detalle: '15 % al reservar dos servicios de categorías distintas en la misma cita.',
    perfil: 'Vienes con regularidad y usas varios servicios.',
  },
  'Fieles VIP': {
    nombre: 'VIP', segmento: 'Fieles VIP', descuento: 0, vigencia: 30,
    titulo: 'Cortesía y prioridad', detalle: 'Hidratación capilar o de manos de cortesía en tu siguiente cita y prioridad de horario en fechas festivas.',
    perfil: 'Tus visitas y tu gasto son los más altos.',
  },
  'Inactivos (en riesgo)': {
    nombre: 'Te extrañamos', segmento: 'Inactivos (en riesgo)', descuento: 15, vigencia: 15,
    titulo: '15 % para tu regreso', detalle: '15 % en cualquier servicio, válido por 15 días desde que recibes el mensaje.',
    perfil: 'Hace varios meses que no vienes.',
  },
};

// 2) Fechas festivas (se calculan para cualquier año)
function domingoN(anio, mes, n) { // n-ésimo domingo de un mes (mes 0-11)
  const d = new Date(anio, mes, 1); const desfase = (7 - d.getDay()) % 7;
  return new Date(anio, mes, 1 + desfase + 7 * (n - 1));
}
const sumarDias = (f, n) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + n);
window.festividades = function (anio) {
  const madre = domingoN(anio, 4, 2), padre = domingoN(anio, 5, 3);
  return [
    { id: 'valentin', nombre: 'San Valentín', ini: new Date(anio, 1, 8), fin: new Date(anio, 1, 14), descuento: 15,
      servicios: ['MAN-02', 'MAQ-01', 'PEI-01', 'FAC-03', 'SPA-01'], texto: 'Manicura, maquillaje, peinado, hidratación facial y masaje relajante.' },
    { id: 'mujer', nombre: 'Día de la Mujer', ini: new Date(anio, 2, 4), fin: new Date(anio, 2, 8), descuento: 15,
      servicios: ['SPA-05', 'FAC-01', 'MAN-02'], texto: 'Paquete spa, limpieza facial y manicura semipermanente.' },
    { id: 'madre', nombre: 'Día de la Madre', ini: sumarDias(madre, -9), fin: madre, descuento: 20,
      servicios: ['SPA-05', 'SPA-01', 'MAN-05', 'FAC-03', 'CAP-03', 'POD-01'], texto: 'Spa, pedicura spa, hidratación facial, tinte y podología para mamá.' },
    { id: 'padre', nombre: 'Día del Padre', ini: sumarDias(padre, -7), fin: padre, descuento: 15,
      servicios: ['POD-01', 'SPA-02', 'CAP-06', 'FAC-01'], texto: 'Podología, masaje descontracturante, corte y limpieza facial.' },
    { id: 'patrias', nombre: 'Fiestas Patrias', ini: new Date(anio, 6, 18), fin: new Date(anio, 6, 28), descuento: 10,
      servicios: ['PEI-01', 'MAQ-01', 'MAN-02', 'CAP-01', 'MAQ-04'], texto: 'Peinado, maquillaje, manicura e hidratación capilar para las fiestas.' },
    { id: 'criolla', nombre: 'Halloween y Canción Criolla', ini: new Date(anio, 9, 25), fin: new Date(anio, 9, 31), descuento: 10,
      servicios: ['MAQ-01', 'PEI-01', 'MAQ-04'], texto: 'Maquillaje y peinado para tus fiestas.' },
    { id: 'graduaciones', nombre: 'Graduaciones', ini: new Date(anio, 11, 1), fin: new Date(anio, 11, 20), descuento: 10,
      servicios: ['MAQ-04', 'PEI-01', 'MAQ-01', 'MAN-02', 'CAP-02'], texto: 'Maquillaje + peinado, manicura y keratina para tu graduación.' },
    { id: 'navidad', nombre: 'Navidad y Año Nuevo', ini: new Date(anio, 11, 15), fin: new Date(anio, 11, 31), descuento: 15,
      servicios: ['MAN-02', 'MAN-03', 'MAN-05', 'PEI-01', 'MAQ-04', 'CAP-03', 'CAP-02', 'SPA-05'], texto: 'Uñas, peinado, maquillaje, color, keratina y spa para cerrar el año.' },
  ];
};

// Festividades vigentes o que empiezan en los próximos `anticipo` días
window.festivasCercanas = function (hoy = new Date(), anticipo = 21) {
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const lista = [...festividades(h.getFullYear()), ...festividades(h.getFullYear() + 1)];
  return lista.filter(f => f.fin >= h && f.ini <= sumarDias(h, anticipo))
    .map(f => ({ ...f, vigente: f.ini <= h, diasParaIniciar: Math.round((f.ini - h) / 864e5) }))
    .sort((a, b) => a.ini - b.ini);
};
window.proximaFestividad = function (hoy = new Date()) {
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return [...festividades(h.getFullYear()), ...festividades(h.getFullYear() + 1)].filter(f => f.fin >= h).sort((a, b) => a.ini - b.ini)[0];
};

// 3) Promociones que corresponden a un cliente en una fecha y, opcionalmente, para un servicio
// cliente: { nivel: 'Habituales' | ..., nacimiento: 'AAAA-MM-DD' }
window.promocionesPara = function (cliente, hoy = new Date(), servicio = null) {
  const lista = [];
  const nivel = NIVELES[cliente?.nivel || 'Nueva'] || NIVELES['Nueva'];
  lista.push({ tipo: 'segmento', titulo: `${nivel.nombre}: ${nivel.titulo}`, detalle: nivel.detalle, descuento: nivel.descuento });
  festivasCercanas(hoy, 0).forEach(f => {
    if (!servicio || f.servicios.includes(servicio))
      lista.push({ tipo: 'festiva', titulo: `${f.nombre}: ${f.descuento} %`, detalle: f.texto, descuento: f.descuento });
  });
  if (cliente?.nacimiento) {
    const mes = Number(cliente.nacimiento.slice(5, 7)) - 1;
    if (mes === hoy.getMonth()) lista.push({ tipo: 'cumpleanos', titulo: 'Cumpleaños: 20 %', detalle: '20 % en un servicio durante tu mes de cumpleaños.', descuento: 20 });
  }
  const mejor = lista.reduce((a, b) => (b.descuento > a.descuento ? b : a), lista[0]);
  return { lista, aplicada: mejor, cortesiaVIP: cliente?.nivel === 'Fieles VIP' };
};

// 4) Cálculo de la promoción para una cita concreta (lo usa el panel al registrar la cita).
// perfil: { segmento, ind, nacimiento } · items: [{ codigo, precio, categoria }]
window.aplicarPromocion = function (perfil, fecha, items) {
  const seg = perfil?.segmento || 'Nueva';
  const ind = perfil?.ind;
  const total = items.reduce((s, x) => s + x.precio, 0);
  const todos = pct => items.map(x => Math.round(x.precio * pct) / 100);
  const opciones = [];
  const diasDesdeUltima = ind ? Math.round((fecha - new Date(ind.ultima + 'T12:00')) / 864e5) : null;
  if (seg === 'Nueva' || !ind) opciones.push({ nombre: 'Bienvenida (10 %)', motivo: 'Primera cita', desc: todos(10) });
  if (seg === 'Recientes ocasionales' && diasDesdeUltima != null && diasDesdeUltima <= 30) opciones.push({ nombre: 'Segunda visita (10 %)', motivo: 'Segmento Ocasional', desc: todos(10) });
  if (seg === 'Habituales' && new Set(items.map(x => x.categoria)).size >= 2) opciones.push({ nombre: 'Combo dúo (15 %)', motivo: 'Segmento Frecuente', desc: todos(15) });
  if (seg === 'Inactivos (en riesgo)') opciones.push({ nombre: 'Te extrañamos (15 %)', motivo: 'Segmento en riesgo', desc: todos(15) });
  festivasCercanas(fecha, 0).forEach(f => {
    const desc = items.map(x => (f.servicios.includes(x.codigo) ? Math.round(x.precio * f.descuento) / 100 : 0));
    if (desc.some(d => d > 0)) opciones.push({ nombre: `${f.nombre} (${f.descuento} %)`, motivo: 'Festividad', desc });
  });
  if (perfil?.nacimiento && Number(perfil.nacimiento.slice(5, 7)) - 1 === fecha.getMonth() && items.length) {
    const i = items.reduce((m, x, j) => (x.precio > items[m].precio ? j : m), 0);
    opciones.push({ nombre: 'Cumpleaños (20 %)', motivo: 'Mes de cumpleaños', desc: items.map((x, j) => (j === i ? Math.round(x.precio * 20) / 100 : 0)) });
  }
  opciones.forEach(o => { o.total = o.desc.reduce((s, d) => s + d, 0); });
  opciones.sort((a, b) => b.total - a.total);
  return { opciones, mejor: opciones[0] || null, total, cortesiaVIP: seg === 'Fieles VIP' };
};
