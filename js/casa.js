// LA CASA · una habitación de cubitos que se decora con muebles (js/muebles.js) comprados con monedas (js/monedas.js).
// Un mueble puesto: { t: tipo, x, y, g: cuartos de vuelta, c: índice de color, por?: uid, creado }. Con pareja, en el mapa
// `casa` del documento común (y acuerdos.casaEstilo); sin ella, en datos().juegos.casa = { muebles: { id }, estilo }.
// Lo gastado es la suma de lo que hay puesto: al devolver un mueble vuelven todas sus monedas.
// Paredes: la g dice en cuál cuelga (0: y = 0 · 1: x = N · 2: y = N · 3: x = 0). Solo se dibujan las dos del fondo.

import { datos, cambiar, nuevoId } from './store.js';
import { escena, envolver, sombra } from './cubos.js';
import { caja, girarPiezas } from './rio-cosas.js';
import { MUEBLES, COLORES_MUEBLE } from './muebles.js';
import { monigoteEn, alLado, miMonigote, suMonigote } from './monigote.js';
import { esDeNoche } from './rio.js';
import { gastadoEnCiudad } from './ciudad.js';
import { misMonedas, susMonedas, REGALO } from './monedas.js';
import { hayNosotros, casaComun, guardarMuebleComun, guardarEstiloComun, yoSoy } from './nosotros.js';

export const N = 8;
const ALTO = 3.7;
const A = 26;
const TAM = 0.34; // un cubito del monigote (más pequeño si casi no hay sitio)
export const MAX_MUEBLES = 45;

export const PAREDES = { crema: '#F3E6D0', rosa: '#F0CBD3', azul: '#C5DDE8', verde: '#CFDDB8', lila: '#DCD0E4', melocoton: '#F5D3BC', granate: '#9A4A5A', noche: '#4A5578' };
export const SUELOS = { madera: ['#C99A6B', '#BD8D5E'], clara: ['#E6CFA8', '#DDC398'], baldosa: ['#F1EDE6', '#C9D8DC'], ajedrez: ['#F1EDE6', '#6B6268'], moqueta: ['#D9A5AF', '#D9A5AF'], cesped: ['#9CC777', '#92BD6D'] };

// ---------- Datos ----------

const guardada = () => (hayNosotros() ? casaComun() : datos().juegos?.casa) || {};
// [{ id, t, x, y, g, c }] solo con valores conocidos, siempre en el mismo orden
export function muebles() {
  return Object.entries(guardada().muebles || {})
    .filter(([, m]) => m && Object.hasOwn(MUEBLES, m.t) && Number.isFinite(m.x) && Number.isFinite(m.y))
    .map(([id, m]) => ({ id, t: m.t, x: m.x, y: m.y, g: (Number(m.g) || 0) % 4, c: Math.min(COLORES_MUEBLE.length - 1, Math.max(0, Number(m.c) || 0)), por: m.por || '', creado: Number(m.creado) || 0 }))
    .sort((a, b) => a.creado - b.creado || a.id.localeCompare(b.id));
}
export function estilo() {
  const e = guardada().estilo || {};
  return { pared: Object.hasOwn(PAREDES, e.pared) ? e.pared : 'crema', suelo: Object.hasOwn(SUELOS, e.suelo) ? e.suelo : 'madera' };
}
function enMiCasa(fn) {
  cambiar((d) => { d.juegos ||= {}; const casa = (d.juegos.casa ||= {}); casa.muebles ||= {}; casa.estilo ||= {}; fn(casa); });
  return Promise.resolve(null);
}
export function guardarMueble(m) {
  const { id = nuevoId(), t, x, y, g, c = 0 } = m;
  const valor = { t, x, y, g, c, creado: m.creado || Date.now(), ...(hayNosotros() ? { por: m.por || yoSoy() } : {}) };
  return hayNosotros() ? guardarMuebleComun(id, valor) : enMiCasa((casa) => { casa.muebles[id] = valor; });
}
export const quitarMueble = (id) => (hayNosotros() ? guardarMuebleComun(id, null) : enMiCasa((casa) => { delete casa.muebles[id]; }));
export const guardarEstilo = (clave, valor) => (hayNosotros() ? guardarEstiloComun({ ...estilo(), [clave]: valor }) : enMiCasa((casa) => { casa.estilo[clave] = valor; }));

export const gastadas = () => muebles().reduce((s, m) => s + MUEBLES[m.t].precio, 0);
// Las monedas son las mismas para los muebles y para la ciudad (js/ciudad.js).
export const saldo = () => Math.max(0, REGALO + misMonedas() + susMonedas() - gastadas() - gastadoEnCiudad());

// ---------- Colocar ----------

export const medidasDe = ({ t, g = 0 }) => (g % 2 ? [MUEBLES[t].d, MUEBLES[t].w] : [MUEBLES[t].w, MUEBLES[t].d]);
const hueco = (m) => { const [w, d] = medidasDe(m); return [m.x, m.y, w, d]; };
const seTocan = (a, b) => a[0] < b[0] + b[2] - 0.01 && b[0] < a[0] + a[2] - 0.01 && a[1] < b[1] + b[3] - 0.01 && b[1] < a[1] + a[3] - 0.01;
const redondo = (v) => Math.round(v * 100) / 100;
const encaja = (v, max) => redondo(Math.max(0, Math.min(max, v)));

// → el mueble colocado, o 'suelo' | 'pared' | 'ocupado' si ahí no se puede
export function colocarMueble(m, punto, demas) {
  const { donde } = MUEBLES[m.t];
  const enPared = donde === 'pared';
  if (enPared !== Boolean(punto.pared)) return enPared ? 'pared' : 'suelo';
  const g = enPared ? punto.pared.g : m.g || 0;
  const [w, d] = medidasDe({ t: m.t, g });
  let nuevo;
  if (enPared) {
    const a = encaja(punto.pared.a - MUEBLES[m.t].w / 2, N - MUEBLES[m.t].w);
    nuevo = { ...m, g, x: g === 3 ? 0 : g === 1 ? redondo(N - w) : a, y: g === 0 ? 0 : g === 2 ? redondo(N - d) : a };
  } else nuevo = { ...m, g, x: encaja(punto.x - w / 2, N - w), y: encaja(punto.y - d / 2, N - d) };
  const choca = demas.some((o) => o.id !== m.id && MUEBLES[o.t].donde === donde && (!enPared || o.g === g) && seTocan(hueco(nuevo), hueco(o)));
  return choca ? 'ocupado' : nuevo;
}
export function colocarDondeQuepa(m, demas, giro = 0) {
  const { mira } = escena({ A, giro, centro: [N / 2, N / 2] });
  const paredes = [mira[1] >= 0 ? 0 : 2, mira[0] >= 0 ? 3 : 1]; // las que se están viendo
  for (let i = 0; i < 400; i += 1) {
    const punto = MUEBLES[m.t].donde === 'pared'
      ? { pared: { g: paredes[i % 2], a: Math.random() * N } } : { x: Math.random() * N, y: Math.random() * N };
    const r = colocarMueble(m, punto, demas);
    if (typeof r === 'object') return r;
  }
  return 'ocupado';
}

// El punto de la casa bajo el dedo: { x, y } en el suelo, { pared: { g, a } } en una pared, o null.
export function puntoEnCasa(svg, clientX, clientY) {
  const matriz = svg.getScreenCTM()?.inverse();
  if (!matriz) return null;
  const p = new DOMPoint(clientX, clientY).matrixTransform(matriz);
  const e = escena({ A, giro: Number(svg.dataset.giro) || 0, centro: [N / 2, N / 2] });
  const [x, y] = e.enSuelo(p.x, p.y, 0);
  if (x >= 0 && x <= N && y >= 0 && y <= N) return { x, y };
  for (const g of [e.mira[1] >= 0 ? 0 : 2, e.mira[0] >= 0 ? 3 : 1]) {
    const en = (a, z) => (g === 0 ? e.P(a, 0, z) : g === 2 ? e.P(a, N, z) : g === 3 ? e.P(0, a, z) : e.P(N, a, z));
    const o = en(0, 0); const u = en(1, 0).map((v, i) => v - o[i]); const v = en(0, 1).map((q, i) => q - o[i]);
    const det = u[0] * v[1] - u[1] * v[0];
    if (Math.abs(det) < 1) continue; // la pared está de canto
    const [dx, dy] = [p.x - o[0], p.y - o[1]];
    const a = (dx * v[1] - dy * v[0]) / det; const z = (u[0] * dy - u[1] * dx) / det;
    if (a >= 0 && a <= N && z >= 0 && z <= ALTO) return { pared: { g, a } };
  }
  return null;
}

// ---------- Dibujo ----------

const tocadas = new Set(); // luces tocadas: al revés de como estarían
export const alternarLuzCasa = (id) => { if (!tocadas.delete(id)) tocadas.add(id); };
const enciende = (m, noche) => MUEBLES[m.t].toca === 'luz' && noche !== tocadas.has(m.id);

export const piezasMueble = (m, { luz = false, noche = false } = {}) => girarPiezas(
  MUEBLES[m.t].piezas({ c: COLORES_MUEBLE[m.c || 0], luz, noche }).map((b) => ({ ...b, marcas: b.marcas || [] })), MUEBLES[m.t], m, MUEBLES[m.t].z || 0,
);

// Dónde se ponen los monigotes: [{ x, y, tam }]. Juntos, en el hueco libre más cercano a la parte de delante del centro;
// si no caben juntos, cada uno donde pueda.
function sitiosLibres(lista, cuantos, lado) {
  const llenos = lista.filter((m) => MUEBLES[m.t].donde === 'suelo').map(hueco);
  const libre = (s) => !llenos.some((o) => seTocan(s, o));
  const L = cuantos > 1 ? 2.5 : 1.5;
  const juntos = [];
  for (let x = 0; x <= N - L; x += 0.25) for (let y = 0; y <= N - L; y += 0.25) if (libre([x, y, L, L])) juntos.push([x + L / 2, y + L / 2]);
  if (juntos.length) {
    const [cx, cy] = juntos.sort((a, b) => Math.hypot(a[0] - 4, a[1] - 4.6) - Math.hypot(b[0] - 4, b[1] - 4.6))[0];
    return [...Array(cuantos)].map((_, i) => { const d = cuantos > 1 ? (i ? 0.85 : -0.85) : 0; return { x: cx + d * lado[0], y: cy + d * lado[1], tam: TAM }; });
  }
  const sitios = [];
  for (let x = 0.2; x <= N - 1.6; x += 0.35) for (let y = 0.2; y <= N - 1; y += 0.35) sitios.push([x, y, 1.4, 0.8]);
  sitios.sort((a, b) => Math.hypot(a[0] - 3.4, a[1] - 4.6) - Math.hypot(b[0] - 3.4, b[1] - 4.6));
  const puestos = [];
  for (const s of sitios) {
    if (puestos.length === cuantos) break;
    if (![...llenos, ...puestos].some((o) => seTocan(s, o))) { puestos.push(s); }
  }
  return puestos.map(([x, y]) => ({ x: x + 0.7, y: y + 0.4, tam: 0.26 }));
}

export function casaSVG({ giro = 0, elegido = '', etiqueta = '', girando = false } = {}) {
  const lista = muebles();
  const { pared, suelo } = estilo();
  const noche = esDeNoche('auto');
  const e = escena({ A, giro, centro: [N / 2, N / 2] });
  const { P, mira } = e;
  const plano = (x, y, w, d, z, c, extra = '') => e.poligono([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], c, extra);
  const G = 0.18;

  // Suelo
  let fondo = e.pintar(caja(0, 0, -0.35, N, N, 0.35, '#A8825C'));
  const [c1, c2] = SUELOS[suelo];
  if (suelo === 'madera' || suelo === 'clara') for (let i = 0; i < N * 2; i += 1) fondo += plano(0, i / 2, N, 0.5, 0, i % 2 ? c1 : c2);
  else if (c1 === c2) fondo += plano(0, 0, N, N, 0, c1);
  else for (let i = 0; i < N; i += 1) for (let j = 0; j < N; j += 1) fondo += plano(i, j, 1, 1, 0, (i + j) % 2 ? c1 : c2);

  // Las dos paredes del fondo, con su rodapié
  const cp = PAREDES[pared];
  const visibles = [mira[1] >= 0 ? 0 : 2, mira[0] >= 0 ? 3 : 1];
  const muro = {
    0: caja(-G, -G, 0, N + 2 * G, G, ALTO, cp), 2: caja(-G, N, 0, N + 2 * G, G, ALTO, cp),
    3: caja(-G, 0, 0, G, N, ALTO, cp), 1: caja(N, 0, 0, G, N, ALTO, cp),
  };
  const CARA = { 0: 'f', 1: 'i', 2: 't', 3: 'd' };
  fondo += e.ordenar(visibles.map((g) => { muro[g].marcas = [{ cara: CARA[g], u0: 0, u1: 1, v0: 0, v1: 0.07, fill: sombra(cp, 1.08) }]; return muro[g]; })).map(e.pintar).join('');

  const pinta = (x) => `<g data-cosa="${x.clave}">${e.ordenar(x.cajas).map(e.pintar).join('')}</g>`;
  const cosa = (m) => { const cajas = piezasMueble(m, { luz: enciende(m, noche), noche }); return { ...envolver(cajas), cajas, clave: `${m.t}:${m.id}` }; };
  const de = (donde) => lista.filter((m) => MUEBLES[m.t].donde === donde);

  // Lo elegido lleva un cerco debajo (o detrás, si está en la pared).
  let cerco = '';
  const el = lista.find((m) => m.id === elegido);
  if (el) {
    const b = envolver(piezasMueble(el)); const s = 0.12;
    const trazo = ' stroke="#C2414F" stroke-width="2.5" stroke-dasharray="5 3"';
    if (MUEBLES[el.t].donde === 'pared') {
      const enY = el.g % 2 === 0; const fijo = { 0: 0.01, 1: N - 0.01, 2: N - 0.01, 3: 0.01 }[el.g];
      const q = (a, z) => (enY ? P(a, fijo, z) : P(fijo, a, z));
      const [a0, a1] = enY ? [b.x - s, b.x + b.w + s] : [b.y - s, b.y + b.d + s];
      if (visibles.includes(el.g)) cerco = e.poligono([q(a0, b.z - s), q(a1, b.z - s), q(a1, b.z + b.h + s), q(a0, b.z + b.h + s)], 'rgba(255,255,255,.55)', trazo);
    } else cerco = plano(b.x - s, b.y - s, b.w + 2 * s, b.d + 2 * s, 0.01, 'rgba(255,255,255,.55)', trazo);
  }
  const enPared = MUEBLES[el?.t]?.donde === 'pared';

  // Los monigotes, donde haya sitio
  const quienes = [['yo', miMonigote()], ...(hayNosotros() ? [['pareja', suMonigote()]] : [])];
  const sitios = sitiosLibres(lista, quienes.length, alLado(e));
  const gente = quienes.slice(0, sitios.length).map(([id, m], i) => {
    const cajas = monigoteEn(m, [sitios[i].x, sitios[i].y, 0.05], sitios[i].tam);
    return { ...envolver(cajas), cajas, clave: `${id}:0` };
  });

  // Resplandor de lo encendido
  let brillo = '';
  lista.filter((m) => MUEBLES[m.t].brillo && enciende(m, noche)).forEach((m) => {
    const [x, y, w, d] = hueco(m); const [px, py] = P(x + w / 2, y + d / 2, MUEBLES[m.t].brillo);
    brillo += `<circle cx="${px.toFixed(0)}" cy="${py.toFixed(0)}" r="62" fill="url(#casa-luz)" pointer-events="none"/>`;
  });

  const cy = (N * A) / 2;
  return `<svg data-giro="${giro.toFixed(4)}" class="casa" viewBox="${-N * A - 10} ${(cy - (N * A) / 2 - ALTO * A - 12).toFixed(0)} ${2 * N * A + 20} ${(N * A + ALTO * A + 32).toFixed(0)}" role="img" aria-label="${etiqueta}">
    <defs><radialGradient id="casa-luz"><stop offset="0" stop-color="#FFD979" stop-opacity=".5"/><stop offset="1" stop-color="#FFD979" stop-opacity="0"/></radialGradient></defs>
    <g stroke="rgba(40,20,25,.12)" stroke-width=".6" stroke-linejoin="round">${fondo}${enPared ? cerco : ''}${de('pared').filter((m) => visibles.includes(m.g)).map(cosa).map(pinta).join('')}${de('alfombra').map(cosa).map(pinta).join('')}${enPared ? '' : cerco}${e.ordenar([...de('suelo').map(cosa), ...gente]).map(pinta).join('')}</g>${brillo}</svg>`;
}

// El dibujito para la tienda.
export function iconoMueble(t, c = MUEBLES[t].c || 0) {
  const e = escena({ A: 12 });
  const dentro = e.ordenar(piezasMueble({ t, x: 0, y: 0, c }, { luz: true })).map(e.pintar).join('');
  const { x0, y0, x1, y1 } = e.caja;
  return `<svg viewBox="${(x0 - 1).toFixed(1)} ${(y0 - 1).toFixed(1)} ${(x1 - x0 + 2).toFixed(1)} ${(y1 - y0 + 2).toFixed(1)}" width="44" height="44" aria-hidden="true">${dentro}</svg>`;
}
