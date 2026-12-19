// =========================================================
//  JUEGOS · retos diarios, puntos y monigotes.
//
//  Los retos se generan a partir de la fecha (con un azar «con semilla»),
//  así que los dos jugáis exactamente al mismo reto ese día.
//
//  Qué toca cada día (0 = lunes): ROTACION. Lunes lógica, martes acertijos,
//  miércoles la respuesta menos común, jueves porcentajes, viernes la cuenta
//  escondida (js/cuenta.js), sábado el corral (js/corral.js) y domingo el examen
//  de las frases de la semana (js/examen.js; sin pareja o sin frases, lógica).
//  Hasta el 20-12-2026 el domingo era de acertijos, y hasta el 21-12-2026 el
//  viernes era de lógica y el sábado de la menos común (TRAMOS).
//  Los tres de palabras están en js/retos.js. Cada día, 100 puntos.
//
//  Reto de lógica y números (100 puntos):
//    · Secuencias: 3 series, de fácil a difícil. 10 puntos a la primera, 5 a la segunda.
//    · Número del día: llegar al objetivo combinando 6 números. 40 si es exacto.
//    · Cálculo rápido: 60 segundos; 2 puntos por acierto, hasta 30.
//
//  Datos privados (sincronizados entre sus dispositivos):
//    juegos: { monigote: { piel, color, pelo, colorPelo, cara, accesorio },
//              partidas: { 'AAAA-MM-DD': { juego, fecha, …lo del juego } } }
//    logica: secuencias: [ { intentos: [n…], puntos } × 3 ],
//            numero: { pasos: [ [a, op, b] … ], entregado, valor, puntos },
//            calculo: { inicio (ms), aciertos, terminado, puntos }
//    acertijos: acertijos: [ { intentos: [texto…], pistas: 0-2, acertado, rendido } × 3 ]
//    rara: rara: [ { texto, nivel: 1|2|3|'fuera', trad? (traducción para la pareja), propia?: 'rara'|'no' (sin pareja) } × 4 ]
//    porcentajes: porcentajes: [ { valor } × 5 ]
//    cuenta: cuenta: { intentos: ['12+35=47'…], acertado }
//    cerca: cerca: { vallas: [índice…], entregado, area }
//    examen: examen: { lengua, preguntas: [ { tipo, frase, opciones?, palabras? } × 10 ], respuestas: [ { elegida | orden, ok } ] }
//  Compartido con la pareja (parejas/{id}, ver js/nosotros.js):
//    marcador['uid_AAAA-MM-DD'] = { uid, fecha, puntos, terminado, juego, dudas?: { i: texto } }
//    validaciones['uid_AAAA-MM-DD_i'] = 'rara' | 'comun' | 'no'  (lo que la pareja decide de mis dudas)
//    monigotes[uid] = monigote
// =========================================================

import { datos, cambiar } from './store.js';
import { t } from './i18n.js';
import { hoyISO, aISO, sumarDias, inicioSemana, desdeISO } from './fechas.js';
import {
  hayNosotros, yoSoy, marcador, monigotes, guardarPuntos, guardarMonigoteCompartido,
  validaciones, alCambiarNosotros,
} from './nosotros.js';
import {
  retoAcertijos, retoRara, retoPorcentajes, puntosAcertijo, INTENTOS_ACERTIJO,
  PREGUNTAS_RARA, PUNTOS_RARA, PREGUNTAS_PORCENTAJE, puntosPorcentaje,
} from './retos.js';
import { hayExamen, crearExamen, puntosExamen, examenTerminado } from './examen.js';
import { cuentaDelDia, puntosCuenta, cuentaTerminada } from './cuenta.js';
import { pradoDelDia, puntosCorral } from './corral.js';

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
  examen: { emoji: '🎓', get nombre() { return t('Examen de la semana'); } },
};
export const ROTACION = ['logica', 'acertijos', 'rara', 'porcentajes', 'cuenta', 'cerca', 'examen'];
// Cómo ha ido cambiando la rotación (para seguir la cuenta de preguntas sin repetir).
const TRAMOS = [
  { desde: '2026-11-30', rotacion: ['logica', 'acertijos', 'rara', 'porcentajes', 'logica', 'rara', 'acertijos'] },
  { desde: '2026-12-14', rotacion: ['logica', 'acertijos', 'rara', 'porcentajes', 'logica', 'rara', 'examen'] }, // primer examen: domingo 20-12-2026
  { desde: '2026-12-21', rotacion: ROTACION }, // viernes la cuenta escondida y sábado el corral
];
const rotacionDe = (iso) => [...TRAMOS].reverse().find((x) => iso >= x.desde)?.rotacion || TRAMOS[0].rotacion;

// El juego de un día: el de la partida si ya se empezó (por si cambia la rotación), si no el que toca.
// El examen necesita frases: sin pareja o sin frases esa semana, lógica.
export function juegoDelDia(iso) {
  const ya = datos().juegos?.partidas?.[iso]?.juego;
  if (ya && JUEGOS[ya]) return ya;
  const toca = rotacionDe(iso)[(desdeISO(iso).getDay() + 6) % 7];
  if (toca === 'examen' && !hayExamen(iso)) return 'logica'; // (lógica no gasta preguntas de ningún banco)
  return toca;
}

// Las preguntas de los juegos de palabras de un día (cada uno en su idioma).
export const acertijosDe = (iso) => retoAcertijos(iso, TRAMOS);
export const raraDe = (iso) => retoRara(iso, TRAMOS);
export const porcentajesDe = (iso) => retoPorcentajes(iso, TRAMOS);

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
  if (juego === 'examen') return { ...base, examen: crearExamen(iso) };
  if (juego === 'cuenta') return { ...base, cuenta: { intentos: [], acertado: false } };
  if (juego === 'cerca') return { ...base, cerca: { vallas: [], entregado: false } };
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
  if (!hayNosotros()) return null;
  return validaciones()[`${yoSoy()}_${p.fecha}_${i}`] || null;
}
export function puntosRara(p, i) {
  const r = p?.rara?.[i];
  if (!r?.nivel) return 0;
  if (r.nivel === 'fuera') return PUNTOS_RARA[veredictoRara(p, i)] || 0;
  return PUNTOS_RARA[r.nivel];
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
    const partes = puntosExamen(p.examen);
    return { total: partes.reduce((s, x) => s + x, 0), partes, terminado: examenTerminado(p.examen) };
  }
  if (p.juego === 'cuenta') {
    const total = puntosCuenta(p.cuenta, cuentaDelDia(p.fecha));
    return { total, partes: [total], terminado: cuentaTerminada(p.cuenta) };
  }
  if (p.juego === 'cerca') {
    const total = p.cerca?.entregado ? puntosCorral(pradoDelDia(p.fecha).meta, p.cerca.area) : 0;
    return { total, partes: [total], terminado: !!p.cerca?.entregado };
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
  // Respuestas fuera de la lista que la pareja aún tiene que decidir.
  const dudas = {};
  (p?.rara || []).forEach((r, i) => { if (r.nivel === 'fuera' && !veredictoRara(p, i)) dudas[i] = r.trad ? `${r.texto} · ${r.trad}` : r.texto; });
  if (Object.keys(dudas).length) valor.dudas = dudas;
  const ya = marcador()[`${yoSoy()}_${iso}`];
  if (ya && ya.puntos === total && ya.terminado === terminado && JSON.stringify(ya.dudas || {}) === JSON.stringify(valor.dudas || {})) return;
  guardarPuntos(iso, valor);
}

// Cuando la pareja decide sobre una respuesta mía, mis puntos de ese día cambian: se vuelven a subir.
alCambiarNosotros(() => {
  if (!hayNosotros()) return;
  Object.entries(datos().juegos?.partidas || {})
    .filter(([, p]) => p.juego === 'rara' && p.rara?.some((r) => r.nivel === 'fuera' && !r.propia))
    .forEach(([iso]) => publicarPuntos(iso));
});

// Respuestas de la pareja que me toca validar: [{ clave, fecha, i, texto }]
export function dudasDeMiPareja() {
  if (!hayNosotros()) return [];
  const otro = datos().pareja?.uid;
  const hechas = validaciones();
  return Object.values(marcador())
    .filter((m) => m.uid === otro && m.dudas)
    .flatMap((m) => Object.entries(m.dudas).map(([i, texto]) => ({ clave: `${otro}_${m.fecha}_${i}`, fecha: m.fecha, i: Number(i), texto })))
    .filter((x) => !hechas[x.clave])
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.i - b.i);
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

// ---------- Monigote ----------

export const OPCIONES_MONIGOTE = {
  piel: ['#F6DCC5', '#E8B993', '#C68B62', '#8D5A3B'],
  color: ['rosa', 'azul', 'verde', 'amarillo', 'lila', 'melocoton'],
  pelo: ['corto', 'largo', 'mono', 'rizos', 'coleta', 'flequillo', 'trenzas', 'cresta', 'ninguno'],
  colorPelo: ['#5A3B2B', '#2A2124', '#D9B45A', '#B5562F', '#9C9C9C', '#EDE8E0', '#E58FB0', '#6FA0D8', '#9B7FCB'],
  cara: ['sonrisa', 'guino', 'sorpresa', 'tranquila', 'risa', 'enamorada', 'pensando'],
  ojos: ['redondos', 'grandes', 'puntitos', 'pestanas'],
  cejas: ['nada', 'finas', 'gruesas'],
  mejillas: ['nada', 'coloretes', 'pecas', 'las-dos'],
  barba: ['nada', 'bigote', 'perilla', 'barba'],
  prenda: ['camiseta', 'jersey', 'vestido'],
  estampado: ['liso', 'rayas', 'lunares'],
  abajo: ['pantalon', 'corto', 'falda'],
  zapatos: ['ninguno', '#2A2124', '#F4F0EA', '#7A2638', '#6FA9C6', '#E9C46A'],
  accesorio: ['nada', 'gafas', 'gorro', 'pajarita', 'flor', 'pendientes', 'bufanda', 'corona-flores', 'auriculares'],
  mascota: ['nada', 'gato', 'perro', 'pollito', 'conejo'],
  temporada: ['si', 'no'],
};
// Lo nuevo tiene valores por defecto que dejan igual los monigotes ya guardados.
export const MONIGOTE_POR_DEFECTO = {
  piel: '#F6DCC5', color: 'rosa', pelo: 'largo', colorPelo: '#5A3B2B', cara: 'sonrisa', accesorio: 'nada',
  ojos: 'redondos', cejas: 'nada', mejillas: 'nada', barba: 'nada', prenda: 'camiseta', estampado: 'liso',
  abajo: 'pantalon', zapatos: 'ninguno', mascota: 'nada', temporada: 'si',
};
// Solo valores de las listas cerradas; lo demás, por defecto.
export function monigoteValido(m) {
  const x = {};
  for (const [k, lista] of Object.entries(OPCIONES_MONIGOTE)) x[k] = lista.includes(m?.[k]) ? m[k] : MONIGOTE_POR_DEFECTO[k];
  return x;
}

export const miMonigote = () => ({ ...MONIGOTE_POR_DEFECTO, ...(datos().juegos?.monigote || {}) });
export const suMonigote = () => {
  const otro = datos().pareja?.uid;
  return { ...MONIGOTE_POR_DEFECTO, color: 'azul', pelo: 'corto', ...(otro ? monigotes()[otro] || {} : {}) };
};

export function guardarMonigote(m) {
  cambiar((d) => { d.juegos ||= {}; d.juegos.monigote = m; });
  if (hayNosotros()) guardarMonigoteCompartido(m);
}

// ---------- Dibujo en bloques (perspectiva isométrica) ----------
// Todo se dibuja con cubitos. x va hacia abajo a la derecha, y hacia abajo a la izquierda, z hacia arriba.
// Se pinta de atrás adelante (x + y menor primero, y de abajo arriba).

const ROPA = { rosa: '#E59AAE', azul: '#6FA9C6', verde: '#9DBF5E', amarillo: '#E9C46A', lila: '#B88FC4', melocoton: '#EDA57B' };
const TINTA = '#2A2124';
const ORO = '#E9C46A';

function sombra(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * f).toString(16).padStart(2, '0')).join('')}`;
}

// Un lienzo isométrico: A = píxeles por unidad. Guarda la caja que ocupa lo dibujado.
function lienzoIso(A) {
  const caja = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const P = (x, y, z) => {
    const p = [(x - y) * A, ((x + y) * A) / 2 - z * A];
    caja.x0 = Math.min(caja.x0, p[0]); caja.x1 = Math.max(caja.x1, p[0]);
    caja.y0 = Math.min(caja.y0, p[1]); caja.y1 = Math.max(caja.y1, p[1]);
    return p;
  };
  const pol = (pts, fill, extra = '') => `<polygon points="${pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')}" fill="${fill}"${extra}/>`;
  // caras: qué caras pintar (arriba, derecha = x+, frente = y+). marcas: rectángulos sobre la cara de frente (ojos, boca…).
  function cubo(x, y, z, s, c, { arriba = true, derecha = true, frente = true, marcas = [] } = {}) {
    let o = '';
    if (arriba) o += pol([P(x, y, z + s), P(x + s, y, z + s), P(x + s, y + s, z + s), P(x, y + s, z + s)], c);
    if (derecha) o += pol([P(x + s, y, z), P(x + s, y + s, z), P(x + s, y + s, z + s), P(x + s, y, z + s)], sombra(c, 0.78));
    if (frente) o += pol([P(x, y + s, z), P(x + s, y + s, z), P(x + s, y + s, z + s), P(x, y + s, z + s)], sombra(c, 0.9));
    marcas.forEach(({ u0, u1, v0, v1, fill = TINTA, borde, parpado }) => {
      const puntos = [P(x + u0 * s, y + s, z + v0 * s), P(x + u1 * s, y + s, z + v0 * s), P(x + u1 * s, y + s, z + v1 * s), P(x + u0 * s, y + s, z + v1 * s)];
      if (parpado) {
        // Un párpado del color de la piel que tapa el ojo un momento cada pocos segundos.
        o += pol(puntos, fill, ` opacity="0"`).replace('/>', `><animate attributeName="opacity" values="0;0;1;0" keyTimes="0;0.93;0.965;1" dur="${parpado}s" repeatCount="indefinite"/></polygon>`);
        return;
      }
      o += pol(puntos, fill, borde ? ` stroke="${borde}" stroke-width="${(A * s * 0.08).toFixed(2)}"` : '');
    });
    return o;
  }
  return { cubo, caja, P };
}

// Los cubitos del monigote, en unidades de cubito. Solo valores de listas cerradas.
// Cuerpo: x de 0 a 2, y de 0 (atrás) a 1 (frente); piernas z 0-1, tronco 2-3, cabeza 4-5, pelo 6.
function cubitosMonigote(m, { corona = false, soloCabeza = false, mascota = true, expresion = '', parpadea = false, fecha = hoyISO() } = {}) {
  const x = monigoteValido(m);
  if (expresion) x.cara = expresion;
  // Ropa de temporada: se pone sola si no lleva ya algo en ese sitio.
  let acc = x.accesorio;
  let colorBufanda = acc === 'bufanda' ? '#B5404F' : null;
  let colorGorro = '#7A2638';
  let pompon = false;
  let gafasSol = false;
  const temporada = x.temporada === 'si' ? temporadaDe(fecha) : '';
  if (temporada === 'invierno') {
    if (acc === 'nada') { acc = 'gorro'; colorGorro = sombra(ROPA[x.color] || ROPA.rosa, 0.85); pompon = true; }
    colorBufanda ||= '#C2414F';
  }
  if (temporada === 'primavera' && acc === 'nada') acc = 'flor';
  if (temporada === 'verano' && acc === 'nada') { acc = 'gafas'; gafasSol = true; }
  if (temporada === 'otono') colorBufanda ||= '#C9822B';
  const piel = x.piel; const pelo = x.colorPelo;
  const ropa = ROPA[x.color] || ROPA.rosa;
  const tipoPelo = x.pelo;
  const L = [];
  const V = (dx, dy, dz, c, extra = {}) => { const v = { dx, dy, dz, s: 1, c, marcas: [], ...extra }; L.push(v); return v; };
  const C = (dx, dy, dz, s, c) => L.push({ dx, dy, dz, s, c, marcas: [] }); // cubito de otro tamaño
  const en = (dx, dy, dz) => L.find((c) => c.dx === dx && c.dy === dy && c.dz === dz && c.s === 1);
  const marcar = (dx, dy, dz, ...ms) => { const c = en(dx, dy, dz); if (c) c.marcas.push(...ms); };

  if (!soloCabeza) {
    const pierna = sombra(ropa, 0.72);
    const vestido = x.prenda === 'vestido';
    const falda = vestido || x.abajo === 'falda';
    const corto = !vestido && x.abajo === 'corto';
    for (const dy of [0, 1]) {
      // Piernas (z 0) y caderas (z 1). Con falda o vestido, la fila z 1 va entera.
      for (const dx of [0, 2]) V(dx, dy, 0, x.zapatos !== 'ninguno' ? x.zapatos : (falda || corto ? piel : pierna));
      if (falda) for (let dx = 0; dx < 3; dx += 1) V(dx, dy, 1, vestido ? ropa : pierna);
      else for (const dx of [0, 2]) V(dx, dy, 1, pierna);
      for (let dx = 0; dx < 3; dx += 1) for (const dz of [2, 3]) V(dx, dy, dz, ropa);
    }
    // Brazos: camiseta y vestido con manga corta; jersey con manga larga y la mano pequeña debajo.
    for (const dx of [-1, 3]) {
      const parte = dx < 0 ? 'brazo-i' : 'brazo-d';
      V(dx, 1, 3, ropa, { parte });
      if (x.prenda === 'jersey') { V(dx, 1, 2, ropa, { parte }); L.push({ dx: dx + 0.2, dy: 1.2, dz: 1.4, s: 0.6, c: piel, marcas: [], parte }); } else V(dx, 1, 2, piel, { parte });
    }
    // Estampado en la parte de delante del tronco (y del vestido)
    const claro = 'rgba(255,255,255,.55)';
    const filas = x.prenda === 'vestido' ? [1, 2, 3] : [2, 3];
    for (let dx = 0; dx < 3; dx += 1) {
      for (const dz of filas) {
        if (x.estampado === 'rayas') marcar(dx, 1, dz, { u0: 0, u1: 1, v0: 0.3, v1: 0.55, fill: claro });
        if (x.estampado === 'lunares') marcar(dx, 1, dz, { u0: (dx + dz) % 2 ? 0.15 : 0.55, u1: (dx + dz) % 2 ? 0.4 : 0.8, v0: 0.3, v1: 0.6, fill: claro });
      }
    }
    if (x.prenda === 'jersey') for (let dx = 0; dx < 3; dx += 1) marcar(dx, 1, 3, { u0: 0, u1: 1, v0: 0.82, v1: 1, fill: sombra(ropa, 0.8) });
    if (acc === 'pajarita') marcar(1, 1, 3, { u0: 0.05, u1: 0.95, v0: 0.55, v1: 0.95, fill: '#7A2638' });
    if (colorBufanda) {
      for (let dx = 0; dx < 3; dx += 1) marcar(dx, 1, 3, { u0: 0, u1: 1, v0: 0.62, v1: 1, fill: colorBufanda });
      for (const dx of [-1, 3]) marcar(dx, 1, 3, { u0: 0, u1: 1, v0: 0.62, v1: 1, fill: colorBufanda });
      C(0.15, 1.05, 2.1, 0.45, colorBufanda); C(0.15, 1.05, 2.55, 0.45, colorBufanda);
    }
  }

  // Cara (en la cara de frente de los cubitos de la cabeza)
  const formaOjo = {
    redondos: { u0: 0.32, u1: 0.68, v0: 0.25, v1: 0.75 },
    grandes: { u0: 0.22, u1: 0.78, v0: 0.18, v1: 0.82 },
    puntitos: { u0: 0.4, u1: 0.6, v0: 0.38, v1: 0.6 },
    pestanas: { u0: 0.32, u1: 0.68, v0: 0.25, v1: 0.7 },
  }[x.ojos];
  const cerrado = { u0: 0.2, u1: 0.8, v0: 0.42, v1: 0.56 };
  const cara = x.cara;
  const feliz = { u0: 0.2, u1: 0.8, v0: 0.5, v1: 0.62 }; // ojo cerrado de risa, un poco más alto
  const arriba = { u0: 0.4, u1: 0.68, v0: 0.55, v1: 0.85 }; // mirando hacia arriba (pensando)
  const ojoIzq = { guino: cerrado, tranquila: cerrado, risa: feliz, pensando: arriba }[cara] || formaOjo;
  const ojoDer = { tranquila: cerrado, risa: feliz, pensando: arriba }[cara] || formaOjo;
  const enamorada = cara === 'enamorada';
  const boca = { sonrisa: { u0: 0.1, u1: 0.9, v0: 0.5, v1: 0.72 }, guino: { u0: 0.1, u1: 0.9, v0: 0.5, v1: 0.72 },
    sorpresa: { u0: 0.3, u1: 0.7, v0: 0.3, v1: 0.8 }, tranquila: { u0: 0.3, u1: 0.7, v0: 0.58, v1: 0.7 },
    risa: { u0: 0.12, u1: 0.88, v0: 0.22, v1: 0.74 }, enamorada: { u0: 0.15, u1: 0.85, v0: 0.5, v1: 0.72 },
    pensando: { u0: 0.45, u1: 0.85, v0: 0.5, v1: 0.6 } }[cara];
  const gafas = acc === 'gafas';
  const marcasOjo = (o, lado) => {
    const ms = [];
    if (gafas) ms.push({ u0: 0.08, u1: 0.92, v0: 0.12, v1: 0.85, fill: gafasSol ? 'rgba(30,24,28,.88)' : 'rgba(255,255,255,.45)', borde: TINTA });
    if (gafasSol) return ms;
    if (enamorada) {
      // Corazones de cubitos en lugar de ojos.
      const rojo = '#D9466A';
      ms.push({ u0: 0.14, u1: 0.5, v0: 0.48, v1: 0.82, fill: rojo }, { u0: 0.5, u1: 0.86, v0: 0.48, v1: 0.82, fill: rojo }, { u0: 0.28, u1: 0.72, v0: 0.2, v1: 0.55, fill: rojo });
    } else ms.push(gafas ? { ...o, u0: Math.max(o.u0, 0.36), u1: Math.min(o.u1, 0.64) } : o);
    // Parpadeo: los ojos abiertos se tapan un instante con la piel.
    if (parpadea && !enamorada && o !== cerrado && o !== feliz) ms.push({ u0: 0.1, u1: 0.9, v0: 0.12, v1: 0.88, fill: piel, parpado: lado === 'izq' ? 4.2 : 4.2 });
    if (x.ojos === 'pestanas' && o !== cerrado) ms.push(lado === 'izq' ? { u0: 0.12, u1: 0.32, v0: 0.62, v1: 0.74 } : { u0: 0.68, u1: 0.88, v0: 0.62, v1: 0.74 });
    if (x.ojos === 'grandes' && o !== cerrado) ms.push({ u0: 0.5, u1: 0.66, v0: 0.55, v1: 0.72, fill: '#FFFFFF' });
    if (x.cejas !== 'nada') ms.push({ u0: 0.22, u1: 0.78, v0: 0.86, v1: x.cejas === 'gruesas' ? 1 : 0.94, fill: x.cejas === 'gruesas' ? pelo : TINTA });
    return ms;
  };
  const rosado = 'rgba(229,120,140,.55)';
  const marcasMejilla = () => {
    const ms = [];
    if (x.mejillas === 'coloretes' || x.mejillas === 'las-dos') ms.push({ u0: 0.25, u1: 0.8, v0: 0.6, v1: 0.85, fill: rosado });
    if (x.mejillas === 'pecas' || x.mejillas === 'las-dos') {
      ms.push({ u0: 0.3, u1: 0.4, v0: 0.72, v1: 0.8, fill: '#9A5A3C' }, { u0: 0.5, u1: 0.6, v0: 0.78, v1: 0.86, fill: '#9A5A3C' }, { u0: 0.62, u1: 0.72, v0: 0.66, v1: 0.74, fill: '#9A5A3C' });
    }
    return ms;
  };

  const conPeloAtras = !['ninguno', 'cresta'].includes(tipoPelo);
  const peloLargoAtras = ['largo', 'trenzas'].includes(tipoPelo);
  for (const dy of [0, 1]) {
    for (let dx = 0; dx < 3; dx += 1) {
      for (const dz of [4, 5]) {
        const atras = dy === 0 && conPeloAtras && (dz === 5 || peloLargoAtras);
        let marcas = [];
        if (dy === 1 && dz === 5 && dx === 0) marcas = marcasOjo(ojoIzq, 'izq');
        if (dy === 1 && dz === 5 && dx === 2) marcas = marcasOjo(ojoDer, 'der');
        if (dy === 1 && dz === 5 && dx === 1 && gafas) marcas = [{ u0: 0, u1: 1, v0: 0.48, v1: 0.58 }];
        if (dy === 1 && dz === 5 && tipoPelo === 'flequillo') marcas = [{ u0: 0, u1: 1, v0: dx === 1 ? 0.7 : 0.84, v1: 1, fill: pelo }, ...marcas];
        if (dy === 1 && dz === 4 && dx !== 1) {
          marcas = marcasMejilla();
          if (x.barba === 'barba') marcas.unshift({ u0: dx === 0 ? 0 : 0.35, u1: dx === 0 ? 0.65 : 1, v0: 0, v1: 0.55, fill: pelo });
        }
        if (dy === 1 && dz === 4 && dx === 1) {
          marcas = [];
          if (x.barba === 'barba') marcas.push({ u0: 0, u1: 1, v0: 0, v1: 0.5, fill: pelo });
          if (x.barba === 'perilla') marcas.push({ u0: 0.32, u1: 0.68, v0: 0.05, v1: 0.42, fill: pelo });
          marcas.push(boca);
          if (cara === 'risa') marcas.push({ u0: 0.3, u1: 0.7, v0: 0.22, v1: 0.4, fill: '#E06F86' });
          if (x.barba === 'bigote') marcas.push({ u0: 0.12, u1: 0.88, v0: 0.76, v1: 0.92, fill: pelo });
        }
        V(dx, dy, dz, atras ? pelo : piel, { marcas });
      }
      // Lo de arriba de la cabeza: gorro, pelo o la propia cabeza
      if (acc === 'gorro') V(dx, dy, 6, colorGorro);
      else if (tipoPelo === 'cresta') { if (dx === 1) V(dx, dy, 6, pelo); }
      else if (tipoPelo !== 'ninguno') V(dx, dy, 6, pelo);
    }
  }
  if (tipoPelo === 'largo') for (const dx of [-1, 3]) for (const dz of [3, 4, 5]) V(dx, 0, dz, pelo);
  if (tipoPelo === 'rizos' && acc !== 'gorro') for (const [dx, dy] of [[0, 0], [2, 0], [1, 1]]) V(dx, dy, 7, pelo);
  if (tipoPelo === 'rizos') for (const dx of [-1, 3]) V(dx, 0, 5, pelo);
  if (tipoPelo === 'mono') V(1, 0, 7, pelo);
  if (tipoPelo === 'coleta') { V(3, 0, 5, pelo); C(3.15, 0.15, 4.25, 0.7, pelo); C(3.25, 0.25, 3.7, 0.5, pelo); C(3.3, 0.3, 3.25, 0.4, pelo); }
  if (tipoPelo === 'trenzas') for (const bx of [-0.55, 3.05]) for (const bz of [3.9, 3.4, 2.9]) C(bx, 0.85, bz, 0.5, pelo);
  if (tipoPelo === 'cresta' && acc !== 'gorro') { V(1, 0, 7, pelo); V(1, 1, 7, pelo); }
  if (acc === 'gorro' && pompon) {
    // Gorro de lana: vuelta más clara y pompón blanco.
    for (let dx = 0; dx < 3; dx += 1) marcar(dx, 1, 6, { u0: 0, u1: 1, v0: 0, v1: 0.35, fill: 'rgba(255,255,255,.55)' });
    L.push({ dx: 1.1, dy: 0.4, dz: 7, s: 0.8, c: '#F7F3EE', marcas: [] });
  } else if (acc === 'gorro') { for (let dx = 0; dx < 3; dx += 1) V(dx, 2, 6, '#5E1B2A'); L.push({ dx: 1.2, dy: 0.5, dz: 7, s: 0.6, c: '#5E1B2A', marcas: [] }); }
  if (acc === 'flor') { C(2.4, 1.2, 6.1, 0.7, '#E59AAE'); C(2.55, 1.35, 6.75, 0.4, ORO); }

  // Altura de lo de arriba de la cabeza, para coronas y auriculares
  const tope = 7 + (['rizos', 'mono', 'cresta'].includes(tipoPelo) ? 1 : 0);
  if (acc === 'pendientes') { C(3.02, 1.15, 3.95, 0.3, ORO); C(-0.32, 1.15, 3.95, 0.3, ORO); }
  if (acc === 'corona-flores') {
    const flores = ['#E59AAE', ORO, '#B88FC4', '#E59AAE', ORO];
    const z = tipoPelo === 'ninguno' ? 6 : 7;
    flores.forEach((c, i) => C(-0.1 + i * 0.66, 1.45, z - 0.15, 0.5, c));
  }
  if (acc === 'auriculares') {
    // La diadema va pegada a la cabeza (con cresta, por los lados de la cresta)
    const z = ['ninguno', 'cresta'].includes(tipoPelo) || acc === 'gorro' ? 6 : 7;
    const negro = '#3A3236';
    for (let i = 0; i < 6; i += 1) if (tipoPelo !== 'cresta' || i < 2 || i > 3) C(i * 0.5, 0.75, z, 0.5, negro);
    for (let bz = 5.2; bz < z + 0.4; bz += 0.5) { C(-0.5, 0.75, bz, 0.5, negro); C(3, 0.75, bz, 0.5, negro); }
    C(-0.7, 0.6, 4.4, 0.8, negro); C(2.9, 0.6, 4.4, 0.8, negro);
  }
  if (corona) for (const [dx, dy] of [[0, 0], [2, 0], [0, 1], [2, 1]]) V(dx, dy, tope, ORO);

  if (mascota && !soloCabeza && x.mascota !== 'nada') mascotaCubitos(x.mascota, C, L);

  return L.sort((a, b) => (a.dx + a.dy) - (b.dx + b.dy) || a.dz - b.dz);
}

// La mascota se sienta a la derecha del monigote, mirando al frente.
function mascotaCubitos(tipo, C, L) {
  const color = { gato: '#E8A15C', perro: '#A9774F', pollito: '#F2D55C', conejo: '#EFEAE2' }[tipo];
  const ox = 4.4; const oy = 0.9; const u = 0.8;
  const ojos = [{ u0: 0.18, u1: 0.36, v0: 0.45, v1: 0.68, fill: TINTA }, { u0: 0.64, u1: 0.82, v0: 0.45, v1: 0.68, fill: TINTA }];
  const cubito = (dx, dy, dz, s, c, marcas = []) => L.push({ dx, dy, dz, s, c, marcas });
  if (tipo === 'pollito') {
    cubito(ox, oy, 0, u, color);
    cubito(ox + 0.1, oy + 0.1, u, 0.6, color, [...ojos, { u0: 0.38, u1: 0.62, v0: 0.18, v1: 0.38, fill: '#E58A3A' }]);
    return;
  }
  cubito(ox, oy - u, 0, u, color);                       // cuerpo, detrás
  cubito(ox, oy, 0, u, color);                           // pecho
  const nariz = tipo === 'perro' ? { u0: 0.4, u1: 0.6, v0: 0.18, v1: 0.36, fill: TINTA } : { u0: 0.42, u1: 0.58, v0: 0.22, v1: 0.34, fill: '#E59AAE' };
  cubito(ox, oy, u, u, color, [...ojos, nariz]);         // cabeza
  if (tipo === 'gato') { C(ox, oy + 0.4, 2 * u, 0.25, color); C(ox + u - 0.25, oy + 0.4, 2 * u, 0.25, color); C(ox + 0.3, oy - u - 0.3, 0.2, 0.3, color); C(ox + 0.3, oy - u - 0.3, 0.5, 0.3, color); }
  if (tipo === 'perro') { C(ox - 0.18, oy + 0.3, u + 0.25, 0.3, sombra(color, 0.7)); C(ox + u - 0.12, oy + 0.3, u + 0.25, 0.3, sombra(color, 0.7)); C(ox + 0.3, oy - u - 0.25, 0.45, 0.25, color); }
  if (tipo === 'conejo') { for (const ex of [0.1, u - 0.32]) { C(ox + ex, oy + 0.35, 2 * u, 0.22, color); C(ox + ex, oy + 0.35, 2 * u + 0.22, 0.22, color); C(ox + ex, oy + 0.35, 2 * u + 0.44, 0.22, color); } C(ox + 0.25, oy - u - 0.25, 0.15, 0.3, '#FFFFFF'); }
}

// La estación del año (hemisferio norte) de un día 'AAAA-MM-DD'.
export function temporadaDe(iso = hoyISO()) {
  const mes = Number(iso.slice(5, 7));
  if (mes === 12 || mes <= 2) return 'invierno';
  if (mes <= 5) return 'primavera';
  if (mes <= 8) return 'verano';
  return 'otono';
}

const sinMovimiento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// SVG del monigote suelto. tam = alto en px.
// anim: 'nada' | 'parpadea' | 'saluda' (y parpadea) | 'salta' | 'celebra' (salta con los brazos arriba y se ríe).
// expresion: cambia la cara solo esta vez ('risa', 'sorpresa'…).
export function monigoteSVG(m, {
  tam = 60, corona = false, soloCabeza = false, titulo = '', anim = 'nada', expresion = '', mascota = true,
} = {}) {
  const quieto = sinMovimiento();
  const movimiento = quieto ? 'nada' : anim;
  const { cubo, caja, P } = lienzoIso(10);
  const cubitos = cubitosMonigote(m, {
    corona, soloCabeza, mascota, expresion: expresion || (anim === 'celebra' ? 'risa' : ''), parpadea: movimiento !== 'nada',
  });
  // Brazos: giran desde el hombro.
  const giro = (parte) => {
    if (soloCabeza) return '';
    const hombro = P(parte === 'brazo-d' ? 3.5 : -0.5, 1.5, 4);
    const c = `${hombro[0].toFixed(1)} ${hombro[1].toFixed(1)}`;
    const s = parte === 'brazo-d' ? -1 : 1;
    if (movimiento === 'saluda' && parte === 'brazo-d') {
      return `<animateTransform attributeName="transform" type="rotate" values="0 ${c};-150 ${c};-120 ${c};-150 ${c};-120 ${c};0 ${c};0 ${c}" keyTimes="0;.1;.18;.26;.34;.45;1" dur="5s" begin=".3s" repeatCount="indefinite"/>`;
    }
    if (movimiento === 'celebra') {
      return `<animateTransform attributeName="transform" type="rotate" values="0 ${c};${s * 160} ${c};${s * 140} ${c};${s * 160} ${c}" keyTimes="0;.25;.6;1" dur=".6s" fill="freeze" repeatCount="5"/>`;
    }
    return '';
  };
  const dentro = cubitos.map((c) => {
    const cara = cubo(c.dx, c.dy, soloCabeza ? c.dz - 4 : c.dz, c.s, c.c, { marcas: c.marcas });
    const anima = c.parte ? giro(c.parte) : '';
    return anima ? `<g>${cara}${anima}</g>` : cara;
  }).join('');
  // Sombra en el suelo, para que no flote.
  let suelo = '';
  if (!soloCabeza) {
    const [cx, cy] = P(1.5, 0.5, 0);
    suelo = `<ellipse cx="${cx.toFixed(1)}" cy="${(cy + 4).toFixed(1)}" rx="22" ry="7" fill="rgba(40,20,25,.13)"/>`;
    P(1.5 - 2.2, 0.5 + 2.2, 0); P(1.5 + 2.2, 0.5 - 2.2, 0);
  }
  const salto = movimiento === 'salta' || movimiento === 'celebra'
    ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -14;0 0" keyTimes="0;.45;1" dur=".6s" repeatCount="${movimiento === 'salta' ? 3 : 5}"/>` : '';
  const w = caja.x1 - caja.x0 + 2; const h = caja.y1 - caja.y0 + 2 + (salto ? 14 : 0);
  const y0 = caja.y0 - 1 - (salto ? 14 : 0);
  const etiqueta = titulo ? `role="img" aria-label="${titulo}"` : 'aria-hidden="true"';
  return `<svg class="monigote" viewBox="${(caja.x0 - 1).toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${(h + 4).toFixed(1)}" width="${Math.round((tam * w) / (h + 4))}" height="${tam}" ${etiqueta}>${suelo}<g stroke="rgba(40,20,25,.18)" stroke-width=".4" stroke-linejoin="round">${dentro}${salto}</g></svg>`;
}

// ---------- El río de hoy: piedras para cruzarlo ----------
// Visto de lado, de izquierda a derecha: la orilla de salida (0), nueve piedras con su número
// (10, 20… 90) y la otra orilla con la bandera (100). Una piedra cada 10 puntos.
// El paisaje cambia con la estación: nieve y pinos, flores, sol y brillos, hojas que caen.
export const ESCALONES = 10;           // una piedra cada 10 puntos; al otro lado, 100
export const escalonDe = (puntos) => Math.max(0, Math.min(ESCALONES, Math.floor((puntos || 0) / 10)));
const RIO_ANCHO = 700;
const RIO_ALTO = 250;
const RIO_SUELO = 168;                 // donde pisan los monigotes
const RIO_FIGURA = 84;                 // alto del monigote
const ORILLA = 130;                    // ancho de cada orilla
// Centro de cada sitio: 0 y 10 en las orillas, 1-9 repartidas por el agua.
const sitioX = (k) => (k <= 0 ? ORILLA / 2 : k >= ESCALONES ? RIO_ANCHO - ORILLA / 2
  : ORILLA + ((RIO_ANCHO - 2 * ORILLA) * k) / ESCALONES);

const PAISAJES = {
  invierno: { orilla: '#F4F6F8', tierra: '#C9CED6', agua: '#8FBCD6', aguaOscura: '#6E9FBE', piedra: '#B9BDC4', arbol: '#7A5B42', copa: '#4F7A5A', cielo: '#EAF1F6' },
  primavera: { orilla: '#9CCB6B', tierra: '#9A7A5C', agua: '#7FC0DA', aguaOscura: '#5FA6C4', piedra: '#B8B2A8', arbol: '#7A5B42', copa: '#F3B8C8', cielo: '#EEF6FA' },
  verano: { orilla: '#86BF55', tierra: '#9A7A5C', agua: '#5DB7D8', aguaOscura: '#3F9CC0', piedra: '#C2B9AA', arbol: '#7A5B42', copa: '#4E9440', cielo: '#E8F4FA' },
  otono: { orilla: '#C9A25A', tierra: '#8E6E52', agua: '#7DAFC2', aguaOscura: '#5F93A8', piedra: '#B5ADA2', arbol: '#6E4F38', copa: '#D9733A', cielo: '#F6EFE6' },
};
const PAISAJES_OSCUROS = {
  invierno: { orilla: '#9AA2AC', tierra: '#5B616A', agua: '#35566A', aguaOscura: '#4C7189', piedra: '#7A7E86', arbol: '#4E3D2F', copa: '#355443', cielo: '#232A30' },
  primavera: { orilla: '#5E7D45', tierra: '#4E3D2F', agua: '#30586A', aguaOscura: '#467489', piedra: '#79736B', arbol: '#4E3D2F', copa: '#A3707E', cielo: '#22282B' },
  verano: { orilla: '#4F7536', tierra: '#4E3D2F', agua: '#2B5A6E', aguaOscura: '#41778D', piedra: '#7B756B', arbol: '#4E3D2F', copa: '#3E6B2E', cielo: '#21282B' },
  otono: { orilla: '#7D6538', tierra: '#4E3D2F', agua: '#33505C', aguaOscura: '#4A6C7A', piedra: '#766F67', arbol: '#4E3D2F', copa: '#9A4F28', cielo: '#2A2522' },
};

// Figuras sobre las piedras: [{ m, nombre?, escalon (con decimales mientras salta), bx (−0.5 a 0.5: a qué lado de la piedra), corona }]
// Si los dos están en el mismo sitio, se ponen uno al lado del otro; si no, cada uno en el centro de su piedra.
export function figurasSVG(figuras) {
  const juntos = figuras.length > 1 && new Set(figuras.map((f) => Math.round(f.escalon * 4))).size === 1;
  return [...figuras].sort((a, b) => a.bx - b.bx).map((f) => {
    const k = Math.min(ESCALONES, Math.floor(f.escalon)); const t = f.escalon - k;
    const k2 = Math.min(ESCALONES, k + 1);
    const cx = sitioX(k) + (sitioX(k2) - sitioX(k)) * t + (juntos ? Math.sign(f.bx) * 36 : 0);
    const salto = t > 0 ? Math.sin(Math.PI * t) * 34 : 0;
    const svg = monigoteSVG(f.m, { tam: RIO_FIGURA, corona: f.corona, mascota: false, expresion: f.escalon >= ESCALONES ? 'risa' : '' });
    const ancho = Number(/width="(\d+)"/.exec(svg)?.[1] || 50);
    const x = Math.max(4, Math.min(RIO_ANCHO - ancho - 4, cx - ancho / 2)); const y = RIO_SUELO - RIO_FIGURA + 13 - salto;
    const nombre = f.nombre ? `<text x="${(x + ancho / 2).toFixed(1)}" y="${(y - (f.corona ? 10 : 2)).toFixed(1)}" text-anchor="middle" class="rio__nombre">${f.nombre}</text>` : '';
    return nombre + svg.replace('<svg class="monigote"', `<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="monigote"`);
  }).join('');
}

// Un árbol plano: pino (con nieve en invierno) o copa redonda.
function arbolPlano(x, suelo, alto, p, estacion) {
  const tronco = `<rect x="${x - 4}" y="${suelo - alto * 0.35}" width="8" height="${alto * 0.35}" rx="2" fill="${p.arbol}"/>`;
  if (estacion === 'invierno') {
    const capa = (y, w, h) => `<path d="M${x} ${y - h} L${x + w / 2} ${y} L${x - w / 2} ${y} Z" fill="${p.copa}"/><path d="M${x} ${y - h} L${x + w / 5} ${y - h * 0.55} L${x - w / 5} ${y - h * 0.55} Z" fill="#FFFFFF"/>`;
    return tronco + capa(suelo - alto * 0.25, alto * 0.75, alto * 0.45) + capa(suelo - alto * 0.55, alto * 0.55, alto * 0.42);
  }
  const r = alto * 0.3;
  return `${tronco}<circle cx="${x}" cy="${suelo - alto * 0.62}" r="${r}" fill="${p.copa}"/><circle cx="${x - r * 0.55}" cy="${suelo - alto * 0.48}" r="${r * 0.7}" fill="${p.copa}"/><circle cx="${x + r * 0.55}" cy="${suelo - alto * 0.5}" r="${r * 0.72}" fill="${sombra(p.copa, 0.92)}"/>`;
}

export function escaleraSVG(figuras, { etiqueta = '', fecha = hoyISO() } = {}) {
  const oscuro = document.documentElement.dataset.tema === 'oscuro';
  const estacion = temporadaDe(fecha);
  const p = (oscuro ? PAISAJES_OSCUROS : PAISAJES)[estacion];
  const W = RIO_ANCHO; const S = RIO_SUELO;
  const quieto = sinMovimiento();
  // Cielo suave y agua
  let o = `<rect x="0" y="0" width="${W}" height="${RIO_ALTO}" rx="14" fill="${p.cielo}"/>`;
  o += `<rect x="${ORILLA - 10}" y="${S - 4}" width="${W - 2 * ORILLA + 20}" height="${RIO_ALTO - S + 4}" fill="${p.agua}"/>`;
  // Ondas que se mueven despacio
  for (let n = 0; n < 3; n += 1) {
    const y = S + 22 + n * 20;
    let d = `M${ORILLA - 40} ${y}`;
    for (let x = ORILLA - 40; x < W - ORILLA + 40; x += 40) d += ` q10 -5 20 0 t20 0`;
    const mover = quieto ? '' : `<animateTransform attributeName="transform" type="translate" values="0 0;40 0" dur="${5 + n}s" repeatCount="indefinite"/>`;
    o += `<path d="${d}" fill="none" stroke="${p.aguaOscura}" stroke-width="3" stroke-linecap="round" opacity=".55">${mover}</path>`;
  }
  // Las orillas: hierba (o nieve, u hojas) encima y tierra debajo
  const orilla = (x, w) => `<rect x="${x}" y="${S}" width="${w}" height="${RIO_ALTO - S}" fill="${p.tierra}"/><rect x="${x}" y="${S - 8}" width="${w}" height="20" rx="8" fill="${p.orilla}"/>`;
  o += orilla(-10, ORILLA + 10) + orilla(W - ORILLA, ORILLA + 10);
  // Árboles al fondo, detrás de las orillas
  const arboles = [[22, 96], [W - 84, 88]];
  const fondo = arboles.map(([x, a]) => arbolPlano(x, S - 6, a, p, estacion)).join('');
  // Flores u hojas en la hierba
  let adornos = '';
  const puntitos = { primavera: ['#F3C6D1', '#F7E4A3', '#FFFFFF'], verano: ['#F7E4A3', '#FFFFFF'], otono: ['#D9733A', '#B5404F', '#C9822B'] }[estacion] || [];
  [[12, 0], [40, 1], [58, 2], [W - 60, 0], [W - 40, 1], [W - 14, 2]].forEach(([x, i]) => {
    if (puntitos.length) adornos += `<circle cx="${x}" cy="${S - 3}" r="3.2" fill="${puntitos[i % puntitos.length]}"/>`;
  });
  // Piedras con su número
  let piedras = '';
  for (let k = 1; k < ESCALONES; k += 1) {
    const x = sitioX(k);
    piedras += `<ellipse cx="${x}" cy="${S + 7}" rx="20" ry="10" fill="${sombra(p.piedra, 0.8)}"/>`
      + `<ellipse cx="${x}" cy="${S + 1}" rx="20" ry="9" fill="${p.piedra}"/>`
      + `<ellipse cx="${x - 6}" cy="${S - 2}" rx="8" ry="3" fill="#FFFFFF" opacity=".35"/>`
      + `<text x="${x}" y="${S + 46}" text-anchor="middle" class="rio__num">${k * 10}</text>`;
  }
  // Salida y meta
  const marca = (x, texto, clase) => `<text x="${x}" y="${S + 46}" text-anchor="middle" class="rio__num ${clase}">${texto}</text>`;
  piedras += marca(sitioX(0), '0', 'rio__num--orilla') + marca(sitioX(ESCALONES), '100', 'rio__num--meta');
  // Bandera en la otra orilla
  const fx = W - 16;
  const ondea = quieto ? '' : `<animate attributeName="d" values="M${fx} ${S - 118} q-14 6 -30 2 v22 q16 4 30 -2 Z;M${fx} ${S - 118} q-14 -4 -30 2 v22 q16 -6 30 -2 Z;M${fx} ${S - 118} q-14 6 -30 2 v22 q16 4 30 -2 Z" dur="2.4s" repeatCount="indefinite"/>`;
  piedras += `<rect x="${fx - 1.5}" y="${S - 120}" width="3.5" height="114" rx="1.5" fill="#8B7B6E"/><path d="M${fx} ${S - 118} q-14 6 -30 2 v22 q16 4 30 -2 Z" fill="#7A2638">${ondea}</path>`;
  // Lo que cae: copos, pétalos u hojas
  let vida = '';
  if (!quieto) {
    const caen = { invierno: ['#FFFFFF', 4], otono: ['#D9733A', 5], primavera: ['#F3C6D1', 5] }[estacion];
    if (caen) {
      for (let n = 0; n < 9; n += 1) {
        const x = 30 + ((n * 83) % (W - 60));
        vida += `<rect x="${x}" y="-6" width="${caen[1]}" height="${caen[1]}" rx="1" fill="${caen[0]}" opacity="0"><animateTransform attributeName="transform" type="translate" values="0 0;${n % 2 ? 18 : -18} ${S + 10}" dur="${6 + (n % 3)}s" begin="${n * 0.7}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.95;.95;0" dur="${6 + (n % 3)}s" begin="${n * 0.7}s" repeatCount="indefinite"/></rect>`;
      }
    }
    if (estacion === 'verano' || estacion === 'primavera') {
      for (let n = 0; n < 6; n += 1) {
        const x = ORILLA + 40 + ((n * 97) % (W - 2 * ORILLA - 80));
        vida += `<rect x="${x}" y="${S + 18 + (n % 3) * 18}" width="12" height="3" rx="1.5" fill="#FFFFFF" opacity="0"><animate attributeName="opacity" values="0;.8;0" dur="2.6s" begin="${n * 0.45}s" repeatCount="indefinite"/></rect>`;
      }
    }
  }
  return `<svg class="escalera rio rio--${estacion}" viewBox="0 0 ${W} ${RIO_ALTO}" role="img" aria-label="${etiqueta}">
    ${o}${fondo}${adornos}${piedras}<g data-figuras>${figurasSVG(figuras)}</g>${vida}</svg>`;
}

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
