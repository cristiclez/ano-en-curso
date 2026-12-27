// =========================================================
//  NOSOTROS · lo que la pareja enlazada comparte de verdad:
//  planes juntos y fechas especiales.
//
//  Un documento para los dos en Firestore:
//    parejas/{uidMenor_uidMayor} = {
//      miembros: [uidMenor, uidMayor],
//      planes: { id: { id, titulo, fecha, fechaFin? (si dura varios días: el último), inicio: 'HH:MM', fin: 'HH:MM', nota,
//                      creadoPor: uid, estado: 'propuesto' | 'aceptado' | 'rechazado', creado } },
//      fechas: { id: { id, titulo, fecha: 'AAAA-MM-DD', tipo: 'cumple' | 'aniversario' | 'otra',
//                      anual: true | false, creadoPor } },
//      marcador: { 'uid_AAAA-MM-DD': { uid, fecha, puntos, terminado } },   (js/juegos.js)
//      monigotes: { uid: { piel, color, pelo, colorPelo, cara, accesorio } },
//      validaciones: { 'uidJugador_AAAA-MM-DD_i': 'rara' | 'comun' | 'no' },   (lo decide la pareja)
//      (frases e idiomas: de la sección Idiomas, quitada el 25-12-2026; si están, no se usan)
//      fichas: { uid: { nombre, cumple, trabaja, estudia, lengua, vivo, locales } },   (js/perfil.js; cada uno sube la suya)
//      acuerdos: { idioma: 'es' | 'el' | 'en' | 'otro' },   (en qué idioma habláis entre vosotros)
//      notas: { id: { id, texto, color, fijada, por: uid, creado, editado } } }   (pósits compartidos, js/notas.js)
//  Los cumpleaños de las fichas salen solos como fechas especiales (no se guardan en `fechas`).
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
import { t } from './i18n.js';
import { fichaPropia } from './perfil.js';
import { ultimoDia, cuandoEs, trozosDelDia, tramo } from './varios-dias.js';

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
  if (!p) return { planes: {}, fechas: {}, marcador: {}, monigotes: {}, validaciones: {}, fichas: {}, acuerdos: {}, notas: {}, listas: {}, gastos: {}, gestos: {}, casa: {}, ciudad: {} };
  if (!cache || cache.id !== p.id) cache = { id: p.id, yo: p.yo, planes: {}, fechas: {} };
  cache.marcador ||= {};
  cache.monigotes ||= {};
  cache.validaciones ||= {};
  cache.fichas ||= {};
  cache.acuerdos ||= {};
  cache.notas ||= {};
  cache.listas ||= {};
  cache.gastos ||= {};
  cache.gestos ||= {};
  cache.casa ||= {};
  cache.ciudad ||= {};
  return cache;
}

// ---------- Leer ----------

const porHora = (a, b) => a.fecha.localeCompare(b.fecha) || a.inicio.localeCompare(b.inicio);

export const todosLosPlanes = () => Object.values(actual().planes).sort(porHora);

// Un plan puede durar varios días seguidos: va de «fecha» a las «inicio» hasta «fechaFin» a las «fin».
export { ultimoDia as finDelPlan, cuandoEs as cuandoEsPlan };

// El trozo de cada plan que cae en ese día (los de varios días, cortados: ver js/varios-dias.js).
export const planesDelDia = (iso, { soloAceptados = false } = {}) => trozosDelDia(
  todosLosPlanes().filter((p) => p.estado !== 'rechazado' && (!soloAceptados || p.estado === 'aceptado')), iso, 'titulo',
);

// Para planDelDia (horario.js): los aceptados cuentan como ocupados.
export const planesOcupados = (iso) => planesDelDia(iso, { soloAceptados: true })
  .map((p) => ({ nombre: `♥ ${p.titulo}`, inicio: p.inicio, fin: p.fin, tipo: 'plan', cuando: p.cuando }));

// Las fechas guardadas y los cumpleaños de las fichas (el mío, aunque no haya pareja).
function cumpleanos() {
  const p = par();
  const lista = [];
  const mio = fichaPropia();
  if (mio.cumple) lista.push({ id: 'cumple-yo', titulo: t('Tu cumpleaños'), fecha: mio.cumple, tipo: 'cumple', anual: true, auto: true });
  const suya = p ? actual().fichas[p.otro] : null;
  if (suya?.cumple) {
    lista.push({
      id: 'cumple-pareja', titulo: t('Cumpleaños de {nombre}', { nombre: suya.nombre || datos().pareja?.nombre || '' }),
      fecha: suya.cumple, tipo: 'cumple', anual: true, auto: true,
    });
  }
  return lista;
}
export const todasLasFechas = () => [...cumpleanos(), ...Object.values(actual().fechas)];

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

// Cuando algo se ha guardado, se avisa al móvil de la pareja (lo escucha js/avisos.js).
async function yContarlo(promesa, tipo, detalle = '') {
  const error = await promesa;
  if (!error) window.dispatchEvent(new CustomEvent('contar-a-pareja', { detail: { tipo, detalle } }));
  return error;
}

// Con fechaFin posterior a fecha dura varios días; entonces las horas pueden ir vacías (días enteros).
export function proponerPlan({ titulo, fecha, fechaFin = fecha, inicio, fin, nota = '' }) {
  const id = nuevoId();
  const cuando = tramo({ fecha, fechaFin, inicio, fin });
  const ultimo = ultimoDia(cuando);
  return yContarlo(escribir('planes', id, {
    id, titulo, ...cuando, nota, creadoPor: yoSoy(), estado: 'propuesto', creado: Date.now(),
  }), 'propuesta', `${titulo} · ${fecha.slice(8)}/${fecha.slice(5, 7)}${ultimo > fecha ? `–${ultimo.slice(8)}/${ultimo.slice(5, 7)}` : ` ${cuando.inicio}`}`);
}

const cambiarPlan = (id, cambios) => {
  const plan = actual().planes[id];
  return plan ? escribir('planes', id, { ...plan, ...cambios }) : Promise.resolve('error');
};
export const aceptarPlan = (id) => yContarlo(cambiarPlan(id, { estado: 'aceptado' }), 'aceptado', actual().planes[id]?.titulo);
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
export const otroEs = () => par()?.otro || '';
// Las fichas «Sobre ti» de los dos y el idioma en que habláis.
export const fichaDe = (uid) => actual().fichas[uid] || null;
export const fichaPareja = () => (par() ? fichaDe(par().otro) : null);
export const idiomaComun = () => actual().acuerdos.idioma || '';
export const guardarIdiomaComun = (lengua) => escribir('acuerdos', 'idioma', lengua);
// La decoración del río de Juegos (js/rio.js), igual para los dos.
export const rioComun = () => actual().acuerdos.rio || null;
export const guardarRioComun = (rio) => escribir('acuerdos', 'rio', rio);
export const rioCosasComun = () => actual().acuerdos.rioCosas || null;
export const guardarRioCosasComun = (lista) => escribir('acuerdos', 'rioCosas', lista);
// Pósits compartidos (js/notas.js).
export const notasCompartidas = () => actual().notas;
export const guardarNotaCompartida = (nota) => (nota.id in actual().notas
  ? escribir('notas', nota.id, nota) : yContarlo(escribir('notas', nota.id, nota), 'nota', nota.texto));
export const borrarNotaCompartida = (id) => escribir('notas', id, null);

// Listas compartidas (js/listas.js): cada elemento es una entrada, para que no se pisen.
export const listasCompartidas = () => actual().listas;
export const guardarElementoCompartido = (e) => escribir('listas', e.id, e);
export const borrarElementoCompartido = (id) => escribir('listas', id, null);

// Gastos a medias (js/dinero.js): { id, tipo: 'gasto' | 'saldo', fecha, importe (céntimos), categoria?, nota?, por: uid que paga }
export const gastosCompartidos = () => actual().gastos;
export const guardarGastoCompartido = (g) => escribir('gastos', g.id, g);
export const borrarGastoCompartido = (id) => escribir('gastos', id, null);

// Gestos entre los monigotes (js/gestos.js). Al móvil llega con el mismo aviso que las notas.
export const gestosDe = (uid) => { const l = actual().gestos[uid]; return Array.isArray(l) ? [...l] : []; };
export const guardarGestos = (lista, detalle) => yContarlo(escribir('gestos', yoSoy(), lista), 'nota', detalle);
export const gestoVisto = (uid) => Number(actual().acuerdos[`gestos_${uid}`]) || 0;
export const marcarGestoVisto = (creado) => escribir('acuerdos', `gestos_${yoSoy()}`, creado);

// La casa de los dos (js/casa.js): cada mueble es una entrada, para que no se pisen. Y lo que ha ganado cada uno.
// Cada habitación abierta va en su propia entrada: acuerdos.casaHab_<id>.
export const casaComun = () => ({
  muebles: actual().casa, estilo: actual().acuerdos.casaEstilo || {},
  habitaciones: Object.fromEntries(Object.entries(actual().acuerdos).filter(([k]) => k.startsWith('casaHab_')).map(([k, v]) => [k.slice(8), v])),
});
export const guardarHabitacionComun = (id, valor) => escribir('acuerdos', `casaHab_${id}`, valor);
export const guardarMuebleComun = (id, mueble) => escribir('casa', id, mueble);
export const guardarEstiloComun = (estilo) => escribir('acuerdos', 'casaEstilo', estilo);
// La ciudad de los dos (js/ciudad.js): cada cosa construida, una entrada; el terreno, en los acuerdos.
export const ciudadComun = () => ({ cosas: actual().ciudad, terreno: actual().acuerdos.ciudadTerreno || 0 });
export const guardarEnCiudadComun = (id, cosa) => escribir('ciudad', id, cosa);
export const guardarTerrenoComun = (nivel) => escribir('acuerdos', 'ciudadTerreno', nivel);
export const monedasGuardadas = (uid) => Number(actual().acuerdos[`monedas_${uid}`]) || 0;
export const guardarMonedas = (n) => escribir('acuerdos', `monedas_${yoSoy()}`, n);

// Mi ficha se sube sola cuando cambia (y al enlazar o conectar).
let subiendo = null;
// La nube puede devolver los campos en otro orden: se comparan ordenados.
const enOrden = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
function subirFicha() {
  clearTimeout(subiendo);
  subiendo = setTimeout(() => {
    const p = par();
    if (!p || !nube || escuchando !== p.id) return;
    const mia = fichaPropia();
    if (enOrden(actual().fichas[p.yo] || null) === enOrden(mia)) return;
    escribir('fichas', p.yo, mia);
  }, 1500);
}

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
      fichas: doc?.fichas || {}, acuerdos: doc?.acuerdos || {},
      notas: doc?.notas || {}, listas: doc?.listas || {}, gastos: doc?.gastos || {}, gestos: doc?.gestos || {}, casa: doc?.casa || {}, ciudad: doc?.ciudad || {},
    };
    subirFicha();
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
alCambiar(() => { vigilar(); subirFicha(); });
