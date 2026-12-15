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
//  Bingo (version 3): { version: 3, tamano: 3 | 4 | 5,
//    casillas: [ null | { clave, texto, desde?, tachada? } | { propia: true, texto, hecha } ] }
//    clave: de dónde sale la casilla (y cuándo se cumple):
//      'o:<obj>'  el objetivo entero      'o50:<obj>'  la mitad del objetivo   'h:<obj>:<hito>'  un hito
//      'm:<obj>:<AAAA-MM>'  un mes de un objetivo mensual       'p:<obj>:<paso>'  un paso (solo casillas antiguas)
//      'r:h:<hábito>:<N>'  N semanas cumpliendo la meta del hábito, contadas desde `desde`
//      'r:a:<tareas|racha|habitos|revision>:<N>'  retos de la app, contados desde `desde`
//    Cuando se cumple, la casilla queda «lista para tachar»; al tocarla, tachada: true (solo cuentan las tachadas).
//    texto: copia, por si se borra el objetivo. En 5×5 el centro es «Libre».
//    Empieza en 3×3; al completar el cartón crece a 4×4 y después a 5×5.
//    Uno por año: d.bingo es el del año del plan; los anteriores, d.bingos[año] (js/anio.js).
// =========================================================

import { t, tn, locale } from './i18n.js';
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

// Retos que se miden solos desde el día en que se ponen en el cartón (casilla.desde).
export const NIVELES_HABITO = [2, 4, 8, 12];
export const RETOS_APP = [
  { id: 'tareas', niveles: [25, 50, 100], texto: (n) => t('{n} tareas hechas', { n }) },
  { id: 'racha', niveles: [7, 14, 30], texto: (n) => t('{n} días seguidos haciendo algo', { n }) },
  { id: 'habitos', niveles: [30, 60, 120], texto: (n) => t('Marcar {n} hábitos', { n }) },
  { id: 'revision', niveles: [4, 8, 12], texto: (n) => t('Cerrar {n} semanas con la revisión', { n }) },
];

// Semanas (desde la del día «desde») en las que se cumplió la meta del hábito.
function semanasConMeta(h, d, desde) {
  const registro = d.registrosHabitos[h.id] || {};
  let lunes = inicioSemana(desdeISO(desde));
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

// Cuánto lleva un reto de la app desde «desde» hasta hoy.
function cuentaApp(id, d, desde) {
  const hoy = hoyISO();
  const enRango = (iso) => iso >= desde && iso <= hoy;
  if (id === 'tareas') {
    return Object.entries(d.tareas).filter(([iso]) => enRango(iso)).reduce((s, [, l]) => s + l.filter((x) => x.hecha).length, 0);
  }
  if (id === 'habitos') {
    return d.habitos.reduce((s, h) => s + Object.entries(d.registrosHabitos[h.id] || {}).filter(([iso, v]) => v && enRango(iso)).length, 0);
  }
  if (id === 'revision') {
    const lunes = aISO(inicioSemana(desdeISO(desde)));
    return Object.entries(d.revisiones || {}).filter(([iso, r]) => iso >= lunes && r && (r.animo || r.mejor || r.aprendi || r.siguiente)).length;
  }
  // racha: la mejor tanda de días seguidos con alguna tarea hecha o algún hábito marcado.
  const activos = new Set();
  Object.entries(d.tareas).forEach(([iso, l]) => { if (enRango(iso) && l.some((x) => x.hecha)) activos.add(iso); });
  d.habitos.forEach((h) => Object.entries(d.registrosHabitos[h.id] || {}).forEach(([iso, v]) => { if (v && enRango(iso)) activos.add(iso); }));
  let mejor = 0;
  let seguidos = 0;
  for (let f = desdeISO(desde); aISO(f) <= hoy; f = sumarDias(f, 1)) {
    seguidos = activos.has(aISO(f)) ? seguidos + 1 : 0;
    mejor = Math.max(mejor, seguidos);
  }
  return mejor;
}

// Progreso de un reto: { n, de }. null si ya no existe (hábito borrado).
export function progresoReto(clave, d, desde = hoyISO()) {
  const [, clase, id, nivel] = clave.split(':');
  const de = Number(nivel);
  if (clase === 'h') {
    const h = d.habitos.find((x) => x.id === id);
    return h ? { n: Math.min(de, semanasConMeta(h, d, desde)), de } : null;
  }
  return RETOS_APP.some((r) => r.id === id) ? { n: Math.min(de, cuentaApp(id, d, desde)), de } : null;
}

// Lo que se puede poner en el cartón: de los objetivos de ese año (y, para un cartón viejo,
// también los que pasaron de ese año al siguiente), retos con los hábitos y retos de la app.
// grupo: 'objetivos' | 'habitos' | 'app'; fuente: el nombre bajo el que se agrupa.
// Los pasos solo se guardan para las casillas antiguas (oculta: no se ofrecen).
export function candidatas(d, anio = anioPlan(d)) {
  const lista = [];
  d.objetivos.filter((o) => anioDe(o) === anio || (o.antes || []).includes(anio)).forEach((o) => {
    const base = { objetivo: o.titulo, fuente: o.titulo, oid: o.id, grupo: 'objetivos' };
    const pct = progresoSegunTipo(o, d);
    lista.push({ ...base, clave: `o:${o.id}`, texto: o.titulo, hecha: pct === 100, tipo: 'objetivo' });
    const tipo = tipoDe(o);
    const conMitad = tipo === 'cifra' || tipo === 'habito' || (tipo === 'puntual' && !(o.hitos || []).length);
    if (conMitad) lista.push({ ...base, clave: `o50:${o.id}`, texto: t('{x}: a mitad de camino', { x: o.titulo }), hecha: pct >= 50, tipo: 'mitad' });
    (o.hitos || []).forEach((h) => lista.push({ ...base, clave: `h:${o.id}:${h.id}`, texto: h.texto, hecha: !!h.hecho, tipo: 'hito' }));
    if (tipo === 'mensual') {
      mesesDe(o).forEach((m) => lista.push({ ...base, clave: `m:${o.id}:${m}`, texto: `${o.titulo} · ${nombreMesCorto(m)}`, hecha: !!o.meses?.[m], tipo: 'mes' }));
    }
    (o.pasos || []).forEach((p) => lista.push({ ...base, clave: `p:${o.id}:${p.id}`, texto: p.texto, hecha: !!p.hecho, tipo: 'paso', oculta: true }));
  });
  d.habitos.forEach((h) => NIVELES_HABITO.forEach((n) => lista.push({
    clave: `r:h:${h.id}:${n}`, texto: tn(n, '{h}: {n} semana cumpliendo', '{h}: {n} semanas cumpliendo', { h: h.nombre }),
    hecha: false, reto: true, fuente: h.nombre, grupo: 'habitos', tipo: 'reto', nivel: n,
  })));
  RETOS_APP.forEach((r) => r.niveles.forEach((n, k) => lista.push({
    clave: `r:a:${r.id}:${n}`, texto: r.texto(n), hecha: false, reto: true, fuente: t('Retos de la app'), grupo: 'app', tipo: 'reto', nivel: k,
  })));
  return lista;
}

// Cómo está una casilla: { texto, hecha (cumplida), tachada (ya la tachó), lista (cumplida y sin tachar),
// progreso?: { n, de }, propia, perdida (su objetivo o hábito ya no existe), objetivo }
export function estadoCasilla(c, porClave, d = null) {
  if (!c) return null;
  if (c.propia) return { texto: c.texto, hecha: !!c.hecha, tachada: !!c.hecha, propia: true };
  const x = porClave.get(c.clave);
  if (!x) return { texto: c.texto, hecha: false, tachada: false, perdida: true };
  if (x.reto) {
    const progreso = d && progresoReto(c.clave, d, c.desde);
    if (!progreso) return { texto: c.texto, hecha: false, tachada: false, perdida: true };
    const hecha = progreso.n >= progreso.de;
    return { texto: x.texto, hecha, tachada: hecha && !!c.tachada, lista: hecha && !c.tachada, progreso, reto: true };
  }
  return { texto: x.texto, hecha: x.hecha, tachada: x.hecha && !!c.tachada, lista: x.hecha && !c.tachada, objetivo: x.objetivo };
}

// Los estados de todas las casillas de un cartón (el centro libre de 5×5, { libre, tachada }).
export function celdasBingo(d, b, anio) {
  const porClave = new Map(candidatas(d, anio).map((x) => [x.clave, x]));
  return b.casillas.map((c, i) => (esLibre(b.tamano, i) ? { libre: true, hecha: true, tachada: true } : estadoCasilla(c, porClave, d)));
}

// Casillas cumplidas que esperan a que las taches (en el cartón del año del plan).
export function listasParaTachar(d) {
  if (!d.bingo?.casillas) return 0;
  return celdasBingo(d, d.bingo, anioPlan(d)).filter((c) => c?.lista).length;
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

// Pone el bingo al día:
//  - el antiguo (5×5 escrito a mano) pasa a casillas propias; si estaba vacío, empieza en 3×3;
//  - el de la versión 2 (se marcaba solo) pasa a la 3: lo que ya estaba cumplido queda tachado.
export function bingoAlDia(d) {
  if (d.bingo?.version === 3) return false;
  if (d.bingo?.version === 2) {
    const porClave = new Map(candidatas(d).map((x) => [x.clave, x]));
    d.bingo.casillas.forEach((c) => { if (c?.clave && porClave.get(c.clave)?.hecha) c.tachada = true; });
    d.bingo.version = 3;
    return true;
  }
  const viejo = d.bingo?.casillas || [];
  if (viejo.some((c) => c?.texto?.trim())) {
    d.bingo = {
      version: 3,
      tamano: 5,
      casillas: viejo.map((c, i) => (i === 12 || !c?.texto?.trim() ? null : { propia: true, texto: c.texto.trim(), hecha: !!c.hecha })),
    };
  } else {
    d.bingo = { version: 3, tamano: 3, casillas: Array(9).fill(null) };
  }
  return true;
}

// La casilla que se guarda al elegir algo (los retos empiezan a contar hoy).
export const casillaDe = (x) => (x.reto ? { clave: x.clave, texto: x.texto, desde: hoyISO() } : { clave: x.clave, texto: x.texto });

// Rellena las casillas vacías con cosas aún por cumplir, mezclando por turnos
// objetivos, retos con los hábitos (empezando por 4 semanas) y retos de la app (del más fácil).
// Una de cada objetivo o hábito por vuelta, para que el cartón sea variado.
export function rellenar(d) {
  const b = d.bingo;
  const usadas = new Set(b.casillas.filter((c) => c?.clave).map((c) => c.clave));
  const retosUsados = new Set([...usadas].filter((k) => k.startsWith('r:')).map((k) => k.split(':').slice(0, 3).join(':')));
  const libres = candidatas(d).filter((x) => !x.oculta && !x.hecha && !usadas.has(x.clave)
    && !(x.reto && retosUsados.has(x.clave.split(':').slice(0, 3).join(':'))));
  const preferencia = (x) => (x.grupo === 'habitos' ? [4, 2, 8, 12].indexOf(x.nivel) : x.grupo === 'app' ? x.nivel : 0);
  // grupo → fuentes (en orden) → cola de casillas
  const grupos = ['objetivos', 'habitos', 'app'].map((g) => {
    const porFuente = new Map();
    libres.filter((x) => x.grupo === g).sort((a, c) => preferencia(a) - preferencia(c)).forEach((x) => {
      const f = x.grupo === 'app' ? x.clave.split(':')[2] : x.fuente;
      if (!porFuente.has(f)) porFuente.set(f, []);
      porFuente.get(f).push(x);
    });
    return [...porFuente.values()];
  });
  let turno = 0;
  const siguiente = () => {
    for (let k = 0; k < grupos.length; k += 1) {
      const g = grupos[(turno + k) % grupos.length];
      const cola = g.find((q) => q.length);
      if (!cola) continue;
      turno = (turno + k + 1) % grupos.length;
      const x = cola.shift();
      // Un solo nivel de cada reto: los demás niveles de esa fuente salen de la cola.
      if (x.reto) cola.length = 0;
      g.push(g.splice(g.indexOf(cola), 1)[0]);
      return x;
    }
    return null;
  };
  let puestas = 0;
  b.casillas.forEach((c, i) => {
    if (c || esLibre(b.tamano, i)) return;
    const x = siguiente();
    if (x) { b.casillas[i] = casillaDe(x); puestas += 1; }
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
