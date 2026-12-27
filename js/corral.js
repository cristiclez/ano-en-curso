// =========================================================
//  EL CORRAL (juego de algunos sábados y viernes: ROTACION en js/juegos.js).
//
//  Desde el 27-12-2026: un prado de 10 × 11 (js/prados-datos.js) con dos
//  ovejas, uno o dos lobos, charcas y tréboles. Con unas pocas vallas hay que
//  encerrar a las dos ovejas (juntas o cada una en su corral) sin que puedan
//  salir del prado ni llegar hasta un lobo. Cada casilla de dentro vale 1 y
//  cada trébol 4. La meta es el máximo exacto. Se ve y se toca en
//  js/corral-vista.js.
//    Partida: cerca: { vallas: [índice…], mejor?: { vallas, area }, entregado, area }
//
//  Antes: un prado de 8 × 10 al azar con una oveja. Se conserva
//  (pradoDelDia, puntosCorral) para los puntos de los días ya jugados.
// =========================================================

import { azar, entre } from './azar.js';
import { PRADOS } from './prados-datos.js';

export const CORRAL_NUEVO = '2026-12-27';

// El prado que toca (n = cuántas veces ha salido ya el juego).
export function prado(n) {
  const [mapa, vallas, meta, solucion] = PRADOS[((n % PRADOS.length) + PRADOS.length) % PRADOS.length];
  return { ancho: 10, alto: mapa.length / 10, mapa, vallas, meta, solucion };
}

// Hasta dónde llegan las ovejas con estas vallas:
// { cerrado, salida (alguna se escapa), lobo (alguna llega a él), zona: Set, valor, fugas: [camino más corto por el que falla] }
export function analizar(p, vallas) {
  const { ancho, alto, mapa } = p;
  const valla = new Set(vallas); const zona = new Set(); const fugas = [];
  let salida = false; let lobo = false;
  [...mapa].forEach((c, inicio) => {
    if (c !== 'o' || zona.has(inicio)) return;
    const viene = new Map([[inicio, -1]]); const cola = [inicio]; let fallo = -1;
    for (let k = 0; k < cola.length; k += 1) {
      const i = cola[k]; const x = i % ancho; const y = Math.floor(i / ancho);
      const borde = x === 0 || y === 0 || x === ancho - 1 || y === alto - 1;
      if (borde) salida = true;
      if (mapa[i] === 'L') lobo = true;
      if (fallo < 0 && (borde || mapa[i] === 'L')) fallo = i;
      zona.add(i);
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => {
        const a = x + dx; const b = y + dy; const j = b * ancho + a;
        if (a < 0 || b < 0 || a >= ancho || b >= alto || viene.has(j) || mapa[j] === '~' || valla.has(j)) return;
        viene.set(j, i); cola.push(j);
      });
    }
    if (fallo >= 0) {
      const camino = [];
      for (let i = fallo; i >= 0; i = viene.get(i)) camino.unshift(i);
      fugas.push(camino);
    }
  });
  let valor = 0;
  zona.forEach((i) => { valor += mapa[i] === '*' ? 4 : 1; });
  return { cerrado: !salida && !lobo, salida, lobo, zona, valor, fugas };
}

// Puntos: 100 solo con el máximo; quedarse corto cuesta (con la mitad, 35).
export const puntosPrado = (p, area) => (area >= p.meta ? 100 : Math.min(99, Math.round(100 * ((area || 0) / p.meta) ** 1.5)));

// ---------- El corral de antes ----------

const ANCHO_CORRAL = 8;
const ALTO_CORRAL = 10;
const N = ANCHO_CORRAL * ALTO_CORRAL;
const fila = (i) => Math.floor(i / ANCHO_CORRAL);
const col = (i) => i % ANCHO_CORRAL;
const enBorde = (i) => fila(i) === 0 || col(i) === 0 || fila(i) === ALTO_CORRAL - 1 || col(i) === ANCHO_CORRAL - 1;
function vecinas(i) {
  const v = [];
  if (fila(i) > 0) v.push(i - ANCHO_CORRAL);
  if (fila(i) < ALTO_CORRAL - 1) v.push(i + ANCHO_CORRAL);
  if (col(i) > 0) v.push(i - 1);
  if (col(i) < ANCHO_CORRAL - 1) v.push(i + 1);
  return v;
}

// Hasta dónde llega la oveja con estas vallas: { cerrado, zona: [índices] }
function recorrido(prado, vallas) {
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
