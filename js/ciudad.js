// LA MINI CIUDAD · un terreno de casillas que crece y en el que se construye con monedas (js/edificios.js, js/monedas.js).
// Una cosa puesta: { t: tipo, x, y (casillas), g: cuartos de vuelta, c: índice de color, n: plantas, por?: uid, creado }.
// Con pareja, en el mapa `ciudad` del documento común (y acuerdos.ciudadTerreno); sin ella, en datos().juegos.ciudad = { cosas, terreno }.
// «hogar» es vuestra casa: está aunque no se haya guardado nada, y al tocarla se entra (js/casa.js).
// Lo gastado es la suma de lo que hay puesto, las plantas y el terreno; al quitar algo vuelven sus monedas.

import { datos, cambiar, nuevoId } from './store.js';
import { escena, envolver, sombra } from './cubos.js';
import { caja, girarPiezas } from './rio-cosas.js';
import { COLORES_MUEBLE } from './muebles.js';
import { EDIFICIOS } from './edificios.js';
import { cubitosMonigote, miMonigote, suMonigote, sinMovimiento, temporadaDe } from './monigote.js';
import { esDeNoche } from './rio.js';
import { azar } from './azar.js';
import { hoyISO } from './fechas.js';
import { hayNosotros, ciudadComun, guardarEnCiudadComun, guardarTerrenoComun, yoSoy } from './nosotros.js';

const A = 26;
const TAM = 0.1; // un cubito del monigote
export const MAX_COSAS_CIUDAD = 400;
// Cuántas casillas de lado tiene el terreno y lo que cuesta llegar a cada tamaño.
export const TERRENOS = [{ lado: 6, precio: 0 }, { lado: 8, precio: 25 }, { lado: 10, precio: 50 }, { lado: 12, precio: 80 }, { lado: 14, precio: 120 }, { lado: 16, precio: 160 }];
// Qué es la ciudad según sus vecinos.
export const RANGOS = [
  { nombre: 'Aldea', desde: 0 }, { nombre: 'Pueblo', desde: 12 }, { nombre: 'Villa', desde: 35 },
  { nombre: 'Ciudad', desde: 80 }, { nombre: 'Gran ciudad', desde: 160 }, { nombre: 'Metrópolis', desde: 300 },
];
const TIERRA = { invierno: '#E3EBED', primavera: '#A9CF7A', verano: '#93C565', otono: '#CDB06A' };

// ---------- Datos ----------

const guardada = () => (hayNosotros() ? ciudadComun() : datos().juegos?.ciudad) || {};
const entero = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v)) || 0));

export const nivelTerreno = () => entero(guardada().terreno, TERRENOS.length - 1);
export const lado = () => TERRENOS[nivelTerreno()].lado;
// Siempre en el mismo orden y solo con valores conocidos.
export function cosas() {
  const lista = Object.entries(guardada().cosas || {})
    .filter(([id, x]) => x && Object.hasOwn(EDIFICIOS, x.t) && (x.t === 'hogar') === (id === 'hogar') && Number.isFinite(x.x) && Number.isFinite(x.y))
    .map(([id, x]) => ({ id, t: x.t, x: entero(x.x, 99), y: entero(x.y, 99), g: entero(x.g, 3), c: entero(x.c, COLORES_MUEBLE.length - 1), n: Math.max(1, entero(x.n, EDIFICIOS[x.t].plantas || 1)), por: x.por || '', creado: Number(x.creado) || 0 }))
    .sort((a, b) => a.creado - b.creado || a.id.localeCompare(b.id));
  return lista.some((x) => x.id === 'hogar') ? lista : [{ id: 'hogar', t: 'hogar', x: 2, y: 2, g: 0, c: 0, n: 1, por: '', creado: 0 }, ...lista];
}

function enLaMia(fn) {
  cambiar((d) => { d.juegos ||= {}; const ciudad = (d.juegos.ciudad ||= {}); ciudad.cosas ||= {}; fn(ciudad); });
  return Promise.resolve(null);
}
export function guardarCosa(x) {
  const { id = nuevoId(), t, g = 0, c = 0, n = 1 } = x;
  const valor = { t, x: x.x, y: x.y, g, c, n, creado: x.creado || Date.now(), ...(hayNosotros() ? { por: x.por || yoSoy() } : {}) };
  return hayNosotros() ? guardarEnCiudadComun(id, valor) : enLaMia((ciudad) => { ciudad.cosas[id] = valor; });
}
export const quitarCosa = (id) => (hayNosotros() ? guardarEnCiudadComun(id, null) : enLaMia((ciudad) => { delete ciudad.cosas[id]; }));
export const ampliarTerreno = () => {
  const nivel = Math.min(TERRENOS.length - 1, nivelTerreno() + 1);
  return hayNosotros() ? guardarTerrenoComun(nivel) : enLaMia((ciudad) => { ciudad.terreno = nivel; });
};

export const valorDe = (x) => EDIFICIOS[x.t].precio + (x.n - 1) * (EDIFICIOS[x.t].mejora || 0);
export const gastadoEnCiudad = () => cosas().reduce((s, x) => s + valorDe(x), 0) + TERRENOS.slice(0, nivelTerreno() + 1).reduce((s, x) => s + x.precio, 0);
export const vecinos = () => cosas().reduce((s, x) => s + (EDIFICIOS[x.t].gente || 0) * x.n, 0);
// → { rango, siguiente (o null), faltan }
export function rangoCiudad(n = vecinos()) {
  const i = RANGOS.findLastIndex((r) => n >= r.desde);
  return { rango: RANGOS[i], siguiente: RANGOS[i + 1] || null, faltan: RANGOS[i + 1] ? RANGOS[i + 1].desde - n : 0 };
}

// ---------- Construir ----------

const mide = ({ t, g }) => (g % 2 ? [EDIFICIOS[t].d, EDIFICIOS[t].w] : [EDIFICIOS[t].w, EDIFICIOS[t].d]);
export const centroDe = (x) => { const [w, d] = mide(x); return { x: x.x + w / 2, y: x.y + d / 2 }; };
const casillasDe = (x) => { const [w, d] = mide(x); const l = []; for (let i = 0; i < w; i += 1) for (let j = 0; j < d; j += 1) l.push(`${x.x + i},${x.y + j}`); return l; };
// casilla → { base, edificio, objeto }
function plano(lista) {
  const m = new Map();
  lista.forEach((x) => casillasDe(x).forEach((k) => { if (!m.has(k)) m.set(k, {}); m.get(k)[EDIFICIOS[x.t].capa] = x; }));
  return m;
}
// ¿Puede ir este objeto sobre esta base (o sobre la hierba, si no hay)?
const aguanta = (def, base) => (def.sobre ? base === def.sobre : base !== 'agua' && (base !== 'via' || def.enVia));

// Pone x con el centro en ese punto → la cosa colocada, o 'ocupado' | 'via' | 'agua' | 'base' si ahí no se puede.
export function colocarEn(x, punto, lista, N = lado()) {
  const def = EDIFICIOS[x.t];
  const [w, d] = mide({ t: x.t, g: x.g || 0 });
  const nueva = { ...x, g: x.g || 0, x: entero(punto.x - w / 2, N - w), y: entero(punto.y - d / 2, N - d) };
  const mapa = plano(lista.filter((o) => o.id !== x.id));
  for (const k of casillasDe(nueva)) {
    const { base, edificio, objeto } = mapa.get(k) || {};
    if (edificio) return 'ocupado';
    if (def.capa === 'base') {
      if (base || (objeto && !aguanta(EDIFICIOS[objeto.t], x.t))) return 'ocupado';
    } else if (def.capa === 'edificio') {
      if (objeto) return 'ocupado';
      if (base) return 'base';
    } else {
      if (objeto) return 'ocupado';
      if (!aguanta(def, base?.t)) return def.sobre || 'base';
    }
  }
  return nueva;
}
// La casilla libre más cercana al centro donde quepa.
export function colocarDondeQuepa(x, lista, N = lado()) {
  const puntos = [];
  for (let i = 0; i < N; i += 1) for (let j = 0; j < N; j += 1) puntos.push({ x: i + 0.5, y: j + 0.5 });
  puntos.sort((a, b) => Math.hypot(a.x - N / 2, a.y - N / 2) - Math.hypot(b.x - N / 2, b.y - N / 2));
  let error = 'ocupado';
  for (const p of puntos) {
    const r = colocarEn(x, p, lista, N);
    if (typeof r === 'object') return r;
    if (r === EDIFICIOS[x.t].sobre) error = r;
  }
  return error;
}
export function puntoEnCiudad(svg, clientX, clientY) {
  const matriz = svg.getScreenCTM()?.inverse();
  if (!matriz) return null;
  const N = lado();
  const p = new DOMPoint(clientX, clientY).matrixTransform(matriz);
  const [x, y] = escena({ A, giro: Number(svg.dataset.giro) || 0, centro: [N / 2, N / 2] }).enSuelo(p.x, p.y, 0);
  return x >= 0 && x < N && y >= 0 && y < N ? { x, y } : null;
}

// ---------- Dibujo ----------

const tocadas = new Set(); // luces tocadas: al revés de como estarían
export const alternarLuzCiudad = (id) => { if (!tocadas.delete(id)) tocadas.add(id); };

const piezasCosa = (x, { luz = false, est = 'verano', z = 0 } = {}) => girarPiezas(
  EDIFICIOS[x.t].piezas({ c: COLORES_MUEBLE[x.c || 0], n: x.n || 1, luz, est }), EDIFICIOS[x.t], x, z,
);

// Una casilla de suelo: calle con acera donde no sigue, agua con orilla, plaza con baldosas.
function casillaSuelo(x, y, t, igual, plana) {
  const s = [];
  const lados = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => igual(x + a, y + b));
  const borde = (i, g) => [[x, y, 1, g], [x + 1 - g, y, g, 1], [x, y + 1 - g, 1, g], [x, y, g, 1]][i];
  if (t === 'via') {
    s.push(plana(x, y, 1, 1, '#7B777F'));
    lados.forEach((sigue, i) => { if (!sigue) s.push(plana(...borde(i, 0.12), '#D5CEC5')); });
    // Las esquinas de la acera, y la línea del centro hacia donde sigue la calle.
    [[0, 0], [0.88, 0], [0.88, 0.88], [0, 0.88]].forEach(([a, b]) => s.push(plana(x + a, y + b, 0.12, 0.12, '#D5CEC5')));
    const cruce = lados.filter(Boolean).length > 2;
    if (!cruce) lados.forEach((sigue, i) => { if (sigue) s.push(plana(...[[x + 0.47, y + 0.08, 0.06, 0.26], [x + 0.66, y + 0.47, 0.26, 0.06], [x + 0.47, y + 0.66, 0.06, 0.26], [x + 0.08, y + 0.47, 0.26, 0.06]][i], '#F7E4A3')); });
  } else if (t === 'agua') {
    s.push(plana(x, y, 1, 1, '#74BEDB'), plana(x + 0.2, y + 0.3, 0.28, 0.05, '#A6DAEC'), plana(x + 0.55, y + 0.68, 0.24, 0.05, '#A6DAEC'));
    lados.forEach((sigue, i) => { if (!sigue) s.push(plana(...borde(i, 0.09), '#E9DDBB')); });
  } else if (t === 'arena') {
    s.push(plana(x, y, 1, 1, '#EFDDAE'), plana(x + 0.2, y + 0.25, 0.08, 0.08, '#DDC78F'), plana(x + 0.65, y + 0.6, 0.08, 0.08, '#DDC78F'), plana(x + 0.4, y + 0.8, 0.06, 0.06, '#FFFFFF'));
  } else {
    [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]].forEach(([a, b], i) => s.push(plana(x + a, y + b, 0.5, 0.5, i % 3 ? '#E0D3C2' : '#EDE3D5')));
  }
  return s.join('');
}

// Vecinos que pasean: siempre los mismos en el mismo día.
function paseantes(lista, mapa, ocupadas) {
  const r = azar(`vecinos-${hoyISO()}`);
  const sitios = lista.filter((x) => ['via', 'plaza', 'arena'].includes(x.t)).filter((x) => { const k = `${x.x},${x.y}`; return !mapa.get(k)?.objeto && !mapa.get(k)?.edificio && !ocupadas.has(k); });
  const ROPAS = ['#C9707F', '#7FB0CC', '#8DB36A', '#E3B94F', '#A98BC0', '#E0956A']; const PIELES = ['#F2D3B3', '#E2B48C', '#B98058', '#8A5A3C']; const PELOS = ['#3B2A24', '#7A4F33', '#D9A441', '#B8B2AA'];
  return sitios.map((x) => [r(), r(), r(), r(), x]).sort((a, b) => a[0] - b[0]).slice(0, Math.min(12, Math.ceil(vecinos() / 5)))
    .map(([, a, b, k, s], i) => {
      const [x, y] = [s.x + (a < 0.5 ? 0.02 : 0.84), s.y + 0.15 + b * 0.6];
      const cajas = [caja(x, y, 0, 0.13, 0.1, 0.13, '#5C5F73'), caja(x - 0.01, y - 0.01, 0.13, 0.15, 0.12, 0.15, ROPAS[Math.floor(k * 6)]), caja(x + 0.01, y, 0.28, 0.11, 0.1, 0.1, PIELES[Math.floor(a * 97) % 4]), caja(x, y - 0.01, 0.38, 0.13, 0.12, 0.04, PELOS[Math.floor(b * 97) % 4])];
      return { ...envolver(cajas), cajas, clave: `vecino:${i}` };
    });
}

export function ciudadSVG({ giro = 0, elegida = '', etiqueta = '', girando = false } = {}) {
  const N = lado();
  const lista = cosas();
  const est = temporadaDe(hoyISO());
  const noche = esDeNoche('auto');
  const e = escena({ A, giro, centro: [N / 2, N / 2] });
  const { P } = e;
  const plana = (x, y, w, d, c, extra = '') => e.poligono([P(x, y, 0), P(x + w, y, 0), P(x + w, y + d, 0), P(x, y + d, 0)], c, extra);
  const mapa = plano(lista);
  const verde = noche ? sombra(TIERRA[est], 0.8) : TIERRA[est];

  // El terreno, a cuadros suaves
  let fondo = e.pintar(caja(-0.15, -0.15, -0.5, N + 0.3, N + 0.3, 0.5, '#A07C58')) + e.poligono([P(-0.15, -0.15, 0), P(N + 0.15, -0.15, 0), P(N + 0.15, N + 0.15, 0), P(-0.15, N + 0.15, 0)], verde);
  for (let i = 0; i < N; i += 1) for (let j = i % 2; j < N; j += 2) fondo += plana(i, j, 1, 1, sombra(verde, 1.04));
  lista.filter((x) => EDIFICIOS[x.t].capa === 'base' && x.x < N && x.y < N).forEach((x) => {
    fondo += `<g data-cosa="${x.t}:${x.id}">${casillaSuelo(x.x, x.y, x.t, (a, b) => mapa.get(`${a},${b}`)?.base?.t === x.t, plana)}</g>`;
  });

  const el = lista.find((x) => x.id === elegida);
  let cerco = '';
  if (el) { const [w, d] = mide(el); cerco = plana(el.x - 0.04, el.y - 0.04, w + 0.08, d + 0.08, 'rgba(255,255,255,.6)', ' stroke="#C2414F" stroke-width="2.5" stroke-dasharray="5 3"'); }

  const luzDe = (x) => (EDIFICIOS[x.t].toca === 'luz' ? noche !== tocadas.has(x.id) : noche);
  const puestas = lista.filter((x) => EDIFICIOS[x.t].piezas).map((x) => {
    const cajas = piezasCosa(x, { luz: luzDe(x), est });
    return { ...envolver(cajas), cajas, clave: `${x.t}:${x.id}` };
  });

  // Los dos monigotes, en la casilla libre más cercana a vuestra puerta
  const hogar = lista.find((x) => x.id === 'hogar');
  const giroHogar = [[1, 2.5], [-0.5, 1], [1, -0.5], [2.5, 1]][hogar.g];
  const libres = [];
  for (let i = 0; i < N; i += 1) for (let j = 0; j < N; j += 1) { const c = mapa.get(`${i},${j}`) || {}; if (!c.edificio && !c.objeto && c.base?.t !== 'agua') libres.push([i, j]); }
  libres.sort((a, b) => Math.hypot(a[0] + 0.5 - hogar.x - giroHogar[0], a[1] + 0.5 - hogar.y - giroHogar[1]) - Math.hypot(b[0] + 0.5 - hogar.x - giroHogar[0], b[1] + 0.5 - hogar.y - giroHogar[1]));
  const quienes = [['yo', miMonigote()], ...(hayNosotros() ? [['pareja', suMonigote()]] : [])];
  const gente = !libres.length ? [] : quienes.map(([id, m], i) => {
    const x0 = libres[0][0] + (quienes.length > 1 ? 0.12 + i * 0.44 : 0.35);
    const cajas = cubitosMonigote(m, { mascota: false, parpadea: !girando && !sinMovimiento() })
      .map((v) => ({ ...v, x: x0 + v.x * TAM, y: libres[0][1] + 0.4 + v.y * TAM, z: v.z * TAM, w: v.w * TAM, d: v.d * TAM, h: v.h * TAM }));
    return { ...envolver(cajas), cajas, clave: `${id}:0` };
  });
  const pasean = paseantes(lista, mapa, new Set(libres.slice(0, 1).map(([a, b]) => `${a},${b}`)));

  let brillo = '';
  lista.filter((x) => EDIFICIOS[x.t].brillo && luzDe(x)).forEach((x) => {
    const c = x.t === 'farola' ? piezasCosa(x)[2] : { ...centroDe(x), w: 0, d: 0 };
    const [px, py] = P(c.x + c.w / 2, c.y + c.d / 2, EDIFICIOS[x.t].brillo);
    brillo += `<circle cx="${px.toFixed(0)}" cy="${py.toFixed(0)}" r="${x.t === 'faro' ? 60 : 26}" fill="url(#ciudad-luz)" pointer-events="none"/>`;
  });

  // El marco deja sitio a lo más alto que haya, para que no se corte al girar.
  const alto = Math.max(1.6, ...puestas.map((x) => x.z + x.h));
  const cy = (N * A) / 2; const medio = (N * Math.SQRT2 * A) / 2;
  const [vx, vy] = [-medio * Math.SQRT2 - 12, cy - medio / Math.SQRT2 - 12];
  const arriba = Math.max(0, alto - N * 0.12) * A;
  const pinta = (x) => `<g data-cosa="${x.clave}">${e.ordenar(x.cajas).map(e.pintar).join('')}</g>`;
  return `<svg data-giro="${giro.toFixed(4)}" class="casa ciudad" viewBox="${vx.toFixed(0)} ${(vy - arriba).toFixed(0)} ${(-2 * vx).toFixed(0)} ${(medio * Math.SQRT2 + 40 + arriba).toFixed(0)}" role="img" aria-label="${etiqueta}">
    <defs><radialGradient id="ciudad-luz"><stop offset="0" stop-color="#FFD979" stop-opacity=".6"/><stop offset="1" stop-color="#FFD979" stop-opacity="0"/></radialGradient></defs>
    <g stroke="rgba(40,20,25,.1)" stroke-width=".4" stroke-linejoin="round">${fondo}${cerco}${e.ordenar([...puestas, ...gente, ...pasean]).map(pinta).join('')}</g>${brillo}</svg>`;
}

// El dibujito para la tienda.
export function iconoCiudad(t) {
  const e = escena({ A: 12 });
  const def = EDIFICIOS[t];
  const est = temporadaDe(hoyISO());
  let dentro;
  if (def.piezas) dentro = e.ordenar(piezasCosa({ t, x: 0, y: 0, g: 0, c: def.c }, { est })).map(e.pintar).join('');
  else dentro = casillaSuelo(0, 0, t, (a, b) => t !== 'via' || a === 0 || b === 9, (x, y, w, d, c) => e.poligono([e.P(x, y, 0), e.P(x + w, y, 0), e.P(x + w, y + d, 0), e.P(x, y + d, 0)], c));
  const { x0, y0, x1, y1 } = e.caja;
  return `<svg viewBox="${(x0 - 1).toFixed(1)} ${(y0 - 1).toFixed(1)} ${(x1 - x0 + 2).toFixed(1)} ${(y1 - y0 + 2).toFixed(1)}" width="46" height="46" aria-hidden="true">${dentro}</svg>`;
}
