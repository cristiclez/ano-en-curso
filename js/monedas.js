// MONEDAS para la casa (js/casa.js). No se apuntan una a una: se calculan con lo que has hecho.
//   Juegos: 1 por cada 10 puntos · Hábitos marcados y tareas hechas: 1 cada uno, hasta 5 y 5 al día.
// Con pareja, cada uno guarda su total en acuerdos['monedas_<uid>'] del documento común (nunca baja) y se suman.

import { datos, alCambiar } from './store.js';
import { puntosDe } from './juegos.js';
import { hoyISO } from './fechas.js';
import { hayNosotros, monedasGuardadas, guardarMonedas, yoSoy, otroEs, alCambiarNosotros } from './nosotros.js';

export const REGALO = 30; // para empezar
const TOPE = 5;

export function ganadasAhora(d = datos()) {
  const hoy = hoyISO();
  let total = Object.values(d.juegos?.partidas || {}).reduce((s, p) => s + Math.floor(puntosDe(p).total / 10), 0);
  Object.entries(d.tareas || {}).forEach(([iso, lista]) => { if (iso <= hoy) total += Math.min(TOPE, lista.filter((x) => x.hecha).length); });
  const porDia = {};
  Object.values(d.registrosHabitos || {}).forEach((r) => Object.entries(r).forEach(([iso, si]) => { if (si && iso <= hoy) porDia[iso] = (porDia[iso] || 0) + 1; }));
  return total + Object.values(porDia).reduce((s, n) => s + Math.min(TOPE, n), 0);
}
export const misMonedas = () => Math.max(ganadasAhora(), hayNosotros() ? monedasGuardadas(yoSoy()) : 0);
export const susMonedas = () => (hayNosotros() ? monedasGuardadas(otroEs()) : 0);

let espera = null;
let fallo = 0; // el total que no se pudo guardar: no se insiste con el mismo
function publicar() {
  clearTimeout(espera);
  espera = setTimeout(async () => {
    if (!hayNosotros()) return;
    const n = ganadasAhora();
    if (n <= monedasGuardadas(yoSoy()) || n === fallo) return;
    fallo = (await guardarMonedas(n)) === 'error' ? n : 0;
  }, 3000);
}
export function iniciarMonedas() {
  alCambiar(publicar);
  alCambiarNosotros(publicar);
  publicar();
}
