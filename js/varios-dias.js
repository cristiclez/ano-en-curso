// VARIOS DÍAS · lo que comparten los planes juntos (js/nosotros.js) y los eventos (horario.puntuales)
// que pueden durar varios días seguidos: { fecha, fechaFin?, inicio: 'HH:MM', fin: 'HH:MM' }.
// Van de «fecha» a las «inicio» hasta «fechaFin» a las «fin». Días enteros: '00:00' y '24:00'.
// Sin fechaFin (o si no es posterior), es algo de un solo día, como siempre.

import { desdeISO, aISO, sumarDias, diasEntre, fechaCorta, nombreMes } from './fechas.js';

export const ultimoDia = (x) => (x.fechaFin > x.fecha ? x.fechaFin : x.fecha);
export const cuantosDias = (x) => diasEntre(desdeISO(x.fecha), desdeISO(ultimoDia(x))) + 1;

// Cuándo es: «vie 8 · 20:00–22:00» o «vie 8 ene, 18:00 → dom 10 ene, 12:00» (sin horas si son días enteros).
export function cuandoEs(x) {
  const dia = (iso) => fechaCorta(desdeISO(iso));
  if (ultimoDia(x) === x.fecha) return `${dia(x.fecha)} · ${x.inicio}–${x.fin}`;
  const conMes = (iso) => `${dia(iso)} ${nombreMes(desdeISO(iso).getMonth(), 'short')}`;
  return `${conMes(x.fecha)}${x.inicio === '00:00' ? '' : `, ${x.inicio}`} → ${conMes(x.fechaFin)}${x.fin === '24:00' ? '' : `, ${x.fin}`}`;
}

// Lo que cae en ese día. Lo de varios días sale cortado, con: dia (1, 2…), dias, entero (ocupa todo
// el día), cuando (el texto de arriba) y «(2/4)» detrás del nombre (campo: 'titulo' o 'nombre').
export const trozosDelDia = (lista, iso, campo) => lista
  .filter((x) => x.fecha <= iso && iso <= ultimoDia(x))
  .map((x) => {
    const ultimo = ultimoDia(x);
    if (ultimo === x.fecha) return x;
    const inicio = iso === x.fecha ? x.inicio : '00:00';
    const fin = iso === ultimo ? x.fin : '24:00';
    const dia = diasEntre(desdeISO(x.fecha), desdeISO(iso)) + 1;
    const dias = cuantosDias(x);
    return { ...x, inicio, fin, dia, dias, entero: inicio === '00:00' && fin === '24:00', cuando: cuandoEs(x), [campo]: `${x[campo]} (${dia}/${dias})` };
  });

// De lo escrito en un formulario a lo que se guarda: { fecha, fechaFin?, inicio, fin }. Con varios días, las horas pueden faltar.
export function tramo({ fecha, fechaFin, inicio, fin }) {
  let ultimo = fechaFin > fecha ? fechaFin : fecha;
  const desde = inicio || '00:00';
  let hasta = fin || '24:00';
  if (ultimo > fecha && hasta === '00:00') { ultimo = aISO(sumarDias(desdeISO(ultimo), -1)); hasta = '24:00'; } // hasta medianoche
  return { fecha, ...(ultimo > fecha ? { fechaFin: ultimo } : {}), inicio: desde, fin: hasta };
}

// Los eventos (citas sueltas) de un día.
export const citasDelDia = (horario, iso) => trozosDelDia(horario.puntuales, iso, 'nombre');
