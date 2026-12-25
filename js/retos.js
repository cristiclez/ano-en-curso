// =========================================================
//  RETOS DE PALABRAS · acertijos, la respuesta menos común y
//  adivinar porcentajes. Las preguntas están en js/juegos-datos.js.
//
//  Qué preguntas tocan un día: cada juego lleva la cuenta de cuántas
//  veces ha tocado desde el 30-11-2026 (ocurrencia) y va sacando
//  preguntas de su banco barajado, sin repetir hasta acabarlo. Así los
//  dos tenéis las mismas preguntas, cada uno en su idioma.
//
//  Las respuestas escritas se comparan sin mayúsculas, tildes ni
//  artículos, por la raíz (manzana = manzanas, μήλο = μήλα) y
//  admitiendo una letra mal. Se aceptan en cualquiera de los tres idiomas.
// =========================================================

import { idioma } from './i18n.js';
import { desdeISO, diasEntre } from './fechas.js';
import { ACERTIJOS, RARA, PORCENTAJES } from './juegos-datos.js';

const IDIOMAS = ['es', 'en', 'el'];

// ---------- Azar con semilla (el mismo de js/juegos.js, copiado para no depender en círculo) ----------

function azar(texto) {
  let h = 1779033703 ^ texto.length;
  for (let i = 0; i < texto.length; i += 1) {
    h = Math.imul(h ^ texto.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function barajado(semilla, n) {
  const r = azar(semilla);
  const lista = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

// Cuántas veces ha tocado este juego antes de este día.
// rotacion: 7 ids, de lunes a domingo (o 14, si se repite cada dos semanas); o tramos [{ desde: lunes 'AAAA-MM-DD', rotacion }] cuando
// la rotación cambia (así se sigue contando desde donde iba y no se repiten preguntas).
const BASE = '2026-11-30'; // un lunes
function contar(iso, juego, rotacion, base) {
  const dias = diasEntre(desdeISO(base), desdeISO(iso));
  const largo = rotacion.length;
  const vueltas = Math.floor(dias / largo);
  const dia = ((dias % largo) + largo) % largo;
  const porVuelta = rotacion.filter((x) => x === juego).length;
  return vueltas * porVuelta + rotacion.slice(0, dia).filter((x) => x === juego).length;
}
export function ocurrencia(iso, juego, rotacion) {
  if (typeof rotacion[0] === 'string') return contar(iso, juego, rotacion, BASE);
  let n = 0;
  rotacion.forEach((tramo, i) => {
    const desde = i === 0 ? BASE : tramo.desde;
    const hasta = rotacion[i + 1]?.desde;
    if (iso < desde) return;
    const fin = hasta && iso >= hasta ? hasta : iso;
    n += contar(fin, juego, tramo.rotacion, desde);
  });
  return n;
}

// Las preguntas n·k … n·k+k-1 del banco (barajado de nuevo en cada vuelta).
export function sacar(nombre, banco, n, k) {
  const out = [];
  for (let j = 0; j < k; j += 1) {
    const p = Math.abs(n * k + j);
    const vuelta = Math.floor(p / banco.length);
    out.push(banco[barajado(`${nombre}-${vuelta}`, banco.length)[p % banco.length]]);
  }
  return out;
}

const enMiIdioma = (item) => item[idioma()] || item.es;

// ---------- Comparar respuestas ----------

const ARTICULOS = /^(el|la|los|las|lo|un|una|unos|unas|the|a|an|some|ο|η|το|οι|τα|ενα|ενασ|μια|μια|ενασ)\s+/;

export function normalizar(texto) {
  return String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
    .replace(ARTICULOS, '');
}

// Las raíces posibles de una palabra (μήλο y μήλα → μηλ; manzana y manzanas → manzan).
const FINALES = {
  el: ['ια', 'εσ', 'οι', 'οσ', 'ου', 'ων', 'ασ', 'ησ', 'α', 'ο', 'η', 'ι', 'ε', 'υ'],
  es: ['es', 's', 'a', 'o', 'e'],
  en: ['es', 's'],
};
function raices(palabra, lengua) {
  const out = new Set([palabra]);
  if (palabra.length <= 3) return out;
  const finales = FINALES[lengua] || FINALES.en;
  finales.forEach((f) => {
    if (!palabra.endsWith(f) || palabra.length - f.length < 3) return;
    const r = palabra.slice(0, -f.length);
    out.add(r);
    if (lengua === 'es' && /[aoe]$/.test(r) && r.length > 3) out.add(r.slice(0, -1)); // profesoras → profesor
  });
  return out;
}
const palabrasDe = (texto) => normalizar(texto).split(' ').filter(Boolean);

function casiIguales(a, b) { // como mucho una letra distinta, de más o de menos
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; let j = 0; let fallos = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i += 1; j += 1; continue; }
    fallos += 1;
    if (fallos > 1) return false;
    if (a.length > b.length) i += 1; else if (b.length > a.length) j += 1; else { i += 1; j += 1; }
  }
  return fallos + (a.length - i) + (b.length - j) <= 1;
}

// ¿Dos palabras son la misma (por alguna de sus raíces, con una letra de margen)?
function mismaPalabra(a, b, lengua) {
  const ra = raices(a, lengua);
  for (const y of raices(b, lengua)) for (const x of ra) if (casiIguales(x, y)) return true;
  return false;
}
function mismoTexto(a, b, lengua) {
  return a.length === b.length && a.every((w, i) => mismaPalabra(w, b[i], lengua));
}

// ¿La respuesta es alguna de las aceptadas ('manzana/manzanas')?
// Vale entera, o una palabra suya si la aceptada es de una palabra («una manzana roja»).
export function coincide(texto, aceptadas, lengua) {
  const t = palabrasDe(texto);
  if (!t.length) return false;
  return aceptadas.some((s) => {
    const c = palabrasDe(s);
    if (!c.length) return false;
    if (mismoTexto(t, c, lengua)) return true;
    return c.length === 1 && t.some((w) => mismaPalabra(w, c[0], lengua));
  });
}

// ---------- Acertijos ----------
// Cada día: uno fácil, uno medio y uno difícil. 30 + 30 + 40 puntos.
// Pista 1: una frase. Pista 2: la primera letra y cuántas letras tiene.
// Cada pista se lleva una parte: sin pistas 100 %, con una 60 %, con dos 30 %. 3 intentos.

export const PUNTOS_ACERTIJO = [30, 30, 40];
export const INTENTOS_ACERTIJO = 3;
export const puntosAcertijo = (i, pistas) => Math.round(PUNTOS_ACERTIJO[i] * [1, 0.6, 0.3][pistas]);

export function retoAcertijos(iso, rotacion) {
  const n = ocurrencia(iso, 'acertijos', rotacion);
  return ['facil', 'media', 'dificil'].map((nivel) => {
    const item = sacar(`acertijo-${nivel}`, ACERTIJOS[nivel], n, 1)[0];
    const [texto, pista, respuestas] = enMiIdioma(item);
    const aceptadas = respuestas.split('/');
    return {
      nivel, texto, pista, respuesta: aceptadas[0],
      todas: IDIOMAS.flatMap((l) => (item[l] ? item[l][2].split('/').map((r) => [r, l]) : [])),
    };
  });
}
export const aciertaAcertijo = (a, texto) => a.todas.some(([r, l]) => coincide(texto, [r], l));

// ---------- La respuesta menos común ----------
// 4 preguntas. Cuanto menos común (y válida), más puntos:
// de las más dichas 5, comunes 15, poco comunes 25. Si no está en la lista, se prueba
// otra vez: 3 intentos por pregunta. (PUNTOS_RARA_ANTES: partidas de antes del 24-12-2026,
// cuando lo de fuera de la lista lo decidía la pareja.)

export const PREGUNTAS_RARA = 4;
export const INTENTOS_RARA = 3;
export const PUNTOS_RARA = { 1: 5, 2: 15, 3: 25, fallo: 0 };
export const PUNTOS_RARA_ANTES = { 1: 5, 2: 12, 3: 20, rara: 25, comun: 10, no: 0 };

function leerRara(linea) {
  const [pregunta, resto] = linea.split(' = ');
  const niveles = resto.split(' ; ').map((n) => n.split(', ').map((x) => x.trim().split('/')));
  return { pregunta, niveles };
}

export function retoRara(iso, rotacion) {
  const n = ocurrencia(iso, 'rara', rotacion);
  return sacar('rara', RARA, n, PREGUNTAS_RARA).map((item) => {
    const propia = leerRara(enMiIdioma(item));
    return {
      pregunta: propia.pregunta,
      masDichas: propia.niveles[0].map((x) => x[0]),
      pocoDichas: propia.niveles[2].map((x) => x[0]),
      listas: IDIOMAS.filter((l) => item[l]).map((l) => [l, leerRara(item[l]).niveles]),
      original: item,
    };
  });
}

// Nivel de una respuesta: 1, 2 o 3 si está en la lista; 'fuera' si no.
export function nivelRara(r, texto) {
  const orden = [idioma(), ...IDIOMAS.filter((l) => l !== idioma())];
  // Primero, la que es igual («tarta de queso» no es «tarta»); si no, la que se parece.
  const dicho = normalizar(texto);
  const pruebas = [(sin) => sin.some((x) => normalizar(x) === dicho), (sin, l) => coincide(texto, sin, l)];
  for (const prueba of pruebas) {
    for (const l of orden) {
      const niveles = r.listas.find(([x]) => x === l)?.[1] || [];
      const k = niveles.findIndex((nivel) => nivel.some((sin) => prueba(sin, l)));
      if (k >= 0) return k + 1;
    }
  }
  return 'fuera';
}
// El texto de la pregunta en mi idioma (para validar lo de la pareja).
export const preguntaRara = (iso, i, rotacion) => retoRara(iso, rotacion)[i]?.pregunta || '';

// ---------- Adivinar porcentajes ----------
// 5 preguntas, 20 puntos cada una según lo cerca: ≤2 → 20, ≤5 → 15, ≤10 → 10, ≤20 → 5.

export const PREGUNTAS_PORCENTAJE = 5;
export function puntosPorcentaje(real, dicho) {
  const d = Math.abs(real - dicho);
  if (d <= 2) return 20;
  if (d <= 5) return 15;
  if (d <= 10) return 10;
  if (d <= 20) return 5;
  return 0;
}
export function retoPorcentajes(iso, rotacion) {
  const n = ocurrencia(iso, 'porcentajes', rotacion);
  return sacar('porcentajes', PORCENTAJES, n, PREGUNTAS_PORCENTAJE).map((item) => ({
    valor: item.v, aprox: !!item.a, pregunta: enMiIdioma(item),
  }));
}
