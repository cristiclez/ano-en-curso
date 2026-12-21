// Cálculos que usan varias secciones.

import { aISO, desdeISO, sumarDias, diasEntre, inicioSemana } from './fechas.js';
import { datos } from './store.js';
import { progresoSegunTipo } from './metas.js';

// Racha actual de un hábito: días seguidos marcados hasta hoy.
// Si hoy aún no está marcado, cuenta hasta ayer (el día no ha terminado).
// Los días de descanso no rompen la racha, pero tampoco suman.
export function racha(registro = {}, hoy = new Date(), descansos = {}) {
  const vale = (f) => registro[aISO(f)] || descansos[aISO(f)];
  let dia = vale(hoy) ? hoy : sumarDias(hoy, -1);
  let dias = 0;
  while (vale(dia)) {
    if (registro[aISO(dia)]) dias += 1;
    dia = sumarDias(dia, -1);
  }
  return dias;
}

// La racha más larga de todo el historial.
export function mejorRacha(registro = {}, descansos = {}) {
  const fechas = [...new Set([...Object.keys(registro).filter((f) => registro[f]), ...Object.keys(descansos).filter((f) => descansos[f])])].sort();
  let mejor = 0;
  let actual = 0;
  let anterior = null;
  for (const f of fechas) {
    const suma = registro[f] ? 1 : 0;
    actual = anterior && diasEntre(desdeISO(anterior), desdeISO(f)) === 1 ? actual + suma : suma;
    mejor = Math.max(mejor, actual);
    anterior = f;
  }
  return mejor;
}

// ---------- Rachas por semanas ----------
// Para los hábitos con meta de menos de 7 días: semanas seguidas cumpliendo la meta.
// La semana en curso cuenta solo si ya se ha cumplido (si no, aún está a tiempo).

const marcasDeSemana = (registro, lunes) => {
  let n = 0;
  for (let i = 0; i < 7; i += 1) if (registro[aISO(sumarDias(lunes, i))]) n += 1;
  return n;
};

export function rachaSemanas(registro = {}, meta = 7, hoy = new Date()) {
  let lunes = inicioSemana(hoy);
  if (marcasDeSemana(registro, lunes) < meta) lunes = sumarDias(lunes, -7);
  let semanas = 0;
  while (marcasDeSemana(registro, lunes) >= meta) {
    semanas += 1;
    lunes = sumarDias(lunes, -7);
  }
  return semanas;
}

export function mejorRachaSemanas(registro = {}, meta = 7, hoy = new Date()) {
  const fechas = Object.keys(registro).filter((f) => registro[f]).sort();
  if (!fechas.length) return 0;
  let lunes = inicioSemana(desdeISO(fechas[0]));
  const fin = inicioSemana(hoy);
  let mejor = 0;
  let actual = 0;
  while (lunes <= fin) {
    const cumple = marcasDeSemana(registro, lunes) >= meta;
    if (cumple) { actual += 1; mejor = Math.max(mejor, actual); } else if (lunes < fin) actual = 0;
    lunes = sumarDias(lunes, 7);
  }
  return mejor;
}

// La racha de un hábito en su unidad: días si es de cada día, semanas si no.
// Devuelve { n, semanas: true|false }.
export function rachaHabito(h, registro = {}, hoy = new Date(), descansos = {}) {
  const meta = h.metaSemanal || 7;
  return meta >= 7 ? { n: racha(registro, hoy, descansos), semanas: false } : { n: rachaSemanas(registro, meta, hoy), semanas: true };
}
export function mejorRachaHabito(h, registro = {}, hoy = new Date(), descansos = {}) {
  const meta = h.metaSemanal || 7;
  return meta >= 7 ? { n: mejorRacha(registro, descansos), semanas: false } : { n: mejorRachaSemanas(registro, meta, hoy), semanas: true };
}

// Actividad de cada día: tareas hechas + hábitos marcados.
// Devuelve { 'AAAA-MM-DD': { tareas, habitos, total } } solo con los días que tienen algo.
export function actividadPorDia(d) {
  const dias = {};
  const sumar = (iso, clave) => {
    const dia = (dias[iso] ||= { tareas: 0, habitos: 0, total: 0 });
    dia[clave] += 1;
    dia.total += 1;
  };
  Object.entries(d.tareas).forEach(([iso, lista]) => {
    lista.filter((t) => t.hecha).forEach(() => sumar(iso, 'tareas'));
  });
  d.habitos.forEach((h) => {
    Object.entries(d.registrosHabitos[h.id] || {}).forEach(([iso, hecho]) => {
      if (hecho) sumar(iso, 'habitos');
    });
  });
  return dias;
}

// Nivel de color del mapa (0 = nada … 4 = mucho), con umbrales fijos
// para que un mismo día no cambie de color según lo que pase otros días.
export function nivelActividad(total) {
  if (!total) return 0;
  if (total === 1) return 1;
  if (total <= 3) return 2;
  if (total <= 5) return 3;
  return 4;
}

// Días activos seguidos hasta hoy (o hasta ayer si hoy aún no hay nada).
export function rachaActiva(actividad, hoy = new Date()) {
  const registro = Object.fromEntries(Object.keys(actividad).map((iso) => [iso, true]));
  return racha(registro, hoy);
}

// Las 12 líneas posibles de un cartón de 5×5: 5 filas, 5 columnas y 2 diagonales.
const LINEAS_BINGO = [
  ...[0, 1, 2, 3, 4].map((f) => [0, 1, 2, 3, 4].map((c) => f * 5 + c)),
  ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((f) => f * 5 + c)),
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

// Recibe 25 verdadero/falso y devuelve las líneas completas (listas de índices).
export function lineasBingo(hechas) {
  return LINEAS_BINGO.filter((linea) => linea.every((i) => hechas[i]));
}

// Porcentaje de un objetivo según su tipo (ver js/metas.js): hitos o a mano,
// una cifra, los meses cumplidos o las semanas cumpliendo un hábito.
export function progresoObjetivo(objetivo, d = datos()) {
  return progresoSegunTipo(objetivo, d);
}
