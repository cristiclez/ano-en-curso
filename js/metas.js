// =========================================================
//  METAS · los tipos de objetivo y el bingo que sale de ellos.
//
//  Objetivo: { id, titulo, area, fecha, creado ('AAAA-MM-DD'),
//    tipo: 'puntual' | 'cifra' | 'mensual' | 'habito',
//    porque, vision (cómo será conseguirlo), obstaculos, planB,
//    progreso (0-100, puntual sin hitos),
//    cifra: { meta, actual, unidad },                (tipo cifra)
//    meses: { 'AAAA-MM': true },                     (tipo mensual)
//    habitoId, semanas (cuántas semanas cumpliendo la meta),  (tipo habito)
//    hitos: [ { id, texto, hecho } ], pasos: [ { id, texto, hecho } ] }
//
//  Bingo (version 2): { version: 2, tamano: 3 | 4 | 5,
//    casillas: [ null | { clave, texto } | { propia: true, texto, hecha } ] }
//    clave: de dónde sale la casilla (y si está hecha):
//      'o:<obj>'  el objetivo entero      'h:<obj>:<hito>'  un hito
//      'p:<obj>:<paso>'  un paso          'm:<obj>:<AAAA-MM>'  un mes de un objetivo mensual
//    texto: copia, por si se borra el objetivo. En 5×5 el centro es «Libre».
//    Empieza en 3×3; al completar el cartón crece a 4×4 y después a 5×5.
//    Uno por año: d.bingo es el del año del plan; los anteriores, d.bingos[año] (js/anio.js).
// =========================================================

import { t, locale } from './i18n.js';
import { aISO, desdeISO, hoyISO, inicioSemana, sumarDias } from './fechas.js';

export const TIPOS_OBJETIVO = [
  { id: 'puntual', get nombre() { return t('Una vez'); }, get ayuda() { return t('Algo que se consigue una vez: con hitos o a mano.'); } },
  { id: 'cifra', get nombre() { return t('Con una cifra'); }, get ayuda() { return t('Llegar a un número: 3.000 €, 24 libros, 10 km…'); } },
  { id: 'mensual', get nombre() { return t('Cada mes'); }, get ayuda() { return t('Algo que quieres cumplir todos los meses.'); } },
  { id: 'habito', get nombre() { return t('Con un hábito'); }, get ayuda() { return t('Cumplir la meta semanal de un hábito durante varias semanas.'); } },
];
export const tipoDe = (o) => (TIPOS_OBJETIVO.some((x) => x.id === o.tipo) ? o.tipo : 'puntual');
export const nombreTipo = (o) => TIPOS_OBJETIVO.find((x) => x.id === tipoDe(o)).nombre;

const mesActual = () => hoyISO().slice(0, 7);
const sumarMes = (mes, n) => {
  const [a, m] = mes.split('-').map(Number);
  const f = new Date(a, m - 1 + n, 1);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
};
export const nombreMesCorto = (mes) => {
  const [a, m] = mes.split('-').map(Number);
  return new Intl.DateTimeFormat(locale(), { month: 'short' }).format(new Date(a, m - 1, 1)).replace('.', '');
};

// Meses de un objetivo mensual: desde que empieza (enero de 2027 si se creó antes) hasta su fecha límite
// (o diciembre de 2027). Como mucho 24.
export function mesesDe(o) {
  const creado = (o.creado || hoyISO()).slice(0, 7);
  const anio = o.anio || 2027; // el año del objetivo (js/anio.js)
  const desde = creado < `${anio}-01` ? `${anio}-01` : creado;
  let hasta = o.fecha ? o.fecha.slice(0, 7) : `${anio}-12`;
  if (hasta < desde) hasta = desde;
  const meses = [];
  for (let m = desde; m <= hasta && meses.length < 24; m = sumarMes(m, 1)) meses.push(m);
  return meses;
}

// Semanas (de lunes a domingo, ya terminadas o la actual) en las que se cumplió la meta del hábito.
export function semanasCumplidas(o, d) {
  const h = d.habitos.find((x) => x.id === o.habitoId);
  if (!h) return 0;
  const registro = d.registrosHabitos[h.id] || {};
  let lunes = inicioSemana(desdeISO(o.creado || hoyISO()));
  const fin = inicioSemana(new Date());
  let n = 0;
  while (lunes <= fin) {
    let marcas = 0;
    for (let i = 0; i < 7; i += 1) if (registro[aISO(sumarDias(lunes, i))]) marcas += 1;
    if (marcas >= (h.metaSemanal || 7)) n += 1;
    lunes = sumarDias(lunes, 7);
  }
  return n;
}

// Porcentaje de un objetivo según su tipo.
export function progresoSegunTipo(o, d) {
  const tipo = tipoDe(o);
  if (tipo === 'cifra') {
    const meta = Number(o.cifra?.meta) || 0;
    return meta > 0 ? Math.max(0, Math.min(100, Math.round(((Number(o.cifra.actual) || 0) / meta) * 100))) : 0;
  }
  if (tipo === 'mensual') {
    const meses = mesesDe(o);
    return Math.round((meses.filter((m) => o.meses?.[m]).length / meses.length) * 100);
  }
  if (tipo === 'habito') {
    const meta = Number(o.semanas) || 12;
    return Math.min(100, Math.round((semanasCumplidas(o, d) / meta) * 100));
  }
  const hitos = o.hitos || [];
  if (hitos.length) return Math.round((hitos.filter((h) => h.hecho).length / hitos.length) * 100);
  return Math.max(0, Math.min(100, Math.round(o.progreso || 0)));
}

// ---------- Bingo ----------

import { anioPlan, anioDe } from './anio.js';

export const TAMANOS = [3, 4, 5];
export const esLibre = (tamano, i) => tamano === 5 && i === 12;

// Lo que se puede poner en el cartón, sacado de los objetivos de ese año
// (y, para un cartón viejo, también los que pasaron de ese año al siguiente).
export function candidatas(d, anio = anioPlan(d)) {
  const lista = [];
  d.objetivos.filter((o) => anioDe(o) === anio || (o.antes || []).includes(anio)).forEach((o) => {
    lista.push({ clave: `o:${o.id}`, texto: o.titulo, hecha: progresoSegunTipo(o, d) === 100, objetivo: o.titulo, oid: o.id, tipo: 'objetivo' });
    (o.hitos || []).forEach((h) => lista.push({ clave: `h:${o.id}:${h.id}`, texto: h.texto, hecha: !!h.hecho, objetivo: o.titulo, oid: o.id, tipo: 'hito' }));
    if (tipoDe(o) === 'mensual') {
      mesesDe(o).forEach((m) => lista.push({ clave: `m:${o.id}:${m}`, texto: `${o.titulo} · ${nombreMesCorto(m)}`, hecha: !!o.meses?.[m], objetivo: o.titulo, oid: o.id, tipo: 'mes' }));
    }
    (o.pasos || []).forEach((p) => lista.push({ clave: `p:${o.id}:${p.id}`, texto: p.texto, hecha: !!p.hecho, objetivo: o.titulo, oid: o.id, tipo: 'paso' }));
  });
  return lista;
}

// Cómo está una casilla: { texto, hecha, propia, perdida (su objetivo ya no existe) }
export function estadoCasilla(c, porClave) {
  if (!c) return null;
  if (c.propia) return { texto: c.texto, hecha: !!c.hecha, propia: true };
  const x = porClave.get(c.clave);
  return x ? { texto: x.texto, hecha: x.hecha, objetivo: x.objetivo } : { texto: c.texto, hecha: false, perdida: true };
}

// Líneas completas de un cartón n×n: filas, columnas y las dos diagonales.
export function lineas(n, hechas) {
  const todas = [];
  for (let f = 0; f < n; f += 1) todas.push(Array.from({ length: n }, (_, c) => f * n + c));
  for (let c = 0; c < n; c += 1) todas.push(Array.from({ length: n }, (_, f) => f * n + c));
  todas.push(Array.from({ length: n }, (_, i) => i * n + i));
  todas.push(Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)));
  return todas.filter((l) => l.every((i) => hechas[i]));
}

// Pasa el bingo antiguo (5×5 escrito a mano) al nuevo. Si estaba vacío, empieza en 3×3.
export function bingoAlDia(d) {
  if (d.bingo?.version === 2) return false;
  const viejo = d.bingo?.casillas || [];
  if (viejo.some((c) => c?.texto?.trim())) {
    d.bingo = {
      version: 2,
      tamano: 5,
      casillas: viejo.map((c, i) => (i === 12 || !c?.texto?.trim() ? null : { propia: true, texto: c.texto.trim(), hecha: !!c.hecha })),
    };
  } else {
    d.bingo = { version: 2, tamano: 3, casillas: Array(9).fill(null) };
  }
  return true;
}

// Rellena las casillas vacías con cosas de los objetivos: primero las pendientes,
// repartiendo entre objetivos (una de cada uno por turnos).
export function rellenar(d) {
  const b = d.bingo;
  const usadas = new Set(b.casillas.filter((c) => c?.clave).map((c) => c.clave));
  const porObjetivo = new Map();
  candidatas(d).filter((x) => !usadas.has(x.clave)).sort((a, b2) => Number(a.hecha) - Number(b2.hecha))
    .forEach((x) => { if (!porObjetivo.has(x.oid)) porObjetivo.set(x.oid, []); porObjetivo.get(x.oid).push(x); });
  const colas = [...porObjetivo.values()];
  const siguiente = () => {
    // Pendientes antes que hechas, y por turnos entre objetivos.
    for (const quiereHecha of [false, true]) {
      for (let k = 0; k < colas.length; k += 1) {
        const cola = colas[k];
        const i = cola.findIndex((x) => x.hecha === quiereHecha);
        if (i >= 0) { colas.push(colas.splice(k, 1)[0]); return cola.splice(i, 1)[0]; }
      }
    }
    return null;
  };
  let puestas = 0;
  b.casillas.forEach((c, i) => {
    if (c || esLibre(b.tamano, i)) return;
    const x = siguiente();
    if (x) { b.casillas[i] = { clave: x.clave, texto: x.texto }; puestas += 1; }
  });
  return puestas;
}

// Agranda el cartón (3 → 4 → 5) dejando cada casilla en su fila y columna.
export function agrandar(d) {
  const b = d.bingo;
  const n = b.tamano;
  if (n >= 5) return;
  const m = n + 1;
  const nuevas = Array(m * m).fill(null);
  const sobran = [];
  b.casillas.forEach((c, i) => {
    if (!c) return;
    const j = Math.floor(i / n) * m + (i % n);
    if (esLibre(m, j)) sobran.push(c); else nuevas[j] = c;
  });
  sobran.forEach((c) => { const j = nuevas.findIndex((x, k) => !x && !esLibre(m, k)); if (j >= 0) nuevas[j] = c; });
  b.tamano = m;
  b.casillas = nuevas;
  rellenar(d);
}
