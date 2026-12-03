/* Si-Gestión – Pantallas (etapas 1, 2 y 3).
   Sin credenciales en el código: la dirección del servidor y la clave se ingresan
   en el primer uso y quedan guardadas solo en este dispositivo. */
'use strict';

// ------------------------------------------------------------ Estado y utilidades

const LS_URL = 'sg_api_url', LS_CLAVE = 'sg_clave', LS_PERFILES = 'sg_perfiles';

// Versiones conectadas en este dispositivo (la tuya, la demo…): [{ nombre, url, clave, activo }]
function leerPerfiles() {
  let l = [];
  try { l = JSON.parse(leerLS(LS_PERFILES) || '[]'); } catch (e) { l = []; }
  if (!l.length && leerLS(LS_URL)) l = [{ nombre: 'Mi versión', url: leerLS(LS_URL), clave: leerLS(LS_CLAVE), activo: true }];   // dispositivos de antes
  // Ya no se guardan claves: la clave vieja queda solo hasta crear el usuario principal de esa versión.
  if (l.length && !l.some(p => p.activo)) l[0].activo = true;
  return l;
}
function guardarPerfiles(l) {
  guardarLS(LS_PERFILES, JSON.stringify(l));
  const a = l.find(p => p.activo);
  guardarLS(LS_URL, a ? a.url : ''); guardarLS(LS_CLAVE, '');
}
const PERFILES = leerPerfiles();
const ACTIVO = PERFILES.find(p => p.activo) || {};

const S = {
  url: ACTIVO.url || '', token: ACTIVO.token || '', usuario: ACTIVO.usuario || null, cierre: ACTIVO.cierre || { activo: false, minutos: 60 },
  vista: 'inicio', param: null, modo: 'COMPLETO',
  clientes: [], proveedores: [], conceptos: [], cuentas: [], config: {}, numeradores: [],
  fComp: { VENTA: { mes: mesActual(), entidad_id: '', anulados: false }, COMPRA: { mes: mesActual(), entidad_id: '', anulados: false } },
  fTes: { mes: mesActual(), cuenta_id: '', anulados: false },
  fCli: { q: '', inactivos: false }, fPro: { q: '', inactivos: false },
  comprasTab: 'comprobantes',
  inf: { tipo: 'rentabilidad', desde: mesRel(-11), hasta: mesActual(), fecha: hoy(), todo: false }
};

// Menú: [vista, ícono, texto largo, texto corto]
const NAV = [
  ['inicio', 'home', 'Inicio', 'Inicio'], ['clientes', 'groups', 'Clientes', 'Clientes'], ['ventas', 'receipt_long', 'Ventas', 'Ventas'],
  ['cobrar', 'request_quote', 'Cuentas a cobrar', 'A cobrar'], ['compras', 'shopping_cart', 'Compras', 'Compras'],
  ['pagar', 'outbox', 'Cuentas a pagar', 'A pagar'], ['tesoreria', 'account_balance', 'Tesorería', 'Tesorería'],
  ['informes', 'bar_chart', 'Informes', 'Informes'], ['config', 'settings', 'Configuración', 'Config.'], ['ayuda', 'help', 'Ayuda', 'Ayuda']
];
const NAV_CEL = ['inicio', 'ventas', 'compras', 'tesoreria'];   // el resto va en "Más"

// Lo que cambia entre ventas y compras. Las pantallas de cuenta corriente son las mismas.
const CIR = {
  VENTA: {
    ent: 'cliente', Ent: 'Cliente', ents: () => S.clientes, pre: 'cobrar', comp: 'ventas', vSaldos: 'cobrar', vCuenta: 'cuenta', vFicha: 'cliente',
    tipos: { FAC: 'Factura interna', ND: 'Nota de débito', NC: 'Nota de crédito' }, credito: 'NC', conceptoTipo: 'INGRESO',
    Canc: 'Recibo', cancs: 'Recibos', Verbo: 'Registrar cobro', iconoCanc: 'payments',
    nuevaCanc: 'cobrar.recibo', listaCanc: 'cobrar.recibos', anularCanc: 'cobrar.anularRecibo', nroCorto: 'Fact. real', nroLargo: 'N° de factura real (opcional)',
    accionNro: 'ventas.facturaReal', cuentaTxt: 'Ingresa en', aCuenta: 'Créditos sin aplicar'
  },
  COMPRA: {
    ent: 'proveedor', Ent: 'Proveedor', ents: () => S.proveedores, pre: 'pagar', comp: 'compras', vSaldos: 'pagar', vCuenta: 'pcuenta', vFicha: 'proveedor',
    tipos: { FC: 'Factura o comprobante de compra', NDC: 'Nota de débito del proveedor', NCC: 'Nota de crédito del proveedor' }, credito: 'NCC', conceptoTipo: 'GASTO',
    Canc: 'Orden de pago', cancs: 'Pagos', Verbo: 'Registrar pago', iconoCanc: 'outbox',
    nuevaCanc: 'pagar.pago', listaCanc: 'pagar.pagos', anularCanc: 'pagar.anularPago', nroCorto: 'N° proveedor', nroLargo: 'N° del comprobante del proveedor (opcional)',
    accionNro: 'compras.nroProveedor', cuentaTxt: 'Sale de', aCuenta: 'Pagos a cuenta y créditos'
  }
};

function leerLS(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function guardarLS(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) { /* sin almacenamiento */ } }
function $(s) { return document.querySelector(s); }
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function hoy() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function mesActual() { return hoy().slice(0, 7); }
function mesRel(n) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function fecha(f) { return f ? f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4) : ''; }
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function nomMes(m) { return MESES[Number(m.slice(5, 7)) - 1] + '-' + m.slice(2, 4); }
const fmt = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function plata(n) { n = Number(n) || 0; return (n < 0 ? '-' : '') + '$ ' + fmt.format(Math.abs(n)); }
function pct(v) { return v === null || v === undefined ? '—' : String(v).replace('.', ',') + ' %'; }
function r2(n) { return Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100; }
function ico(n) { return '<span class="material-symbols-rounded">' + n + '</span>'; }
function entidad(circ, id) { return CIR[circ].ents().find(c => c.id === id) || { id: id, nombre: '(sin nombre)' }; }
function activos(l) { return l.filter(x => x.activo !== 'NO'); }
function optEnt(circ) { return activos(CIR[circ].ents()).sort((a, b) => a.nombre.localeCompare(b.nombre)).map(c => [c.id, c.nombre]); }
function optConceptos(tipo) { return activos(S.conceptos).filter(c => (c.tipo || 'INGRESO') === tipo).map(c => [c.id, c.nombre]); }
function optCuentas() { return activos(S.cuentas).map(c => [c.id, c.nombre]); }
function rango(mes) { return mes ? { desde: mes + '-01', hasta: mes + '-31' } : {}; }
function circDe(d) { return d.c === 'COMPRA' ? 'COMPRA' : 'VENTA'; }

let nCarga = 0;
function cargando(on) { nCarga = Math.max(0, nCarga + (on ? 1 : -1)); $('#cargando').classList.toggle('hidden', nCarga === 0); }

let tToast = null;
function toast(msg, tipo) {
  if (msg === 'Se cambió de versión.') return;
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast ' + (tipo || '');
  clearTimeout(tToast); tToast = setTimeout(() => t.classList.add('hidden'), tipo === 'error' ? 5500 : 3000);
}

// ------------------------------------------------------------ Velocidad: lo ya visto se muestra al instante
// Cada consulta se guarda en este dispositivo. Al volver a una pantalla se muestra lo guardado sin esperar al
// servidor y, por detrás, se pide la versión nueva: si cambió algo, la pantalla se actualiza sola.
// Al registrar o anular algo, la pantalla siguiente espera los datos frescos, y el resto se actualiza en un solo
// pedido en segundo plano. "Desconectar este dispositivo" borra todo lo guardado.

const LECTURAS = new Set(['inicio', 'clientes.listar', 'abonos.listar', 'ventas.listar', 'cobrar.saldos', 'cobrar.pendientes', 'cobrar.recibos',
  'cobrar.estadoCuenta', 'proveedores.listar', 'compras.listar', 'pagar.saldos', 'pagar.pendientes', 'pagar.pagos', 'pagar.estadoCuenta',
  'tesoreria.saldos', 'tesoreria.movimientos', 'tesoreria.paraRetirar', 'informes.rentabilidad', 'informes.conceptos', 'informes.saldos',
  'informes.retiros', 'informes.iva', 'config.leer', 'gastos.estado', 'respaldo.estado', 'respaldo.listar', 'maestra.estado', 'maestra.apps']);
const SIN_CAMBIOS = new Set(['clave.estado', 'recordatorio.prueba', 'arca.analizar', 'arca.sinIdentificar', 'licencias.listar', 'licencia.estado', 'sistema.estado', 'registro.listar', 'datos.exportar', 'usuarios.yo', 'acceso.salir', 'acceso.estado', 'acceso.entrar', 'acceso.recuperar', 'acceso.restablecer', 'acceso.crearPrincipal', 'cobrar.estadoCuentaPdf', 'pagar.estadoCuentaPdf', 'informes.pdf', 'lote']);   // consultas que no se guardan
const NO_PRECARGAR = new Set(['gastos.estado']);   // consulta la app de gastos: solo cuando se abre Configuración
const LS_CACHE = 'sg_cache2', FRESCO_MS = 20000, MAX_GUARDADOS = 80;   // "2": descarta lo guardado por versiones anteriores de la app
const CACHE = {}, EN_CURSO = {};
let cacheUrl = '', tCache = null;   // a qué versión pertenece lo que hay en CACHE
cambiarCache(ACTIVO.url);

/** Cada versión guarda lo suyo aparte: al cambiar de versión nunca se mezclan los datos. */
function claveCache(url) { let h = 0; for (const ch of String(url || '')) h = (h * 31 + ch.charCodeAt(0)) | 0; return LS_CACHE + '_' + (h >>> 0).toString(36); }
function cambiarCache(url) {
  if (tCache) { clearTimeout(tCache); tCache = null; escribirCache(); }   // termina de guardar lo de la versión anterior, en su lugar
  Object.keys(CACHE).forEach(k => delete CACHE[k]);
  cacheUrl = url || '';
  try {
    Object.keys(localStorage).filter(k => k === 'sg_cache' || k.indexOf('sg_cache_') === 0).forEach(k => localStorage.removeItem(k));   // formatos anteriores
    const o = JSON.parse(localStorage.getItem(claveCache(url)) || '{}');
    if (o.u === url && o.e) Object.assign(CACHE, o.e);
  } catch (e) { /* sin almacenamiento */ }
}
function escribirCache() {
  if (!cacheUrl) return;
  const ks = Object.keys(CACHE).sort((a, b) => CACHE[b].t - CACHE[a].t);
  ks.slice(MAX_GUARDADOS).forEach(k => delete CACHE[k]);
  try { localStorage.setItem(claveCache(cacheUrl), JSON.stringify({ u: cacheUrl, e: CACHE })); } catch (e) { try { localStorage.removeItem(claveCache(cacheUrl)); } catch (x) { /* sin almacenamiento */ } }
}
function guardarCache() {
  clearTimeout(tCache);
  tCache = setTimeout(() => { tCache = null; escribirCache(); }, 400);
}
function vaciarCache() { clearTimeout(tCache); tCache = null; Object.keys(CACHE).forEach(k => delete CACHE[k]); try { localStorage.removeItem(claveCache(cacheUrl)); } catch (e) { /* sin almacenamiento */ } }

/** Una respuesta que llega después de cambiar de versión se descarta: nunca se mezcla con la versión nueva. */
function cancelada() { const e = new Error('Se cambió de versión.'); e.cancelado = true; return e; }
function copia(d) { return d === undefined ? d : JSON.parse(JSON.stringify(d)); }
function clave(accion, datos) { return accion + '|' + JSON.stringify(datos || {}); }

/** Pide al servidor una consulta (si ya está en camino, espera esa misma) y la guarda. Devuelve si cambió. */
function pedir(k, accion, datos, opt) {
  const url = S.url, ke = url + '|' + k;   // lo que está en camino también se separa por versión
  if (EN_CURSO[ke]) return EN_CURSO[ke];
  return (EN_CURSO[ke] = apiRed(accion, datos, opt).then(d => {
    if (S.url !== url || cacheUrl !== url) throw cancelada();
    const antes = CACHE[k] ? JSON.stringify(CACHE[k].d) : null;
    CACHE[k] = { t: Date.now(), d: d, a: accion, x: datos || {} };
    guardarCache();
    return { d: d, cambio: antes !== JSON.stringify(d) };
  }).finally(() => { delete EN_CURSO[ke]; }));
}

/** Repinta la pantalla actual con lo guardado (sin volver al principio), si el usuario no está escribiendo. */
let tRepintar = null;
function repintar() {
  clearTimeout(tRepintar);
  tRepintar = setTimeout(() => {
    const a = document.activeElement;
    if (!$('#modal').classList.contains('hidden') || (a && a.closest && a.closest('#main') && /INPUT|SELECT|TEXTAREA/.test(a.tagName))) return;
    ir(S.vista, S.param, true);
  }, 150);
}

const SESION_CAIDA = /Sesión vencida|Actualizá la app|no se creó el usuario principal/;
async function api(accion, datos, opt) {
  opt = opt || {};
  try { return await api2(accion, datos, opt); } catch (e) {
    if (!opt.publico && SESION_CAIDA.test(e.message)) sesionCerrada(e.message);
    throw e;
  }
}
async function api2(accion, datos, opt) {
  const url = S.url;
  if (!LECTURAS.has(accion) || opt.url || opt.publico) {
    const escribe = !LECTURAS.has(accion) && !SIN_CAMBIOS.has(accion);
    try {
      const r = await apiRed(accion, datos, opt);
      if (escribe) despuesDeCambiar();
      if (!escribe && !opt.url && !opt.publico && S.url !== url) throw cancelada();
      return r;
    } catch (e) {
      if (escribe) despuesDeCambiar();   // aunque no llegue la respuesta, el servidor pudo haberlo hecho: no mostrar datos viejos
      throw e;
    }
  }
  const k = clave(accion, datos), c = CACHE[k];
  if (c && !opt.red && !S.forzar) {
    if (c.sucio || Date.now() - c.t > FRESCO_MS) {
      const vista = S.vista, param = S.param;
      pedir(k, accion, datos, { silencioso: true }).then(r => { if (r.cambio && S.url === url && S.vista === vista && S.param === param) repintar(); }).catch(() => { /* se ve lo guardado */ });
    }
    return copia(c.d);
  }
  const r = await pedir(k, accion, datos, opt);
  if (S.url !== url) throw cancelada();
  return copia(r.d);
}

/** Después de registrar o anular algo: todo lo guardado queda viejo y la pantalla siguiente espera datos frescos. */
function despuesDeCambiar() {
  Object.keys(CACHE).forEach(k => { CACHE[k].sucio = true; });
  S.forzar = true; S.precargar = true;
}

/** Actualiza en un solo pedido todas las consultas guardadas que estén viejas. */
let precargando = false;
async function precargar() {
  if (precargando) return;
  const ks = Object.keys(CACHE).filter(k => !EN_CURSO[k] && !NO_PRECARGAR.has(CACHE[k].a) && (CACHE[k].sucio || Date.now() - CACHE[k].t > FRESCO_MS))
    .sort((a, b) => CACHE[b].t - CACHE[a].t).slice(0, 40);
  if (!ks.length) return;
  precargando = true;
  const url = S.url, pedidos = ks.map(k => ({ accion: CACHE[k].a, datos: CACHE[k].x }));
  try {
    const r = await apiRed('lote', { pedidos: pedidos }, { silencioso: true });
    if (S.url !== url || cacheUrl !== url) return;   // se cambió de versión mientras tanto: se descarta
    let cambio = false;
    ks.forEach((k, i) => {
      if (!r[i] || !r[i].ok) return;
      if (!CACHE[k] || JSON.stringify(CACHE[k].d) !== JSON.stringify(r[i].datos)) cambio = true;
      CACHE[k] = { t: Date.now(), d: r[i].datos, a: pedidos[i].accion, x: pedidos[i].datos };
    });
    guardarCache();
    if (cambio) repintar();
  } catch (e) { /* sin conexión: se usa lo guardado */ } finally { precargando = false; }
}

async function apiRed(accion, datos, opt) {
  opt = opt || {};
  if (!opt.silencioso) cargando(true);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), opt.espera || 45000);
  try {
    const r = await fetch(opt.url || S.url, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // text/plain evita el preflight con Apps Script
      body: JSON.stringify(Object.assign({ accion: accion, datos: datos || {} }, opt.publico ? {} : { token: S.token })),
      signal: ctl.signal
    });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'Error del servidor.');
    return j.datos;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('El servidor tardó demasiado en responder.');
    if (e instanceof TypeError || e instanceof SyntaxError) throw new Error('No se pudo conectar con el servidor. Revisá la dirección y la conexión.');
    throw e;
  } finally {
    clearTimeout(t);
    if (!opt.silencioso) cargando(false);
  }
}

function descargar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function descargarPdf(accion, datos) {
  const p = await api(accion, datos);
  const bin = atob(p.base64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  descargar(new Blob([bytes], { type: p.mime }), p.nombre);
}

// ------------------------------------------------------------ Componentes

function tabla(cols, filas, pie) {
  if (!filas.length) return '<p class="vacio">Sin datos para mostrar.</p>';
  const cl = c => (c.c ? ' class="' + c.c + '"' : '');
  return '<div class="tabla-wrap"><table><thead><tr>' + cols.map(c => '<th' + cl(c) + '>' + c.t + '</th>').join('') + '</tr></thead><tbody>' +
    filas.map(f => '<tr' + (f.attr ? ' ' + f.attr : '') + '>' + f.c.map((v, i) => '<td' + cl(cols[i]) + '>' + v + '</td>').join('') + '</tr>').join('') +
    '</tbody>' + (pie ? '<tfoot><tr>' + pie.map((v, i) => '<td' + cl(cols[i]) + '>' + v + '</td>').join('') + '</tr></tfoot>' : '') + '</table></div>';
}

function kpi(icono, titulo, valor, clase) {
  return '<div class="kpi ' + (clase || '') + '"><div class="kpi-icon">' + ico(icono) + '</div><div><small>' + titulo + '</small><b>' + valor + '</b></div></div>';
}

function campoHtml(c) {
  const id = 'f-' + c.n, v = c.valor === undefined || c.valor === null ? '' : c.valor;
  const req = c.req ? ' required' : '';
  let ctl;
  if (c.tipo === 'check') {
    return '<div class="campo" id="c-' + c.n + '"' + (c.oculto ? ' style="display:none"' : '') + '><label class="check-linea"><input type="checkbox" id="' + id + '"' + (c.valor ? ' checked' : '') + '> ' + c.label + '</label>' + (c.ayuda ? '<small>' + c.ayuda + '</small>' : '') + '</div>';
  }
  if (c.tipo === 'select') {
    ctl = '<select id="' + id + '"' + req + '>' + (c.opciones || []).map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  } else if (c.tipo === 'textarea') {
    ctl = '<textarea id="' + id + '"' + req + '>' + esc(v) + '</textarea>';
  } else {
    ctl = '<input id="' + id + '" type="' + (c.tipo || 'text') + '" value="' + esc(v) + '"' + req +
      (c.tipo === 'number' ? ' step="' + (c.step || '0.01') + '" min="' + (c.min === undefined ? '0' : c.min) + '" inputmode="decimal"' : '') +
      (c.max !== undefined ? ' max="' + c.max + '"' : '') + (c.ph ? ' placeholder="' + esc(c.ph) + '"' : '') + ' autocomplete="off">';
  }
  return '<div class="campo" id="c-' + c.n + '"><label for="' + id + '">' + c.label + '</label>' + ctl + (c.ayuda ? '<small>' + c.ayuda + '</small>' : '') + '</div>';
}

function valores(campos) {
  const v = {};
  campos.forEach(c => {
    const el = $('#f-' + c.n);
    v[c.n] = c.tipo === 'check' ? el.checked : c.tipo === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim();
  });
  return v;
}

function abrirModal(html, ancho) {
  $('#modal-box').className = 'modal-box' + (ancho ? ' ancho' : '');
  $('#modal-box').innerHTML = html;
  $('#modal').classList.remove('hidden');
}
function cerrarModal() { S.modalFijo = false; $('#modal').classList.add('hidden'); $('#modal-box').innerHTML = ''; }

/** Formulario genérico en modal. ok(valores) hace la llamada; si falla, el modal queda abierto. */
function abrirForm(o) {
  abrirModal('<h2>' + esc(o.titulo) + '</h2>' + (o.nota ? '<p class="muted small" style="margin-bottom:12px">' + o.nota + '</p>' : '') +
    '<form id="form" class="form">' + o.campos.map(campoHtml).join('') + '<div id="f-extra"></div>' +
    '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cancelar</button>' +
    '<button type="submit" class="btn ' + (o.peligro ? 'btn-danger' : 'btn-primary') + '">' + esc(o.textoOk || 'Guardar') + '</button></div></form>');
  $('#form').addEventListener('submit', async e => {
    e.preventDefault();
    try { await o.ok(valores(o.campos)); } catch (err) { toast(err.message, 'error'); return; }
    cerrarModal();
    if (o.despues !== false) recargar();
  });
  const primero = $('#form input, #form select');
  if (primero && window.innerWidth > 860) primero.focus();
}

function boton(act, texto, icono, extra, clase) {
  return '<button class="btn ' + (clase || '') + '" data-act="' + act + '"' + (extra || '') + '>' + (icono ? ico(icono) : '') + esc(texto) + '</button>';
}
function icoBtn(act, icono, titulo, extra, clase) {
  return '<button class="ico ' + (clase || '') + '" title="' + esc(titulo) + '" aria-label="' + esc(titulo) + '" data-act="' + act + '"' + (extra || '') + '>' + ico(icono) + '</button>';
}
function selectHtml(id, opciones, valor, chg, vacio, extra) {
  return '<select id="' + id + '"' + (chg ? ' data-chg="' + chg + '"' : '') + (extra || '') + '>' + (vacio ? '<option value="">' + vacio + '</option>' : '') +
    opciones.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(valor) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
}

// ------------------------------------------------------------ Navegación

const TITULOS = {
  inicio: 'Inicio', clientes: 'Clientes', cliente: 'Ficha del cliente', ventas: 'Ventas', cobrar: 'Cuentas a cobrar', cuenta: 'Cuenta corriente',
  compras: 'Compras', proveedor: 'Ficha del proveedor', pagar: 'Cuentas a pagar', pcuenta: 'Cuenta corriente', tesoreria: 'Tesorería',
  informes: 'Informes', config: 'Configuración', ayuda: 'Ayuda'
};
const PADRE = { cliente: 'clientes', cuenta: 'cobrar', proveedor: 'compras', pcuenta: 'pagar' };

// ------------------------------------------------------------ Usuarios y permisos
function puede(p) { return !S.usuario || S.usuario.rol === 'PRINCIPAL' || (S.usuario.permisos || []).indexOf(p) >= 0; }
function esPrincipal() { return !S.usuario || S.usuario.rol === 'PRINCIPAL'; }
const NAV_PERMISO = { cobrar: ['ventas', 'informes'], pagar: ['compras', 'informes'], tesoreria: ['tesoreria', 'informes'], informes: ['informes'] };
function navVisible(v) { return !NAV_PERMISO[v] || NAV_PERMISO[v].some(puede); }

/** Saca de la pantalla los botones que este usuario no puede usar (el servidor igual los rechaza). */
function permisoBoton(act, c) {
  const porCirc = c === 'COMPRA' ? 'compras' : 'ventas';
  if (/Anular$/.test(act)) return ['anular'];
  if (['compNuevo', 'cancNueva', 'entNuevo', 'entEditar', 'credAplicar', 'compNro', 'recordar'].indexOf(act) >= 0) return [porCirc];
  if (['cliImportar', 'rapido', 'saldoInicial', 'noDup'].indexOf(act) >= 0) return ['ventas'];
  if (act === 'recPrueba') return ['config'];
  if (['aboNuevo', 'venAbonos'].indexOf(act) >= 0) return ['ventas'];
  if (act === 'arcaImportar') return [porCirc];
  if (['movNuevo', 'trfNueva', 'retNuevo'].indexOf(act) >= 0) return ['tesoreria'];
  if (['infExcel', 'infPdf'].indexOf(act) >= 0) return ['informes'];
  if (['cuenta', 'pdf', 'estado'].indexOf(act) >= 0) return [porCirc, 'informes'];
  if (['maestraSync', 'respaldoHacer', 'respRestaurar', 'gastosReintentar'].indexOf(act) >= 0) return ['config'];
  return null;
}
const LEER_EN_SOLO_LECTURA = ['infExcel', 'infPdf', 'cuenta', 'pdf', 'estado', 'respaldoHacer', 'datosExportar'];
function soloLectura() { return !!(S.licencia && S.licencia.solo_lectura); }
function filtrarPermisos(raiz) {
  if (!raiz || (esPrincipal() && !soloLectura())) return;
  raiz.querySelectorAll('[data-act]').forEach(el => {
    const need = permisoBoton(el.dataset.act, el.dataset.c);
    if (!need) return;
    const ok = soloLectura() ? LEER_EN_SOLO_LECTURA.indexOf(el.dataset.act) >= 0 && need.some(puede) : need.some(puede);
    if (ok) return;
    if (el.classList.contains('link')) el.replaceWith(document.createTextNode(el.textContent)); else el.remove();
  });
}

function pintarNav() {
  const btn = (n, corto) => '<button class="nav-btn" data-act="nav" data-v="' + n[0] + '">' + ico(n[1]) + '<span class="t">' + (corto ? n[3] : n[2]) + '</span></button>';
  $('#nav-side').innerHTML = NAV.filter(n => navVisible(n[0])).map(n => btn(n)).join('');
  $('#nav-bottom').innerHTML = NAV.filter(n => NAV_CEL.indexOf(n[0]) >= 0 && navVisible(n[0])).map(n => btn(n, true)).join('') +
    '<button class="nav-btn" data-act="mas" data-v="mas">' + ico('menu') + '<span class="t">Más</span></button>';
}

async function ir(vista, param, suave) {
  S.vista = vista; S.param = param === undefined ? null : param;
  const marca = PADRE[vista] || vista;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.v === marca || (b.dataset.v === 'mas' && NAV_CEL.indexOf(marca) < 0)));
  $('#titulo').textContent = TITULOS[vista];
  if (!suave) $('#acciones').innerHTML = '';
  const y = window.scrollY;
  try {
    await cargarMaestros();   // clientes, proveedores y configuración: al instante desde lo guardado
    if (!navVisible(PADRE[vista] || vista)) { vista = S.vista = 'inicio'; $('#titulo').textContent = TITULOS.inicio; }
    await VISTAS[vista](S.param);
    filtrarPermisos($('#main')); filtrarPermisos($('#acciones'));
    S.forzar = false;
  } catch (e) {
    if (e.cancelado) return;   // se cambió de versión mientras cargaba: la pantalla nueva ya se está dibujando
    if (/Clave incorrecta|no se definió la clave/.test(e.message)) { toast(e.message, 'error'); return mostrarSetup(); }
    $('#main').innerHTML = '<div class="card"><p class="vacio">' + esc(e.message) + '</p><p style="text-align:center">' + boton('recargar', 'Reintentar', 'refresh') + '</p></div>';
  }
  window.scrollTo(0, suave ? y : 0);
  if (S.precargar) { S.precargar = false; setTimeout(precargar, 300); }
}
function recargar() { return ir(S.vista, S.param); }

async function cargarMaestros() {
  const r = await Promise.all([api('config.leer'), api('clientes.listar'), api('proveedores.listar')]);
  S.config = r[0].config; S.conceptos = r[0].conceptos; S.cuentas = r[0].cuentas; S.numeradores = r[0].numeradores;
  S.clientes = r[1]; S.proveedores = r[2];
  S.modo = r[0].modo || 'COMPLETO'; S.version = r[0].version || '';
  pintarMarca();
  document.body.classList.toggle('modo-demo', S.modo === 'DEMO');
  aplicarTema(S.config.tema);
  const b = $('#banda-demo');
  if (b) b.classList.toggle('hidden', S.modo !== 'DEMO');
  S.licencia = r[0].licencia || null;
  pintarBandaLic();
  pintarRapido();
  const a = PERFILES.find(p => p.activo);
  if (a && a.url === S.url && S.config.empresa && a.nombre !== S.config.empresa) { a.nombre = S.config.empresa; guardarPerfiles(PERFILES); }
}

/** Cambiar a otra versión conectada en este dispositivo. */
async function usarPerfil(i) {
  PERFILES.forEach((p, j) => { p.activo = j === i; });
  guardarPerfiles(PERFILES);
  const p = PERFILES[i];
  S.url = p.url; S.token = p.token || ''; S.usuario = p.usuario || null; S.cierre = p.cierre || { activo: false, minutos: 60 };
  cambiarCache(S.url);
  cerrarModal();
  if (!S.token || vencidaPorInactividad()) return mostrarAcceso(S.token ? 'Se cerró la sesión por inactividad.' : '');
  try { await cargarMaestros(); } catch (e) { toast(e.message, 'error'); if (SESION_CAIDA.test(e.message)) return; }
  pintarNav();
  await ir('inicio');
  refrescarUsuario();
  setTimeout(precargar, 500);
}

function elegirPerfil() {
  if (PERFILES.length < 2) return;
  abrirModal('<h2>¿Qué versión querés usar?</h2><div class="eleccion">' +
    PERFILES.map((p, i) => '<button type="button" class="opcion" data-act="perfilUsar" data-i="' + i + '">' + ico(p.activo ? 'radio_button_checked' : 'radio_button_unchecked') +
      '<b>' + esc(p.nombre || 'Versión ' + (i + 1)) + '</b><span>' + (p.activo ? 'En uso' : 'Tocá para cambiar') + '</span></button>').join('') +
    '</div><div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cerrar</button></div>');
}

// ------------------------------------------------------------ Vistas

const VISTAS = {};

VISTAS.inicio = async function () {
  const d = await api('inicio');
  const h = hoy();
  $('#main').innerHTML = (d.sin_saldos ? '' :
    '<div class="kpi-grid">' +
    kpi('account_balance_wallet', 'Tesorería', plata(d.total_tesoreria)) +
    kpi('request_quote', 'A cobrar', plata(d.a_cobrar), d.avisos.length ? 'warn' : '') +
    kpi('outbox', 'A pagar', plata(d.a_pagar), d.pagos.some(p => p.vencimiento < h) ? 'warn' : '') +
    kpi(d.resultado_mes < 0 ? 'trending_down' : 'trending_up', 'Resultado del mes', plata(d.resultado_mes), d.resultado_mes < 0 ? 'bad' : 'ok') +
    kpi('receipt_long', 'Ventas del mes', plata(d.ventas_mes)) +
    kpi('shopping_cart', 'Gastos del mes', plata(d.gastos_mes)) +
    kpi('payments', 'Cobrado en el mes', plata(d.cobrado_mes)) +
    kpi('outbox', 'Pagado en el mes', plata(d.pagado_mes)) +
    (d.sin_retirar === undefined || (d.modo && d.modo !== 'COMPLETO') ? '' : kpi('savings', 'Sin retirar (acumulado)', plata(d.sin_retirar))) +
    '</div>') + duplicadosHtml(d.duplicados) + (d.graficos ? graficosInicioHtml(d.graficos) : '') + '<div class="dos">' +
    '<section class="card"><h2>Clientes sin cobro pasada la fecha límite <span class="chip ' + (d.avisos.length ? 'rojo' : 'verde') + '">' + d.avisos.length + '</span></h2>' +
    (d.avisos.length ? tabla([{ t: 'Cliente' }, { t: 'Venció', c: 'hm' }, { t: 'Días', c: 'num' }, { t: 'Pendiente', c: 'num' }, { t: '' }],
      d.avisos.map(a => ({ c: ['<button class="link" data-act="cuenta" data-c="VENTA" data-id="' + a.entidad_id + '">' + esc(a.entidad) + '</button><br><span class="muted small">' +
        (a.cantidad > 1 ? a.cantidad + ' comprobantes vencidos' : esc(a.id)) + '</span>',
        fecha(a.vencimiento), a.dias, plata(a.pendiente), boton('cancNueva', 'Cobrar', '', ' data-c="VENTA" data-id="' + a.entidad_id + '"', 'btn-sm')] })))
      : '<p class="vacio">Todo al día.</p>') + '</section>' +
    '<section class="card"><h2>Pagos a proveedores: vencidos y próximos 7 días <span class="chip ' + (d.pagos.length ? 'ambar' : 'verde') + '">' + (d.pagos_total || d.pagos.length) + '</span></h2>' +
    (d.pagos.length ? tabla([{ t: 'Proveedor' }, { t: 'Vence' }, { t: 'Pendiente', c: 'num' }, { t: '' }],
      d.pagos.map(p => ({ c: ['<button class="link" data-act="cuenta" data-c="COMPRA" data-id="' + p.entidad_id + '">' + esc(p.entidad) + '</button><br><span class="muted small">' + esc(p.id) + (p.nro_factura_real ? ' · ' + esc(p.nro_factura_real) : '') + '</span>',
        fecha(p.vencimiento) + (p.vencimiento < h ? ' <span class="chip rojo">Vencido</span>' : p.vencimiento === h ? ' <span class="chip ambar">Hoy</span>' : ''),
        plata(p.pendiente), boton('cancNueva', 'Pagar', '', ' data-c="COMPRA" data-id="' + p.entidad_id + '"', 'btn-sm')] })))
      : '<p class="vacio">Nada por pagar en los próximos días.</p>') +
    (d.pagos_total > d.pagos.length ? '<p class="muted small" style="margin-top:8px">Se muestran los ' + d.pagos.length + ' más urgentes de ' + d.pagos_total + '. ' +
      '<button class="link" data-act="nav" data-v="pagar">Ver todos en Cuentas a pagar</button></p>' : '') + '</section></div>' +
    (d.maestra_error ? '<section class="card aviso"><h2>No se pudo actualizar la planilla MAESTRA ' + boton('maestraSync', 'Reintentar', 'sync', '', 'btn-sm') + '</h2>' +
      '<p class="small">' + esc(d.maestra_error) + '</p></section>' : '') +
    (d.respaldo && d.respaldo.error ? '<section class="card aviso"><h2>La copia de seguridad semanal no se pudo hacer ' + boton('respaldoHacer', 'Reintentar', 'sync', '', 'btn-sm') + '</h2>' +
      '<p class="small">' + esc(d.respaldo.error) + '</p><p class="muted small">Si dice que falta permiso, ejecutá una vez <b>respaldarAhora</b> desde el editor de Apps Script.</p></section>' : '') +
    (d.gastos_pendientes && d.gastos_pendientes.length ? '<section class="card aviso"><h2>Retiros sin resolver con tu app de gastos <span class="chip ambar">' + d.gastos_pendientes.length + '</span> ' +
      boton('gastosReintentar', 'Reintentar', 'sync', '', 'btn-sm') + '</h2>' +
      tabla([{ t: 'Fecha' }, { t: 'Retiro' }, { t: 'Importe', c: 'num' }, { t: 'Qué pasa', c: 'hm' }],
        d.gastos_pendientes.map(g => ({ c: [fecha(g.fecha), esc(g.detalle) + (g.accion === 'borrar' ? ' <span class="chip rojo">Anulado</span>' : ''), plata(g.importe),
          '<span class="muted small">' + esc(g.error || (g.accion === 'borrar' ? 'Falta borrarlo en tu app de gastos' : 'Falta enviarlo')) + '</span>'] }))) +
      '<p class="muted small" style="margin-top:8px">Se reintenta solo todos los días a las 7.</p></section>' : '') +
    '<section class="card"><h2>Saldos de tesorería</h2>' +
    (d.cuentas.length ? d.cuentas.map(c => '<div class="fila"><span>' + esc(c.nombre) + ' <span class="chip">' + esc(c.tipo) + '</span></span><b class="num ' + (c.saldo < 0 ? 'neg' : '') + '">' + plata(c.saldo) + '</b></div>').join('')
      : '<p class="vacio">Todavía no hay cuentas. Crealas en Configuración.</p>') + '</section>';
  S.iniGraf = d.graficos || null;
  dibujarInicio();
};

// ---------- Bloque 9: gráficos de Inicio
// Tres vistas, nada más: ventas y gastos de 6 meses (columnas, un eje), lo que hay a cobrar según cuánto hace que venció
// y de qué conceptos vienen las ventas. Mismos colores que el informe de rentabilidad; detalle al pasar el mouse o tocar.
const ANTIG = [['al_dia', 'Al día (sin vencer)', '#0ca30c'], ['d30', 'Vencido hasta 30 días', '#fab219'], ['d60', 'Vencido 31 a 60 días', '#ec835a'], ['mas', 'Vencido hace más de 60 días', '#d03b3b']];

function barrasH(filas, color) {   // filas: [nombre, importe, color?]
  const max = Math.max(...filas.map(f => f[1]), 0) || 1;
  return '<div class="hbar">' + filas.map(f => '<div class="hbar-fila"><span class="hbar-n">' + esc(f[0]) + '</span><span class="hbar-v">' + plata(f[1]) + '</span>' +
    '<span class="hbar-pista"><i style="width:' + (f[1] > 0 ? Math.max(1.5, f[1] / max * 100) : 0) + '%;background:' + (f[2] || color) + '"></i></span></div>').join('') + '</div>';
}

function graficosInicioHtml(g) {
  const hayMov = g.meses.some(m => m.ventas || m.gastos);
  const ant = ANTIG.map(a => [a[1], g.antiguedad[a[0]] || 0, a[2]]), totAnt = ant.reduce((t, a) => t + a[1], 0);
  return '<section class="card"><h2>Ventas y gastos de los últimos 6 meses</h2>' +
    (hayMov ? '<div id="graf-ini" class="grafico ini"></div><p class="muted small">Tocá o pasá el mouse por un mes para ver el detalle. Abajo de cada mes, el resultado.</p>'
      : '<p class="vacio">Todavía no hay ventas ni gastos para graficar.</p>') + '</section>' +
    '<div class="dos"><section class="card"><h2>A cobrar según vencimiento</h2>' +
    (totAnt ? barrasH(ant) + '<p class="muted small" style="margin-top:8px">Comprobantes con saldo pendiente: ' + plata(totAnt) + '.</p>' : '<p class="vacio">No hay nada pendiente de cobro.</p>') + '</section>' +
    '<section class="card"><h2>Ventas por concepto (6 meses)</h2>' +
    (g.conceptos.length ? barrasH(g.conceptos.map(c => [c.nombre, c.importe]), COLOR_ING) : '<p class="vacio">Sin ventas en estos meses.</p>') + '</section></div>';
}

function dibujarInicio() {
  const el = $('#graf-ini'), g = S.iniGraf;
  if (!el || !g) return;
  const W = Math.max(300, el.clientWidth), H = 250, m = { t: 12, r: 8, b: 46, l: 64 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b, n = g.meses.length;
  let max = Math.max(0, ...g.meses.flatMap(f => [f.ventas, f.gastos])), min = Math.min(0, ...g.meses.flatMap(f => [f.ventas, f.gastos]));
  if (max === min) max = 1;
  const paso = pasoLindo((max - min) / 4);
  max = Math.ceil(max / paso) * paso; min = Math.floor(min / paso) * paso;
  const y = v => m.t + ph * (max - v) / (max - min);
  const banda = pw / n, bw = Math.max(4, Math.min(26, (banda * 0.6 - 2) / 2));
  const comp = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 });
  let svg = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="Ventas y gastos de los últimos 6 meses">';
  for (let v = min; v <= max + paso / 2; v += paso) {
    svg += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + (Math.abs(v) < paso / 1e6 ? '#C9C2B4' : '#EEE9E0') + '" stroke-width="1"/>' +
      '<text x="' + (m.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" class="eje">$ ' + comp.format(v) + '</text>';
  }
  g.meses.forEach((f, i) => {
    const cx = m.l + banda * i + banda / 2;
    if (f.ventas) svg += '<path d="' + barra(cx - 1 - bw, y(0), y(f.ventas), bw, 4) + '" fill="' + COLOR_ING + '"/>';
    if (f.gastos) svg += '<path d="' + barra(cx + 1, y(0), y(f.gastos), bw, 4) + '" fill="' + COLOR_GAS + '"/>';
    svg += '<text x="' + cx + '" y="' + (H - 26) + '" text-anchor="middle" class="eje">' + nomMes(f.mes) + '</text>' +
      '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" class="eje res' + (f.resultado < 0 ? ' neg' : '') + '">' + (f.resultado > 0 ? '+' : '') + '$ ' + comp.format(f.resultado) + '</text>' +
      '<rect class="hit" x="' + (m.l + banda * i) + '" y="' + m.t + '" width="' + banda + '" height="' + ph + '" fill="transparent" data-g="ini" data-tip="' + i + '"/>';
  });
  svg += '</svg>';
  el.innerHTML = '<div class="leyenda"><span><i style="background:' + COLOR_ING + '"></i>Ventas</span><span><i style="background:' + COLOR_GAS + '"></i>Gastos</span></div>' +
    '<div class="plot">' + svg + '<div class="tip hidden" id="tip"></div></div>';
}

// ---------- Bloque 9: recordatorios de pago al cliente del negocio
function recordatoriosHtml(g) {
  const conMail = S.clientes.filter(c => c.activo !== 'NO' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email || '')).length, act = S.clientes.filter(c => c.activo !== 'NO').length;
  return '<div class="dos"><section class="card"><h2>Recordatorios de pago</h2><form id="cfg-rec" class="form">' +
    campoHtml({ n: 'recordatorio_activo', label: 'Mandar recordatorios automáticos a mis clientes', tipo: 'check', valor: g.recordatorio_activo === 'SI' }) +
    campoHtml({ n: 'recordatorio_dias', label: 'Días antes del vencimiento', tipo: 'number', step: 1, min: 0, max: 30, valor: g.recordatorio_dias === undefined || g.recordatorio_dias === '' ? 3 : g.recordatorio_dias,
      ayuda: 'Un mail cuando falten estos días para el vencimiento (0 = el mismo día).' }) +
    campoHtml({ n: 'recordatorio_vencido', label: 'Si no paga, uno más al día siguiente del vencimiento', tipo: 'check', valor: g.recordatorio_vencido !== 'NO' }) +
    campoHtml({ n: 'recordatorio_pdf', label: 'Adjuntar el estado de cuenta en PDF', tipo: 'check', valor: g.recordatorio_pdf === 'SI' }) +
    campoHtml({ n: 'recordatorio_texto', label: 'Texto propio (opcional)', tipo: 'textarea', valor: g.recordatorio_texto, ayuda: 'Por ejemplo, cómo te pueden pagar. Hasta 600 caracteres.' }) +
    '<div class="modal-pie">' + boton('recPrueba', 'Mandarme una prueba', 'send') + boton('recGuardar', 'Guardar', 'save', '', 'btn-primary') + '</div></form>' +
    '<ul class="pasos small" style="margin-top:12px"><li>Salen desde tu cuenta de Google, con el nombre de la empresa. Si el cliente responde, le llega a tu mail de avisos.</li>' +
    '<li>Solo a clientes con mail en su ficha: hoy son <b>' + conMail + ' de ' + act + '</b>. A los demás no se les manda nada.</li>' +
    '<li>Lo que ya estaba vencido antes de activarlo no dispara mails automáticos. Para eso está el botón <b>Mandar recordatorio</b> en la cuenta corriente de cada cliente.</li>' +
    '<li>Se revisa una vez por día, a la mañana, junto con los avisos.</li></ul>' +
    (S.modo === 'DEMO' ? '<p class="muted small" style="margin-top:8px">En la demostración no se manda ningún mail.</p>' : '') + '</section>' +
    '<section class="card"><h2>Así le llega a tu cliente</h2><div id="rec-previa" class="rec-previa"><p class="muted small">Armando la vista previa…</p></div></section></div>';
}
function valoresRecordatorio() {
  return { recordatorio_activo: $('#f-recordatorio_activo').checked ? 'SI' : 'NO', recordatorio_dias: $('#f-recordatorio_dias').value, recordatorio_vencido: $('#f-recordatorio_vencido').checked ? 'SI' : 'NO',
    recordatorio_pdf: $('#f-recordatorio_pdf').checked ? 'SI' : 'NO', recordatorio_texto: $('#f-recordatorio_texto').value.trim() };
}
async function previaRecordatorio() {
  const box = $('#rec-previa'); if (!box) return;
  try {
    const m = await api('recordatorio.prueba', { texto: $('#f-recordatorio_texto') ? $('#f-recordatorio_texto').value : undefined }, { silencioso: true });
    if (!$('#rec-previa')) return;
    $('#rec-previa').innerHTML = '<p class="small"><b>Asunto:</b> ' + esc(m.asunto) + '</p><div class="rec-mail">' + m.html + '</div>';
  } catch (e) { box.innerHTML = '<p class="muted small">' + esc(e.message) + '</p>'; }
}

// ---------- Bloque 9: posible deuda cargada dos veces (aviso en Inicio)
function duplicadosHtml(l) {
  if (!l || !l.length) return '';
  return '<section class="card aviso-dup"><h2>' + ico('content_copy') + 'Posible deuda cargada dos veces <span class="chip ambar">' + l.length + '</span></h2>' +
    '<p class="small">Estos clientes tienen una factura de abono y otra cargada a mano por el mismo importe, las dos sin cobrar. Si son el mismo trabajo, anulá una de las dos desde Ventas. Si no, tocá <b>No es duplicada</b> y no se avisa más.</p>' +
    tabla([{ t: 'Cliente' }, { t: 'Cargada a mano', c: 'hm' }, { t: 'Abono generado', c: 'hm' }, { t: 'Importe', c: 'num' }, { t: '' }],
      l.map(x => ({ c: ['<button class="link" data-act="cuenta" data-c="VENTA" data-id="' + x.cliente_id + '">' + esc(x.cliente) + '</button>',
        esc(x.manual.id) + '<br><span class="muted small">' + fecha(x.manual.fecha) + (x.manual.detalle ? ' · ' + esc(x.manual.detalle) : '') + '</span>',
        esc(x.abono.id) + '<br><span class="muted small">' + fecha(x.abono.fecha) + ' · ' + esc(x.abono.detalle || '') + '</span>',
        plata(x.abono.importe), boton('noDup', 'No es duplicada', 'done', ' data-par="' + esc(x.par) + '"')] }))) + '</section>';
}

function formSaldoInicial(id) {
  const c = entidad('VENTA', id);
  abrirModal('<h2>Saldo inicial de ' + esc(c.nombre) + '</h2>' +
    '<p class="small">Es lo que el cliente te debía <b>antes de empezar a usar el sistema</b>. Suma a su cuenta corriente, pero no cuenta como venta del mes. ' +
    'No lo uses para deudas que ya están en facturas de abono: ahí quedaría cargada dos veces.</p>' +
    '<form id="f-si" class="form">' + campoHtml({ n: 'si_importe', label: 'Importe adeudado', tipo: 'number', step: '0.01', min: '0.01', req: true }) +
    campoHtml({ n: 'si_fecha', label: 'A qué fecha', tipo: 'date', valor: hoy(), req: true }) +
    '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cancelar</button><button type="submit" class="btn btn-primary">' + ico('save') + 'Cargar</button></div></form>');
  $('#f-si').onsubmit = async e => {
    e.preventDefault();
    try {
      const fila = { cliente_id: id, nombre: c.nombre, saldo: Number($('#f-si_importe').value), fecha_saldo: $('#f-si_fecha').value };
      const an = await api('clientes.importar', { filas: [fila], fecha: fila.fecha_saldo });
      const f = an.filas[0];
      if (f.estado === 'error') throw new Error(f.error);
      if (!f.saldo) throw new Error((f.avisos || [])[0] || 'No se cargó: revisá el importe.');
      await api('clientes.importar', { filas: [fila], fecha: fila.fecha_saldo, confirmar: true });
      cerrarModal(); toast('Saldo inicial cargado.', 'ok'); S.forzar = true; recargar();
    } catch (err) { toast(err.message, 'error'); }
  };
}

// ---------- Bloque 9: importar clientes y saldos iniciales desde Excel
const IMP_COLS = [['nombre', 'Nombre o razón social', /^(nombre|razon social|cliente|denominacion)/], ['cuit', 'CUIT o DNI', /^(cuit|dni|cuil|documento|nro doc)/], ['cond_iva', 'Condición IVA', /^(condicion|cond iva|iva)/],
  ['contacto', 'Contacto', /^contacto/], ['email', 'Email', /^(e ?mail|correo)/], ['telefono', 'Teléfono', /^(telefono|tel|celular|whatsapp)/], ['dia_limite', 'Día límite de cobro', /^dia/],
  ['notas', 'Notas', /^(notas|observ)/], ['saldo', 'Saldo inicial', /^(saldo|deuda|debe)/], ['fecha_saldo', 'Fecha del saldo', /^fecha/]];
const sinTilde = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function modeloClientes() {
  const ej = [['Almacén Don Pepe', '20-12345678-9', 'Monotributo', 'José', 'pepe@ejemplo.com', '11 5555-0000', 10, '', 45000, ''],
    ['Juana Pérez', '27111222', 'Consumidor final', '', '', '', '', 'Paga en efectivo', '', '']];
  descargar(xlsx([{ nombre: 'Clientes', anchos: [28, 16, 18, 14, 26, 16, 10, 22, 14, 14],
    filas: [{ negrita: true, celdas: IMP_COLS.map(c => c[1]) }].concat(ej.map(f => ({ celdas: f.map(v => typeof v === 'number' ? { v } : v) }))) }]), 'Modelo clientes Si-Gestión.xlsx');
}

/** De la planilla leída a filas con nombre de campo. Reconoce los encabezados aunque cambien un poco. */
function interpretarClientes(tabla) {
  const k = tabla.findIndex(f => (f || []).some(v => /nombre|razon|cliente/.test(sinTilde(v))));
  if (k < 0) throw new Error('No encontré la columna "Nombre". Usá el modelo de Excel.');
  const cab = tabla[k].map(sinTilde), mapa = {};
  IMP_COLS.forEach(c => { const i = cab.findIndex((h, j) => c[2].test(h) && Object.values(mapa).indexOf(j) < 0); if (i >= 0) mapa[c[0]] = i; });
  const fechaIso = v => {
    if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 10); }
    const m = String(v || '').trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : String(v || '').trim();
  };
  return tabla.slice(k + 1).filter(f => f && f.some(v => String(v === undefined ? '' : v).trim() !== '')).map(f => {
    const o = {};
    Object.keys(mapa).forEach(c => { const v = f[mapa[c]]; o[c] = v === undefined || v === null ? '' : typeof v === 'number' && c !== 'fecha_saldo' && c !== 'cuit' && c !== 'telefono' ? v : String(v).trim(); });
    if (o.fecha_saldo !== undefined && o.fecha_saldo !== '') o.fecha_saldo = fechaIso(f[mapa.fecha_saldo]);
    return o;
  });
}

function importarClientes() {
  abrirModal('<h2>Importar clientes desde Excel</h2>' +
    '<p class="small">Cargá de una vez tu lista de clientes y lo que cada uno te debe hoy. Primero te muestro qué voy a hacer y recién cargo cuando confirmás.</p>' +
    '<ol class="pasos small"><li>Bajá el <button type="button" class="btn-link" data-act="cliModelo">modelo de Excel</button> y completalo (o usá tu propia planilla con encabezados parecidos). Solo el nombre es obligatorio.</li>' +
    '<li>El <b>saldo inicial</b> es lo que el cliente te debe al empezar a usar el sistema. Queda en su cuenta corriente, pero no cuenta como venta del mes.</li>' +
    '<li>Los clientes que ya existen (mismo CUIT o mismo nombre) no se tocan; si traen saldo y todavía no tienen uno, se les carga.</li></ol>' +
    '<div class="campo"><label for="imp-fecha">Fecha del saldo inicial (si el archivo no la trae)</label><input id="imp-fecha" type="date" value="' + hoy() + '"></div>' +
    '<div class="campo"><label for="imp-archivo">Archivo (Excel o CSV)</label><input id="imp-archivo" type="file" accept=".xlsx,.csv,.txt"></div>' +
    '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cancelar</button></div>', true);
  $('#imp-archivo').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      cargando(true);
      const filas = interpretarClientes(/\.xlsx$/i.test(f.name) ? await leerXlsx(await f.arrayBuffer()) : leerCsv(await f.text()));
      if (!filas.length) throw new Error('El archivo no tiene clientes.');
      const fechaDef = $('#imp-fecha').value;
      const an = await api('clientes.importar', { filas, fecha: fechaDef });
      revisarImportacion(filas, fechaDef, an);
    } catch (err) { toast(err.message, 'error'); e.target.value = ''; } finally { cargando(false); }
  });
}

function revisarImportacion(filas, fechaDef, an) {
  const r = an.resumen, EST = { nuevo: ['verde', 'Nuevo'], existe: ['azul', 'Ya existe: solo saldo'], omitir: ['', 'Ya existe: no se toca'], error: ['rojo', 'No se carga'] };
  const hay = r.nuevos > 0 || r.saldos > 0;
  abrirModal('<h2>Revisá antes de importar</h2>' +
    '<div class="kpi-grid kpi-mini">' + kpi('person_add', 'Clientes nuevos', r.nuevos) + kpi('account_balance', 'Saldos iniciales', r.saldos + ' · ' + plata(r.total_saldos)) +
    kpi('block', 'Omitidos', r.omitidos) + kpi('error', 'Con errores', r.errores, r.errores ? 'bad' : '') + '</div>' +
    tabla([{ t: 'Fila', c: 'num hm' }, { t: 'Cliente' }, { t: 'Saldo', c: 'num' }, { t: 'Qué pasa' }],
      an.filas.map(f => ({ c: [f.fila, esc(f.nombre || '—') + (f.cuit ? '<br><span class="muted small">' + esc(f.cuit) + '</span>' : ''), f.saldo ? plata(f.saldo) : '—',
        '<span class="chip ' + EST[f.estado][0] + '">' + EST[f.estado][1] + '</span>' + (f.error ? '<br><span class="small neg">' + esc(f.error) + '</span>' : '') +
        (f.avisos && f.avisos.length ? '<br><span class="muted small">' + esc(f.avisos.join(' ')) + '</span>' : '')] }))) +
    (r.errores ? '<p class="small" style="margin-top:8px">Las filas con error no se cargan. Podés corregirlas en el archivo y volver a importarlo: lo que ya entró se reconoce y no se duplica.</p>' : '') +
    '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cancelar</button>' +
    (hay ? '<button type="button" class="btn btn-primary" id="imp-ok">' + ico('check') + 'Importar</button>' : '') + '</div>', true);
  const ok = $('#imp-ok');
  if (ok) ok.onclick = async () => {
    try {
      const res = await api('clientes.importar', { filas, fecha: fechaDef, confirmar: true });
      cerrarModal(); S.forzar = true;
      toast('Listo: ' + res.importados + (res.importados === 1 ? ' cliente nuevo' : ' clientes nuevos') + ' y ' + res.saldos + (res.saldos === 1 ? ' saldo inicial.' : ' saldos iniciales.'), 'ok');
      recargar();
    } catch (err) { toast(err.message, 'error'); }
  };
}

// ---------- Bloque 9: botón rápido "+" (venta o cobro en dos toques, pensado para el celular)
function pintarRapido() {
  const b = $('#rapido'); if (!b) return;
  b.classList.toggle('hidden', !puede('ventas') || soloLectura());
}
function menuRapido() {
  abrirModal('<h2>Carga rápida</h2><div class="eleccion">' +
    '<button type="button" class="opcion" data-act="compNuevo" data-c="VENTA">' + ico('receipt_long') + '<b>+ Venta</b><span>Factura interna a un cliente</span></button>' +
    '<button type="button" class="opcion" data-act="cancNueva" data-c="VENTA">' + ico('payments') + '<b>+ Cobro</b><span>Lo que te pagó un cliente</span></button>' +
    '</div><div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cerrar</button></div>');
}

// ---------- Clientes y proveedores

function listaEntidades(circ, f, lista) {
  const q = f.q.toLowerCase();
  return lista.filter(c => (f.inactivos || c.activo !== 'NO') && (!q || (c.nombre + ' ' + c.cuit).toLowerCase().includes(q))).sort((a, b) => a.nombre.localeCompare(b.nombre));
}
function tablaEntidades(circ, lista) {
  const venta = circ === 'VENTA';
  return tabla([{ t: CIR[circ].Ent }, { t: 'CUIT', c: 'hm' }, { t: 'Email', c: 'hm' }].concat(venta ? [{ t: 'Día límite', c: 'num' }] : [{ t: 'Contacto', c: 'hm' }]).concat([{ t: '' }]),
    lista.map(c => ({ attr: 'class="click" data-act="entVer" data-c="' + circ + '" data-id="' + c.id + '"', c: [
      '<b>' + esc(c.nombre) + '</b>' + (c.activo === 'NO' ? ' <span class="chip">Inactivo</span>' : ''), esc(c.cuit), esc(c.email),
      venta ? (c.dia_limite || '<span class="muted">' + esc(S.config.dia_limite_default || 10) + '</span>') : esc(c.contacto), ico('chevron_right')] })));
}
function buscadorEntidades(circ, f) {
  return '<div class="filtros" style="margin-bottom:12px"><div class="campo"><label for="q">Buscar</label><input id="q" type="search" value="' + esc(f.q) +
    '" placeholder="Nombre o CUIT" data-inp="entBuscar" data-c="' + circ + '"></div>' +
    '<label class="check"><input type="checkbox" data-chg="entInactivos" data-c="' + circ + '"' + (f.inactivos ? ' checked' : '') + '> Ver inactivos</label></div>';
}

VISTAS.clientes = async function () {
  $('#acciones').innerHTML = boton('cliImportar', 'Importar desde Excel', 'upload_file') + boton('entNuevo', 'Nuevo cliente', 'person_add', ' data-c="VENTA"', 'btn-primary');
  $('#main').innerHTML = '<section class="card">' + buscadorEntidades('VENTA', S.fCli) + '<div id="ent-lista">' + tablaEntidades('VENTA', listaEntidades('VENTA', S.fCli, S.clientes)) + '</div></section>';
};

function datosEntidad(circ, c) {
  const l = [['Código', c.id], ['CUIT', c.cuit], ['Condición IVA', c.cond_iva], ['Contacto', c.contacto], ['Email', c.email], ['Teléfono', c.telefono]];
  if (circ === 'VENTA') l.push(['Día límite de cobro', c.dia_limite || (S.config.dia_limite_default || 10) + ' (general)']);
  l.push(['Estado', c.activo === 'NO' ? 'Inactivo' : 'Activo'], ['Notas', c.notas]);
  return '<section class="card"><h2>Datos ' + boton('entEditar', 'Editar', 'edit', ' data-c="' + circ + '" data-id="' + c.id + '"', 'btn-sm') + '</h2><div class="datos">' +
    l.map(x => '<div><small>' + x[0] + '</small>' + (esc(x[1]) || '—') + '</div>').join('') + '</div></section>';
}

VISTAS.cliente = async function (id) {
  const c = entidad('VENTA', id);
  const abonos = await api('abonos.listar', { cliente_id: id });
  $('#titulo').textContent = c.nombre;
  $('#acciones').innerHTML = boton('nav', 'Volver', 'arrow_back', ' data-v="clientes"') + boton('cuenta', 'Cuenta corriente', 'request_quote', ' data-c="VENTA" data-id="' + id + '"') +
    boton('compNuevo', 'Comprobante', 'add', ' data-c="VENTA" data-id="' + id + '"', 'btn-primary');
  const h = hoy(), vigente = {};
  abonos.filter(a => a.estado !== 'ANULADO' && a.vigencia_desde <= h).forEach(a => {
    const v = vigente[a.concepto_id];
    if (!v || a.vigencia_desde > v.vigencia_desde || (a.vigencia_desde === v.vigencia_desde && a.id > v.id)) vigente[a.concepto_id] = a;
  });
  function estado(a) {
    if (a.estado === 'ANULADO') return '<span class="chip">Anulado</span>';
    if (a.vigencia_desde > h) return '<span class="chip ambar">Programado</span>';
    if (vigente[a.concepto_id] === a) return Number(a.importe) > 0 ? '<span class="chip verde">Vigente</span>' : '<span class="chip rojo">Baja</span>';
    return '<span class="chip">Histórico</span>';
  }
  abonos.sort((a, b) => (a.vigencia_desde < b.vigencia_desde ? 1 : -1));
  if (S.modo === 'COMPLETO' && puede('config')) api('licencias.listar', {}, { silencioso: true }).then(r => pintarLicCliente(c, r)).catch(() => {});
  $('#main').innerHTML = datosEntidad('VENTA', c) + (S.modo === 'COMPLETO' && puede('config') ? '<section class="card" id="lic-cli"><h2>Licencia de Si-Gestión</h2><p class="muted small">Consultando…</p></section>' : '') +
    '<section class="card"><h2>Abono mensual ' + boton('aboNuevo', 'Nuevo abono o aumento', 'add', ' data-id="' + id + '"', 'btn-sm') + '</h2>' +
    tabla([{ t: 'Vigente desde' }, { t: 'Concepto', c: 'hm' }, { t: 'Importe', c: 'num' }, { t: 'Estado' }, { t: '' }],
      abonos.map(a => ({ attr: a.estado === 'ANULADO' ? 'class="anulado"' : '', c: [fecha(a.vigencia_desde), esc(a.concepto) + (a.detalle ? '<br><span class="muted small">' + esc(a.detalle) + '</span>' : ''),
        plata(a.importe), estado(a), a.estado === 'ANULADO' ? '' : icoBtn('aboAnular', 'block', 'Anular abono', ' data-id="' + a.id + '"', 'rojo')] }))) +
    '<p class="muted small" style="margin-top:10px">Un aumento se carga como abono nuevo con su fecha de vigencia. Para dar de baja el abono, cargá uno con importe 0.</p></section>';
};

VISTAS.proveedor = async function (id) {
  const c = entidad('COMPRA', id);
  $('#titulo').textContent = c.nombre;
  $('#acciones').innerHTML = boton('nav', 'Volver', 'arrow_back', ' data-v="compras"') + boton('cuenta', 'Cuenta corriente', 'outbox', ' data-c="COMPRA" data-id="' + id + '"') +
    boton('compNuevo', 'Comprobante', 'add', ' data-c="COMPRA" data-id="' + id + '"', 'btn-primary');
  const ult = await api('compras.listar', { proveedor_id: id });
  $('#main').innerHTML = datosEntidad('COMPRA', c) + '<section class="card"><h2>Últimos comprobantes</h2>' + tablaComprobantes('COMPRA', ult.slice(0, 10), false) + '</section>';
};

// ---------- Comprobantes (ventas y compras)

function tablaComprobantes(circ, lista, conPie) {
  const C = CIR[circ];
  let total = 0, pend = 0;
  lista.forEach(c => { if (c.estado !== 'ANULADO') { total += (c.tipo === C.credito ? -1 : 1) * Number(c.importe); if (c.tipo !== C.credito) pend += c.pendiente; } });
  return tabla([{ t: 'Fecha' }, { t: 'Comprobante' }, { t: C.Ent }, { t: 'Detalle', c: 'hm' }, { t: 'Importe', c: 'num' }, { t: 'Pendiente', c: 'num hm' }, { t: C.nroCorto, c: 'hm' }, { t: '' }],
    lista.map(c => ({ attr: c.estado === 'ANULADO' ? 'class="anulado"' : '', c: [
      fecha(c.fecha), '<span class="chip ' + (c.tipo === C.credito ? 'ambar' : 'azul') + '">' + esc(c.id) + '</span>', esc(c.entidad),
      esc(c.detalle || c.concepto), (c.tipo === C.credito ? '-' : '') + plata(c.importe),
      c.estado === 'ANULADO' ? '<span class="chip">Anulado</span>' : (c.pendiente > 0 ? plata(c.pendiente) : '<span class="chip verde">' + (c.tipo === C.credito ? 'Aplicada' : circ === 'VENTA' ? 'Cobrado' : 'Pagado') + '</span>'),
      esc(c.nro_factura_real),
      c.estado === 'ANULADO' ? '' : icoBtn('compNro', 'edit_note', 'Anotar ' + C.nroCorto, ' data-c="' + circ + '" data-id="' + c.id + '" data-v="' + esc(c.nro_factura_real) + '"') +
        icoBtn('compAnular', 'block', 'Anular', ' data-c="' + circ + '" data-id="' + c.id + '"', 'rojo')] })),
    conPie ? ['', '', 'Total', '', plata(total), plata(pend), '', ''] : null);
}

async function vistaComprobantes(circ) {
  const C = CIR[circ], f = S.fComp[circ], dc = ' data-c="' + circ + '"';
  const lista = await api(C.comp + '.listar', Object.assign({ entidad_id: f.entidad_id, con_anulados: f.anulados }, rango(f.mes)));
  return '<section class="card"><div class="filtros" style="margin-bottom:12px">' +
    '<div class="campo"><label for="fc-mes">Mes</label><input id="fc-mes" type="month" value="' + f.mes + '" data-chg="compFiltro"' + dc + '></div>' +
    '<div class="campo"><label for="fc-ent">' + C.Ent + '</label>' + selectHtml('fc-ent', optEnt(circ), f.entidad_id, 'compFiltro', 'Todos', dc) + '</div>' +
    '<label class="check"><input id="fc-anu" type="checkbox" data-chg="compFiltro"' + dc + (f.anulados ? ' checked' : '') + '> Ver anulados</label></div>' +
    (!f.mes && lista.length >= 1000 ? '<p class="muted small" style="margin-bottom:8px">Se muestran los 1.000 más recientes. Elegí un mes para ver los anteriores.</p>' : '') +
    tablaComprobantes(circ, lista, true) + '</section>';
}

VISTAS.ventas = async function () {
  $('#acciones').innerHTML = boton('venAbonos', 'Generar abonos', 'event_repeat') + boton('arcaImportar', 'Importar de ARCA', 'upload_file', ' data-c="VENTA"') + boton('compNuevo', 'Nuevo comprobante', 'add', ' data-c="VENTA"', 'btn-primary');
  $('#main').innerHTML = await vistaComprobantes('VENTA');
};

VISTAS.compras = async function () {
  const tab = S.comprasTab;
  const seg = '<div class="seg">' + [['comprobantes', 'Comprobantes'], ['proveedores', 'Proveedores']].map(t =>
    '<button class="' + (t[0] === tab ? 'on' : '') + '" data-act="comprasTab" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
  if (tab === 'proveedores') {
    $('#acciones').innerHTML = boton('entNuevo', 'Nuevo proveedor', 'add_business', ' data-c="COMPRA"', 'btn-primary');
    $('#main').innerHTML = seg + '<section class="card">' + buscadorEntidades('COMPRA', S.fPro) + '<div id="ent-lista">' + tablaEntidades('COMPRA', listaEntidades('COMPRA', S.fPro, S.proveedores)) + '</div></section>';
  } else {
    $('#acciones').innerHTML = boton('arcaImportar', 'Importar de ARCA', 'upload_file', ' data-c="COMPRA"') + boton('compNuevo', 'Nuevo comprobante', 'add', ' data-c="COMPRA"', 'btn-primary');
    $('#main').innerHTML = seg + await vistaComprobantes('COMPRA');
  }
};

// ---------- Cuentas a cobrar y a pagar

async function vistaSaldos(circ) {
  const C = CIR[circ];
  const saldos = (await api(C.pre + '.saldos')).filter(s => s.saldo !== 0 || s.a_cuenta !== 0 || s.activo !== 'NO').sort((a, b) => b.saldo - a.saldo);
  const t = saldos.reduce((a, s) => ({ saldo: a.saldo + s.saldo, vencido: a.vencido + s.vencido, a_cuenta: a.a_cuenta + s.a_cuenta }), { saldo: 0, vencido: 0, a_cuenta: 0 });
  $('#acciones').innerHTML = boton('cancNueva', C.Verbo, C.iconoCanc, ' data-c="' + circ + '"', 'btn-primary');
  $('#main').innerHTML = '<section class="card">' +
    tabla([{ t: C.Ent }, { t: 'Saldo', c: 'num' }, { t: 'Vencido', c: 'num' }, { t: 'A cuenta', c: 'num hm' }, { t: '' }],
      saldos.map(s => ({ attr: 'class="click" data-act="cuenta" data-c="' + circ + '" data-id="' + s.id + '"', c: ['<b>' + esc(s.nombre) + '</b>', '<span class="' + (s.saldo < 0 ? 'pos' : '') + '">' + plata(s.saldo) + '</span>',
        s.vencido > 0 ? '<span class="neg">' + plata(s.vencido) + '</span>' : '—', s.a_cuenta > 0 ? plata(s.a_cuenta) : '—', ico('chevron_right')] })),
      ['Total', plata(t.saldo), plata(t.vencido), plata(t.a_cuenta), '']) + '</section>';
}
VISTAS.cobrar = () => vistaSaldos('VENTA');
VISTAS.pagar = () => vistaSaldos('COMPRA');

async function vistaCuenta(circ, id) {
  const C = CIR[circ], c = entidad(circ, id), dc = ' data-c="' + circ + '"';
  const r = await Promise.all([api(C.pre + '.pendientes', { entidad_id: id }), api(C.listaCanc, { entidad_id: id, con_anulados: true })]);
  const p = r[0], cancs = r[1].slice(0, 30), h = hoy();
  S.pend = p;
  const deuda = p.comprobantes.reduce((a, x) => a + x.pendiente, 0), cred = p.creditos.reduce((a, x) => a + x.pendiente, 0);
  $('#titulo').textContent = c.nombre;
  $('#acciones').innerHTML = boton('nav', 'Volver', 'arrow_back', ' data-v="' + C.vSaldos + '"') + boton('entVer', 'Ficha', 'badge', dc + ' data-id="' + id + '"') +
    boton('estado', 'Estado de cuenta', 'description', dc + ' data-id="' + id + '"') +
    (circ === 'VENTA' && deuda > 0 ? boton('recordar', 'Mandar recordatorio', 'forward_to_inbox', dc + ' data-id="' + id + '"') : '') +
    (circ === 'VENTA' ? boton('saldoInicial', 'Saldo inicial', 'history', ' data-id="' + id + '"') : '') +
    boton('cancNueva', C.Verbo, C.iconoCanc, dc + ' data-id="' + id + '"', 'btn-primary');
  $('#main').innerHTML = '<div class="kpi-grid">' + kpi('request_quote', 'Pendiente', plata(deuda), deuda > 0 ? 'warn' : 'ok') + kpi('savings', C.aCuenta, plata(cred)) +
    kpi('balance', 'Saldo', plata(r2(deuda - cred)), deuda - cred > 0 ? '' : 'ok') + '</div>' +
    '<section class="card"><h2>Comprobantes pendientes</h2>' +
    tabla([{ t: 'Comprobante' }, { t: 'Fecha', c: 'hm' }, { t: 'Vence' }, { t: 'Detalle', c: 'hm' }, { t: 'Importe', c: 'num hm' }, { t: 'Pendiente', c: 'num' }],
      p.comprobantes.map(x => ({ c: ['<span class="chip azul">' + esc(x.id) + '</span>', fecha(x.fecha),
        fecha(x.vencimiento) + (x.vencimiento && x.vencimiento < h ? ' <span class="chip rojo">Vencido</span>' : ''), esc(x.detalle), plata(x.importe), '<b>' + plata(x.pendiente) + '</b>'] }))) + '</section>' +
    (p.creditos.length ? '<section class="card"><h2>' + C.aCuenta + '</h2>' +
      tabla([{ t: 'Origen' }, { t: 'Fecha' }, { t: 'Disponible', c: 'num' }, { t: '' }],
        p.creditos.map(x => ({ c: ['<span class="chip ambar">' + esc(x.id) + '</span>', fecha(x.fecha), plata(x.pendiente),
          p.comprobantes.length ? boton('credAplicar', 'Aplicar', '', dc + ' data-id="' + x.id + '" data-max="' + x.pendiente + '"', 'btn-sm') : ''] }))) + '</section>' : '') +
    '<section class="card"><h2>' + C.cancs + '</h2>' +
    tabla([{ t: 'Fecha' }, { t: C.Canc }, { t: 'Cuenta', c: 'hm' }, { t: 'Importe', c: 'num' }, { t: 'A cuenta', c: 'num hm' }, { t: '' }],
      cancs.map(x => ({ attr: x.estado === 'ANULADO' ? 'class="anulado"' : '', c: [fecha(x.fecha), '<span class="chip verde">' + esc(x.id) + '</span>', esc(x.cuenta), plata(x.importe),
        x.a_cuenta > 0 ? plata(x.a_cuenta) : '—', x.estado === 'ANULADO' ? '<span class="chip">Anulado</span>' : icoBtn('cancAnular', 'block', 'Anular', dc + ' data-id="' + x.id + '"', 'rojo')] }))) + '</section>';
}
VISTAS.cuenta = id => vistaCuenta('VENTA', id);
VISTAS.pcuenta = id => vistaCuenta('COMPRA', id);

// ---------- Tesorería

VISTAS.tesoreria = async function () {
  const f = S.fTes;
  const r = await Promise.all([api('tesoreria.saldos'), api('tesoreria.movimientos', Object.assign({ cuenta_id: f.cuenta_id, con_anulados: f.anulados }, rango(f.mes)))]);
  const saldos = r[0].filter(c => c.activo !== 'NO' || c.saldo !== 0), movs = r[1];
  $('#acciones').innerHTML = (S.modo === 'COMPLETO' ? boton('retNuevo', 'Retiro', 'savings') : '') + boton('trfNueva', 'Transferencia', 'swap_horiz') + boton('movNuevo', 'Movimiento', 'add', '', 'btn-primary');
  $('#main').innerHTML = (saldos.length ? '<div class="kpi-grid">' + saldos.map(c => kpi(c.tipo === 'CAJA' ? 'point_of_sale' : c.tipo === 'BANCO' ? 'account_balance' : 'account_balance_wallet', esc(c.nombre), plata(c.saldo), c.saldo < 0 ? 'bad' : '')).join('') +
    kpi('functions', 'Total', plata(saldos.reduce((a, c) => a + c.saldo, 0)), 'ok') + '</div>' : '<div class="card"><p class="vacio">Todavía no hay cuentas de tesorería. Crealas en Configuración.</p></div>') +
    '<section class="card"><h2>Movimientos</h2><div class="filtros" style="margin-bottom:12px">' +
    '<div class="campo"><label for="ft-mes">Mes</label><input id="ft-mes" type="month" value="' + f.mes + '" data-chg="tesFiltro"></div>' +
    '<div class="campo"><label for="ft-cta">Cuenta</label>' + selectHtml('ft-cta', S.cuentas.map(c => [c.id, c.nombre]), f.cuenta_id, 'tesFiltro', 'Todas') + '</div>' +
    '<label class="check"><input id="ft-anu" type="checkbox" data-chg="tesFiltro"' + (f.anulados ? ' checked' : '') + '> Ver anulados</label></div>' +
    tabla([{ t: 'Fecha' }, { t: 'N°', c: 'hm' }, { t: 'Cuenta' }, { t: 'Detalle', c: 'hm' }, { t: 'Ingreso', c: 'num' }, { t: 'Egreso', c: 'num' }, { t: '' }],
      movs.map(m => ({ attr: m.estado === 'ANULADO' ? 'class="anulado"' : '', c: [fecha(m.fecha), esc(m.id), esc(m.cuenta), esc(m.detalle) + (m.origen === 'RETIRO' ? chipGastos(m) : ''),
        m.tipo === 'INGRESO' ? '<span class="pos">' + plata(m.importe) + '</span>' : '', m.tipo === 'EGRESO' ? '<span class="neg">' + plata(m.importe) + '</span>' : '',
        m.estado === 'ANULADO' ? '<span class="chip">Anulado</span>' : (m.origen === 'RECIBO' || m.origen === 'PAGO' ? '<span class="chip" title="Se anula desde el ' + (m.origen === 'RECIBO' ? 'recibo' : 'pago') + '">' + esc(m.origen_id) + '</span>' : icoBtn('movAnular', 'block', 'Anular', ' data-id="' + m.id + '"', 'rojo'))] }))) + '</section>';
};

// ---------- Informes

const INFORMES = [['rentabilidad', 'Rentabilidad por mes'], ['ventas', 'Ventas por concepto'], ['gastos', 'Gastos por concepto'], ['saldos', 'Saldos'], ['retiros', 'Cobrado vs. retirado'], ['iva', 'Posición de IVA']];
const COLOR_ING = '#14737C', COLOR_GAS = '#FF914D';   // colores Sipymes; validados para daltonismo (ΔE 20,9). El naranja tiene poco contraste: por eso hay tabla y detalle al pasar el mouse

VISTAS.informes = async function () {
  const I = S.inf;
  S.infDatos = null;
  $('#acciones').innerHTML = boton('infExcel', 'Excel', 'table_view') + boton('infPdf', 'PDF', 'picture_as_pdf', '', 'btn-primary');
  if ((I.tipo === 'iva' && !esRI()) || (I.tipo === 'retiros' && S.modo !== 'COMPLETO')) I.tipo = 'rentabilidad';
  const seg = '<div class="seg">' + INFORMES.filter(t => (t[0] !== 'iva' || esRI()) && (t[0] !== 'retiros' || S.modo === 'COMPLETO')).map(t => '<button class="' + (t[0] === I.tipo ? 'on' : '') + '" data-act="infTipo" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
  const todo = I.tipo === 'retiros' && I.todo;
  const filtros = I.tipo === 'saldos'
    ? '<div class="campo"><label for="fi-fecha">Saldos al</label><input id="fi-fecha" type="date" value="' + I.fecha + '" data-chg="infFiltro"></div>'
    : I.tipo === 'iva' ? '<div class="campo"><label for="fi-mes">Mes</label><input id="fi-mes" type="month" value="' + (I.mes || mesActual()) + '" data-chg="infFiltro"></div>'
    : '<div class="campo"><label for="fi-desde">Desde</label><input id="fi-desde" type="month" value="' + I.desde + '" data-chg="infFiltro"' + (todo ? ' disabled' : '') + '></div>' +
      '<div class="campo"><label for="fi-hasta">Hasta</label><input id="fi-hasta" type="month" value="' + I.hasta + '" data-chg="infFiltro"' + (todo ? ' disabled' : '') + '></div>' +
      (I.tipo === 'retiros' ? '<div class="seg rango">' + [['mes', 'Este mes'], ['anio', 'Este año'], ['todo', 'Desde el inicio']].map(x =>
        '<button class="' + (x[0] === rangoActual() ? 'on' : '') + '" data-act="infRango" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' : '');
  let cuerpo;
  if (I.tipo === 'rentabilidad') {
    const r = await api('informes.rentabilidad', { desde: I.desde, hasta: I.hasta });
    S.infDatos = r;
    cuerpo = '<div class="kpi-grid">' + kpi('trending_up', 'Ingresos', plata(r.total.ingresos)) + kpi('shopping_cart', 'Gastos', plata(r.total.gastos)) +
      kpi(r.total.resultado < 0 ? 'trending_down' : 'functions', 'Resultado', plata(r.total.resultado), r.total.resultado < 0 ? 'bad' : 'ok') + kpi('percent', 'Margen', pct(r.total.margen)) + '</div>' +
      '<section class="card"><h2>Ingresos y gastos por mes</h2><div id="grafico" class="grafico"></div></section>' +
      '<section class="card"><h2>Detalle</h2>' + tabla([{ t: 'Mes' }, { t: 'Ingresos', c: 'num' }, { t: 'Gastos', c: 'num' }, { t: 'Resultado', c: 'num' }, { t: 'Margen', c: 'num hm' }],
        r.filas.map(f => ({ c: ['<span class="nw">' + nomMes(f.mes) + '</span>', plata(f.ingresos), plata(f.gastos), '<span class="' + (f.resultado < 0 ? 'neg' : '') + '">' + plata(f.resultado) + '</span>', pct(f.margen)] })),
        ['Total', plata(r.total.ingresos), plata(r.total.gastos), plata(r.total.resultado), pct(r.total.margen)]) +
      '<p class="muted small" style="margin-top:10px">Ingresos = ventas; gastos = compras. Por fecha del comprobante, sin amortizaciones.</p></section>';
  } else if (I.tipo === 'ventas' || I.tipo === 'gastos') {
    const r = await api('informes.conceptos', { circuito: I.tipo === 'gastos' ? 'COMPRA' : 'VENTA', desde: I.desde, hasta: I.hasta });
    S.infDatos = r;
    cuerpo = '<section class="card"><h2>' + (I.tipo === 'gastos' ? 'Gastos' : 'Ventas') + ' por concepto <span class="chip azul">' + plata(r.total) + '</span></h2>' +
      tabla([{ t: 'Concepto' }, { t: 'Rubro', c: 'hm' }].concat(r.meses.map(m => ({ t: nomMes(m), c: 'num' }))).concat([{ t: 'Total', c: 'num' }]),
        r.filas.map(f => ({ c: ['<b>' + esc(f.concepto) + '</b>', esc(f.rubro)].concat(f.valores.map(v => v ? plata(v) : '<span class="muted">—</span>')).concat(['<b>' + plata(f.total) + '</b>']) })),
        ['Total', ''].concat(r.totales.map(plata)).concat([plata(r.total)])) + '</section>';
  } else if (I.tipo === 'iva') {
    const r = await api('informes.iva', { mes: I.mes || mesActual() });
    S.infDatos = r;
    const lado = (titulo, l) => '<section class="card"><h2>' + titulo + '</h2>' + (l.por.length
      ? tabla([{ t: 'Alícuota' }, { t: 'Neto gravado', c: 'num' }, { t: 'IVA', c: 'num' }], l.por.map(a => ({ c: [String(a.tasa).replace('.', ',') + ' %', plata(a.neto), plata(a.iva)] })),
        ['Total', plata(l.neto), plata(l.iva)])
      : '<p class="vacio">Sin comprobantes con IVA discriminado.</p>') +
      '<p class="muted small" style="margin-top:8px">' + l.cantidad + ' comprobantes con IVA' + (l.sin_desglose ? ' · ' + l.sin_desglose + ' sin discriminar (no suman)' : '') + '.</p></section>';
    cuerpo = '<div class="kpi-grid">' + kpi('north_east', 'Débito fiscal (ventas)', plata(r.debito)) + kpi('south_west', 'Crédito fiscal (compras)', plata(r.credito)) +
      kpi('account_balance', r.saldo >= 0 ? 'Saldo a pagar' : 'Saldo a favor', plata(Math.abs(r.saldo)), r.saldo > 0 ? 'warn' : 'ok') +
      kpi('receipt', 'Percepciones y retenciones', plata(r.otros_tributos)) + '</div>' +
      '<div class="dos">' + lado('Ventas: débito fiscal', r.ventas) + lado('Compras: crédito fiscal', r.compras) + '</div>' +
      '<p class="muted small">Informativo, armado con lo cargado en el sistema. No reemplaza la declaración jurada ni incluye saldos de meses anteriores.</p>';
  } else if (I.tipo === 'retiros') {
    const r = await api('informes.retiros', I.todo ? { todo: true } : { desde: I.desde, hasta: I.hasta });
    S.infDatos = r;
    const filas = r.filas.map(f => ({ c: ['<button class="link" data-act="cuenta" data-c="VENTA" data-id="' + f.cliente_id + '">' + esc(f.cliente) + '</button>',
      plata(f.cobrado), f.retirado ? plata(f.retirado) : '<span class="muted">—</span>', '<b>' + plata(f.quedo) + '</b>'] }));
    if (r.sin_cliente) filas.push({ c: ['<span class="muted">Retiros sin cliente</span>', '<span class="muted">—</span>', plata(r.sin_cliente), '<span class="neg">' + plata(-r.sin_cliente) + '</span>'] });
    cuerpo = '<div class="kpi-grid">' + kpi('payments', 'Cobrado', plata(r.total.cobrado)) + kpi('savings', 'Retirado', plata(r.total.retirado)) +
      kpi('account_balance', 'Quedó en la empresa', plata(r.total.quedo), r.total.quedo < 0 ? 'bad' : 'ok') + '</div>' +
      '<section class="card"><h2>Por cliente</h2>' + (filas.length ? tabla([{ t: 'Cliente' }, { t: 'Cobrado', c: 'num' }, { t: 'Retirado', c: 'num' }, { t: 'Quedó en la empresa', c: 'num' }], filas,
        ['Total', plata(r.total.cobrado), plata(r.total.retirado), plata(r.total.quedo)]) : '<p class="vacio">No hay cobros en el período.</p>') +
      '<p class="muted small" style="margin-top:10px">Cada retiro hecho con un cobro cuenta en el mes de ese cobro. "Retiros sin cliente" son los que hiciste desde Tesorería sin elegir un cobro.</p></section>';
  } else {
    const r = await api('informes.saldos', { fecha: I.fecha });
    S.infDatos = r;
    const t = (l, conVenc) => tabla([{ t: 'Nombre' }, { t: 'Saldo', c: 'num' }].concat(conVenc ? [{ t: 'Vencido', c: 'num' }, { t: 'A cuenta', c: 'num hm' }] : []),
      l.map(s => ({ c: [esc(s.nombre), plata(s.saldo)].concat(conVenc ? [s.vencido ? plata(s.vencido) : '—', s.a_cuenta ? plata(s.a_cuenta) : '—'] : []) })),
      ['Total', plata(l.reduce((a, s) => a + s.saldo, 0))].concat(conVenc ? ['', ''] : []));
    cuerpo = '<div class="kpi-grid">' + kpi('request_quote', 'A cobrar', plata(r.total_clientes)) + kpi('outbox', 'A pagar', plata(r.total_proveedores)) +
      kpi('account_balance_wallet', 'Tesorería', plata(r.total_cuentas)) + '</div>' +
      '<div class="dos"><section class="card"><h2>Clientes (a cobrar)</h2>' + t(r.clientes, true) + '</section>' +
      '<section class="card"><h2>Proveedores (a pagar)</h2>' + t(r.proveedores, true) + '</section></div>' +
      '<section class="card"><h2>Tesorería</h2>' + t(r.cuentas, false) + '</section>';
  }
  $('#main').innerHTML = seg + '<section class="card"><div class="filtros">' + filtros + '</div></section>' + cuerpo;
  if (I.tipo === 'rentabilidad') dibujarGrafico();
};

function rangoActual() {
  const I = S.inf, m = mesActual();
  if (I.todo) return 'todo';
  if (I.desde === m && I.hasta === m) return 'mes';
  if (I.desde === m.slice(0, 4) + '-01' && I.hasta === m) return 'anio';
  return '';
}

/** Columnas agrupadas ingresos/gastos por mes, un solo eje, con leyenda y detalle al pasar el mouse. */
function dibujarGrafico() {
  const el = $('#grafico'), r = S.infDatos;
  if (!el || !r || !r.filas) return;
  const W = Math.max(300, el.clientWidth), H = 260, m = { t: 12, r: 8, b: 28, l: 64 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b, n = r.filas.length;
  const vals = r.filas.flatMap(f => [f.ingresos, f.gastos]);
  let max = Math.max(0, ...vals), min = Math.min(0, ...vals);
  if (max === min) max = 1;
  const paso = pasoLindo((max - min) / 4);
  max = Math.ceil(max / paso) * paso; min = Math.floor(min / paso) * paso;
  const y = v => m.t + ph * (max - v) / (max - min);
  const banda = pw / n, bw = Math.max(3, Math.min(24, (banda * 0.72 - 2) / 2));
  const comp = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 });
  let svg = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="Ingresos y gastos por mes">';
  for (let v = min; v <= max + paso / 2; v += paso) {
    svg += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + (Math.abs(v) < paso / 1e6 ? '#C9C2B4' : '#EEE9E0') + '" stroke-width="1"/>' +
      '<text x="' + (m.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" class="eje">$ ' + comp.format(v) + '</text>';
  }
  const salto = n > 18 ? 3 : n > 12 ? 2 : 1;
  r.filas.forEach((f, i) => {
    const cx = m.l + banda * i + banda / 2;
    [[f.ingresos, COLOR_ING, -1], [f.gastos, COLOR_GAS, 1]].forEach(s => {
      const x = s[2] < 0 ? cx - 1 - bw : cx + 1;
      if (s[0]) svg += '<path d="' + barra(x, y(0), y(s[0]), bw, 4) + '" fill="' + s[1] + '"/>';
    });
    if (i % salto === 0) svg += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" class="eje">' + nomMes(f.mes) + '</text>';
    svg += '<rect class="hit" x="' + (m.l + banda * i) + '" y="' + m.t + '" width="' + banda + '" height="' + ph + '" fill="transparent" data-tip="' + i + '"/>';
  });
  svg += '</svg>';
  el.innerHTML = '<div class="leyenda"><span><i style="background:' + COLOR_ING + '"></i>Ingresos</span><span><i style="background:' + COLOR_GAS + '"></i>Gastos</span></div>' +
    '<div class="plot">' + svg + '<div class="tip hidden" id="tip"></div></div>';
}
function pasoLindo(x) {
  const e = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1)))), f = x / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
}
/** Barra con punta redondeada (4px) del lado del dato y recta en la base. Sirve para valores negativos. */
function barra(x, y0, y1, w, rad) {
  const arriba = y1 < y0, h = Math.abs(y0 - y1), rr = Math.min(rad, h, w / 2);
  if (arriba) return 'M' + x + ',' + y0 + 'V' + (y1 + rr) + 'Q' + x + ',' + y1 + ' ' + (x + rr) + ',' + y1 + 'H' + (x + w - rr) + 'Q' + (x + w) + ',' + y1 + ' ' + (x + w) + ',' + (y1 + rr) + 'V' + y0 + 'Z';
  return 'M' + x + ',' + y0 + 'V' + (y1 - rr) + 'Q' + x + ',' + y1 + ' ' + (x + rr) + ',' + y1 + 'H' + (x + w - rr) + 'Q' + (x + w) + ',' + y1 + ' ' + (x + w) + ',' + (y1 - rr) + 'V' + y0 + 'Z';
}
function mostrarTip(rect) {
  const ini = rect.dataset.g === 'ini', k = Number(rect.dataset.tip);
  const f = ini ? (S.iniGraf && S.iniGraf.meses[k]) : (S.infDatos && S.infDatos.filas && S.infDatos.filas[k]), tip = $('#tip'), plot = rect.closest('.plot');
  if (!f || !tip) return;
  tip.innerHTML = '<b>' + nomMes(f.mes) + '</b><div><i style="background:' + COLOR_ING + '"></i>' + (ini ? 'Ventas' : 'Ingresos') + ' <span>' + plata(ini ? f.ventas : f.ingresos) + '</span></div>' +
    '<div><i style="background:' + COLOR_GAS + '"></i>Gastos <span>' + plata(f.gastos) + '</span></div><div class="res">Resultado <span>' + plata(f.resultado) + '</span></div>' +
    (ini ? '<div class="res">Cobrado en el mes <span>' + plata(f.cobrado) + '</span></div>' : '');
  tip.classList.remove('hidden');
  document.querySelectorAll('.plot .hit.on').forEach(x => x.classList.remove('on'));
  rect.classList.add('on');
  const bx = rect.getBBox(), pr = plot.getBoundingClientRect();
  let left = bx.x + bx.width / 2 + 12;
  if (left + tip.offsetWidth > pr.width) left = bx.x + bx.width / 2 - tip.offsetWidth - 12;
  tip.style.left = Math.max(0, left) + 'px'; tip.style.top = '8px';
}

/** Arma las hojas del Excel del informe que está en pantalla. */
function hojasInforme() {
  const I = S.inf, r = S.infDatos, num = v => ({ v: Number(v) || 0 });
  const enc = l => ({ negrita: true, celdas: l });
  const margen = v => (v === null ? '' : { v: v / 100, pct: 1 });
  if (I.tipo === 'rentabilidad') {
    return [{ nombre: 'Rentabilidad', anchos: [12, 18, 18, 18, 10], filas: [
      { negrita: true, celdas: ['Rentabilidad por mes – ' + nomMes(r.desde) + ' a ' + nomMes(r.hasta)] }, { celdas: [] },
      enc(['Mes', 'Ingresos', 'Gastos', 'Resultado', 'Margen'])].concat(r.filas.map(f => ({ celdas: [nomMes(f.mes), num(f.ingresos), num(f.gastos), num(f.resultado), margen(f.margen)] })))
      .concat([{ negrita: true, celdas: ['Total', num(r.total.ingresos), num(r.total.gastos), num(r.total.resultado), margen(r.total.margen)] }]) }];
  }
  if (I.tipo === 'ventas' || I.tipo === 'gastos') {
    const tit = I.tipo === 'gastos' ? 'Gastos por concepto' : 'Ventas por concepto';
    return [{ nombre: tit, anchos: [28, 16].concat(r.meses.map(() => 15)).concat([17]), filas: [
      { negrita: true, celdas: [tit + ' – ' + nomMes(r.desde) + ' a ' + nomMes(r.hasta)] }, { celdas: [] },
      enc(['Concepto', 'Rubro'].concat(r.meses.map(nomMes)).concat(['Total']))].concat(r.filas.map(f => ({ celdas: [f.concepto, f.rubro].concat(f.valores.map(num)).concat([num(f.total)]) })))
      .concat([{ negrita: true, celdas: ['Total', ''].concat(r.totales.map(num)).concat([num(r.total)]) }]) }];
  }
  if (I.tipo === 'iva') {
    const lado = (t, l) => [{ negrita: true, celdas: [t] }, enc(['Alícuota', 'Neto gravado', 'IVA'])]
      .concat(l.por.map(a => ({ celdas: [a.tasa + ' %', num(a.neto), num(a.iva)] }))).concat([{ negrita: true, celdas: ['Total', num(l.neto), num(l.iva)] }, { celdas: [] }]);
    return [{ nombre: 'Posicion IVA', anchos: [34, 18, 18], filas: [{ negrita: true, celdas: ['Posición de IVA – ' + nomMes(r.mes) + ' (informativo)'] }, { celdas: [] }]
      .concat(lado('Ventas (débito fiscal)', r.ventas)).concat(lado('Compras (crédito fiscal)', r.compras))
      .concat([{ celdas: ['Débito − crédito', '', num(r.saldo)] }, { celdas: ['Percepciones y retenciones de compras', '', num(r.otros_tributos)] }]) }];
  }
  if (I.tipo === 'retiros') {
    const per = r.todo ? 'desde el inicio' : nomMes(r.desde) + ' a ' + nomMes(r.hasta);
    const filas = r.filas.map(f => ({ celdas: [f.cliente, num(f.cobrado), num(f.retirado), num(f.quedo)] }));
    if (r.sin_cliente) filas.push({ celdas: ['Retiros sin cliente', '', num(r.sin_cliente), num(-r.sin_cliente)] });
    return [{ nombre: 'Cobrado vs retirado', anchos: [32, 18, 18, 22], filas: [
      { negrita: true, celdas: ['Cobrado vs. retirado – ' + per] }, { celdas: [] }, enc(['Cliente', 'Cobrado', 'Retirado', 'Quedó en la empresa'])]
      .concat(filas).concat([{ negrita: true, celdas: ['Total', num(r.total.cobrado), num(r.total.retirado), num(r.total.quedo)] }]) }];
  }
  const hoja = (nombre, l, conVenc) => ({ nombre: nombre, anchos: [32, 18, 18, 18], filas: [
    { negrita: true, celdas: [nombre + ' – saldos al ' + fecha(r.fecha)] }, { celdas: [] },
    enc(['Nombre', 'Saldo'].concat(conVenc ? ['Vencido', 'A cuenta'] : []))].concat(l.map(s => ({ celdas: [s.nombre, num(s.saldo)].concat(conVenc ? [num(s.vencido), num(s.a_cuenta)] : []) })))
    .concat([{ negrita: true, celdas: ['Total', num(l.reduce((a, s) => a + s.saldo, 0))] }]) });
  return [hoja('Clientes', r.clientes, true), hoja('Proveedores', r.proveedores, true), hoja('Tesorería', r.cuentas, false)];
}

// ---------- Excel (.xlsx) armado en el navegador, sin librerías externas

const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

function zipSinComprimir(archivos, tipo) {
  const enc = new TextEncoder(), partes = [], central = [];
  let off = 0;
  archivos.forEach(f => {
    const nm = enc.encode(f.nombre), d = enc.encode(f.texto), crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
    partes.push(new Uint8Array(h.buffer), nm, d);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + d.length;
  });
  const tam = central.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, archivos.length, true); e.setUint16(10, archivos.length, true); e.setUint32(12, tam, true); e.setUint32(16, off, true);
  return new Blob(partes.concat(central).concat([new Uint8Array(e.buffer)]), { type: tipo });
}

function xlsx(hojas) {
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const col = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', RNS = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const usados = {};
  const nombres = hojas.map(h => {
    let n = String(h.nombre).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31) || 'Hoja';
    while (usados[n]) n = n.slice(0, 28) + ' ' + (Object.keys(usados).length + 1);
    usados[n] = 1; return n;
  });
  const archivos = [
    { nombre: '[Content_Types].xml', texto: cab + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      hojas.map((h, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>' },
    { nombre: '_rels/.rels', texto: cab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { nombre: 'xl/workbook.xml', texto: cab + '<workbook ' + NS + ' ' + RNS + '><sheets>' +
      nombres.map((n, i) => '<sheet name="' + x(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>' },
    { nombre: 'xl/_rels/workbook.xml.rels', texto: cab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      hojas.map((h, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rId' + (hojas.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { nombre: 'xl/styles.xml', texto: cab + '<styleSheet ' + NS + '><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot; #,##0.00"/></numFmts>' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
      '<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="10" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
  ];
  hojas.forEach((h, i) => {
    const filas = h.filas.map((f, ri) => '<row r="' + (ri + 1) + '">' + f.celdas.map((v, ci) => {
      const ref = col(ci) + (ri + 1), b = f.negrita ? 1 : 0;
      if (v && typeof v === 'object') return '<c r="' + ref + '" s="' + (v.pct ? 4 + b : 2 + b) + '"><v>' + v.v + '</v></c>';
      if (v === '' || v === null || v === undefined) return '';
      return '<c r="' + ref + '" t="inlineStr" s="' + b + '"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
    }).join('') + '</row>').join('');
    const anchos = h.anchos ? '<cols>' + h.anchos.map((w, k) => '<col min="' + (k + 1) + '" max="' + (k + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' : '';
    archivos.push({ nombre: 'xl/worksheets/sheet' + (i + 1) + '.xml', texto: cab + '<worksheet ' + NS + '>' + anchos + '<sheetData>' + filas + '</sheetData></worksheet>' });
  });
  return zipSinComprimir(archivos, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

// ---------- Configuración

// Configuración: un menú de secciones (de lo general a lo particular) y cada sección en su propia pantalla.
function seccionesCfg() {
  const cfg = puede('config'), l = S.licencia;
  return [
    { id: 'empresa', ico: 'storefront', t: 'Empresa', d: 'Nombre, mail de avisos, IVA, numeración y colores', ver: cfg },
    { id: 'recordatorios', ico: 'forward_to_inbox', t: 'Recordatorios de pago', d: S.config && S.config.recordatorio_activo === 'SI' ? 'Activados: mail a tus clientes antes y después del vencimiento' : 'Mail automático a tus clientes cuando se acerca o pasa el vencimiento', ver: cfg },
    { id: 'registro', ico: 'category', t: 'Conceptos y cuentas', d: 'Cómo clasificás ventas y gastos, y dónde está la plata', ver: cfg },
    { id: 'usuarios', ico: 'manage_accounts', t: 'Usuarios y seguridad', d: 'Tu cuenta, contraseñas, otro usuario y cierre automático', ver: true },
    { id: 'licencia', ico: 'verified', t: 'Licencia', d: l ? (LIC_TXT[l.estado] || ['', l.estado])[1] + (l.negocio ? ' · ' + l.negocio : '') : '', ver: S.modo === 'CLIENTE' && esPrincipal() },
    { id: 'clientes-sg', ico: 'key', t: 'Licencias y copias para clientes', d: 'Códigos de licencia y planilla modelo para un negocio nuevo', ver: S.modo === 'COMPLETO' && cfg },
    { id: 'vinculos', ico: 'hub', t: 'Vínculos con otras apps', d: 'Planilla MAESTRA y app de gastos', ver: S.modo === 'COMPLETO' && cfg },
    { id: 'respaldo', ico: 'download', t: 'Tus datos y copias', d: 'Descargar todo en Excel y copia semanal en tu Drive', ver: esPrincipal() },
    { id: 'cambios', ico: 'history', t: 'Registro de cambios', d: 'Quién cargó, anuló o cambió qué, y cuándo', ver: esPrincipal() },
    { id: 'demo', ico: 'restart_alt', t: 'Datos de demostración', d: 'Reiniciar los datos inventados', ver: S.modo === 'DEMO' && cfg },
    // Versión y actualizaciones: queda lista pero apagada hasta activar la API de Apps Script (ver pendientes).
    { id: 'sistema', ico: 'system_update', t: 'Versión y actualizaciones', d: 'Versión ' + (S.version || ''), ver: false },
    { id: 'dispositivo', ico: 'devices', t: 'Este dispositivo', d: 'Versiones conectadas, mantenimiento y salir', ver: true }
  ].filter(x => x.ver);
}

VISTAS.config = async function (sec) {
  await cargarMaestros();
  const secs = seccionesCfg(), x = secs.find(z => z.id === sec);
  if (!x) {   // menú
    $('#main').innerHTML = '<div class="cfg-menu">' + secs.map(z => '<button type="button" class="cfg-item" data-act="cfgIr" data-s="' + z.id + '">' +
      '<span class="cfg-ico">' + ico(z.ico) + '</span><span class="cfg-txt"><b>' + esc(z.t) + '</b><span>' + esc(z.d) + '</span></span>' + ico('chevron_right') + '</button>').join('') + '</div>' +
      (S.version ? '<p class="muted small" style="margin-top:12px">Versión del sistema: ' + esc(S.version) + '.</p>' : '');
    return;
  }
  $('#titulo').textContent = 'Configuración › ' + x.t;
  const volver = '<button type="button" class="btn-link cfg-volver" data-act="cfgIr" data-s="">' + ico('arrow_back') + ' Configuración</button>';
  const g = S.config;
  const tipoChip = c => '<span class="chip ' + (c.tipo === 'GASTO' ? 'naranja' : 'azul') + '">' + (c.tipo === 'GASTO' ? 'Gasto' : 'Ingreso') + '</span>';
  const cuerpo = {
    empresa: () => '<div class="dos"><section class="card"><h2>Datos de la empresa</h2><form id="cfg" class="form">' +
      campoHtml({ n: 'empresa', label: 'Nombre de la empresa', valor: g.empresa }) +
      campoHtml({ n: 'dia_limite_default', label: 'Día límite de cobro general', tipo: 'number', step: 1, min: 1, max: 31, valor: g.dia_limite_default, ayuda: 'Se usa para los clientes que no tienen un día propio.' }) +
      campoHtml({ n: 'email_avisos', label: 'Mail para avisos', tipo: 'email', valor: g.email_avisos, ayuda: 'Vacío: se usa el mail de la cuenta dueña del servidor.' }) +
      campoHtml({ n: 'responsable_inscripto', label: 'Responsable inscripto en IVA (discrimina IVA en los comprobantes)', tipo: 'check', valor: g.responsable_inscripto === 'SI' }) +
      '<div id="c-ri" class="' + (g.responsable_inscripto === 'SI' ? '' : 'hidden') + '">' + campoHtml({ n: 'ri_desde', label: 'Desde', tipo: 'date', valor: g.ri_desde || hoy().slice(0, 8) + '01',
        ayuda: 'Los comprobantes anteriores quedan como estaban. La rentabilidad se calcula sobre el neto (sin IVA ni percepciones).' }) + '</div>' +
      '<div class="modal-pie">' + boton('cfgGuardar', 'Guardar', 'save', '', 'btn-primary') + '</div></form></section>' +
      '<section class="card"><h2>Numeración</h2>' + tabla([{ t: 'Tipo' }, { t: 'Último número', c: 'num' }], S.numeradores.map(n => ({ c: [esc(n.tipo), n.ultimo] }))) +
      '<p class="muted small" style="margin-top:10px">La asigna el sistema: correlativa, sin repetir ni saltear.</p></section></div>' + logoHtml() + temasHtml(),
    registro: () => '<div class="dos"><section class="card"><h2>Conceptos ' + boton('conNuevo', 'Nuevo', 'add', '', 'btn-sm') + '</h2>' +
      tabla([{ t: 'Concepto' }, { t: 'Tipo' }, { t: 'Rubro', c: 'hm' }, { t: '' }], S.conceptos.map(c => ({ c: [esc(c.nombre) + (c.activo === 'NO' ? ' <span class="chip">Inactivo</span>' : ''),
        tipoChip(c) + (c.app ? ' <span class="chip">' + esc(c.app) + '</span>' : ''), esc(c.rubro), icoBtn('conEditar', 'edit', 'Editar', ' data-id="' + c.id + '"')] }))) +
      '<p class="muted small" style="margin-top:10px">Los de ingreso se usan en ventas; los de gasto, en compras. El rubro agrupa en los informes.</p></section>' +
      '<section class="card"><h2>Cuentas de tesorería ' + boton('ctaNueva', 'Nueva', 'add', '', 'btn-sm') + '</h2>' +
      tabla([{ t: 'Cuenta' }, { t: 'Tipo' }, { t: '' }], S.cuentas.map(c => ({ c: [esc(c.nombre) + (c.activo === 'NO' ? ' <span class="chip">Inactiva</span>' : ''), '<span class="chip">' + esc(c.tipo) + '</span>',
        icoBtn('ctaEditar', 'edit', 'Editar', ' data-id="' + c.id + '"')] }))) + '</section></div>',
    recordatorios: () => recordatoriosHtml(g),
    usuarios: () => cardsCuenta(),
    licencia: () => cardLicencia(),
    'clientes-sg': () => '<section class="card"><h2>Licencias de tus clientes</h2><div id="licencias-cfg"><p class="muted small">Consultando…</p></div></section>' +
      '<section class="card"><h2>Copia para un cliente ' + boton('plantillaPreparar', 'Preparar copia para un cliente', 'content_copy', '', 'btn-sm') + '</h2><div id="plantilla-cfg"><p class="muted small">Consultando…</p></div></section>',
    vinculos: () => '<section class="card"><h2>Planilla MAESTRA ' + boton('maestraSync', 'Actualizar ahora', 'sync', '', 'btn-sm') + '</h2>' +
      '<form id="cfg" class="form">' + campoHtml({ n: 'maestra_id', label: 'Planilla MAESTRA (ID)', valor: g.maestra_id, ayuda: 'El código largo que aparece en la dirección de la planilla, entre /d/ y /edit.' }) +
      '<div class="acciones">' + boton('cfgGuardar', 'Guardar', 'save', '', 'btn-sm') + '</div></form>' +
      '<div id="maestra-cfg" style="margin-top:10px"><p class="muted small">Consultando…</p></div></section>' +
      '<section class="card"><h2>App de gastos</h2><div id="gastos-cfg"><p class="muted small">Consultando tu app de gastos…</p></div></section>',
    respaldo: () => '<section class="card"><h2>Descargar todos tus datos ' + boton('datosExportar', 'Descargar en Excel', 'download', '', 'btn-primary btn-sm') + '</h2>' +
      '<p class="small">Un archivo de Excel con toda la información: clientes, proveedores, comprobantes, cobros, pagos, tesorería, configuración y el registro de cambios. Es tuyo: lo podés guardar, abrir en otro programa o llevártelo cuando quieras.</p>' +
      '<p class="muted small" style="margin-top:8px">Funciona siempre, incluso si el sistema está en solo lectura.</p></section>' +
      (S.modo !== 'DEMO' ? '<section class="card"><h2>Copia de seguridad ' + boton('respaldoHacer', 'Hacer una copia ahora', 'backup', '', 'btn-sm') + '</h2><div id="respaldo-cfg"><p class="muted small">Consultando…</p></div></section>' : ''),
    cambios: () => '<section class="card"><h2>Registro de cambios</h2><div class="filtros"><div class="campo"><label for="rg-q">Buscar</label><input id="rg-q" type="search" placeholder="Cliente, usuario, qué hizo…" autocomplete="off"></div>' +
      '<div class="campo"><label for="rg-u">Usuario</label><select id="rg-u"><option value="">Todos</option></select></div></div><div id="registro-cfg"><p class="muted small">Consultando…</p></div>' +
      '<p class="muted small" style="margin-top:10px">Queda anotado todo lo que se carga, anula o cambia, quién lo hizo y cuándo, también las entradas al sistema. Nunca se guardan contraseñas. El registro no se puede editar desde la app.</p></section>',
    demo: () => '<section class="card"><h2>Datos de demostración ' + boton('demoReiniciar', 'Reiniciar datos de demo', 'restart_alt', '', 'btn-sm') + '</h2>' +
      '<p class="small">Esta es la versión de demostración: los datos son inventados y no tienen nada que ver con tu versión. Antes de mostrarla, reiniciala para que las fechas queden al día.</p></section>',
    sistema: () => '<div id="sistema-cfg"><section class="card"><p class="muted small">Consultando…</p></section></div>',
    dispositivo: () => '<section class="card"><h2>Versiones en este dispositivo ' + boton('perfilAgregar', 'Conectar otra versión', 'add', '', 'btn-sm') + '</h2>' +
      tabla([{ t: 'Versión' }, { t: '' }], PERFILES.map((p, i) => ({ c: [esc(p.nombre || 'Versión ' + (i + 1)) + (p.activo ? ' <span class="chip verde">En uso</span>' : ''),
        p.activo ? '' : boton('perfilUsar', 'Usar', 'swap_horiz', ' data-i="' + i + '"', 'btn-sm')] }))) +
      '<p class="muted small" style="margin-top:10px">Por ejemplo, tu versión y la demo. Cada una tiene su propia dirección y sus propios usuarios, y sus datos no se mezclan. También podés cambiar tocando el nombre arriba a la izquierda.' +
      (S.version ? ' Versión del sistema: ' + esc(S.version) + '.' : '') + '</p></section>' +
      '<section class="card"><h2>Mantenimiento</h2><div class="acciones">' + (puede('config') ? boton('reinstalar', 'Revisar instalación', 'build') : '') +
      boton('desconectar', 'Desconectar este dispositivo', 'phonelink_erase') + '</div>' +
      (puede('config') ? '<p class="muted small" style="margin-top:10px">"Revisar instalación" vuelve a crear las hojas que falten y reprograma la tarea diaria (abonos del día 1 y avisos). No borra datos.</p>' : '') + '</section>'
  };
  $('#main').innerHTML = volver + cuerpo[x.id]();
  // Lo que se consulta al servidor, solo para la sección abierta.
  if (x.id === 'empresa') {
    const ri = $('#f-responsable_inscripto'); if (ri) ri.addEventListener('change', () => $('#c-ri').classList.toggle('hidden', !ri.checked));
    $('#logo-archivo').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { cargando(true); const url = await achicarLogo(f); await api('config.guardar', { logo: url }); S.config.logo = url; pintarMarca(); toast('Logo guardado.', 'ok'); S.forzar = true; recargar(); }
      catch (err) { toast(err.message, 'error'); } finally { cargando(false); e.target.value = ''; }
    });
  }
  if (x.id === 'usuarios' && esPrincipal()) api('usuarios.listar', {}, { silencioso: true }).then(pintarUsuarios).catch(() => {});
  if (x.id === 'recordatorios') { const t = $('#f-recordatorio_texto'); if (t) t.addEventListener('input', () => { clearTimeout(S.tRec); S.tRec = setTimeout(previaRecordatorio, 500); }); previaRecordatorio(); }
  if (x.id === 'registro' && S.modo === 'COMPLETO') api('maestra.apps', {}, { silencioso: true }).then(a => { S.apps = a; }).catch(() => {});
  if (x.id === 'clientes-sg') {
    api('licencias.listar', {}, { silencioso: true }).then(pintarLicencias).catch(() => {});
    api('plantilla.estado', {}, { silencioso: true }).then(pintarPlantilla).catch(() => {});
  }
  if (x.id === 'vinculos') {
    api('maestra.estado', {}, { silencioso: true }).then(pintarMaestra).catch(() => {});
    api('gastos.estado', {}, { silencioso: true }).then(pintarGastos).catch(e => { const el = $('#gastos-cfg'); if (el) el.innerHTML = '<p class="neg small">' + esc(e.message) + '</p>'; });
  }
  if (x.id === 'sistema') api('sistema.estado', {}, { silencioso: true }).then(pintarSistema).catch(e => { const el = $('#sistema-cfg'); if (el) el.innerHTML = '<section class="card"><p class="neg small">' + esc(e.message) + '</p></section>'; });
  if (x.id === 'cambios') api('registro.listar', { limite: 1000 }).then(pintarRegistro).catch(e => { const el = $('#registro-cfg'); if (el) el.innerHTML = '<p class="neg small">' + esc(e.message) + '</p>'; });
  if (x.id === 'respaldo' && S.modo !== 'DEMO') api('respaldo.estado', {}, { silencioso: true }).then(r => {
    const el = $('#respaldo-cfg'); if (!el) return;
    el.innerHTML = '<p class="small">' + (r.ultimo ? 'Última copia: <b>' + esc(fecha(r.ultimo.slice(0, 10)) + ' ' + r.ultimo.slice(11)) + '</b>' + (r.carpeta_url ? ' · <a href="' + esc(r.carpeta_url) + '" target="_blank" rel="noopener">Ver carpeta</a>' : '') : 'Todavía no se hizo ninguna copia.') + '</p>' +
      (r.error ? '<p class="neg small">' + esc(r.error) + '</p>' : '') +
      '<p class="muted small" style="margin-top:8px">Una vez por semana se copia la planilla de datos a la carpeta "Si-Gestión - Respaldos" de tu Drive. Se guardan las ' + r.guardar + ' copias más nuevas; las anteriores van a la papelera de Drive.</p>' +
      '<div id="respaldo-lista"></div>';
    api('respaldo.listar', {}, { silencioso: true }).then(pintarCopias).catch(() => {});
  }).catch(() => {});
};

/** Copias disponibles para restaurar (solo el principal). */
function pintarCopias(r) {
  const el = $('#respaldo-lista'); if (!el || !r || !r.copias.length) return;
  el.innerHTML = '<h3 style="margin-top:14px">Volver a una copia</h3>' +
    '<p class="small">Si algo se cargó mal y querés volver los datos a como estaban en una copia. Antes de restaurar se hace una copia de lo que hay ahora, así que se puede deshacer. ' +
    'Los usuarios, las contraseñas y la licencia no cambian.</p>' +
    tabla([{ t: 'Copia' }, { t: 'Hecha el' }, { t: '' }], r.copias.map(c => ({ c: [esc(c.nombre), fecha(c.creada.slice(0, 10)) + ' ' + esc(c.creada.slice(11)),
      boton('respRestaurar', 'Restaurar', 'settings_backup_restore', ' data-id="' + esc(c.id) + '" data-v="' + esc(c.creada) + '"', 'btn-sm')] })));
}

// ------------------------------------------------------------ Licencia (bloque 4)
const LIC_TXT = { VIGENTE: ['verde', 'Vigente'], GRACIA: ['ambar', 'En gracia'], VENCIDA: ['rojo', 'Solo lectura'], PENDIENTE: ['ambar', 'Sin confirmar'] };
const LIC_MODO = { AUTO: 'Automática (según lo que te debe)', SIN_CARGO: 'Sin cargo (siempre vigente)', BAJA: 'Dada de baja' };
function chipLic(e) { const t = LIC_TXT[e] || ['', e]; return '<span class="chip ' + t[0] + '">' + t[1] + '</span>'; }

/** Banda fija arriba, en la copia del negocio, cuando la licencia no está al día. */
function pintarBandaLic() {
  const b = $('#banda-lic'); if (!b) return;
  const l = S.licencia, mostrar = l && (l.estado !== 'VIGENTE' || l.motivo === 'sin_conexion');
  b.classList.toggle('hidden', !mostrar);
  if (!mostrar) return;
  const ir = ' <button type="button" class="btn-link" data-act="cfgIr" data-s="licencia">Ver licencia</button>';
  let t;
  if (l.estado === 'VENCIDA') t = '<b>Solo lectura.</b> ' + (l.motivo === 'impago' ? 'La licencia está impaga.' : l.motivo === 'sin_conexion' ? 'Hace ' + l.sin_conexion + ' días que no se puede consultar la licencia.' : 'Falta un código de licencia válido.') +
    ' Podés ver y exportar todo, pero no cargar datos nuevos.';
  else if (l.estado === 'GRACIA') t = '<b>La licencia está impaga.</b> El ' + fecha(l.lectura_desde) + ' el sistema pasa a solo lectura.';
  else if (l.estado === 'PENDIENTE') t = '<b>' + (l.motivo === 'sin_codigo' ? 'Cargá tu código de licencia.' : l.motivo === 'codigo_invalido' ? 'El código de licencia no es válido.' : 'Todavía no se pudo confirmar la licencia.') + '</b> Si no, el ' + fecha(l.lectura_desde) + ' el sistema pasa a solo lectura.';
  else t = '<b>No se pudo consultar la licencia.</b> Si no se resuelve, el ' + fecha(l.aviso_corte) + ' el sistema pasa a solo lectura.';
  b.className = 'banda-lic ' + (l.estado === 'VENCIDA' ? 'rojo' : 'ambar');
  b.innerHTML = ico(l.estado === 'VENCIDA' ? 'lock' : 'warning') + '<span>' + t + (esPrincipal() ? ir : '') + '</span>';
}

/** Configuración de la copia del negocio: su código y el estado. Solo el principal. */
function cardLicencia() {
  const l = S.licencia || {};
  return '<section class="card"><h2>Licencia ' + chipLic(l.estado) + '</h2>' +
    (l.negocio ? '<p class="small">Licencia de <b>' + esc(l.negocio) + '</b>.' + (l.hasta && l.estado === 'VIGENTE' ? '' : '') + '</p>' : '') +
    (l.estado === 'GRACIA' ? '<p class="small">Hay una mensualidad impaga. El <b>' + fecha(l.lectura_desde) + '</b> el sistema pasa a solo lectura.</p>' : '') +
    (l.estado === 'VENCIDA' ? '<p class="small neg">En solo lectura: podés ver y exportar todo, pero no cargar datos nuevos. Cuando se regularice, tocá "Consultar ahora".</p>' : '') +
    '<form id="lic-form" class="form"><div class="campo"><label for="lic-cod">Código de licencia</label><input id="lic-cod" type="text" placeholder="SG-XXXX-XXXX-XXXX-XXXX" value="' + esc(l.codigo || '') + '" autocomplete="off" style="text-transform:uppercase"></div>' +
    (!l.url ? '<div class="campo"><label for="lic-url">Dirección para consultar la licencia</label><input id="lic-url" type="url" placeholder="https://script.google.com/…"><small>Te la pasa Sipymes junto con el código.</small></div>' : '') +
    '<div class="acciones">' + boton('licGuardar', 'Guardar y consultar', 'verified', '', 'btn-primary btn-sm') + (l.codigo ? boton('licConsultar', 'Consultar ahora', 'sync', '', 'btn-sm') : '') + '</div></form>' +
    '<p class="muted small" style="margin-top:8px">' + (l.consultado ? 'Última consulta: ' + esc(fecha(l.consultado.slice(0, 10)) + ' ' + l.consultado.slice(11, 16)) + '. ' : '') +
    'Se consulta sola una vez por día. Solo viaja el código: ningún dato de tu negocio sale de tu cuenta.' + (l.error ? '<br><span class="neg">Último error: ' + esc(l.error) + '</span>' : '') + '</p></section>';
}

/** Tu versión: tarjeta "Licencias de tus clientes" en Configuración. */
function pintarLicencias(r) {
  const el = $('#licencias-cfg'); if (!el) return;
  const conc = S.conceptos.filter(c => c.tipo === 'INGRESO');
  el.innerHTML = (r.lista.length ? tabla([{ t: 'Cliente' }, { t: 'Código', c: 'hm' }, { t: 'Estado' }, { t: 'Solo lectura desde', c: 'hm' }, { t: 'Última consulta', c: 'hm' }],
      r.lista.map(l => ({ c: ['<button class="link" data-act="entVer" data-c="VENTA" data-id="' + l.cliente_id + '">' + esc(l.nombre) + '</button><br><span class="muted small">' + esc(LIC_MODO[l.modo]) + '</span>',
        '<span class="mono small">' + esc(l.codigo) + '</span>', chipLic(l.estado), l.lectura_desde ? fecha(l.lectura_desde) : '—',
        l.ultima_consulta ? esc(fecha(l.ultima_consulta.slice(0, 10))) : '<span class="muted">Nunca</span>'] })))
      : '<p class="small">Ningún cliente tiene licencia todavía. Se la das desde su ficha.</p>') +
    '<div class="filtros" style="margin-top:10px"><div class="campo"><label for="lic-conc">Concepto de la licencia</label>' +
      selectHtml('lic-conc', conc.map(c => [c.id, c.nombre]), r.concepto_id, '', 'Todas las facturas del cliente') + '</div>' +
      '<div class="campo" style="align-self:end">' + boton('licConcGuardar', 'Guardar', 'save', '', 'btn-sm') + '</div></div>' +
    '<p class="muted small" style="margin-top:8px">Automática: la factura impaga más vieja de ese concepto le da un mes de uso; después tiene ' + r.gracia + ' días de gracia con aviso y queda en solo lectura (siempre puede ver y exportar). ' +
      'Si su copia no puede consultarte, sigue ' + r.sin_conexion + ' días con el último estado.</p>' +
    (r.url ? '<div class="campo" style="margin-top:8px"><label for="lic-url-tuya">Dirección de consulta (va sola en la copia para un cliente)</label><input id="lic-url-tuya" type="text" readonly value="' + esc(r.url) + '"></div>' : '');
}

/** Tu versión: la licencia en la ficha de un cliente. */
function pintarLicCliente(c, r) {
  const el = $('#lic-cli'); if (!el) return;
  const l = r.lista.find(x => x.cliente_id === c.id);
  if (!l) {
    el.innerHTML = '<h2>Licencia de Si-Gestión ' + boton('licGenerar', 'Darle licencia', 'key', ' data-id="' + c.id + '"', 'btn-sm') + '</h2>' +
      '<p class="muted small">No tiene. Al dársela se genera su código, que el negocio carga en Configuración → Licencia de su copia.</p>';
    return;
  }
  el.innerHTML = '<h2>Licencia de Si-Gestión ' + chipLic(l.estado) + '</h2>' +
    '<div class="campo"><label for="lic-cod-cli">Código</label><input id="lic-cod-cli" type="text" readonly value="' + esc(l.codigo) + '" class="mono"></div>' +
    '<div class="acciones">' + boton('licCopiar', 'Copiar código', 'content_copy', '', 'btn-sm') + boton('licGenerar', 'Cambiar código', 'autorenew', ' data-id="' + c.id + '" data-nuevo="1"', 'btn-sm') +
      boton('licQuitar', 'Quitar licencia', 'key_off', ' data-id="' + c.id + '"', 'btn-sm') + '</div>' +
    '<div class="filtros" style="margin-top:10px"><div class="campo"><label for="lic-modo">Modo</label>' + selectHtml('lic-modo', Object.keys(LIC_MODO).map(k => [k, LIC_MODO[k]]), l.modo) + '</div>' +
      '<div class="campo' + (l.modo === 'BAJA' ? '' : ' hidden') + '" id="c-lic-baja"><label for="lic-baja">Baja desde</label><input id="lic-baja" type="date" value="' + esc(l.baja || hoy()) + '"></div>' +
      '<div class="campo" style="align-self:end">' + boton('licModo', 'Guardar', 'save', ' data-id="' + c.id + '"', 'btn-sm') + '</div></div>' +
    '<p class="small" style="margin-top:8px">' + (l.estado === 'VIGENTE' ? (l.impago ? 'Tiene una factura impaga del ' + fecha(l.impago.fecha) + ': usa hasta el ' + fecha(l.hasta) + ' y queda en solo lectura el ' + fecha(l.lectura_desde) + '.' : 'Al día.') :
      l.estado === 'GRACIA' ? 'En gracia: queda en solo lectura el ' + fecha(l.lectura_desde) + '.' : 'En solo lectura desde el ' + fecha(l.lectura_desde) + '.') +
      ' Última consulta de su copia: ' + (l.ultima_consulta ? esc(fecha(l.ultima_consulta.slice(0, 10)) + ' ' + l.ultima_consulta.slice(11, 16)) : 'nunca') + '.</p>';
  $('#lic-modo').onchange = e => $('#c-lic-baja').classList.toggle('hidden', e.target.value !== 'BAJA');
}

/** Configuración → Registro de cambios. */
function pintarRegistro(r) {
  const el = $('#registro-cfg'); if (!el) return;
  const us = Array.from(new Set(r.filas.map(f => f.usuario))).sort();
  $('#rg-u').innerHTML = '<option value="">Todos</option>' + us.map(u => '<option>' + esc(u) + '</option>').join('');
  const pintar = () => {
    const q = $('#rg-q').value.trim().toLowerCase(), u = $('#rg-u').value;
    const f = r.filas.filter(x => (!u || x.usuario === u) && (!q || (x.usuario + ' ' + x.accion + ' ' + x.detalle + ' ' + x.referencia).toLowerCase().indexOf(q) >= 0));
    el.innerHTML = tabla([{ t: 'Fecha y hora' }, { t: 'Usuario', c: 'hm' }, { t: 'Qué hizo' }, { t: 'Detalle', c: 'hm' }],
      f.slice(0, 300).map(x => ({ c: ['<span class="nw">' + esc(fecha(x.fecha.slice(0, 10)) + ' ' + x.fecha.slice(11, 16)) + '</span>', esc(x.usuario), esc(x.accion) + (x.referencia ? ' <span class="chip">' + esc(x.referencia) + '</span>' : ''),
        '<span class="small">' + esc(x.detalle) + '</span>'] }))) +
      '<p class="muted small" style="margin-top:8px">' + (f.length > 300 ? 'Se muestran los 300 más recientes de ' + f.length + '. ' : '') + r.total + ' movimientos registrados en total. El registro completo va en "Descargar todos tus datos".</p>';
  };
  $('#rg-q').addEventListener('input', pintar); $('#rg-u').addEventListener('change', pintar);
  pintar();
}

/** Configuración → Versión y actualizaciones. */
function pintarSistema(r) {
  const el = $('#sistema-cfg'); if (!el) return;
  const fh = t => t ? esc(fecha(t.slice(0, 10)) + ' ' + t.slice(11)) : '';
  let h = '<section class="card"><h2>Servidor ' + (r.hay_nueva ? boton('sisActualizar', 'Actualizar a la ' + r.disponible, 'system_update', '', 'btn-primary btn-sm') : '') + '</h2>' +
    '<p class="small">Versión instalada: <b>' + esc(r.version) + '</b>' + (r.hay_nueva ? ' · <span class="chip ambar">Hay una nueva: ' + esc(r.disponible) + '</span>' : r.disponible ? ' · <span class="chip verde">Al día</span>' : '') + '</p>' +
    (r.aviso ? '<p class="muted small">' + esc(r.aviso) + '</p>' : '') +
    (r.ultima ? '<p class="muted small">Última actualización: ' + esc(r.ultima) + '</p>' : '') +
    (r.error ? '<p class="neg small">Último error: ' + esc(r.error) + '</p>' : '') +
    '<p class="muted small" style="margin-top:8px">' + (r.modo === 'CLIENTE' ? 'Se actualiza sola cada noche cuando Sipymes libera una versión nueva. Si querés, podés hacerlo ahora con el botón.' :
      'Actualiza el servidor de esta versión con el paquete publicado en tu Drive, sin copiar ni pegar código. Primero la demo; cuando la probaste, tu versión.') + '</p></section>';
  if (r.modo === 'COMPLETO') {
    const puedeLiberar = r.disponible && !r.hay_nueva && r.liberada !== r.version;
    h += '<section class="card"><h2>Clientes ' + (puedeLiberar ? boton('sisLiberar', 'Liberar la ' + r.version + ' a los clientes', 'rocket_launch', '', 'btn-sm') : '') + '</h2>' +
      '<p class="small">Versión liberada: <b>' + esc(r.liberada || 'ninguna todavía') + '</b>' + (r.liberada_fecha ? ' (' + fh(r.liberada_fecha) + ')' : '') + '</p>' +
      '<p class="muted small" style="margin-top:8px">Las copias de tus clientes bajan la versión liberada solas, esa misma noche. Se libera la que ya tenés instalada y probada en tu versión. Solo la reciben copias con un código de licencia válido.</p></section>';
  }
  el.innerHTML = h;
}

/** Tarjeta "Copia para un cliente" de Configuración. */
function pintarPlantilla(p) {
  const el = $('#plantilla-cfg'); if (!el) return;
  el.innerHTML = (p.id
    ? '<p class="small">Planilla modelo vacía, versión <b>' + esc(p.version) + '</b>' + (p.version !== p.version_actual ? ' <span class="chip ambar">Hay una versión más nueva: preparala de nuevo</span>' : '') +
      ' · <a href="' + esc(p.url) + '" target="_blank" rel="noopener">Abrirla</a></p>' +
      '<div class="campo" style="margin-top:10px"><label for="pl-link">Link para el cliente</label><input id="pl-link" type="text" readonly value="' + esc(p.copia_url) + '"></div>' +
      '<div class="acciones">' + boton('plantillaCopiar', 'Copiar link', 'link', '', 'btn-sm') + '</div>'
    : '<p class="small">Todavía no preparaste la planilla modelo.</p>') +
    '<p class="muted small" style="margin-top:8px">Arma en tu Drive una planilla vacía con la estructura de la última versión. No lleva ningún dato tuyo ni de la demo. ' +
    'El cliente abre el link con su cuenta de Google y le queda una copia propia, con el servidor adentro. Después sigue la <a href="guia.html" target="_blank" rel="noopener">guía de instalación</a>.</p>' +
    '<p class="muted small">El servidor de la planilla modelo lo pegás vos en Extensiones → Apps Script de la planilla modelo: Codigo.gs, Instalacion.gs de cliente (planilla \'ESTA\', modo CLIENTE) y appsscript.json. Cada vez que hay una versión nueva, actualizás ahí el Codigo.gs.</p>';
}

/** Tarjeta "Planilla MAESTRA" de Configuración. */
function pintarMaestra(m) {
  const el = $('#maestra-cfg'); if (!el) return;
  const r = m.resumen || {};
  el.innerHTML = '<p class="small">' + (m.ultimo ? 'Última actualización: <b>' + esc(fecha(m.ultimo.slice(0, 10)) + ' ' + m.ultimo.slice(11)) + '</b> · ' +
      (r.clientes || 0) + ' clientes, ' + (r.cuotas || 0) + ' cuotas, ' + (r.ventas || 0) + ' ventas' : 'Todavía no se actualizó.') +
    ' · <a href="' + esc(m.url) + '" target="_blank" rel="noopener">Abrir la MAESTRA</a></p>' +
    (m.error ? '<p class="neg small">' + esc(m.error) + '</p>' : '') +
    '<p class="muted small" style="margin-top:8px">Todos los días a las 7, Si-Gestión reescribe en la MAESTRA las hojas CLIENTES, CUOTAS y VENTAS (no las cargues a mano: se pisan). LICENCIAS y DESARROLLOS no se tocan. Para que una venta pase, su concepto tiene que tener una app asignada.</p>';
}

/** Tarjeta "App de gastos" de Configuración, según el estado del vínculo. */
function pintarGastos(e) {
  const el = $('#gastos-cfg');
  if (!el) return;
  const url = '<div class="campo"><label for="g-url">Dirección de tu app de gastos</label><input id="g-url" type="url" value="' + esc(e.url) +
    '" placeholder="https://script.google.com/macros/s/.../exec"><small>La misma URL que termina en /exec que usa tu app de gastos.</small></div>';
  const pend = e.pendientes ? '<p class="small" style="margin-top:10px"><span class="chip ambar">' + e.pendientes + '</span> retiro(s) sin resolver. ' + boton('gastosReintentar', 'Reintentar', 'sync', '', 'btn-sm') + '</p>' : '';
  if (e.estado === 'sin_vincular') {
    el.innerHTML = '<p class="small" style="margin-bottom:12px">Los retiros que hagas pasan solos a tu app de gastos como ingreso. Si-Gestión se conecta como un dispositivo más, que vos aprobás desde tu app de gastos.</p>' +
      '<div class="form">' + url + '<div class="modal-pie">' + boton('gastosVincular', 'Vincular', 'link', '', 'btn-primary') + '</div></div>' + pend;
  } else if (e.estado === 'pendiente') {
    el.innerHTML = '<p class="small"><span class="chip ambar">Esperando aprobación</span></p><ol class="pasos">' +
      '<li>Abrí tu app de gastos y andá a la administración de dispositivos.</li>' +
      '<li>Aprobá el dispositivo <b>Si-Gestión (Sipymes)</b>, código <b>' + esc(e.dispositivo) + '</b>.</li>' +
      '<li>Volvé acá y tocá "Ya lo aprobé".</li></ol>' +
      '<div class="acciones">' + boton('gastosActualizar', 'Ya lo aprobé', 'check', '', 'btn-primary') + boton('gastosDesvincular', 'Desvincular', 'link_off') + '</div>' + pend;
  } else if (e.estado === 'error') {
    el.innerHTML = '<p class="neg small" style="margin-bottom:12px">' + esc(e.mensaje) + '</p><div class="form">' + url +
      '<div class="modal-pie">' + boton('gastosDesvincular', 'Desvincular', 'link_off') + boton('gastosActualizar', 'Reintentar', 'sync') + boton('gastosVincular', 'Vincular de nuevo', 'link', '', 'btn-primary') + '</div></div>' + pend;
  } else {
    const cats = e.catalogos.categorias, subs = e.catalogos.subcategorias;
    const catSel = cats.find(c => c.nombre === e.categoria) || cats[0] || {};
    el.innerHTML = '<p class="small" style="margin-bottom:12px"><span class="chip verde">Vinculada</span> Dispositivo ' + esc(e.dispositivo) + '. Elegí con qué entran los retiros en tu app de gastos:</p>' +
      '<div class="form"><div class="campo"><label for="g-cat">Categoría (de ingreso)</label>' + selectHtml('g-cat', cats.map(c => [c.nombre, c.nombre]), catSel.nombre) + '</div>' +
      '<div class="campo"><label for="g-sub">Subcategoría</label><select id="g-sub"></select></div>' +
      '<div class="campo"><label for="g-medio">Medio de pago</label>' + selectHtml('g-medio', e.catalogos.medios.map(m => [m, m]), e.medio) + '</div>' +
      '<div class="modal-pie">' + boton('gastosDesvincular', 'Desvincular', 'link_off') + boton('gastosGuardar', 'Guardar', 'save', '', 'btn-primary') + '</div></div>' + pend;
    const subsDe = nom => { const c = cats.find(x => x.nombre === nom); return c ? subs.filter(x => x.categoria === c.id) : []; };
    const llenarSub = () => {
      const l = subsDe($('#g-cat').value);
      $('#g-sub').innerHTML = '<option value="">—</option>' + l.map(x => '<option' + (x.nombre === e.subcategoria ? ' selected' : '') + '>' + esc(x.nombre) + '</option>').join('');
    };
    $('#g-cat').addEventListener('change', llenarSub); llenarSub();
    if (!cats.length) el.querySelector('.form').insertAdjacentHTML('afterbegin', '<p class="neg small">Tu app de gastos no tiene categorías de ingreso activas. Creá una allá (por ejemplo "Sipymes") y tocá Reintentar.</p>');
  }
}

// ------------------------------------------------------------ Formularios

function formEntidad(circ, c) {
  c = c || {};
  const venta = circ === 'VENTA';
  const campos = [
    { n: 'nombre', label: 'Nombre o razón social', req: true, valor: c.nombre }, { n: 'cuit', label: 'CUIT', valor: c.cuit },
    { n: 'cond_iva', label: 'Condición frente al IVA', tipo: 'select', valor: c.cond_iva, opciones: [['', '—'], ['Monotributo', 'Monotributo'], ['Responsable Inscripto', 'Responsable Inscripto'], ['Exento', 'Exento'], ['Consumidor Final', 'Consumidor Final']] },
    { n: 'contacto', label: 'Persona de contacto', valor: c.contacto },
    { n: 'email', label: 'Email', tipo: 'email', valor: c.email }, { n: 'telefono', label: 'Teléfono', valor: c.telefono }];
  if (venta) campos.push({ n: 'dia_limite', label: 'Día límite de cobro', tipo: 'number', step: 1, min: 1, max: 31, valor: c.dia_limite, ayuda: 'Vacío: se usa el día general (' + (S.config.dia_limite_default || 10) + ').' });
  campos.push({ n: 'notas', label: 'Notas', tipo: 'textarea', valor: c.notas });
  if (c.id) campos.push({ n: 'activo', label: 'Estado', tipo: 'select', valor: c.activo === 'NO' ? 'NO' : 'SI', opciones: [['SI', 'Activo'], ['NO', 'Inactivo']] });
  abrirForm({ titulo: (c.id ? 'Editar ' : 'Nuevo ') + CIR[circ].ent, campos: campos, despues: false, ok: async v => {
    if (c.id) v.id = c.id;
    const g = await api(venta ? 'clientes.guardar' : 'proveedores.guardar', v);
    const lista = CIR[circ].ents(), i = lista.findIndex(x => x.id === g.id);
    if (i >= 0) lista[i] = g; else lista.push(g);
    toast((venta ? 'Cliente' : 'Proveedor') + ' guardado.', 'ok');
    ir(CIR[circ].vFicha, g.id);
  } });
}

/**
 * Nuevo comprobante. En compras (salvo notas de crédito), al registrarlo se pregunta si ya fue pagado:
 * si lo fue, se carga el pago en el mismo paso; si no, queda pendiente en Cuentas a pagar.
 */
// ------------------------------------------------------------ IVA y moneda (bloque 2)
function esRI() { return !!(S.config && S.config.responsable_inscripto === 'SI'); }
const TASAS = [['21', '21 %'], ['10.5', '10,5 %'], ['27', '27 %'], ['5', '5 %'], ['2.5', '2,5 %'], ['0', '0 %']];
const NETOS = [[21, 'neto_21', 'Neto gravado 21 %'], [10.5, 'neto_105', 'Neto gravado 10,5 %'], [27, 'neto_27', 'Neto gravado 27 %']];

/** Mismo cálculo que el servidor: líneas en la moneda original, pasadas a pesos una por una. */
function calcularComp(v) {
  const tc = v.moneda === 'USD' ? Number(v.tipo_cambio) || 0 : 1, ps = x => r2(x * tc);
  let neto = 0, iva = 0, otros = 0, orig, ivaOrig = 0;
  if (esRI() && v.modo === 'neto') {
    NETOS.forEach(([t, k]) => { const n = r2(v[k]), i = r2(n * t / 100); neto += ps(n); iva += ps(i); ivaOrig += i; });
    otros = ps(r2(v.no_gravado_exento)) + ps(r2(v.otros_tributos));
    orig = NETOS.reduce((a, [t, k]) => a + r2(v[k]) + r2(r2(v[k]) * t / 100), 0) + r2(v.no_gravado_exento) + r2(v.otros_tributos);
  } else if (esRI() && v.modo === 'total') {
    const tot = r2(v.importe), n = r2(tot / (1 + Number(v.tasa) / 100));
    neto = ps(n); iva = ps(r2(tot - n)); ivaOrig = r2(tot - n); orig = tot;
  } else { orig = r2(v.importe); return { total: ps(orig), iva: 0, orig: orig, ivaOrig: 0 }; }
  return { total: r2(neto + iva + otros), iva: r2(iva), orig: r2(orig), ivaOrig: r2(ivaOrig) };
}

/** Lo que viaja al servidor según el modo elegido. */
function payloadComp(v) {
  const d = Object.assign({}, v);
  if (esRI() && d.modo === 'neto') {
    d.alicuotas = NETOS.map(([t, k]) => ({ tasa: t, neto: Number(d[k]) || 0 })).filter(a => a.neto);
    delete d.importe; delete d.tasa;
  } else if (esRI() && d.modo === 'total') { /* importe + tasa */ }
  else { delete d.modo; delete d.tasa; delete d.no_gravado_exento; delete d.otros_tributos; }
  NETOS.forEach(([, k]) => delete d[k]);
  if (d.moneda !== 'USD') { delete d.tipo_cambio; d.moneda = 'ARS'; }
  return d;
}

// ------------------------------------------------------------ Importar desde ARCA (bloque 3)
// Se lee en el navegador el archivo que el usuario bajó de "Mis Comprobantes" (Excel o CSV): no se usa ninguna
// clave ni servicio externo. Las columnas se reconocen por su nombre, así sirve aunque ARCA traiga menos campos.

/** Lector mínimo de .xlsx: descomprime con el navegador y lee la primera hoja. Devuelve filas de celdas. */
async function leerXlsx(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('El archivo no es un Excel válido.');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const ent = {};
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const met = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    ent[dec.decode(u8.subarray(p + 46, p + 46 + ln))] = { met, tam, off };
    p += 46 + ln + le + lc;
  }
  async function archivo(nombre) {
    const e = ent[nombre]; if (!e) return null;
    const ini = e.off + 30 + dv.getUint16(e.off + 26, true) + dv.getUint16(e.off + 28, true);
    const datos = u8.subarray(ini, ini + e.tam);
    if (e.met === 0) return dec.decode(datos);
    if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador no puede leer Excel: bajá el archivo en CSV.');
    const st = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(st).text();
  }
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const comp = [];
  const sst = await archivo('xl/sharedStrings.xml');
  if (sst) xml(sst).querySelectorAll('si').forEach(si => comp.push(Array.from(si.getElementsByTagName('t')).map(t => t.textContent).join('')));
  const hoja = Object.keys(ent).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  if (!hoja) throw new Error('El Excel no tiene hojas.');
  const filas = [];
  xml(await archivo(hoja)).querySelectorAll('sheetData > row').forEach(r => {
    const fila = [];
    r.querySelectorAll('c').forEach(c => {
      const ref = c.getAttribute('r') || '', letras = ref.replace(/\d/g, '');
      let col = 0; for (const ch of letras) col = col * 26 + ch.charCodeAt(0) - 64;
      const t = c.getAttribute('t'), v = c.querySelector('v'), is = c.querySelector('is');
      let val = v ? v.textContent : (is ? is.textContent : '');
      if (t === 's') val = comp[Number(val)] || '';
      else if (t !== 'str' && t !== 'inlineStr' && val !== '' && !isNaN(Number(val))) val = Number(val);
      fila[(col || fila.length + 1) - 1] = val;
    });
    filas.push(fila);
  });
  return filas;
}

function leerCsv(txt) {
  txt = txt.replace(/^﻿/, '');
  const prim = txt.split(/\r?\n/).find(l => /fecha/i.test(l)) || txt.split(/\r?\n/)[0];
  const sep = (prim.match(/;/g) || []).length > (prim.match(/,/g) || []).length ? ';' : ',';
  const filas = []; let fila = [], campo = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else q = false; } else campo += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { fila.push(campo); campo = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else campo += ch;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

const normCab = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[.:]/g, '').replace(/\s+/g, ' ').trim();
function numArca(v) {
  if (typeof v === 'number') return v;
  let x = String(v || '').replace(/[^\d,.\-]/g, '');
  if (!x) return 0;
  if (x.indexOf(',') >= 0) x = x.replace(/\./g, '').replace(',', '.');
  return Number(x) || 0;
}
function fechaArca(v) {
  if (typeof v === 'number' && v > 20000) { const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000); return d.toISOString().slice(0, 10); }
  const t = String(v || '').trim();
  let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
  return '';
}

/** Convierte las filas del archivo en comprobantes. Devuelve { circuito, filas, faltan }. */
function interpretarArca(tabla, circPedido) {
  const iCab = tabla.findIndex(f => f && f.some(c => normCab(c) === 'fecha') && f.some(c => normCab(c) === 'tipo'));
  if (iCab < 0) throw new Error('No encuentro los encabezados de "Mis Comprobantes" (Fecha, Tipo, …). ¿Es el archivo correcto?');
  const cab = tabla[iCab].map(normCab), col = n => cab.indexOf(n);
  const titulo = normCab((tabla[0] || [])[0]);
  const recibidos = col('denominacion emisor') >= 0 || col('nro doc emisor') >= 0 || /recibidos/.test(titulo);
  const circuito = recibidos ? 'COMPRA' : (col('denominacion receptor') >= 0 || /emitidos/.test(titulo) ? 'VENTA' : circPedido);
  const lado = circuito === 'COMPRA' ? 'emisor' : 'receptor';
  const req = { 'fecha': 'Fecha', 'tipo': 'Tipo', 'punto de venta': 'Punto de Venta', 'numero desde': 'Número Desde', 'imp total': 'Imp. Total' };
  const faltan = Object.keys(req).filter(k => col(k) < 0 && !(k === 'numero desde' && col('numero') >= 0)).map(k => req[k]);
  if (faltan.length) throw new Error('Al archivo le faltan estas columnas: ' + faltan.join(', ') + '. Volvé a bajarlo de ARCA incluyéndolas.');
  const tasas = [['0', 0], ['2,5', 2.5], ['5', 5], ['10,5', 10.5], ['21', 21], ['27', 27]];
  const filas = [];
  tabla.slice(iCab + 1).forEach(f => {
    if (!f || !f.some(c => c !== '' && c !== undefined && c !== null)) return;
    const g = n => { const i = col(n); return i >= 0 ? f[i] : ''; };
    const tipoTxt = String(g('tipo') || '').trim();
    if (!tipoTxt && !g('imp total')) return;
    const mon = String(g('moneda') || '$').trim().toUpperCase();
    const moneda = ['$', 'PES', 'ARS', ''].indexOf(mon) >= 0 ? 'ARS' : (['USD', 'DOL', 'U$S', 'US$'].indexOf(mon) >= 0 ? 'USD' : mon);
    const doc = String(g('nro doc ' + lado) || '').trim();
    filas.push({
      codigo: (tipoTxt.match(/^\d+/) || [''])[0], tipo_txt: tipoTxt,
      tipo: /cr[eé]dito/i.test(tipoTxt) ? 'NC' : (/d[eé]bito/i.test(tipoTxt) ? 'ND' : 'FAC'),
      fecha: fechaArca(g('fecha')), pv: numArca(g('punto de venta')), nro: numArca(g('numero desde') || g('numero')), nro_hasta: numArca(g('numero hasta')),
      cae: String(g('cod autorizacion') || '').trim(), doc_tipo: String(g('tipo doc ' + lado) || '').trim(), doc_nro: /\d/.test(doc) ? doc : '',
      nombre: String(g('denominacion ' + lado) || '').trim(),
      moneda: moneda, tipo_cambio: moneda === 'ARS' ? 1 : numArca(g('tipo cambio')),
      alicuotas: tasas.map(([t, n]) => ({ tasa: n, neto: numArca(g('neto grav iva ' + t + '%')), iva: numArca(g('iva ' + t + '%')) })).filter(a => a.neto || a.iva),
      no_gravado_exento: numArca(g('neto no gravado')) + numArca(g('op exentas')), otros_tributos: numArca(g('otros tributos')),
      total: numArca(g('imp total'))
    });
  });
  if (!filas.length) throw new Error('El archivo no tiene comprobantes.');
  return { circuito, filas };
}

function importarArca(circ) {
  const ent = c => c === 'COMPRA' ? 'proveedor' : 'cliente';
  abrirModal('<h2>Importar de ARCA</h2>' +
    '<p class="small">Traé los comprobantes ' + (circ === 'COMPRA' ? 'recibidos' : 'emitidos') + ' desde el archivo de <b>Mis Comprobantes</b> y elegí cuáles registrar. No se usa tu clave fiscal: solo el archivo.</p>' +
    '<ol class="pasos small"><li>En ARCA entrá a <b>Mis Comprobantes</b> → <b>' + (circ === 'COMPRA' ? 'Recibidos' : 'Emitidos') + '</b> y elegí las fechas.</li>' +
    '<li>Descargá el resultado en <b>Excel</b> o <b>CSV</b>. Podés quitar columnas: las mínimas son Fecha, Tipo, Punto de Venta, Número Desde e Imp. Total.</li>' +
    '<li>Elegí el archivo acá. Lo que ya importaste antes se reconoce y no se duplica.</li></ol>' +
    '<div class="campo"><label for="arca-archivo">Archivo de Mis Comprobantes</label><input id="arca-archivo" type="file" accept=".xlsx,.csv,.txt"></div>' +
    '<div id="arca-pend"></div>' +
    '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cancelar</button></div>');
  api('arca.sinIdentificar', { circuito: circ }).then(r => {
    const n = r.lista.length, box = $('#arca-pend');
    if (!n || !box) return;
    box.innerHTML = '<p class="small" style="margin-top:6px">' + ico('person_search') + ' Tenés <b>' + n + ' ' + palabraArca(circ, n) + '</b> de ' + (circ === 'COMPRA' ? 'proveedores' : 'clientes') +
      ' sin identificar. <button type="button" class="btn-link" id="arca-ir-asignar">Asignarlas ahora</button></p>';
    $('#arca-ir-asignar').onclick = () => asignarArcaPend(circ);
  }).catch(() => {});
  $('#arca-archivo').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      cargando(true);
      const tabla = /\.xlsx$/i.test(f.name) ? await leerXlsx(await f.arrayBuffer()) : leerCsv(await f.text());
      const r = interpretarArca(tabla, circ);
      const cruzado = r.circuito !== circ;
      if (cruzado) {
        cargando(false);
        const seguir = await confirmarCruceArca(circ, r.circuito, f.name);
        cargando(true);
        if (!seguir) return importarArca(circ);
      }
      const an = await api('arca.analizar', { circuito: r.circuito, filas: r.filas });
      revisarArca(r.circuito, r.filas, an, cruzado);
    } catch (err) { toast(err.message, 'error'); if (e.target) e.target.value = ''; } finally { cargando(false); }
  });
}

/** "venta"/"ventas"/"compra"/"compras" según el circuito y la cantidad. */
function palabraArca(circ, n) { return (circ === 'COMPRA' ? 'compra' : 'venta') + (n === 1 ? '' : 's'); }

/** El archivo no corresponde a la pantalla: se frena con un cartel bien visible y hay que confirmarlo a propósito. */
function confirmarCruceArca(pantalla, archivo, nombre) {
  const es = archivo === 'VENTA' ? 'VENTAS' : 'COMPRAS', estoy = pantalla === 'VENTA' ? 'Ventas' : 'Compras';
  const tipo = archivo === 'VENTA' ? 'emitidos' : 'recibidos';
  return new Promise(res => {
    abrirModal('<div class="cruce alerta">' +
      '<div class="cruce-ico">' + ico('sync_problem') + '</div>' +
      '<h2>Este archivo es de ' + es + '</h2>' +
      '<p>Estás en <b>' + estoy + '</b>, pero <b>' + esc(nombre) + '</b> es de comprobantes <b>' + tipo + '</b> de ARCA.</p>' +
      '<div class="cruce-flecha"><span class="chip">Pantalla: ' + estoy + '</span>' + ico('arrow_forward') + '<span class="chip rojo">Archivo: ' + es + '</span></div>' +
      '<p class="small">Si seguís, los comprobantes se cargan como <b>' + es.toLowerCase() + '</b> (no como ' + estoy.toLowerCase() + ') y van a aparecer en ' +
        (archivo === 'VENTA' ? 'Ventas y en Cuentas a cobrar' : 'Compras y en Cuentas a pagar') + '. Si te equivocaste de archivo, elegí otro.</p>' +
      '<label class="check cruce-ok"><input type="checkbox" id="cruce-entiendo"><span>Entiendo: quiero cargar <b>' + es.toLowerCase() + '</b> desde ' + estoy + '.</span></label>' +
      '</div>' +
      '<div class="modal-pie"><button type="button" class="btn btn-danger" id="cruce-si" disabled>Cargar como ' + es.toLowerCase() + '</button>' +
      '<button type="button" class="btn btn-primary" id="cruce-no">Elegir otro archivo</button></div>');
    $('#cruce-entiendo').onchange = e => { $('#cruce-si').disabled = !e.target.checked; };
    $('#cruce-no').onclick = () => res(false);
    $('#cruce-si').onclick = () => res(true);
  });
}

const ESTADO_ARCA = { NUEVO: ['verde', 'Nuevo'], YA_IMPORTADO: ['', 'Ya importado'], POSIBLE_DUPLICADO: ['ambar', '¿Duplicado?'], ERROR: ['rojo', 'Error'] };

function revisarArca(circ, filas, an, cambio) {
  const compra = circ === 'COMPRA', conc = optConceptos(compra ? 'GASTO' : 'INGRESO');
  const selConc = (id, v) => '<select ' + id + '><option value="">Elegí…</option>' + conc.map(o => '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const nuevos = an.filter(a => a.estado === 'NUEVO').length;
  const filasHtml = an.map(a => {
    const f = filas[a.i], est = ESTADO_ARCA[a.estado], usable = a.estado === 'NUEVO' || a.estado === 'POSIBLE_DUPLICADO';
    return { c: [
      '<input type="checkbox" class="arca-tilde" data-i="' + a.i + '"' + (a.estado === 'NUEVO' ? ' checked' : '') + (usable ? '' : ' disabled') + '>',
      '<span class="nw">' + fecha(f.fecha) + '</span>',
      esc(f.tipo_txt.replace(/^\d+\s*-\s*/, '')) + '<br><span class="muted small">' + ('0000' + f.pv).slice(-5) + '-' + ('0000000' + f.nro).slice(-8) + '</span>',
      esc(a.entidad || '') + (a.entidad_nueva ? ' <span class="chip azul">Se crea</span>' : ''),
      usable ? selConc('class="arca-conc" data-i="' + a.i + '"', a.concepto_id) : '',
      plata(a.importe || 0) + (f.moneda === 'USD' ? '<br><span class="muted small">US$ ' + f.total.toLocaleString('es-AR', { minimumFractionDigits: 2 }) + '</span>' : ''),
      '<span class="chip ' + est[0] + '">' + est[1] + '</span>' + (a.con_iva ? ' <span class="chip">IVA</span>' : '') +
        (a.error || a.aviso ? '<br><span class="muted small">' + esc(a.error || a.aviso) + '</span>' : '')] };
  });
  abrirModal('<h2>Revisá las ' + (compra ? 'compras' : 'ventas') + ' antes de importar</h2>' +
    (cambio ? '<div class="banda-cruce">' + ico('sync_problem') + '<div><b>Estás cargando ' + (compra ? 'COMPRAS desde la pantalla de Ventas' : 'VENTAS desde la pantalla de Compras') + '.</b><br>' +
      'Van a quedar en ' + (compra ? 'Compras y Cuentas a pagar' : 'Ventas y Cuentas a cobrar') + '.</div></div>' : '') +
    '<p class="muted small" style="margin-bottom:10px">' + an.length + ' comprobantes en el archivo · ' + nuevos + ' nuevos. Los que ya importaste no se pueden volver a cargar; los marcados "¿Duplicado?" se parecen a uno cargado a mano y vienen destildados.</p>' +
    '<div class="filtros"><div class="campo"><label>Concepto para los tildados sin concepto</label>' + selConc('id="arca-conc-todos"', '') + '</div>' +
    '<div class="campo"><label for="arca-pago">Al importar, quedan</label><select id="arca-pago"><option value="">Pendientes de ' + (compra ? 'pago' : 'cobro') + '</option>' +
      optCuentas().map(o => '<option value="' + o[0] + '">' + (compra ? 'Pagados' : 'Cobrados') + ' con ' + esc(o[1]) + '</option>').join('') + '</select></div></div>' +
    tabla([{ t: '' }, { t: 'Fecha' }, { t: 'Comprobante' }, { t: compra ? 'Proveedor' : 'Cliente' }, { t: 'Concepto' }, { t: 'Total', c: 'num' }, { t: 'Estado' }], filasHtml) +
    '<p class="muted small" style="margin-top:8px">Los ' + (compra ? 'proveedores' : 'clientes') + ' marcados "Se crea" se dan de alta con el nombre y el CUIT del archivo. "Pagados/Cobrados" registra el ' + (compra ? 'pago' : 'cobro') + ' de cada uno en su fecha (no aplica a notas de crédito).</p>' +
    '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cancelar</button><button type="button" class="btn btn-primary" id="arca-ok">Importar</button></div>', true);
  if (cambio) $('#arca-ok').className = 'btn btn-danger';
  const contar = () => { const n = document.querySelectorAll('.arca-tilde:checked').length; $('#arca-ok').textContent = 'Importar ' + n + ' ' + palabraArca(circ, n); $('#arca-ok').disabled = !n; };
  document.querySelectorAll('.arca-tilde').forEach(t => t.addEventListener('change', contar));
  $('#arca-conc-todos').addEventListener('change', e => document.querySelectorAll('.arca-conc').forEach(s => { if (!s.value && e.target.value) s.value = e.target.value; }));
  contar();
  $('#arca-ok').onclick = async () => {
    const sel = Array.from(document.querySelectorAll('.arca-tilde:checked')).map(t => Number(t.dataset.i));
    const conc = {}; document.querySelectorAll('.arca-conc').forEach(s => { conc[s.dataset.i] = s.value || $('#arca-conc-todos').value; });
    const sinConc = sel.filter(i => !conc[i]);
    if (sinConc.length) return toast('Elegí el concepto de ' + sinConc.length + ' comprobante' + (sinConc.length === 1 ? '' : 's') + ' (podés usar "Concepto para los tildados").', 'error');
    try {
      $('#arca-ok').disabled = true;
      const r = await api('arca.importar', { circuito: circ, pago_cuenta_id: $('#arca-pago').value,
        filas: sel.map(i => Object.assign({}, filas[i], { incluir: true, concepto_id: conc[i] })) });
      cerrarModal();
      toast('Importadas ' + r.importados + ' ' + palabraArca(circ, r.importados) + (r.nuevos ? ' y ' + r.nuevos + ' ' + (compra ? 'proveedor' : 'cliente') + (r.nuevos === 1 ? ' nuevo' : (compra ? 'es' : 's') + ' nuevos') : '') + '.' +
        (cambio ? ' Quedaron en ' + (compra ? 'Compras' : 'Ventas') + '.' : '') +
        (r.errores.length ? ' Con error: ' + r.errores.join(' · ') : ''), r.errores.length ? 'error' : 'ok');
      await cargarMaestros();
      if (cambio) await ir(compra ? 'compras' : 'ventas'); else await recargar();
      if (r.sin_identificar > 0 && r.aviso !== 'agrupar') avisoSinIdArca(circ, r.sin_identificar);
    } catch (err) { toast(err.message, 'error'); $('#arca-ok').disabled = false; }
  };
}

/** Después de importar: hay comprobantes que ARCA trajo sin cliente/proveedor. */
function avisoSinIdArca(circ, n) {
  const compra = circ === 'COMPRA', quien = compra ? 'proveedor' : 'cliente', generico = compra ? 'Proveedor sin identificar' : 'Cliente sin identificar';
  abrirModal('<div class="cruce">' + '<div class="cruce-ico info">' + ico('person_search') + '</div>' +
    '<h2>' + n + ' ' + palabraArca(circ, n) + ' sin ' + quien + '</h2>' +
    '<p>Tenés <b>' + n + ' ' + palabraArca(circ, n) + '</b> ingresada' + (n === 1 ? '' : 's') + ' de ' + (compra ? 'proveedores' : 'clientes') + ' sin identificar (ARCA las trae sin ' + (compra ? 'emisor' : 'destinatario') + '). ' +
    '¿Querés asignarle' + (n === 1 ? '' : 's') + ' el ' + quien + ' ahora?</p></div>' +
    '<div class="modal-pie col">' +
      '<button type="button" class="btn btn-primary" id="sid-si">Sí, asignar ahora</button>' +
      '<button type="button" class="btn" id="sid-luego">Avisarme después</button>' +
      '<button type="button" class="btn" id="sid-no">No, dejarlas en "' + generico + '" y no volver a preguntar</button></div>');
  $('#sid-si').onclick = () => asignarArcaPend(circ);
  $('#sid-luego').onclick = () => { cerrarModal(); toast('Te vuelvo a avisar en la próxima importación.', 'ok'); };
  $('#sid-no').onclick = async () => {
    try { await api('arca.aviso', { circuito: circ, valor: 'agrupar' }); cerrarModal();
      toast('Listo, quedan en "' + generico + '". Si cambiás de idea: "Importar de ARCA" → "Asignarlas ahora".', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  };
}

/** Lista para asignar el cliente/proveedor real a lo que quedó sin identificar. Lo que se deja en blanco sigue igual. */
async function asignarArcaPend(circ) {
  const compra = circ === 'COMPRA', quien = compra ? 'proveedor' : 'cliente';
  let r;
  try { cargando(true); r = await api('arca.sinIdentificar', { circuito: circ }); } catch (err) { return toast(err.message, 'error'); } finally { cargando(false); }
  if (!r.lista.length) { cerrarModal(); return toast('No hay ' + palabraArca(circ, 2) + ' sin identificar.', 'ok'); }
  const genericos = ['cliente sin identificar', 'proveedor sin identificar', 'consumidor final'];
  const ents = ((compra ? S.proveedores : S.clientes) || []).filter(e => !(genericos.indexOf(String(e.nombre).toLowerCase()) >= 0 && !String(e.cuit || '').replace(/\D/g, '').replace(/^0+$/, '')));
  const porNombre = {}; ents.forEach(e => { porNombre[String(e.nombre).trim().toLowerCase()] = e; });
  const filas = r.lista.map(c => ({ c: [
    '<input type="checkbox" class="sid-tilde" data-id="' + c.id + '">',
    '<span class="nw">' + fecha(c.fecha) + '</span>',
    esc(c.nro_factura_real ? c.nro_factura_real.split(' · ')[0] : c.id),
    plata(c.importe),
    '<input type="text" class="sid-nom" data-id="' + c.id + '" list="sid-ents" placeholder="Escribí o elegí…" autocomplete="off"><span class="sid-chip" data-id="' + c.id + '"></span>',
    '<input type="text" class="sid-cuit" data-id="' + c.id + '" placeholder="Solo si es nuevo" inputmode="numeric">'] }));
  abrirModal('<h2>Asignar ' + quien + ' a ' + palabraArca(circ, 2) + ' sin identificar</h2>' +
    '<p class="muted small" style="margin-bottom:10px">' + r.lista.length + ' ' + palabraArca(circ, r.lista.length) + ' importada' + (r.lista.length === 1 ? '' : 's') + ' de ARCA sin ' + quien + '. ' +
      'Escribí el nombre: si ya existe lo elegís de la lista; si no, se da de alta (con el CUIT, si lo ponés). Las que dejes en blanco siguen sin identificar. ' +
      'El ' + (compra ? 'pago' : 'cobro') + ' registrado al importar pasa con cada una.</p>' +
    '<datalist id="sid-ents">' + ents.map(e => '<option value="' + esc(e.nombre) + '">').join('') + '</datalist>' +
    '<div class="filtros"><div class="campo"><label for="sid-todos">' + (compra ? 'Proveedor' : 'Cliente') + ' para los tildados</label><input type="text" id="sid-todos" list="sid-ents" autocomplete="off"></div>' +
      '<div class="campo" style="align-self:end"><button type="button" class="btn" id="sid-aplicar">Aplicar a los tildados</button></div></div>' +
    tabla([{ t: '<input type="checkbox" id="sid-todos-tilde" title="Tildar todos">' }, { t: 'Fecha' }, { t: 'Comprobante' }, { t: 'Total', c: 'num' }, { t: compra ? 'Proveedor' : 'Cliente' }, { t: 'CUIT' }], filas) +
    (r.aviso === 'agrupar' ? '<p class="muted small" style="margin-top:8px">Elegiste no recibir el aviso al importar. <button type="button" class="btn-link" id="sid-reactivar">Volver a avisarme</button></p>' : '') +
    '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cerrar</button><button type="button" class="btn btn-primary" id="sid-ok" disabled>Guardar</button></div>', true);
  const marcar = inp => {
    const v = inp.value.trim(), e = porNombre[v.toLowerCase()], chip = document.querySelector('.sid-chip[data-id="' + inp.dataset.id + '"]');
    chip.innerHTML = v ? (e ? '' : ' <span class="chip azul">Se crea</span>') : '';
    document.querySelector('.sid-cuit[data-id="' + inp.dataset.id + '"]').disabled = !!e;
    const n = Array.from(document.querySelectorAll('.sid-nom')).filter(x => x.value.trim()).length;
    $('#sid-ok').disabled = !n; $('#sid-ok').textContent = n ? 'Guardar ' + n + ' ' + palabraArca(circ, n) : 'Guardar';
  };
  document.querySelectorAll('.sid-nom').forEach(i => i.addEventListener('input', () => marcar(i)));
  $('#sid-todos-tilde').onchange = e => document.querySelectorAll('.sid-tilde').forEach(t => { t.checked = e.target.checked; });
  $('#sid-aplicar').onclick = () => {
    const v = $('#sid-todos').value.trim(), t = document.querySelectorAll('.sid-tilde:checked');
    if (!v) return toast('Escribí el ' + quien + ' para los tildados.', 'error');
    if (!t.length) return toast('Tildá las ' + palabraArca(circ, 2) + ' a las que querés asignarlo.', 'error');
    t.forEach(x => { const i = document.querySelector('.sid-nom[data-id="' + x.dataset.id + '"]'); i.value = v; marcar(i); });
  };
  if ($('#sid-reactivar')) $('#sid-reactivar').onclick = async () => {
    try { await api('arca.aviso', { circuito: circ, valor: '' }); $('#sid-reactivar').parentNode.remove(); toast('Te vuelvo a avisar al importar.', 'ok'); } catch (err) { toast(err.message, 'error'); }
  };
  $('#sid-ok').onclick = async () => {
    const asig = Array.from(document.querySelectorAll('.sid-nom')).filter(i => i.value.trim()).map(i => {
      const e = porNombre[i.value.trim().toLowerCase()];
      return e ? { comprobante_id: i.dataset.id, entidad_id: e.id }
        : { comprobante_id: i.dataset.id, nombre: i.value.trim(), cuit: document.querySelector('.sid-cuit[data-id="' + i.dataset.id + '"]').value.trim() };
    });
    try {
      $('#sid-ok').disabled = true;
      const x = await api('arca.asignar', { circuito: circ, asignaciones: asig });
      cerrarModal();
      toast('Asignadas ' + x.asignados + ' ' + palabraArca(circ, x.asignados) + (x.nuevos ? ' (' + x.nuevos + ' ' + quien + (x.nuevos === 1 ? '' : 'es') + ' nuevo' + (x.nuevos === 1 ? '' : 's') + ')' : '') + '.' +
        (x.pendientes ? ' Quedan ' + x.pendientes + ' sin identificar.' : ''), 'ok');
      await cargarMaestros(); await recargar();
    } catch (err) { toast(err.message, 'error'); $('#sid-ok').disabled = false; }
  };
}

/** Bloque de importes del comprobante: filas editables (lo que se carga) y, abajo, IVA y total calculados. */
function grillaHtml() {
  const fila = (n, l) => '<div class="g-fila" id="g-' + n + '"><label for="f-' + n + '">' + l + '</label>' +
    '<input id="f-' + n + '" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00"><span class="g-num g-ars" data-p="' + n + '"></span></div>';
  const ri = esRI();
  return '<div class="campo grilla" id="c-grilla"><div class="g-fila g-cab" id="g-cab"><span></span><span class="g-num" id="g-cab-mo">Pesos</span><span class="g-num g-ars">Pesos</span></div>' +
    (ri ? NETOS.map(([, k, l]) => fila(k, l)).join('') + fila('no_gravado_exento', 'No gravado o exento') + fila('otros_tributos', GRILLA_OTROS) : '') +
    fila('importe', 'Importe total') + '<div class="g-calc" id="g-calc"></div></div>';
}
let GRILLA_OTROS = 'Otros tributos';

function formComprobante(circ, entidadId) {
  const C = CIR[circ];
  if (!optEnt(circ).length) return toast('Primero cargá un ' + C.ent + '.', 'error');
  if (!optConceptos(C.conceptoTipo).length) return toast('Primero creá un concepto de ' + (circ === 'VENTA' ? 'ingreso' : 'gasto') + ' en Configuración.', 'error');
  const compra = circ === 'COMPRA';
  GRILLA_OTROS = compra ? 'Percepciones y retenciones' : 'Otros tributos';
  const campos = [
    { n: 'tipo', label: 'Tipo', tipo: 'select', opciones: Object.keys(C.tipos).map(k => [k, C.tipos[k]]) },
    { n: 'entidad_id', label: C.Ent, tipo: 'select', opciones: optEnt(circ), valor: entidadId, req: true },
    { n: 'concepto_id', label: 'Concepto', tipo: 'select', opciones: optConceptos(C.conceptoTipo), req: true },
    { n: 'fecha', label: 'Fecha', tipo: 'date', valor: hoy(), req: true },
    { n: 'moneda', label: 'Moneda', tipo: 'select', opciones: [['ARS', 'Pesos'], ['USD', 'Dólares']], valor: 'ARS' },
    { n: 'tipo_cambio', label: 'Tipo de cambio', tipo: 'number', step: 'any', min: 0.0001, ayuda: 'El del comprobante. Todo se registra en pesos y queda anotado el importe en dólares.' }]
    .concat(esRI() ? [
      { n: 'modo', label: 'Cómo lo cargás', tipo: 'select', valor: 'neto', opciones: [['neto', 'Por neto (discrimina IVA)'], ['total', 'Total con IVA incluido'], ['sin', compra ? 'Sin IVA (factura C, monotributista, recibo)' : 'Sin discriminar IVA']] }]
      .concat(NETOS.map(([, k, l]) => ({ n: k, label: l, tipo: 'number', grilla: true })))
      .concat([{ n: 'no_gravado_exento', label: 'No gravado o exento', tipo: 'number', grilla: true },
        { n: 'otros_tributos', label: compra ? 'Percepciones y retenciones' : 'Otros tributos', tipo: 'number', grilla: true },
        { n: 'tasa', label: 'Alícuota de IVA', tipo: 'select', opciones: TASAS, valor: '21' }]) : [])
    .concat([
    { n: 'importe', label: 'Importe total', tipo: 'number', grilla: true },
    { n: 'detalle', label: 'Detalle' },
    { n: 'vencimiento', label: compra ? 'Vence el' : 'Fecha límite de cobro', tipo: 'date', valor: compra ? hoy() : '',
      ayuda: compra ? 'Fecha en que hay que pagarlo. Se usa para los avisos en Inicio.' : 'Vacío: se calcula con el día límite del cliente.' },
    { n: 'aplica_a', label: 'Aplicar a', tipo: 'select', opciones: [['', 'No aplicar (queda a cuenta)']] },
    { n: 'nro_factura_real', label: C.nroLargo }]);
  let datos = null;

  function paso1() {
    abrirModal('<h2>Nuevo comprobante de ' + (compra ? 'compra' : 'venta') + '</h2><p class="muted small" style="margin-bottom:12px">' +
      (compra ? 'Solo gastos de ' + esc(S.config.empresa || 'la empresa') + '. El número interno lo asigna el sistema.' : 'Comprobante interno, sin efecto fiscal. El número lo asigna el sistema.') + '</p>' +
      '<form id="form" class="form">' + campos.map(c => c.n === 'detalle' ? grillaHtml() + campoHtml(c) : c.grilla ? '' : campoHtml(c)).join('') +
      '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cancelar</button><button type="submit" class="btn btn-primary">' + (compra ? 'Continuar' : 'Emitir') + '</button></div></form>');
    if (datos) campos.forEach(c => { if (datos[c.n] !== undefined && c.n !== 'aplica_a') $('#f-' + c.n).value = datos[c.n]; });
    const tipo = $('#f-tipo'), ent = $('#f-entidad_id'), fec = $('#f-fecha'), ven = $('#f-vencimiento');
    // Importes al estilo de un sistema de gestión: columna M.O. (lo que se carga) y, si es en dólares, columna en pesos.
    function montos() {
      const v = valores(campos), ri = esRI(), modo = ri ? v.modo : '';
      const usd = v.moneda === 'USD', porNeto = modo === 'neto', porTotal = modo === 'total';
      const tc = usd ? Number(v.tipo_cambio) || 0 : 1, ps = x => r2(r2(x) * tc);
      const mo = x => usd ? 'US$ ' + r2(x).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : plata(r2(x));
      $('#c-tipo_cambio').classList.toggle('hidden', !usd); $('#f-tipo_cambio').required = usd;
      if ($('#c-tasa')) $('#c-tasa').classList.toggle('hidden', !porTotal);
      const g = $('#c-grilla');
      g.classList.toggle('con-ars', usd);
      $('#g-cab-mo').textContent = usd ? 'Dólares (M.O.)' : 'Pesos';
      NETOS.map(([, k]) => k).concat(['no_gravado_exento', 'otros_tributos']).forEach(k => { const f = $('#g-' + k); if (f) f.classList.toggle('hidden', !porNeto); });
      $('#g-importe').classList.toggle('hidden', porNeto);
      $('#f-importe').required = !porNeto; $('#f-importe').min = porNeto ? 0 : 0.01;
      $('#g-importe label').textContent = porTotal ? 'Total con IVA incluido' : 'Importe total';
      g.querySelectorAll('[data-p]').forEach(el => { el.textContent = usd ? plata(ps(v[el.dataset.p])) : ''; });
      // Filas calculadas (no editables)
      const c = calcularComp(v), filas = [];
      if (porNeto) {
        NETOS.forEach(([t, k, l]) => { const n = r2(v[k]); if (n) { const i = r2(n * t / 100); filas.push(['IVA ' + l.replace('Neto gravado ', ''), i, ps(i)]); } });
        if (!filas.length) filas.push(['IVA', 0, 0]);
      } else if (porTotal) {
        const tot = r2(v.importe), n = r2(tot / (1 + Number(v.tasa) / 100));
        filas.push(['Neto gravado', n, ps(n)], ['IVA ' + String(v.tasa).replace('.', ',') + ' %', r2(tot - n), ps(r2(tot - n))]);
      }
      const verTotal = porNeto || porTotal || usd;
      $('#g-cab').classList.toggle('hidden', !verTotal);
      $('#g-calc').classList.toggle('hidden', !verTotal);
      $('#g-calc').innerHTML = filas.map(f => '<div class="g-fila g-ro"><span>' + f[0] + '</span><span class="g-num">' + mo(f[1]) + '</span><span class="g-num g-ars">' + plata(f[2]) + '</span></div>').join('') +
        '<div class="g-fila g-ro g-total"><span>Total</span><span class="g-num">' + mo(c.orig) + '</span><span class="g-num g-ars">' + plata(c.total) + '</span></div>' +
        (usd ? '<small class="g-nota">Se registra en pesos, con tipo de cambio ' + (Number(v.tipo_cambio) || 0).toLocaleString('es-AR') + '.</small>' : '');
    }
    $('#form').addEventListener('input', montos); $('#form').addEventListener('change', montos);
    const conTasa = () => { const c = S.conceptos.find(x => x.id === $('#f-concepto_id').value); if (c && c.alicuota !== '' && c.alicuota !== undefined && $('#f-tasa')) $('#f-tasa').value = String(c.alicuota); };
    if (!datos) conTasa();
    $('#f-concepto_id').addEventListener('change', conTasa);
    montos();
    async function ajustar() {
      const nc = tipo.value === C.credito;
      $('#c-aplica_a').classList.toggle('hidden', !nc);
      $('#c-vencimiento').classList.toggle('hidden', nc);
      $('#form button[type=submit]').textContent = compra && !nc ? 'Continuar' : 'Emitir';
      if (!nc || !ent.value) return;
      try {
        const p = await api(C.pre + '.pendientes', { entidad_id: ent.value }, { silencioso: true, red: true });
        $('#f-aplica_a').innerHTML = '<option value="">No aplicar (queda a cuenta)</option>' +
          p.comprobantes.map(x => '<option value="' + x.id + '">' + esc(x.id) + ' – pendiente ' + plata(x.pendiente) + '</option>').join('');
        if (datos && datos.aplica_a) $('#f-aplica_a').value = datos.aplica_a;
      } catch (e) { toast(e.message, 'error'); }
    }
    let venTocado = !!(datos && datos.vencimiento !== datos.fecha);
    ven.addEventListener('input', () => { venTocado = true; });
    fec.addEventListener('change', () => { if (compra && !venTocado) ven.value = fec.value; });
    tipo.addEventListener('change', ajustar); ent.addEventListener('change', ajustar);
    ajustar();
    $('#form').addEventListener('submit', e => {
      e.preventDefault();
      datos = valores(campos);
      if (esRI() && datos.modo === 'neto' && !(calcularComp(datos).total > 0)) return toast('Cargá algún importe.', 'error');
      datos.importe_calc = calcularComp(datos).total;
      if (compra && datos.tipo !== C.credito) paso2(); else emitir(null);
    });
  }

  function resumen() {
    return '<div class="resumen"><div><b>' + esc(entidad(circ, datos.entidad_id).nombre) + '</b><span>' + esc(C.tipos[datos.tipo]) + ' del ' + fecha(datos.fecha) +
      (datos.nro_factura_real ? ' · ' + esc(datos.nro_factura_real) : '') + '</span></div><b class="num">' + plata(datos.importe_calc) + '</b></div>';
  }

  // El cartel: ¿ya fue pagado?
  function paso2() {
    abrirModal('<h2>¿Este comprobante ya fue pagado?</h2>' + resumen() +
      '<div class="eleccion">' +
      '<button type="button" class="opcion" id="op-si">' + ico('task_alt') + '<b>Sí, ya está pagado</b><span>Registro el pago ahora y queda cancelado.</span></button>' +
      '<button type="button" class="opcion" id="op-no">' + ico('schedule') + '<b>No, lo pago después</b><span>Queda pendiente en Cuentas a pagar.</span></button></div>' +
      '<div class="modal-pie"><button type="button" class="btn" id="op-volver">' + ico('arrow_back') + 'Volver</button></div>');
    $('#op-volver').onclick = paso1;
    $('#op-no').onclick = () => emitir(null);
    $('#op-si').onclick = paso3;
    if (!optCuentas().length) { $('#op-si').disabled = true; $('#op-si').querySelector('span').textContent = 'Primero creá una cuenta de tesorería en Configuración.'; }
  }

  function paso3() {
    const cp = [
      { n: 'cuenta_id', label: 'Pagado desde', tipo: 'select', opciones: optCuentas(), req: true },
      { n: 'fecha', label: 'Fecha de pago', tipo: 'date', valor: datos.fecha, req: true },
      { n: 'importe', label: 'Importe pagado (en pesos)', tipo: 'number', min: 0.01, max: datos.importe_calc, valor: datos.importe_calc, req: true, ayuda: 'Si pagaste una parte, el resto queda pendiente.' },
      { n: 'detalle', label: 'Detalle del pago (opcional)' }];
    abrirModal('<h2>Registrar el pago</h2>' + resumen() +
      '<form id="form" class="form">' + cp.map(campoHtml).join('') +
      '<div class="modal-pie"><button type="button" class="btn" id="op-volver">' + ico('arrow_back') + 'Volver</button><button type="submit" class="btn btn-primary">Registrar compra y pago</button></div></form>');
    $('#op-volver').onclick = paso2;
    $('#form').addEventListener('submit', e => { e.preventDefault(); emitir(valores(cp)); });
  }

  async function emitir(pago) {
    const d = payloadComp(datos);
    delete d.importe_calc;
    if (d.tipo === C.credito) delete d.vencimiento; else delete d.aplica_a;
    if (pago) d.pago = pago;
    try {
      const c = await api(C.comp + '.emitir', d);
      cerrarModal();
      toast('Registrado ' + c.id + (c.pago ? ' y pagado con ' + c.pago.id + (c.pago.imputado < c.importe ? ' (queda pendiente ' + plata(c.importe - c.pago.imputado) + ')' : '') : '') + '.', 'ok');
      recargar();
    } catch (e) { toast(e.message, 'error'); }
  }
  paso1();
}

/** Recibo de cobro u orden de pago, con imputación a los comprobantes pendientes. */
function formCancelacion(circ, entidadId) {
  const C = CIR[circ];
  if (!optEnt(circ).length) return toast('Primero cargá un ' + C.ent + '.', 'error');
  if (!optCuentas().length) return toast('Primero creá una cuenta de tesorería en Configuración.', 'error');
  const campos = [
    { n: 'entidad_id', label: C.Ent, tipo: 'select', opciones: optEnt(circ), valor: entidadId, req: true },
    { n: 'fecha', label: 'Fecha', tipo: 'date', valor: hoy(), req: true },
    { n: 'cuenta_id', label: C.cuentaTxt, tipo: 'select', opciones: optCuentas(), req: true },
    { n: 'importe', label: circ === 'VENTA' ? 'Importe cobrado' : 'Importe pagado', tipo: 'number', min: 0.01, req: true },
    { n: 'detalle', label: 'Detalle' }];
  let pend = [];
  abrirForm({ titulo: C.Verbo, campos: campos, textoOk: circ === 'VENTA' ? 'Continuar' : 'Emitir orden de pago', ok: async v => {
    v.imputaciones = pend.map(p => ({ comprobante_id: p.id, importe: Number($('#imp-' + p.id).value) || 0 })).filter(i => i.importe > 0);
    if (circ === 'VENTA' && puede('tesoreria') && S.modo === 'COMPLETO') return cartelRetiro(v);   // retiros: solo en tu versión
    const r = await api(C.nuevaCanc, v);
    toast(C.Canc + ' ' + r.id + ' emitido' + (r.a_cuenta > 0 ? '. Quedan ' + plata(r.a_cuenta) + ' a cuenta.' : '.'), 'ok');
  } });
  const sel = $('#f-entidad_id'), imp = $('#f-importe'), extra = $('#f-extra');
  function resto() {
    const usado = pend.reduce((a, p) => a + (Number($('#imp-' + p.id).value) || 0), 0), r = r2((Number(imp.value) || 0) - usado);
    $('#imp-resto').innerHTML = r < 0 ? '<span class="neg">Las imputaciones superan el importe en ' + plata(-r) + '</span>' : 'Queda a cuenta: <b>' + plata(r) + '</b>';
  }
  function distribuir() {
    let r = Number(imp.value) || 0;
    pend.forEach(p => { const m = Math.min(r, p.pendiente); $('#imp-' + p.id).value = m > 0 ? r2(m) : ''; r = r2(r - m); });
    resto();
  }
  async function cargar() {
    extra.innerHTML = '<p class="muted small">Buscando comprobantes pendientes…</p>';
    try { pend = (await api(C.pre + '.pendientes', { entidad_id: sel.value }, { silencioso: true, red: true })).comprobantes; } catch (e) { pend = []; toast(e.message, 'error'); }
    if (!imp.value || imp.dataset.auto) { imp.value = r2(pend.reduce((a, p) => a + p.pendiente, 0)) || ''; imp.dataset.auto = '1'; }
    extra.innerHTML = '<div class="campo"><label>Se aplica a</label>' + (pend.length ? '<div class="imputa">' + pend.map(p =>
      '<span>' + esc(p.id) + ' <span class="muted small">vence ' + fecha(p.vencimiento) + '</span></span><span class="pend num muted">' + plata(p.pendiente) + '</span>' +
      '<input type="number" step="0.01" min="0" max="' + p.pendiente + '" id="imp-' + p.id + '" inputmode="decimal" aria-label="Importe a aplicar a ' + esc(p.id) + '">').join('') + '</div>'
      : '<p class="muted small">No hay comprobantes pendientes: el importe queda a cuenta.</p>') + '<small id="imp-resto"></small></div>';
    pend.forEach(p => $('#imp-' + p.id).addEventListener('input', resto));
    distribuir();
  }
  sel.addEventListener('change', cargar);
  imp.addEventListener('input', () => { delete imp.dataset.auto; distribuir(); });
  cargar();
}

/**
 * Después de cargar un cobro: "¿Te llevás esta plata a tus finanzas?".
 * Sí → se registran el cobro y el retiro juntos (el retiro va a la app de gastos). No → queda en Sipymes.
 * Devuelve una promesa que se resuelve cuando el cobro quedó registrado o se canceló.
 */
function cartelRetiro(v) {
  return new Promise(resolve => {
    const cli = entidad('VENTA', v.entidad_id).nombre;
    const resumen = '<div class="resumen"><div><b>' + esc(cli) + '</b><span>Cobro del ' + fecha(v.fecha) + '</span></div><b class="num">' + plata(v.importe) + '</b></div>';
    async function emitir(retiro) {
      try {
        const r = await api('cobrar.recibo', Object.assign({}, v, retiro ? { retiro: retiro } : {}));
        let t = 'Recibo ' + r.id + ' emitido' + (r.a_cuenta > 0 ? '. Quedan ' + plata(r.a_cuenta) + ' a cuenta' : '');
        if (r.retiro) t += '. Retiro de ' + plata(r.retiro.importe) + (S.modo !== 'COMPLETO' ? ' registrado.' : r.retiro.gastos_estado === 'ENVIADO' ? ' enviado a tu app de gastos.' : ' registrado; queda pendiente de pasar a tu app de gastos.');
        else t += '.';
        toast(t, 'ok');
        resolve();
      } catch (e) { toast(e.message, 'error'); }
    }
    function preguntar() {
      abrirModal('<h2>¿Te llevás esta plata a tus finanzas?</h2>' + resumen +
        '<div class="eleccion">' +
        '<button type="button" class="opcion" id="rt-si">' + ico('savings') + '<b>Sí, me la llevo</b><span>Toda o una parte. Se registra el retiro' + (S.modo === 'COMPLETO' ? ' y pasa a tu app de gastos como "' + esc(cli) + ' - Honorarios ' + v.fecha.slice(5, 7) + '/' + v.fecha.slice(0, 4) + '"' : '') + '.</span></button>' +
        '<button type="button" class="opcion" id="rt-no">' + ico('account_balance') + '<b>No, queda en ' + esc(S.config.empresa || 'la empresa') + '</b><span>Solo se registra el cobro.</span></button></div>' +
        '<div class="modal-pie"><button type="button" class="btn" id="rt-cancelar">Cancelar</button></div>');
      $('#rt-si').onclick = monto;
      $('#rt-no').onclick = () => emitir(null);
      $('#rt-cancelar').onclick = () => { cerrarModal(); resolve(); };
    }
    function monto() {
      abrirModal('<h2>Retiro a tus finanzas</h2>' + resumen + '<form id="form-rt" class="form">' +
        '<div class="campo"><label for="rt-total">Total cobrado</label><input id="rt-total" type="text" value="' + plata(v.importe) + '" disabled></div>' +
        '<label class="check-linea"><input type="checkbox" id="rt-todo"> Retirar todo</label>' +
        '<div class="campo"><label for="rt-importe">Importe que te llevás</label><input id="rt-importe" type="number" step="0.01" min="0.01" max="' + v.importe + '" inputmode="decimal" required autocomplete="off">' +
        '<small>' + (S.modo === 'COMPLETO' ? 'Es lo que pasa a tu app de gastos. ' : '') + 'Lo que no retirás queda en la cuenta de ' + esc(S.config.empresa || 'la empresa') + '.</small></div>' +
        campoHtml({ n: 'fecha', label: 'Fecha del retiro', tipo: 'date', valor: v.fecha, req: true }) +
        '<div class="modal-pie"><button type="button" class="btn" id="rt-volver">' + ico('arrow_back') + 'Volver</button><button type="submit" class="btn btn-primary">Registrar cobro y retiro</button></div></form>');
      const todo = $('#rt-todo'), imp = $('#rt-importe');
      todo.addEventListener('change', () => {
        imp.disabled = todo.checked;
        imp.value = todo.checked ? v.importe : '';
        if (!todo.checked) imp.focus();
      });
      $('#rt-volver').onclick = preguntar;
      $('#form-rt').addEventListener('submit', e => {
        e.preventDefault();
        const importe = todo.checked ? Number(v.importe) : Number(imp.value);
        if (!(importe > 0)) return toast('Completá el importe que te llevás, o tildá "Retirar todo".', 'error');
        if (importe > Number(v.importe)) return toast('No podés retirar más de lo cobrado (' + plata(v.importe) + ').', 'error');
        emitir({ importe: importe, fecha: $('#f-fecha').value });
      });
      if (window.innerWidth > 860) imp.focus();
    }
    preguntar();
  });
}

const ESTADO_GASTOS = {
  ENVIADO: ['verde', 'En app de gastos'], PENDIENTE: ['ambar', 'Sin enviar'], ERROR: ['ambar', 'Sin enviar'],
  BORRADO: ['', 'Borrado de app de gastos'], NO_ENVIADO: ['', 'No enviado'], NO_ENVIAR: ['', 'No se envía'], BORRAR_ERROR: ['rojo', 'Falta borrar en app de gastos']
};
function chipGastos(m) {
  if (S.modo !== 'COMPLETO') return '';
  const e = ESTADO_GASTOS[m.gastos_estado];
  return e ? ' <span class="chip ' + e[0] + '"' + (m.gastos_error ? ' title="' + esc(m.gastos_error) + '"' : '') + '>' + e[1] + '</span>' : '';
}

function formAnular(titulo, accion, id) {
  abrirForm({ titulo: titulo + ' ' + id, peligro: true, textoOk: 'Anular', nota: 'No se borra: queda anulado y conserva su número.',
    campos: [{ n: 'motivo', label: 'Motivo', req: true }], ok: async v => { await api(accion, { id: id, motivo: v.motivo }); toast(id + ' anulado.', 'ok'); } });
}

function formMaestro(titulo, accion, o, tipos) {
  o = o || {};
  const campos = [{ n: 'nombre', label: 'Nombre', req: true, valor: o.nombre }, { n: 'tipo', label: 'Tipo', tipo: 'select', opciones: tipos, valor: o.tipo }];
  if (accion === 'conceptos.guardar') {
    campos.push({ n: 'rubro', label: 'Rubro', valor: o.rubro });
    const apps = (S.apps || []).map(a => [a.id, a.id + ' – ' + a.nombre]);
    if (o.app && !apps.some(a => a[0] === o.app)) apps.push([o.app, o.app]);
    campos.push({ n: 'app', label: 'App de la MAESTRA', tipo: 'select', valor: o.app || '', opciones: [['', 'Ninguna']].concat(apps),
      ayuda: 'Solo para ingresos. Las ventas de este concepto pasan a la MAESTRA (abonos a CUOTAS, el resto a VENTAS).' });
    if (esRI()) campos.push({ n: 'alicuota', label: 'Alícuota de IVA habitual', tipo: 'select', valor: o.alicuota === undefined ? '' : String(o.alicuota), opciones: [['', 'Sin IVA / no definida']].concat(TASAS),
      ayuda: 'Se propone al cargar comprobantes. En los abonos, el importe se toma con IVA incluido y se desglosa con esta alícuota.' });
  }
  if (o.id) campos.push({ n: 'activo', label: 'Estado', tipo: 'select', valor: o.activo === 'NO' ? 'NO' : 'SI', opciones: [['SI', 'Activo'], ['NO', 'Inactivo']] });
  abrirForm({ titulo: titulo, campos: campos, ok: async v => { if (o.id) v.id = o.id; await api(accion, v); toast('Guardado.', 'ok'); await cargarMaestros(); } });
}

async function verEstado(circ, id, v) {
  const C = CIR[circ];
  const e = await api(C.pre + '.estadoCuenta', { entidad_id: id, desde: v.desde, hasta: v.hasta });
  S.ec = { circ: circ, datos: { entidad_id: id, desde: v.desde, hasta: v.hasta } };
  abrirModal('<h2>' + (circ === 'VENTA' ? 'Estado de cuenta' : 'Cuenta corriente') + ' – ' + esc(e.entidad.nombre) + '</h2>' +
    '<p class="muted small" style="margin-bottom:10px">' + (v.desde || v.hasta ? 'Del ' + (fecha(v.desde) || 'inicio') + ' al ' + (fecha(v.hasta) || fecha(hoy())) : 'Completo al ' + fecha(hoy())) + '</p>' +
    tabla([{ t: 'Fecha' }, { t: 'Comprobante' }, { t: 'Detalle', c: 'hm' }, { t: e.cols[0], c: 'num' }, { t: e.cols[1], c: 'num' }, { t: 'Saldo', c: 'num' }],
      [{ c: ['', '', 'Saldo anterior', '', '', plata(e.saldo_anterior)] }].concat(e.lineas.map(l => ({ c: [fecha(l.fecha), esc(l.comprobante), esc(l.detalle), l.debe ? plata(l.debe) : '', l.haber ? plata(l.haber) : '', plata(l.saldo)] }))),
      ['', '', 'Saldo', '', '', plata(e.saldo)]) +
    '<div class="modal-pie" style="margin-top:14px">' + boton('cerrar', 'Cerrar') + boton('pdf', 'Descargar PDF', 'picture_as_pdf', '', 'btn-primary') + '</div>', true);
}

// ------------------------------------------------------------ Acciones (clics)

const ACT = {
  nav: d => ir(d.v),
  mas: () => abrirModal('<h2>Menú</h2><div class="menu-mas">' + NAV.filter(n => navVisible(n[0])).map(n => '<button class="nav-btn' + ((PADRE[S.vista] || S.vista) === n[0] ? ' active' : '') +
    '" data-act="navMas" data-v="' + n[0] + '">' + ico(n[1]) + '<span>' + n[2] + '</span></button>').join('') + '</div>'),
  navMas: d => { cerrarModal(); ir(d.v); },
  recargar: () => recargar(),
  cerrar: () => cerrarModal(),
  entNuevo: d => formEntidad(circDe(d)),
  cliImportar: () => importarClientes(),
  saldoInicial: d => formSaldoInicial(d.id),
  noDup: async d => {
    if (!confirm('¿Confirmás que no es la misma deuda? No se va a volver a avisar por estas dos facturas.')) return;
    await api('ventas.noDuplicado', { par: d.par }); toast('Listo, no se avisa más.', 'ok'); S.forzar = true; recargar();
  },
  cliModelo: () => modeloClientes(),
  rapido: () => menuRapido(),
  recordar: async d => {
    const c = entidad('VENTA', d.id);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email || '')) return toast(c.nombre + ' no tiene mail en su ficha. Cargalo con "Editar" en la ficha.', 'error');
    if (!confirm('¿Mandarle a ' + c.nombre + ' (' + c.email + ') un mail con todo lo que tiene pendiente?')) return;
    const r = await api('cobrar.recordatorio', { cliente_id: d.id });
    toast('Recordatorio enviado a ' + r.enviado_a + '.', 'ok');
  },
  recGuardar: async () => {
    if (!$('#cfg-rec').reportValidity()) return;
    await api('config.guardar', valoresRecordatorio()); toast('Recordatorios guardados.', 'ok'); S.forzar = true; recargar();
  },
  recPrueba: async () => {
    const r = await api('recordatorio.prueba', { enviar: true, texto: $('#f-recordatorio_texto').value });
    toast('Te mandé una prueba a ' + r.enviado_a + '.', 'ok');
  },
  entVer: d => ir(CIR[circDe(d)].vFicha, d.id),
  entEditar: d => formEntidad(circDe(d), entidad(circDe(d), d.id)),
  cuenta: d => ir(CIR[circDe(d)].vCuenta, d.id),
  comprasTab: d => { S.comprasTab = d.v; recargar(); },
  aboNuevo: d => {
    if (!optConceptos('INGRESO').length) return toast('Primero creá un concepto de ingreso en Configuración.', 'error');
    abrirForm({ titulo: 'Nuevo abono o aumento', nota: 'Rige para las facturas que se generen desde la fecha de vigencia. Importe 0 = baja del abono.', campos: [
      { n: 'concepto_id', label: 'Concepto', tipo: 'select', opciones: optConceptos('INGRESO'), req: true },
      { n: 'importe', label: 'Importe mensual', tipo: 'number', req: true },
      { n: 'vigencia_desde', label: 'Vigente desde', tipo: 'date', valor: mesRel(1) + '-01', req: true },
      { n: 'detalle', label: 'Detalle para la factura (opcional)' }],
    ok: async v => { v.cliente_id = d.id; await api('abonos.guardar', v); toast('Abono guardado.', 'ok'); } });
  },
  aboAnular: d => abrirForm({ titulo: 'Anular abono ' + d.id, peligro: true, textoOk: 'Anular', nota: 'Usalo solo si se cargó por error. Para una baja, cargá un abono con importe 0.', campos: [],
    ok: async () => { await api('abonos.anular', { id: d.id }); toast('Abono anulado.', 'ok'); } }),
  compNuevo: d => formComprobante(circDe(d), d.id),
  compAnular: d => formAnular('Anular', CIR[circDe(d)].comp + '.anular', d.id),
  compNro: d => {
    const C = CIR[circDe(d)];
    abrirForm({ titulo: C.nroCorto + ' de ' + d.id, campos: [{ n: 'nro_factura_real', label: C.nroLargo.replace(' (opcional)', ''), valor: d.v }],
      ok: async v => { await api(C.accionNro, { id: d.id, nro_factura_real: v.nro_factura_real }); toast('Guardado.', 'ok'); } });
  },
  venAbonos: () => abrirForm({ titulo: 'Generar abonos del mes', textoOk: 'Generar', nota: 'Crea la factura interna de cada cliente con abono vigente. No duplica las que ya existen.',
    campos: [{ n: 'periodo', label: 'Período', tipo: 'month', valor: mesActual(), req: true }],
    ok: async v => { const r = await api('ventas.generarAbonos', v); S.fComp.VENTA.mes = r.periodo; toast(r.creados.length ? r.creados.length + ' factura(s) generada(s).' : 'No había abonos pendientes de generar.', 'ok'); } }),
  cancNueva: d => formCancelacion(circDe(d), d.id),
  cancAnular: d => formAnular('Anular', CIR[circDe(d)].anularCanc, d.id),
  credAplicar: d => {
    const comps = S.pend.comprobantes, max = Number(d.max), C = CIR[circDe(d)];
    abrirForm({ titulo: 'Aplicar crédito ' + d.id, textoOk: 'Aplicar', campos: [
      { n: 'comprobante_id', label: 'Comprobante', tipo: 'select', opciones: comps.map(x => [x.id, x.id + ' – pendiente ' + plata(x.pendiente)]), req: true },
      { n: 'importe', label: 'Importe', tipo: 'number', min: 0.01, valor: Math.min(max, comps[0].pendiente), req: true, ayuda: 'Disponible: ' + plata(max) }],
    ok: async v => { v.origen_id = d.id; await api(C.pre + '.imputar', v); toast('Crédito aplicado.', 'ok'); } });
  },
  estado: d => abrirForm({ titulo: circDe(d) === 'VENTA' ? 'Estado de cuenta' : 'Cuenta corriente', textoOk: 'Ver', despues: false, nota: 'Dejá las fechas vacías para ver la cuenta completa.',
    campos: [{ n: 'desde', label: 'Desde', tipo: 'date' }, { n: 'hasta', label: 'Hasta', tipo: 'date' }],
    ok: async v => { setTimeout(() => verEstado(circDe(d), d.id, v).catch(e => toast(e.message, 'error')), 0); } }),
  pdf: () => descargarPdf(CIR[S.ec.circ].pre + '.estadoCuentaPdf', S.ec.datos),
  movNuevo: () => {
    if (!optCuentas().length) return toast('Primero creá una cuenta de tesorería en Configuración.', 'error');
    abrirForm({ titulo: 'Movimiento de tesorería', nota: 'Para saldos iniciales y ajustes. Los cobros y pagos entran solos con cada recibo u orden de pago.', campos: [
      { n: 'cuenta_id', label: 'Cuenta', tipo: 'select', opciones: optCuentas(), req: true },
      { n: 'origen', label: 'Motivo', tipo: 'select', opciones: [['SALDO_INICIAL', 'Saldo inicial'], ['AJUSTE', 'Ajuste']] },
      { n: 'tipo', label: 'Tipo', tipo: 'select', opciones: [['INGRESO', 'Ingreso'], ['EGRESO', 'Egreso']] },
      { n: 'fecha', label: 'Fecha', tipo: 'date', valor: hoy(), req: true },
      { n: 'importe', label: 'Importe', tipo: 'number', min: 0.01, req: true },
      { n: 'detalle', label: 'Detalle' }],
    ok: async v => { const m = await api('tesoreria.movimiento', v); toast('Movimiento ' + m.id + ' registrado.', 'ok'); } });
  },
  trfNueva: () => {
    if (optCuentas().length < 2) return toast('Hacen falta al menos dos cuentas de tesorería.', 'error');
    abrirForm({ titulo: 'Transferencia entre cuentas', textoOk: 'Transferir', campos: [
      { n: 'cuenta_origen_id', label: 'Sale de', tipo: 'select', opciones: optCuentas(), req: true },
      { n: 'cuenta_destino_id', label: 'Entra en', tipo: 'select', opciones: optCuentas(), valor: optCuentas()[1][0], req: true },
      { n: 'fecha', label: 'Fecha', tipo: 'date', valor: hoy(), req: true },
      { n: 'importe', label: 'Importe', tipo: 'number', min: 0.01, req: true },
      { n: 'detalle', label: 'Detalle' }],
    ok: async v => { const t = await api('tesoreria.transferencia', v); toast('Transferencia ' + t.id + ' registrada.', 'ok'); } });
  },
  movAnular: d => formAnular('Anular movimiento', 'tesoreria.anular', d.id),
  retNuevo: async () => {
    if (!optCuentas().length) return toast('Primero creá una cuenta de tesorería en Configuración.', 'error');
    const cobros = await api('tesoreria.paraRetirar', {}, { red: true });
    abrirForm({ titulo: 'Retiro a tus finanzas', nota: 'Plata que te llevás de la empresa. Si viene de un cobro que ya registraste, elegilo: así figura con ese cliente en "Cobrado vs. retirado".', campos: [
      { n: 'recibo_id', label: '¿De qué cobro?', tipo: 'select', opciones: [['', 'Ninguno: retiro general']].concat(cobros.map(c => [c.id, fecha(c.fecha) + ' – ' + c.cliente + ' – quedan ' + plata(c.disponible)])) },
      { n: 'cuenta_id', label: 'Sale de', tipo: 'select', opciones: optCuentas(), req: true },
      { n: 'fecha', label: 'Fecha', tipo: 'date', valor: hoy(), req: true },
      { n: 'importe', label: 'Importe', tipo: 'number', min: 0.01, req: true },
      { n: 'detalle', label: 'Detalle', valor: 'Retiro personal', req: true },
      { n: 'no_enviar', label: 'Ya lo cargué en mi app de gastos (no enviarlo)', tipo: 'check', oculto: S.modo !== 'COMPLETO' }],
    textoOk: 'Registrar retiro',
    ok: async v => {
      const m = await api('tesoreria.retiro', v);
      toast('Retiro ' + m.id + (m.gastos_estado === 'ENVIADO' ? ' registrado y enviado a tu app de gastos.' : m.gastos_estado === 'NO_ENVIAR' ? ' registrado (no se manda a tu app de gastos).' : ' registrado; queda pendiente de pasar a tu app de gastos.'), 'ok');
    } });
    $('#f-recibo_id').addEventListener('change', () => {
      const c = cobros.find(x => x.id === $('#f-recibo_id').value), imp = $('#f-importe');
      $('#c-detalle').style.display = c ? 'none' : '';
      $('#f-detalle').required = !c;
      if (c) { imp.value = c.disponible; imp.max = c.disponible; if (c.cuenta_id) $('#f-cuenta_id').value = c.cuenta_id; }
      else imp.removeAttribute('max');
    });
  },
  gastosReintentar: async () => {
    const r = await api('gastos.reintentar');
    toast(r.pendientes.length ? 'Quedan ' + r.pendientes.length + ' sin resolver: ' + (r.pendientes[0].error || '') : 'Listo: todo al día con tu app de gastos.', r.pendientes.length ? 'error' : 'ok');
    recargar();
  },
  gastosVincular: async () => {
    const url = $('#g-url').value.trim();
    if (!url) return toast('Pegá la dirección de tu app de gastos.', 'error');
    const e = await api('gastos.vincular', { url: url });
    toast(e.estado === 'aprobado' ? 'Vinculada.' : 'Listo. Ahora aprobá el dispositivo en tu app de gastos.', 'ok');
    pintarGastos(e);
  },
  gastosActualizar: async () => pintarGastos(await api('gastos.estado')),
  gastosGuardar: async () => {
    const r = await api('gastos.configurar', { categoria: $('#g-cat').value, subcategoria: $('#g-sub').value, medio: $('#g-medio').value });
    toast('Guardado.' + (r.enviados ? ' Se enviaron ' + r.enviados + ' retiro(s) pendientes.' : ''), 'ok');
    pintarGastos(await api('gastos.estado'));
  },
  gastosDesvincular: () => abrirForm({ titulo: 'Desvincular la app de gastos', peligro: true, textoOk: 'Desvincular', despues: false, campos: [],
    nota: 'Los retiros nuevos dejan de pasar a tu app de gastos hasta que la vincules de nuevo. Lo que ya se mandó queda allá. Si querés, después quitá el dispositivo "Si-Gestión (Sipymes)" en tu app de gastos.',
    ok: async () => { await api('gastos.desvincular'); toast('Desvinculada.', 'ok'); pintarGastos(await api('gastos.estado')); } }),
  infTipo: d => { S.inf.tipo = d.v; recargar(); },
  infExcel: () => {
    if (!S.infDatos) return toast('Esperá a que cargue el informe.', 'error');
    const t = INFORMES.find(x => x[0] === S.inf.tipo)[1];
    descargar(xlsx(hojasInforme()), t + ' - ' + hoy() + '.xlsx');
  },
  infPdf: () => descargarPdf('informes.pdf', { informe: S.inf.tipo, params: S.inf.tipo === 'saldos' ? { fecha: S.inf.fecha } : S.inf.tipo === 'iva' ? { mes: S.inf.mes || mesActual() } : S.inf.tipo === 'retiros' && S.inf.todo ? { todo: true } : { desde: S.inf.desde, hasta: S.inf.hasta } }),
  infRango: d => {
    const m = mesActual();
    S.inf.todo = d.v === 'todo';
    if (d.v === 'mes') { S.inf.desde = m; S.inf.hasta = m; }
    if (d.v === 'anio') { S.inf.desde = m.slice(0, 4) + '-01'; S.inf.hasta = m; }
    recargar();
  },
  maestraSync: async () => {
    const m = await api('maestra.sincronizar');
    toast('MAESTRA actualizada: ' + m.resumen.clientes + ' clientes, ' + m.resumen.cuotas + ' cuotas, ' + m.resumen.ventas + ' ventas.', 'ok');
    pintarMaestra(m);
    if (S.vista === 'inicio') recargar();
  },
  respRestaurar: async d => {
    const t = prompt('Vas a reemplazar TODOS los datos actuales por los de la copia del ' + fecha(d.v.slice(0, 10)) + ' ' + d.v.slice(11) + '.\n' +
      'Lo cargado después de esa copia deja de estar (queda guardado en la copia "antes de restaurar").\n\nPara confirmar, escribí RESTAURAR:');
    if (t === null) return;
    const r = await api('respaldo.restaurar', { id: d.id, confirmar: t.trim().toUpperCase() });
    toast('Listo: datos restaurados desde ' + r.restaurado + '.', 'ok'); S.forzar = true; recargar();
  },
  respaldoHacer: async () => {
    const r = await api('respaldo.hacer');
    toast('Copia de seguridad hecha (' + r.ultimo + ').', 'ok');
    recargar();
  },
  sisActualizar: async () => {
    if (!confirm('¿Actualizar el servidor de esta versión? Tarda unos segundos y no toca tus datos.')) return;
    const r = await api('sistema.actualizar', {}, { espera: 120000 });
    toast(r.actualizado ? 'Servidor actualizado a la ' + r.version + '.' : r.motivo, 'ok');
    S.forzar = true; recargar();
  },
  sisLiberar: async () => {
    if (!confirm('¿Liberar esta versión a todos tus clientes? Sus copias se actualizan solas esta noche.')) return;
    const r = await api('sistema.liberar'); toast('Versión ' + r.liberada + ' liberada a los clientes.', 'ok'); recargar();
  },
  licGuardar: async () => {
    const v = { codigo: $('#lic-cod').value.trim() };
    if ($('#lic-url')) v.url = $('#lic-url').value.trim();
    const r = await api('licencia.guardar', v);
    toast(r.error_consulta ? 'Código guardado, pero no se pudo consultar: ' + r.error_consulta : 'Licencia ' + (LIC_TXT[r.estado] || ['', r.estado])[1].toLowerCase() + '.', r.error_consulta ? 'error' : 'ok');
    S.forzar = true; recargar();
  },
  licConsultar: async () => {
    try { const r = await api('licencia.consultar'); toast(r.estado === 'VENCIDA' ? 'Sigue en solo lectura.' : 'Licencia ' + (LIC_TXT[r.estado] || ['', r.estado])[1].toLowerCase() + '.', r.estado === 'VIGENTE' ? 'ok' : 'error'); }
    catch (e) { toast('No se pudo consultar: ' + e.message, 'error'); }
    S.forzar = true; recargar();
  },
  licGenerar: async d => {
    if (d.nuevo && !confirm('¿Cambiar el código? El anterior deja de funcionar y el negocio tiene que cargar el nuevo.')) return;
    await api('licencias.guardar', { cliente_id: d.id, generar: !!d.nuevo }); toast(d.nuevo ? 'Código nuevo generado.' : 'Licencia creada.', 'ok'); recargar();
  },
  licQuitar: async d => {
    if (!confirm('¿Quitarle la licencia? Su copia deja de reconocer el código y en ' + 15 + ' días queda en solo lectura.')) return;
    await api('licencias.guardar', { cliente_id: d.id, quitar: true }); toast('Licencia quitada.', 'ok'); recargar();
  },
  licModo: async d => {
    const modo = $('#lic-modo').value;
    await api('licencias.guardar', { cliente_id: d.id, modo: modo, baja: modo === 'BAJA' ? $('#lic-baja').value : '' }); toast('Licencia guardada.', 'ok'); recargar();
  },
  licCopiar: () => { const i = $('#lic-cod-cli'); i.select(); navigator.clipboard ? navigator.clipboard.writeText(i.value).then(() => toast('Código copiado.', 'ok')) : (document.execCommand('copy'), toast('Código copiado.', 'ok')); },
  licConcGuardar: async () => { await api('config.guardar', { licencia_concepto_id: $('#lic-conc').value }); toast('Concepto de la licencia guardado.', 'ok'); recargar(); },
  cfgIr: d => ir('config', d.s || undefined),
  logoQuitar: async () => { if (!confirm('¿Quitar el logo?')) return; await api('config.guardar', { logo: '' }); S.config.logo = ''; pintarMarca(); toast('Logo quitado.', 'ok'); S.forzar = true; recargar(); },
  datosExportar: async () => { await descargarPdf('datos.exportar', {}); toast('Listo: se descargó el Excel con todos tus datos.', 'ok'); },
  temaElegir: async d => {
    const antes = S.config.tema;
    aplicarTema(d.t); S.config.tema = d.t;   // se ve al instante
    document.querySelectorAll('.tema').forEach(b => b.classList.toggle('on', b.dataset.t === d.t));
    try { await api('config.guardar', { tema: d.t }); toast('Listo: ' + TEMAS.find(x => x.id === d.t).n + '.', 'ok'); recargar(); }
    catch (e) { aplicarTema(antes); S.config.tema = antes; toast(e.message, 'error'); recargar(); }
  },
  ayudaAqui: () => ayudaAqui(),
  ayudaToda: d => { cerrarModal(); ir('ayuda', d.s); },
  ayIr: d => ayudaMostrar(d.s),
  recorrido: () => recorrido(0),
  cfgGuardar: async () => {
    const v = {};   // solo los campos de la sección abierta
    ['empresa', 'dia_limite_default', 'email_avisos', 'maestra_id'].forEach(k => { if ($('#f-' + k)) v[k] = $('#f-' + k).value.trim(); });
    if ($('#f-responsable_inscripto')) {
      v.responsable_inscripto = $('#f-responsable_inscripto').checked ? 'SI' : 'NO';
      if (v.responsable_inscripto === 'SI') v.ri_desde = $('#f-ri_desde').value;
    }
    if (!$('#cfg').reportValidity()) return;
    await api('config.guardar', v); toast('Configuración guardada.', 'ok'); recargar();
  },
  conNuevo: () => formMaestro('Nuevo concepto', 'conceptos.guardar', null, [['INGRESO', 'Ingreso (ventas)'], ['GASTO', 'Gasto (compras)']]),
  conEditar: d => formMaestro('Editar concepto', 'conceptos.guardar', S.conceptos.find(c => c.id === d.id), [['INGRESO', 'Ingreso (ventas)'], ['GASTO', 'Gasto (compras)']]),
  ctaNueva: () => formMaestro('Nueva cuenta', 'cuentas.guardar', null, [['CAJA', 'Caja'], ['BANCO', 'Banco'], ['BILLETERA', 'Billetera']]),
  ctaEditar: d => formMaestro('Editar cuenta', 'cuentas.guardar', S.cuentas.find(c => c.id === d.id), [['CAJA', 'Caja'], ['BANCO', 'Banco'], ['BILLETERA', 'Billetera']]),
  arcaImportar: d => importarArca(circDe(d)),
  miClave: () => abrirForm({ titulo: 'Cambiar mi contraseña', despues: false, campos: [
    { n: 'actual', label: 'Contraseña actual', tipo: 'password', req: true },
    { n: 'nueva', label: 'Contraseña nueva', tipo: 'password', req: true, ayuda: 'Mínimo 6 caracteres.' }, { n: 'repetir', label: 'Repetir contraseña nueva', tipo: 'password', req: true }],
  ok: async v => {
    if (v.nueva !== v.repetir) throw new Error('Las contraseñas no coinciden.');
    await api('usuarios.miClave', { actual: v.actual, nueva: v.nueva });
    toast('Contraseña cambiada. En tus otros dispositivos vas a tener que entrar de nuevo.', 'ok');
  } }),
  salir: async () => {
    try { await api('acceso.salir', {}, { silencioso: true }); } catch (e) { /* igual se cierra en este dispositivo */ }
    sesionCerrada('Cerraste la sesión.');
  },
  usrNuevo: () => formUsuario(null),
  usrEditar: d => formUsuario((S.usuarios || []).find(u => u.id === d.id)),
  usrBaja: d => {
    const u = (S.usuarios || []).find(x => x.id === d.id);
    abrirForm({ titulo: 'Dar de baja a ' + u.nombre, peligro: true, textoOk: 'Dar de baja', despues: false,
      nota: 'No va a poder entrar más. Lo que registró queda como está, con su mail. Después podés crear otro usuario.',
      ok: async () => { await api('usuarios.baja', { id: u.id }); toast('Usuario dado de baja.', 'ok'); recargar(); } });
  },
  cierreGuardar: async () => {
    const v = { activo: $('#ci-activo').checked, minutos: Number($('#ci-minutos').value) };
    S.cierre = await api('sesion.configurar', v);
    guardarSesionPerfil();
    marcarActividad(true);
    toast(S.cierre.activo ? 'Listo: la sesión se cierra sola tras ' + textoMinutos(S.cierre.minutos) + ' sin uso.' : 'Cierre automático desactivado.', 'ok');
  },
  reinstalar: async () => { await api('config.instalar'); toast('Instalación revisada.', 'ok'); recargar(); },
  perfilUsar: d => usarPerfil(Number(d.i)),
  perfilAgregar: () => { cerrarModal(); $('#app').classList.add('hidden'); $('#setup').classList.remove('hidden'); S.url = ''; S.token = ''; S.usuario = null; pasoUrl(); },
  elegirPerfil: () => elegirPerfil(),
  demoReiniciar: () => abrirForm({ titulo: 'Reiniciar los datos de demostración', peligro: true, textoOk: 'Reiniciar',
    nota: 'Se borran todos los datos de esta versión de demostración y se carga de nuevo el negocio inventado, con fechas de los últimos meses. Tarda unos segundos. Solo funciona en la demo.',
    campos: [{ n: 'confirmar', label: 'Escribí BORRAR para confirmar', req: true }],
    ok: async v => { const r = await api('demo.reiniciar', v, { espera: 300000 }); toast('Demo lista: ' + r.clientes + ' clientes, ' + r.comprobantes + ' comprobantes.', 'ok'); } }),
  plantillaPreparar: async () => { await api('plantilla.preparar'); toast('Planilla modelo lista.', 'ok'); pintarPlantilla(await api('plantilla.estado', {}, { red: true })); },
  plantillaCopiar: async () => {
    const t = $('#pl-link').value;
    try { await navigator.clipboard.writeText(t); toast('Link copiado.', 'ok'); } catch (e) { $('#pl-link').select(); toast('Seleccioná el link y copialo.', 'info'); }
  },
  desconectar: () => abrirForm({ titulo: 'Desconectar esta versión de este dispositivo', peligro: true, textoOk: 'Desconectar', despues: false,
    nota: 'Se borran de este dispositivo la dirección del servidor, tu sesión y los datos guardados de esta versión. Las otras versiones conectadas siguen. Los datos de la planilla no se tocan.', campos: [],
    ok: async () => {
      try { await api('acceso.salir', {}, { silencioso: true }); } catch (e) { /* igual se desconecta */ }
      vaciarCache();
      const i = PERFILES.findIndex(p => p.activo);
      if (i >= 0) PERFILES.splice(i, 1);
      if (PERFILES.length) { PERFILES[0].activo = true; guardarPerfiles(PERFILES); return usarPerfil(0); }
      guardarPerfiles(PERFILES); S.url = S.token = ''; S.usuario = null; mostrarSetup();
    } })
};

const CHG = {
  cierreCambio: () => { $('#ci-minutos').disabled = !$('#ci-activo').checked; },
  compFiltro: el => { const c = circDe(el.dataset); S.fComp[c] = { mes: $('#fc-mes').value, entidad_id: $('#fc-ent').value, anulados: $('#fc-anu').checked }; recargar(); },
  tesFiltro: () => { S.fTes = { mes: $('#ft-mes').value, cuenta_id: $('#ft-cta').value, anulados: $('#ft-anu').checked }; recargar(); },
  entInactivos: el => { (circDe(el.dataset) === 'VENTA' ? S.fCli : S.fPro).inactivos = el.checked; recargar(); },
  infFiltro: () => {
    if ($('#fi-mes')) S.inf.mes = $('#fi-mes').value || mesActual();
    else if ($('#fi-fecha')) S.inf.fecha = $('#fi-fecha').value || hoy();
    else { S.inf.desde = $('#fi-desde').value || S.inf.desde; S.inf.hasta = $('#fi-hasta').value || S.inf.hasta; }
    recargar();
  }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (e.target.id === 'modal' && !S.modalFijo) cerrarModal(); return; }
  const f = ACT[el.dataset.act];
  if (!f) return;
  e.preventDefault(); e.stopPropagation();
  Promise.resolve().then(() => f(el.dataset, el)).catch(err => toast(err.message, 'error'));
});
document.addEventListener('change', e => { const f = e.target.dataset && CHG[e.target.dataset.chg]; if (f) f(e.target); });
document.addEventListener('input', e => {
  if (e.target.dataset && e.target.dataset.inp === 'entBuscar') {
    const circ = circDe(e.target.dataset), f = circ === 'VENTA' ? S.fCli : S.fPro;
    f.q = e.target.value;
    $('#ent-lista').innerHTML = tablaEntidades(circ, listaEntidades(circ, f, CIR[circ].ents()));
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !S.modalFijo && !$('#modal').classList.contains('hidden')) cerrarModal(); });
// Detalle del gráfico: al pasar el mouse o tocar un mes
document.addEventListener('mouseover', e => { if (e.target.classList && e.target.classList.contains('hit')) mostrarTip(e.target); });
document.addEventListener('mouseout', e => {
  if (e.target.classList && e.target.classList.contains('hit') && !(e.relatedTarget && e.relatedTarget.classList && e.relatedTarget.classList.contains('hit'))) {
    const t = $('#tip'); if (t) t.classList.add('hidden');
    document.querySelectorAll('.plot .hit.on').forEach(x => x.classList.remove('on'));
  }
});
document.addEventListener('touchstart', e => { if (e.target.classList && e.target.classList.contains('hit')) mostrarTip(e.target); }, { passive: true });
let tRes = null;
window.addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(() => { if (S.vista === 'informes' && S.inf.tipo === 'rentabilidad') dibujarGrafico(); }, 150); });

// ------------------------------------------------------------ Mi cuenta, usuarios y cierre automático

const PERMISOS_TXT = [['ventas', 'Registrar ventas y cobros'], ['compras', 'Registrar compras y pagos'], ['tesoreria', 'Movimientos de tesorería'],
  ['informes', 'Ver informes y saldos'], ['anular', 'Anular comprobantes'], ['config', 'Entrar a Configuración']];
const MINUTOS = [[15, '15 minutos'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas'], [480, '8 horas'], [720, '12 horas'], [1440, '24 horas']];
function textoMinutos(m) { const x = MINUTOS.find(o => o[0] === m); return x ? x[1] : m + ' minutos'; }

function cardsCuenta() {
  const u = S.usuario || {};
  return '<div class="dos"><section class="card"><h2>Mi cuenta</h2>' +
    '<p class="small"><b>' + esc(u.nombre || '') + '</b> · ' + esc(u.email || '') + ' <span class="chip ' + (u.rol === 'PRINCIPAL' ? 'verde' : 'azul') + '">' +
    (u.rol === 'PRINCIPAL' ? 'Usuario principal' : 'Usuario') + '</span></p>' +
    (u.rol && u.rol !== 'PRINCIPAL' ? '<p class="muted small" style="margin-top:6px">Puede: ' + PERMISOS_TXT.filter(p => puede(p[0])).map(p => p[1].toLowerCase()).join(', ') + '.</p>' : '') +
    '<div class="acciones" style="margin-top:12px">' + boton('miClave', 'Cambiar mi contraseña', 'key') + boton('salir', 'Cerrar sesión', 'logout') + '</div></section>' +
    (esPrincipal() ? '<section class="card"><h2>Cierre automático de sesión</h2>' +
      '<label class="check-linea"><input type="checkbox" id="ci-activo" data-chg="cierreCambio"' + (S.cierre.activo ? ' checked' : '') + '> Cerrar la sesión sola si no se usa la app</label>' +
      '<div class="campo" style="margin-top:10px"><label for="ci-minutos">Después de</label><select id="ci-minutos"' + (S.cierre.activo ? '' : ' disabled') + '>' +
      MINUTOS.map(o => '<option value="' + o[0] + '"' + (o[0] === S.cierre.minutos ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
      '<div class="acciones">' + boton('cierreGuardar', 'Guardar', 'save', '', 'btn-primary btn-sm') + '</div>' +
      '<p class="muted small" style="margin-top:8px">Vale para todos los usuarios y dispositivos. Conviene activarlo si la computadora la usa más de una persona.</p></section>' : '') +
    '</div>' +
    (esPrincipal() ? '<section class="card"><h2>Usuarios <span id="usr-btn"></span></h2><div id="usuarios-cfg"><p class="muted small">Consultando…</p></div></section>' : '');
}

function pintarUsuarios(r) {
  S.usuarios = r.usuarios;
  const el = $('#usuarios-cfg'); if (!el) return;
  $('#usr-btn').innerHTML = r.usuarios.length < r.max ? boton('usrNuevo', 'Agregar usuario', 'person_add', '', 'btn-sm') : '';
  el.innerHTML = tabla([{ t: 'Usuario' }, { t: 'Puede', c: 'hm' }, { t: '' }], r.usuarios.map(u => ({ c: [
    '<b>' + esc(u.nombre) + '</b><br><span class="muted small">' + esc(u.email) + '</span>',
    u.rol === 'PRINCIPAL' ? '<span class="chip verde">Todo (principal)</span>' : (u.permisos.length ? PERMISOS_TXT.filter(p => u.permisos.indexOf(p[0]) >= 0).map(p => '<span class="chip">' + p[1] + '</span>').join(' ') : '<span class="muted small">Solo ver</span>'),
    icoBtn('usrEditar', 'edit', 'Editar', ' data-id="' + u.id + '"') + (u.rol === 'PRINCIPAL' ? '' : icoBtn('usrBaja', 'person_remove', 'Dar de baja', ' data-id="' + u.id + '"', 'rojo'))] }))) +
    '<p class="muted small" style="margin-top:10px">Hasta ' + r.max + ' usuarios: vos (principal) y uno más con los permisos que le marques. Si alguien se olvida la contraseña, se la cambiás desde Editar.</p>';
}

function formUsuario(u) {
  const segundo = !u || u.rol !== 'PRINCIPAL';
  const campos = [
    { n: 'nombre', label: 'Nombre', valor: u ? u.nombre : '', req: true },
    { n: 'email', label: 'Mail (es su usuario para entrar)', tipo: 'email', valor: u ? u.email : '', req: true },
    { n: 'nueva', label: u ? 'Contraseña nueva' : 'Contraseña', tipo: 'password', req: !u, ayuda: u ? 'Dejala vacía para no cambiarla. Si la cambiás, se cierran sus sesiones abiertas.' : 'Mínimo 6 caracteres. Después la puede cambiar desde Mi cuenta.' }
  ].concat(segundo ? PERMISOS_TXT.map(p => ({ n: 'p_' + p[0], label: p[1], tipo: 'check', valor: u ? u.permisos.indexOf(p[0]) >= 0 : false })) : []);
  abrirForm({ titulo: u ? 'Editar usuario' : 'Agregar usuario', despues: false, campos: campos,
    nota: segundo ? 'Marcá lo que puede hacer. Sin ninguna marca, solo puede ver clientes, proveedores y comprobantes.' : '',
    ok: async v => {
      const d = { id: u ? u.id : '', nombre: v.nombre, email: v.email, nueva: v.nueva, permisos: PERMISOS_TXT.map(p => p[0]).filter(k => v['p_' + k]) };
      const r = await api('usuarios.guardar', d);
      if (S.usuario && r.id === S.usuario.id) { S.usuario = r; guardarSesionPerfil(); }
      toast('Usuario guardado.', 'ok'); recargar();
    } });
}

// --- Sesión: se guarda la llave (nunca la contraseña) y se cierra sola por inactividad si el principal lo activó.
function perfilActivo() { return PERFILES.find(p => p.activo); }
function guardarSesionPerfil() {
  const p = perfilActivo(); if (!p) return;
  p.token = S.token; p.usuario = S.usuario; p.cierre = S.cierre; if (S.usuario) p.email = S.usuario.email;
  delete p.clave;
  guardarPerfiles(PERFILES);
}
function claveActividad() { return claveCache(S.url).replace(LS_CACHE, 'sg_act'); }
let ultActividad = 0;
function marcarActividad(forzar) {
  const a = Date.now();
  if (!forzar && a - ultActividad < 15000) return;
  ultActividad = a;
  try { localStorage.setItem(claveActividad(), String(a)); } catch (e) { /* sin almacenamiento */ }
}
function vencidaPorInactividad() {
  if (!S.cierre || !S.cierre.activo) return false;
  let u = 0; try { u = Number(localStorage.getItem(claveActividad()) || 0); } catch (e) { u = 0; }
  return u > 0 && Date.now() - u > S.cierre.minutos * 60000;
}
['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { if (S.token) marcarActividad(); }, { passive: true }));
setInterval(() => {
  if (S.token && !$('#app').classList.contains('hidden') && vencidaPorInactividad()) {
    api('acceso.salir', {}, { silencioso: true }).catch(() => {});
    sesionCerrada('Se cerró la sesión por inactividad.');
  }
}, 30000);

/** Trae del servidor el usuario y el cierre automático vigentes (por si el principal cambió permisos). */
async function refrescarUsuario() {
  try {
    const r = await api('usuarios.yo', {}, { silencioso: true });
    const cambio = JSON.stringify(r.usuario) !== JSON.stringify(S.usuario);
    S.usuario = r.usuario; S.cierre = r.cierre; guardarSesionPerfil();
    if (cambio) { pintarNav(); ir(S.vista, S.param, true); }
  } catch (e) { /* sin conexión o sesión caída: ya se manejó */ }
}

let cerrando = false;
function sesionCerrada(msg) {
  if (cerrando) return;
  cerrando = true; setTimeout(() => { cerrando = false; }, 1500);
  S.token = ''; S.usuario = null;
  const p = perfilActivo(); if (p) { delete p.token; delete p.usuario; guardarPerfiles(PERFILES); }
  vaciarCache();
  mostrarAcceso(msg);
}

// ------------------------------------------------------------ Conexión inicial

function mostrarSetup() {
  $('#app').classList.add('hidden'); $('#setup').classList.remove('hidden'); cerrarModal();
  pasoUrl();
}

function pintarSetup(sub, campos, textoOk, ok, volver, extras) {
  $('#setup-sub').textContent = sub;
  const f = $('#setup-form');
  f.innerHTML = campos.map(campoHtml).join('') + '<button type="submit" class="btn btn-primary btn-block">' + textoOk + '</button>' +
    (extras || []).map((x, k) => '<button type="button" class="btn btn-block" id="setup-x' + k + '">' + x[0] + '</button>').join('') +
    (volver ? '<button type="button" class="btn btn-block" id="setup-volver">Cambiar dirección del servidor</button>' : '');
  f.onsubmit = async e => { e.preventDefault(); try { await ok(valores(campos)); } catch (err) { toast(err.message, 'error'); } };
  (extras || []).forEach((x, k) => { $('#setup-x' + k).onclick = x[1]; });
  if (volver) $('#setup-volver').onclick = pasoUrl;
}

function pasoUrl() {
  pintarSetup('Conectá este dispositivo con tu servidor.', [{ n: 'url', label: 'Dirección del servidor (Apps Script)', tipo: 'url', req: true, valor: S.url,
    ph: 'https://script.google.com/macros/s/.../exec', ayuda: 'Es la URL que termina en /exec, la que copiaste al implementar la aplicación web.' }], 'Continuar', async v => {
    const e = await api('acceso.estado', {}, { url: v.url, publico: true });
    S.url = v.url;
    cambiarCache(S.url);
    pasoAcceso(e);
  });
}

/** Según el servidor: crear el primer usuario (instalación nueva o paso desde la clave única) o entrar. */
async function mostrarAcceso(msg) {
  $('#app').classList.add('hidden'); $('#setup').classList.remove('hidden'); cerrarModal();
  if (msg) toast(msg, 'info');
  try { pasoAcceso(await api('acceso.estado', {}, { publico: true })); } catch (e) { toast(e.message, 'error'); pasoUrl(); }
}
function pasoAcceso(e) {
  if (e.usuarios) return pasoEntrar();
  pasoCrearPrincipal(e.clave_vieja);
}

function pasoCrearPrincipal(migrar) {
  const p = PERFILES.find(x => x.url === S.url);
  pintarSetup(migrar ? 'Ahora se entra con usuario y contraseña. Creá tu usuario principal: tus datos no se tocan.' : 'Primer ingreso: creá el usuario principal.', [
    { n: 'nombre', label: 'Tu nombre', req: true },
    { n: 'email', label: 'Tu mail (va a ser tu usuario)', tipo: 'email', req: true, ayuda: 'A este mail te llega el código si algún día te olvidás la contraseña.' },
    { n: 'nueva', label: 'Contraseña', tipo: 'password', req: true, ayuda: 'Mínimo 6 caracteres.' },
    { n: 'repetir', label: 'Repetir contraseña', tipo: 'password', req: true }
  ].concat(migrar ? [{ n: 'clave_actual', label: 'Clave actual (la de siempre)', tipo: 'password', req: true, valor: p && p.clave ? p.clave : '',
    ayuda: 'Para confirmar que sos vos. Después deja de usarse.' }] : []), 'Crear usuario y entrar', async v => {
    if (v.nueva !== v.repetir) throw new Error('Las contraseñas no coinciden.');
    conectado(await api('acceso.crearPrincipal', v, { publico: true }));
  }, true);
}

function pasoEntrar() {
  const p = PERFILES.find(x => x.url === S.url);
  pintarSetup('Ingresá con tu usuario.', [
    { n: 'email', label: 'Mail', tipo: 'email', req: true, valor: p && p.email ? p.email : '' },
    { n: 'clave', label: 'Contraseña', tipo: 'password', req: true }], 'Entrar', async v => {
    conectado(await api('acceso.entrar', v, { publico: true }));
  }, true, [['Me olvidé la contraseña', () => pasoRecuperar($('#f-email').value)]]);
}

function pasoRecuperar(email) {
  pintarSetup('Si sos el usuario principal, te mandamos un código por mail. Si sos el segundo usuario, pedile al principal que te la cambie.', [
    { n: 'email', label: 'Mail del usuario principal', tipo: 'email', req: true, valor: email || '' }], 'Mandarme el código', async v => {
    const r = await api('acceso.recuperar', v, { publico: true });
    toast(r.mensaje, 'info');
    pasoCodigo(v.email);
  }, false, [['Volver', pasoEntrar]]);
}

function pasoCodigo(email) {
  pintarSetup('Ingresá el código que te llegó a ' + email + ' y elegí una contraseña nueva.', [
    { n: 'codigo', label: 'Código de 6 números', req: true },
    { n: 'nueva', label: 'Contraseña nueva', tipo: 'password', req: true, ayuda: 'Mínimo 6 caracteres.' },
    { n: 'repetir', label: 'Repetir contraseña nueva', tipo: 'password', req: true }], 'Cambiar y entrar', async v => {
    if (v.nueva !== v.repetir) throw new Error('Las contraseñas no coinciden.');
    conectado(await api('acceso.restablecer', { email: email, codigo: v.codigo, nueva: v.nueva }, { publico: true }));
  }, false, [['Pedir otro código', () => pasoRecuperar(email)], ['Volver', pasoEntrar]]);
}

async function conectado(r) {
  S.token = r.token; S.usuario = r.usuario; S.cierre = r.cierre;
  vaciarCache();
  S.forzar = true;
  await cargarMaestros();
  S.forzar = false;
  let p = PERFILES.find(x => x.url === S.url);
  if (!p) { p = { nombre: S.config.empresa || 'Versión ' + (PERFILES.length + 1), url: S.url }; PERFILES.push(p); }
  p.nombre = S.config.empresa || p.nombre;
  PERFILES.forEach(x => { x.activo = x === p; });
  guardarSesionPerfil();
  marcarActividad(true);
  iniciarApp(true);
}

async function iniciarApp(yaCargado) {
  if (vencidaPorInactividad()) return sesionCerrada('Se cerró la sesión por inactividad.');
  marcarActividad(true);
  $('#setup').classList.add('hidden'); $('#setup-form').innerHTML = ''; $('#app').classList.remove('hidden');
  pintarNav();
  try {
    if (!yaCargado) await cargarMaestros();
  } catch (e) {
    toast(e.message, 'error');
    if (SESION_CAIDA.test(e.message)) return;
  }
  await ir('inicio');
  if (!yaCargado) refrescarUsuario();
  if (S.modo === 'CLIENTE') await revisarAsistente();
  if (recorridoPendiente() && $('#modal').classList.contains('hidden')) recorrido(0);
  setTimeout(precargar, 500);        // actualiza en segundo plano todo lo guardado
}

// ------------------------------------------------------------ Skins (Configuración → Empresa → Apariencia)
// Vale para toda la empresa: se guarda en su configuración y se ve igual en todos sus dispositivos.
// muestra: [menú, color principal, detalle, fondo]. barra: color de la barra del navegador en el celular.
const TEMAS = [
  { id: 'sipymes', n: 'Sipymes', d: 'Verde azulado con detalles en naranja. El de siempre.', muestra: ['#FAF7F0', '#14737C', '#FF914D', '#F0ECE1'], barra: '#FAF7F0' },
  { id: 'graphite', n: 'Graphite Mist', d: 'Grises oscuros, grises claros y blanco. Sobrio y prolijo.', muestra: ['#2B2F36', '#3A3F47', '#8D949E', '#E9EBEE'], barra: '#2B2F36' },
  { id: 'blackbee', n: 'Black Bee', d: 'Gris oscuro y negro con amarillo. Bien marcado.', muestra: ['#232323', '#1C1C1C', '#F5C400', '#ECECEC'], barra: '#232323' },
  { id: 'midnight-lemon', n: 'Midnight Lemon', d: 'Azul noche con amarillo limón.', muestra: ['#2B2E39', '#3A4256', '#F9CC67', '#E7E9EF'], barra: '#2B2E39' },
  { id: 'arctic', n: 'Arctic Blue', d: 'Azul marino, celeste glaciar y gris piedra.', muestra: ['#112A45', '#112A45', '#25B8D9', '#E3E8ED'], barra: '#112A45' },
  { id: 'volcanic-lime', n: 'Volcanic Lime', d: 'Gris volcánico con verde lima.', muestra: ['#3D3D3D', '#3D3D3D', '#C4E326', '#E2E3E6'], barra: '#3D3D3D' },
  { id: 'phoenix', n: 'Phoenix Fire', d: 'Negro carbón, naranja fuego y arena.', muestra: ['#1C1410', '#B83A0E', '#FF6A1A', '#E9DDC9'], barra: '#1C1410' },
  { id: 'crimson-ink', n: 'Crimson Ink', d: 'Tinta negra, rojo y papel crema.', muestra: ['#1A1A1A', '#B3191B', '#E3261E', '#EAE5DC'], barra: '#1A1A1A' },
  { id: 'demo', n: 'Demo Violet', d: 'Violeta y amarillo: el de la demostración.', muestra: ['#F3F2FA', '#5B2BB5', '#F2B705', '#E9E7F5'], barra: '#F3F2FA', solo: 'DEMO' }
];
function temaEfectivo(t) { return TEMAS.some(x => x.id === t && (!x.solo || x.solo === S.modo)) ? t : (S.modo === 'DEMO' ? 'demo' : 'sipymes'); }
function aplicarTema(t) {
  const id = temaEfectivo(t), x = TEMAS.find(z => z.id === id);
  document.body.dataset.tema = id;
  const tc = document.querySelector('meta[name=theme-color]');
  if (tc) tc.setAttribute('content', x.barra);
}
/** Arriba a la izquierda: con logo propio se ve el negocio; sin logo, Si-Gestión con el nombre del negocio debajo. */
function logoValido(l) { return /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+\/=]+$/.test(l || '') ? l : ''; }
function pintarMarca() {
  const logo = logoValido(S.config.logo), emp = S.config.empresa || 'Si-Gestión', mas = PERFILES.length > 1 ? ' ▾' : '';
  $('#brand-img').src = logo || 'icons/icon-192.png';
  $('#brand-img').classList.toggle('propio', !!logo);
  $('#brand-nombre').textContent = logo ? emp : 'Si-Gestión';
  $('#empresa').textContent = (logo ? 'con Si-Gestión' : emp) + mas;
}

/** Achica la imagen en el navegador (máx. 256 px) para que el logo pese poco y entre en la configuración. */
function achicarLogo(file) {
  return new Promise((res, rej) => {
    if (!/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.type)) return rej(new Error('Elegí una imagen PNG, JPG, WEBP o SVG.'));
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('No se pudo leer la imagen.'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('No se pudo leer la imagen.'));
      img.onload = () => {
        const lado = 256, k = Math.min(1, lado / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        let url = c.toDataURL('image/png');
        if (url.length > 45000) url = c.toDataURL('image/jpeg', 0.85);
        if (url.length > 45000) url = c.toDataURL('image/jpeg', 0.6);
        if (url.length > 45000) return rej(new Error('La imagen es muy pesada aun achicada. Probá con otra más simple.'));
        res(url);
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

function logoHtml() {
  const l = logoValido(S.config.logo);
  return '<section class="card"><h2>Logo</h2><div class="logo-fila"><div class="logo-prev">' + (l ? '<img src="' + esc(l) + '" alt="Logo">' : '<span class="muted small">Sin logo</span>') + '</div>' +
    '<div><p class="small">Aparece arriba a la izquierda y en los PDF (estados de cuenta e informes). Se achica solo; conviene que sea cuadrado o apaisado y con fondo blanco o transparente.</p>' +
    '<div class="acciones" style="margin-top:10px"><label class="btn btn-sm">' + ico('upload') + ' ' + (l ? 'Cambiar logo' : 'Subir logo') + '<input type="file" id="logo-archivo" accept="image/*" hidden></label>' +
    (l ? boton('logoQuitar', 'Quitar', 'delete', '', 'btn-sm') : '') + '</div></div></div></section>';
}

function temasHtml() {
  const act = temaEfectivo(S.config.tema);
  return '<section class="card"><h2>Apariencia</h2><div class="temas">' + TEMAS.filter(x => !x.solo || x.solo === S.modo).map(x =>
    '<button type="button" class="tema' + (x.id === act ? ' on' : '') + '" data-act="temaElegir" data-t="' + x.id + '">' +
    '<span class="tema-muestra">' + x.muestra.map(c => '<span style="background:' + c + '"></span>').join('') + '</span>' +
    '<b>' + esc(x.n) + (x.id === act ? ' ' + ico('check_circle') : '') + '</b><small>' + esc(x.d) + '</small></button>').join('') + '</div>' +
    '<p class="muted small" style="margin-top:10px">Cambia los colores para toda la empresa, en todos sus dispositivos. No toca los datos.</p></section>';
}

// ------------------------------------------------------------ Ayuda (bloque 6)
// Manual por pantalla, preguntas frecuentes y glosario. m: solo en ese modo ('COMPLETO', 'CLIENTE', 'DEMO'); ri: solo si es responsable inscripto.
const AYUDA = [
  { id: 'inicio', t: 'Inicio', ico: 'home', txt: [
    'Es el resumen del día: cuánto hay en Tesorería (caja, banco y billeteras), cuánto te deben tus clientes, cuánto les debés a tus proveedores y el resultado del mes.',
    'Abajo ves los vencimientos de los próximos 7 días y los avisos de clientes que pasaron su fecha límite sin pagar. Por cada comprobante vencido también te llega un mail, una sola vez.',
    'Los saldos nunca se escriben a mano: el sistema los calcula siempre a partir de los comprobantes, cobros y pagos.'] },
  { id: 'clientes', t: 'Clientes', ico: 'groups', txt: [
    '<b>Nuevo cliente</b>: nombre, CUIT, condición frente al IVA, datos de contacto y el día límite de cobro. Si no le ponés día, se usa el general de Configuración → Empresa.',
    'En la <b>ficha</b> de cada cliente ves sus datos, sus abonos y su cuenta corriente.',
    '<b>Abonos</b> (lo que le cobrás todos los meses): con "Nuevo abono o aumento" ponés el importe y desde qué fecha rige. Un aumento es un abono nuevo con su fecha: el anterior queda en el historial. Para dejar de cobrarle, cargá un abono en 0.',
    'El día 1 de cada mes el sistema genera solo las facturas internas de los abonos vigentes, sin duplicar.',
    'Un cliente no se borra: si ya no trabajás con él, lo pasás a inactivo desde Editar.'] },
  { id: 'ventas', t: 'Ventas', ico: 'receipt_long', txt: [
    '<b>Nuevo comprobante</b>: factura interna, nota de débito o nota de crédito. El número lo pone el sistema: correlativo, sin repetir ni saltear.',
    'Son comprobantes internos, <b>no tienen efecto fiscal</b>: no reemplazan la factura de ARCA. Si querés, anotás el número de la factura real en cada uno.',
    { ri: true, h: 'Como sos responsable inscripto, cargás el neto de cada alícuota (21 %, 10,5 %, 27 %), lo no gravado o exento y otros tributos; el IVA y el total se calculan solos.' },
    'Si el comprobante es en dólares, elegís la moneda y el tipo de cambio: se registra en pesos y queda guardado el importe original.',
    '<b>Generar abonos</b> crea a mano las facturas de abono del mes, si no se generaron. Nunca duplica.',
    '<b>Anular</b>: un comprobante mal cargado no se borra, se anula. Conserva su número y deja de sumar en los saldos.',
    '<b>Importar de ARCA</b>: bajá de ARCA, en "Mis Comprobantes", el archivo de <b>emitidos</b> (Excel o CSV) y subilo acá. Ves cada comprobante marcado como nuevo, ya importado, posible duplicado o con error; elegís el concepto y si quedan pendientes o cobrados. Lo ya importado no se vuelve a cargar aunque subas el mismo archivo.',
    'Si ARCA trae comprobantes sin cliente, quedan en "Cliente sin identificar" y se los asignás después desde Importar de ARCA → "Asignarlas ahora".'] },
  { id: 'cobrar', t: 'Cuentas a cobrar', ico: 'request_quote', txt: [
    'Muestra cuánto te debe cada cliente y qué comprobantes tiene pendientes.',
    '<b>Cobrar</b> registra un recibo: elegís en qué cuenta entra la plata (caja, banco, billetera) y a qué comprobantes se aplica. Si el cliente pagó de más, lo que sobra queda <b>a cuenta</b>, y lo aplicás después con "Aplicar".',
    'La <b>cuenta corriente</b> muestra todos los movimientos del cliente con su saldo, y el <b>estado de cuenta</b> la descarga en PDF para mandársela.',
    'Si un cobro estuvo mal, anulás el recibo y lo cargás de nuevo: la plata sale de la cuenta y el comprobante vuelve a quedar pendiente.',
    { m: 'COMPLETO', h: 'Al cobrar, podés anotar en el momento cuánto retirás para vos: el retiro pasa a tu app de gastos.' }] },
  { id: 'compras', t: 'Compras', ico: 'shopping_cart', txt: [
    'Acá cargás proveedores y comprobantes de compra o de gasto. Al cargar uno, el sistema te pregunta si ya está pagado: si sí, se registra el pago en el mismo paso; si no, queda pendiente.',
    { ri: true, h: 'Como sos responsable inscripto, el IVA de las compras es crédito fiscal y no suma como costo; el costo es el neto más lo no gravado o exento.' },
    '<b>Importar de ARCA</b>: igual que en ventas, pero con el archivo de comprobantes <b>recibidos</b>.',
    'Si elegís un archivo que no corresponde (por ejemplo, ventas desde Compras), un cartel rojo te frena y te pide confirmarlo a propósito.'] },
  { id: 'pagar', t: 'Cuentas a pagar', ico: 'outbox', txt: [
    'Muestra cuánto le debés a cada proveedor y qué comprobantes tenés pendientes.',
    '<b>Pagar</b> registra el pago: de qué cuenta sale la plata y a qué comprobantes se aplica. Funciona igual que los cobros, pero al revés.'] },
  { id: 'tesoreria', t: 'Tesorería', ico: 'account_balance', txt: [
    'Tus cuentas de dinero (caja, bancos y billeteras virtuales) con su saldo y sus movimientos.',
    'Los cobros y pagos generan sus movimientos solos. Si uno está mal, se anula desde el recibo o el pago que lo generó.',
    '<b>Movimiento</b>: un ingreso o egreso que no viene de una venta o compra (por ejemplo, un interés del banco).',
    '<b>Transferencia</b>: pasar plata de una cuenta a otra (por ejemplo, depositar la caja en el banco).',
    { m: 'COMPLETO', h: '<b>Retiro</b>: plata que sacás para vos. Pasa sola a tu app de gastos.' }] },
  { id: 'informes', t: 'Informes', ico: 'bar_chart', txt: [
    '<b>Rentabilidad por mes</b>: ingresos menos gastos de cada mes, con el margen.',
    '<b>Ventas por concepto</b> y <b>Gastos por concepto</b>: en qué se va y de dónde viene la plata, agrupado por rubro.',
    '<b>Saldos</b>: cuánto te debe cada cliente y cuánto debés a cada proveedor a una fecha.',
    { m: 'COMPLETO', h: '<b>Cobrado vs. retirado</b>: por cliente, lo que cobraste y lo que ya retiraste.' },
    { ri: true, h: '<b>Posición de IVA</b>: débito, crédito y saldo del mes. Es informativo: no reemplaza la declaración jurada.' },
    'Todos se descargan en Excel o en PDF.'] },
  { id: 'config', t: 'Configuración', ico: 'settings', txt: [
    'Está ordenada en secciones, de lo general a lo particular: Empresa, Conceptos y cuentas, Usuarios y seguridad y, al final, Este dispositivo.',
    '<b>Conceptos</b>: clasifican lo que cargás. Los de ingreso se usan en ventas y los de gasto en compras; el rubro los agrupa en los informes.',
    '<b>Usuarios</b>: hasta 2. El principal tiene todos los permisos y le elige al segundo qué puede hacer.',
    '<b>Cierre automático</b>: cierra la sesión sola si no se usa la app. Conviene si la compu la usa más de una persona.',
    '<b>Apariencia</b> (en Empresa): elegís los colores de la app entre varios estilos. Vale para toda la empresa y no toca los datos.',
    '<b>Tus datos y copias</b>: descargás todo en Excel en un clic y ves la copia de seguridad semanal. <b>Registro de cambios</b>: quién cargó, anuló o cambió qué, y cuándo.',
    { m: 'CLIENTE', h: '<b>Licencia</b>: tu código de licencia y su estado. Se consulta sola una vez por día; solo viaja el código.' },
    { m: 'COMPLETO', h: '<b>Licencias y copias para clientes</b>, <b>Vínculos con otras apps</b> (MAESTRA y app de gastos) y <b>Copias de seguridad</b> están solo en tu versión.' }] }
];

const PREGUNTAS = [
  ['¿Por qué no puedo borrar un comprobante?', 'Para que la información sea confiable, nada se borra: se anula. El comprobante anulado conserva su número, así la numeración no tiene saltos, y deja de sumar en los saldos.'],
  ['Me equivoqué al cargar un cobro o un pago. ¿Qué hago?', 'Anulá el recibo o el pago y cargalo de nuevo bien. La plata vuelve a la cuenta y los comprobantes quedan pendientes otra vez.'],
  ['¿Esto factura en ARCA?', 'No. Si-Gestión lleva tus cuentas, pero la factura fiscal se hace en ARCA (por ejemplo, con "Comprobantes en línea"). Después podés traer esas facturas con "Importar de ARCA" para no cargarlas dos veces.'],
  ['¿Dónde están mis datos?', 'En una planilla de Google en tu propio Drive. Son tuyos y nadie más los ve. Además, una vez por semana se hace una copia en la carpeta "Si-Gestión - Respaldos".'],
  ['¿Me puedo llevar todos mis datos?', 'Sí, cuando quieras: Configuración → Tus datos y copias → "Descargar en Excel". Baja todo en un archivo, incluso si el sistema está en solo lectura.'],
  ['¿Cómo sé quién cargó o anuló algo?', 'En Configuración → Registro de cambios queda anotado qué se hizo, quién y cuándo. Lo ve solo el usuario principal.'],
  ['Me olvidé la contraseña.', 'En la pantalla de entrada tocá "Me olvidé la contraseña": le llega un código por mail al usuario principal. Si el que se la olvidó es el segundo usuario, el principal se la cambia desde Configuración → Usuarios y seguridad.'],
  ['¿Lo puedo usar en el celular?', 'Sí. Abrí la app en el navegador del celular, agregala a la pantalla principal y entrá con tu mismo usuario. Lo que cargás en un lado aparece en el otro.'],
  ['Un cliente me pagó de más o por adelantado.', 'Al registrar el cobro, lo que sobra queda a cuenta del cliente. Cuando tenga una factura nueva, en su cuenta corriente tocás "Aplicar" y se descuenta.'],
  ['¿Cómo le aumento el abono a un cliente?', 'En su ficha, "Nuevo abono o aumento", con el importe nuevo y desde qué fecha rige. El abono anterior queda en el historial.'],
  ['Importé de ARCA y quedaron ventas sin cliente.', 'ARCA trae en blanco los comprobantes sin destinatario. Andá a Ventas → Importar de ARCA → "Asignarlas ahora" y elegí el cliente de cada una.'],
  ['Se cerró la sesión sola.', 'Está activado el cierre automático por inactividad. Lo podés cambiar o apagar en Configuración → Usuarios y seguridad.'],
  ['Veo una banda amarilla o roja arriba.', 'Avisa sobre la licencia: amarilla, que hay algo para resolver antes de una fecha; roja, que el sistema está en solo lectura. En solo lectura podés ver y exportar todo, pero no cargar. Tocá "Ver licencia" para el detalle.', 'CLIENTE'],
  ['No veo un cambio que acabo de hacer.', 'Recargá la página (en la compu, Ctrl+F5). Si sigue igual, cerrá la app y volvé a abrirla.']
];

const GLOSARIO = [
  ['Factura interna', 'Comprobante de venta del sistema, sin efecto fiscal. Registra lo que te deben.'],
  ['Nota de crédito', 'Resta a lo que te deben (o a lo que debés): una devolución, un descuento o una corrección.'],
  ['Nota de débito', 'Suma a lo que te deben: un recargo, un interés o algo que faltó facturar.'],
  ['Recibo', 'Comprobante de un cobro. El de una compra se llama pago.'],
  ['Imputar o aplicar', 'Indicar a qué comprobantes corresponde un cobro, un pago o un crédito.'],
  ['A cuenta', 'Plata cobrada o pagada que todavía no se aplicó a ningún comprobante.'],
  ['Anular', 'Dejar sin efecto un comprobante. No se borra: conserva su número.'],
  ['Abono', 'Importe fijo que un cliente paga todos los meses. Genera una factura interna el día 1.'],
  ['Día límite', 'Día del mes hasta el que un cliente puede pagar antes de que aparezca el aviso.'],
  ['Concepto', 'Para qué es una venta o un gasto (por ejemplo, "Alquiler"). Se agrupan en rubros.'],
  ['Cuenta de tesorería', 'Donde está la plata: caja, banco o billetera virtual.'],
  ['Neto gravado', 'Importe sin IVA sobre el que se calcula el impuesto.', true],
  ['No gravado o exento', 'Parte de un comprobante que no lleva IVA.', true],
  ['Otros tributos', 'Percepciones y retenciones de un comprobante, en un solo importe.', true],
  ['Tipo de cambio', 'Cuántos pesos vale un dólar en un comprobante en moneda extranjera.'],
  ['Rentabilidad', 'Ingresos menos gastos de un período. Si sos responsable inscripto, sin IVA.']
];

function ayudaVale(x) { return x && (typeof x === 'string' || ((!x.m || x.m === S.modo) && (!x.ri || esRI()))); }
function ayudaSeccion(a) {
  return '<section class="card ay-sec" id="ay-' + a.id + '"><h2>' + ico(a.ico) + ' ' + esc(a.t) + '</h2>' +
    a.txt.filter(ayudaVale).map(x => '<p>' + (typeof x === 'string' ? x : x.h) + '</p>').join('') + '</section>';
}

VISTAS.ayuda = async function (sec) {
  const secs = AYUDA;
  $('#main').innerHTML =
    '<div class="ay-buscar"><span class="material-symbols-rounded">search</span><input id="ay-q" type="search" placeholder="Buscar en la ayuda… (por ejemplo: anular, abono, ARCA)" autocomplete="off"></div>' +
    '<div class="ay-indice">' + secs.map(a => '<button type="button" class="chip" data-act="ayIr" data-s="' + a.id + '">' + esc(a.t) + '</button>').join('') +
      '<button type="button" class="chip" data-act="ayIr" data-s="preguntas">Preguntas frecuentes</button><button type="button" class="chip" data-act="ayIr" data-s="glosario">Glosario</button>' +
      '<button type="button" class="chip azul" data-act="recorrido">' + ico('tour') + ' Recorrido de primeros pasos</button></div>' +
    '<div id="ay-cont">' + secs.map(ayudaSeccion).join('') +
    '<section class="card ay-sec" id="ay-preguntas"><h2>' + ico('quiz') + ' Preguntas frecuentes</h2>' +
      PREGUNTAS.filter(p => !p[2] || p[2] === S.modo).map(p => '<details class="ay-faq"><summary>' + esc(p[0]) + '</summary><p>' + esc(p[1]) + '</p></details>').join('') + '</section>' +
    '<section class="card ay-sec" id="ay-glosario"><h2>' + ico('menu_book') + ' Glosario</h2><dl class="ay-glos">' +
      GLOSARIO.filter(g => !g[2] || esRI()).map(g => '<div><dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd></div>').join('') + '</dl></section></div>' +
    '<p class="muted small" id="ay-nada" style="display:none">No encontré nada con esa palabra. Probá con otra o mirá las preguntas frecuentes.</p>';
  $('#ay-q').addEventListener('input', e => {
    const sin = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // sin mayúsculas ni tildes
    let q = sin(e.target.value.trim()); if (q.length >= 5) q = q.slice(0, -1);   // "anular" encuentra también "anulá" y "anulás"
    let alguno = false;
    document.querySelectorAll('#ay-cont .ay-sec').forEach(s => {
      const partes = s.querySelectorAll('p, details, dl > div');
      let hay = !q || sin(s.querySelector('h2').textContent).indexOf(q) >= 0;
      partes.forEach(p => { const ok = !q || sin(p.textContent).indexOf(q) >= 0; p.style.display = ok || hay ? '' : 'none'; if (ok && q) { hay = true; if (p.tagName === 'DETAILS') p.open = true; } });
      if (q && !hay) partes.forEach(p => { p.style.display = 'none'; });
      s.style.display = hay ? '' : 'none'; alguno = alguno || hay;
    });
    $('#ay-nada').style.display = alguno ? 'none' : '';
  });
  if (sec) ayudaMostrar(sec);
};

function ayudaMostrar(id) {
  const el = $('#ay-' + id); if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.add('ay-marca'); setTimeout(() => el.classList.remove('ay-marca'), 1600);
}

/** Botón "?" de arriba: la ayuda de la pantalla en la que estás. */
function ayudaAqui() {
  const v = PADRE[S.vista] || S.vista, a = AYUDA.find(x => x.id === v);
  if (!a) return ir('ayuda');
  abrirModal(ayudaSeccion(a).replace('class="card ay-sec"', 'class="ay-sec"') +
    '<div class="modal-pie"><button type="button" class="btn" data-act="cerrar">Cerrar</button>' +
    '<button type="button" class="btn btn-primary" data-act="ayudaToda" data-s="' + a.id + '">' + ico('help') + ' Ver toda la ayuda</button></div>');
}

// Recorrido de primeros pasos: la primera vez que se entra en cada dispositivo (y cuando se pide desde Ayuda).
const RECORRIDO = [
  ['waving_hand', 'Bienvenido a Si-Gestión', 'Te muestro en un minuto cómo se usa. Lo podés volver a ver cuando quieras desde Ayuda.'],
  ['menu', 'El menú', 'A la izquierda (en el celular, abajo) están las pantallas: Clientes y Ventas para lo que te deben, Compras para lo que debés, Tesorería para tu plata e Informes para ver cómo te va.'],
  ['receipt_long', 'Cargar una venta', 'En Ventas → "Nuevo comprobante". Si tus clientes pagan todos los meses lo mismo, cargales un abono en su ficha y las facturas se generan solas el día 1.'],
  ['payments', 'Registrar un cobro', 'En Cuentas a cobrar → "Cobrar": elegís el cliente, en qué cuenta entra la plata y qué comprobantes paga. Los saldos se actualizan solos.'],
  ['block', 'Nada se borra', 'Si algo quedó mal, se anula y se carga de nuevo. Así siempre podés ver qué pasó.'],
  ['help', 'Si tenés dudas', 'Tocá el signo de pregunta de arriba: te muestra la ayuda de la pantalla en la que estás.']
];
function recorrido(paso) {
  paso = paso || 0;
  const r = RECORRIDO[paso], ult = paso === RECORRIDO.length - 1;
  const fin = () => { try { localStorage.setItem('sg_recorrido', '1'); } catch (e) { /* sin almacenamiento */ } cerrarModal(); };
  abrirModal('<div class="cruce"><div class="cruce-ico info">' + ico(r[0]) + '</div><h2>' + esc(r[1]) + '</h2><p>' + esc(r[2]) + '</p>' +
    '<div class="rec-puntos">' + RECORRIDO.map((x, i) => '<span class="' + (i === paso ? 'on' : '') + '"></span>').join('') + '</div></div>' +
    '<div class="modal-pie">' + (ult ? '' : '<button type="button" class="btn" id="rec-saltar">Saltear</button>') +
    (paso ? '<button type="button" class="btn" id="rec-atras">Atrás</button>' : '') +
    '<button type="button" class="btn btn-primary" id="rec-sig">' + (ult ? 'Empezar' : 'Siguiente') + '</button></div>');
  if ($('#rec-saltar')) $('#rec-saltar').onclick = fin;
  if ($('#rec-atras')) $('#rec-atras').onclick = () => recorrido(paso - 1);
  $('#rec-sig').onclick = () => ult ? fin() : recorrido(paso + 1);
}
function recorridoPendiente() { try { return !localStorage.getItem('sg_recorrido'); } catch (e) { return false; } }

// ------------------------------------------------------------ Alta de un negocio nuevo (bloque 5)
/** En la copia de un negocio: asistente del primer ingreso, o los términos si cambiaron. */
async function revisarAsistente() {
  let a;
  try { a = await api('asistente.estado'); } catch (e) { return; }
  if (a.pendiente) {
    if (!esPrincipal()) return toast('Falta que el usuario principal complete la configuración inicial.', 'info');
    return asistente(a);
  }
  if (a.terminos_pendientes && esPrincipal()) aceptarTerminosNuevos(a.terminos);
}

function terminosHtml(t) {
  return '<div class="terminos">' + t.texto.map((x, i) => '<p><b>' + (i + 1) + '. ' + esc(x[0]) + '.</b> ' + esc(x[1]) + '</p>').join('') +
    '<p class="muted small">Versión ' + esc(t.version) + '</p></div>';
}

function aceptarTerminosNuevos(t) {
  S.modalFijo = true;
  abrirModal('<h2>Términos y condiciones actualizados</h2><p class="small">Cambiaron los términos de uso. Para seguir, leelos y aceptalos.</p>' + terminosHtml(t) +
    '<label class="check asis-ok"><input type="checkbox" id="ter-ok"><span>Leí y acepto los términos y condiciones.</span></label>' +
    '<div class="modal-pie"><button type="button" class="btn btn-primary" id="ter-si" disabled>Aceptar</button></div>', true);
  $('#ter-ok').onchange = e => { $('#ter-si').disabled = !e.target.checked; };
  $('#ter-si').onclick = async () => { try { await api('terminos.aceptar', { version: t.version }); cerrarModal(); toast('Términos aceptados.', 'ok'); } catch (e) { toast(e.message, 'error'); } };
}

/** Asistente del primer ingreso: 5 pasos y se guarda todo junto al final. */
function asistente(a) {
  S.modalFijo = true;
  const st = { paso: 0, terminos: false, empresa: a.empresa || '', cuit: '', email_avisos: (S.usuario && S.usuario.email) || '', responsable_inscripto: false, licencia_codigo: '',
    cuentas: a.cuentas.map(c => Object.assign({ si: true }, c)), otra: '', otra_tipo: 'BANCO', rubro: '', conceptos: [] };
  const PASOS = ['Términos', 'Tu negocio', 'Licencia', 'Cuentas', 'Rubro'];
  const leer = () => {
    const v = id => { const el = $('#' + id); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : undefined; };
    if (st.paso === 0) st.terminos = v('asis-ter');
    if (st.paso === 1) { st.empresa = v('asis-emp'); st.cuit = v('asis-cuit'); st.email_avisos = v('asis-mail'); st.responsable_inscripto = v('asis-ri'); }
    if (st.paso === 2) st.licencia_codigo = v('asis-lic');
    if (st.paso === 3) { document.querySelectorAll('.asis-cta').forEach(c => { st.cuentas[c.dataset.i].si = c.checked; }); st.otra = v('asis-otra'); st.otra_tipo = v('asis-otra-tipo'); }
    if (st.paso === 4) document.querySelectorAll('.asis-con').forEach(c => { st.conceptos[c.dataset.i].si = c.checked; });
  };
  const valido = () => {
    if (st.paso === 0 && !st.terminos) return 'Para usar el sistema tenés que aceptar los términos y condiciones.';
    if (st.paso === 1 && !st.empresa) return 'Poné el nombre del negocio.';
    if (st.paso === 1 && st.cuit && st.cuit.replace(/\D/g, '').length !== 11) return 'El CUIT tiene 11 números (o dejalo vacío).';
    if (st.paso === 2 && st.licencia_codigo && !/^SG-[0-9A-F]{4}(-[0-9A-F]{4}){3}$/i.test(st.licencia_codigo.replace(/\s+/g, ''))) return 'El código tiene que ser como SG-XXXX-XXXX-XXXX-XXXX (o dejalo vacío).';
    if (st.paso === 3 && !st.cuentas.some(c => c.si) && !st.otra) return 'Elegí al menos una cuenta.';
    if (st.paso === 4 && !st.rubro) return 'Elegí el rubro.';
    if (st.paso === 4 && !st.conceptos.some(c => c.si && c.tipo === 'INGRESO')) return 'Dejá al menos un concepto de ingreso.';
    if (st.paso === 4 && !st.conceptos.some(c => c.si && c.tipo === 'GASTO')) return 'Dejá al menos un concepto de gasto.';
    return '';
  };
  const cuerpo = () => {
    if (st.paso === 0) return '<p class="small">Antes de empezar, leé las condiciones de uso del sistema.</p>' + terminosHtml(a.terminos) +
      '<label class="check asis-ok"><input type="checkbox" id="asis-ter"' + (st.terminos ? ' checked' : '') + '><span>Leí y acepto los términos y condiciones.</span></label>';
    if (st.paso === 1) return '<div class="form">' +
      campoHtml({ n: 'x', label: 'Nombre del negocio', valor: st.empresa, req: true }).replace('f-x', 'asis-emp').replace('f-x', 'asis-emp') +
      campoHtml({ n: 'y', label: 'CUIT (opcional)', valor: st.cuit, ph: '20-12345678-9' }).replace(/f-y/g, 'asis-cuit') +
      campoHtml({ n: 'z', label: 'Mail para avisos', tipo: 'email', valor: st.email_avisos, ayuda: 'Ahí llegan los avisos de clientes que no pagaron a tiempo.' }).replace(/f-z/g, 'asis-mail') +
      '<label class="check asis-item"><input type="checkbox" id="asis-ri"' + (st.responsable_inscripto ? ' checked' : '') + '> Soy responsable inscripto en IVA (si sos monotributista, dejalo sin tildar)</label></div>';
    if (st.paso === 2) return '<p class="small">Cargá el código que te dio Sipymes. Si todavía no lo tenés, dejalo vacío: el sistema funciona 15 días y lo cargás después en Configuración → Licencia.</p>' +
      '<div class="campo"><label for="asis-lic">Código de licencia</label><input id="asis-lic" type="text" class="mono" placeholder="SG-XXXX-XXXX-XXXX-XXXX" value="' + esc(st.licencia_codigo) + '" autocomplete="off" style="text-transform:uppercase"></div>' +
      '<p class="muted small">Para controlar la licencia solo viaja este código: ningún dato de tu negocio sale de tu cuenta.</p>';
    if (st.paso === 3) return '<p class="small">¿Dónde tenés la plata? Cada una es una cuenta de Tesorería. Después podés agregar más.</p>' +
      st.cuentas.map((c, i) => '<label class="check asis-item"><input type="checkbox" class="asis-cta" data-i="' + i + '"' + (c.si ? ' checked' : '') + '> ' + esc(c.nombre) + ' <span class="chip">' + esc(c.tipo) + '</span></label>').join('') +
      '<div class="filtros" style="margin-top:8px"><div class="campo"><label for="asis-otra">Otra (opcional)</label><input id="asis-otra" type="text" placeholder="Ej.: Banco Galicia" value="' + esc(st.otra) + '"></div>' +
      '<div class="campo"><label for="asis-otra-tipo">Tipo</label>' + selectHtml('asis-otra-tipo', [['BANCO', 'Banco'], ['BILLETERA', 'Billetera virtual'], ['CAJA', 'Caja']], st.otra_tipo) + '</div></div>';
    return '<div class="campo"><label for="asis-rubro">¿A qué se dedica el negocio?</label>' + selectHtml('asis-rubro', a.rubros.map(r => [r.id, r.nombre]), st.rubro, '', 'Elegí…') + '</div>' +
      (st.rubro ? '<p class="small">Te sugerimos estos conceptos para clasificar ventas y gastos. Destildá los que no uses; después podés agregar o cambiar en Configuración.</p><div class="dos">' +
        ['INGRESO', 'GASTO'].map(t => '<div><h3 class="small">' + (t === 'INGRESO' ? 'Ingresos (ventas)' : 'Gastos (compras)') + '</h3>' +
          st.conceptos.map((c, i) => c.tipo !== t ? '' : '<label class="check asis-item"><input type="checkbox" class="asis-con" data-i="' + i + '"' + (c.si ? ' checked' : '') + '> ' + esc(c.nombre) + '</label>').join('') + '</div>').join('') + '</div>' : '');
  };
  const pintar = () => {
    abrirModal('<div class="asis-pasos">' + PASOS.map((p, i) => '<span class="' + (i < st.paso ? 'hecho' : i === st.paso ? 'actual' : '') + '"><b>' + (i + 1) + '</b>' + p + '</span>').join('') + '</div>' +
      '<h2>' + (st.paso === 0 ? 'Bienvenido a Si-Gestión' : PASOS[st.paso]) + '</h2>' + cuerpo() +
      '<div class="modal-pie">' + (st.paso ? '<button type="button" class="btn" id="asis-atras">Atrás</button>' : '') +
      '<button type="button" class="btn btn-primary" id="asis-sig">' + (st.paso === PASOS.length - 1 ? 'Terminar' : 'Siguiente') + '</button></div>', true);
    if (st.paso === 0) { const t = $('#asis-ter'), b = $('#asis-sig'); b.disabled = !t.checked; t.onchange = () => { b.disabled = !t.checked; }; }
    if (st.paso === 4) $('#asis-rubro').onchange = e => {
      st.rubro = e.target.value; const r = a.rubros.find(x => x.id === st.rubro);
      st.conceptos = r ? r.conceptos.map(c => Object.assign({ si: true }, c)) : []; pintar();
    };
    if ($('#asis-atras')) $('#asis-atras').onclick = () => { leer(); st.paso--; pintar(); };
    $('#asis-sig').onclick = async () => {
      leer();
      const err = valido(); if (err) return toast(err, 'error');
      if (st.paso < PASOS.length - 1) { st.paso++; return pintar(); }
      const cuentas = st.cuentas.filter(c => c.si).map(c => ({ nombre: c.nombre, tipo: c.tipo }));
      if (st.otra) cuentas.push({ nombre: st.otra, tipo: st.otra_tipo });
      try {
        $('#asis-sig').disabled = true;
        const r = await api('asistente.guardar', { terminos: true, version: a.terminos.version, empresa: st.empresa, cuit: st.cuit, email_avisos: st.email_avisos,
          responsable_inscripto: st.responsable_inscripto, licencia_codigo: st.licencia_codigo.replace(/\s+/g, ''), rubro: st.rubro, cuentas: cuentas,
          conceptos: st.conceptos.filter(c => c.si).map(c => ({ nombre: c.nombre, tipo: c.tipo, rubro: c.rubro })) });
        cerrarModal();
        toast('¡Listo! Ya podés empezar a cargar.' + (r.error_licencia ? ' La licencia no se pudo consultar: ' + r.error_licencia : ''), r.error_licencia ? 'error' : 'ok');
        S.forzar = true; await cargarMaestros(); await ir('inicio');
        if (recorridoPendiente()) recorrido(0);
      } catch (e) { toast(e.message, 'error'); $('#asis-sig').disabled = false; }
    };
  };
  pintar();
}

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo instalable */ });
if (S.url && S.token) iniciarApp(false); else if (S.url) mostrarAcceso(); else mostrarSetup();
