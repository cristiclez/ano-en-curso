// =========================================================
//  TAREAS QUE SE REPITEN
//
//  Cada regla vive en datos().repetidas:
//    { id, texto, duracion, importancia, hora?,
//      tipo: 'semanal' | 'mensual',
//      dias: [0-6]  (semanal; 0 = lunes; los 7 = cada día),
//      cada: 1-4    (semanal: cada cuántas semanas),
//      diaMes: 1-31 (mensual; si el mes es más corto, el último día),
//      desde: 'AAAA-MM-DD' (primer día; las semanas se cuentan desde aquí),
//      generadoHasta: 'AAAA-MM-DD' | '' }
//
//  Las tareas de cada día se crean de verdad en datos().tareas, con
//  repetidaId, a medida que se van viendo (desde hoy en adelante, nunca
//  hacia atrás). generadoHasta recuerda hasta dónde se han creado, así
//  que una tarea repetida que ella borra no vuelve a aparecer.
// =========================================================

import { datos, cambiar, nuevoId } from './store.js';
import {
  aISO, desdeISO, sumarDias, hoyISO, inicioSemana, diasEntre, nombreDiaSemana,
} from './fechas.js';
import { tr } from './i18n.js';

const MAX_DIAS = 400; // no se crean tareas a más de un año vista

const siguiente = (iso) => aISO(sumarDias(desdeISO(iso), 1));
const diaSemana = (iso) => (desdeISO(iso).getDay() + 6) % 7;

// ¿Le toca a la regla ese día?
export function tocaEl(r, iso) {
  if (iso < r.desde) return false;
  if (r.tipo === 'mensual') {
    const f = desdeISO(iso);
    const ultimo = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
    return f.getDate() === Math.min(r.diaMes, ultimo);
  }
  if (!r.dias.includes(diaSemana(iso))) return false;
  const semanas = diasEntre(inicioSemana(desdeISO(r.desde)), inicioSemana(desdeISO(iso))) / 7;
  return semanas % (r.cada || 1) === 0;
}

const unir = (partes) => (partes.length < 2 ? partes.join('')
  : tr('{a} y {b}', { a: partes.slice(0, -1).join(', '), b: partes.at(-1) }));

// 'cada día', 'cada lunes y jueves', 'cada 2 semanas: lunes', 'el día 1 de cada mes'
export function describir(r) {
  if (r.tipo === 'mensual') return tr('el día {n} de cada mes', { n: r.diaMes });
  const dias = [...r.dias].sort((a, b) => a - b);
  if (dias.length === 7 && (r.cada || 1) === 1) return tr('cada día');
  if (dias.join() === '0,1,2,3,4' && (r.cada || 1) === 1) return tr('de lunes a viernes');
  const nombres = unir(dias.map((i) => nombreDiaSemana(i)));
  return r.cada > 1 ? tr('cada {n} semanas: {dias}', { n: r.cada, dias: nombres }) : tr('cada {dias}', { dias: nombres });
}

// El id sale de la regla y del día: si el móvil y el portátil crean la misma, es la misma.
function nuevaTarea(r, id) {
  const t = {
    id, texto: r.texto, hecha: false, duracion: r.duracion, importancia: r.importancia, repetidaId: r.id,
  };
  if (r.hora) { t.hora = r.hora; t.fija = true; }
  return t;
}

// Crea las tareas que falten hasta «hasta». Devuelve true si ha cambiado algo.
function generar(d, hasta) {
  const hoy = hoyISO();
  const tope = aISO(sumarDias(new Date(), MAX_DIAS));
  if (hasta > tope) hasta = tope;
  let cambio = false;
  const usados = new Set([...Object.values(d.tareas).flat(), ...(d.sinDia || [])].map((t) => t.id));
  (d.repetidas || []).forEach((r) => {
    if (r.generadoHasta && r.generadoHasta >= hasta) return;
    let iso = [r.desde, hoy, r.generadoHasta ? siguiente(r.generadoHasta) : ''].sort().at(-1);
    for (; iso <= hasta; iso = siguiente(iso)) {
      if (!tocaEl(r, iso)) continue;
      const lista = (d.tareas[iso] ||= []);
      if (lista.some((t) => t.repetidaId === r.id)) continue;
      const id = `${r.id}.${iso}`;
      lista.push(nuevaTarea(r, usados.has(id) ? nuevoId() : id));
    }
    r.generadoHasta = hasta;
    cambio = true;
  });
  return cambio;
}

// Se llama antes de dibujar un día o una semana.
export function asegurarRepetidas(hasta) {
  const pendiente = (datos().repetidas || []).some((r) => !r.generadoHasta || r.generadoHasta < hasta);
  if (pendiente) cambiar((d) => generar(d, hasta));
}

// Quita las tareas pendientes de la regla desde «desde» (hoy si no se dice), menos «excepto».
function quitarFuturas(d, id, excepto, desde = hoyISO()) {
  Object.keys(d.tareas).forEach((iso) => {
    if (iso < desde) return;
    d.tareas[iso] = d.tareas[iso].filter((t) => t.repetidaId !== id || t.hecha || t.id === excepto);
    if (!d.tareas[iso].length) delete d.tareas[iso];
  });
}

export const reglaDe = (t) => t?.repetidaId && (datos().repetidas || []).find((r) => r.id === t.repetidaId);

/**
 * Guarda cómo se repite la tarea t (que está en el día «dia»).
 * config: null (no se repite) o { tipo, dias, cada, diaMes }.
 * Se llama dentro de cambiar((d) => …), después de guardar los demás campos.
 */
export function guardarRepeticion(d, t, dia, config) {
  d.repetidas ||= [];
  const r = t.repetidaId && d.repetidas.find((x) => x.id === t.repetidaId);

  if (!config) {
    if (r) {
      quitarFuturas(d, r.id, t.id);
      d.repetidas = d.repetidas.filter((x) => x.id !== r.id);
    }
    delete t.repetidaId;
    return;
  }

  const regla = r || { id: nuevoId(), desde: dia, generadoHasta: dia };
  const forma = (x) => JSON.stringify([x.tipo, x.tipo === 'semanal' ? [...x.dias].sort() : x.diaMes, x.tipo === 'semanal' ? x.cada : 0]);
  const cambiaForma = !r || forma(r) !== forma(config);

  Object.assign(regla, {
    texto: t.texto, duracion: t.duracion, importancia: t.importancia, tipo: config.tipo,
  });
  if (config.tipo === 'semanal') {
    regla.dias = config.dias;
    regla.cada = config.cada;
    delete regla.diaMes;
  } else {
    regla.diaMes = config.diaMes;
    delete regla.dias;
    delete regla.cada;
  }
  if (t.fija && t.hora) regla.hora = t.hora; else delete regla.hora;
  t.repetidaId = regla.id;
  if (!r) d.repetidas.push(regla);

  if (cambiaForma) {
    // Nueva forma de repetirse: desde este día, se vuelven a crear.
    quitarFuturas(d, regla.id, t.id);
    regla.desde = dia;
    regla.generadoHasta = dia;
  } else {
    // Mismo calendario: se actualizan las próximas que aún no ha hecho.
    const hoy = hoyISO();
    Object.entries(d.tareas).forEach(([iso, lista]) => {
      if (iso < hoy) return;
      lista.forEach((x) => {
        if (x.repetidaId !== regla.id || x.hecha || x.id === t.id) return;
        Object.assign(x, { texto: regla.texto, duracion: regla.duracion, importancia: regla.importancia });
        if (regla.hora) { x.hora = regla.hora; x.fija = true; } else if (x.fija) { delete x.hora; delete x.fija; }
      });
    });
  }
}

// «Dejar de repetir» desde la lista: borra la regla y sus tareas pendientes
// a partir de mañana (la de hoy se queda, por si ya contaba con ella).
export function dejarDeRepetir(d, id) {
  quitarFuturas(d, id, null, siguiente(hoyISO()));
  d.repetidas = (d.repetidas || []).filter((r) => r.id !== id);
  Object.values(d.tareas).flat().forEach((t) => { if (t.repetidaId === id) delete t.repetidaId; });
}
