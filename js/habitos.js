// HÁBITOS · lo que pasa al tocar el cuadro de un día (lo usan Hábitos e Inicio).
//
//  - Con cantidad (h.cantidad = { meta, unidad }): cada toque suma 1 en d.cantidadesHabitos[id][iso];
//    al llegar a la meta queda hecho (registrosHabitos[id][iso] = true). Tocar uno hecho lo vuelve a 0.
//  - De cada día y sin cantidad: vacío → hecho → día de descanso (☾, uno por semana) → vacío.
//    El descanso (d.descansosHabitos[id][iso]) no rompe la racha ni suma.
//  - Los demás: hecho / no hecho.
// registrosHabitos sigue siendo «hecho sí o no», así que el resto de la app no cambia.

import { aISO, desdeISO, sumarDias, inicioSemana } from './fechas.js';

export const conCantidad = (h) => (h.cantidad?.meta || 0) > 1;
export const admiteDescanso = (h) => (h.metaSemanal || 7) >= 7 && !conCantidad(h);

export function estadoDia(d, h, iso) {
  return {
    hecho: !!d.registrosHabitos?.[h.id]?.[iso],
    descanso: !!d.descansosHabitos?.[h.id]?.[iso],
    n: d.cantidadesHabitos?.[h.id]?.[iso] || 0,
    meta: h.cantidad?.meta || 1,
  };
}

// ¿Ya hay otro descanso esa semana (de lunes a domingo)?
function descansoEnSemana(d, h, iso) {
  const lunes = inicioSemana(desdeISO(iso));
  for (let i = 0; i < 7; i += 1) {
    const dia = aISO(sumarDias(lunes, i));
    if (dia !== iso && d.descansosHabitos?.[h.id]?.[dia]) return true;
  }
  return false;
}

// Cambia el día (dentro de cambiar()).
export function tocarHabito(d, h, iso) {
  const reg = (d.registrosHabitos[h.id] ||= {});
  d.descansosHabitos ||= {};
  d.cantidadesHabitos ||= {};
  const limpiar = (mapa) => { if (mapa[h.id]) { delete mapa[h.id][iso]; if (!Object.keys(mapa[h.id]).length) delete mapa[h.id]; } };
  if (conCantidad(h)) {
    const n = d.cantidadesHabitos[h.id]?.[iso] || 0;
    if (reg[iso]) { delete reg[iso]; limpiar(d.cantidadesHabitos); return; }
    (d.cantidadesHabitos[h.id] ||= {})[iso] = n + 1;
    if (n + 1 >= h.cantidad.meta) reg[iso] = true;
    return;
  }
  if (reg[iso]) {
    delete reg[iso];
    if (admiteDescanso(h) && !descansoEnSemana(d, h, iso)) (d.descansosHabitos[h.id] ||= {})[iso] = true;
    return;
  }
  if (d.descansosHabitos[h.id]?.[iso]) { limpiar(d.descansosHabitos); return; }
  reg[iso] = true;
}

// Al borrar un hábito, todo lo suyo.
export function borrarRastro(d, id) {
  delete d.registrosHabitos[id];
  delete d.cantidadesHabitos?.[id];
  delete d.descansosHabitos?.[id];
}
