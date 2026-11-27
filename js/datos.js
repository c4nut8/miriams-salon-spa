// Capa de datos compartida por la página pública y el panel.
// Modo "nube": Supabase (si config.js tiene URL y clave). Modo "local": datos de demostración
// (datos/semilla.json) + los cambios guardados en este navegador.
window.Datos = (() => {
  const C = window.CONFIG;
  const nube = Boolean(C.SUPABASE_URL && C.SUPABASE_KEY);
  let sb = null;
  async function db() {
    if (!sb) {
      const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
      sb = createClient(C.SUPABASE_URL, C.SUPABASE_KEY);
    }
    return sb;
  }
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const leer = (k, def = []) => { try { return JSON.parse(localStorage.getItem('miriams_' + k)) ?? def; } catch { return def; } };
  const escribir = (k, v) => { try { localStorage.setItem('miriams_' + k, JSON.stringify(v)); return true; } catch { return false; } };
  const limpiarCel = c => String(c || '').replace(/\D/g, '').slice(-9);
  const ahora = () => new Date().toISOString();

  // ---------- Página pública ----------
  async function registrarCliente(c) {
    const fila = { ...c, celular: limpiarCel(c.celular), nivel: 'Nueva', origen_registro: 'Página web', creado: ahora() };
    if (nube) {
      const { error } = await (await db()).from('clientes').insert(fila);
      if (error) { if (error.code === '23505') return { ok: false, duplicado: true }; throw error; }
      return { ok: true, cliente: fila };
    }
    const todos = leer('clientes'); const niveles = leer('niveles', {});
    if (todos.some(x => x.celular === fila.celular) || niveles[fila.celular]) return { ok: false, duplicado: true };
    fila.id = 'W' + String(todos.length + 1).padStart(4, '0');
    todos.push(fila); escribir('clientes', todos);
    return { ok: true, cliente: fila };
  }

  async function nivelPorCelular(celular) {
    const cel = limpiarCel(celular);
    if (cel.length !== 9) return null;
    if (nube) { const d = ok(await (await db()).rpc('nivel_por_celular', { cel })); return d && d[0] ? d[0] : null; }
    const niveles = leer('niveles', {});            // lo publica el panel al recalcular segmentos
    if (niveles[cel]) return niveles[cel];
    const c = leer('clientes').find(x => x.celular === cel);
    return c ? { nombre: c.nombre, nivel: c.nivel, nacimiento: c.nacimiento } : null;
  }

  async function solicitarReserva(r) {
    const fila = { ...r, celular: limpiarCel(r.celular), estado: 'Pendiente', creado: ahora() };
    if (nube) { ok(await (await db()).from('solicitudes').insert(fila)); return { ok: true }; }
    fila.id = 'S' + Date.now();
    const todas = leer('solicitudes'); todas.push(fila); escribir('solicitudes', todas);
    return { ok: true };
  }

  // ---------- Panel ----------
  async function iniciarSesion(usuario, clave) {
    if (nube) {
      const email = usuario.includes('@') ? usuario.trim() : `${usuario.trim().toLowerCase()}@${C.DOMINIO_USUARIO}`;
      ok(await (await db()).auth.signInWithPassword({ email, password: clave })); return true;
    }
    if (clave !== C.CLAVE_DEMO) return false;
    try { sessionStorage.setItem('miriams_sesion', '1'); } catch { /* sin almacenamiento */ }
    return true;
  }
  async function sesionActiva() {
    if (nube) return Boolean((await (await db()).auth.getSession()).data.session);
    try { return sessionStorage.getItem('miriams_sesion') === '1'; } catch { return false; }
  }
  async function cerrarSesion() {
    if (nube) await (await db()).auth.signOut();
    try { sessionStorage.removeItem('miriams_sesion'); } catch { /* nada */ }
  }

  const citaDeFila = c => Array.isArray(c)
    ? { id: c[0], fecha: c[1], hora: c[2], cliente: c[3], estado: c[4], tipo: c[5], ocasion: c[6], promocion: c[7],
        servicios: c[8].map(([codigo, precio, descuento, monto]) => ({ codigo, precio, descuento, monto })), reprogramada_desde: c[9] }
    : c;

  async function cargarTodo() {
    if (nube) {
      const s = await db();
      const todo = async t => { let filas = [], i = 0; for (;;) { const d = ok(await s.from(t).select('*').range(i, i + 999)); filas = filas.concat(d); if (d.length < 1000) break; i += 1000; } return filas; };
      const [clientes, citas, solicitudes, campanas, inventario] = await Promise.all(['clientes', 'citas', 'solicitudes', 'campanas', 'inventario'].map(todo));
      return { clientes, citas: citas.map(c => ({ ...c, cliente: c.cliente_id })), solicitudes, campanas, inventario };
    }
    const semilla = await (await fetch('datos/semilla.json')).json();
    const cliEdit = leer('clientes_edit', {}), citEdit = leer('citas_edit', {}), solEdit = leer('sol_edit', {}), stock = leer('stock', {});
    const clientes = [...semilla.clientes, ...leer('clientes')].map(c => ({ ...c, ...(cliEdit[c.id] || {}) }));
    Object.values(cliEdit).forEach(c => { if (!clientes.some(x => x.id === c.id)) clientes.push(c); });
    const citas = semilla.citas.map(citaDeFila).map(c => citEdit[c.id] || c);
    Object.values(citEdit).forEach(c => { if (!citas.some(x => x.id === c.id)) citas.push(c); });
    const solicitudes = [...semilla.solicitudes, ...leer('solicitudes')].map(s => ({ ...s, ...(solEdit[s.id] || {}) }));
    const inventario = semilla.inventario.map(p => (p.codigo in stock ? { ...p, stock: stock[p.codigo] } : p));
    return { clientes, citas, solicitudes, campanas: leer('campanas'), inventario };
  }

  async function guardarCita(cita) {
    if (nube) { const { cliente, ...resto } = cita; ok(await (await db()).from('citas').upsert({ ...resto, cliente_id: cliente })); return cita; }
    const m = leer('citas_edit', {}); m[cita.id] = cita; escribir('citas_edit', m); return cita;
  }
  async function guardarCliente(c) {
    if (nube) { const { ind, segmento, prob, prioridad, proxima, nCitas, ...fila } = c; ok(await (await db()).from('clientes').upsert(fila)); return c; }
    const { ind, segmento, prob, prioridad, proxima, nCitas, ...fila } = c;
    const m = leer('clientes_edit', {}); m[c.id] = fila; escribir('clientes_edit', m); return c;
  }
  async function actualizarSolicitud(id, cambios) {
    if (nube) { ok(await (await db()).from('solicitudes').update(cambios).eq('id', id)); return; }
    const m = leer('sol_edit', {}); m[id] = { ...(m[id] || {}), ...cambios }; escribir('sol_edit', m);
  }
  async function guardarCampana(c) {
    if (nube) { const d = ok(await (await db()).from('campanas').upsert(c).select()); return d[0]; }
    const todas = leer('campanas'); if (!c.id) c.id = 'K' + Date.now() + Math.floor(Math.random() * 99);
    const i = todas.findIndex(x => x.id === c.id); if (i >= 0) todas[i] = c; else todas.push(c);
    escribir('campanas', todas); return c;
  }
  async function actualizarStock(codigo, stock) {
    if (nube) { ok(await (await db()).from('inventario').update({ stock }).eq('codigo', codigo)); return; }
    const m = leer('stock', {}); m[codigo] = stock; escribir('stock', m);
  }
  // Publica el nivel (segmento K-Means) de cada cliente para que la página pública muestre su promoción
  async function publicarNiveles(perfiles) {
    if (nube) {
      const porNivel = {};
      perfiles.filter(p => p.nivel !== p.segmento).forEach(p => { (porNivel[p.segmento] = porNivel[p.segmento] || []).push(p.id); p.nivel = p.segmento; });
      for (const [nivel, ids] of Object.entries(porNivel))
        for (let i = 0; i < ids.length; i += 200) ok(await (await db()).from('clientes').update({ nivel }).in('id', ids.slice(i, i + 200)));
      return;
    }
    const mapa = {}; perfiles.forEach(p => { mapa[p.celular] = { nombre: p.nombre, nivel: p.segmento, nacimiento: p.nacimiento }; });
    escribir('niveles', mapa);
  }
  // Solo en la nube: sube los datos de demostración a Supabase
  async function importarSemilla() {
    const s = await db(); const sem = await (await fetch('datos/semilla.json')).json();
    const lotes = async (t, filas) => { for (let i = 0; i < filas.length; i += 500) ok(await s.from(t).upsert(filas.slice(i, i + 500))); };
    await lotes('clientes', sem.clientes.map(c => ({ ...c, acepta_datos: true, nivel: 'Nueva' })));
    await lotes('citas', sem.citas.map(citaDeFila).map(({ cliente, ...c }) => ({ ...c, cliente_id: cliente })));
    await lotes('inventario', sem.inventario);
  }
  function reiniciarDemo() { ['clientes', 'clientes_edit', 'citas_edit', 'sol_edit', 'solicitudes', 'campanas', 'stock', 'niveles'].forEach(k => { try { localStorage.removeItem('miriams_' + k); } catch { /* nada */ } }); }

  return { modo: nube ? 'nube' : 'local', registrarCliente, nivelPorCelular, solicitarReserva,
    iniciarSesion, sesionActiva, cerrarSesion, cargarTodo, guardarCita, guardarCliente, actualizarSolicitud,
    guardarCampana, actualizarStock, publicarNiveles, importarSemilla, reiniciarDemo };
})();
