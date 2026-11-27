// Modelos de IA aplicados en el navegador con los parámetros entrenados en Google Colab (datos/modelo.json).
// Cada vez que se registra o cambia una cita, se recalculan los indicadores del cliente,
// su segmento (K-Means) y su probabilidad de volver en 60 días (regresión logística).
window.Modelos = (() => {
  let M = null;
  const DIA = 864e5;
  const fecha = s => new Date(s + 'T12:00');
  const isoDia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  async function cargar(url = 'datos/modelo.json') { M = await (await fetch(url)).json(); return M; }

  // Indicadores RFM + tratamiento activo, a partir de las citas atendidas del cliente
  function indicadores(citasCliente, hoy = new Date()) {
    const at = citasCliente.filter(c => c.estado === 'Atendida' && c.fecha <= isoDia(hoy));
    if (!at.length) return null;
    const ultima = at.reduce((a, c) => (c.fecha > a ? c.fecha : a), at[0].fecha);
    const servicios = new Set(); let gasto = 0;
    at.forEach(c => c.servicios.forEach(s => { servicios.add(s.codigo); gasto += s.monto; }));
    const hace45 = isoDia(new Date(hoy - 45 * DIA));
    return {
      recencia: Math.max(0, Math.round((fecha(isoDia(hoy)) - fecha(ultima)) / DIA)),
      frecuencia: at.length, gasto_total: gasto, servicios_distintos: servicios.size,
      tratamiento_activo: at.some(c => c.tipo === 'Seguimiento' && c.fecha >= hace45) ? 1 : 0,
      ultima,
    };
  }

  // K-Means: asigna el centroide más cercano en el espacio estandarizado
  function segmentar(ind) {
    if (!ind) return 'Nueva';
    const k = M.kmeans;
    const z = k.variables.map((v, i) => (ind[v] - k.media[i]) / k.escala[i]);
    let mejor = 0, dmin = Infinity;
    k.centroides.forEach((c, j) => { const d = c.reduce((s, cj, i) => s + (z[i] - cj) ** 2, 0); if (d < dmin) { dmin = d; mejor = j; } });
    return k.segmentos[mejor];
  }

  // Regresión logística: probabilidad de volver en los próximos 60 días
  function probRecompra(ind) {
    if (!ind) return null;
    const r = M.recompra;
    const x = r.variables.map((v, i) => (ind[v] - r.media[i]) / r.escala[i]);
    const zeta = r.intercepto + x.reduce((s, xi, i) => s + xi * r.coef[i], 0);
    return 1 / (1 + Math.exp(-zeta));
  }
  // Modelo de conversión: probabilidad de que el cliente reserve en los 14 días siguientes a una campaña
  // campana: 'Festividad' | 'Reactivación' | 'Segmento' | 'Cumpleaños'
  function probConversion(ind, campana, descuento) {
    if (!ind || !M.conversion) return null;
    const c = M.conversion;
    const valores = { ...ind, descuento, campana_Festividad: campana === 'Festividad' ? 1 : 0, 'campana_Reactivación': campana === 'Reactivación' ? 1 : 0, campana_Segmento: campana === 'Segmento' ? 1 : 0 };
    const zeta = c.intercepto + c.variables.reduce((s, v, i) => s + ((valores[v] - c.media[i]) / c.escala[i]) * c.coef[i], 0);
    return 1 / (1 + Math.exp(-zeta));
  }
  // Reglas de asociación: servicios a ofrecer junto a los que ya tiene la cita
  function recomendar(codigos, n = 2) {
    if (!M.reglas) return [];
    const ya = new Set(codigos);
    const mejor = new Map();
    M.reglas.filter(r => ya.has(r.si) && !ya.has(r.ofrecer)).forEach(r => { if (!mejor.has(r.ofrecer) || mejor.get(r.ofrecer).confianza < r.confianza) mejor.set(r.ofrecer, r); });
    return [...mejor.values()].sort((a, b) => b.confianza - a.confianza).slice(0, n);
  }
  const prioridad = p => (p == null ? 'Nueva' : p < M.recompra.cortes[0] ? 'Alta' : p < M.recompra.cortes[1] ? 'Media' : 'Baja');

  // Regresión lineal de demanda: citas esperadas para un mes 'AAAA-MM'
  function demandaMes(ym) {
    const d = M.demanda; const [a0, m0] = d.mes_t1.split('-').map(Number); const [a, m] = ym.split('-').map(Number);
    const t = (a - a0) * 12 + (m - m0) + 1;
    return Math.round(d.intercepto + d.t * t + d.diciembre * (m === 12 ? 1 : 0) + d.fiesta * (m === 5 || m === 7 ? 1 : 0));
  }

  // Perfil completo de cada cliente
  function perfilar(clientes, citas, hoy = new Date()) {
    const porCliente = new Map();
    citas.forEach(c => { if (!porCliente.has(c.cliente)) porCliente.set(c.cliente, []); porCliente.get(c.cliente).push(c); });
    return clientes.map(cl => {
      const suyas = porCliente.get(cl.id) || [];
      const ind = indicadores(suyas, hoy);
      const segmento = segmentar(ind);
      const prob = probRecompra(ind);
      const proxima = suyas.filter(c => c.estado === 'Programada' && c.fecha >= isoDia(hoy)).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))[0] || null;
      return { ...cl, ind, segmento, prob, prioridad: prioridad(prob), proxima, nCitas: suyas.length };
    });
  }

  return { cargar, indicadores, segmentar, probRecompra, probConversion, recomendar, prioridad, demandaMes, perfilar, isoDia, get params() { return M; } };
})();
