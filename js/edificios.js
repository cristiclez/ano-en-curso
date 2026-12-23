// LO QUE SE CONSTRUYE EN LA CIUDAD (js/ciudad.js) · una casilla mide 1; cada cosa mira hacia y+ (su cara 'f').
// EDIFICIOS[id] = { nombre, precio, grupo: pestaña de la tienda, capa, w, d (casillas que ocupa), piezas({ c, n, luz, est }) }
//   capa: 'base' (calles, agua… van a ras de suelo) | 'edificio' | 'objeto' (se puede poner sobre una plaza o arena;
//         sobre: 'via' o 'agua' = solo ahí; enVia: true = también en la calle)
//   gente: vecinos que trae (por planta) · plantas, mejora: hasta cuántas se sube y lo que cuesta cada una
//   color: se puede cambiar (c = el que trae) · toca: lo que sale al tocarlo ('luz' = se enciende y se apaga)
// Para añadir uno: aquí y su nombre en los diccionarios.

import { caja, cubo } from './rio-cosas.js';
import { sombra } from './cubos.js';

const LADOS = ['f', 't', 'd', 'i'];
const BLANCO = '#F7F3EE'; const MADERA = '#B98A5E'; const OSCURA = '#7A5B42'; const GRIS = '#8C8790'; const TEJA = '#C4694F'; const AZUL = '#3E7CB1';
const m = (u0, u1, v0, v1, fill, cara = 'f') => ({ cara, u0, u1, v0, v1, fill });
const vidrio = (luz) => (luz ? '#FFE08A' : '#B5D8E6');

// Ventanas en rejilla en los lados que se digan.
function ventanas(cols, filas, luz, { v0 = 0.12, v1 = 0.94, lados = LADOS, gordo = 0.55 } = {}) {
  const salen = [];
  lados.forEach((lado) => {
    for (let i = 0; i < cols; i += 1) for (let j = 0; j < filas; j += 1) {
      const a = 1 / cols; const h = (v1 - v0) / filas;
      // De noche, alguna ventana se queda a oscuras: ya duermen.
      const dormida = luz && (i * 3 + j * 5 + lado.charCodeAt(0)) % 4 === 0;
      salen.push(m(a * (i + (1 - gordo) / 2), a * (i + (1 + gordo) / 2), v0 + h * (j + 0.2), v0 + h * (j + 0.8), dormida ? '#5B6B7C' : vidrio(luz), lado));
    }
  });
  return salen;
}
const puerta = (u0 = 0.38, u1 = 0.62, v1 = 0.7, c = OSCURA) => m(u0, u1, 0, v1, c);
// Tejado a dos aguas, a escalones; la cumbre va de lado a lado (eje x).
const tejado = (x, y, z, w, d, c, pasos = 3, alto = 0.13) => Array.from({ length: pasos }, (_, i) => caja(x, y + (i * d) / (2 * pasos), z + i * alto, w, d - (i * d) / pasos, alto, i % 2 ? sombra(c, 1.07) : c));
// Tejado a cuatro aguas o cúpula.
const punta = (x, y, z, l, c, pasos = 3, alto = 0.13) => Array.from({ length: pasos }, (_, i) => caja(x + (i * l) / (2 * pasos), y + (i * l) / (2 * pasos), z + i * alto, l - (i * l) / pasos, l - (i * l) / pasos, alto, i % 2 ? sombra(c, 1.07) : c));
const toldo = (x, y, z, w, c, n = 5) => Array.from({ length: n }, (_, i) => caja(x + (i * w) / n, y, z, w / n, 0.16, 0.08, i % 2 ? '#FFFFFF' : c));
const copa = (x, y, z, l, c) => [caja(x, y, z, l, l, l * 0.8, c), caja(x + l * 0.2, y + l * 0.2, z + l * 0.8, l * 0.6, l * 0.6, l * 0.35, sombra(c, 1.07))];
const HOJA = { invierno: '#E9EFF2', primavera: '#F0B9C8', verano: '#63A24B', otono: '#D9813F' };
const arbolito = (x, y, est, k = 1) => [caja(x + 0.14 * k, y + 0.14 * k, 0, 0.12 * k, 0.12 * k, 0.32 * k, OSCURA), ...copa(x, y, 0.3 * k, 0.4 * k, HOJA[est])];
const hierba = (w, d, est) => caja(0.03, 0.03, 0, w - 0.06, d - 0.06, 0.03, est === 'invierno' ? '#CFE0C4' : '#A9CF7A');

// Tienda de una casilla: fachada con escaparate, toldo y rótulo.
const tiendita = (pared, tono, luz, extra = []) => [
  caja(0.08, 0.08, 0, 0.84, 0.72, 0.78, pared, [puerta(0.68, 0.9, 0.62), m(0.1, 0.6, 0.14, 0.56, vidrio(luz)), ...ventanas(2, 1, luz, { lados: ['t', 'd', 'i'], v0: 0.3 })]),
  ...toldo(0.08, 0.8, 0.5, 0.84, tono), caja(0.05, 0.05, 0.78, 0.9, 0.78, 0.08, sombra(tono, 0.9)), ...extra,
];
const cochecito = (c, largo = 0.62) => [
  ...[[0.29, 0.26], [0.63, 0.26], [0.29, 0.14 + largo - 0.12], [0.63, 0.14 + largo - 0.12]].map(([x, y]) => caja(x, y, 0, 0.08, 0.12, 0.1, '#2A2124')),
  caja(0.31, 0.19, 0.05, 0.38, largo, 0.14, c, [m(0.06, 0.24, 0.35, 0.75, '#FFF0B8'), m(0.76, 0.94, 0.35, 0.75, '#FFF0B8'), m(0.06, 0.24, 0.35, 0.75, '#C9333F', 't'), m(0.76, 0.94, 0.35, 0.75, '#C9333F', 't')]),
];

export const EDIFICIOS = {
  // Vuestra casa: está desde el principio, no se compra; al tocarla se entra (js/secciones/casa.js)
  hogar: { nombre: 'Vuestra casa', precio: 0, grupo: '', capa: 'edificio', w: 2, d: 2, color: true, c: 0, gente: 2, piezas: ({ c, luz, est }) => [
    hierba(2, 2, est), caja(0.25, 0.2, 0.03, 1.25, 1.1, 0.8, BLANCO, [puerta(0.4, 0.6, 0.72, sombra(c, 0.8)), m(0.1, 0.3, 0.35, 0.72, vidrio(luz)), m(0.7, 0.9, 0.35, 0.72, vidrio(luz)), ...ventanas(2, 1, luz, { lados: ['t', 'd', 'i'], v0: 0.25 })]),
    ...tejado(0.17, 0.12, 0.83, 1.41, 1.26, c, 4, 0.15), caja(1.15, 0.35, 0.95, 0.18, 0.18, 0.58, '#B5685A'),
    caja(0.8, 1.3, 0.03, 0.2, 0.65, 0.02, '#E3D3B8'), ...arbolito(1.55, 1.45, est, 0.95), cubo(0.12, 1.6, 0.03, 0.14, '#D9466A'), cubo(0.36, 1.7, 0.03, 0.12, '#E9C46A'), caja(1.62, 0.95, 0.03, 0.05, 0.05, 0.3, GRIS), caja(1.55, 0.92, 0.33, 0.2, 0.11, 0.12, '#D9466A'),
  ] },

  // Casas
  casita: { nombre: 'Casita', precio: 10, grupo: 'casas', capa: 'edificio', w: 1, d: 1, color: true, c: 5, gente: 3, plantas: 3, mejora: 8, piezas: ({ c, n, luz }) => [
    caja(0.12, 0.12, 0, 0.76, 0.76, 0.55 * n, '#F3E6D0', [puerta(0.38, 0.62, 0.72 / n), ...ventanas(2, n, luz, { v0: n > 1 ? 1 / n : 0.3, lados: ['f'] }).slice(n > 1 ? 0 : 2), ...ventanas(2, n, luz, { lados: ['t', 'd', 'i'], v0: 0.12 / n })]),
    ...tejado(0.07, 0.07, 0.55 * n, 0.86, 0.86, c), caja(0.62, 0.25, 0.55 * n + 0.1, 0.13, 0.13, 0.4, '#B5685A'),
  ] },
  islena: { nombre: 'Casa blanca de isla', precio: 14, grupo: 'casas', capa: 'edificio', w: 1, d: 1, gente: 3, toca: ['💙', '🤍', '💙'], piezas: ({ luz }) => [
    caja(0.08, 0.08, 0, 0.84, 0.84, 0.6, '#FFFFFF', [puerta(0.16, 0.38, 0.66, AZUL), m(0.6, 0.82, 0.35, 0.68, luz ? '#FFE08A' : AZUL), ...ventanas(2, 1, luz, { lados: ['t', 'd', 'i'], v0: 0.25, gordo: 0.4 })]),
    caja(0.08, 0.08, 0.6, 0.5, 0.5, 0.34, '#FFFFFF', ventanas(1, 1, luz, { gordo: 0.35, v0: 0.1 })), ...punta(0.1, 0.1, 0.94, 0.46, AZUL, 3, 0.1), caja(0.7, 0.14, 0.6, 0.12, 0.12, 0.1, '#D07A52'), cubo(0.68, 0.12, 0.7, 0.16, '#D9466A'),
  ] },
  jardin: { nombre: 'Casa con jardín', precio: 24, grupo: 'casas', capa: 'edificio', w: 2, d: 2, color: true, c: 1, gente: 5, piezas: ({ c, luz, est }) => [
    hierba(2, 2, est), caja(0.2, 0.2, 0.03, 1.5, 0.85, 1.1, c, [puerta(0.42, 0.58, 0.42, BLANCO), ...ventanas(4, 2, luz, { lados: ['f', 't'] }).filter((x) => !(x.cara === 'f' && x.v0 < 0.5 && x.u0 > 0.2 && x.u1 < 0.8)), ...ventanas(2, 2, luz, { lados: ['d', 'i'] })]),
    ...tejado(0.12, 0.12, 1.13, 1.66, 1.01, '#5C5F73', 4), ...arbolito(0.15, 1.4, est, 1.1), caja(1.05, 1.3, 0.03, 0.75, 0.5, 0.03, '#7CC4E8'), ...[0, 1, 2, 3, 4, 5, 6].map((i) => caja(0.08 + i * 0.28, 1.9, 0.03, 0.07, 0.05, 0.2, '#FFFFFF')),
  ] },
  pisos: { nombre: 'Bloque de pisos', precio: 25, grupo: 'casas', capa: 'edificio', w: 1, d: 1, color: true, c: 3, gente: 6, plantas: 5, mejora: 12, piezas: ({ c, n, luz }) => {
    const p = n + 1; const h = 0.48 * p;
    return [caja(0.08, 0.08, 0, 0.84, 0.84, h, c, [puerta(0.36, 0.64, 0.75 / p, '#4A4347'), ...ventanas(3, p, luz, { v0: 0.02, v1: 0.98 }).filter((x) => x.cara !== 'f' || x.v0 > 0.9 / p)]),
      ...Array.from({ length: p - 1 }, (_, i) => caja(0.14, 0.92, 0.48 * (i + 1) + 0.03, 0.72, 0.07, 0.09, BLANCO)), caja(0.04, 0.04, h, 0.92, 0.92, 0.07, sombra(c, 0.85)), caja(0.55, 0.2, h + 0.07, 0.25, 0.25, 0.2, GRIS)];
  } },
  torre: { nombre: 'Rascacielos', precio: 90, grupo: 'casas', capa: 'edificio', w: 2, d: 2, gente: 30, plantas: 3, mejora: 45, toca: ['☁️', '🚁', '☁️'], piezas: ({ n, luz }) => {
    const h = 1.6 + n * 0.8;
    return [caja(0.1, 0.1, 0, 1.8, 1.8, 0.5, '#D9D3CB', [m(0.38, 0.62, 0, 0.85, '#4A4347'), ...ventanas(5, 1, luz, { v0: 0.2, lados: ['t', 'd', 'i'] })]), caja(0.3, 0.3, 0.5, 1.4, 1.4, h, '#6F93AD', ventanas(6, 4 + n * 2, luz, { v0: 0.02, v1: 0.98, gordo: 0.72 })),
      caja(0.55, 0.55, 0.5 + h, 0.9, 0.9, 0.5, '#7FA3BC', ventanas(4, 1, luz)), caja(0.95, 0.95, 1 + h, 0.1, 0.1, 0.7, GRIS), cubo(0.94, 0.94, 1.7 + h, 0.12, '#D9333F')];
  } },

  // Tiendas y sitios para salir
  panaderia: { nombre: 'Panadería', precio: 18, grupo: 'tiendas', capa: 'edificio', w: 1, d: 1, toca: ['🥖', '🥐', '🍞'], piezas: ({ luz }) => tiendita('#F5D3BC', '#C98A4B', luz, [caja(0.28, 0.35, 0.86, 0.46, 0.16, 0.15, '#D9A15E'), caja(0.34, 0.38, 1.01, 0.34, 0.1, 0.05, '#E8BC80')]) },
  cafeteria: { nombre: 'Cafetería', precio: 18, grupo: 'tiendas', capa: 'edificio', w: 1, d: 1, toca: ['☕', '🍰', '☕'], piezas: ({ luz }) => tiendita('#E8D9C8', '#7A4F3A', luz, [caja(0.35, 0.3, 0.86, 0.26, 0.26, 0.24, '#FFFFFF'), caja(0.56, 0.37, 0.92, 0.08, 0.1, 0.12, '#FFFFFF'), caja(0.38, 0.33, 1.1, 0.2, 0.2, 0.02, '#6B4232')]) },
  heladeria: { nombre: 'Heladería', precio: 16, grupo: 'tiendas', capa: 'edificio', w: 1, d: 1, toca: ['🍦', '🍨', '🍦'], piezas: ({ luz }) => tiendita('#FBE3EA', '#E58AA3', luz, [caja(0.4, 0.35, 0.86, 0.14, 0.14, 0.16, '#D9A15E'), cubo(0.34, 0.29, 1.02, 0.26, '#F7C6D3'), cubo(0.39, 0.34, 1.28, 0.16, '#FFF6E0')]) },
  floristeria: { nombre: 'Floristería', precio: 16, grupo: 'tiendas', capa: 'edificio', w: 1, d: 1, toca: ['🌷', '🌻', '🌹'], piezas: ({ luz }) => tiendita('#DDE8CC', '#6BA053', luz, [[0.1, '#D9466A'], [0.26, '#E9C46A'], [0.42, '#B88FC4']].flatMap(([x, k]) => [caja(x, 0.86, 0, 0.12, 0.1, 0.12, '#D07A52'), cubo(x, 0.85, 0.12, 0.12, k)])) },
  libreria: { nombre: 'Librería', precio: 18, grupo: 'tiendas', capa: 'edificio', w: 1, d: 1, toca: ['📚', '📖', '📚'], piezas: ({ luz }) => tiendita('#C5DDE8', '#4E6E8E', luz, [caja(0.25, 0.32, 0.86, 0.5, 0.3, 0.09, '#C9707F'), caja(0.28, 0.32, 0.95, 0.44, 0.3, 0.09, '#E3B94F'), caja(0.25, 0.32, 1.04, 0.48, 0.3, 0.09, '#8DB36A')]) },
  taberna: { nombre: 'Taberna griega', precio: 28, grupo: 'tiendas', capa: 'edificio', w: 2, d: 1, toca: ['🥗', '🍷', '🎶'], piezas: ({ luz }) => [
    caja(0.08, 0.08, 0, 1.05, 0.84, 0.72, '#FFFFFF', [puerta(0.2, 0.4, 0.72, AZUL), m(0.55, 0.88, 0.3, 0.7, vidrio(luz)), ...ventanas(2, 1, luz, { lados: ['t', 'i'], v0: 0.3 })]), caja(0.04, 0.04, 0.72, 1.13, 0.92, 0.09, AZUL),
    ...[[1.2, 0.1], [1.86, 0.1], [1.2, 0.84], [1.86, 0.84]].map(([x, y]) => caja(x, y, 0, 0.06, 0.06, 0.66, MADERA)), ...[0, 1, 2, 3, 4].map((i) => caja(1.14, 0.08 + i * 0.18, 0.66, 0.82, 0.08, 0.06, i % 2 ? '#7FB566' : MADERA)),
    ...[0.2, 0.6].flatMap((y) => [caja(1.5, y + 0.07, 0, 0.06, 0.06, 0.2, OSCURA), caja(1.4, y, 0.2, 0.26, 0.2, 0.04, '#7FB0CC')]),
  ] },
  super: { nombre: 'Supermercado', precio: 35, grupo: 'tiendas', capa: 'edificio', w: 2, d: 2, toca: ['🛒', '🍎', '🥦'], piezas: ({ luz }) => [caja(0.03, 0.03, 0, 1.94, 1.94, 0.02, '#A9A4A8'), caja(0.12, 0.1, 0.02, 1.76, 1.2, 0.85, BLANCO, [m(0.06, 0.4, 0.1, 0.6, vidrio(luz)), m(0.6, 0.94, 0.1, 0.6, vidrio(luz)), m(0.43, 0.57, 0, 0.62, '#4A4347'), m(0, 1, 0.72, 0.94, '#6BA053'), ...ventanas(3, 1, luz, { lados: ['d', 'i', 't'], v0: 0.3 })]), caja(0.08, 0.06, 0.87, 1.84, 1.28, 0.08, '#6BA053'), ...[0.3, 0.8, 1.3].map((x) => caja(x, 1.45, 0.02, 0.03, 0.45, 0.01, '#FFFFFF')), caja(0.4, 1.48, 0.02, 0.3, 0.4, 0.2, '#C9707F')] },
  cine: { nombre: 'Cine', precio: 40, grupo: 'tiendas', capa: 'edificio', w: 2, d: 1, toca: ['🍿', '🎬', '🎟️'], piezas: ({ luz }) => [caja(0.08, 0.08, 0, 1.84, 0.74, 1.2, '#7A2638', [m(0.3, 0.7, 0, 0.42, '#2A2124'), m(0.08, 0.24, 0.12, 0.5, '#F3C6D1'), m(0.76, 0.92, 0.12, 0.5, '#C2DFEC'), ...ventanas(2, 1, luz, { lados: ['t', 'd', 'i'], v0: 0.4 })]), caja(0.35, 0.82, 0.55, 1.3, 0.16, 0.3, '#F7E4A3', [0, 1, 2, 3, 4, 5].map((i) => m(0.06 + i * 0.15, 0.13 + i * 0.15, 0.35, 0.65, luz ? '#E5566A' : '#7A2638'))), caja(0.04, 0.04, 1.2, 1.92, 0.82, 0.08, '#5E1C2B')] },

  // Para todos
  colegio: { nombre: 'Colegio', precio: 45, grupo: 'publico', capa: 'edificio', w: 2, d: 2, toca: ['✏️', '🎒', '🔔'], piezas: ({ luz }) => [caja(0.03, 0.03, 0, 1.94, 1.94, 0.02, '#E3C9A0'), caja(0.12, 0.12, 0.02, 1.76, 0.9, 1, '#E9B96A', [puerta(0.43, 0.57, 0.46, '#5E8A45'), ...ventanas(5, 2, luz).filter((x) => !(x.cara === 'f' && x.v0 < 0.4 && x.u0 > 0.35 && x.u1 < 0.65))]), caja(0.07, 0.07, 1.02, 1.86, 1, 0.08, TEJA), caja(0.8, 0.4, 1.1, 0.4, 0.4, 0.35, '#E9B96A', [m(0.25, 0.75, 0.2, 0.8, '#FFFFFF')]), ...punta(0.76, 0.36, 1.45, 0.48, TEJA), caja(0.3, 1.45, 0.02, 0.04, 0.04, 0.75, GRIS), caja(0.34, 1.46, 0.55, 0.3, 0.02, 0.2, '#C9333F'), caja(1.2, 1.4, 0.02, 0.4, 0.35, 0.02, '#7FB0CC')] },
  hospital: { nombre: 'Hospital', precio: 60, grupo: 'publico', capa: 'edificio', w: 2, d: 2, toca: ['🩺', '💊', '❤️‍🩹'], piezas: ({ luz }) => [caja(0.1, 0.1, 0, 1.8, 1.25, 1.5, '#FFFFFF', ventanas(6, 3, luz, { v0: 0.02 }).filter((x) => !(x.cara === 'f' && x.u0 > 0.3 && x.u1 < 0.7))), caja(0.65, 1.35, 0, 0.7, 0.35, 0.5, '#E8EEF0', [m(0.15, 0.85, 0, 0.8, vidrio(luz))]), caja(0.68, 1.35, 0.8, 0.64, 0.05, 0.64, '#C9333F', [m(0.4, 0.6, 0.15, 0.85, '#FFFFFF'), m(0.15, 0.85, 0.4, 0.6, '#FFFFFF')]), caja(0.06, 0.06, 1.5, 1.88, 1.33, 0.08, '#C9D8DC'), caja(1.5, 1.5, 0, 0.32, 0.45, 0.25, '#FFFFFF', [m(0, 1, 0.3, 0.45, '#C9333F', 'd')])] },
  ayuntamiento: { nombre: 'Ayuntamiento', precio: 60, grupo: 'publico', capa: 'edificio', w: 2, d: 2, toca: ['🎉', '📜', '🎉'], piezas: ({ luz }) => [caja(0.1, 0.1, 0, 1.8, 1.45, 0.1, '#CFC7BC'), caja(0.2, 0.2, 0.1, 1.6, 1.1, 1, '#EADBC2', ventanas(5, 2, luz).concat([m(0.42, 0.58, 0, 0.5, OSCURA)])), ...[0.3, 0.6, 1.3, 1.6].map((x) => caja(x, 1.35, 0.1, 0.1, 0.1, 0.9, '#FFFFFF')), caja(0.15, 0.15, 1.1, 1.7, 1.38, 0.1, '#FFFFFF'), caja(0.75, 0.5, 1.2, 0.5, 0.5, 0.7, '#EADBC2', [m(0.2, 0.8, 0.35, 0.92, '#FFFFFF'), m(0.46, 0.54, 0.6, 0.85, '#2A2124'), m(0.5, 0.7, 0.58, 0.66, '#2A2124')]), ...punta(0.7, 0.45, 1.9, 0.6, '#5C7F86', 4)] },
  biblioteca: { nombre: 'Biblioteca', precio: 35, grupo: 'publico', capa: 'edificio', w: 2, d: 1, toca: ['📖', '🤫', '📚'], piezas: ({ luz }) => [caja(0.08, 0.1, 0, 1.84, 0.75, 0.95, '#B5685A', [puerta(0.44, 0.56, 0.6), ...ventanas(6, 1, luz, { v0: 0.2, v1: 0.9 }).filter((x) => !(x.cara === 'f' && x.u0 > 0.33 && x.u1 < 0.67))]), ...tejado(0.04, 0.05, 0.95, 1.92, 0.86, '#5C5F73')] },
  iglesia: { nombre: 'Iglesia griega', precio: 40, grupo: 'publico', capa: 'edificio', w: 1, d: 2, toca: ['🔔', '🕊️', '🔔'], piezas: ({ luz }) => [caja(0.1, 0.1, 0, 0.8, 1.5, 0.85, '#FFFFFF', [puerta(0.36, 0.64, 0.55, AZUL), ...ventanas(3, 1, luz, { lados: ['d', 'i'], v0: 0.3, gordo: 0.3 })]), caja(0.18, 0.4, 0.85, 0.64, 0.64, 0.25, '#FFFFFF', ventanas(3, 1, luz, { gordo: 0.4 })), ...punta(0.2, 0.42, 1.1, 0.6, AZUL, 4, 0.11), caja(0.48, 0.7, 1.54, 0.04, 0.04, 0.22, '#E9C46A'), caja(0.44, 0.7, 1.64, 0.12, 0.04, 0.04, '#E9C46A'), caja(0.3, 1.42, 0.85, 0.4, 0.16, 0.42, '#FFFFFF', [m(0.3, 0.7, 0.2, 0.8, AZUL)])] },
  templo: { nombre: 'Templo griego', precio: 70, grupo: 'publico', capa: 'edificio', w: 2, d: 2, toca: ['🏛️', '🦉', '✨'], piezas: ({ luz }) => [caja(0.05, 0.05, 0, 1.9, 1.9, 0.1, '#DCD0BA'), caja(0.15, 0.15, 0.1, 1.7, 1.7, 0.1, '#E6DBC7'), caja(0.55, 0.45, 0.2, 0.9, 1.1, 0.8, '#D9CCB4', [m(0.3, 0.7, 0, 0.8, luz ? '#FFE08A' : '#6B5B48')]), ...[0, 1, 2, 3, 4].flatMap((i) => [[0.22 + i * 0.36, 1.66], [0.22 + i * 0.36, 0.22]]).concat([1, 2, 3].flatMap((i) => [[0.22, 0.22 + i * 0.36], [1.66, 0.22 + i * 0.36]])).map(([x, y]) => caja(x, y, 0.2, 0.13, 0.13, 0.85, '#F4ECDD')), caja(0.14, 0.14, 1.05, 1.72, 1.72, 0.12, '#E6DBC7'), ...[0, 1, 2].map((i) => caja(0.12 + i * 0.28, 0.12, 1.17 + i * 0.13, 1.76 - i * 0.56, 1.76, 0.13, i % 2 ? '#DCD0BA' : '#EDE3D2'))] },
  faro: { nombre: 'Faro', precio: 35, grupo: 'publico', capa: 'edificio', w: 1, d: 1, toca: 'luz', brillo: 2.2, piezas: ({ luz }) => [caja(0.12, 0.12, 0, 0.76, 0.76, 0.18, '#B8B2A8'), ...[0, 1, 2, 3, 4].map((i) => caja(0.24 + i * 0.03, 0.24 + i * 0.03, 0.18 + i * 0.36, 0.52 - i * 0.06, 0.52 - i * 0.06, 0.36, i % 2 ? '#C9404F' : '#FFFFFF', i === 0 ? [puerta(0.32, 0.68, 0.8)] : [])), caja(0.28, 0.28, 1.98, 0.44, 0.44, 0.05, '#4A4347'), cubo(0.36, 0.36, 2.03, 0.28, luz ? '#FFE08A' : '#DCE8EC'), ...punta(0.31, 0.31, 2.31, 0.38, '#C9404F', 2)] },
  molino: { nombre: 'Molino', precio: 30, grupo: 'publico', capa: 'edificio', w: 1, d: 1, toca: ['🌾', '💨', '🌾'], piezas: ({ luz }) => [caja(0.15, 0.1, 0, 0.7, 0.7, 0.7, '#FFFFFF', [puerta(0.36, 0.64, 0.6, AZUL)]), caja(0.2, 0.15, 0.7, 0.6, 0.6, 0.6, '#FFFFFF', ventanas(1, 1, luz, { gordo: 0.3, lados: ['t', 'd', 'i'] })), ...punta(0.15, 0.1, 1.3, 0.7, '#8A6242', 4, 0.12), caja(0.47, 0.8, 0.45, 0.06, 0.05, 1.25, MADERA), caja(-0.1, 0.8, 1.05, 1.2, 0.05, 0.06, MADERA), caja(0.53, 0.81, 1.25, 0.14, 0.03, 0.44, '#F4ECDD'), caja(0.33, 0.81, 0.46, 0.14, 0.03, 0.44, '#F4ECDD'), caja(0.68, 0.81, 0.91, 0.4, 0.03, 0.14, '#F4ECDD'), caja(-0.08, 0.81, 1.11, 0.4, 0.03, 0.14, '#F4ECDD')] },

  // Para divertirse
  fuente: { nombre: 'Fuente', precio: 14, grupo: 'ocio', capa: 'objeto', w: 1, d: 1, toca: ['💧', '🪙', '💧'], piezas: () => [caja(0.1, 0.1, 0, 0.8, 0.8, 0.16, '#B8B2A8'), caja(0.17, 0.17, 0.16, 0.66, 0.66, 0.02, '#7CC4E8'), caja(0.42, 0.42, 0.18, 0.16, 0.16, 0.3, '#CFC7BC'), caja(0.3, 0.3, 0.48, 0.4, 0.4, 0.07, '#B8B2A8'), caja(0.44, 0.44, 0.55, 0.12, 0.12, 0.22, '#BFE6F5')] },
  estatua: { nombre: 'Estatua de los dos', precio: 15, grupo: 'ocio', capa: 'objeto', w: 1, d: 1, toca: ['❤️', '📸', '❤️'], piezas: () => [caja(0.18, 0.2, 0, 0.64, 0.6, 0.28, '#CFC7BC', [m(0.25, 0.75, 0.3, 0.7, '#E9C46A')]), ...[0.27, 0.53].flatMap((x, i) => [caja(x + 0.02, 0.42, 0.28, 0.16, 0.12, 0.16, '#B5832C'), caja(x, 0.4, 0.44, 0.2, 0.16, 0.2, '#D9A441'), caja(x - 0.015, 0.37, 0.64, 0.23, 0.22, 0.22, i ? '#EDC46C' : '#E6B957', [m(0.18, 0.34, 0.4, 0.62, '#7A5518'), m(0.66, 0.82, 0.4, 0.62, '#7A5518')])])] },
  kiosco: { nombre: 'Quiosco', precio: 12, grupo: 'ocio', capa: 'objeto', w: 1, d: 1, toca: ['📰', '🥤', '🍫'], piezas: ({ luz }) => [caja(0.2, 0.2, 0, 0.6, 0.55, 0.62, '#E3B94F', [m(0.12, 0.88, 0.42, 0.85, luz ? '#FFE08A' : '#5A3B2B'), m(0.08, 0.48, 0.05, 0.35, '#C9707F'), m(0.54, 0.92, 0.05, 0.35, '#7FB0CC')]), ...toldo(0.12, 0.72, 0.56, 0.76, '#C9404F'), caja(0.12, 0.12, 0.62, 0.76, 0.7, 0.08, '#C9404F')] },
  columpios: { nombre: 'Parque infantil', precio: 20, grupo: 'ocio', capa: 'edificio', w: 2, d: 1, toca: ['🛝', '🎈', '😄'], piezas: () => [caja(0.04, 0.04, 0, 1.92, 0.92, 0.03, '#EAD7A8'), caja(0.15, 0.3, 0.03, 0.06, 0.06, 0.75, '#C9404F'), caja(0.85, 0.3, 0.03, 0.06, 0.06, 0.75, '#C9404F'), caja(0.15, 0.3, 0.78, 0.76, 0.06, 0.06, '#C9404F'), ...[0.32, 0.6].flatMap((x) => [caja(x, 0.32, 0.25, 0.015, 0.02, 0.53, GRIS), caja(x + 0.13, 0.32, 0.25, 0.015, 0.02, 0.53, GRIS), caja(x - 0.01, 0.26, 0.22, 0.17, 0.14, 0.03, '#3E7CB1')]), caja(1.35, 0.12, 0.03, 0.34, 0.24, 0.6, '#E3B94F'), ...[0, 1, 2, 3].map((i) => caja(1.38, 0.36 + i * 0.13, 0.03, 0.28, 0.13, 0.48 - i * 0.13, '#6DB35A'))] },
  piscina: { nombre: 'Piscina', precio: 35, grupo: 'ocio', capa: 'edificio', w: 2, d: 2, toca: ['💦', '🤿', '💦'], piezas: () => [caja(0.05, 0.05, 0, 1.9, 1.9, 0.08, '#EFE6D8'), caja(0.3, 0.25, 0.08, 1.4, 1.05, 0.02, '#5FC0E0', [m(0.02, 0.98, 0.32, 0.35, '#D9466A', 'a'), m(0.02, 0.98, 0.65, 0.68, '#D9466A', 'a')]), caja(0.15, 0.65, 0.08, 0.12, 0.2, 0.3, GRIS), caja(0.15, 0.68, 0.38, 0.35, 0.14, 0.04, '#FFFFFF'), ...[0.4, 1.1].flatMap((x) => [caja(x, 1.5, 0.08, 0.2, 0.36, 0.08, '#F7CFB4'), caja(x + 0.27, 1.6, 0.08, 0.03, 0.03, 0.5, GRIS), caja(x + 0.1, 1.45, 0.58, 0.36, 0.34, 0.06, '#C9404F')])] },
  futbol: { nombre: 'Campo de fútbol', precio: 40, grupo: 'ocio', capa: 'edificio', w: 3, d: 2, toca: ['⚽', '🏆', '⚽'], piezas: () => [...[0, 1, 2, 3, 4, 5].map((i) => caja(0.05 + i * 0.4833, 0.05, 0, 0.4833, 1.9, 0.04, i % 2 ? '#6FAE52' : '#7FBE5F')), ...[[0.12, 0.12, 2.76, 0.03], [0.12, 1.85, 2.76, 0.03], [0.12, 0.12, 0.03, 1.76], [2.85, 0.12, 0.03, 1.76], [1.485, 0.12, 0.03, 1.76]].map(([x, y, w, d]) => caja(x, y, 0.04, w, d, 0.005, '#FFFFFF')), ...[0.14, 2.8].flatMap((x) => [caja(x, 0.72, 0.045, 0.04, 0.04, 0.34, '#FFFFFF'), caja(x, 1.24, 0.045, 0.04, 0.04, 0.34, '#FFFFFF'), caja(x, 0.72, 0.385, 0.04, 0.56, 0.04, '#FFFFFF')]), cubo(1.9, 0.9, 0.045, 0.11, '#FFFFFF')] },
  noria: { nombre: 'Noria', precio: 80, grupo: 'ocio', capa: 'edificio', w: 2, d: 1, toca: ['🎡', '🎶', '✨'], piezas: ({ luz }) => {
    const tonos = ['#C9707F', '#7FB0CC', '#E3B94F', '#8DB36A', '#A98BC0', '#E0956A'];
    const pt = (i, n, r) => [1 + r * Math.cos((i * 2 * Math.PI) / n), 1.2 + r * Math.sin((i * 2 * Math.PI) / n)];
    return [caja(0.1, 0.15, 0, 1.8, 0.7, 0.08, '#CFC7BC'), ...[0.22, 0.72].map((y) => caja(0.95, y, 0.08, 0.1, 0.06, 1.16, '#F7F3EE')), caja(0.93, 0.3, 1.13, 0.14, 0.4, 0.14, GRIS),
      ...Array.from({ length: 24 }, (_, i) => { const [x, z] = pt(i, 24, 0.86); return caja(x - 0.1, 0.46, z - 0.1, 0.2, 0.08, 0.2, luz && i % 2 ? '#FFE08A' : '#F7F3EE'); }),
      ...Array.from({ length: 8 }, (_, i) => { const [x, z] = pt(i, 8, 0.45); return caja(x - 0.03, 0.48, z - 0.03, 0.06, 0.04, 0.06, '#DCD3C8'); }),
      ...Array.from({ length: 8 }, (_, i) => { const [x, z] = pt(i, 8, 0.86); return caja(x - 0.12, 0.54, z - 0.22, 0.24, 0.2, 0.2, tonos[i % 6], [m(0.15, 0.85, 0.4, 0.85, vidrio(luz))]); })];
  } },

  // Plantas y detalles
  arbol: { nombre: 'Árbol', precio: 2, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, toca: ['🍃', '🐦', '🍃'], piezas: ({ est }) => [caja(0.42, 0.42, 0, 0.16, 0.16, 0.42, OSCURA), ...copa(0.2, 0.2, 0.4, 0.6, HOJA[est])] },
  pino: { nombre: 'Pino', precio: 2, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, toca: ['🌲', '🐿️'], piezas: ({ est }) => { const nieve = est === 'invierno' ? LADOS.map((l) => m(0, 1, 0.7, 1, '#F4F6F8', l)) : []; return [caja(0.42, 0.42, 0, 0.16, 0.16, 0.2, OSCURA), caja(0.18, 0.18, 0.2, 0.64, 0.64, 0.34, '#3F7A50', nieve), caja(0.27, 0.27, 0.54, 0.46, 0.46, 0.32, '#46865A', nieve), caja(0.37, 0.37, 0.86, 0.26, 0.26, 0.3, '#4F9264', nieve)]; } },
  olivo: { nombre: 'Olivo', precio: 3, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, toca: ['🫒', '🫒', '🌿'], piezas: () => [caja(0.4, 0.42, 0, 0.18, 0.18, 0.3, '#8A7358'), caja(0.15, 0.2, 0.3, 0.7, 0.6, 0.36, '#8FA36B'), caja(0.28, 0.3, 0.66, 0.44, 0.4, 0.2, '#9DB079'), ...[[0.3, 0.45], [0.6, 0.6]].map(([x, z]) => caja(x, 0.78, z - 0.05, 0.07, 0.05, 0.07, '#4F5B34'))] },
  palmera: { nombre: 'Palmera', precio: 3, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, toca: ['🥥', '🌴'], piezas: () => [caja(0.42, 0.42, 0, 0.14, 0.14, 0.95, '#A9835B'), caja(0.36, 0.36, 0.95, 0.26, 0.26, 0.12, '#5FA04E'), ...[[0.02, 0.4, 0.36, 0.18], [0.6, 0.4, 0.36, 0.18], [0.4, 0.02, 0.18, 0.36], [0.4, 0.6, 0.18, 0.36]].map(([x, y, w, d]) => caja(x, y, 0.95, w, d, 0.08, '#6DB35A'))] },
  flores: { nombre: 'Flores', precio: 1, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, toca: ['🌸', '🐝', '🌸'], piezas: () => [[0.15, 0.2, '#E59AAE'], [0.55, 0.15, '#E9C46A'], [0.35, 0.45, '#B88FC4'], [0.68, 0.55, '#D9466A'], [0.12, 0.68, '#F7F3EE'], [0.48, 0.75, '#E59AAE']].flatMap(([x, y, k], i) => [caja(x + 0.05, y + 0.05, 0, 0.05, 0.05, 0.12 + (i % 3) * 0.04, '#5E8A45'), cubo(x, y, 0.12 + (i % 3) * 0.04, 0.15, k)]) },
  huerto: { nombre: 'Huerto', precio: 4, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, toca: ['🍅', '🥕', '🥬'], piezas: () => [0.08, 0.38, 0.68].flatMap((y, j) => [caja(0.06, y, 0, 0.88, 0.22, 0.07, '#8A6242'), ...[0.12, 0.36, 0.6, 0.82].map((x) => cubo(x, y + 0.05, 0.07, 0.11, ['#6DB35A', '#D9503F', '#E0956A'][j]))]) },
  banco: { nombre: 'Banco', precio: 2, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, toca: ['💕', '🥪'], piezas: () => [caja(0.2, 0.4, 0, 0.06, 0.24, 0.17, '#5C5358'), caja(0.74, 0.4, 0, 0.06, 0.24, 0.17, '#5C5358'), caja(0.14, 0.38, 0.17, 0.72, 0.28, 0.05, '#B07A4F'), caja(0.14, 0.36, 0.28, 0.72, 0.05, 0.16, '#C08A5C')] },
  farola: { nombre: 'Farola', precio: 2, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, enVia: true, toca: 'luz', brillo: 0.9, piezas: ({ luz }) => [caja(0.05, 0.05, 0, 0.16, 0.16, 0.07, '#4A4347'), caja(0.1, 0.1, 0.07, 0.06, 0.06, 0.78, '#5C5358'), cubo(0.04, 0.04, 0.85, 0.18, luz ? '#FFE08A' : '#E8E2D6'), caja(0.02, 0.02, 1.03, 0.22, 0.22, 0.05, '#4A4347')] },
  navidad: { nombre: 'Árbol de Navidad', precio: 12, grupo: 'detalles', capa: 'objeto', w: 1, d: 1, toca: ['🎁', '⭐', '🎁'], piezas: ({ luz }) => { const bolas = LADOS.flatMap((l, i) => [m(0.12 + (i % 3) * 0.1, 0.28 + (i % 3) * 0.1, 0.25, 0.55, '#D9466A', l), m(0.62, 0.78, 0.5, 0.82, luz ? '#FFE08A' : '#E9C46A', l)]); return [caja(0.42, 0.42, 0, 0.16, 0.16, 0.18, OSCURA), caja(0.12, 0.12, 0.18, 0.76, 0.76, 0.42, '#3F7A50', bolas), caja(0.24, 0.24, 0.6, 0.52, 0.52, 0.4, '#46865A', bolas), caja(0.35, 0.35, 1, 0.3, 0.3, 0.34, '#4F9264', bolas), cubo(0.42, 0.42, 1.34, 0.16, '#F2C53D')]; } },

  // Lo que se mueve
  coche: { nombre: 'Coche', precio: 5, grupo: 'vehiculos', capa: 'objeto', sobre: 'via', w: 1, d: 1, color: true, c: 0, toca: ['Pi, pi'], piezas: ({ c }) => [...cochecito(c), caja(0.34, 0.3, 0.19, 0.32, 0.34, 0.14, '#CFE6EF', [m(0, 1, 0, 1, '#8DB8C9'), m(0, 1, 0, 1, '#8DB8C9', 't')]), caja(0.34, 0.3, 0.33, 0.32, 0.34, 0.03, c)] },
  taxi: { nombre: 'Taxi', precio: 6, grupo: 'vehiculos', capa: 'objeto', sobre: 'via', w: 1, d: 1, toca: ['🚕', '💨'], piezas: () => [...cochecito('#F2C53D'), caja(0.34, 0.3, 0.19, 0.32, 0.34, 0.14, '#CFE6EF', [m(0, 1, 0, 1, '#8DB8C9'), m(0, 1, 0, 1, '#8DB8C9', 't')]), caja(0.34, 0.3, 0.33, 0.32, 0.34, 0.03, '#F2C53D'), caja(0.42, 0.42, 0.36, 0.16, 0.1, 0.07, '#FFFFFF')] },
  autobus: { nombre: 'Autobús', precio: 10, grupo: 'vehiculos', capa: 'objeto', sobre: 'via', w: 1, d: 2, color: true, c: 1, toca: ['🚌', '💨'], piezas: ({ c }) => [...[[0.24, 0.35], [0.68, 0.35], [0.24, 1.4], [0.68, 1.4]].map(([x, y]) => caja(x, y, 0, 0.08, 0.18, 0.13, '#2A2124')), caja(0.26, 0.2, 0.06, 0.48, 1.55, 0.52, c, [m(0.08, 0.92, 0.42, 0.88, '#BFDDE8'), m(0.08, 0.92, 0.5, 0.88, '#BFDDE8', 't'), ...['d', 'i'].flatMap((l) => [0, 1, 2, 3, 4].map((i) => m(0.05 + i * 0.19, 0.19 + i * 0.19, 0.45, 0.85, '#BFDDE8', l)))]), caja(0.28, 0.22, 0.58, 0.44, 1.51, 0.04, '#FFFFFF')] },
  barca: { nombre: 'Barca', precio: 6, grupo: 'vehiculos', capa: 'objeto', sobre: 'agua', w: 1, d: 1, color: true, c: 1, toca: ['🎣', '🐟'], piezas: ({ c }) => [caja(0.33, 0.12, 0, 0.34, 0.76, 0.1, c), caja(0.27, 0.06, 0.1, 0.46, 0.88, 0.08, BLANCO), caja(0.33, 0.12, 0.17, 0.34, 0.76, 0.015, MADERA), caja(0.3, 0.4, 0.18, 0.4, 0.1, 0.05, OSCURA)] },
  velero: { nombre: 'Velero', precio: 10, grupo: 'vehiculos', capa: 'objeto', sobre: 'agua', w: 1, d: 1, toca: ['⛵', '🐬', '🌊'], piezas: () => [caja(0.32, 0.08, 0, 0.36, 0.84, 0.14, '#7A2638'), caja(0.28, 0.04, 0.14, 0.44, 0.92, 0.06, '#FFFFFF'), caja(0.48, 0.45, 0.2, 0.05, 0.05, 1.1, MADERA), ...[0, 1, 2, 3].map((i) => caja(0.49, 0.5, 0.32 + i * 0.22, 0.03, 0.4 - i * 0.09, 0.22, i % 2 ? '#FFFFFF' : '#F4E1E5')), ...[0, 1, 2].map((i) => caja(0.49, 0.18 + i * 0.08, 0.32 + i * 0.22, 0.03, 0.27 - i * 0.08, 0.22, '#FFFFFF'))] },

  // El suelo: se dibuja aparte, a ras de tierra (js/ciudad.js)
  via: { nombre: 'Calle', precio: 1, grupo: 'suelo', capa: 'base', w: 1, d: 1 },
  plaza: { nombre: 'Plaza', precio: 1, grupo: 'suelo', capa: 'base', w: 1, d: 1 },
  agua: { nombre: 'Agua', precio: 1, grupo: 'suelo', capa: 'base', w: 1, d: 1, toca: ['🐟', '💧'] },
  arena: { nombre: 'Playa', precio: 1, grupo: 'suelo', capa: 'base', w: 1, d: 1, toca: ['🐚', '🏖️', '🦀'] },
};
export const GRUPOS_CIUDAD = ['suelo', 'casas', 'tiendas', 'publico', 'ocio', 'detalles', 'vehiculos'];
