// =========================================================
//  LA CUENTA ESCONDIDA. Se ve y se toca en js/cuenta-vista.js.
//
//  Desde el 27-12-2026: una cuenta de 10 símbolos con dos o más
//  operaciones y a veces paréntesis, por ejemplo (5+7)×4=48.
//  Se adivina en 5 intentos; cada intento tiene que ser una cuenta
//  que dé bien. Tras cada intento, cada casilla dice:
//    ok   → ese símbolo está en su sitio
//    casi → está en la cuenta, pero en otro sitio
//    no   → no está (o ya están todos los que hay)
//  (Del 27-12-2026 al 1-1-2027 había 6 intentos y 4 casillas tapadas que no decían nada:
//  a ella no le convenció. Sin taparlas hace falta un intento menos de media, medido
//  simulando partidas; por eso ahora son 5 intentos.)
//  Los paréntesis van primero; luego × y ÷, y al final + y −.
//
//  Por dentro se escribe con + - * / (en pantalla, + − × ÷).
//  Partida: cuenta: { intentos: ['(5+7)*4=48', …], acertado }
//  Antes eran 8 símbolos sin paréntesis: cuentaDeAntes se conserva
//  para los puntos de los días ya jugados.
// =========================================================

import { azar, entre, uno } from './azar.js';

export const CUENTA_NUEVA = '2026-12-27';
export const LARGO_CUENTA = 10;
const LARGO_ANTES = 8;
const SIN_TAPAR = '2027-01-02'; // desde este día: sin casillas tapadas y con 5 intentos
export const intentosCuenta = (iso) => (iso < SIN_TAPAR ? 6 : 5);
export const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '+', '-', '*', '/', '(', ')', '='];
const VER = { '-': '−', '*': '×', '/': '÷' };
export const verSimbolo = (c) => VER[c] || c;
export const verCuenta = (texto) => [...texto].map(verSimbolo).join('');

// Lo que se teclea con el teclado del ordenador → símbolo del juego.
export function deTecla(tecla) {
  if (/^[0-9]$/.test(tecla) || ['+', '-', '*', '/', '(', ')', '='].includes(tecla)) return tecla;
  return { x: '*', X: '*', '×': '*', '÷': '/', '−': '-', ':': '/' }[tecla] || null;
}

// Valor de una cuenta sin el «=»: { v, exacta (toda división da entero), ops } o null si no se puede leer.
export function evaluar(expr) {
  const trozos = expr.match(/\d+|[+\-*/()]/g);
  if (!trozos || trozos.join('') !== expr) return null;
  let i = 0; let exacta = true; let ops = 0; let mal = false;
  const factor = () => {
    const x = trozos[i];
    if (x === '(') {
      i += 1;
      const v = suma();
      if (trozos[i] !== ')') mal = true;
      i += 1;
      return v;
    }
    if (!x || !/^\d+$/.test(x) || (x.length > 1 && x[0] === '0')) { mal = true; return NaN; }
    i += 1;
    return Number(x);
  };
  const producto = () => {
    let v = factor();
    while (!mal && (trozos[i] === '*' || trozos[i] === '/')) {
      const op = trozos[i]; i += 1; ops += 1;
      const b = factor();
      if (op === '*') v *= b;
      else {
        if (b === 0) mal = true;
        if (v % b !== 0) exacta = false;
        v /= b;
      }
    }
    return v;
  };
  function suma() {
    let v = producto();
    while (!mal && (trozos[i] === '+' || trozos[i] === '-')) {
      const op = trozos[i]; i += 1; ops += 1;
      const b = producto();
      v = op === '+' ? v + b : v - b;
    }
    return v;
  }
  const v = suma();
  if (mal || i !== trozos.length || Number.isNaN(v)) return null;
  return { v, exacta, ops };
}

// ¿Vale como intento? null si vale; si no, el motivo:
// 'largo' (faltan símbolos), 'igual' (no hay un solo =), 'forma' (no se puede leer), 'mal' (la cuenta no da eso).
export function revisarCuenta(texto) {
  if (texto.length !== LARGO_CUENTA) return 'largo';
  const partes = texto.split('=');
  if (partes.length !== 2) return 'igual';
  const [izq, der] = partes;
  if (!/^\d+$/.test(der) || (der.length > 1 && der[0] === '0')) return 'forma';
  if (!/[+\-*/]/.test(izq)) return 'forma';
  const e = evaluar(izq);
  if (!e) return 'forma';
  if (Math.abs(e.v - Number(der)) > 1e-9) return 'mal';
  return null;
}

// Colores de un intento comparado con la cuenta escondida (los repetidos se cuentan bien).
// mudas: las casillas tapadas de antes; salen como 'muda' y no gastan símbolos de las demás.
export function coloresCuenta(intento, secreta, mudas = []) {
  const res = [...secreta].map((_, i) => (mudas.includes(i) ? 'muda' : 'no'));
  const quedan = {};
  [...secreta].forEach((c, i) => {
    if (intento[i] === c && res[i] !== 'muda') res[i] = 'ok';
    else quedan[c] = (quedan[c] || 0) + 1;
  });
  [...intento].forEach((c, i) => {
    if (res[i] !== 'no') return;
    if (quedan[c] > 0) { res[i] = 'casi'; quedan[c] -= 1; }
  });
  return res;
}

// El mejor color que ha salido de cada tecla (para pintar el teclado).
export function coloresTeclado(intentos, secreta) {
  const orden = { no: 1, casi: 2, ok: 3 };
  const mapa = {};
  intentos.forEach((x) => coloresCuenta(x, secreta).forEach((col, i) => {
    const c = x[i];
    if (!mapa[c] || orden[col] > orden[mapa[c]]) mapa[c] = col;
  }));
  return mapa;
}

// Las casillas que estuvieron tapadas esos días (solo para no cambiar los puntos ya ganados).
function tapadasDeAntes(iso) {
  if (iso < CUENTA_NUEVA || iso >= SIN_TAPAR) return [];
  const r = azar(`tapadas-${iso}`); const lista = new Set();
  while (lista.size < 4) lista.add(Math.floor(r() * LARGO_CUENTA));
  return [...lista];
}

// La cuenta de un día (o de una clave cualquiera, para practicar): 10 símbolos, dos operaciones o más, siempre con × o ÷,
// sin cosas tontas (×1, ÷1, +0), sin paréntesis que sobren y con cifras variadas.
const cache = new Map();
export function cuentaDelDia(iso) {
  if (iso < CUENTA_NUEVA) return cuentaDeAntes(iso);
  if (cache.has(iso)) return cache.get(iso);
  const r = azar(`cuenta2-${iso}`);
  const n = () => { const x = r(); return x < 0.4 ? entre(r, 2, 9) : x < 0.88 ? entre(r, 10, 99) : entre(r, 100, 999); };
  const op = () => uno(r, ['+', '-', '*', '/']);
  const formas = [
    () => `(${n()}${op()}${n()})${op()}${n()}`,
    () => `${n()}${op()}(${n()}${op()}${n()})`,
    () => `${n()}${op()}${n()}${op()}${n()}`,
    () => `${n()}${op()}${n()}${op()}${n()}`,
    () => `${n()}${op()}${n()}${op()}${n()}${op()}${n()}`,
  ];
  const forma = uno(r, formas);
  let hallada = '';
  for (let k = 0; k < 60000 && !hallada; k += 1) {
    const texto = forma();
    if (!/[*/]/.test(texto)) continue;
    const e = evaluar(texto);
    if (!e || !e.exacta || e.v < 1) continue;
    const cuenta = `${texto}=${e.v}`;
    if (cuenta.length !== LARGO_CUENTA) continue;
    if (texto.includes('(') && evaluar(texto.replace(/[()]/g, ''))?.v === e.v) continue;
    if (new Set(cuenta.replace(/\D/g, '')).size < 4) continue;
    if (/(\d+)[-/]\1(?!\d)/.test(cuenta)) continue;
    hallada = cuenta;
  }
  cache.set(iso, hallada || '96/8+27=39');
  return cache.get(iso);
}

// La cuenta de 8 símbolos de los días anteriores al cambio.
function cuentaDeAntes(iso) {
  if (cache.has(iso)) return cache.get(iso);
  const r = azar(`cuenta-${iso}`);
  let hallada = null;
  const conDos = r() < 0.6; // con dos operaciones es más interesante: más o menos 3 de cada 5 días
  for (let k = 0; k < 8000 && !hallada; k += 1) {
    const dos = conDos ? k < 7000 : k >= 7000;
    const op1 = uno(r, ['+', '-', '*', '/']);
    let texto;
    if (!dos) {
      let a; let b;
      if (op1 === '*') { a = entre(r, 2, 99); b = entre(r, 2, 12); }
      else if (op1 === '/') { b = entre(r, 2, 12); a = b * entre(r, 2, 99); }
      else { a = entre(r, 1, 999); b = entre(r, 1, 99); }
      texto = `${a}${op1}${b}`;
    } else {
      const op2 = uno(r, ['+', '-', '*', '/']);
      const a = entre(r, 1, r() < 0.5 ? 9 : 40); const b = entre(r, 1, r() < 0.6 ? 9 : 20); const c = entre(r, 1, r() < 0.6 ? 9 : 20);
      texto = `${a}${op1}${b}${op2}${c}`;
    }
    const e = evaluar(texto);
    if (!e || !e.exacta || e.v < 0 || !Number.isInteger(e.v)) continue;
    const cuenta = `${texto}=${e.v}`;
    if (cuenta.length !== LARGO_ANTES) continue;
    if (/[*/]1(?!\d)|(^|[+\-*/])1\*|[+\-]0(?!\d)|(^|[+\-*/])0[+\-*/]/.test(cuenta)) continue;
    hallada = cuenta;
  }
  cache.set(iso, hallada || '12+35=47');
  return cache.get(iso);
}

// Puntos según el intento en que se acierta. Sin acertar, 4 por cada verde del mejor intento.
const puntosDeAcertar = (iso) => (iso < CUENTA_NUEVA ? [100, 100, 90, 80, 70, 60]
  : iso < SIN_TAPAR ? [100, 100, 100, 85, 70, 55] : [100, 100, 90, 75, 60]);
export function puntosCuenta(c, iso) {
  if (!c) return 0;
  if (c.acertado) return puntosDeAcertar(iso)[c.intentos.length - 1] || 55;
  const secreta = cuentaDelDia(iso); const mudas = tapadasDeAntes(iso);
  const mejor = Math.max(0, ...c.intentos.map((x) => coloresCuenta(x, secreta, mudas).filter((y) => y === 'ok').length));
  return mejor * 4;
}
export const cuentaTerminada = (c, iso) => !!c && (c.acertado || c.intentos.length >= intentosCuenta(iso));
