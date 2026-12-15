// =========================================================
//  EL AÑO DEL PLAN · para que la app sirva cada año.
//  - datos().anioPlan: el año en el que está trabajando (2027 si no hay).
//  - Cada objetivo tiene su año (o.anio; los de antes, 2027). Los que se
//    pasan al año siguiente guardan los años por los que han pasado (o.antes).
//  - El bingo de ahora es datos().bingo (con su año); los de otros años,
//    datos().bingos[año].
//  - Desde el 1 de diciembre se puede «empezar» el año siguiente: se eligen
//    los objetivos sin terminar que pasan, el bingo se guarda y sale uno nuevo.
//  - Un año pasado se ve pero no se cambia (salvo mientras siga siendo ese año).
// =========================================================

import { datos } from './store.js';
import { hoyISO } from './fechas.js';

export const PRIMER_ANIO = 2027;

export const anioPlan = (d = datos()) => d.anioPlan || PRIMER_ANIO;
export const anioDe = (o) => o?.anio || PRIMER_ANIO;
export const objetivosDe = (anio, d = datos()) => d.objetivos.filter((o) => anioDe(o) === anio);
export const objetivosDelPlan = (d = datos()) => objetivosDe(anioPlan(d), d);
// Los que pasaron de ese año a otro posterior (se enseñan como «Sigue en 2028»).
export const pasadosDe = (anio, d = datos()) => d.objetivos.filter((o) => (o.antes || []).includes(anio));

// Desde el 1 de diciembre del año del plan (o si ya ha pasado), se puede empezar el siguiente.
export const puedeEmpezar = (d = datos()) => hoyISO() >= `${anioPlan(d)}-12-01`;

// ¿Se puede cambiar lo de ese año? El del plan y los siguientes sí; el anterior,
// solo mientras el calendario siga en ese año.
export const editable = (anio, d = datos()) => anio >= Math.min(anioPlan(d), new Date().getFullYear());

// Años que tienen algo (objetivos o bingo), más el del plan: para las pastillas.
export function aniosConAlgo(d = datos()) {
  const anios = new Set([anioPlan(d)]);
  d.objetivos.forEach((o) => { anios.add(anioDe(o)); (o.antes || []).forEach((a) => anios.add(a)); });
  Object.keys(d.bingos || {}).forEach((a) => anios.add(Number(a)));
  return [...anios].sort((a, b) => a - b);
}

// El bingo de un año: el de ahora o uno guardado.
export function bingoDe(anio, d = datos()) {
  if (anio === anioPlan(d)) return d.bingo;
  return d.bingos?.[anio] || null;
}

// Empieza el año siguiente (dentro de cambiar()). ids: los objetivos sin terminar que pasan.
export function empezarAnio(d, ids) {
  const viejo = anioPlan(d);
  const nuevo = viejo + 1;
  d.objetivos.forEach((o) => {
    if (anioDe(o) !== viejo) return;
    if (ids.includes(o.id)) {
      o.antes = [...new Set([...(o.antes || []), viejo])];
      o.anio = nuevo;
      if (o.fecha && o.fecha < `${nuevo}-01-01`) o.fecha = ''; // su plazo era del año que acaba
    } else {
      o.anio = viejo;
    }
  });
  d.bingos ||= {};
  d.bingos[viejo] = { ...d.bingo, anio: viejo };
  d.bingo = { version: 3, tamano: 3, casillas: Array(9).fill(null), anio: nuevo };
  d.anioPlan = nuevo;
}
