// EL RÍO DE HOY · piedras para cruzarlo, una cada 10 puntos. Se puede girar y decorar.
// Once piedras (0 = la orilla de este lado; 10 = la otra orilla, dorada, con la bandera).
// El paisaje cambia con la estación: nieve y pinos, flores, sol y brillos en el agua, hojas que caen.
//   Además, cosas sueltas colocadas con el dedo (js/rio-cosas.js): lista de { t: tipo, x, y, g: cuartos de vuelta }, en
//   acuerdos.rioCosas o en datos().juegos.rioCosas. Lo que pasa al tocarlas, en js/rio-vivo.js.
//   Decoración: { puente, barca, casa, agua, jardin, arboles, momento, estacion } (OPCIONES_RIO). Con pareja va en
//   parejas/{id}.acuerdos.rio (la misma para los dos); sin ella, en datos().juegos.rio.

import { datos, cambiar } from './store.js';
import { hoyISO } from './fechas.js';
import { hayNosotros, rioComun, guardarRioComun, rioCosasComun, guardarRioCosasComun } from './nosotros.js';
import { escena, sombra, envolver } from './cubos.js';
import { COSAS, caja, cubo, medidas, piezasDe, iconoCosa } from './rio-cosas.js';
import { cubitosMonigote, temporadaDe, sinMovimiento } from './monigote.js';

export const ESCALONES = 10;           // una piedra cada 10 puntos; al otro lado, 100
export const escalonDe = (puntos) => Math.max(0, Math.min(ESCALONES, Math.floor((puntos || 0) / 10)));

// ---------- Decoración ----------

export const OPCIONES_RIO = {
  puente: ['nada', 'madera', 'piedra'],
  barca: ['nada', 'remos', 'velero'],
  casa: ['nada', 'casita', 'molino', 'faro'],
  agua: ['nada', 'patos', 'nenufares', 'los-dos'],
  jardin: ['nada', 'flores', 'setas', 'farolillos'],
  arboles: ['si', 'no'],
  momento: ['auto', 'dia', 'noche'],
  estacion: ['auto', 'invierno', 'primavera', 'verano', 'otono'],
};
export function miRio() {
  const r = (hayNosotros() && rioComun()) || datos().juegos?.rio || {};
  return Object.fromEntries(Object.entries(OPCIONES_RIO).map(([k, lista]) => [k, lista.includes(r[k]) ? r[k] : lista[0]]));
}
// Devuelve null, o 'sin-nube' / 'error' si con pareja no se ha podido guardar.
export function guardarRio(clave, valor) {
  const rio = { ...miRio(), [clave]: valor };
  if (hayNosotros()) return guardarRioComun(rio);
  cambiar((d) => { (d.juegos ||= {}).rio = rio; });
  return Promise.resolve(null);
}

// ---------- Cosas colocadas con el dedo ----------

export const MAX_COSAS = 40;
const sitioValido = (c) => c && Object.hasOwn(COSAS, c.t) && Number.isFinite(c.x) && Number.isFinite(c.y);
export function cosasRio() {
  const lista = (hayNosotros() ? rioCosasComun() : datos().juegos?.rioCosas) || [];
  return (Array.isArray(lista) ? lista : []).filter(sitioValido).slice(0, MAX_COSAS).map((c) => ({ t: c.t, x: c.x, y: c.y, g: (Number(c.g) || 0) % 4 }));
}
export function guardarCosasRio(lista) {
  if (hayNosotros()) return guardarRioCosasComun(lista);
  cambiar((d) => { (d.juegos ||= {}).rioCosas = lista; });
  return Promise.resolve(null);
}
const seTocan = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const hueco = (c) => { const [w, d] = medidas(c); return [c.x, c.y, w, d]; };
const ARBOLES = [[-4.4, -3], [-3.6, -9.6], [-4.6, -15.5], [4.2, -6], [4.2, -13]];
// Lo que ya hay y no se puede pisar: [x, y, ancho, fondo]
function ocupado(rio) {
  const o = [];
  if (rio.arboles === 'si') ARBOLES.forEach(([x, y]) => o.push([x - 0.3, y - 0.3, 1.2, 1.2]));
  if (rio.casa !== 'nada') o.push([-4.95, -7.55, 2.05, 2.4]);
  if (rio.barca !== 'nada') o.push([1.1, -8.1, 1.7, 2.2]);
  if (rio.puente !== 'nada') o.push([AGUA_X[0] - 0.5, -21.1, AGUA_X[1] - AGUA_X[0] + 1, 1.6]);
  for (let k = 0; k <= ESCALONES; k += 1) { const orilla = k === 0 || k === ESCALONES; const w = orilla ? 3 : 2; const d = orilla ? 2 : 1.5; o.push([piedraX(k) - w / 2, piedraY(k) - d / 2, w, d]); }
  return o;
}
// Deja la cosa centrada en ese punto, dentro de su terreno → la cosa colocada, o 'tierra' | 'agua' | 'ocupado' si no se puede.
export function colocar(cosa, punto, demas, rio = miRio()) {
  if (COSAS[cosa.t].donde !== punto.donde) return COSAS[cosa.t].donde;
  const [w, d] = medidas(cosa);
  const [x0, x1] = punto.donde === 'agua' ? AGUA_X : punto.x < 0 ? [IZQ, AGUA_X[0]] : [AGUA_X[1], DER];
  const margen = punto.donde === 'agua' ? 0.1 : 0.05;
  const encaja = (v, a, b) => Math.round(Math.max(a + margen, Math.min(b - margen, v)) * 100) / 100;
  const nueva = { t: cosa.t, g: cosa.g || 0, x: encaja(punto.x - w / 2, x0, x1 - w), y: encaja(punto.y - d / 2, Y_FIN, Y_INI - d) };
  const h = hueco(nueva);
  return [...ocupado(rio), ...demas.map(hueco)].some((o) => seTocan(h, o)) ? 'ocupado' : nueva;
}
// Un sitio libre al azar (para quien no pueda señalar con el dedo).
export function colocarSola(cosa, demas, rio = miRio()) {
  const { donde } = COSAS[cosa.t];
  for (let i = 0; i < 400; i += 1) {
    const x = donde === 'agua' ? AGUA_X[0] + Math.random() * (AGUA_X[1] - AGUA_X[0]) : Math.random() < 0.6 ? IZQ + Math.random() * 3 : AGUA_X[1] + Math.random() * 2;
    const r = colocar(cosa, { donde, x, y: Y_FIN + 1 + Math.random() * (Y_INI - Y_FIN - 1) }, demas, rio);
    if (typeof r === 'object') return r;
  }
  return 'ocupado';
}
// El punto del río que hay debajo del dedo: { x, y, donde } o null si es fuera.
export function puntoEnRio(svg, clientX, clientY) {
  const m = svg.getScreenCTM()?.inverse();
  if (!m) return null;
  const p = new DOMPoint(clientX, clientY).matrixTransform(m);
  const e = nuevaEscena(Number(svg.dataset.giro) || 0);
  const dentro = (y) => y > Y_FIN && y < Y_INI;
  let [x, y] = e.enSuelo(p.x, p.y, 1);
  if (dentro(y) && ((x >= IZQ && x <= AGUA_X[0]) || (x >= AGUA_X[1] && x <= DER))) return { x, y, donde: 'tierra' };
  [x, y] = e.enSuelo(p.x, p.y, 0);
  return dentro(y) && x > AGUA_X[0] && x < AGUA_X[1] ? { x, y, donde: 'agua' } : null;
}

// Luces que se han tocado: al revés de como estarían (de noche, encendidas; de día, apagadas). No se guarda.
const tocadas = new Set();
export const alternarLuz = (clave) => { if (!tocadas.delete(clave)) tocadas.add(clave); };

export const temporadaDelRio = (rio = miRio(), fecha = hoyISO()) => (rio.estacion === 'auto' ? temporadaDe(fecha) : rio.estacion);
export const iconoDeCosa = (tipo) => iconoCosa(tipo, PAISAJES[temporadaDelRio()], temporadaDelRio());

export const esDeNoche = (momento, hora = new Date().getHours()) => momento === 'noche' || (momento === 'auto' && (hora >= 20 || hora < 7));

// ---------- Medidas ----------

const A_RIO = 20;
const TAM_CUBITO = 0.25;               // un cubito del monigote, en unidades del río
const FONDO_PIEDRA = 1.75;             // distancia entre piedras
const ALTO_PIEDRA = 0.5;
const AGUA_X = [-2.2, 3];              // de orilla a orilla
const IZQ = -5.2; const DER = 5;       // hasta dónde llega la tierra a cada lado
const Y_INI = 2.2; const Y_FIN = -21.8;
const CENTRO = [(IZQ + DER) / 2, (Y_INI + Y_FIN) / 2];

// Centro de cada piedra: el camino hace eses.
const piedraX = (k) => (k === 0 || k === ESCALONES ? 0.4 : 0.4 + Math.sin(k * 1.25) * 0.9);
const piedraY = (k) => -FONDO_PIEDRA * k;

const PAISAJES = {
  invierno: { orilla: '#F4F6F8', tierra: '#C9CED6', agua: '#9CC3D9', aguaOscura: '#7FAAC4', piedra: '#BFC3C9', arbol: '#4F7A5A', copa: '#FFFFFF' },
  primavera: { orilla: '#A9CF7A', tierra: '#8A6B4F', agua: '#8CC8DE', aguaOscura: '#6FB0CB', piedra: '#B8B2A8', arbol: '#7A5B42', copa: '#F3C6D1' },
  verano: { orilla: '#8FC25F', tierra: '#8A6B4F', agua: '#6FC1DC', aguaOscura: '#4FA8C8', piedra: '#C2B9AA', arbol: '#7A5B42', copa: '#5E9E45' },
  otono: { orilla: '#C9A25A', tierra: '#8A6B4F', agua: '#86B5C7', aguaOscura: '#6A9CB0', piedra: '#B5ADA2', arbol: '#7A5B42', copa: '#D9733A' },
};
const PAISAJES_OSCUROS = {
  invierno: { orilla: '#9AA2AC', tierra: '#5B616A', agua: '#38566A', aguaOscura: '#2D4757', piedra: '#6E7178', arbol: '#355443', copa: '#C9D0D8' },
  primavera: { orilla: '#5E7D45', tierra: '#4E3D2F', agua: '#335A6A', aguaOscura: '#294A58', piedra: '#6B665F', arbol: '#4E3D2F', copa: '#B07F8C' },
  verano: { orilla: '#4F7536', tierra: '#4E3D2F', agua: '#2E5C6E', aguaOscura: '#244B5B', piedra: '#6E685F', arbol: '#4E3D2F', copa: '#3E6B2E' },
  otono: { orilla: '#7D6538', tierra: '#4E3D2F', agua: '#34505C', aguaOscura: '#2A424D', piedra: '#68625B', arbol: '#4E3D2F', copa: '#9A4F28' },
};

// ---------- Piezas: cada una es una lista de cajas ----------

// Una piedra redondeada hecha de baldosas de 0,5 (sin las esquinas).
function piedra(k, color) {
  const orilla = k === 0 || k === ESCALONES;
  const ancho = orilla ? 6 : 4; const fondo = orilla ? 4 : 3;
  const x0 = piedraX(k) - ancho / 4; const y0 = piedraY(k) - fondo / 4;
  const hay = (i, j) => i >= 0 && j >= 0 && i < ancho && j < fondo && (orilla || !((i === 0 || i === ancho - 1) && (j === 0 || j === fondo - 1)));
  const o = [];
  for (let j = 0; j < fondo; j += 1) {
    for (let i = 0; i < ancho; i += 1) {
      if (!hay(i, j)) continue;
      const oculta = new Set([['d', 1, 0], ['i', -1, 0], ['f', 0, 1], ['t', 0, -1]].filter(([, a, b]) => hay(i + a, j + b)).map(([cara]) => cara));
      o.push(caja(x0 + i * 0.5, y0 + j * 0.5, 0, 0.5, 0.5, ALTO_PIEDRA, (i + j + k) % 3 === 0 ? sombra(color, 0.94) : color, [], oculta));
    }
  }
  return o;
}

// La tierra de un lado: bloques con la hierba, la nieve o las hojas encima.
function orilla(x0, x1, p) {
  const o = [];
  const largo = Y_INI - Y_FIN; const filas = Math.round(largo); const s = largo / filas;
  const cols = Math.max(2, Math.round(x1 - x0)); const w = (x1 - x0) / cols;
  for (let j = 0; j < filas; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const oculta = new Set();
      if (i > 0) oculta.add('i'); if (i < cols - 1) oculta.add('d');
      if (j > 0) oculta.add('t'); if (j < filas - 1) oculta.add('f');
      const tierra = { u0: 0, u1: 1, v0: 0, v1: 0.6, fill: p.tierra };
      o.push(caja(x0 + i * w, Y_FIN + j * s, 0, w, s, 1, (i * 3 + j) % 4 === 0 ? sombra(p.orilla, 0.97) : p.orilla, ['f', 't', 'd', 'i'].map((cara) => ({ ...tierra, cara })), oculta));
    }
  }
  return o;
}

// Un árbol de cubitos: tronco y copa (pino nevado en invierno).
function arbol(x, y, p, estacion) {
  const o = [caja(x + 0.15, y + 0.15, 1, 0.3, 0.3, 0.9, p.arbol)];
  if (estacion === 'invierno') {
    const nieve = ['f', 't', 'd', 'i'].map((cara) => ({ cara, u0: 0, u1: 1, v0: 0.72, v1: 1, fill: p.copa }));
    [[0, 1.6, 1.2, 1], [0.2, 2.6, 0.8, 0.8], [0.35, 3.4, 0.5, 0.5]].forEach(([d, z, s, h]) => {
      o.push(caja(x - 0.3 + d, y - 0.3 + d, z, s, s, h, '#3F6B4C', nieve));
    });
    o.push(caja(x + 0.05, y + 0.05, 3.9, 0.5, 0.5, 0.08, p.copa));
  } else o.push(cubo(x - 0.35, y - 0.35, 1.9, 1, p.copa), cubo(x - 0.15, y - 0.15, 2.9, 0.6, sombra(p.copa, 1.06)));
  return o;
}

function bandera() {
  const fx = piedraX(ESCALONES) + 0.9; const fy = piedraY(ESCALONES) - 0.6;
  return [caja(fx, fy, ALTO_PIEDRA, 0.16, 0.16, 1.7, '#8B7B6E'), caja(fx + 0.02, fy - 0.7, ALTO_PIEDRA + 1.2, 0.1, 0.7, 0.45, '#7A2638')];
}

// El puente cruza el río detrás de la última piedra, de orilla a orilla.
function puente(tipo) {
  const y = -20.9; const d = 1.3; const o = [];
  const [x0, x1] = [AGUA_X[0] - 0.4, AGUA_X[1] + 0.4];
  const n = 12; const w = (x1 - x0) / n;
  const [c, c2] = tipo === 'madera' ? ['#A9774F', '#8A5F3E'] : ['#B8B2A8', '#9A948A'];
  for (let i = 0; i < n; i += 1) {
    const z = 1 + Math.sin((Math.PI * (i + 0.5)) / n) * 0.55;
    if (tipo === 'madera') o.push(caja(x0 + i * w, y, z, w, d, 0.16, i % 2 ? c : sombra(c, 0.93)));
    else {
      const arco = 1 - Math.abs((i + 0.5) / n - 0.5) * 2; // en el centro, el hueco por el que pasa el agua
      const suelo = i === 0 || i === n - 1 ? 1 : Math.min(z - 0.25, arco * 1.9);
      o.push(caja(x0 + i * w, y, suelo, w, d, z + 0.16 - suelo, i % 2 ? c : sombra(c, 0.95)));
    }
    if (tipo === 'piedra') { o.push(caja(x0 + i * w, y - 0.14, z, w, 0.14, 0.5, c2), caja(x0 + i * w, y + d, z, w, 0.14, 0.5, c2)); }
    else {
      for (const yy of [y - 0.12, y + d]) {
        if (i % 3 === 0 || i === n - 1) o.push(caja(x0 + i * w + w / 2 - 0.06, yy, z, 0.12, 0.12, 0.6, c2));
        o.push(caja(x0 + i * w, yy, z + 0.6, w, 0.12, 0.1, c2));
      }
    }
  }
  return o;
}

function barca(tipo) {
  const x = 1.45; const y = -8.1; const m = '#A9774F'; // en el recodo libre junto a la cuarta piedra
  const o = [
    caja(x, y, 0, 0.95, 1.9, 0.18, sombra(m, 0.8)),
    caja(x, y, 0.18, 0.12, 1.9, 0.28, m), caja(x + 0.83, y, 0.18, 0.12, 1.9, 0.28, m),
    caja(x + 0.12, y, 0.18, 0.71, 0.14, 0.28, m), caja(x + 0.12, y + 1.76, 0.18, 0.71, 0.14, 0.28, m),
    caja(x + 0.25, y + 1.9, 0.1, 0.45, 0.25, 0.36, m),
  ];
  if (tipo === 'velero') {
    o.push(caja(x + 0.42, y + 0.95, 0.18, 0.1, 0.1, 2.6, '#6F4C33'));
    for (let i = 0; i < 6; i += 1) o.push(caja(x + 0.44, y + 0.95 - (1.05 - i * 0.16), 0.65 + i * 0.33, 0.06, 1.05 - i * 0.16, 0.33, i % 2 ? '#F7F3EE' : '#E59AAE'));
  } else {
    o.push(caja(x + 0.12, y + 0.55, 0.32, 0.71, 0.25, 0.06, '#C99A6B'), caja(x + 0.12, y + 1.15, 0.32, 0.71, 0.25, 0.06, '#C99A6B'));
    o.push(caja(x - 0.45, y + 0.85, 0.46, 1.85, 0.08, 0.08, '#D9B98F'));
  }
  return o;
}

function casa(tipo, noche) {
  const x = -4.8; const y = -7.4; const luz = noche ? '#FFDF80' : '#BFE0EC';
  const ventana = (cara, u0, u1, v0, v1) => ({ cara, u0, u1, v0, v1, fill: luz });
  if (tipo === 'faro') {
    const o = [];
    for (let i = 0; i < 5; i += 1) { const m = i * 0.07; o.push(caja(x + 0.3 + m, y + 0.3 + m, 1 + i * 0.7, 1.2 - 2 * m, 1.2 - 2 * m, 0.7, i % 2 ? '#FFFFFF' : '#C9505F', i === 0 ? [{ cara: 'd', u0: 0.35, u1: 0.65, v0: 0, v1: 0.75, fill: '#6F4C33' }] : [])); }
    o.push(caja(x + 0.4, y + 0.4, 4.5, 1, 1, 0.12, '#5C5358'), caja(x + 0.58, y + 0.58, 4.62, 0.64, 0.64, 0.5, noche ? '#FFE79A' : '#F7E4A3'), caja(x + 0.48, y + 0.48, 5.12, 0.84, 0.84, 0.18, '#C9505F'), caja(x + 0.74, y + 0.74, 5.3, 0.32, 0.32, 0.2, '#C9505F'));
    return o;
  }
  if (tipo === 'molino') {
    const o = [];
    for (let i = 0; i < 4; i += 1) { const m = i * 0.1; o.push(caja(x + 0.2 + m, y + 0.2 + m, 1 + i * 0.75, 1.5 - 2 * m, 1.5 - 2 * m, 0.75, i % 2 ? '#F4EDE2' : '#EFE6D8', i === 0 ? [{ cara: 'd', u0: 0.35, u1: 0.65, v0: 0, v1: 0.8, fill: '#6F4C33' }] : i === 2 ? ['f', 'd', 't', 'i'].map((k) => ventana(k, 0.35, 0.65, 0.3, 0.8)) : [])); }
    o.push(caja(x + 0.4, y + 0.4, 4, 1.1, 1.1, 0.35, '#8E4A3A'), caja(x + 0.6, y + 0.6, 4.35, 0.7, 0.7, 0.3, '#8E4A3A'));
    // Las aspas miran al río
    const ax = x + 1.62; const cy = y + 0.95; const cz = 3.7;
    o.push(caja(ax - 0.12, cy - 0.1, cz - 0.1, 0.2, 0.2, 0.2, '#6F4C33'));
    for (const [a, b, d, h] of [[-0.12, 0.1, 0.24, 1.3], [-0.12, -1.4, 0.24, 1.3], [0.1, -0.12, 1.3, 0.24], [-1.4, -0.12, 1.3, 0.24]]) o.push(caja(ax + 0.08, cy + a, cz + b, 0.08, d, h, '#D9C7AE'));
    return o;
  }
  const muro = '#F1E2CB';
  const o = [caja(x, y, 1, 1.7, 2.1, 1.3, muro, [
    { cara: 'd', u0: 0.4, u1: 0.62, v0: 0, v1: 0.72, fill: '#8E4A3A' }, ventana('d', 0.1, 0.28, 0.4, 0.75), ventana('d', 0.74, 0.92, 0.4, 0.75),
    ventana('f', 0.35, 0.65, 0.4, 0.78), ventana('t', 0.35, 0.65, 0.4, 0.78), ventana('i', 0.2, 0.4, 0.4, 0.75), ventana('i', 0.6, 0.8, 0.4, 0.75),
  ])];
  for (let i = 0; i < 4; i += 1) o.push(caja(x - 0.15 + i * 0.25, y - 0.15, 2.3 + i * 0.25, 2 - i * 0.5, 2.4, 0.25, i % 2 ? '#B4594A' : '#C2685A'));
  o.push(caja(x + 0.35, y + 0.3, 3.3, 0.3, 0.3, 0.45, '#9A948A'));
  return o;
}

function patos() {
  const pato = (x, y, s, c) => [
    caja(x, y, 0, 0.42 * s, 0.7 * s, 0.32 * s, c), caja(x + 0.07 * s, y - 0.14 * s, 0.12 * s, 0.28 * s, 0.14 * s, 0.2 * s, c),
    cubo(x + 0.06 * s, y + 0.42 * s, 0.32 * s, 0.3 * s, c === '#FFFFFF' ? c : '#4F8A5B', [{ cara: 'd', u0: 0.35, u1: 0.6, v0: 0.5, v1: 0.75 }, { cara: 'i', u0: 0.4, u1: 0.65, v0: 0.5, v1: 0.75 }]),
    caja(x + 0.13 * s, y + 0.72 * s, 0.38 * s, 0.16 * s, 0.14 * s, 0.09 * s, '#E58A3A'),
  ];
  return [pato(-1.5, -10.4, 1.2, '#FFFFFF'), pato(-1.1, -11.5, 0.75, '#F2D55C'), pato(-1.6, -12.1, 0.75, '#F2D55C'), pato(-1.4, -2, 1.2, '#B08A66')];
}
function nenufares() {
  const hoja = (x, y, s, flor) => [caja(x, y, 0, s, s, 0.06, '#6FA65A'), ...(flor ? [caja(x + s * 0.3, y + s * 0.3, 0.06, s * 0.4, s * 0.4, 0.14, flor), caja(x + s * 0.42, y + s * 0.42, 0.2, s * 0.16, s * 0.16, 0.08, '#F7E4A3')] : [])];
  return [hoja(1.6, -15.2, 0.7, '#F3A6BC'), hoja(2.2, -16.2, 0.5), hoja(1.5, -16.6, 0.55, '#FFFFFF'), hoja(-2, -7.3, 0.4), hoja(2.4, -11.2, 0.45, '#F3A6BC')];
}

function jardin(tipo, noche) {
  const sitios = [[-2.8, 1.2], [-3.4, -1.4], [-2.7, -4.6], [-2.8, -8.6], [-3, -11.2], [-2.7, -13.6], [-3, -17.8], [3.3, 0.6], [4.4, -1.8], [3.4, -4.2], [3.5, -8.4], [4.4, -10.6], [3.4, -15], [4.2, -17.6]];
  if (tipo === 'flores') {
    const colores = ['#E59AAE', '#E9C46A', '#B88FC4', '#FFFFFF', '#D9466A'];
    return sitios.map(([x, y], i) => [caja(x + 0.09, y + 0.09, 1, 0.08, 0.08, 0.35, '#5E8A45'), cubo(x, y, 1.35, 0.26, colores[i % 5]), caja(x + 0.42, y + 0.24, 1, 0.08, 0.08, 0.22, '#5E8A45'), cubo(x + 0.35, y + 0.17, 1.22, 0.22, colores[(i + 2) % 5])]);
  }
  if (tipo === 'setas') {
    const punto = ['f', 't', 'd', 'i'].map((cara) => ({ cara, u0: 0.35, u1: 0.65, v0: 0.3, v1: 0.75, fill: '#FFFFFF' }));
    return sitios.map(([x, y], i) => { const s = i % 2 ? 0.8 : 1.1; return [caja(x + 0.14 * s, y + 0.14 * s, 1, 0.18 * s, 0.18 * s, 0.3 * s, '#F4EDE2'), caja(x, y, 1 + 0.3 * s, 0.46 * s, 0.46 * s, 0.24 * s, i % 3 ? '#C9505F' : '#B07A4F', punto)]; });
  }
  return sitios.filter((_, i) => i % 2 === 0).map(([x, y]) => [caja(x + 0.1, y + 0.1, 1, 0.1, 0.1, 0.8, '#5C5358'), cubo(x, y, 1.8, 0.3, noche ? '#FFE08A' : '#F7E4A3'), caja(x - 0.03, y - 0.03, 2.1, 0.36, 0.36, 0.08, '#5C5358')]);
}

// ---------- Dibujo ----------

const nuevaEscena = (giro) => escena({ A: A_RIO, giro, centro: CENTRO });

// Figuras sobre las piedras: [{ m, escalon (con decimales mientras salta), bx (−0.5 a 0.5 dentro de la piedra), corona }]
export function figurasSVG(figuras, giro = 0) {
  const e = nuevaEscena(giro);
  const piezas = figuras.map((f) => {
    const k = Math.min(ESCALONES, Math.floor(f.escalon)); const t = f.escalon - k;
    const k2 = Math.min(ESCALONES, k + 1);
    const cx = piedraX(k) + (piedraX(k2) - piedraX(k)) * t;
    const cy = piedraY(k) + (piedraY(k2) - piedraY(k)) * t;
    const salto = t > 0 ? Math.sin(Math.PI * t) * 1.1 : 0;
    // El monigote mide 3 cubitos de ancho y 2 de fondo: se centra en su sitio de la piedra.
    const bx = cx + f.bx - 1.5 * TAM_CUBITO; const by = cy - TAM_CUBITO; const bz = ALTO_PIEDRA + salto;
    const cajas = cubitosMonigote(f.m, { corona: f.corona, mascota: false, expresion: f.escalon >= ESCALONES ? 'risa' : '' })
      .map((v) => ({ ...v, x: bx + v.x * TAM_CUBITO, y: by + v.y * TAM_CUBITO, z: bz + v.z * TAM_CUBITO, w: v.w * TAM_CUBITO, d: v.d * TAM_CUBITO, h: v.h * TAM_CUBITO }));
    return { x: cx + f.bx, y: cy, cajas, id: `${f.id || 'yo'}:${Math.round(f.escalon)}` };
  });
  const lejos = (q) => q.x * e.mira[0] + q.y * e.mira[1];
  return piezas.sort((a, b) => lejos(a) - lejos(b)).map((q) => `<g data-cosa="${q.id}">${e.ordenar(q.cajas).map(e.pintar).join('')}</g>`).join('');
}

// elegida: índice de la cosa colocada que se está cambiando (lleva un cerco).
// girando: mientras se arrastra no se dibuja lo que se mueve solo (copos, hojas, brillos).
export function escaleraSVG(figuras, { etiqueta = '', fecha = hoyISO(), giro = 0, rio = miRio(), girando = false, colocadas = cosasRio(), elegida = -1 } = {}) {
  const noche = esDeNoche(rio.momento);
  const oscuro = document.documentElement.dataset.tema === 'oscuro' || noche;
  const estacion = temporadaDelRio(rio, fecha);
  const p = (oscuro ? PAISAJES_OSCUROS : PAISAJES)[estacion];
  const e = nuevaEscena(giro);
  const { P } = e;
  const plano = (x, y, w, d, c, extra = '') => e.poligono([P(x, y, 0), P(x + w, y, 0), P(x + w, y + d, 0), P(x, y + d, 0)], c, extra);
  let agua = plano(AGUA_X[0], Y_FIN, AGUA_X[1] - AGUA_X[0], Y_INI - Y_FIN, p.agua);
  for (let y = 0.6; y > Y_FIN + 1; y -= 2.3) agua += plano(AGUA_X[0] + 0.6 + ((Math.abs(y) * 7) % 3), y - 0.18, 1.4, 0.18, p.aguaOscura, ' opacity=".7"');

  // Cada cosa se dibuja entera; entre ellas se ordenan por su caja. «lado» dice si puede tapar a los monigotes.
  const cosas = [];
  const libre = (cajas) => { const q = envolver(cajas); return !colocadas.some((c) => seTocan(hueco(c), [q.x, q.y, q.w, q.d])); };
  const luz = (clave) => noche !== tocadas.has(clave);
  const pon = (lado, cajas, id, vida = '') => cosas.push({ ...envolver(cajas), lado, cajas, id, vida });
  // Balanceo suave de lo que flota; «nada» es un paseo corto río arriba y río abajo.
  const quieto = girando || sinMovimiento();
  const flota = (n) => (quieto ? '' : `<animateTransform attributeName="transform" type="translate" values="0 0;0 2;0 0" dur="${3 + (n % 3) * 0.6}s" repeatCount="indefinite"/>`);
  const nada = (n, g = 0) => {
    if (quieto) return '';
    const v = [[0, 1], [-1, 0], [0, -1], [1, 0]][g];
    const [a, b] = [P(0, 0, 0), P(v[0] * 0.45, v[1] * 0.45, 0)];
    const m = `${(b[0] - a[0]).toFixed(1)} ${(b[1] - a[1]).toFixed(1)}`;
    return `<animateTransform attributeName="transform" type="translate" values="0 0;${m};${m};0 0;0 0" keyTimes="0;.35;.5;.85;1" dur="${7 + (n % 4)}s" repeatCount="indefinite"/>`;
  };
  if (rio.arboles === 'si') ARBOLES.forEach(([x, y]) => pon(x < 0 ? 'i' : 'd', arbol(x, y, p, estacion), 'arbol'));
  const flores = { primavera: ['#F3C6D1', '#F7E4A3', '#E4D5E8', '#FFFFFF'], verano: ['#F7E4A3', '#FFFFFF'], otono: ['#D9733A', '#C9822B', '#B5404F'] }[estacion] || [];
  if (flores.length) {
    for (let k = 0; k < 14; k += 1) {
      const x = k % 2 ? -5 + ((k * 0.7) % 2.2) : 3.2 + ((k * 0.5) % 1.4); const y = -1.35 * k + 0.6;
      if (rio.casa !== 'nada' && x < 0 && y < -5 && y > -7.8) continue; // ahí va la casa
      const suelta = [estacion === 'otono' ? caja(x, y, 1, 0.26, 0.26, 0.05, flores[k % 3]) : cubo(x, y, 1, 0.22, flores[k % flores.length])];
      if (libre(suelta)) pon(x < 0 ? 'i' : 'd', suelta, 'flores');
    }
  }
  pon('t', bandera(), 'bandera');
  if (rio.puente !== 'nada') pon('t', puente(rio.puente), 'puente');
  if (rio.barca !== 'nada') pon('agua', barca(rio.barca), 'barca', flota(1));
  if (rio.casa !== 'nada') pon('i', casa(rio.casa, luz('casa')), 'casa');
  if (['patos', 'los-dos'].includes(rio.agua)) patos().filter(libre).forEach((x, i) => pon('agua', x, 'patos', nada(i)));
  if (['nenufares', 'los-dos'].includes(rio.agua)) nenufares().filter(libre).forEach((x, i) => pon('agua', x, 'nenufares', flota(i)));
  if (rio.jardin !== 'nada') jardin(rio.jardin, noche).filter(libre).forEach((x) => pon(x[0].x < 0 ? 'i' : 'd', x, 'jardin'));
  let cerco = '';
  colocadas.forEach((c, i) => {
    const enAgua = COSAS[c.t].donde === 'agua';
    const vida = !enAgua ? '' : ['pato', 'cisne', 'barquito'].includes(c.t) ? nada(i, c.g) : flota(i);
    pon(enAgua ? 'agua' : c.x < 0 ? 'i' : 'd', piezasDe(c, enAgua ? 0 : 1, p, estacion, luz(`${c.t}:${i}`)), `${c.t}:${i}`, i === elegida ? '' : vida);
    if (i === elegida) {
      const [x, y, w, d] = hueco(c); const z = enAgua ? 0.02 : 1.02; const m = 0.15;
      cerco = e.poligono([P(x - m, y - m, z), P(x + w + m, y - m, z), P(x + w + m, y + d + m, z), P(x - m, y + d + m, z)], 'rgba(255,255,255,.55)', ' stroke="#C2414F" stroke-width="2.5" stroke-dasharray="5 3"');
    }
  });

  const tierra = [orilla(IZQ, AGUA_X[0], p), orilla(AGUA_X[1], DER, p)];
  if (e.mira[0] < 0) tierra.reverse();
  const piedras = [];
  for (let k = 0; k <= ESCALONES; k += 1) piedras.push({ ...envolver(piedra(k, k === ESCALONES ? '#E9C46A' : p.piedra)), id: `piedra:${k}`, cajas: piedra(k, k === ESCALONES ? '#E9C46A' : p.piedra) });
  const pinta = (lista) => e.ordenar(lista).map((x) => `${x.vida ? '<g>' : ''}<g data-cosa="${x.id}">${e.ordenar(x.cajas).map(e.pintar).join('')}</g>${x.vida ? `${x.vida}</g>` : ''}`).join('');
  const [mx, my] = e.mira;
  const delante = (c) => (c.lado === 'd' && mx > 0.35) || (c.lado === 'i' && mx < -0.35) || (c.lado === 't' && my < 0);
  const flotan = cosas.filter((x) => x.lado === 'agua');
  const enTierra = cosas.filter((x) => x.lado !== 'agua');
  // Primero la orilla de atrás, luego el agua con las piedras y lo que flota, y al final la orilla de delante.
  const suelo = (o) => o.map(e.pintar).join('');
  const base = agua + suelo(tierra[0]) + (cerco && COSAS[colocadas[elegida].t].donde === 'agua' ? cerco : '') + pinta([...piedras, ...flotan]) + suelo(tierra[1])
    + (cerco && COSAS[colocadas[elegida].t].donde !== 'agua' ? cerco : '');

  // Lo que se mueve: copos, hojas o pétalos, brillos en el agua y luciérnagas
  let vida = '';
  // De noche (o si las enciendes), un resplandor en cada luz; y humo en la chimenea y la hoguera.
  let brillo = '';
  const halo = (x, y, z, r) => { const [a, b] = P(x, y, z); brillo += `<circle cx="${a.toFixed(0)}" cy="${b.toFixed(0)}" r="${r}" fill="#FFD979" opacity=".22" pointer-events="none"/>`; };
  const humo = (x, y, z, c) => {
    if (quieto) return;
    const [a, b] = P(x, y, z);
    for (let n = 0; n < 3; n += 1) brillo += `<circle cx="${a.toFixed(0)}" cy="${b.toFixed(0)}" r="3" fill="${c}" opacity="0" pointer-events="none"><animateTransform attributeName="transform" type="translate" values="0 0;${n % 2 ? 7 : -5} -26" dur="3s" begin="${n}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.6;0" dur="3s" begin="${n}s" repeatCount="indefinite"/></circle>`;
  };
  if (rio.casa !== 'nada' && luz('casa')) {
    halo(-3.6, -6.4, rio.casa === 'faro' ? 4.9 : 1.8, rio.casa === 'faro' ? 34 : 26);
    if (rio.casa === 'casita') humo(-4.3, -6.9, 3.9, '#D8D2CC');
  }
  colocadas.forEach((c, i) => {
    if (!['farola', 'hoguera', 'tienda'].includes(c.t) || !luz(`${c.t}:${i}`)) return;
    const [x, y, w, d] = hueco(c);
    halo(x + w / 2, y + d / 2, { farola: 2.8, hoguera: 1.4, tienda: 1.5 }[c.t], { farola: 20, hoguera: 26, tienda: 24 }[c.t]);
    if (c.t === 'hoguera') humo(x + w / 2, y + d / 2, 1.9, '#F2A33A');
  });

  if (!quieto) {
    const caen = { invierno: ['#FFFFFF', 3], otono: ['#D9733A', 4], primavera: ['#F3C6D1', 5] }[estacion];
    if (caen) {
      for (let n = 0; n < 9; n += 1) {
        const [x, y] = P(-4 + ((n * 1.9) % 8), -2 - n * 1.9, 5);
        vida += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${caen[1]}" height="${caen[1]}" fill="${caen[0]}" opacity="0"><animateTransform attributeName="transform" type="translate" values="0 0;${(n % 2 ? 12 : -12)} ${A_RIO * 3.2}" dur="${4 + (n % 3)}s" begin="${n * 0.6}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.9;.9;0" dur="${4 + (n % 3)}s" begin="${n * 0.6}s" repeatCount="indefinite"/></rect>`;
      }
    }
    if (noche) {
      for (let n = 0; n < 9; n += 1) {
        const [x, y] = P(n % 2 ? -4.6 + ((n * 0.9) % 2) : 3.3 + ((n * 0.7) % 1.5), -1 - n * 2.1, 2.2 + (n % 3) * 0.5);
        vida += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="2.2" fill="#FFE79A" opacity="0"><animate attributeName="opacity" values="0;1;0" dur="${2 + (n % 3) * 0.7}s" begin="${n * 0.5}s" repeatCount="indefinite"/></circle>`;
      }
    } else if (estacion === 'verano' || estacion === 'primavera') {
      for (let n = 0; n < 6; n += 1) {
        const [x, y] = P(-1.8 + ((n * 1.3) % 4.4), -1 - n * 3.1, 0);
        vida += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="8" height="2" rx="1" fill="#FFFFFF" opacity="0"><animate attributeName="opacity" values="0;.8;0" dur="2.4s" begin="${n * 0.4}s" repeatCount="indefinite"/></rect>`;
      }
    }
  }
  // El encuadre es siempre el mismo, para que al girar no cambie de tamaño.
  const [ox, oy] = [(CENTRO[0] - CENTRO[1]) * A_RIO, ((CENTRO[0] + CENTRO[1]) * A_RIO) / 2];
  const rx = 18.6 * A_RIO; const alto = 9.4 * A_RIO;
  let cielo = '';
  if (noche) {
    for (let n = 0; n < 26; n += 1) cielo += `<circle cx="${(ox - rx + ((n * 97) % (2 * rx))).toFixed(0)}" cy="${(oy - alto - 60 + ((n * 53) % 210)).toFixed(0)}" r="${n % 4 ? 1.2 : 2}" fill="#FFF6D8" opacity="${n % 3 ? 0.55 : 0.9}"/>`;
    cielo += `<circle cx="${(ox + rx * 0.72).toFixed(0)}" cy="${(oy - alto - 14).toFixed(0)}" r="20" fill="#FFF1C4"/>`;
  }
  return `<svg data-giro="${giro.toFixed(4)}" class="escalera rio rio--${estacion}${noche ? ' rio--noche' : ''}" viewBox="${(ox - rx).toFixed(0)} ${(oy - alto - 70).toFixed(0)} ${(2 * rx).toFixed(0)} ${(2 * alto + 76).toFixed(0)}" role="img" aria-label="${etiqueta}">
    ${cielo}<g stroke="rgba(40,20,25,.10)" stroke-width=".6" stroke-linejoin="round">${base}${pinta(enTierra.filter((x) => !delante(x)))}<g data-figuras>${figurasSVG(figuras, giro)}</g>${pinta(enTierra.filter(delante))}</g>${brillo}<g pointer-events="none">${vida}</g></svg>`;
}
