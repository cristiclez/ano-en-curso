// =========================================================
//  EL CORRAL (juego del sábado).
//
//  Un prado de 8 × 10 casillas con charcas (agua) y una oveja.
//  Tienes unas cuantas vallas: ponlas en la hierba para que la oveja
//  no pueda llegar al borde del prado. Los puntos van por el tamaño del
//  corral (las casillas que le quedan a la oveja para moverse), comparado
//  con el mejor que encontró la app: igualarlo = 100 puntos.
//  La oveja anda en cruz (arriba, abajo, izquierda, derecha), no en diagonal,
//  y no cruza el agua.
//
//  Partida: cerca: { vallas: [índice…], entregado, area }
// =========================================================

import { azar, entre } from './azar.js';

export const ANCHO_CORRAL = 8;
export const ALTO_CORRAL = 10;
const N = ANCHO_CORRAL * ALTO_CORRAL;
const fila = (i) => Math.floor(i / ANCHO_CORRAL);
const col = (i) => i % ANCHO_CORRAL;
export const enBorde = (i) => fila(i) === 0 || col(i) === 0 || fila(i) === ALTO_CORRAL - 1 || col(i) === ANCHO_CORRAL - 1;
function vecinas(i) {
  const v = [];
  if (fila(i) > 0) v.push(i - ANCHO_CORRAL);
  if (fila(i) < ALTO_CORRAL - 1) v.push(i + ANCHO_CORRAL);
  if (col(i) > 0) v.push(i - 1);
  if (col(i) < ANCHO_CORRAL - 1) v.push(i + 1);
  return v;
}

// Hasta dónde llega la oveja con estas vallas: { cerrado, zona: [índices] }
export function recorrido(prado, vallas) {
  const bloqueo = new Set(vallas);
  const vistas = new Set([prado.oveja]);
  const cola = [prado.oveja];
  let cerrado = true;
  while (cola.length) {
    const i = cola.shift();
    if (enBorde(i)) cerrado = false;
    vecinas(i).forEach((j) => {
      if (vistas.has(j) || prado.agua[j] || bloqueo.has(j)) return;
      vistas.add(j);
      cola.push(j);
    });
  }
  return { cerrado, zona: [...vistas] };
}

// Un corral hecho creciendo desde la oveja, casilla a casilla, la que menos vallas pide.
function crecer(r, agua, oveja, maxVallas) {
  const dentro = new Set([oveja]);
  const frontera = new Set(vecinas(oveja).filter((j) => !agua[j]));
  let mejor = frontera.size <= maxVallas ? { tam: 1, zona: [oveja], vallas: [...frontera] } : null;
  for (let paso = 0; paso < 45; paso += 1) {
    const candidatas = [...frontera].filter((c) => !enBorde(c));
    if (!candidatas.length) break;
    let elegida = null; let coste = Infinity;
    candidatas.forEach((c) => {
      const nuevas = vecinas(c).filter((j) => !agua[j] && !dentro.has(j) && !frontera.has(j)).length;
      const valor = nuevas - 1 + r() * 1.6; // un poco de azar para probar formas distintas
      if (valor < coste) { coste = valor; elegida = c; }
    });
    dentro.add(elegida);
    frontera.delete(elegida);
    vecinas(elegida).forEach((j) => { if (!agua[j] && !dentro.has(j)) frontera.add(j); });
    if (frontera.size <= maxVallas && (!mejor || dentro.size > mejor.tam)) {
      mejor = { tam: dentro.size, zona: [...dentro], vallas: [...frontera] };
    }
  }
  return mejor;
}

// El prado de un día: { agua: [bool × 80], oveja, vallas (cuántas hay), meta, solucion: { zona, vallas } }
const cache = new Map();
export function pradoDelDia(iso) {
  if (cache.has(iso)) return cache.get(iso);
  const r = azar(`corral-${iso}`);
  let elegido = null;
  for (let mapa = 0; mapa < 40 && !elegido; mapa += 1) {
    const agua = Array(N).fill(false);
    // Charcas: unas manchas que crecen al azar
    const charcas = entre(r, 4, 7);
    for (let c = 0; c < charcas; c += 1) {
      let i = Math.floor(r() * N);
      const tam = entre(r, 2, 7);
      for (let k = 0; k < tam; k += 1) {
        agua[i] = true;
        const v = vecinas(i);
        i = v[Math.floor(r() * v.length)];
      }
    }
    const libres = Array.from({ length: N }, (_, i) => i).filter((i) => !agua[i] && !enBorde(i));
    if (!libres.length) continue;
    const oveja = libres[Math.floor(r() * libres.length)];
    const maxVallas = entre(r, 7, 11);
    let mejor = null;
    for (let intento = 0; intento < 60; intento += 1) {
      const x = crecer(r, agua, oveja, maxVallas);
      if (x && (!mejor || x.tam > mejor.tam || (x.tam === mejor.tam && x.vallas.length < mejor.vallas.length))) mejor = x;
    }
    // Que haga falta cercar (sin vallas se escapa), que el corral sea bueno y que pida varias vallas.
    const sinVallas = recorrido({ agua, oveja }, []);
    if (!mejor || sinVallas.cerrado || mejor.tam < 12 || mejor.vallas.length < 5) continue;
    elegido = { agua, oveja, vallas: mejor.vallas.length, meta: mejor.tam, solucion: { zona: mejor.zona, vallas: mejor.vallas } };
  }
  if (!elegido) { // por si acaso: un prado sencillo
    const agua = Array(N).fill(false);
    elegido = { agua, oveja: 4 * ANCHO_CORRAL + 3, vallas: 12, meta: 9, solucion: { zona: [], vallas: [] } };
  }
  cache.set(iso, elegido);
  return elegido;
}

// Puntos: el tamaño del corral frente a la meta (igualarla o pasarla = 100). Si se escapa, 0.
export const puntosCorral = (meta, area) => Math.max(0, Math.min(100, Math.round((100 * (area || 0)) / meta)));
