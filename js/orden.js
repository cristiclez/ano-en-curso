// =========================================================
//  PONLO EN ORDEN · 4 rondas de 5 cosas (preguntas en js/orden-datos.js).
//  Dos intentos por ronda: lo que aciertas a la primera se queda en su
//  sitio y vale 5 puntos; lo que colocas bien a la segunda, 3.
//
//  Partida: orden: [ { intentos: [[posiciones]] } × 4 ]
//  Cada cosa es su puesto de verdad (0 = la primera), así que una ronda
//  está bien cuando el intento es [0, 1, 2, 3, 4].
// =========================================================

import { idioma, locale } from './i18n.js';
import { azar } from './azar.js';
import { ocurrencia, sacar } from './retos.js';
import { ORDEN } from './orden-datos.js';

export const RONDAS_ORDEN = 4;
export const INTENTOS_ORDEN = 2;
const CADA_UNA = [5, 3];

function ver(item, valor) {
  const n = item.y ? String(valor) : valor.toLocaleString(locale());
  return `${item.a && valor !== 0 ? '≈ ' : ''}${n}${item.u ? ` ${item.u}` : ''}`;
}

// → [{ pregunta, cosas: [{ texto, valor }] en su orden de verdad, mezcla: [puestos barajados] }]
export function retoOrden(iso, tramos) {
  const n = ocurrencia(iso, 'orden', tramos);
  return sacar('orden', ORDEN, n, RONDAS_ORDEN).map((item, k) => {
    const [pregunta, cosas] = (item[idioma()] || item.es).split(' = ');
    const r = azar(`orden-${iso}-${k}`);
    const mezcla = [0, 1, 2, 3, 4];
    do {
      for (let i = 4; i > 0; i -= 1) { const j = Math.floor(r() * (i + 1)); [mezcla[i], mezcla[j]] = [mezcla[j], mezcla[i]]; }
    } while (mezcla.every((x, i) => x === i));
    return { pregunta, cosas: cosas.split(' ; ').map((texto, i) => ({ texto, valor: ver(item, item.v[i]) })), mezcla };
  });
}

const bien = (intento) => (intento || []).map((x, i) => x === i);
// Los puestos que ya se acertaron y se quedan fijos.
export const fijas = (ronda) => bien(ronda?.intentos?.[0]).map((ok, i) => (ok ? i : null)).filter((x) => x !== null);
export const rondaAcabada = (ronda) => (ronda?.intentos?.length || 0) >= INTENTOS_ORDEN || (ronda?.intentos?.length === 1 && bien(ronda.intentos[0]).every(Boolean));
export function puntosRonda(ronda) {
  const [a, b] = ronda?.intentos || [];
  const primera = bien(a); const segunda = bien(b);
  return primera.reduce((s, ok, i) => s + (ok ? CADA_UNA[0] : segunda[i] ? CADA_UNA[1] : 0), 0);
}
