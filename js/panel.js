{
// ================= Utilidades =================
const C = window.CONFIG;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const soles = n => 'S/ ' + Math.round(n).toLocaleString('es-PE');
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const iso = Modelos.isoDia;
const f12 = s => new Date(s + 'T12:00');
const fCorta = s => { const d = f12(s); return `${d.getDate()} ${MESES[d.getMonth()]}${d.getFullYear() !== HOY.getFullYear() ? ' ' + d.getFullYear() : ''}`; };
const fLarga = d => `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES_L[d.getMonth()]} de ${d.getFullYear()}`;
const svc = cod => SERVICIOS.find(s => s.codigo === cod) || { codigo: cod, nombre: cod, categoria: '', precio: 0, minutos: 60 };
const wa = (cel, txt) => `https://wa.me/51${String(cel).replace(/\D/g, '').slice(-9)}?text=${encodeURIComponent(txt)}`;
const HOY = new Date(); const HOY_ISO = iso(HOY);
const SEG = { 'Fieles VIP': ['VIP', 's-vip'], 'Habituales': ['Frecuente', 's-hab'], 'Recientes ocasionales': ['Ocasional', 's-rec'], 'Inactivos (en riesgo)': ['Te extrañamos', 's-ina'], 'Nueva': ['Nueva', 's-new'] };
const chipSeg = s => `<span class="chip ${SEG[s]?.[1] || ''}">${esc(SEG[s]?.[0] || s)}</span>`;
const chipEst = e => `<span class="chip e-${esc(e.split(' ')[0])}">${esc(e)}</span>`;
const chipPri = p => `<span class="chip p-${esc(p)}">${p === 'Nueva' ? 'Sin historial' : esc(p)}</span>`;
const pct = p => (p == null ? '—' : Math.round(p * 100) + ' %');
const HORAS = []; for (let h = 10; h <= 21; h++) { HORAS.push(`${h}:00`); if (h < 21) HORAS.push(`${h}:30`); }
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function aviso(t) { const a = $('aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 2600); }
const totalCita = c => c.servicios.reduce((s, x) => s + x.monto, 0);

// ================= Estado =================
const S = { clientes: [], citas: [], solicitudes: [], campanas: [], inventario: [], perfiles: [], mapa: new Map(), vista: 'inicio', dia: HOY_ISO, sub: { citas: 'agenda', campanas: 'reactivacion' } };

function recalcular() {
  S.perfiles = Modelos.perfilar(S.clientes, S.citas, HOY);
  S.mapa = new Map(S.perfiles.map(p => [p.id, p]));
  clearTimeout(recalcular.t);
  recalcular.t = setTimeout(() => {
    const porId = new Map(S.clientes.map(c => [c.id, c]));
    Datos.publicarNiveles(S.perfiles).then(() => S.perfiles.forEach(x => { const c = porId.get(x.id); if (c) c.nivel = x.segmento; })).catch(console.error);
  }, 400);
  const pend = S.solicitudes.filter(s => s.estado === 'Pendiente').length;
  $('cntSol').hidden = !pend; $('cntSol').textContent = pend;
}

// ================= Acceso =================
async function iniciar() {
  if (Datos.modo === 'nube') { $('lblUsuario').hidden = false; $('aPista').textContent = 'Ingresa con tu usuario y contraseña.'; }
  else $('aPista').textContent = `Modo demostración. Contraseña: ${C.CLAVE_DEMO}`;
  if (await Datos.sesionActiva()) return arrancar();
  $('acceso').hidden = false;
}
$('formAcceso').addEventListener('submit', async e => {
  e.preventDefault(); $('aError').textContent = '';
  try {
    if (await Datos.iniciarSesion($('aUsuario').value.trim(), $('aClave').value)) arrancar();
    else $('aError').textContent = 'Contraseña incorrecta.';
  } catch (x) { $('aError').textContent = 'No se pudo iniciar sesión: ' + x.message; }
});
$('btnSalir').addEventListener('click', async () => { await Datos.cerrarSesion(); location.reload(); });

async function arrancar() {
  $('acceso').hidden = true; $('app').hidden = false;
  $('hoyTxt').textContent = fLarga(HOY);
  if (Datos.modo === 'local') { $('bandaDemo').hidden = false; $('bandaDemo').textContent = 'Modo demostración: datos de 493 clientes generados para el proyecto. Los cambios se guardan en este navegador hasta conectar Supabase.'; }
  try {
    await Modelos.cargar();
    Object.assign(S, await Datos.cargarTodo());
  } catch (x) { $('v-inicio').innerHTML = `<p class="error">No se pudieron cargar los datos: ${esc(x.message)}</p>`; return; }
  recalcular();
  addEventListener('hashchange', ruta); ruta();
}

// ================= Navegación =================
const TITULOS = { inicio: 'Inicio', citas: 'Citas', clientes: 'Clientes', campanas: 'Campañas', inventario: 'Stock y recomendaciones', modelos: 'Modelos de IA' };
function ruta() {
  const v = (location.hash || '#inicio').slice(1);
  S.vista = TITULOS[v] ? v : 'inicio';
  document.querySelectorAll('.vista').forEach(s => (s.hidden = s.id !== 'v-' + S.vista));
  document.querySelectorAll('#menu a').forEach(a => a.classList.toggle('activo', a.dataset.v === S.vista));
  $('titulo').textContent = TITULOS[S.vista];
  pintar();
}
function pintar() { ({ inicio: vInicio, citas: vCitas, clientes: vClientes, campanas: vCampanas, inventario: vInventario, modelos: vModelos })[S.vista](); }
$('btnNuevaCita').addEventListener('click', () => dlgCita());

// ================= Diálogo genérico =================
function dialogo(html, alAbrir) {
  const d = $('dlg'); $('dlgCuerpo').innerHTML = html; d.showModal(); const h = $('dlgCuerpo').querySelector('h2'); if (h) { h.tabIndex = -1; h.focus(); } d.scrollTop = 0; if (alAbrir) alAbrir($('dlgCuerpo'));
  return new Promise(res => d.addEventListener('close', () => res(d.returnValue), { once: true }));
}

// ================= INICIO =================
function vInicio() {
  const mes = HOY_ISO.slice(0, 7);
  const delMes = S.citas.filter(c => c.fecha.startsWith(mes));
  const atMes = delMes.filter(c => c.estado === 'Atendida');
  const progMes = delMes.filter(c => c.estado === 'Programada');
  const ingresos = atMes.reduce((s, c) => s + totalCita(c), 0);
  const est = Modelos.demandaMes(mes);
  const hoyC = S.citas.filter(c => c.fecha === HOY_ISO && c.estado !== 'Reprogramada').sort((a, b) => a.hora.localeCompare(b.hora));
  const pend = S.solicitudes.filter(s => s.estado === 'Pendiente').length;
  const alta = S.perfiles.filter(p => p.prioridad === 'Alta' && p.ind && p.ind.recencia <= 365 && !p.proxima).length;
  const bajos = S.inventario.filter(p => p.precio < 250 && p.stock <= p.minimo).length;
  const prox = proximaFestividad(HOY);
  const segs = ['Fieles VIP', 'Habituales', 'Recientes ocasionales', 'Inactivos (en riesgo)', 'Nueva'].map(s => [s, S.perfiles.filter(p => p.segmento === s).length]);
  const maxS = Math.max(...segs.map(x => x[1]));
  $('v-inicio').innerHTML = `
  <div class="grid g-tiles">
    <div class="tarjeta tile rosa"><div class="et">Citas de hoy</div><div class="num">${hoyC.length}</div><div class="det">${hoyC.filter(c => c.estado === 'Atendida').length} atendidas · ${hoyC.filter(c => c.estado === 'Programada').length} por atender</div></div>
    <div class="tarjeta tile"><div class="et">Citas de ${MESES_L[HOY.getMonth()]}</div><div class="num">${atMes.length + progMes.length}<small style="font-size:16px"> / ${est}</small></div><div class="det">${atMes.length} atendidas + ${progMes.length} programadas · ${est} estimadas por el modelo</div></div>
    <div class="tarjeta tile"><div class="et">Ingresos del mes</div><div class="num">${soles(ingresos)}</div><div class="det">Solo citas atendidas</div></div>
    <div class="tarjeta tile lav"><div class="et">Solicitudes de la página</div><div class="num">${pend}</div><a href="#citas" data-sub="solicitudes">Revisar solicitudes →</a></div>
    <div class="tarjeta tile cel"><div class="et">Clientes por reactivar</div><div class="num">${alta}</div><a href="#campanas" data-camp="reactivacion">Ver campaña →</a></div>
  </div>
  <div class="grid g-2" style="margin-top:16px">
    <div class="tarjeta"><h2>Agenda de hoy</h2>${listaCitas(hoyC, 'Hoy no hay citas registradas.')}</div>
    <div class="grid">
      <div class="tarjeta"><h2>Próxima temporada</h2>${prox ? `<p style="margin:0"><b>${esc(prox.nombre)}</b> · ${prox.descuento} %<br><span class="sub">Del ${prox.ini.getDate()} de ${MESES_L[prox.ini.getMonth()]} al ${prox.fin.getDate()} de ${MESES_L[prox.fin.getMonth()]}. ${esc(prox.texto)}</span></p>
        <p style="margin:10px 0 0"><a href="#campanas" data-camp="festividad">Preparar campaña de ${esc(prox.nombre)} →</a></p>` : ''}
        ${bajos ? `<p style="margin:12px 0 0" class="sub">${bajos} productos están en su stock mínimo. <a href="#inventario">Ver stock →</a></p>` : ''}</div>
      <div class="tarjeta"><h2>Clientes por segmento</h2>${segs.map(([s, n]) => `<div class="fila-barra"><span>${chipSeg(s)}</span><div class="barra"><i style="width:${(n / maxS) * 100}%"></i></div><span class="n">${n}</span></div>`).join('')}
        <p class="sub" style="margin:6px 0 0">Asignados por K-Means con los datos al día de hoy.</p></div>
    </div>
  </div>
  <div class="tarjeta" style="margin-top:16px"><h2>Citas atendidas por mes y demanda estimada</h2>
    <div class="leyenda"><span><i style="background:var(--rosa)"></i>Atendidas</span><span><i style="background:var(--celeste)"></i>Estimación del modelo</span></div>
    <div class="fig" id="figDemanda"><svg></svg></div></div>`;
  enlazarAccionesCitas($('v-inicio'));
  $('v-inicio').querySelectorAll('[data-sub]').forEach(a => a.addEventListener('click', () => (S.sub.citas = a.dataset.sub)));
  $('v-inicio').querySelectorAll('[data-camp]').forEach(a => a.addEventListener('click', () => (S.sub.campanas = a.dataset.camp)));
  graficoDemanda();
}

function graficoDemanda() {
  const caja = $('figDemanda'); if (!caja) return; const svg = caja.querySelector('svg');
  const meses = []; const d0 = new Date(HOY.getFullYear(), HOY.getMonth() - 13, 1);
  for (let i = 0; i < 17; i++) { const d = new Date(d0.getFullYear(), d0.getMonth() + i, 1); meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
  const real = meses.map(m => (m <= HOY_ISO.slice(0, 7) ? S.citas.filter(c => c.estado === 'Atendida' && c.fecha.startsWith(m)).length : null));
  const est = meses.map(m => Modelos.demandaMes(m));
  const dibujar = () => {
    const W = caja.clientWidth, H = caja.clientHeight, pl = 34, pb = 24, pt = 10; if (W < 100 || H < 80) return;
    const max = Math.ceil(Math.max(...est, ...real.filter(x => x != null)) / 20) * 20;
    const x = i => pl + (i + 0.5) * ((W - pl - 6) / meses.length), y = v => pt + (H - pt - pb) * (1 - v / max);
    const bw = Math.max(6, (W - pl) / meses.length * 0.55); const corto = W < 520;
    let s = '';
    for (let v = 0; v <= max; v += max / 4) s += `<line x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#efdcea"/><text x="${pl - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#7c7584">${v}</text>`;
    real.forEach((v, i) => { if (v != null) s += `<rect x="${x(i) - bw / 2}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" rx="4" fill="#e3adcb"><title>${meses[i]}: ${v} citas</title></rect>`; });
    s += `<polyline fill="none" stroke="#9db6c7" stroke-width="2.5" points="${est.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>`;
    est.forEach((v, i) => { s += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="#fff" stroke="#557a92" stroke-width="1.5"><title>${meses[i]}: ${v} estimadas</title></circle>`; });
    meses.forEach((m, i) => { if (!corto || i % 2 === 0) s += `<text x="${x(i)}" y="${H - 6}" font-size="11" text-anchor="middle" fill="#7c7584">${MESES[Number(m.slice(5)) - 1]}${m.endsWith('-01') || i === 0 ? ' ' + m.slice(2, 4) : ''}</text>`; });
    svg.innerHTML = s;
  };
  if (graficoDemanda.ro) graficoDemanda.ro.disconnect();
  graficoDemanda.ro = new ResizeObserver(dibujar); graficoDemanda.ro.observe(caja);
}

// ================= CITAS =================
function listaCitas(citas, vacio) {
  if (!citas.length) return `<p class="vacio">${esc(vacio)}</p>`;
  return `<ul class="lista">${citas.map(c => {
    const p = S.mapa.get(c.cliente) || { nombre: c.cliente };
    const prog = c.estado === 'Programada';
    return `<li><span class="hora">${esc(c.hora)}</span>
      <div><b>${esc(p.nombre)} ${esc(p.apellidos || '')}</b> ${p.segmento ? chipSeg(p.segmento) : ''} ${chipEst(c.estado)}<br>
        <span class="sub">${c.servicios.map(s => esc(svc(s.codigo).nombre)).join(' + ')} · ${soles(totalCita(c))}${c.promocion ? ' · ' + esc(c.promocion) : ''}</span></div>
      <div class="acciones">${prog ? `<button class="btn btn-peq btn-prim" data-acc="Atendida" data-id="${esc(c.id)}">Atendida</button>
        <button class="btn btn-peq btn-sec" data-acc="reprogramar" data-id="${esc(c.id)}">Reprogramar</button>
        <button class="btn btn-peq btn-sec" data-acc="No asistió" data-id="${esc(c.id)}">No vino</button>
        <button class="btn btn-peq btn-sec" data-acc="Cancelada" data-id="${esc(c.id)}">Cancelar</button>` : ''}
        ${p.celular ? `<a class="btn btn-peq btn-wa" href="${wa(p.celular, `Hola ${p.nombre}, te recordamos tu cita en ${C.NEGOCIO} el ${fCorta(c.fecha)} a las ${c.hora}. ¡Te esperamos!`)}" target="_blank" rel="noopener">Recordar</a>` : ''}</div></li>`;
  }).join('')}</ul>`;
}
function enlazarAccionesCitas(raiz) {
  raiz.querySelectorAll('[data-acc]').forEach(b => b.addEventListener('click', () => accionCita(b.dataset.id, b.dataset.acc)));
}
async function accionCita(id, acc) {
  const c = S.citas.find(x => x.id === id); if (!c) return;
  if (acc === 'reprogramar') {
    const r = await dialogo(`<h2>Reprogramar cita</h2><p class="sub">${esc(S.mapa.get(c.cliente)?.nombre || '')} · ${c.servicios.map(s => esc(svc(s.codigo).nombre)).join(' + ')}</p>
      <div class="form-g"><label>Nueva fecha<input type="date" id="rpF" value="${c.fecha}" min="${HOY_ISO}"></label>
      <label>Hora<select id="rpH">${HORAS.map(h => `<option ${h === c.hora ? 'selected' : ''}>${h}</option>`).join('')}</select></label></div>
      <div class="dlg-pie"><button class="btn btn-sec" value="no">Volver</button><button class="btn btn-prim" value="si" id="rpOk">Reprogramar</button></div>`,
    b => { b.querySelector('#rpOk').addEventListener('click', () => { b.dataset.f = b.querySelector('#rpF').value; b.dataset.h = b.querySelector('#rpH').value; }); });
    if (r !== 'si') return;
    const b = $('dlgCuerpo'); if (f12(b.dataset.f).getDay() === 0) return aviso('Los domingos no se atiende.');
    const nueva = { ...c, id: nuevoId(), fecha: b.dataset.f, hora: b.dataset.h, estado: 'Programada', reprogramada_desde: c.id };
    c.estado = 'Reprogramada';
    await Datos.guardarCita(c); await Datos.guardarCita(nueva); S.citas.push(nueva);
    aviso('Cita reprogramada para el ' + fCorta(nueva.fecha));
  } else {
    c.estado = acc; await Datos.guardarCita(c);
    aviso(acc === 'Atendida' ? 'Cita atendida. Segmento y probabilidad actualizados.' : 'Cita marcada como ' + acc.toLowerCase());
  }
  recalcular(); pintar();
}
const nuevoId = () => 'CW' + Date.now().toString(36).toUpperCase();

function vCitas() {
  const t = S.sub.citas;
  const pend = S.solicitudes.filter(s => s.estado === 'Pendiente');
  let cuerpo = '';
  if (t === 'agenda') {
    const delDia = S.citas.filter(c => c.fecha === S.dia && c.estado !== 'Reprogramada').sort((a, b) => a.hora.localeCompare(b.hora));
    cuerpo = `<div class="filtros"><button class="btn btn-sec btn-peq" id="dAnt">← Anterior</button><input type="date" id="dFecha" value="${S.dia}">
      <button class="btn btn-sec btn-peq" id="dSig">Siguiente →</button><button class="btn btn-sec btn-peq" id="dHoy">Hoy</button></div>
      <div class="tarjeta"><h2 style="text-transform:none">${esc(fLarga(f12(S.dia)))}</h2>${f12(S.dia).getDay() === 0 ? '<p class="vacio">Domingo: el consultorio no atiende.</p>' : listaCitas(delDia, 'No hay citas para este día.')}
      <p class="sub" style="margin:10px 0 0">${delDia.length} citas · ${soles(delDia.filter(c => c.estado === 'Atendida').reduce((s, c) => s + totalCita(c), 0))} cobrados</p></div>`;
  } else if (t === 'solicitudes') {
    cuerpo = `<div class="tarjeta"><h2>Solicitudes desde la página web</h2>${pend.length ? `<ul class="lista">${pend.map(s => {
      const cli = S.perfiles.find(p => p.celular === s.celular);
      return `<li><span class="hora">${esc(s.hora)}</span><div><b>${esc(s.nombre)}</b> ${cli ? chipSeg(cli.segmento) : '<span class="chip s-new">Cliente nuevo</span>'}<br>
        <span class="sub">${esc(svc(s.servicio).nombre)} · ${fCorta(s.fecha)} · ${esc(s.celular)}${s.nota ? ' · ' + esc(s.nota) : ''}${s.promocion ? ' · ' + esc(s.promocion) : ''}</span></div>
        <div class="acciones"><button class="btn btn-peq btn-prim" data-conf="${esc(s.id)}">Confirmar</button><button class="btn btn-peq btn-sec" data-rech="${esc(s.id)}">Rechazar</button>
        <a class="btn btn-peq btn-wa" target="_blank" rel="noopener" href="${wa(s.celular, `Hola ${s.nombre}, recibimos tu solicitud de ${svc(s.servicio).nombre} para el ${fCorta(s.fecha)} a las ${s.hora}.`)}">Escribir</a></div></li>`;
    }).join('')}</ul>` : '<p class="vacio">No hay solicitudes pendientes.</p>'}</div>`;
  } else {
    const q = norm(S.qHist || '');
    const lista = S.citas.filter(c => { if (!q) return true; const p = S.mapa.get(c.cliente); return norm(`${p?.nombre} ${p?.apellidos} ${p?.celular} ${c.id}`).includes(q); })
      .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora)).slice(0, 60);
    cuerpo = `<div class="filtros"><input type="search" id="qHist" placeholder="Buscar por cliente, celular o código" value="${esc(S.qHist || '')}"></div>
      <div class="tarjeta tabla-c"><table><thead><tr><th>Fecha</th><th>Hora</th><th>Cliente</th><th>Servicios</th><th>Promoción</th><th class="n">Monto</th><th>Estado</th></tr></thead><tbody>
      ${lista.map(c => { const p = S.mapa.get(c.cliente); return `<tr class="clic" data-cli="${esc(c.cliente)}"><td>${fCorta(c.fecha)}</td><td>${esc(c.hora)}</td><td>${esc(p?.nombre || c.cliente)} ${esc(p?.apellidos || '')}</td>
        <td>${c.servicios.map(s => esc(svc(s.codigo).nombre)).join(' + ')}</td><td>${esc(c.promocion || '—')}</td><td class="n">${soles(totalCita(c))}</td><td>${chipEst(c.estado)}</td></tr>`; }).join('')}
      </tbody></table><p class="sub">Se muestran las 60 citas más recientes de ${S.citas.length}.</p></div>`;
  }
  $('v-citas').innerHTML = `<div class="pestanas" role="tablist">
    ${[['agenda', 'Agenda del día'], ['solicitudes', `Solicitudes (${pend.length})`], ['historial', 'Historial']].map(([k, n]) => `<button role="tab" aria-selected="${t === k}" data-t="${k}">${n}</button>`).join('')}</div>${cuerpo}`;
  const v = $('v-citas');
  v.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { S.sub.citas = b.dataset.t; vCitas(); }));
  enlazarAccionesCitas(v);
  const mover = n => { const d = f12(S.dia); d.setDate(d.getDate() + n); S.dia = iso(d); vCitas(); };
  if ($('dAnt')) { $('dAnt').onclick = () => mover(-1); $('dSig').onclick = () => mover(1); $('dHoy').onclick = () => { S.dia = HOY_ISO; vCitas(); }; $('dFecha').onchange = e => { if (e.target.value) { S.dia = e.target.value; vCitas(); } }; }
  v.querySelectorAll('[data-conf]').forEach(b => b.addEventListener('click', () => confirmarSolicitud(b.dataset.conf)));
  v.querySelectorAll('[data-rech]').forEach(b => b.addEventListener('click', async () => { const s = S.solicitudes.find(x => String(x.id) === b.dataset.rech); s.estado = 'Rechazada'; await Datos.actualizarSolicitud(s.id, { estado: 'Rechazada' }); recalcular(); vCitas(); aviso('Solicitud rechazada'); }));
  v.querySelectorAll('[data-cli]').forEach(r => r.addEventListener('click', () => fichaCliente(r.dataset.cli)));
  if ($('qHist')) $('qHist').addEventListener('input', e => { S.qHist = e.target.value; clearTimeout(vCitas.t); vCitas.t = setTimeout(() => { vCitas(); $('qHist').focus(); $('qHist').setSelectionRange(99, 99); }, 250); });
}

async function confirmarSolicitud(id) {
  const s = S.solicitudes.find(x => String(x.id) === String(id)); if (!s) return;
  let cli = S.perfiles.find(p => p.celular === s.celular);
  if (!cli) { // cliente nuevo que pidió por la página: se crea su ficha
    cli = { id: 'W' + Date.now().toString(36).toUpperCase(), nombre: s.nombre, apellidos: '', celular: s.celular, sexo: '', acepta_datos: true, acepta_whatsapp: true, origen_registro: 'Página web', nivel: 'Nueva', creado: new Date().toISOString() };
    await Datos.guardarCliente(cli); S.clientes.push(cli); recalcular();
  }
  dlgCita({ cliente: cli.id, fecha: s.fecha, hora: s.hora, servicios: [s.servicio], solicitud: s });
}

// ---------- Registrar / editar cita ----------
function dlgCita(pre = {}) {
  const st = { cliente: pre.cliente || null, servicios: (pre.servicios || []).map(c => svc(c)), promoManual: null };
  const html = `<h2>${pre.solicitud ? 'Confirmar solicitud' : 'Nueva cita'}</h2>
    <label>Cliente<input id="ncBuscar" placeholder="Buscar por nombre o celular" autocomplete="off"></label>
    <ul class="sugerencias" id="ncSug" hidden></ul>
    <div id="ncCli" class="sub"></div>
    <button type="button" class="enlace" id="ncNuevo">+ Registrar cliente nuevo</button>
    <div class="form-g"><label>Fecha<input type="date" id="ncF" value="${pre.fecha || S.dia}" min="2025-01-01"></label>
      <label>Hora<select id="ncH">${HORAS.map(h => `<option ${h === (pre.hora || '16:00') ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
      <label class="ancho">Agregar servicio<select id="ncS"><option value="">Elegir servicio</option>${CATEGORIAS.map(c => `<optgroup label="${esc(c.nombre)}">${SERVICIOS.filter(s => s.categoria === c.nombre).map(s => `<option value="${s.codigo}">${esc(s.nombre)} · S/ ${s.precio}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label>Tipo de visita<select id="ncT"><option>Recurrente</option><option>Seguimiento</option><option>Nueva</option></select></label>
      <label>Ocasión<select id="ncO"><option>Normal</option><option>Evento</option><option>Festividad</option></select></label></div>
    <ul class="items" id="ncItems"></ul>
    <div id="ncRec" class="sub"></div>
    <div class="resumen" id="ncRes"></div>
    <p class="error" id="ncErr"></p>
    <div class="dlg-pie"><button class="btn btn-sec" value="no">Cancelar</button><button class="btn btn-prim" id="ncOk" value="si">Guardar cita</button></div>`;
  dialogo(html, b => {
    const q = b.querySelector('#ncBuscar'), sug = b.querySelector('#ncSug');
    const fecha = () => f12(b.querySelector('#ncF').value || HOY_ISO);
    const pintarCli = () => {
      const p = S.mapa.get(st.cliente);
      b.querySelector('#ncCli').innerHTML = p ? `<b>${esc(p.nombre)} ${esc(p.apellidos || '')}</b> · ${esc(p.celular)} · ${chipSeg(p.segmento)} · volver: ${pct(p.prob)}` : 'Ningún cliente seleccionado.';
      if (p && p.ind) b.querySelector('#ncT').value = p.ind.tratamiento_activo ? 'Seguimiento' : 'Recurrente'; else if (p) b.querySelector('#ncT').value = 'Nueva';
      calcular();
    };
    const calcular = () => {
      const p = S.mapa.get(st.cliente);
      const items = st.servicios.map(s => ({ codigo: s.codigo, precio: s.precio, categoria: s.categoria }));
      const r = aplicarPromocion(p ? { segmento: p.segmento, ind: p.ind, nacimiento: p.nacimiento } : null, fecha(), items);
      const elegida = st.promoManual === '' ? null : (r.opciones.find(o => o.nombre === st.promoManual) || r.mejor);
      st.calc = { r, elegida, items };
      b.querySelector('#ncItems').innerHTML = st.servicios.map((s, i) => `<li><span>${esc(s.nombre)}<br><span class="sub">${s.minutos} min</span></span><span class="n">${soles(s.precio)}${elegida && elegida.desc[i] ? ` <span class="sub">−${soles(elegida.desc[i])}</span>` : ''}</span><button type="button" class="enlace" data-quitar="${i}">Quitar</button></li>`).join('');
      const recs = Modelos.recomendar(st.servicios.map(s => s.codigo));
      b.querySelector('#ncRec').innerHTML = recs.length ? `Sugerencia (reglas de asociación): ${recs.map(r => `<button type="button" class="btn btn-peq btn-sec" data-sug="${r.ofrecer}">+ ${esc(svc(r.ofrecer).nombre)} · ${Math.round(r.confianza * 100)} %</button>`).join(' ')}` : '';
      b.querySelectorAll('[data-sug]').forEach(x => x.addEventListener('click', () => { st.servicios.push(svc(x.dataset.sug)); calcular(); }));
      const desc = elegida ? elegida.total : 0;
      b.querySelector('#ncRes').innerHTML = items.length ? `<label>Promoción aplicada<select id="ncP"><option value="">Sin promoción</option>${r.opciones.map(o => `<option ${elegida && o.nombre === elegida.nombre ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}</select></label>
        <span class="sub">${r.opciones.length ? `El sistema eligió la de mayor descuento según el segmento, la fecha y el cumpleaños.` : 'No hay promociones aplicables para esta cita.'}${r.cortesiaVIP ? ' Cliente VIP: corresponde servicio de cortesía.' : ''}</span>
        <div>Subtotal ${soles(r.total)} · Descuento ${soles(desc)}</div><div class="total">Total ${soles(r.total - desc)}</div>` : '<span class="sub">Agrega al menos un servicio.</span>';
      b.querySelectorAll('[data-quitar]').forEach(x => x.addEventListener('click', () => { st.servicios.splice(Number(x.dataset.quitar), 1); calcular(); }));
      const sel = b.querySelector('#ncP'); if (sel) sel.addEventListener('change', () => { st.promoManual = sel.value; calcular(); });
    };
    q.addEventListener('input', () => {
      const t = norm(q.value); if (t.length < 2) { sug.hidden = true; return; }
      const r = S.perfiles.filter(p => norm(`${p.nombre} ${p.apellidos} ${p.celular}`).includes(t)).slice(0, 8);
      sug.hidden = !r.length;
      sug.innerHTML = r.map(p => `<li><button type="button" data-id="${esc(p.id)}">${esc(p.nombre)} ${esc(p.apellidos || '')} · ${esc(p.celular)} · ${esc(SEG[p.segmento]?.[0] || '')}</button></li>`).join('');
      sug.querySelectorAll('button').forEach(x => x.addEventListener('click', () => { st.cliente = x.dataset.id; sug.hidden = true; q.value = ''; pintarCli(); }));
    });
    b.querySelector('#ncNuevo').addEventListener('click', async () => {
      const guardado = { ...pre, fecha: b.querySelector('#ncF').value, hora: b.querySelector('#ncH').value, servicios: st.servicios.map(s => s.codigo) };
      $('dlg').close('no');
      const nuevo = await dlgCliente();
      dlgCita({ ...guardado, cliente: nuevo ? nuevo.id : guardado.cliente });
    });
    b.querySelector('#ncS').addEventListener('change', e => { if (e.target.value) { st.servicios.push(svc(e.target.value)); e.target.value = ''; calcular(); } });
    b.querySelector('#ncF').addEventListener('change', calcular);
    b.querySelector('#ncOk').addEventListener('click', async ev => {
      ev.preventDefault(); const err = b.querySelector('#ncErr');
      if (!st.cliente) return (err.textContent = 'Elige o registra un cliente.');
      if (!st.servicios.length) return (err.textContent = 'Agrega al menos un servicio.');
      const fISO = b.querySelector('#ncF').value; if (!fISO) return (err.textContent = 'Elige la fecha.');
      if (f12(fISO).getDay() === 0) return (err.textContent = 'Los domingos no se atiende.');
      const { elegida, items } = st.calc;
      const cita = { id: nuevoId(), fecha: fISO, hora: b.querySelector('#ncH').value, cliente: st.cliente, estado: fISO < HOY_ISO ? 'Atendida' : 'Programada',
        tipo: b.querySelector('#ncT').value, ocasion: b.querySelector('#ncO').value, promocion: elegida ? elegida.nombre : '', reprogramada_desde: '',
        servicios: items.map((x, i) => { const d = elegida ? elegida.desc[i] : 0; return { codigo: x.codigo, precio: x.precio, descuento: d, monto: x.precio - d }; }) };
      await Datos.guardarCita(cita); S.citas.push(cita);
      if (pre.solicitud) { pre.solicitud.estado = 'Confirmada'; await Datos.actualizarSolicitud(pre.solicitud.id, { estado: 'Confirmada', cita_id: cita.id }); }
      $('dlg').close('si'); recalcular(); pintar(); aviso('Cita guardada para el ' + fCorta(cita.fecha) + ' a las ' + cita.hora);
    });
    pintarCli();
  });
}

// ================= CLIENTES =================
function vClientes() {
  const f = S.fCli || { q: '', seg: '', pri: '' };
  const q = norm(f.q);
  const lista = S.perfiles.filter(p => (!q || norm(`${p.nombre} ${p.apellidos} ${p.celular}`).includes(q)) && (!f.seg || p.segmento === f.seg) && (!f.pri || p.prioridad === f.pri))
    .sort((a, b) => (b.ind?.gasto_total || 0) - (a.ind?.gasto_total || 0));
  $('v-clientes').innerHTML = `<div class="filtros">
    <input type="search" id="cQ" placeholder="Buscar por nombre o celular" value="${esc(f.q)}">
    <select id="cSeg"><option value="">Todos los segmentos</option>${Object.keys(SEG).map(s => `<option value="${esc(s)}" ${f.seg === s ? 'selected' : ''}>${esc(SEG[s][0])}</option>`).join('')}</select>
    <select id="cPri"><option value="">Toda prioridad</option>${['Alta', 'Media', 'Baja', 'Nueva'].map(p => `<option ${f.pri === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
    <button class="btn btn-sec" id="cNuevo">+ Nuevo cliente</button></div>
  <div class="tarjeta tabla-c"><table><thead><tr><th>Cliente</th><th>Segmento</th><th class="n">Visitas</th><th class="n">Gasto</th><th class="n">Días sin venir</th><th class="n">Prob. volver</th><th>Prioridad</th><th>Próxima cita</th></tr></thead><tbody>
  ${lista.slice(0, 150).map(p => `<tr class="clic" data-cli="${esc(p.id)}"><td><b>${esc(p.nombre)} ${esc(p.apellidos || '')}</b><br><span class="sub">${esc(p.celular)}</span></td><td>${chipSeg(p.segmento)}</td>
    <td class="n">${p.ind?.frecuencia ?? 0}</td><td class="n">${soles(p.ind?.gasto_total || 0)}</td><td class="n">${p.ind ? p.ind.recencia : '—'}</td><td class="n">${pct(p.prob)}</td><td>${chipPri(p.prioridad)}</td><td>${p.proxima ? fCorta(p.proxima.fecha) + ' ' + esc(p.proxima.hora) : '—'}</td></tr>`).join('')}
  </tbody></table><p class="sub">${lista.length} clientes${lista.length > 150 ? ' (se muestran 150; usa la búsqueda o los filtros)' : ''}.</p></div>`;
  const guardarF = () => { S.fCli = { q: $('cQ').value, seg: $('cSeg').value, pri: $('cPri').value }; };
  $('cQ').addEventListener('input', () => { guardarF(); clearTimeout(vClientes.t); vClientes.t = setTimeout(() => { vClientes(); $('cQ').focus(); $('cQ').setSelectionRange(99, 99); }, 250); });
  $('cSeg').onchange = () => { guardarF(); vClientes(); }; $('cPri').onchange = () => { guardarF(); vClientes(); };
  $('cNuevo').onclick = async () => { const n = await dlgCliente(); if (n) { pintar(); fichaCliente(n.id); } };
  $('v-clientes').querySelectorAll('[data-cli]').forEach(r => r.addEventListener('click', () => fichaCliente(r.dataset.cli)));
}

function dlgCliente(c = {}) {
  return new Promise(res => {
    dialogo(`<h2>${c.id ? 'Editar cliente' : 'Nuevo cliente'}</h2><div class="form-g">
      <label>Nombre<input id="clN" value="${esc(c.nombre || '')}" required></label><label>Apellidos<input id="clA" value="${esc(c.apellidos || '')}"></label>
      <label>Celular<input id="clC" inputmode="numeric" value="${esc(c.celular || '')}"></label><label>Fecha de nacimiento<input type="date" id="clF" value="${esc(c.nacimiento || '')}"></label>
      <label>Sexo<select id="clS">${['', 'Femenino', 'Masculino', 'Prefiero no decir'].map(s => `<option ${c.sexo === s ? 'selected' : ''} value="${s}">${s || 'Elegir'}</option>`).join('')}</select></label>
      <label>Distrito<input id="clD" value="${esc(c.distrito || '')}"></label>
      <label class="ancho" style="flex-direction:row;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="clW" style="min-height:auto;width:20px;height:20px" ${c.acepta_whatsapp !== false ? 'checked' : ''}> Acepta recibir mensajes por WhatsApp</label></div>
      <p class="error" id="clE"></p><div class="dlg-pie"><button class="btn btn-sec" value="no">Cancelar</button><button class="btn btn-prim" id="clOk">Guardar</button></div>`, b => {
      b.querySelector('#clOk').addEventListener('click', async ev => {
        ev.preventDefault(); const e = b.querySelector('#clE');
        const cel = b.querySelector('#clC').value.replace(/\D/g, '').slice(-9);
        if (!b.querySelector('#clN').value.trim()) return (e.textContent = 'Escribe el nombre.');
        if (!/^9\d{8}$/.test(cel)) return (e.textContent = 'Celular de 9 dígitos que empiece con 9.');
        if (S.clientes.some(x => x.celular === cel && x.id !== c.id)) return (e.textContent = 'Ese celular ya está registrado.');
        const base = c.id ? S.clientes.find(x => x.id === c.id) : { id: 'W' + Date.now().toString(36).toUpperCase(), nivel: 'Nueva', acepta_datos: true, origen_registro: 'Panel', creado: new Date().toISOString() };
        Object.assign(base, { nombre: b.querySelector('#clN').value.trim(), apellidos: b.querySelector('#clA').value.trim(), celular: cel, nacimiento: b.querySelector('#clF').value || null, sexo: b.querySelector('#clS').value, distrito: b.querySelector('#clD').value.trim(), acepta_whatsapp: b.querySelector('#clW').checked });
        await Datos.guardarCliente(base); if (!c.id) S.clientes.push(base);
        recalcular(); $('dlg').close('si'); aviso('Cliente guardado'); res(base);
      });
    }).then(v => { if (v !== 'si') res(null); });
  });
}

function fichaCliente(id) {
  const p = S.mapa.get(id); if (!p) return;
  const suyas = S.citas.filter(c => c.cliente === id).sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  const nivel = NIVELES[p.segmento] || NIVELES['Nueva'];
  const promo = promocionesPara({ nivel: p.segmento, nacimiento: p.nacimiento }, HOY);
  dialogo(`<h2>${esc(p.nombre)} ${esc(p.apellidos || '')}</h2>
    <p class="sub" style="margin:0">${esc(p.celular)} · ${esc(p.sexo || '')} ${p.grupo_edad ? '· ' + esc(p.grupo_edad) : ''} ${p.distrito ? '· ' + esc(p.distrito) : ''}</p>
    <p style="margin:0">${chipSeg(p.segmento)} ${chipPri(p.prioridad)} ${p.acepta_whatsapp === false ? '<span class="chip e-Cancelada">No acepta WhatsApp</span>' : ''}</p>
    ${p.ind ? `<div class="ficha-ind"><div><b>${p.ind.frecuencia}</b>visitas</div><div><b>${soles(p.ind.gasto_total)}</b>gasto total</div><div><b>${p.ind.recencia}</b>días sin venir</div><div><b>${p.ind.servicios_distintos}</b>servicios distintos</div><div><b>${pct(p.prob)}</b>volverá en 60 días</div></div>` : '<p class="sub">Aún no tiene citas atendidas.</p>'}
    <div class="resumen"><b>Beneficio de su nivel: ${esc(nivel.titulo)}</b><span class="sub">${esc(nivel.detalle)}</span>
      <span>Promoción que se le aplicaría hoy: <b>${esc(promo.aplicada.titulo)}</b></span></div>
    <h3>Últimas citas</h3>
    <div class="tabla-c"><table><tbody>${suyas.slice(0, 8).map(c => `<tr><td>${fCorta(c.fecha)}</td><td>${c.servicios.map(s => esc(svc(s.codigo).nombre)).join(' + ')}</td><td class="n">${soles(totalCita(c))}</td><td>${chipEst(c.estado)}</td></tr>`).join('') || '<tr><td class="vacio">Sin citas</td></tr>'}</tbody></table></div>
    <div class="dlg-pie"><button class="btn btn-sec" value="editar">Editar datos</button>
      <a class="btn btn-wa" target="_blank" rel="noopener" href="${wa(p.celular, mensajeSegmento(p))}">WhatsApp</a>
      <button class="btn btn-prim" value="cita">Nueva cita</button><button class="btn btn-sec" value="no">Cerrar</button></div>`)
    .then(v => { if (v === 'cita') dlgCita({ cliente: id }); if (v === 'editar') dlgCliente(S.clientes.find(c => c.id === id)).then(r => { if (r) { pintar(); fichaCliente(id); } }); });
}

// ================= CAMPAÑAS =================
function mensajeSegmento(p, extra = '') {
  const n = NIVELES[p.segmento] || NIVELES['Nueva'];
  const base = {
    'Inactivos (en riesgo)': `Hola ${p.nombre}, ¡te extrañamos en ${C.NEGOCIO}! Tienes 15 % de descuento en cualquier servicio, válido por 15 días. ¿Te separamos una cita?`,
    'Recientes ocasionales': `Hola ${p.nombre}, gracias por visitarnos en ${C.NEGOCIO}. Si vuelves dentro de los próximos días tienes 10 % en tu segunda visita. ¿Te reservamos un horario?`,
    'Habituales': `Hola ${p.nombre}, en ${C.NEGOCIO} tienes tu combo dúo: 15 % al reservar dos servicios distintos en la misma cita. ¿Te animas?`,
    'Fieles VIP': `Hola ${p.nombre}, por ser clienta VIP de ${C.NEGOCIO} tienes una hidratación de cortesía en tu próxima cita y prioridad de horario. ¿Qué día te acomoda?`,
    'Nueva': `Hola ${p.nombre}, bienvenida a ${C.NEGOCIO}. Tienes 10 % en tu primera cita. ¿Te separamos un horario?`,
  }[p.segmento] || n.detalle;
  return extra || base;
}
const TIPOS_CAMP = {
  reactivacion: { nombre: 'Reactivación', modelo: 'Reactivación', desc: () => 15, texto: 'Clientes con prioridad alta (probabilidad de volver menor a 30 %) que vinieron en el último año y no tienen cita programada. Primero los más fáciles de recuperar: mayor probabilidad dentro del grupo.',
    filtro: p => p.prioridad === 'Alta' && p.ind && p.ind.recencia <= 365 && p.ind.recencia >= 45, orden: (a, b) => b.prob - a.prob,
    msg: p => mensajeSegmento({ ...p, segmento: 'Inactivos (en riesgo)' }) },
  segmento: { nombre: 'Por segmento', modelo: 'Segmento', desc: p => (NIVELES[p.segmento] || NIVELES['Nueva']).descuento, texto: 'Mensaje con el beneficio de cada nivel para clientes con probabilidad media: Ocasional (10 % segunda visita), Frecuente (combo dúo) y VIP (cortesía).',
    filtro: p => p.prioridad === 'Media' && p.ind && p.ind.recencia <= 180, orden: (a, b) => b.prob - a.prob },
  seguimiento: { nombre: 'Seguimiento de tratamiento', modelo: 'Segmento', desc: () => 0, texto: 'Clientes con tratamiento activo (podología o facial) a quienes ya les toca su siguiente sesión (15 días o más desde la última).',
    filtro: p => p.ind && p.ind.tratamiento_activo && p.ind.recencia >= 13, orden: (a, b) => b.ind.recencia - a.ind.recencia,
    msg: p => `Hola ${p.nombre}, ya te toca tu siguiente sesión de tratamiento en ${C.NEGOCIO}. ¿Qué día te separamos?` },
  festividad: { nombre: 'Festividad', modelo: 'Festividad', desc: () => proximaFestividad(HOY).descuento, texto: 'Promoción de la próxima temporada para clientes activos del último año, empezando por los de mayor probabilidad de volver. Los VIP reciben además prioridad de horario.',
    filtro: p => p.ind && p.ind.recencia <= 365, orden: (a, b) => b.prob - a.prob,
    msg: p => { const f = proximaFestividad(HOY); return `Hola ${p.nombre}, llega ${f.nombre} a ${C.NEGOCIO}: ${f.descuento} % en ${f.texto.charAt(0).toLowerCase() + f.texto.slice(1)}${p.segmento === 'Fieles VIP' ? ' Como clienta VIP tienes prioridad de horario.' : ''} ¿Te reservamos tu cita?`; } },
  cumpleanos: { nombre: 'Cumpleaños del mes', modelo: 'Cumpleaños', desc: () => 20, texto: 'Clientes que cumplen años este mes: 20 % en un servicio.',
    filtro: p => p.nacimiento && Number(p.nacimiento.slice(5, 7)) - 1 === HOY.getMonth(), orden: (a, b) => a.nacimiento.slice(8).localeCompare(b.nacimiento.slice(8)),
    msg: p => `¡Feliz cumpleaños, ${p.nombre}! En ${C.NEGOCIO} te regalamos 20 % en un servicio durante todo tu mes. ¿Te separamos una cita?` },
};
function vCampanas() {
  const t = S.sub.campanas; const T = TIPOS_CAMP[t];
  const hace7 = iso(new Date(HOY - 7 * 864e5));
  const recientes = new Map(S.campanas.filter(k => k.campana === T.nombre && (k.enviado || '').slice(0, 10) >= hace7).map(k => [k.cliente_id, k]));
  const lista = S.perfiles.filter(p => p.acepta_whatsapp !== false && !p.proxima && T.filtro(p))
    .map(p => ({ ...p, conv: Modelos.probConversion(p.ind, T.modelo, T.desc(p)) }))
    .sort((a, b) => (S.ordenConv === false ? T.orden(a, b) : (b.conv ?? 0) - (a.conv ?? 0)));
  const res = Object.values(TIPOS_CAMP).map(x => { const k = S.campanas.filter(c => c.campana === x.nombre); return [x.nombre, k.length, k.filter(c => c.respondio).length, k.filter(c => c.reservo).length]; });
  const fest = proximaFestividad(HOY);
  $('v-campanas').innerHTML = `<div class="pestanas" role="tablist">${Object.entries(TIPOS_CAMP).map(([k, x]) => `<button role="tab" aria-selected="${k === t}" data-t="${k}">${esc(k === 'festividad' && fest ? fest.nombre : x.nombre)}</button>`).join('')}</div>
  <div class="grid"><div class="tarjeta"><h2>${esc(t === 'festividad' && fest ? fest.nombre : T.nombre)}</h2><p class="sub" style="margin-top:-6px">${esc(T.texto)}</p>
    <p class="sub"><label style="flex-direction:row;align-items:center;gap:8px;font-weight:400;display:inline-flex"><input type="checkbox" id="kOrden" style="min-height:auto;width:20px;height:20px" ${S.ordenConv !== false ? 'checked' : ''}> Ordenar por probabilidad de responder (modelo de conversión)</label></p>
    ${lista.length ? `<div class="tabla-c"><table class="stack"><thead><tr><th>Cliente</th><th>Segmento</th><th class="n">Prob. volver</th><th class="n">Prob. responder</th><th>Promoción</th><th></th></tr></thead><tbody>
    ${lista.slice(0, 40).map(p => { const k = recientes.get(p.id); const msg = T.msg ? T.msg(p) : mensajeSegmento(p); const n = NIVELES[p.segmento] || NIVELES['Nueva'];
      return `<tr><td><b>${esc(p.nombre)} ${esc(p.apellidos || '')}</b><br><span class="sub">${p.ind ? p.ind.recencia + ' días sin venir' : ''}</span></td><td>${chipSeg(p.segmento)}</td><td class="n">${pct(p.prob)}</td><td class="n"><b>${pct(p.conv)}</b></td>
      <td class="sub">${esc(t === 'festividad' && fest ? fest.nombre + ' ' + fest.descuento + ' %' : t === 'cumpleanos' ? 'Cumpleaños 20 %' : t === 'reactivacion' ? 'Te extrañamos: 15 % por 15 días' : t === 'seguimiento' ? 'Siguiente sesión' : n.titulo)}</td>
      <td><div class="acciones">${k ? `<span class="chip e-Atendida">Enviado</span>
        <button class="btn btn-peq ${k.respondio ? 'btn-prim' : 'btn-sec'}" data-resp="${esc(k.id)}">Respondió</button><button class="btn btn-peq ${k.reservo ? 'btn-prim' : 'btn-sec'}" data-res="${esc(k.id)}">Reservó</button>`
        : `<a class="btn btn-peq btn-wa" target="_blank" rel="noopener" data-env="${esc(p.id)}" href="${wa(p.celular, msg)}">Enviar WhatsApp</a>`}</div></td></tr>`; }).join('')}
    </tbody></table></div><p class="sub">${lista.length} clientes cumplen la condición${lista.length > 40 ? '; se muestran los 40 primeros' : ''}. No aparecen quienes ya tienen cita programada.</p>` : '<p class="vacio">Ningún cliente cumple la condición hoy.</p>'}</div>
  <div class="tarjeta"><h2>Resultados de las campañas</h2><div class="tabla-c"><table><thead><tr><th>Campaña</th><th class="n">Enviados</th><th class="n">Respondieron</th><th class="n">Reservaron</th><th class="n">Conversión</th></tr></thead><tbody>
    ${res.map(([n, e, r, v]) => `<tr><td>${esc(n)}</td><td class="n">${e}</td><td class="n">${r}</td><td class="n">${v}</td><td class="n">${e ? Math.round((v / e) * 100) + ' %' : '—'}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Cada envío guarda el segmento, la probabilidad de volver y la de responder. Con las respuestas reales se vuelve a entrenar el modelo de conversión.</p>
    <button class="btn btn-sec btn-peq" id="kCsv">Descargar registros (CSV)</button></div></div>`;
  const v = $('v-campanas');
  v.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { S.sub.campanas = b.dataset.t; vCampanas(); }));
  if ($('kOrden')) $('kOrden').onchange = e => { S.ordenConv = e.target.checked; vCampanas(); };
  v.querySelectorAll('[data-env]').forEach(a => a.addEventListener('click', async () => {
    const p = S.mapa.get(a.dataset.env);
    const conv = Modelos.probConversion(p.ind, T.modelo, T.desc(p));
    const k = await Datos.guardarCampana({ cliente_id: p.id, campana: T.nombre, segmento: p.segmento, prob_recompra: p.prob == null ? null : Math.round(p.prob * 1000) / 1000, prob_conversion: conv == null ? null : Math.round(conv * 1000) / 1000, descuento: T.desc(p), promocion: t === 'festividad' && fest ? fest.nombre : t === 'reactivacion' ? 'Te extrañamos (15 %)' : t === 'cumpleanos' ? 'Cumpleaños (20 %)' : t === 'seguimiento' ? 'Seguimiento' : (NIVELES[p.segmento] || NIVELES['Nueva']).titulo, enviado: new Date().toISOString(), respondio: false, reservo: false });
    S.campanas.push(k); setTimeout(vCampanas, 300);
  }));
  const marcar = async (id, campo) => { const k = S.campanas.find(x => String(x.id) === id); k[campo] = !k[campo]; await Datos.guardarCampana(k); vCampanas(); };
  v.querySelectorAll('[data-resp]').forEach(b => b.addEventListener('click', () => marcar(b.dataset.resp, 'respondio')));
  v.querySelectorAll('[data-res]').forEach(b => b.addEventListener('click', () => marcar(b.dataset.res, 'reservo')));
  $('kCsv').onclick = () => {
    const filas = [['cliente_id', 'campana', 'segmento', 'prob_recompra', 'prob_conversion', 'descuento', 'promocion', 'enviado', 'respondio', 'reservo'], ...S.campanas.map(k => [k.cliente_id, k.campana, k.segmento, k.prob_recompra, k.prob_conversion, k.descuento, k.promocion, k.enviado, k.respondio ? 1 : 0, k.reservo ? 1 : 0])];
    const csv = filas.map(f => f.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'campanas_miriams.csv'; a.click();
    aviso(S.campanas.length ? 'Descargando registros' : 'Aún no hay envíos registrados');
  };
}

// ================= INVENTARIO Y RECOMENDACIONES =================
function vInventario() {
  const f = S.fInv || { q: '', bajo: false };
  const q = norm(f.q);
  const lista = S.inventario.filter(p => (!q || norm(p.producto + ' ' + p.categoria).includes(q)) && (!f.bajo || (p.precio < 250 && p.stock <= p.minimo)));
  const valor = S.inventario.reduce((s, p) => s + p.precio * p.stock, 0), uds = S.inventario.reduce((s, p) => s + p.stock, 0);
  const bajos = S.inventario.filter(p => p.precio < 250 && p.stock <= p.minimo).length;
  // Demanda del próximo mes repartida por categoría según el mismo mes del año anterior
  const sig = new Date(HOY.getFullYear(), HOY.getMonth() + 1, 1); const ym = `${sig.getFullYear()}-${String(sig.getMonth() + 1).padStart(2, '0')}`;
  const ymAnt = `${sig.getFullYear() - 1}-${String(sig.getMonth() + 1).padStart(2, '0')}`;
  const cats = {}; let tot = 0;
  S.citas.filter(c => c.estado === 'Atendida' && c.fecha.startsWith(ymAnt)).forEach(c => c.servicios.forEach(s => { const k = svc(s.codigo).categoria; cats[k] = (cats[k] || 0) + 1; tot++; }));
  const citasEst = Modelos.demandaMes(ym); const servEst = tot ? Math.round(citasEst * tot / S.citas.filter(c => c.estado === 'Atendida' && c.fecha.startsWith(ymAnt)).length) : 0;
  const reparto = Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, Math.round(servEst * n / tot)]);
  const maxR = Math.max(1, ...reparto.map(x => x[1]));
  // Reglas de asociación entrenadas con Apriori en Google Colab (datos/modelo.json)
  const reglas = [...(Modelos.params.reglas || [])].sort((x, y) => y.lift - x.lift).slice(0, 8);
  $('v-inventario').innerHTML = `<div class="grid g-tiles">
    <div class="tarjeta tile rosa"><div class="et">Productos</div><div class="num">${S.inventario.length}</div><div class="det">${uds} unidades</div></div>
    <div class="tarjeta tile"><div class="et">Valor del stock</div><div class="num">${soles(valor)}</div><div class="det">Precio de venta</div></div>
    <div class="tarjeta tile lav"><div class="et">En stock mínimo</div><div class="num">${bajos}</div><div class="det">Reponer antes de ${esc(MESES_L[sig.getMonth()])}</div></div>
    <div class="tarjeta tile cel"><div class="et">Citas estimadas en ${esc(MESES_L[sig.getMonth()])}</div><div class="num">${citasEst}</div><div class="det">Regresión lineal de demanda</div></div></div>
  <div class="grid g-2" style="margin-top:16px">
    <div class="tarjeta"><h2>Servicios esperados en ${esc(MESES_L[sig.getMonth()])}</h2>${reparto.map(([k, n]) => `<div class="fila-barra"><span>${esc(k)}</span><div class="barra"><i style="width:${(n / maxR) * 100}%;background:var(--celeste)"></i></div><span class="n">${n}</span></div>`).join('') || '<p class="vacio">Sin datos del año anterior.</p>'}
      <p class="sub">Según cómo se repartieron los servicios en ${esc(MESES_L[sig.getMonth()])} del año pasado. Sirve para preparar horarios e insumos.</p></div>
    <div class="tarjeta"><h2>Qué recomendar junto</h2><p class="sub" style="margin-top:-6px">Reglas de asociación (Apriori) entre servicios. El panel las sugiere al registrar cada cita.</p>
      <div class="tabla-c"><table><thead><tr><th>Si pide</th><th>Ofrecer</th><th class="n">Confianza</th><th class="n">Lift</th></tr></thead><tbody>
      ${reglas.map(r => `<tr><td>${esc(svc(r.si).nombre)}</td><td>${esc(svc(r.ofrecer).nombre)}</td><td class="n">${Math.round(r.confianza * 100)} %</td><td class="n">${String(r.lift).replace('.', ',')}</td></tr>`).join('')}</tbody></table></div></div></div>
  <div class="filtros" style="margin-top:16px"><input type="search" id="iQ" placeholder="Buscar producto" value="${esc(f.q)}">
    <label style="flex-direction:row;align-items:center;gap:8px;font-weight:400"><input type="checkbox" id="iB" style="min-height:auto;width:20px;height:20px" ${f.bajo ? 'checked' : ''}> Solo stock mínimo</label></div>
  <div class="tarjeta tabla-c"><table><thead><tr><th>Producto</th><th>Categoría</th><th class="n">Precio</th><th class="n">Stock</th><th class="n">Mínimo</th><th>Estado</th><th></th></tr></thead><tbody>
  ${lista.map(p => { const pedido = p.precio >= 250; const bajo = !pedido && p.stock <= p.minimo;
    return `<tr><td>${esc(p.producto)}</td><td class="sub">${esc(p.categoria)}</td><td class="n">${soles(p.precio)}</td><td class="n"><b>${p.stock}</b></td><td class="n">${p.minimo}</td>
    <td>${pedido ? '<span class="chip s-new">A pedido</span>' : bajo ? '<span class="chip e-Cancelada">Reponer</span>' : '<span class="chip e-Atendida">En stock</span>'}</td>
    <td><div class="acciones"><button class="btn btn-peq btn-sec" data-menos="${esc(p.codigo)}" aria-label="Restar una unidad">−1</button><button class="btn btn-peq btn-sec" data-mas="${esc(p.codigo)}" aria-label="Sumar una unidad">+1</button></div></td></tr>`; }).join('')}
  </tbody></table></div>`;
  const guardarF = () => { S.fInv = { q: $('iQ').value, bajo: $('iB').checked }; };
  $('iQ').addEventListener('input', () => { guardarF(); clearTimeout(vInventario.t); vInventario.t = setTimeout(() => { vInventario(); $('iQ').focus(); $('iQ').setSelectionRange(99, 99); }, 250); });
  $('iB').onchange = () => { guardarF(); vInventario(); };
  const cambiar = async (cod, d) => { const p = S.inventario.find(x => x.codigo === cod); p.stock = Math.max(0, p.stock + d); await Datos.actualizarStock(cod, p.stock); vInventario(); };
  $('v-inventario').querySelectorAll('[data-menos]').forEach(b => b.addEventListener('click', () => cambiar(b.dataset.menos, -1)));
  $('v-inventario').querySelectorAll('[data-mas]').forEach(b => b.addEventListener('click', () => cambiar(b.dataset.mas, 1)));
}

// ================= MODELOS =================
function vModelos() {
  const P = Modelos.params, k = P.kmeans, r = P.recompra, d = P.demanda;
  const cent = k.centroides.map((c, j) => ({ seg: k.segmentos[j], v: c.map((z, i) => z * k.escala[i] + k.media[i]), n: S.perfiles.filter(p => p.segmento === k.segmentos[j]).length }));
  const nombresVar = { recencia: 'Días sin venir', frecuencia: 'Visitas', gasto_total: 'Gasto total', servicios_distintos: 'Servicios distintos', tratamiento_activo: 'Tratamiento activo' };
  const prox = [0, 1, 2, 3].map(i => { const x = new Date(HOY.getFullYear(), HOY.getMonth() + i, 1); const ym = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; return [MESES_L[x.getMonth()] + ' ' + x.getFullYear(), Modelos.demandaMes(ym)]; });
  $('v-modelos').innerHTML = `<div class="tarjeta"><h2>Cómo fluye la información</h2><div class="flujo">
    <div><b>1. Página web</b>El cliente se registra o pide una reserva.</div>
    <div><b>2. Citas</b>La doctora confirma la solicitud y registra la cita; al atenderla queda en el historial.</div>
    <div><b>3. Indicadores</b>Se recalculan días sin venir, visitas, gasto, servicios distintos y tratamiento activo.</div>
    <div><b>4. Modelos</b>K-Means asigna el segmento y la regresión logística la probabilidad de volver.</div>
    <div><b>5. Promociones</b>El segmento, la fecha y el cumpleaños definen la promoción de cada cliente.</div>
    <div><b>6. Campañas</b>Se envía el mensaje por WhatsApp y se registra si respondió y reservó.</div></div></div>
  <div class="grid g-2" style="margin-top:16px">
    <div class="tarjeta"><h2>Segmentación K-Means</h2><p class="sub" style="margin-top:-6px">k = 4 · silueta ${String(k.silueta).replace('.', ',')} · centro de cada grupo en unidades reales</p><div class="tabla-c"><table><thead><tr><th>Segmento</th>${['Días sin venir', 'Visitas', 'Gasto', 'Servicios'].map(v => `<th class="n">${v}</th>`).join('')}<th class="n">Clientes</th></tr></thead><tbody>
      ${cent.map(c => `<tr><td>${chipSeg(c.seg)}</td>${c.v.map((x, i) => `<td class="n">${i === 2 ? soles(x) : String(Math.round(x * 10) / 10).replace('.', ',')}</td>`).join('')}<td class="n">${c.n}</td></tr>`).join('')}</tbody></table></div>
      <p class="sub">Un cliente nuevo pasa al segmento cuyo centro está más cerca de sus indicadores estandarizados.</p></div>
    <div class="tarjeta"><h2>Recompra a 60 días</h2><p class="sub" style="margin-top:-6px">Regresión logística · datos de prueba</p>
      <div class="ficha-ind">${Object.entries(r.metricas).map(([n, v]) => `<div><b>${String(v).replace('.', ',')}</b>${esc(n === 'f1' ? 'F1' : n === 'auc' ? 'AUC' : n.charAt(0).toUpperCase() + n.slice(1))}</div>`).join('')}</div>
      <div class="tabla-c" style="margin-top:12px"><table><thead><tr><th>Variable</th><th class="n">Coeficiente</th><th>Efecto</th></tr></thead><tbody>
      ${r.variables.map((v, i) => `<tr><td>${esc(nombresVar[v])}</td><td class="n">${r.coef[i].toFixed(2).replace('.', ',')}</td><td class="sub">${r.coef[i] > 0 ? 'Aumenta la probabilidad' : 'Disminuye la probabilidad'}</td></tr>`).join('')}</tbody></table></div>
      <p class="sub">Prioridad alta: menos de 30 % · media: 30 % a 60 % · baja: más de 60 %.</p></div></div>
  <div class="tarjeta" style="margin-top:16px"><h2>Conversión de campañas</h2><p class="sub" style="margin-top:-6px">Regresión logística · probabilidad de reservar en los 14 días siguientes a un mensaje · validación con campañas de julio a octubre de 2026</p>
    <div class="ficha-ind">${Object.entries(P.conversion.metricas).map(([n, v]) => `<div><b>${v.toFixed(2).replace('.', ',')}</b>${esc(n)}</div>`).join('')}</div>
    <p class="sub">Escribiendo al 10 % de clientes con mayor probabilidad se logra el 27 % de las reservas (2,7 veces más que al azar). La campaña de cada cliente se ordena con esta probabilidad.</p></div>
  <div class="grid g-2" style="margin-top:16px">
    <div class="tarjeta"><h2>Demanda mensual</h2><p style="margin:0 0 8px"><i>citas = ${String(d.intercepto).replace('.', ',')} + ${String(d.t).replace('.', ',')}·t + ${String(d.diciembre).replace('.', ',')}·diciembre + ${String(d.fiesta).replace('.', ',')}·fiesta</i></p>
      <p class="sub">R² ${String(d.r2).replace('.', ',')} · error absoluto medio ${String(d.mae).replace('.', ',')} citas por mes</p>
      <table><tbody>${prox.map(([m, n]) => `<tr><td>${esc(m)}</td><td class="n"><b>${n}</b> citas</td></tr>`).join('')}</tbody></table></div>
    <div class="tarjeta"><h2>Datos y ajustes</h2><p style="margin-top:0">Modo: <b>${Datos.modo === 'nube' ? 'Supabase (nube)' : 'Demostración en este navegador'}</b></p>
      <p class="sub">${S.clientes.length} clientes · ${S.citas.length} citas · ${S.solicitudes.length} solicitudes · ${S.campanas.length} envíos de campaña</p>
      ${Datos.modo === 'nube' ? '<button class="btn btn-sec" id="mImp">Cargar datos de demostración en Supabase</button>' : '<button class="btn btn-sec" id="mReset">Reiniciar la demostración</button>'}
      <p class="sub">Los parámetros de los modelos vienen de los cuadernos de Google Colab (datos/modelo.json). Al registrar citas reales se vuelven a entrenar allí y se reemplaza este archivo.</p></div></div>`;
  if ($('mReset')) $('mReset').onclick = () => { Datos.reiniciarDemo(); location.reload(); };
  if ($('mImp')) $('mImp').onclick = async () => { aviso('Cargando datos…'); try { await Datos.importarSemilla(); aviso('Datos cargados'); location.reload(); } catch (x) { aviso('Error: ' + x.message); } };
}

iniciar();
}
