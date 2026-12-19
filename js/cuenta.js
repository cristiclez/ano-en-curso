// =========================================================
//  LA CUENTA ESCONDIDA (juego del viernes).
//
//  Hay una cuenta de 8 símbolos escondida, por ejemplo 12+35=47.
//  Se adivina en 6 intentos; cada intento tiene que ser una cuenta
//  que dé bien. Tras cada intento, cada casilla dice:
//    ok   → ese símbolo está en su sitio
//    casi → está en la cuenta, pero en otro sitio
//    no   → no está (o ya están todos los que hay)
//  Multiplicar y dividir va antes que sumar y restar.
//
//  Por dentro se escribe con + - * / (en pantalla, + − × ÷).
//  Partida: cuenta: { intentos: ['12+35=47', …], acertado }
// =========================================================

import { azar, entre, uno } from './azar.js';

export const LARGO_CUENTA = 8;
export const INTENTOS_CUENTA = 6;
export const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '+', '-', '*', '/', '='];
const VER = { '-': '−', '*': '×', '/': '÷' };
export const verSimbolo = (c) => VER[c] || c;
export const verCuenta = (texto) => [...texto].map(verSimbolo).join('');

// Lo que se teclea con el teclado del ordenador → símbolo del juego.
export function deTecla(tecla) {
  if (/^[0-9]$/.test(tecla) || ['+', '-', '*', '/', '='].includes(tecla)) return tecla;
  return { x: '*', X: '*', '×': '*', '÷': '/', '−': '-', ':': '/' }[tecla] || null;
}

// Valor de la parte izquierda (sin paréntesis; × y ÷ primero). null si no se puede leer.
function evaluar(expr) {
  const trozos = expr.match(/\d+|[+\-*/]/g);
  if (!trozos || trozos.join('') !== expr || !/^\d/.test(expr) || !/\d$/.test(expr)) return null;
  const nums = []; const ops = [];
  for (let i = 0; i < trozos.length; i += 1) {
    const x = trozos[i];
    if (i % 2 === 0) {
      if (!/^\d+$/.test(x) || (x.length > 1 && x[0] === '0')) return null;
      nums.push(Number(x));
    } else {
      if (!/^[+\-*/]$/.test(x)) return null;
      ops.push(x);
    }
  }
  if (nums.length !== ops.length + 1) return null;
  // Primero × y ÷
  let exacta = true;
  const n2 = [nums[0]]; const o2 = [];
  ops.forEach((op, i) => {
    const b = nums[i + 1];
    if (op === '*') n2[n2.length - 1] *= b;
    else if (op === '/') {
      if (b === 0) { exacta = null; return; }
      if (n2[n2.length - 1] % b !== 0) exacta = false;
      n2[n2.length - 1] /= b;
    } else { o2.push(op); n2.push(b); }
  });
  if (exacta === null) return null;
  let v = n2[0];
  o2.forEach((op, i) => { v = op === '+' ? v + n2[i + 1] : v - n2[i + 1]; });
  return { v, exacta, ops: ops.length };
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
export function coloresCuenta(intento, secreta) {
  const res = Array(LARGO_CUENTA).fill('no');
  const quedan = {};
  [...secreta].forEach((c, i) => {
    if (intento[i] === c) res[i] = 'ok';
    else quedan[c] = (quedan[c] || 0) + 1;
  });
  [...intento].forEach((c, i) => {
    if (res[i] === 'ok') return;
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

// La cuenta escondida de un día: siempre de 8 símbolos, con resultado entero y sin cosas tontas (×1, ÷1, +0).
const cache = new Map();
export function cuentaDelDia(iso) {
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
    if (cuenta.length !== LARGO_CUENTA) continue;
    if (/[*/]1(?!\d)|(^|[+\-*/])1\*|[+\-]0(?!\d)|(^|[+\-*/])0[+\-*/]/.test(cuenta)) continue;
    if (revisarCuenta(cuenta) === null) hallada = cuenta;
  }
  cache.set(iso, hallada || '12+35=47');
  return cache.get(iso);
}

// Puntos: acertada al 1.º o 2.º intento 100, luego 90, 80, 70, 60.
// Sin acertar: 4 por cada casilla verde del mejor intento (hasta 28).
const PUNTOS = [100, 100, 90, 80, 70, 60];
export function puntosCuenta(c, secreta) {
  if (!c) return 0;
  if (c.acertado) return PUNTOS[c.intentos.length - 1] || 60;
  const mejor = Math.max(0, ...c.intentos.map((x) => coloresCuenta(x, secreta).filter((y) => y === 'ok').length));
  return Math.min(28, mejor * 4);
}
export const cuentaTerminada = (c) => !!c && (c.acertado || c.intentos.length >= INTENTOS_CUENTA);
