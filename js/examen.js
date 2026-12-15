// =========================================================
//  EXAMEN DEL DOMINGO · 10 preguntas sobre las frases de la semana
//  (las de lunes a sábado; si son pocas, se completan con las de
//  semanas anteriores). 10 puntos cada una, 100 en total.
//  Tipos:
//    · 'sentido':  ves la frase y eliges qué significa (4 opciones).
//    · 'frase':    ves el significado y eliges la frase (4 opciones).
//    · 'ordenar':  ves el significado y tocas las palabras en orden.
//                  (en lugar de escribir: en el móvil no suele haber
//                  teclado griego).
//  Las preguntas se crean al empezar y se guardan en la partida, para
//  que no cambien aunque cambien las frases.
// =========================================================

import { TODAS, frase, textoDe, significadoDe, loQueAprendo, misFrases, frasesDeLaSemana } from './frases.js';
import { hayNosotros, yoSoy } from './nosotros.js';
import { aISO, desdeISO, inicioSemana } from './fechas.js';

export const PREGUNTAS_EXAMEN = 10;
export const PUNTOS_PREGUNTA = 10;
const MINIMO = 3; // frases necesarias para hacer examen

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
function barajar(r, lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// Las frases del examen de un domingo: las de esa semana y, si son menos de 6, las anteriores.
export function frasesDelExamen(iso) {
  if (!hayNosotros()) return [];
  const lunes = aISO(inicioSemana(desdeISO(iso)));
  const semana = frasesDeLaSemana(yoSoy(), lunes).map((x) => x.frase);
  const antes = misFrases().filter((x) => x.fecha < lunes).map((x) => x.frase);
  return [...new Set([...semana, ...antes])].slice(0, 6);
}
export const hayExamen = (iso) => frasesDelExamen(iso).length >= MINIMO;

export const palabrasDe = (texto) => texto.split(/\s+/).filter(Boolean);

// Crea las 10 preguntas (se guardan en la partida).
export function crearExamen(iso) {
  const lengua = loQueAprendo();
  const ids = frasesDelExamen(iso);
  const r = azar(`examen-${yoSoy()}-${iso}`);
  const tipos = barajar(r, ['sentido', 'sentido', 'sentido', 'sentido', 'frase', 'frase', 'frase', 'ordenar', 'ordenar', 'ordenar']);
  // Primero las fáciles: los tipos se ordenan sentido → frase → ordenar.
  const orden = { sentido: 0, frase: 1, ordenar: 2 };
  tipos.sort((a, b) => orden[a] - orden[b]);
  let turno = barajar(r, ids);
  const largas = (x) => palabrasDe(textoDe(frase(x), lengua)).length >= 3;
  const yaOrdenadas = new Set();
  const preguntas = tipos.map((tipo, k) => {
    if (k % ids.length === 0 && k) turno = barajar(r, ids);
    let id = turno[k % ids.length];
    // Para ordenar, mejor una frase de 3 palabras o más; si la que toca es corta, se busca otra.
    // (y, si se puede, una que aún no haya salido para ordenar).
    if (tipo === 'ordenar' && (!largas(id) || yaOrdenadas.has(id))) {
      const otra = ids.find((x) => largas(x) && !yaOrdenadas.has(x)) || (largas(id) ? id : ids.find(largas));
      if (!otra) return { tipo: 'frase', frase: id, opciones: opcionesPara(r, id) };
      id = otra;
    }
    if (tipo === 'ordenar') {
      yaOrdenadas.add(id);
      const palabras = palabrasDe(textoDe(frase(id), lengua));
      let mezcla = barajar(r, palabras.map((_, i) => i));
      if (mezcla.every((x, i) => x === i)) mezcla = [...mezcla.slice(1), mezcla[0]];
      return { tipo, frase: id, mezcla };
    }
    return { tipo, frase: id, opciones: opcionesPara(r, id) };
  });
  return { lengua, preguntas, respuestas: preguntas.map(() => null) };
}

// La buena y tres de otras frases (primero del mismo tema, que se parecen más).
function opcionesPara(r, id) {
  const buena = frase(id);
  const mismoTema = barajar(r, TODAS.filter((f) => f.tema === buena.tema && f.id !== id)).slice(0, 2);
  const otras = barajar(r, TODAS.filter((f) => f.tema !== buena.tema)).slice(0, 1);
  return barajar(r, [id, ...mismoTema.map((f) => f.id), ...otras.map((f) => f.id)]);
}

// Qué se ve en cada pregunta y en cada opción.
export function enunciado(e, q) {
  const f = frase(q.frase);
  return q.tipo === 'sentido' ? textoDe(f, e.lengua) : significadoDe(f, e.lengua);
}
export function textoOpcion(e, q, id) {
  const f = frase(id);
  return q.tipo === 'sentido' ? significadoDe(f, e.lengua) : textoDe(f, e.lengua);
}
export const palabrasMezcladas = (e, q) => {
  const palabras = palabrasDe(textoDe(frase(q.frase), e.lengua));
  return q.mezcla.map((i) => ({ i, texto: palabras[i] }));
};
// ¿Está bien ordenada? (compara las palabras, por si hay dos iguales como «σιγά σιγά»)
export function ordenCorrecto(e, q, orden) {
  const palabras = palabrasDe(textoDe(frase(q.frase), e.lengua));
  return orden.length === palabras.length && orden.every((i, k) => palabras[i] === palabras[k]);
}

export const puntosExamen = (e) => (e?.respuestas || []).map((x) => (x?.ok ? PUNTOS_PREGUNTA : 0));
export const examenTerminado = (e) => !!e && e.respuestas.every((x) => x);
