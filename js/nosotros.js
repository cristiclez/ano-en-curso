// =========================================================
//  NOSOTROS · lo que la pareja enlazada comparte de verdad:
//  planes juntos y fechas especiales.
//
//  Un documento para los dos en Firestore:
//    parejas/{uidMenor_uidMayor} = {
//      miembros: [uidMenor, uidMayor],
//      planes: { id: { id, titulo, fecha, inicio: 'HH:MM', fin: 'HH:MM', nota,
//                      creadoPor: uid, estado: 'propuesto' | 'aceptado' | 'rechazado', creado } },
//      fechas: { id: { id, titulo, fecha: 'AAAA-MM-DD', tipo: 'cumple' | 'aniversario' | 'otra',
//                      anual: true | false, creadoPor } },
//      marcador: { 'uid_AAAA-MM-DD': { uid, fecha, puntos, terminado } },   (js/juegos.js)
//      monigotes: { uid: { piel, color, pelo, colorPelo, cara, accesorio } },
//      validaciones: { 'uidJugador_AAAA-MM-DD_i': 'rara' | 'comun' | 'no' },   (lo decide la pareja)
//      frases: { 'uidAprendiz_AAAA-MM-DD': { frase: 'dia-3', fecha, por: uid | 'app', sabida } },   (js/frases.js)
//      idiomas: { uid: 'el' | 'es' } }   (el idioma que aprende cada uno)
//  Cada plan o fecha es una entrada del mapa: así, si los dos cambian
//  algo a la vez, no se pisan.
//
//  Un plan lo propone uno y el otro lo acepta («Aceptar») o no
//  («No puedo»). Solo los aceptados cuentan como ocupados (Planner y
//  organizador, a través de planDelDia en horario.js).
//
//  Lo último que llegó se guarda por dispositivo en
//  localStorage['ano-en-curso:nosotros'], para verlo sin conexión.
// =========================================================

import { datos, alCambiar, nuevoId } from './store.js';

const CLAVE_CACHE = 'ano-en-curso:nosotros';

let nube = null;
let cache = leerCache(); // { id, yo, planes, fechas }
let dejar = null;
let escuchando = '';
const oyentes = new Set();

function leerCache() {
  try { return JSON.parse(localStorage.getItem(CLAVE_CACHE)) || null; } catch { return null; }
}
function guardarCache() {
  if (cache) localStorage.setItem(CLAVE_CACHE, JSON.stringify(cache));
  else localStorage.removeItem(CLAVE_CACHE);
}
const avisar = () => oyentes.forEach((fn) => fn());

export function alCambiarNosotros(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

// Id del documento común: los dos uid ordenados.
const idPar = (a, b) => [a, b].sort().join('_');

// ¿Hay pareja enlazada y sabemos quién soy yo?
function par() {
  const otro = datos().pareja?.uid;
  const yo = nube?.uid || cache?.yo;
  if (!otro || !yo) return null;
  return { id: idPar(yo, otro), yo, otro, miembros: [yo, otro].sort() };
}

export const hayNosotros = () => !!par();
export const yoSoy = () => par()?.yo || '';

// Lo guardado para este par (vacío si la caché es de otro enlace).
function actual() {
  const p = par();
  if (!p) return { planes: {}, fechas: {}, marcador: {}, monigotes: {}, validaciones: {}, frases: {}, idiomas: {} };
  if (!cache || cache.id !== p.id) cache = { id: p.id, yo: p.yo, planes: {}, fechas: {} };
  cache.marcador ||= {};
  cache.monigotes ||= {};
  cache.validaciones ||= {};
  cache.frases ||= {};
  cache.idiomas ||= {};
  return cache;
}

// ---------- Leer ----------

const porHora = (a, b) => a.fecha.localeCompare(b.fecha) || a.inicio.localeCompare(b.inicio);

export const todosLosPlanes = () => Object.values(actual().planes).sort(porHora);

export const planesDelDia = (iso, { soloAceptados = false } = {}) => todosLosPlanes()
  .filter((p) => p.fecha === iso && p.estado !== 'rechazado' && (!soloAceptados || p.estado === 'aceptado'));

// Para planDelDia (horario.js): los aceptados cuentan como ocupados.
export const planesOcupados = (iso) => planesDelDia(iso, { soloAceptados: true })
  .map((p) => ({ nombre: `♥ ${p.titulo}`, inicio: p.inicio, fin: p.fin, tipo: 'plan' }));

export const todasLasFechas = () => Object.values(actual().fechas);

// ¿Cae esta fecha especial en el día iso? (las anuales, cada año desde la primera)
export function tocaFecha(f, iso) {
  if (!f.anual) return f.fecha === iso;
  if (iso < f.fecha) return false;
  const mmdd = f.fecha.slice(5);
  if (iso.slice(5) === mmdd) return true;
  // El 29 de febrero, los años que no lo tienen, se celebra el 28.
  const anio = Number(iso.slice(0, 4));
  const bisiesto = (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
  return mmdd === '02-29' && !bisiesto && iso.slice(5) === '02-28';
}

export const fechasDelDia = (iso) => todasLasFechas().filter((f) => tocaFecha(f, iso));

// Años que se cumplen ese día (para «3 años»), o 0.
export const aniosDe = (f, iso) => (f.anual ? Number(iso.slice(0, 4)) - Number(f.fecha.slice(0, 4)) : 0);

// ---------- Escribir ----------

// Cambia una entrada (planes.id o fechas.id). valor null = borrarla.
async function escribir(mapa, id, valor) {
  const p = par();
  if (!p || !nube) return 'sin-nube';
  const c = actual();
  const antes = c[mapa][id];
  if (valor) c[mapa][id] = valor; else delete c[mapa][id];
  guardarCache();
  avisar();
  try {
    await nube.escribirNosotros(p.id, p.miembros, mapa, id, valor);
    return null;
  } catch (error) {
    console.warn(error);
    if (antes) c[mapa][id] = antes; else delete c[mapa][id]; // se deshace
    guardarCache();
    avisar();
    return 'error';
  }
}

export function proponerPlan({ titulo, fecha, inicio, fin, nota = '' }) {
  const id = nuevoId();
  return escribir('planes', id, {
    id, titulo, fecha, inicio, fin, nota, creadoPor: yoSoy(), estado: 'propuesto', creado: Date.now(),
  });
}

const cambiarPlan = (id, cambios) => {
  const plan = actual().planes[id];
  return plan ? escribir('planes', id, { ...plan, ...cambios }) : Promise.resolve('error');
};
export const aceptarPlan = (id) => cambiarPlan(id, { estado: 'aceptado' });
export const rechazarPlan = (id) => cambiarPlan(id, { estado: 'rechazado' });
export const borrarPlan = (id) => escribir('planes', id, null);

export function anadirFecha({ titulo, fecha, tipo, anual }) {
  const id = nuevoId();
  return escribir('fechas', id, { id, titulo, fecha, tipo, anual: !!anual, creadoPor: yoSoy() });
}
export const borrarFecha = (id) => escribir('fechas', id, null);

// Juegos (js/juegos.js): puntos de cada día y el monigote de cada uno.
export const marcador = () => actual().marcador;
export const monigotes = () => actual().monigotes;
export const guardarPuntos = (iso, valor) => escribir('marcador', `${yoSoy()}_${iso}`, valor);
export const guardarMonigoteCompartido = (m) => escribir('monigotes', yoSoy(), m);
// La respuesta menos común: lo que decide cada uno sobre las respuestas del otro que no están en la lista.
export const validaciones = () => actual().validaciones;
export const validar = (clave, veredicto) => escribir('validaciones', clave, veredicto);
// Frases del idioma del otro (js/frases.js).
export const frasesGuardadas = () => actual().frases;
export const idiomasQueAprenden = () => actual().idiomas;
export const otroEs = () => par()?.otro || '';
export const guardarFrase = (clave, valor) => escribir('frases', clave, valor);
export const guardarIdiomaQueAprendo = (lengua) => escribir('idiomas', yoSoy(), lengua);

// ---------- Escuchar ----------

function vigilar() {
  const p = par();
  const clave = p && nube ? p.id : '';
  if (clave === escuchando) return;
  dejar?.();
  dejar = null;
  escuchando = clave;
  if (!clave) { avisar(); return; }
  dejar = nube.escucharNosotros(p.id, (doc) => {
    if (par()?.id !== p.id) return;
    cache = {
      id: p.id, yo: p.yo, planes: doc?.planes || {}, fechas: doc?.fechas || {},
      marcador: doc?.marcador || {}, monigotes: doc?.monigotes || {}, validaciones: doc?.validaciones || {},
      frases: doc?.frases || {}, idiomas: doc?.idiomas || {},
    };
    guardarCache();
    avisar();
  }, (error) => console.warn('No se han podido leer los planes juntos', error));
  avisar();
}

// sync.js da la conexión al entrar (y null al salir).
// nube = { uid, escribirNosotros(id, miembros, mapa, clave, valor|null), escucharNosotros(id, fn, fnError) → dejar }
export function usarNubeNosotros(nueva) {
  nube = nueva;
  escuchando = '';
  dejar?.();
  dejar = null;
  if (nube && cache && cache.yo !== nube.uid) cache = null; // otra cuenta en este dispositivo
  vigilar();
}

// Si se enlaza o se deshace el enlace, se escucha lo que toque.
alCambiar(() => vigilar());
