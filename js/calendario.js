// =========================================================
//  CALENDARIO · pasa las tareas con hora a Google Calendar
//  (o a cualquier calendario), para que el móvil avise.
//
//  - archivoCalendario(tareasConDia, avisoMin) → texto .ics
//    con un evento por tarea y un aviso N minutos antes.
//  - enlaceGoogle(t, iso) → enlace «Añadir a Google Calendar»
//    de una sola tarea.
//
//  Las horas se guardan en UTC (terminadas en Z), así no hace
//  falta describir la zona horaria. El UID lleva el día y la
//  hora: si la tarea se mueve, es un evento nuevo.
// =========================================================

import { desdeISO, aISO } from './fechas.js';
import { aMin, duracionDe } from './horario.js';
import { tr } from './i18n.js';

// Fecha y hora local → '20261214T081500Z' (en UTC)
function utc(iso, min) {
  const f = desdeISO(iso);
  f.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return f.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

const textoICS = (s) => String(s)
  .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Las líneas de un .ics no deben pasar de 75 bytes: se parten con «CRLF + espacio».
function plegar(linea) {
  const bytes = new TextEncoder();
  const partes = [];
  let actual = '';
  for (const c of linea) {
    if (bytes.encode(actual + c).length > (partes.length ? 74 : 75)) {
      partes.push(actual);
      actual = '';
    }
    actual += c;
  }
  partes.push(actual);
  return partes.join('\r\n ');
}

/**
 * tareas: [{ t, iso }] (solo las que tienen hora)
 * avisoMin: minutos antes para el aviso (0 = a la hora; null = sin aviso)
 */
export function archivoCalendario(tareas, avisoMin = 10) {
  const ahora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const eventos = tareas.map(({ t, iso }) => {
    const inicio = aMin(t.hora);
    const lineas = [
      'BEGIN:VEVENT',
      `UID:${t.id}-${iso}-${t.hora.replace(':', '')}@ano-en-curso`,
      `DTSTAMP:${ahora}`,
      `DTSTART:${utc(iso, inicio)}`,
      `DTEND:${utc(iso, inicio + duracionDe(t))}`,
      `SUMMARY:${textoICS(t.texto)}`,
      `DESCRIPTION:${textoICS(tr('Tarea de Año en curso'))}`,
    ];
    if (avisoMin !== null) {
      lineas.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${textoICS(t.texto)}`,
        `TRIGGER:-PT${avisoMin}M`,
        'END:VALARM',
      );
    }
    lineas.push('END:VEVENT');
    return lineas;
  });
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Año en curso//Organizador//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...eventos.flat(),
    'END:VCALENDAR',
  ].map(plegar).join('\r\n') + '\r\n';
}

// Enlace para añadir una tarea a Google Calendar (se abre su pantalla de «Guardar»).
export function enlaceGoogle(t, iso) {
  const inicio = aMin(t.hora);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: t.texto,
    dates: `${utc(iso, inicio)}/${utc(iso, inicio + duracionDe(t))}`,
    details: tr('Tarea de Año en curso'),
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

// Lo mismo para un plan de varios días: { titulo, nota, fecha, fechaFin, inicio, fin }. Sin horas, van los días enteros.
export function enlaceGoogleVarios(p) {
  const enteros = p.inicio === '00:00' && p.fin === '24:00';
  const siguiente = desdeISO(p.fechaFin);
  siguiente.setDate(siguiente.getDate() + 1); // Google no cuenta el último día
  const dia = (iso) => iso.replace(/-/g, '');
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: p.titulo,
    dates: enteros ? `${dia(p.fecha)}/${dia(aISO(siguiente))}` : `${utc(p.fecha, aMin(p.inicio))}/${utc(p.fechaFin, aMin(p.fin))}`,
    details: p.nota || '',
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

// Descarga un texto como archivo.
export function descargar(nombre, texto, tipo = 'text/calendar;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
