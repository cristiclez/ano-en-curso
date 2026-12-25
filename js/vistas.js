// =========================================================
//  LAS DOS VISTAS · levantar un edificio de cubitos.
//
//  Se ve la silueta que tiene que tener desde delante y desde la derecha
//  (lo más alto de cada columna y de cada fila) y hay que levantarlo
//  sobre un solar de n × n, con los menos cubitos posibles.
//  Tres edificios al día: 3×3, 4×4 y 5×5; en los dos últimos hay
//  casillas con un árbol, donde no se puede construir.
//
//  Puntos (25, 35 y 40): todos si las dos vistas están bien y con los
//  cubitos justos; cada cubito de más quita un 10 % (como mucho, la mitad).
//  Si las vistas no están bien, hasta un 40 % según lo que coincida.
//
//  Partida: vistas: [ { alturas: [n × n números], entregado } × 3 ]
// =========================================================

import { azar, entre } from './azar.js';

export const PUNTOS_VISTAS = [25, 35, 40];
const TALLAS = [{ n: 3, alto: 3, arboles: 0 }, { n: 4, alto: 4, arboles: 2 }, { n: 5, alto: 4, arboles: 4 }];

// Cómo se ve: lo más alto de cada columna (delante) y de cada fila (lado).
export function siluetas(n, alturas) {
  const delante = Array(n).fill(0); const lado = Array(n).fill(0);
  for (let i = 0; i < n * n; i += 1) {
    const f = Math.floor(i / n); const c = i % n; const a = alturas[i] || 0;
    delante[c] = Math.max(delante[c], a); lado[f] = Math.max(lado[f], a);
  }
  return { delante, lado };
}

// Los cubitos justos: una misma torre sirve para una fila y una columna de la misma altura.
// Por cada altura, se emparejan todas las que se pueda (sin contar los árboles); a las que
// quedan sueltas les toca una torre propia, que cabe en una columna (o fila) más alta.
export function resolver({ n, delante, lado, arbol }) {
  const alturas = Array(n * n).fill(0);
  const deColumna = Array(n).fill(-1); // qué fila comparte torre con cada columna
  const probar = (f, vistas) => {
    for (let c = 0; c < n; c += 1) {
      if (delante[c] !== lado[f] || arbol[f * n + c] || vistas.has(c)) continue;
      vistas.add(c);
      if (deColumna[c] < 0 || probar(deColumna[c], vistas)) { deColumna[c] = f; return true; }
    }
    return false;
  };
  for (let f = 0; f < n; f += 1) probar(f, new Set());
  const indices = [...Array(n).keys()];
  deColumna.forEach((f, c) => { if (f >= 0) alturas[f * n + c] = lado[f]; });
  indices.filter((f) => !deColumna.includes(f)).forEach((f) => {
    const c = indices.find((x) => !arbol[f * n + x] && delante[x] >= lado[f] && !alturas[f * n + x]);
    if (c !== undefined) alturas[f * n + c] = lado[f];
  });
  indices.filter((c) => deColumna[c] < 0).forEach((c) => {
    const f = indices.find((x) => !arbol[x * n + c] && lado[x] >= delante[c] && !alturas[x * n + c]);
    if (f !== undefined) alturas[f * n + c] = delante[c];
  });
  return alturas;
}
export const cubitos = (alturas) => alturas.reduce((s, x) => s + (x || 0), 0);

const cache = new Map();
// → [{ n, alto, arbol: [bool], delante, lado, solucion: [alturas], justos }] × 3
export function edificiosDelDia(iso) {
  if (cache.has(iso)) return cache.get(iso);
  const r = azar(`vistas-${iso}`);
  const lista = TALLAS.map(({ n, alto, arboles }) => {
    for (let intento = 0; ; intento += 1) {
      const arbol = Array(n * n).fill(false);
      for (let k = 0; k < arboles;) { const i = Math.floor(r() * n * n); if (!arbol[i]) { arbol[i] = true; k += 1; } }
      const alturas = arbol.map((a) => (a || r() < 0.55 ? 0 : entre(r, 1, alto)));
      const { delante, lado } = siluetas(n, alturas);
      const todas = [...delante, ...lado];
      const distintas = new Set(todas).size;
      // Sin huecos vacíos, con alturas variadas y con algo que pensar (que alguna fila y columna no emparejen).
      if (todas.includes(0) || distintas < 3) { if (intento < 500) continue; }
      const reto = { n, alto, arbol, delante, lado };
      const solucion = resolver(reto);
      if (!comparar(reto, solucion).bien) continue; // los árboles no dejan sitio: otro
      const justos = cubitos(solucion);
      const suma = delante.reduce((s, x) => s + x, 0);
      if (intento < 400 && (justos === suma && String([...delante].sort()) === String([...lado].sort()))) continue;
      return { ...reto, solucion, justos };
    }
  });
  cache.set(iso, lista);
  return lista;
}

// Qué columnas y filas ya se ven como toca: { delante: [bool], lado: [bool], bien }
export function comparar(reto, alturas) {
  const s = siluetas(reto.n, alturas);
  const delante = s.delante.map((x, i) => x === reto.delante[i]);
  const lado = s.lado.map((x, i) => x === reto.lado[i]);
  return { delante, lado, bien: [...delante, ...lado].every(Boolean), hay: s };
}

export function puntosEdificio(reto, alturas, maximo) {
  const c = comparar(reto, alturas);
  if (c.bien) return Math.round(maximo * Math.max(0.5, 1 - 0.1 * Math.max(0, cubitos(alturas) - reto.justos)));
  return Math.round(maximo * 0.4 * ([...c.delante, ...c.lado].filter(Boolean).length / (2 * reto.n)));
}
export const puntosVistas = (iso, partes = []) => {
  const retos = edificiosDelDia(iso);
  return PUNTOS_VISTAS.map((max, i) => (partes[i]?.entregado ? puntosEdificio(retos[i], partes[i].alturas || [], max) : 0));
};
