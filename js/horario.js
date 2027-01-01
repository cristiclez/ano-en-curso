// HORARIO · cálculos de tiempo: horas en minutos, qué está ocupado
// cada día y qué huecos quedan libres para tareas.

import { desdeISO } from './fechas.js';
import { t } from './i18n.js';
import { planesOcupados } from './nosotros.js';
import { eventosGoogle } from './google.js';
import { citasDelDia } from './varios-dias.js';
import { excepcionFestivo } from './festivos.js';

export const DURACIONES = [15, 30, 45, 60, 90, 120, 180, 240];
export const DURACION_POR_DEFECTO = 30;

export const IMPORTANCIAS = {
  alta: { get nombre() { return t('Alta'); }, peso: 3 },
  media: { get nombre() { return t('Media'); }, peso: 2 },
  baja: { get nombre() { return t('Baja'); }, peso: 1 },
};

export const duracionDe = (t) => t.duracion || DURACION_POR_DEFECTO;
export const importanciaDe = (t) => (IMPORTANCIAS[t.importancia] ? t.importancia : 'media');

// '09:30' → 570 y al revés
export const aMin = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
};
export const deMin = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// '10:00–11:30', o «todo el día» si lo ocupa entero
export const horasTexto = (inicio, fin) => (inicio <= 0 && fin >= 24 * 60 ? t('todo el día') : `${deMin(inicio)}–${deMin(fin)}`);

// 30 → «30 min», 90 → «1 h 30», 120 → «2 h»
export function durTexto(min) {
  if (min < 60) return t('{n} min', { n: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? t('{h} h {m}', { h, m }) : t('{h} h', { h });
}

// 0 = lunes … 6 = domingo
export const diaSemana = (iso) => (desdeISO(iso).getDay() + 6) % 7;

// La que puso ella o, si no hay, la del festivo de donde vive (con auto: true).
export function excepcionDe(horario, iso) {
  return horario.excepciones.find((e) => e.desde <= iso && iso <= (e.hasta || e.desde)) || excepcionFestivo(horario, iso);
}

// Ocupaciones fijas que cuentan ese día, según la excepción:
//  - viaje ('nada'): ninguna;
//  - festivo ('libre'): todas salvo las que se eligieron quitar (sin lista, como antes: ninguna);
//  - si no hay excepción: las de ese día de la semana.
export function bloquesActivos(h, iso, excepcion = excepcionDe(h, iso)) {
  if (excepcion?.modo === 'nada') return [];
  const delDia = h.bloques.filter((b) => b.dias.includes(diaSemana(iso)));
  if (excepcion?.modo === 'libre') return Array.isArray(excepcion.quitar) ? delDia.filter((b) => !excepcion.quitar.includes(b.id)) : [];
  return delDia;
}

// Cómo es un día: la franja en la que hago tareas y lo que está ocupado.
// En un viaje, solo si ella eligió horas de tareas (excepcion.horas); si no, nada.
// { jornada: { inicio, fin } | null, ocupados: [{ nombre, inicio, fin, tipo }], google: [...], excepcion }
// Los eventos de Google Calendar van aparte (google): se ven, pero no cierran horas (se puede poner cosas encima).
export function planDelDia(d, iso) {
  const h = d.horario;
  const excepcion = excepcionDe(h, iso);
  const j = excepcion?.modo === 'nada' ? excepcion.horas || null : h.jornadas[diaSemana(iso)];
  const google = eventosGoogle(d, iso).map((e) => ({ ...e, tipo: 'google' }));

  const fijos = bloquesActivos(h, iso, excepcion)
    .map((b) => ({ nombre: b.nombre, inicio: aMin(b.inicio), fin: aMin(b.fin), tipo: 'bloque', clase: b.tipo || '' }));
  const citas = citasDelDia(h, iso)
    .map((p) => ({ id: p.id, nombre: p.nombre, inicio: aMin(p.inicio), fin: aMin(p.fin), tipo: 'cita', cuando: p.cuando, serie: p.serie }));
  // Planes juntos ya aceptados (js/nosotros.js)
  const planes = planesOcupados(iso).map((p) => ({ ...p, inicio: aMin(p.inicio), fin: aMin(p.fin) }));

  // Lo ocupado se da siempre (también los días sin horas de tareas), para verlo en la agenda.
  return {
    jornada: j ? { inicio: aMin(j.inicio), fin: aMin(j.fin) } : null,
    ocupados: [...fijos, ...citas, ...planes].sort((a, b) => a.inicio - b.inicio),
    google,
    excepcion,
  };
}

// Quita de una lista de intervalos [{inicio, fin}] los trozos ocupados.
export function restar(libres, ocupados) {
  let resultado = libres.map((x) => ({ ...x }));
  ocupados.forEach((o) => {
    resultado = resultado.flatMap((l) => {
      if (o.fin <= l.inicio || o.inicio >= l.fin) return [l];
      const trozos = [];
      if (o.inicio > l.inicio) trozos.push({ inicio: l.inicio, fin: o.inicio });
      if (o.fin < l.fin) trozos.push({ inicio: o.fin, fin: l.fin });
      return trozos;
    });
  });
  return resultado.filter((x) => x.fin - x.inicio >= 15);
}

// Huecos libres de un día (minutos). desdeMin: para hoy, la hora actual.
export function huecosDelDia(d, iso, { desdeMin = 0, ocupadosExtra = [] } = {}) {
  const { jornada, ocupados } = planDelDia(d, iso);
  if (!jornada) return [];
  const inicio = Math.max(jornada.inicio, desdeMin);
  if (inicio >= jornada.fin) return [];
  return restar([{ inicio, fin: jornada.fin }], [...ocupados, ...ocupadosExtra]);
}

export const minutosLibres = (huecos) => huecos.reduce((s, h) => s + (h.fin - h.inicio), 0);
