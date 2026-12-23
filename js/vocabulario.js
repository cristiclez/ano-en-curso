// VOCABULARIO Y LECCIONES · las palabras que voy aprendiendo del idioma del otro.
//   datos().aprender = {
//     lengua?: 'el' | 'es'                              lo que aprendo si no tengo pareja enlazada
//     hoy?: { fecha, lengua, ids }                      las 5 palabras de hoy (al pulsar «Ver mis palabras»)
//     vistas: { 'el:v:casa-3': { fecha, sabida? } }     las que ya he visto (entran en el repaso)
//     propias: [ { id: 'x:…', lengua, texto, sentido, pron, creado } ]
//     lecciones: { 'el:alfabeto': 'AAAA-MM-DD' }        las lecciones de teoría hechas
//     conversaciones?: { 'el:taberna': { fecha, fallos } }   las hechas, con sus menos tropiezos
//   }                                                   (privado, sincronizado)
// Una palabra tiene la misma forma que una frase ({ id, tema, es, el, pron, en }), así que
// textoDe() y significadoDe() de js/frases.js sirven para las dos.

import { VOCABULARIO } from './vocabulario-datos.js';
import LECCIONES_EL from './teoria-griego.js';
import LECCIONES_ES from './teoria-espanol.js';
import { datos, cambiar, nuevoId } from './store.js';
import { hoyISO } from './fechas.js';
import { azar } from './azar.js';
import { hayNosotros } from './nosotros.js';
import { frase, loQueAprendo, miFraseDeHoy } from './frases.js';

export const TEMAS = Object.keys(VOCABULARIO);
export const PALABRAS_AL_DIA = 5;

export const PALABRAS = TEMAS.flatMap((tema) => VOCABULARIO[tema].map(([es, el, pron, en], i) => ({
  id: `v:${tema}-${i}`, tema, es, el, pron, en,
})));
const PORID = Object.fromEntries(PALABRAS.map((p) => [p.id, p]));

const mio = () => datos().aprender || {};
const clave = (id) => `${loQueAprendo()}:${id}`;
const anotar = (fn) => cambiar((d) => {
  d.aprender ||= {};
  d.aprender.vistas ||= {};
  d.aprender.propias ||= [];
  d.aprender.lecciones ||= {};
  fn(d.aprender);
});

// Las palabras que ha apuntado ella, con la misma forma que las demás.
const comoPalabra = (x) => ({
  id: x.id, tema: 'propias', propia: true, pron: x.pron || '', en: x.sentido,
  es: x.lengua === 'es' ? x.texto : x.sentido,
  el: x.lengua === 'el' ? x.texto : x.sentido,
});
export const palabrasPropias = () => (mio().propias || []).filter((x) => x.lengua === loQueAprendo()).map(comoPalabra).reverse();

export function palabra(id) {
  if (PORID[id]) return PORID[id];
  const x = (mio().propias || []).find((p) => p.id === id);
  return x ? comoPalabra(x) : null;
}
// Una frase o una palabra, según su id.
export const elemento = (id) => frase(id) || palabra(id);

// { fecha, sabida? } si ya la he visto; si no, null.
export const vista = (id) => mio().vistas?.[clave(id)] || null;

// Las que ya he visto, de la más nueva a la más vieja: [{ id, f, fecha, sabida }]
export function misPalabras() {
  const inicio = `${loQueAprendo()}:`;
  return Object.entries(mio().vistas || {})
    .filter(([k]) => k.startsWith(inicio))
    .map(([k, v]) => ({ id: k.slice(inicio.length), ...v }))
    .map((x) => ({ ...x, f: palabra(x.id) }))
    .filter((x) => x.f)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ---------- Las 5 de hoy ----------

const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ');
const letras = (s) => plano(s).split(/[^\p{L}]+/u).filter(Boolean);
// Qué temas pegan con cada tema de frases.
const PEGAN = {
  dia: ['casa', 'tiempo', 'trabajo', 'verbos', 'expresiones', 'ropa'], carino: ['sentimientos', 'familia', 'cuerpo', 'expresiones'],
  familia: ['comida', 'familia', 'casa'], viajes: ['viajes', 'ciudad', 'naturaleza', 'ocio'],
};
// ¿Sale esta palabra en la frase? (compara el principio, porque las terminaciones cambian)
function saleEn(p, f) {
  const principal = letras(p.el.split(',')[0]).pop() || '';
  if (principal.length < 4) return false;
  const raiz = principal.slice(0, Math.max(4, principal.length - 2));
  return letras(f.el).some((x) => x.startsWith(raiz));
}

export function palabrasDeHoy() {
  const h = mio().hoy;
  return h?.fecha === hoyISO() && h.lengua === loQueAprendo() ? h.ids.map(palabra).filter(Boolean) : null;
}
export const quedanPalabras = () => PALABRAS.some((p) => !vista(p.id));

// Elige 5 que aún no he visto: primero las que salen en la frase de hoy (2 como mucho),
// luego las de temas parecidos y luego cualquiera. Se guardan solo al pulsar el botón.
export function sacarPalabrasDeHoy() {
  if (palabrasDeHoy()) return;
  const hoy = hoyISO();
  const lengua = loQueAprendo();
  const r = azar(`palabras-${lengua}-${hoy}`);
  const nuevas = PALABRAS.filter((p) => !vista(p.id)).map((p) => [r(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  const f = hayNosotros() ? miFraseDeHoy()?.f : null;
  const enFrase = f ? nuevas.filter((p) => saleEn(p, f)).slice(0, 2) : [];
  const delTema = f ? nuevas.filter((p) => PEGAN[f.tema]?.includes(p.tema)).slice(0, 4) : [];
  const ids = [...new Set([...enFrase, ...delTema, ...nuevas].map((p) => p.id))].slice(0, PALABRAS_AL_DIA);
  anotar((a) => {
    a.hoy = { fecha: hoy, lengua, ids };
    ids.forEach((id) => { a.vistas[clave(id)] = { fecha: hoy }; });
  });
}

// ---------- Marcar y apuntar ----------

export const aprenderPalabra = (id) => anotar((a) => { a.vistas[clave(id)] ||= { fecha: hoyISO() }; });
export const marcarPalabra = (id, sabida) => anotar((a) => {
  const v = (a.vistas[clave(id)] ||= { fecha: hoyISO() });
  if (sabida) v.sabida = true; else delete v.sabida;
});
export function anadirPalabra({ texto, sentido, pron }) {
  const id = `x:${nuevoId()}`;
  const lengua = loQueAprendo();
  anotar((a) => {
    a.propias.push({ id, lengua, texto, sentido, pron, creado: hoyISO() });
    a.vistas[`${lengua}:${id}`] = { fecha: hoyISO() };
  });
}
export const borrarPalabra = (id) => cambiar((d) => {
  d.aprender.propias = d.aprender.propias.filter((x) => x.id !== id);
  ['el', 'es'].forEach((l) => { delete d.aprender.vistas[`${l}:${id}`]; delete d.repasos?.[`${l}:${id}`]; });
});

// ---------- Buscar (sin tildes, en las tres lenguas y en la pronunciación) ----------

export function buscarPalabras(texto) {
  const partes = letras(texto);
  if (!partes.length) return [];
  return [...palabrasPropias(), ...PALABRAS].filter((p) => {
    const todo = plano(`${p.es} ${p.el} ${p.pron} ${p.en}`);
    return partes.every((x) => todo.includes(x));
  });
}

// ---------- Teoría ----------

export const lecciones = () => (loQueAprendo() === 'el' ? LECCIONES_EL : LECCIONES_ES);
export const leccionHecha = (id) => !!mio().lecciones?.[clave(id)];
export const siguienteLeccion = () => lecciones().find((l) => !leccionHecha(l.id)) || null;
export const conversacionHecha = (id) => mio().conversaciones?.[clave(id)] || null;
export const marcarConversacion = (id, fallos) => anotar((a) => {
  const antes = a.conversaciones?.[clave(id)];
  (a.conversaciones ||= {})[clave(id)] = { fecha: hoyISO(), fallos: Math.min(fallos, antes?.fallos ?? Infinity) };
});
export const marcarLeccion = (id) => anotar((a) => { a.lecciones[clave(id)] ||= hoyISO(); });
