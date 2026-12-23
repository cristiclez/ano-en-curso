// REPASO DE FRASES Y PALABRAS · cada una vuelve justo cuando empieza a olvidarse: al día siguiente,
// a los 3 días, a la semana… Si la recuerdas, tarda más en volver; si no, vuelve mañana.
//   datos().repasos = { 'el:dia-3' | 'el:v:casa-3': { nivel: 0-5, toca: 'AAAA-MM-DD' } }   (privado, sincronizado)
// Una sin repasar toca al día siguiente de tenerla (o a la semana, si dijo «Ya me la sé»).

import { datos, cambiar } from './store.js';
import { hoyISO, aISO, desdeISO, sumarDias } from './fechas.js';
import { misFrases, loQueAprendo } from './frases.js';
import { misPalabras } from './vocabulario.js';

export const ESPERA = [1, 3, 7, 16, 35, 90]; // días hasta el siguiente repaso, por nivel
export const POR_TANDA = 12; // por tanda, para que no se haga largo

const mas = (iso, dias) => aISO(sumarDias(desdeISO(iso), dias));
const clave = (id) => `${loQueAprendo()}:${id}`;

// Todas las frases y palabras que tocan hoy, primero las que más tiempo llevan esperando.
export function paraRepasar(hoy = hoyISO()) {
  const vistas = new Set();
  const todas = [...misFrases().map((x) => ({ ...x, id: x.frase })), ...misPalabras()];
  return todas.filter((x) => {
    if (x.fecha >= hoy || vistas.has(x.id)) return false;
    vistas.add(x.id);
    return true;
  }).map((x) => {
    const r = datos().repasos?.[clave(x.id)];
    return { id: x.id, f: x.f, nivel: r?.nivel ?? 0, toca: r?.toca || mas(x.fecha, x.sabida ? 7 : 1) };
  }).filter((x) => x.toca <= hoy)
    .sort((a, b) => a.toca.localeCompare(b.toca));
}

// como: 'no' (vuelve mañana) | 'casi' (mismo nivel) | 'si' (sube). Devuelve los días que tardará en volver.
export function diasSiguiente(nivel, como) {
  return ESPERA[como === 'no' ? 0 : como === 'casi' ? nivel : Math.min(nivel + 1, ESPERA.length - 1)];
}
// Se ha fallado en un juego: baja un nivel y vuelve mañana (si ya tocaba antes, se queda igual). true si se ha cambiado.
export function repasarManana(id) {
  const r = datos().repasos?.[clave(id)];
  const manana = mas(hoyISO(), 1);
  if (!r || r.toca <= hoyISO()) return !r;
  cambiar((d) => { d.repasos[clave(id)] = { nivel: Math.max(0, r.nivel - 1), toca: r.toca < manana ? r.toca : manana }; });
  return true;
}
export function apuntarRepaso(id, nivel, como) {
  const nuevo = como === 'no' ? 0 : como === 'casi' ? nivel : Math.min(nivel + 1, ESPERA.length - 1);
  cambiar((d) => { (d.repasos ||= {})[clave(id)] = { nivel: nuevo, toca: mas(hoyISO(), diasSiguiente(nivel, como)) }; });
}
