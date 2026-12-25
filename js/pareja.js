// =========================================================
//  PAREJA · enlazar dos cuentas y ver cuándo está ocupado el otro.
//
//  Cada uno sigue teniendo sus datos privados (usuarios/{uid}).
//  Además, cada app publica en Firestore SOLO sus horas ocupadas
//  de las próximas semanas, sin decir qué son:
//    compartido/{uid} = { nombre, pareja: uidDelOtro | null,
//                         desde: 'AAAA-MM-DD', ocupado: { 'AAAA-MM-DD': [inicio, fin, inicio, fin…] (minutos) },
//                         nombres?: { 'AAAA-MM-DD': ['inicio|fin|qué'] } (solo si esa persona ha querido: pareja.conNombres),
//                         actualizado }
//  y solo lo puede leer la persona cuyo uid está en «pareja».
//
//  Para enlazarse, uno genera un código y el otro lo escribe:
//    codigos/{CODIGO} = { uid, nombre, creado, aceptadoPor?, nombreAceptado? }
//  Quien generó el código ve que lo han aceptado, se enlaza y lo borra.
//
//  En los datos privados (sincronizados entre sus dispositivos):
//    pareja: null | { codigo, creado }          (código esperando)
//                 | { uid, nombre, visto?, conNombres? }     (enlazados; visto = ya se ha leído su horario)
//
//  La conexión con Firebase la da sync.js con usarNube(); sin ella
//  (sin cuenta o sin conexión) se muestra lo último que se recibió.
// =========================================================

import { datos, cambiar, alCambiar } from './store.js';
import { aMin, duracionDe, excepcionDe, bloquesActivos } from './horario.js';
import { eventosGoogle } from './google.js';
import { citasDelDia } from './varios-dias.js';
import {
  aISO, sumarDias, hoyISO, desdeISO,
} from './fechas.js';

const DIAS_COMPARTIDOS = 42; // seis semanas
const CADUCA_DIAS = 7;
const CLAVE_CACHE = 'ano-en-curso:pareja'; // lo último que llegó de su horario (por dispositivo)
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I/L, que se confunden

let nube = null;
let conexion = 'sin-nube'; // 'sin-nube' | 'esperando' | 'ok' | 'sin-acceso'
let recibido = leerCache();  // { uid, nombre, ocupado, desde, actualizado }
let ultimoPublicado = '';
let dejarCodigo = null;
let dejarPareja = null;
let reintento = null;
let temporizador = null;
let claveVigilada = null; // código o uid que se está escuchando
const oyentes = new Set();

function leerCache() {
  try { return JSON.parse(localStorage.getItem(CLAVE_CACHE)) || null; } catch { return null; }
}
function guardarCache(x) {
  recibido = x;
  if (x) localStorage.setItem(CLAVE_CACHE, JSON.stringify(x));
  else localStorage.removeItem(CLAVE_CACHE);
}
const avisar = () => oyentes.forEach((fn) => fn());

export function alCambiarPareja(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

// ---------- Mis horas ocupadas (lo único que se comparte) ----------

// Une intervalos que se pisan o se tocan: [[540,600],[590,700]] → [[540,700]]
export function unir(intervalos) {
  const orden = intervalos.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  return orden.reduce((r, [a, b]) => {
    const ultimo = r.at(-1);
    if (ultimo && a <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], b);
    else r.push([a, b]);
    return r;
  }, []);
}

// Ocupado de un día: ocupaciones fijas, citas, tareas con hora y viajes.
export function ocupadoDelDia(d, iso) {
  const h = d.horario;
  const excepcion = excepcionDe(h, iso);
  if (excepcion?.modo === 'nada') return [[0, 24 * 60]]; // viaje o vacaciones: todo el día
  const tramos = [];
  bloquesActivos(h, iso, excepcion).forEach((b) => tramos.push([aMin(b.inicio), aMin(b.fin)]));
  citasDelDia(h, iso).forEach((p) => tramos.push([aMin(p.inicio), aMin(p.fin)]));
  eventosGoogle(d, iso).forEach((e) => tramos.push([e.inicio, e.fin])); // solo la hora, nunca el título
  (d.tareas[iso] || []).filter((t) => t.hora).forEach((t) => {
    const inicio = aMin(t.hora);
    tramos.push([inicio, Math.min(24 * 60, inicio + duracionDe(t))]);
  });
  return unir(tramos);
}

// Lo mismo, diciendo qué es cada cosa. Lo de Google y los viajes van sin nombre.
function conNombreDelDia(d, iso) {
  const h = d.horario;
  const excepcion = excepcionDe(h, iso);
  if (excepcion?.modo === 'nada') return ['0|1440|'];
  const linea = (a, b, texto) => (b > a ? `${a}|${b}|${String(texto || '').slice(0, 60)}` : '');
  return [
    ...bloquesActivos(h, iso, excepcion).map((b) => linea(aMin(b.inicio), aMin(b.fin), b.nombre)),
    ...citasDelDia(h, iso).map((p) => linea(aMin(p.inicio), aMin(p.fin), p.nombre)),
    ...eventosGoogle(d, iso).map((e) => linea(e.inicio, e.fin, '')),
    ...(d.tareas[iso] || []).filter((x) => x.hora).map((x) => linea(aMin(x.hora), Math.min(24 * 60, aMin(x.hora) + duracionDe(x)), x.texto)),
  ].filter(Boolean);
}
const nombresPropios = (d) => Object.fromEntries(Array.from({ length: DIAS_COMPARTIDOS }, (_, i) => aISO(sumarDias(desdeISO(hoyISO()), i)))
  .map((iso) => [iso, conNombreDelDia(d, iso)]).filter(([, l]) => l.length));
export const compartoNombres = () => !!datos().pareja?.conNombres;
export const compartirNombres = (si) => cambiar((d) => { if (d.pareja?.uid) d.pareja.conNombres = !!si; });

export function ocupadoPropio(d, desde = hoyISO()) {
  const ocupado = {};
  for (let i = 0; i < DIAS_COMPARTIDOS; i += 1) {
    const iso = aISO(sumarDias(desdeISO(desde), i));
    const dia = ocupadoDelDia(d, iso);
    if (dia.length) ocupado[iso] = dia;
  }
  return ocupado;
}

function publicar() {
  if (!nube) return;
  const d = datos();
  const enlazada = d.pareja?.uid || null;
  const contenido = {
    nombre: (d.perfil.nombre || '').trim(),
    pareja: enlazada,
    desde: hoyISO(),
    ocupado: enlazada ? aplanar(ocupadoPropio(d)) : {}, // sin pareja no se comparte nada
    ...(enlazada && d.pareja.conNombres ? { nombres: nombresPropios(d) } : {}),
  };
  const huella = JSON.stringify(contenido);
  if (huella === ultimoPublicado) return;
  ultimoPublicado = huella;
  nube.publicar(contenido).catch((error) => {
    console.warn('No se ha podido compartir el horario', error);
    ultimoPublicado = '';
  });
}

// Firestore no admite listas dentro de listas: [[540,840],[1020,1080]] ↔ [540,840,1020,1080]
const aplanar = (porDia) => Object.fromEntries(Object.entries(porDia).map(([iso, l]) => [iso, l.flat()]));
function desaplanar(porDia = {}) {
  return Object.fromEntries(Object.entries(porDia).map(([iso, l]) => {
    const pares = [];
    for (let i = 0; i + 1 < l.length; i += 2) pares.push([l[i], l[i + 1]]);
    return [iso, pares];
  }));
}

function programarPublicar() {
  clearTimeout(temporizador);
  temporizador = setTimeout(publicar, 1500);
}

// ---------- Lo que se ve de la pareja ----------

export function estadoPareja() {
  const p = datos().pareja;
  if (!p) return { fase: nube ? 'libre' : 'sin-nube' };
  if (p.codigo) return { fase: 'codigo', codigo: p.codigo, creado: p.creado, sinNube: !nube };
  const nombre = (recibido?.uid === p.uid && recibido.nombre) || p.nombre || '';
  // Hasta que se lee su horario por primera vez, se espera a que termine de enlazarse.
  let fase = p.visto ? 'enlazada' : 'esperando';
  if (conexion === 'ok') fase = 'enlazada';
  if (conexion === 'sin-acceso' && p.visto) fase = 'sin-acceso';
  return { fase, nombre, actualizado: recibido?.uid === p.uid ? recibido.actualizado : null, sinNube: !nube };
}

export const nombrePareja = () => estadoPareja().nombre || '';

// ¿Hay horario suyo para ese día? (comparte seis semanas desde el día en que lo publicó)
export function hayDatosPareja(iso) {
  const p = datos().pareja;
  if (!p?.uid || recibido?.uid !== p.uid || !recibido.desde) return false;
  const fin = aISO(sumarDias(desdeISO(recibido.desde), DIAS_COMPARTIDOS));
  return iso >= recibido.desde && iso < fin;
}

// Sus horas ocupadas de un día, para la agenda: [{ inicio, fin }]
// Como ocupadoPareja, con `texto` si esa persona comparte qué es cada cosa.
export function diaPareja(iso) {
  const p = datos().pareja;
  const lineas = p?.uid && recibido?.uid === p.uid ? recibido.nombres?.[iso] : null;
  if (!Array.isArray(lineas)) return ocupadoPareja(iso).map((o) => ({ ...o, texto: '' }));
  return lineas.map((l) => { const [a, b, ...que] = String(l).split('|'); return { inicio: Number(a), fin: Number(b), texto: que.join('|') }; })
    .filter((o) => Number.isFinite(o.inicio) && Number.isFinite(o.fin));
}
export function ocupadoPareja(iso) {
  const p = datos().pareja;
  if (!p?.uid || recibido?.uid !== p.uid) return [];
  return (recibido.ocupado?.[iso] || []).map(([inicio, fin]) => ({ inicio, fin }));
}

// Código con guion, para leerlo mejor: 'K7PM2QX4' → 'K7PM-2QX4'
export const codigoBonito = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;

// ---------- Enlazar ----------

function nuevoCodigo() {
  const azar = crypto.getRandomValues(new Uint32Array(8));
  return [...azar].map((n) => LETRAS[n % LETRAS.length]).join('');
}

export async function generarCodigo() {
  if (!nube) return 'sin-nube';
  const anterior = datos().pareja?.codigo;
  const codigo = nuevoCodigo();
  const creado = Date.now();
  try {
    await nube.crearCodigo(codigo, { uid: nube.uid, nombre: (datos().perfil.nombre || '').trim(), creado });
    if (anterior) nube.borrarCodigo(anterior).catch(() => {});
  } catch (error) {
    console.warn(error);
    return 'error';
  }
  cambiar((d) => { d.pareja = { codigo, creado }; });
  vigilar();
  return null;
}

// Escribe el código que le ha dado su pareja. Devuelve null o un error:
// 'sin-nube' | 'vacio' | 'no-existe' | 'tuyo' | 'usado' | 'caducado' | 'error'
export async function usarCodigo(texto) {
  if (!nube) return 'sin-nube';
  const codigo = String(texto).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!codigo) return 'vacio';
  let doc;
  try {
    doc = await nube.leerCodigo(codigo);
  } catch (error) {
    console.warn(error);
    return 'error';
  }
  if (!doc) return 'no-existe';
  if (doc.uid === nube.uid) return 'tuyo';
  if (doc.aceptadoPor) return 'usado';
  if (Date.now() - doc.creado > CADUCA_DIAS * 86400000) return 'caducado';
  try {
    await nube.aceptarCodigo(codigo, { aceptadoPor: nube.uid, nombreAceptado: (datos().perfil.nombre || '').trim() });
  } catch (error) {
    console.warn(error);
    return 'error';
  }
  const propio = datos().pareja?.codigo;
  if (propio) nube.borrarCodigo(propio).catch(() => {});
  cambiar((d) => { d.pareja = { uid: doc.uid, nombre: doc.nombre || '' }; });
  conexion = 'esperando';
  publicar();
  vigilar();
  return null;
}

export async function cancelarCodigo() {
  const codigo = datos().pareja?.codigo;
  if (!codigo) return;
  cambiar((d) => { d.pareja = null; });
  if (nube) nube.borrarCodigo(codigo).catch(() => {});
  vigilar();
}

export function desenlazar() {
  cambiar((d) => { d.pareja = null; });
  guardarCache(null);
  conexion = nube ? 'esperando' : 'sin-nube';
  publicar(); // pareja: null → el otro deja de poder leer el tuyo
  vigilar();
}

// ---------- Escuchar a la nube ----------

// Según el estado, escucha el código (esperando a que lo acepten) o el horario de la pareja.
function vigilar() {
  dejarCodigo?.(); dejarCodigo = null;
  dejarPareja?.(); dejarPareja = null;
  clearTimeout(reintento);
  const p = datos().pareja;
  claveVigilada = p ? (p.codigo || p.uid) : '';
  if (!nube || !p) { avisar(); return; }

  if (p.codigo) {
    const codigo = p.codigo;
    dejarCodigo = nube.escucharCodigo(codigo, (doc) => {
      if (!doc?.aceptadoPor || datos().pareja?.codigo !== codigo) return;
      cambiar((d) => { d.pareja = { uid: doc.aceptadoPor, nombre: doc.nombreAceptado || '' }; });
      nube?.borrarCodigo(codigo).catch(() => {});
      publicar();
      vigilar();
    });
    avisar();
    return;
  }

  if (p.uid) {
    const uid = p.uid;
    dejarPareja = nube.escucharPareja(uid, (doc) => {
      if (datos().pareja?.uid !== uid) return;
      if (!doc || doc.pareja !== nube?.uid) { conexion = 'esperando'; avisar(); return; }
      conexion = 'ok';
      guardarCache({
        uid, nombre: doc.nombre || '', ocupado: desaplanar(doc.ocupado), desde: doc.desde, nombres: doc.nombres || null, actualizado: Date.now(),
      });
      const cambios = !datos().pareja.visto || (doc.nombre && doc.nombre !== datos().pareja.nombre);
      if (cambios) cambiar((d) => { d.pareja = { ...d.pareja, visto: true, nombre: doc.nombre || d.pareja.nombre }; });
      avisar();
    }, () => {
      // Sin permiso: aún no ha terminado de enlazarse, o ha deshecho el enlace.
      conexion = 'sin-acceso';
      avisar();
      reintento = setTimeout(vigilar, 60000); // se vuelve a probar cada minuto
    });
    avisar();
  }
}

// sync.js da la conexión al entrar en la cuenta (y null al salir).
// nube = { uid, publicar(contenido), crearCodigo(c, datos), leerCodigo(c), aceptarCodigo(c, datos),
//          borrarCodigo(c), escucharCodigo(c, fn) → dejar, escucharPareja(uid, fn, fnError) → dejar }
export function usarNube(nueva) {
  nube = nueva;
  conexion = nube ? 'esperando' : 'sin-nube';
  ultimoPublicado = '';
  if (nube) publicar();
  vigilar();
}

// Cada cambio en mis datos puede cambiar mis horas ocupadas.
alCambiar(() => {
  programarPublicar();
  // Si el enlace cambió desde el otro dispositivo, se escucha lo que toque.
  const p = datos().pareja;
  const clave = p ? (p.codigo || p.uid) : '';
  if (clave !== claveVigilada) vigilar();
});
