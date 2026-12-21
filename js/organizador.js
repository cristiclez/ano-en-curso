// =========================================================
//  ORGANIZADOR · reparte las tareas pendientes en los huecos
//  libres del horario, entre dos fechas.
//
//  1. Prioridad de cada tarea = importancia + prisa:
//       importancia: alta 30 · media 20 · baja 10
//       prisa (por la fecha límite): vencida 50 · hoy 40 · mañana 30
//                                    · ≤3 días 20 · ≤7 días 10 · más 3
//     A igualdad: antes la que vence antes y, después, la más larga
//     (las largas son las que más cuesta encajar).
//  2. Por orden de prioridad, cada tarea va al primer hueco libre
//     donde cabe entera, sin pasar de su fecha límite. Entre tarea
//     y tarea se deja el descanso elegido en Mi horario.
//  3. Lo que no cabe se devuelve aparte, con el motivo.
//
//  No se mueven: las tareas hechas, las de hora fija (puesta a
//  mano) ni las de días posteriores al final del periodo.
// =========================================================

import { aISO, desdeISO, sumarDias, hoyISO, diasEntre } from './fechas.js';
import {
  huecosDelDia, duracionDe, importanciaDe, IMPORTANCIAS, aMin, minutosLibres,
} from './horario.js';
import { tr } from './i18n.js';

function prisa(limite, hoy) {
  if (!limite) return 0;
  const dias = diasEntre(desdeISO(hoy), desdeISO(limite));
  if (dias < 0) return 50;
  if (dias === 0) return 40;
  if (dias === 1) return 30;
  if (dias <= 3) return 20;
  if (dias <= 7) return 10;
  return 3;
}

export function prioridad(t, hoy = hoyISO()) {
  return IMPORTANCIAS[importanciaDe(t)].peso * 10 + prisa(t.limite, hoy);
}

// Redondea hacia arriba a múltiplos de 15 minutos.
const redondear = (min) => Math.ceil(min / 15) * 15;

/**
 * desde, hasta: 'AAAA-MM-DD'. ahora: Date (para no colocar nada en el pasado).
 * incluirAtrasadas: también las pendientes de días anteriores a «desde».
 * incluirSinDia: también las tareas sin día («cuando haya hueco»; las de «algún día» no). Su origen es 'sin-dia'.
 * Devuelve { colocadas: [{ id, texto, origen, dia, inicio, fin }],
 *            noCaben: [{ id, texto, origen, motivo }], libresPorDia: { iso: minutos } }
 */
export function organizar(d, { desde, hasta, ahora = new Date(), incluirAtrasadas = false, incluirSinDia = false }) {
  const hoy = aISO(ahora);
  const dias = [];
  for (let iso = desde; iso <= hasta; iso = aISO(sumarDias(desdeISO(iso), 1))) dias.push(iso);

  // Qué se reparte y qué se queda quieto
  const candidatas = [];
  const fijasPorDia = {};
  Object.entries(d.tareas).forEach(([iso, lista]) => {
    if (iso > hasta) return;
    if (iso < desde && !incluirAtrasadas) return;
    lista.forEach((t, orden) => {
      if (t.hecha) return;
      if (t.fija && t.hora && iso >= desde) {
        (fijasPorDia[iso] ||= []).push({ inicio: aMin(t.hora), fin: aMin(t.hora) + duracionDe(t) });
        return;
      }
      if (iso < desde && t.repetidaId) return; // las que se repiten no se arrastran: vuelven solas
      candidatas.push({ t, origen: iso, orden });
    });
  });
  if (incluirSinDia) {
    (d.sinDia || []).forEach((t, orden) => { if (!t.hecha && !t.algunDia) candidatas.push({ t, origen: 'sin-dia', orden }); });
  }

  // Huecos libres de cada día (hoy, solo desde ahora)
  const descanso = d.horario.descanso ?? 10;
  const huecos = {};
  const libresPorDia = {};
  dias.forEach((iso) => {
    const desdeMin = iso === hoy ? redondear(ahora.getHours() * 60 + ahora.getMinutes()) : 0;
    huecos[iso] = iso < hoy ? [] : huecosDelDia(d, iso, { desdeMin, ocupadosExtra: fijasPorDia[iso] || [] });
    libresPorDia[iso] = minutosLibres(huecos[iso]);
  });
  const huecoMayor = Math.max(0, ...Object.values(huecos).flat().map((h) => h.fin - h.inicio));

  candidatas.sort((a, b) => (
    prioridad(b.t, hoy) - prioridad(a.t, hoy)
    || (a.t.limite || '9999').localeCompare(b.t.limite || '9999')
    || duracionDe(b.t) - duracionDe(a.t)
    || a.origen.localeCompare(b.origen)
    || a.orden - b.orden
  ));

  const colocadas = [];
  const noCaben = [];
  candidatas.forEach(({ t, origen }) => {
    const dur = duracionDe(t);
    // Último día posible: su fecha límite (si cae dentro del periodo y no ha pasado ya).
    const tope = t.limite && t.limite >= desde && t.limite < hasta ? t.limite : hasta;
    let sitio = null;
    for (const iso of dias) {
      if (iso > tope) break;
      const hueco = huecos[iso].find((h) => h.fin - h.inicio >= dur);
      if (hueco) {
        sitio = { dia: iso, inicio: hueco.inicio, fin: hueco.inicio + dur };
        hueco.inicio += dur + descanso;
        huecos[iso] = huecos[iso].filter((h) => h.fin - h.inicio >= 15);
        break;
      }
    }
    if (sitio) {
      colocadas.push({ id: t.id, texto: t.texto, origen, ...sitio });
    } else {
      let motivo = tr(desde === hasta ? 'Hoy ya no queda hueco libre.' : 'No queda hueco libre esta semana.');
      const larga = dur > huecoMayor;
      if (larga) motivo = tr('Es más larga que cualquiera de tus huecos libres. Prueba a dividirla en partes.');
      else if (t.limite && t.limite < hasta) motivo = t.limite < desde
        ? tr('Ya ha vencido y no queda hueco.')
        : tr('No cabe antes de su fecha límite.');
      noCaben.push({ id: t.id, texto: t.texto, origen, motivo, larga });
    }
  });

  colocadas.sort((a, b) => a.dia.localeCompare(b.dia) || a.inicio - b.inicio);
  return { colocadas, noCaben, libresPorDia };
}

// Pasa la propuesta a los datos: mueve cada tarea a su día y le pone la hora.
// A las que no caben se les quita la hora automática (dejan de estar en la agenda).
export function aplicarPropuesta(d, { colocadas, noCaben }, deMin) {
  const sacar = (origen, id) => {
    if (origen === 'sin-dia') {
      const t = (d.sinDia || []).find((x) => x.id === id);
      d.sinDia = (d.sinDia || []).filter((x) => x.id !== id);
      return t;
    }
    const lista = d.tareas[origen] || [];
    const t = lista.find((x) => x.id === id);
    d.tareas[origen] = lista.filter((x) => x.id !== id);
    if (!d.tareas[origen].length) delete d.tareas[origen];
    return t;
  };
  colocadas.forEach((c) => {
    const t = sacar(c.origen, c.id);
    if (!t) return;
    t.hora = deMin(c.inicio);
    delete t.fija;
    (d.tareas[c.dia] ||= []).push(t);
  });
  noCaben.forEach((n) => {
    const t = (d.tareas[n.origen] || []).find((x) => x.id === n.id);
    if (t && !t.fija) delete t.hora;
  });
}
