// =========================================================
//  UNA FRASE AL DÍA DEL IDIOMA DEL OTRO
//  - Ella aprende griego y él español (cada uno puede cambiarlo).
//  - De lunes a sábado, cada uno tiene una frase nueva. La elige su
//    pareja («Nikos te recomienda…»); si no, la propone la app.
//  - El domingo no hay frase nueva: toca repasar las de la semana.
//  - Se guarda en el documento común parejas/{id}, mapa `frases`:
//    'uidAprendiz_AAAA-MM-DD' = { frase: 'dia-3', fecha, por: uid | 'app', sabida }
// =========================================================

import { FRASES, TEMAS_FRASES } from './frases-datos.js';
import { NOTAS } from './frases-notas.js';
import { datos, cambiar } from './store.js';
import { fichaPropia } from './perfil.js';
import { idioma } from './i18n.js';
import { hoyISO, desdeISO, sumarDias, aISO, inicioSemana } from './fechas.js';
import {
  hayNosotros, yoSoy, otroEs, frasesGuardadas, idiomasQueAprenden, guardarFrase, recomendarFrase, guardarIdiomaQueAprendo, fichaPareja,
} from './nosotros.js';

export const LENGUAS = ['el', 'es'];

// Azar con semilla: igual en todos los móviles (cyrb + mulberry32, como en juegos.js).
function azar(texto) {
  let h = 1779033703 ^ texto.length;
  for (let i = 0; i < texto.length; i += 1) {
    h = Math.imul(h ^ texto.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Todas las frases con su id ('dia-0'…). El id es el tema y su posición.
export const TODAS = TEMAS_FRASES.flatMap((tema) => FRASES[tema].map(([es, el, pron, en], i) => ({
  id: `${tema}-${i}`, tema, es, el, pron, en,
})));
const PORID = Object.fromEntries(TODAS.map((f) => [f.id, f]));
export const frase = (id) => PORID[id] || null;

// Lo que se aprende de una frase: el texto en esa lengua; el significado, en el idioma de quien la lee.
export function textoDe(f, lengua) {
  return lengua === 'el' ? f.el : f.es;
}
export function significadoDe(f, lengua) {
  const yo = idioma();
  if (lengua === 'el') return yo === 'en' ? f.en : f.es;  // aprende griego: sentido en español (o inglés)
  return yo === 'en' ? f.en : f.el;                        // aprende español: sentido en griego (o inglés)
}

// La nota «por qué se dice así», en el idioma de quien la lee (si no la hay, en otro).
export function notaDe(f, lengua) {
  const notas = NOTAS[lengua] || {};
  for (const l of [idioma(), 'en', 'es', 'el']) if (notas[l]?.[f.id]) return notas[l][f.id];
  return '';
}

// ---------- Quién aprende qué ----------

// Con las lenguas maternas de las dos fichas (Ajustes → Sobre ti), cada uno aprende
// la del otro, si es español o griego y no es la misma que la suya.
function porLenguaMaterna() {
  const mia = fichaPropia().lengua;
  const suya = fichaPareja()?.lengua || '';
  if (!mia || !suya || mia === suya) return null;
  return { yo: LENGUAS.includes(suya) ? suya : null, otro: LENGUAS.includes(mia) ? mia : null };
}
export const aprendoPorLenguaMaterna = () => !!porLenguaMaterna()?.yo;

// Si no: lo que haya elegido; y si nada, si la app está en español, griego; si no, español.
const porDefecto = () => (idioma() === 'es' ? 'el' : 'es');
export const loQueAprendo = () => porLenguaMaterna()?.yo || idiomasQueAprenden()[yoSoy()] || datos().aprender?.lengua || porDefecto();
// La pareja: igual, desde su lado; si aún no se sabe, lo contrario de lo mío.
export const loQueAprendeElOtro = () => porLenguaMaterna()?.otro || idiomasQueAprenden()[otroEs()] || (loQueAprendo() === 'el' ? 'es' : 'el');
// Con pareja se guarda en el documento común; sin ella, en mis datos.
export function cambiarLoQueAprendo(lengua) {
  if (!LENGUAS.includes(lengua)) return Promise.resolve('error');
  if (hayNosotros()) return guardarIdiomaQueAprendo(lengua);
  cambiar((d) => { (d.aprender ||= {}).lengua = lengua; });
  return Promise.resolve(null);
}

// ---------- La frase de cada día ----------

export const hayFraseEl = (iso) => desdeISO(iso).getDay() !== 0; // de lunes a sábado
const clave = (uid, iso) => `${uid}_${iso}`;

// Las frases que ya ha tenido alguien (cualquier día salvo el indicado).
function usadas(uid, salvo = '') {
  return new Set(Object.entries(frasesGuardadas())
    .filter(([k, v]) => k.startsWith(`${uid}_`) && v.fecha !== salvo)
    .map(([, v]) => v.frase));
}

// La que propone la app: la siguiente que aún no ha tenido, en un orden barajado
// igual en los dos móviles. Cuando se acaban todas, vuelven a empezar.
function propuesta(uid, iso, lengua) {
  const r = azar(`frases-${lengua}-${uid}`);
  const orden = [...TODAS];
  for (let i = orden.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  const ya = usadas(uid, iso);
  return (orden.find((f) => !ya.has(f.id)) || orden[ya.size % orden.length]).id;
}

// { frase, por, sabida } de alguien ese día (lo guardado o, si no, la propuesta), o null.
export function fraseDelDia(uid, iso, lengua) {
  if (!uid || !hayFraseEl(iso)) return null;
  const g = frasesGuardadas()[clave(uid, iso)];
  if (g && frase(g.frase)) return { ...g, f: frase(g.frase) };
  const id = propuesta(uid, iso, lengua);
  return { frase: id, fecha: iso, por: 'app', sabida: false, f: frase(id), sinGuardar: true };
}
export const miFraseDeHoy = () => fraseDelDia(yoSoy(), hoyISO(), loQueAprendo());
export const suFraseDeHoy = () => fraseDelDia(otroEs(), hoyISO(), loQueAprendeElOtro());

// Al abrir Nosotros (y al llegar la conexión) se guarda la propuesta de hoy,
// la mía y la suya, para que no cambie. Si falla, no se reintenta hasta volver a abrir la app.
const fallidos = new Set();
async function guardarUnaVez(k, fn) {
  if (fallidos.has(k)) return;
  if (await fn() === 'error') fallidos.add(k); // sin conexión ('sin-nube') sí se reintenta luego
}
let fijando = false;
export async function fijarFrasesDeHoy() {
  if (!hayNosotros() || fijando) return;
  fijando = true;
  try { await fijar(); } finally { fijando = false; }
}
async function fijar() {
  // La primera vez se guarda qué aprendo, para que no cambie si cambio el idioma de la app.
  if (!idiomasQueAprenden()[yoSoy()]) await guardarUnaVez('idioma', () => guardarIdiomaQueAprendo(loQueAprendo()));
  const iso = hoyISO();
  for (const [uid, lengua] of [[yoSoy(), loQueAprendo()], [otroEs(), loQueAprendeElOtro()]]) {
    const d = fraseDelDia(uid, iso, lengua);
    if (d?.sinGuardar) {
      const k = clave(uid, iso);
      await guardarUnaVez(k, () => guardarFrase(k, { frase: d.frase, fecha: iso, por: 'app', sabida: false }));
    }
  }
}

// Le recomiendo a mi pareja la frase de hoy.
export const recomendar = (id) => recomendarFrase(clave(otroEs(), hoyISO()), {
  frase: id, fecha: hoyISO(), por: yoSoy(), sabida: false,
});

// «Ya me la sé» (o deshacerlo).
export function marcarSabida(iso, sabida) {
  const g = frasesGuardadas()[clave(yoSoy(), iso)];
  const d = g || fraseDelDia(yoSoy(), iso, loQueAprendo());
  if (!d) return Promise.resolve('error');
  return guardarFrase(clave(yoSoy(), iso), { frase: d.frase, fecha: iso, por: d.por || 'app', sabida });
}

// Las frases que ya he tenido, de la más nueva a la más vieja (hasta hoy).
export function misFrases() {
  const hoy = hoyISO();
  return Object.entries(frasesGuardadas())
    .filter(([k, v]) => k.startsWith(`${yoSoy()}_`) && v.fecha <= hoy && frase(v.frase))
    .map(([, v]) => ({ ...v, f: frase(v.frase) }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// Las de una semana (de lunes a sábado), para el repaso del domingo.
export function frasesDeLaSemana(uid, lunesISO) {
  const lunes = desdeISO(lunesISO);
  return Array.from({ length: 6 }, (_, i) => aISO(sumarDias(lunes, i)))
    .map((iso) => frasesGuardadas()[clave(uid, iso)])
    .filter((v) => v && frase(v.frase))
    .map((v) => ({ ...v, f: frase(v.frase) }));
}
export const lunesDeHoy = () => aISO(inicioSemana(new Date()));

// Las que puedo recomendarle (las que aún no ha tenido), por tema.
export function paraRecomendar(tema) {
  const ya = usadas(otroEs(), hoyISO());
  return TODAS.filter((f) => f.tema === tema && !ya.has(f.id));
}

// ---------- Escuchar (la voz del propio móvil u ordenador) ----------

const VOZ = { el: 'el-GR', es: 'es-ES' };
const vozDe = (lengua) => {
  if (!('speechSynthesis' in window)) return null;
  const voces = speechSynthesis.getVoices();
  return voces.find((v) => v.lang.replace('_', '-') === VOZ[lengua])
    || voces.find((v) => v.lang.toLowerCase().startsWith(lengua)) || null;
};
export const puedeHablar = (lengua) => !!vozDe(lengua);

export function hablar(texto, lengua) {
  const voz = vozDe(lengua);
  if (!voz) return;
  speechSynthesis.cancel();
  // «μεγάλος, -η, -ο» se lee «μεγάλος»; lo que va entre paréntesis es una aclaración.
  const u = new SpeechSynthesisUtterance(texto.replace(/, -.*$/, '').replace(/\s*\(.*?\)/g, ''));
  u.voice = voz;
  u.lang = voz.lang;
  u.rate = 0.85; // un poco despacio, para aprender
  speechSynthesis.speak(u);
}

// Las voces llegan un poco después de abrir la app: avisa cuando estén.
export function alLlegarVoces(fn) {
  if (!('speechSynthesis' in window)) return () => {};
  speechSynthesis.addEventListener('voiceschanged', fn);
  return () => speechSynthesis.removeEventListener('voiceschanged', fn);
}
