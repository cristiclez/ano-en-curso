// Cálculos que usan varias secciones.

import { aISO, desdeISO, sumarDias, diasEntre } from './fechas.js';

// Racha actual de un hábito: días seguidos marcados hasta hoy.
// Si hoy aún no está marcado, cuenta hasta ayer (el día no ha terminado).
export function racha(registro = {}, hoy = new Date()) {
  let dia = registro[aISO(hoy)] ? hoy : sumarDias(hoy, -1);
  let dias = 0;
  while (registro[aISO(dia)]) {
    dias += 1;
    dia = sumarDias(dia, -1);
  }
  return dias;
}

// La racha más larga de todo el historial.
export function mejorRacha(registro = {}) {
  const fechas = Object.keys(registro).filter((f) => registro[f]).sort();
  let mejor = 0;
  let actual = 0;
  let anterior = null;
  for (const f of fechas) {
    actual = anterior && diasEntre(desdeISO(anterior), desdeISO(f)) === 1 ? actual + 1 : 1;
    mejor = Math.max(mejor, actual);
    anterior = f;
  }
  return mejor;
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

// Porcentaje de un objetivo: según sus hitos cumplidos, o el número que tenga guardado.
export function progresoObjetivo(objetivo) {
  const hitos = objetivo.hitos || [];
  if (hitos.length) {
    return Math.round((hitos.filter((h) => h.hecho).length / hitos.length) * 100);
  }
  return Math.max(0, Math.min(100, Math.round(objetivo.progreso || 0)));
}
