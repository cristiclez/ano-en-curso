// =========================================================
//  JUEGOS · retos diarios, puntos y monigotes.
//
//  Los retos se generan a partir de la fecha (con un azar «con semilla»),
//  así que los dos jugáis exactamente al mismo reto ese día.
//
//  Qué toca cada día: ROTACION, dos semanas que se van turnando (desde el
//  lunes 28-12-2026; antes, una semana fija: TRAMOS). La cuenta escondida está
//  en js/cuenta.js, el corral en js/corral.js, las dos vistas en js/vistas.js
//  y ponlo en orden en js/orden.js.
//  Los tres de palabras están en js/retos.js. Cada día, 100 puntos.
//
//  Reto de lógica y números (100 puntos):
//    · Secuencias: 3 series, de fácil a difícil. 10 puntos a la primera, 5 a la segunda.
//    · Número del día: llegar al objetivo combinando 6 números. 40 si es exacto.
//    · Cálculo rápido: 60 segundos; 2 puntos por acierto, hasta 30.
//
//  Datos privados (sincronizados entre sus dispositivos):
//    juegos: { monigote, conjuntos (js/monigote.js), rio (js/rio.js),
//              partidas: { 'AAAA-MM-DD': { juego, fecha, …lo del juego } } }
//    logica: secuencias: [ { intentos: [n…], puntos } × 3 ],
//            numero: { pasos: [ [a, op, b] … ], entregado, valor, puntos },
//            calculo: { inicio (ms), aciertos, terminado, puntos }
//    acertijos: acertijos: [ { intentos: [texto…], pistas: 0-2, acertado, rendido } × 3 ]
//    rara: rara: [ { intentos: [textos que no estaban], texto, nivel: 1|2|3|'fallo', v: 2 } × 4 ]
//          (sin v, de antes: nivel 'fuera' = lo decidía la pareja; propia?: 'rara'|'no')
//    porcentajes: porcentajes: [ { valor } × 5 ]
//    cuenta: cuenta: { intentos: ['(5+7)*4=48'…], acertado }
//    cerca: cerca: { vallas: [índice…], mejor?: { vallas, area }, entregado, area }
//    vistas: vistas: [ { alturas: [n…], entregado } × 3 ]
//    orden: orden: [ { intentos: [[puestos]] } × 4 ]
//    examen: examen: { lengua, preguntas: [ { tipo, frase, opciones?, palabras? } × 10 ], respuestas: [ { elegida | orden, ok } ] } (ya no se juega)
//  Compartido con la pareja (parejas/{id}, ver js/nosotros.js):
//    marcador['uid_AAAA-MM-DD'] = { uid, fecha, puntos, terminado, juego }
//    validaciones['uid_AAAA-MM-DD_i'] = 'rara' | 'comun' | 'no'  (lo que la pareja decide de mis dudas)
//    monigotes[uid] = monigote
// =========================================================

import { datos, cambiar } from './store.js';
import { t } from './i18n.js';
import { hoyISO, aISO, sumarDias, inicioSemana, desdeISO, diasEntre } from './fechas.js';
import { monigoteSVG, miMonigote, suMonigote } from './monigote.js';
import {
  hayNosotros, yoSoy, marcador, monigotes, guardarPuntos, guardarMonigoteCompartido,
  validaciones,
} from './nosotros.js';
import {
  ocurrencia, retoAcertijos, retoRara, retoPorcentajes, puntosAcertijo, INTENTOS_ACERTIJO,
  PREGUNTAS_RARA, PUNTOS_RARA, PUNTOS_RARA_ANTES, PREGUNTAS_PORCENTAJE, puntosPorcentaje,
} from './retos.js';
import { cuentaDelDia, tapadasDelDia, puntosCuenta, cuentaTerminada } from './cuenta.js';
import { CORRAL_NUEVO, prado, puntosPrado, pradoDelDia, puntosCorral } from './corral.js';
import { puntosVistas } from './vistas.js';
import { retoOrden, puntosRonda, rondaAcabada, RONDAS_ORDEN } from './orden.js';

// El monigote y el río tienen sus archivos; se siguen pudiendo pedir desde aquí.
export * from './monigote.js';
export * from './rio.js';

// ---------- Azar con semilla ----------

function semillaDe(texto) {
  let h = 1779033703 ^ texto.length;
  for (let i = 0; i < texto.length; i += 1) {
    h = Math.imul(h ^ texto.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function azar(texto) {
  let a = semillaDe(texto);
  return () => { // mulberry32
    a = (a + 0x6D2B79F5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const entre = (r, min, max) => min + Math.floor(r() * (max - min + 1));
const uno = (r, lista) => lista[Math.floor(r() * lista.length)];
// Barajar siempre igual con la misma semilla (Fisher-Yates; no depende del navegador).
function barajar(r, lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// ---------- Qué toca hoy ----------

export const JUEGOS = {
  logica: { emoji: '🧮', get nombre() { return t('Lógica y números'); } },
  acertijos: { emoji: '🗝️', get nombre() { return t('Acertijos'); } },
  rara: { emoji: '🪜', get nombre() { return t('La respuesta menos común'); } },
  porcentajes: { emoji: '📊', get nombre() { return t('Adivina el porcentaje'); } },
  cuenta: { emoji: '🔢', get nombre() { return t('La cuenta escondida'); } },
  cerca: { emoji: '🐑', get nombre() { return t('El corral'); } },
  vistas: { emoji: '🏗️', get nombre() { return t('Las dos vistas'); } },
  orden: { emoji: '📏', get nombre() { return t('Ponlo en orden'); } },
  examen: { emoji: '🎓', get nombre() { return t('Examen de la semana'); } },
};
// Dos semanas, de lunes a domingo; después, vuelta a empezar.
export const ROTACION = [
  'logica', 'acertijos', 'rara', 'orden', 'cuenta', 'cerca', 'vistas',
  'logica', 'acertijos', 'orden', 'porcentajes', 'vistas', 'cerca', 'cuenta',
];
// Cómo ha ido cambiando la rotación (para seguir la cuenta de preguntas sin repetir).
const TRAMOS = [
  { desde: '2026-11-30', rotacion: ['logica', 'acertijos', 'rara', 'porcentajes', 'logica', 'rara', 'acertijos'] },
  { desde: '2026-12-14', rotacion: ['logica', 'acertijos', 'rara', 'porcentajes', 'logica', 'rara', 'logica'] }, // el domingo era el examen de Idiomas (quitado)
  { desde: '2026-12-21', rotacion: ['logica', 'acertijos', 'rara', 'porcentajes', 'cuenta', 'cerca', 'logica'] },
  { desde: '2026-12-28', rotacion: ROTACION }, // con las dos vistas y ponlo en orden
];
function tocaEse(iso) {
  const { desde, rotacion } = [...TRAMOS].reverse().find((x) => iso >= x.desde) || TRAMOS[0];
  const dia = diasEntre(desdeISO(desde), desdeISO(iso)) % rotacion.length;
  return rotacion[(dia + rotacion.length) % rotacion.length];
}

// El juego de un día: el de la partida si ya se empezó (por si cambia la rotación), si no el que toca.
export function juegoDelDia(iso) {
  const ya = datos().juegos?.partidas?.[iso]?.juego;
  if (ya && JUEGOS[ya]) return ya;
  return tocaEse(iso);
}

// Las preguntas de los juegos de palabras de un día (cada uno en su idioma).
export const acertijosDe = (iso) => retoAcertijos(iso, TRAMOS);
export const raraDe = (iso) => retoRara(iso, TRAMOS);
export const porcentajesDe = (iso) => retoPorcentajes(iso, TRAMOS);
export const ordenDe = (iso) => retoOrden(iso, TRAMOS);
export const pradoDe = (iso) => prado(ocurrencia(iso, 'cerca', TRAMOS)); // desde CORRAL_NUEVO

// ---------- Secuencias ----------

function serie(r, nivel) {
  const tipos = {
    1: [
      () => { const a = entre(r, 2, 20); const d = entre(r, 2, 9); return (i) => a + d * i; },
      () => { const a = entre(r, 60, 99); const d = entre(r, 3, 9); return (i) => a - d * i; },
    ],
    2: [
      () => { const a = entre(r, 1, 4); const k = entre(r, 2, 3); return (i) => a * k ** i; },
      () => { const a = entre(r, 1, 10); const d = entre(r, 1, 3); return (i) => a + d * (i * (i + 1)) / 2; }, // +d, +2d, +3d…
      () => { const a = entre(r, 5, 20); const s = entre(r, 4, 9); const b = entre(r, 1, 3); return (i) => a + Math.ceil(i / 2) * s - Math.floor(i / 2) * b; }, // +s, −b…
      () => { const c = entre(r, 0, 5); const o = entre(r, 1, 4); return (i) => (i + o) ** 2 + c; },
    ],
    3: [
      () => { const a = entre(r, 1, 5); const b = entre(r, 2, 7); const f = [a, b]; for (let i = 2; i < 8; i += 1) f.push(f[i - 1] + f[i - 2]); return (i) => f[i]; },
      () => { const a = entre(r, 1, 4); return (i) => { let x = a; for (let k = 0; k < i; k += 1) x = x * 2 + 1; return x; }; },
      () => { const o = entre(r, 1, 3); return (i) => (i + o) ** 3 - (i + o); },
      () => { const a = entre(r, 2, 9); const b = entre(r, 20, 40); const da = entre(r, 2, 5); const db = entre(r, 2, 6); return (i) => (i % 2 ? b - db * ((i - 1) / 2) : a + da * (i / 2)); }, // dos series entrelazadas
      () => { const a = entre(r, 2, 6); return (i) => { let x = a; for (let k = 1; k <= i; k += 1) x = k % 2 ? x * 2 : x + 3; return x; }; }, // ×2, +3, ×2, +3…
    ],
  };
  const termino = uno(r, tipos[nivel])();
  const terminos = [0, 1, 2, 3, 4].map(termino);
  return { terminos, respuesta: termino(5) };
}

// ---------- Número del día ----------

const OPS = {
  '+': (a, b) => a + b,
  '−': (a, b) => (a > b ? a - b : null),
  '×': (a, b) => a * b,
  '÷': (a, b) => (b > 1 && a % b === 0 ? a / b : null),
};
export const OPERADORES = Object.keys(OPS);
export const operar = (a, op, b) => OPS[op]?.(a, b) ?? null;

function numeroDelDia(r) {
  const grandes = barajar(r, [25, 50, 75, 100]).slice(0, 2);
  const pequenos = Array.from({ length: 4 }, () => entre(r, 1, 10));
  const numeros = [...grandes, ...pequenos];
  // El objetivo sale de combinar algunos de los números al azar: así siempre tiene solución.
  for (let intento = 0; intento < 500; intento += 1) {
    const usados = barajar(r, numeros).slice(0, entre(r, 3, 6));
    let v = usados[0];
    const pasos = [];
    for (const n of usados.slice(1)) {
      const posibles = OPERADORES.flatMap((op) => [[v, op, n], [n, op, v]])
        .map(([a, op, b]) => [a, op, b, operar(a, op, b)])
        .filter((x) => x[3] !== null && x[3] > 0 && !(x[1] === '×' && (x[0] === 1 || x[2] === 1)));
      // Sin rodeos: que ninguna cuenta vuelva a un valor que ya salió.
      const vistos = new Set([v, ...pasos.map((x) => x[3])]);
      const utiles = posibles.filter((x) => !vistos.has(x[3]));
      if (!utiles.length) break;
      const paso = uno(r, utiles);
      pasos.push(paso);
      [, , , v] = paso;
    }
    if (pasos.length === usados.length - 1 && v >= 101 && v <= 999 && !numeros.includes(v)) {
      return { numeros, objetivo: v, solucion: pasos };
    }
  }
  const v = numeros[0] * numeros[2] + numeros[3];
  return { numeros, objetivo: v, solucion: [[numeros[0], '×', numeros[2], numeros[0] * numeros[2]], [numeros[0] * numeros[2], '+', numeros[3], v]] };
}

// Fichas disponibles tras unos pasos: [{ valor, id }]
export function fichasTras(numeros, pasos) {
  let fichas = numeros.map((valor, id) => ({ valor, id: `n${id}` }));
  pasos.forEach(([ia, op, ib], k) => {
    const a = fichas.find((f) => f.id === ia);
    const b = fichas.find((f) => f.id === ib);
    if (!a || !b) return;
    const v = operar(a.valor, op, b.valor);
    if (v === null) return;
    fichas = fichas.filter((f) => f !== a && f !== b);
    fichas.push({ valor: v, id: `p${k}`, nueva: true });
  });
  return fichas;
}

export function puntosNumero(objetivo, valor) {
  const dif = Math.abs(objetivo - valor);
  if (dif === 0) return 40;
  if (dif <= 5) return 30;
  if (dif <= 10) return 20;
  if (dif <= 25) return 10;
  return 5;
}

// ---------- Cálculo rápido ----------

export const SEGUNDOS_CALCULO = 60;

function cuentas(r) {
  return Array.from({ length: 60 }, (_, i) => {
    const op = uno(r, i < 8 ? ['+', '−'] : OPERADORES);
    if (op === '+') { const a = entre(r, 6, 60); const b = entre(r, 3, 40); return { texto: `${a} + ${b}`, respuesta: a + b }; }
    if (op === '−') { const a = entre(r, 20, 90); const b = entre(r, 3, a - 1); return { texto: `${a} − ${b}`, respuesta: a - b }; }
    if (op === '×') { const a = entre(r, 2, 12); const b = entre(r, 2, 12); return { texto: `${a} × ${b}`, respuesta: a * b }; }
    const b = entre(r, 2, 10); const c = entre(r, 2, 12); return { texto: `${b * c} ÷ ${b}`, respuesta: c };
  });
}

// ---------- El reto del día ----------

const cacheRetos = new Map();
export function retoLogica(iso) {
  if (!cacheRetos.has(iso)) {
    const r = azar(`logica-${iso}`);
    cacheRetos.set(iso, {
      secuencias: [1, 2, 3].map((nivel) => serie(r, nivel)),
      numero: numeroDelDia(r),
      cuentas: cuentas(r),
    });
  }
  return cacheRetos.get(iso);
}

// La partida (privada) de un día; la crea si no existe.
export function partida(iso) {
  return datos().juegos?.partidas?.[iso] || null;
}
export function cambiarPartida(iso, fn) {
  cambiar((d) => {
    d.juegos ||= {};
    d.juegos.partidas ||= {};
    const p = (d.juegos.partidas[iso] ||= partidaNueva(iso));
    fn(p);
  });
  publicarPuntos(iso);
}

function partidaNueva(iso) {
  const juego = juegoDelDia(iso);
  const base = { juego, fecha: iso };
  if (juego === 'acertijos') return { ...base, acertijos: [0, 1, 2].map(() => ({ intentos: [], pistas: 0 })) };
  if (juego === 'rara') return { ...base, rara: Array.from({ length: PREGUNTAS_RARA }, () => ({})) };
  if (juego === 'porcentajes') return { ...base, porcentajes: Array.from({ length: PREGUNTAS_PORCENTAJE }, () => ({})) };
  if (juego === 'cuenta') return { ...base, cuenta: { intentos: [], acertado: false } };
  if (juego === 'cerca') return { ...base, cerca: { vallas: [], entregado: false } };
  if (juego === 'vistas') return { ...base, vistas: [0, 1, 2].map(() => ({ alturas: [], entregado: false })) };
  if (juego === 'orden') return { ...base, orden: Array.from({ length: RONDAS_ORDEN }, () => ({ intentos: [] })) };
  return {
    ...base,
    secuencias: [{ intentos: [] }, { intentos: [] }, { intentos: [] }],
    numero: { pasos: [], entregado: false },
    calculo: { inicio: 0, aciertos: 0, terminado: false },
  };
}

// El cálculo rápido termina solo cuando pasa el minuto (aunque se cierre la app).
export function calculoTerminado(p) {
  const c = p?.calculo;
  if (!c?.inicio) return false;
  return c.terminado || Date.now() - c.inicio >= SEGUNDOS_CALCULO * 1000;
}

// Acertijo: acertado, o fallado (sin intentos o rendido).
export const acertijoAcabado = (a) => !!a && (a.acertado || a.rendido || (a.intentos || []).length >= INTENTOS_ACERTIJO);

// Veredicto de una respuesta de «la menos común» que no estaba en la lista.
export function veredictoRara(p, i) {
  const r = p?.rara?.[i];
  if (!r || r.nivel !== 'fuera') return null;
  if (r.propia) return r.propia;
  // Lo que se quedó sin decidir cuenta como válido y común: ya no hay que aceptarlo.
  return (hayNosotros() && validaciones()[`${yoSoy()}_${p.fecha}_${i}`]) || 'comun';
}
export function puntosRara(p, i) {
  const r = p?.rara?.[i];
  if (!r?.nivel) return 0;
  if (r.v === 2) return PUNTOS_RARA[r.nivel] || 0;
  return PUNTOS_RARA_ANTES[r.nivel === 'fuera' ? veredictoRara(p, i) : r.nivel] || 0;
}

export function puntosDe(p) {
  if (!p) return { total: 0, secuencias: 0, numero: 0, calculo: 0, terminado: false, partes: [] };
  if (p.juego === 'acertijos') {
    const partes = p.acertijos.map((a, i) => (a.acertado ? puntosAcertijo(i, a.pistas || 0) : 0));
    return { total: partes.reduce((s, x) => s + x, 0), partes, terminado: p.acertijos.every(acertijoAcabado) };
  }
  if (p.juego === 'rara') {
    const partes = p.rara.map((_, i) => puntosRara(p, i));
    return { total: partes.reduce((s, x) => s + x, 0), partes, terminado: p.rara.every((r) => !!r.nivel) };
  }
  if (p.juego === 'porcentajes') {
    const reto = porcentajesDe(p.fecha);
    const partes = p.porcentajes.map((x, i) => (x.valor === undefined ? 0 : puntosPorcentaje(reto[i].valor, x.valor)));
    return { total: partes.reduce((s, x) => s + x, 0), partes, terminado: p.porcentajes.every((x) => x.valor !== undefined) };
  }
  if (p.juego === 'examen') {
    // Ya no se juega: los hechos conservan sus puntos (10 por acierto).
    const partes = (p.examen?.respuestas || []).map((r) => (r?.ok ? 10 : 0));
    return { total: partes.reduce((s, x) => s + x, 0), partes, terminado: true };
  }
  if (p.juego === 'cuenta') {
    const total = puntosCuenta(p.cuenta, cuentaDelDia(p.fecha), tapadasDelDia(p.fecha));
    return { total, partes: [total], terminado: cuentaTerminada(p.cuenta) };
  }
  if (p.juego === 'cerca') {
    // En el de ahora puntúa la mejor cerca, aunque aún no se haya entregado.
    const total = p.fecha >= CORRAL_NUEVO ? puntosPrado(pradoDe(p.fecha), p.cerca?.mejor?.area)
      : p.cerca?.entregado ? puntosCorral(pradoDelDia(p.fecha).meta, p.cerca.area) : 0;
    return { total, partes: [total], terminado: !!p.cerca?.entregado };
  }
  if (p.juego === 'vistas') {
    const partes = puntosVistas(p.fecha, p.vistas);
    return { total: partes.reduce((s, x) => s + x, 0), partes, terminado: (p.vistas || []).every((x) => x.entregado) };
  }
  if (p.juego === 'orden') {
    const partes = (p.orden || []).map(puntosRonda);
    return { total: partes.reduce((s, x) => s + x, 0), partes, terminado: (p.orden || []).every(rondaAcabada) };
  }
  const secuencias = (p.secuencias || []).reduce((s, x) => s + (x.puntos || 0), 0);
  const numero = p.numero?.entregado ? p.numero.puntos || 0 : 0;
  const calculo = Math.min(30, (p.calculo?.aciertos || 0) * 2);
  const secuenciasHechas = (p.secuencias || []).every((x) => x.puntos !== undefined);
  const terminado = secuenciasHechas && !!p.numero?.entregado && calculoTerminado(p);
  return { total: secuencias + numero + calculo, secuencias, numero, calculo, terminado };
}

// ---------- Marcador ----------

// Sube mis puntos de ese día al documento común (si estamos enlazados).
function publicarPuntos(iso) {
  if (!hayNosotros()) return;
  const p = partida(iso);
  const { total, terminado } = puntosDe(p);
  const valor = { uid: yoSoy(), fecha: iso, puntos: total, terminado, juego: p?.juego || 'logica' };
  const ya = marcador()[`${yoSoy()}_${iso}`];
  if (ya && ya.puntos === total && ya.terminado === terminado && !ya.dudas) return;
  guardarPuntos(iso, valor);
}

// Al abrir Juegos: sube lo de los últimos 60 días que falte (por ejemplo, de antes de enlazarse).
export function ponerAlDia() {
  if (!hayNosotros()) return;
  const desde = aISO(sumarDias(new Date(), -60));
  Object.keys(datos().juegos?.partidas || {}).filter((iso) => iso >= desde).forEach(publicarPuntos);
  const mio = datos().juegos?.monigote;
  if (mio && JSON.stringify(monigotes()[yoSoy()] || null) !== JSON.stringify(mio)) guardarMonigoteCompartido(mio);
}

// Puntos de los dos un día: { yo: {puntos, terminado} | null, pareja: … | null }
export function puntosDelDia(iso) {
  const mio = partida(iso);
  const otro = datos().pareja?.uid;
  const suyo = otro ? marcador()[`${otro}_${iso}`] : null;
  return {
    yo: mio ? { puntos: puntosDe(mio).total, terminado: puntosDe(mio).terminado } : null,
    pareja: suyo ? { puntos: suyo.puntos, terminado: suyo.terminado } : null,
  };
}

// Quién ganó un día: 'yo' | 'pareja' | 'empate' | null (solo si los dos han jugado,
// y si es hoy, cuando los dos han terminado).
export function ganadorDelDia(iso) {
  const { yo, pareja } = puntosDelDia(iso);
  if (!yo || !pareja) return null;
  if (iso === hoyISO() && !(yo.terminado && pareja.terminado)) return null;
  if (yo.puntos === pareja.puntos) return 'empate';
  return yo.puntos > pareja.puntos ? 'yo' : 'pareja';
}

export function resumenSemana(lunesISO) {
  let yo = 0; let pareja = 0;
  for (let i = 0; i < 7; i += 1) {
    const p = puntosDelDia(aISO(sumarDias(desdeISO(lunesISO), i)));
    yo += p.yo?.puntos || 0;
    pareja += p.pareja?.puntos || 0;
  }
  return { yo, pareja };
}

// Victorias de cada uno (todos los días jugados por los dos) y racha actual.
export function resumenTotal() {
  const dias = new Set(Object.keys(datos().juegos?.partidas || {}));
  const otro = datos().pareja?.uid;
  Object.values(marcador()).filter((m) => m.uid === otro).forEach((m) => dias.add(m.fecha));
  const orden = [...dias].sort();
  let yo = 0; let pareja = 0; let empates = 0;
  let racha = { quien: null, dias: 0 };
  orden.forEach((iso) => {
    const g = ganadorDelDia(iso);
    if (!g) return;
    if (g === 'yo') yo += 1; else if (g === 'pareja') pareja += 1; else empates += 1;
    if (g === racha.quien) racha.dias += 1; else racha = { quien: g, dias: 1 };
  });
  return { yo, pareja, empates, racha: racha.quien === 'empate' ? { quien: null, dias: 0 } : racha };
}

export const lunesDe = (iso) => aISO(inicioSemana(desdeISO(iso)));

// Para los calendarios: la cabecita del ganador del día (las dos si hay empate).
// Si no hay pareja, la mía los días que he jugado. '' si no hay nada.
export function cabezasDelDia(iso, tam = 15) {
  const cabeza = (m) => monigoteSVG(m, { tam, soloCabeza: true });
  if (!hayNosotros()) return partida(iso) ? cabeza(miMonigote()) : '';
  const g = ganadorDelDia(iso);
  if (g === 'yo') return cabeza(miMonigote());
  if (g === 'pareja') return cabeza(suMonigote());
  if (g === 'empate') return cabeza(miMonigote()) + cabeza(suMonigote());
  return '';
}
