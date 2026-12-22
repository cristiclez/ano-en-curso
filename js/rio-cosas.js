// COSAS PARA EL RÍO · lo que se coloca con el dedo en «Decorar el río» (js/rio.js).
// COSAS[tipo] = { nombre, donde: 'tierra' | 'agua', w, d (lo que ocupa), piezas(p, estacion, luz) → cajas desde (0, 0, 0) }
//   p: colores del paisaje; luz: true si está encendida (de noche, o al tocarla).
// Para añadir una: aquí, su nombre en los diccionarios y, si hace algo al tocarla, en js/rio-vivo.js.

import { escena, sombra } from './cubos.js';

export const caja = (x, y, z, w, d, h, c, marcas = [], oculta = null) => ({ x, y, z, w, d, h, c, marcas, oculta });
export const cubo = (x, y, z, s, c, marcas) => caja(x, y, z, s, s, s, c, marcas);
const LADOS = ['f', 't', 'd', 'i'];
const porLados = (m) => LADOS.map((cara) => ({ cara, ...m }));
const OJO = '#2A2124';

function animal(cuerpo, cabeza, extra = []) {
  return [caja(0.05, 0, 0.2, 0.5, 0.8, 0.45, cuerpo), caja(0.12, 0.72, 0.4, 0.36, 0.34, 0.36, cabeza, [
    { u0: 0.15, u1: 0.32, v0: 0.5, v1: 0.72, fill: OJO }, { u0: 0.68, u1: 0.85, v0: 0.5, v1: 0.72, fill: OJO },
  ]), ...[[0.08, 0.08], [0.38, 0.08], [0.08, 0.56], [0.38, 0.56]].map(([x, y]) => caja(x, y, 0, 0.13, 0.13, 0.2, sombra(cabeza, 0.85))), ...extra];
}
const pato = (c, pico, cuello = 0) => [
  caja(0, 0.15, 0, 0.5, 0.85, 0.38, c), caja(0.08, 0, 0.14, 0.34, 0.16, 0.24, c),
  ...(cuello ? [caja(0.16, 0.78, 0.38, 0.18, 0.18, cuello, c)] : []),
  caja(0.07, 0.66, 0.38 + cuello, 0.36, 0.36, 0.34, cuello ? c : '#4F8A5B', [{ cara: 'd', u0: 0.3, u1: 0.55, v0: 0.5, v1: 0.75, fill: OJO }, { cara: 'i', u0: 0.45, u1: 0.7, v0: 0.5, v1: 0.75, fill: OJO }]),
  caja(0.15, 1.02, 0.46 + cuello, 0.2, 0.18, 0.1, pico),
];

export const COSAS = {
  arbol: { nombre: 'Árbol', donde: 'tierra', w: 1, d: 1, piezas: (p, e) => [caja(0.35, 0.35, 0, 0.3, 0.3, 0.9, p.arbol), cubo(0, 0, 0.9, 1, e === 'invierno' ? '#F4F6F8' : p.copa), cubo(0.2, 0.2, 1.9, 0.6, sombra(e === 'invierno' ? '#F4F6F8' : p.copa, 1.06))] },
  pino: { nombre: 'Pino', donde: 'tierra', w: 1.2, d: 1.2, piezas: (p, e) => {
    const nieve = e === 'invierno' ? porLados({ u0: 0, u1: 1, v0: 0.72, v1: 1, fill: '#F4F6F8' }) : [];
    return [caja(0.45, 0.45, 0, 0.3, 0.3, 0.6, '#7A5B42'), caja(0, 0, 0.6, 1.2, 1.2, 0.8, '#3F7A50', nieve), caja(0.2, 0.2, 1.4, 0.8, 0.8, 0.7, '#46865A', nieve), caja(0.38, 0.38, 2.1, 0.44, 0.44, 0.6, '#4F9264', nieve)];
  } },
  palmera: { nombre: 'Palmera', donde: 'tierra', w: 1.4, d: 1.4, piezas: () => [caja(0.55, 0.55, 0, 0.3, 0.3, 1, '#A9835B'), caja(0.6, 0.6, 1, 0.26, 0.26, 1, '#B8916A'), caja(0.5, 0.5, 2, 0.4, 0.4, 0.2, '#5FA04E'), caja(-0.2, 0.5, 2.1, 0.7, 0.35, 0.14, '#6DB35A'), caja(0.9, 0.5, 2.1, 0.7, 0.35, 0.14, '#6DB35A'), caja(0.52, -0.2, 2.1, 0.35, 0.7, 0.14, '#5FA04E'), caja(0.52, 0.9, 2.1, 0.35, 0.7, 0.14, '#5FA04E'), cubo(0.85, 0.85, 1.8, 0.22, '#7A5B42')] },
  arbusto: { nombre: 'Arbusto', donde: 'tierra', w: 0.9, d: 0.8, piezas: () => [caja(0, 0, 0, 0.9, 0.8, 0.45, '#6BA053'), caja(0.15, 0.15, 0.45, 0.55, 0.5, 0.25, '#79B05F'), cubo(0.68, 0.5, 0.45, 0.13, '#D9466A'), cubo(0.02, 0.1, 0.45, 0.13, '#D9466A')] },
  flores: { nombre: 'Flores', donde: 'tierra', w: 0.7, d: 0.7, piezas: () => [[0, 0, '#E59AAE', 0.35], [0.42, 0.08, '#E9C46A', 0.25], [0.12, 0.42, '#B88FC4', 0.28], [0.45, 0.45, '#D9466A', 0.38]].flatMap(([x, y, col, h]) => [caja(x + 0.09, y + 0.09, 0, 0.08, 0.08, h, '#5E8A45'), cubo(x, y, h, 0.25, col)]) },
  seta: { nombre: 'Seta', donde: 'tierra', w: 0.6, d: 0.6, piezas: () => [caja(0.18, 0.18, 0, 0.24, 0.24, 0.4, '#F4EDE2'), caja(0, 0, 0.4, 0.6, 0.6, 0.28, '#C9505F', porLados({ u0: 0.35, u1: 0.65, v0: 0.3, v1: 0.75, fill: '#FFFFFF' })), caja(0.12, 0.12, 0.68, 0.36, 0.36, 0.12, '#D56472')] },
  roca: { nombre: 'Roca', donde: 'tierra', w: 0.9, d: 0.8, piezas: (p) => [caja(0, 0, 0, 0.7, 0.8, 0.45, p.piedra), caja(0.15, 0.15, 0.45, 0.4, 0.4, 0.22, sombra(p.piedra, 1.05)), caja(0.7, 0.3, 0, 0.25, 0.35, 0.25, sombra(p.piedra, 0.93))] },
  banco: { nombre: 'Banco', donde: 'tierra', w: 1.4, d: 0.6, piezas: () => [...[0.1, 1.15].flatMap((x) => [caja(x, 0.08, 0, 0.12, 0.45, 0.32, '#5C5358')]), caja(0, 0.05, 0.32, 1.4, 0.5, 0.1, '#B07A4F'), caja(0, 0, 0.55, 1.4, 0.1, 0.16, '#B07A4F'), caja(0, 0, 0.78, 1.4, 0.1, 0.14, '#C08A5C')] },
  farola: { nombre: 'Farola', donde: 'tierra', w: 0.4, d: 0.4, piezas: (p, e, luz) => [caja(0.05, 0.05, 0, 0.3, 0.3, 0.14, '#4A4347'), caja(0.14, 0.14, 0.14, 0.12, 0.12, 1.5, '#5C5358'), cubo(0.03, 0.03, 1.64, 0.34, luz ? '#FFE08A' : '#E8E2D6'), caja(-0.02, -0.02, 1.98, 0.44, 0.44, 0.09, '#4A4347')] },
  hoguera: { nombre: 'Hoguera', donde: 'tierra', w: 0.9, d: 0.9, piezas: (p, e, luz) => [
    ...[[0, 0.3], [0.65, 0.3], [0.3, 0], [0.3, 0.65]].map(([x, y]) => caja(x, y, 0, 0.26, 0.26, 0.16, '#9A948A')),
    caja(0.15, 0.38, 0.02, 0.6, 0.14, 0.14, '#7A5B42'), caja(0.38, 0.15, 0.1, 0.14, 0.6, 0.14, '#8A6B4F'),
    ...(luz ? [caja(0.27, 0.27, 0.22, 0.36, 0.36, 0.3, '#E5642E'), caja(0.34, 0.34, 0.52, 0.22, 0.22, 0.26, '#F2A33A'), cubo(0.4, 0.4, 0.78, 0.12, '#FFE08A')] : []),
  ] },
  tienda: { nombre: 'Tienda de campaña', donde: 'tierra', w: 1.6, d: 1.8, piezas: (p, e, luz) => [0, 1, 2, 3, 4].map((i) => caja(i * 0.16, 0, i * 0.26, 1.6 - i * 0.32, 1.8, 0.26, i % 2 ? '#E9A24C' : '#DE8F3A', [{ cara: 'f', u0: 0.32, u1: 0.68, v0: 0, v1: i < 3 ? 1 : 0, fill: luz ? '#FFE08A' : '#5A3B2B' }])) },
  picnic: { nombre: 'Pícnic', donde: 'tierra', w: 1.4, d: 1.4, piezas: () => [caja(0, 0, 0, 1.4, 1.4, 0.05, '#F7F3EE'), ...[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].filter((j) => (i + j) % 2).map((j) => caja(i * 0.35, j * 0.35, 0.05, 0.35, 0.35, 0.01, '#D9566A'))), caja(0.15, 0.2, 0.06, 0.55, 0.38, 0.3, '#B98A55'), caja(0.15, 0.36, 0.36, 0.55, 0.06, 0.2, '#A3753F'), cubo(0.9, 0.85, 0.06, 0.2, '#C9333F'), caja(0.95, 0.35, 0.06, 0.12, 0.12, 0.34, '#4F8A5B')] },
  valla: { nombre: 'Valla', donde: 'tierra', w: 1.5, d: 0.2, piezas: () => [caja(0, 0.06, 0.2, 1.5, 0.08, 0.1, '#EADFCB'), caja(0, 0.06, 0.46, 1.5, 0.08, 0.1, '#EADFCB'), ...[0.05, 0.47, 0.89, 1.31].map((x) => caja(x, 0.02, 0, 0.16, 0.16, 0.7, '#F7F0E2'))] },
  nieve: { nombre: 'Muñeco de nieve', donde: 'tierra', w: 0.9, d: 0.9, piezas: () => [caja(0, 0, 0, 0.9, 0.9, 0.7, '#F4F6F8'), caja(0.13, 0.13, 0.7, 0.64, 0.64, 0.55, '#FFFFFF', [{ u0: 0.42, u1: 0.58, v0: 0.5, v1: 0.75, fill: OJO }]), caja(0.1, 0.1, 1.25, 0.7, 0.7, 0.14, '#C2414F'), caja(0.2, 0.2, 1.39, 0.5, 0.5, 0.45, '#FFFFFF', [{ u0: 0.16, u1: 0.34, v0: 0.5, v1: 0.72, fill: OJO }, { u0: 0.66, u1: 0.84, v0: 0.5, v1: 0.72, fill: OJO }]), caja(0.4, 0.7, 1.5, 0.1, 0.28, 0.1, '#E58A3A'), caja(0.15, 0.15, 1.84, 0.6, 0.6, 0.07, '#3A3236'), caja(0.25, 0.25, 1.91, 0.4, 0.4, 0.3, '#3A3236')] },
  oveja: { nombre: 'Oveja', donde: 'tierra', w: 0.6, d: 1.1, piezas: () => animal('#F7F3EE', '#5C5358', [caja(0.12, 0.62, 0.68, 0.36, 0.3, 0.14, '#FFFFFF')]) },
  conejo: { nombre: 'Conejo', donde: 'tierra', w: 0.6, d: 1.1, piezas: () => animal('#D8C3A8', '#E4D3BC', [caja(0.15, 0.8, 0.76, 0.1, 0.12, 0.34, '#E4D3BC'), caja(0.35, 0.8, 0.76, 0.1, 0.12, 0.34, '#E4D3BC'), cubo(0.22, -0.12, 0.4, 0.16, '#FFFFFF')]) },
  vaca: { nombre: 'Vaca', donde: 'tierra', w: 0.6, d: 1.1, piezas: () => animal('#F7F3EE', '#F7F3EE', [caja(0.04, 0.2, 0.3, 0.52, 0.28, 0.36, '#4A3A34'), caja(0.17, 1.06, 0.4, 0.26, 0.06, 0.14, '#E9A6B4'), cubo(0.06, 0.8, 0.76, 0.1, '#E9DFA6'), cubo(0.44, 0.8, 0.76, 0.1, '#E9DFA6')]) },
  pato: { nombre: 'Pato', donde: 'agua', w: 0.5, d: 1.2, piezas: () => pato('#B08A66', '#E5A33A') },
  cisne: { nombre: 'Cisne', donde: 'agua', w: 0.5, d: 1.2, piezas: () => pato('#FFFFFF', '#E5733A', 0.45) },
  nenufar: { nombre: 'Nenúfar', donde: 'agua', w: 0.7, d: 0.7, piezas: () => [caja(0, 0, 0, 0.7, 0.7, 0.06, '#6FA65A'), caja(0.2, 0.2, 0.06, 0.3, 0.3, 0.14, '#F3A6BC'), cubo(0.29, 0.29, 0.2, 0.12, '#F7E4A3')] },
  flotador: { nombre: 'Flotador', donde: 'agua', w: 0.9, d: 0.9, piezas: () => [[0, 0, 0.9, 0.25], [0, 0.65, 0.9, 0.25], [0, 0.25, 0.25, 0.4], [0.65, 0.25, 0.25, 0.4]].map(([x, y, w, d], i) => caja(x, y, 0, w, d, 0.2, i < 2 ? '#E5566A' : '#FFFFFF')) },
  barquito: { nombre: 'Barquito de papel', donde: 'agua', w: 0.6, d: 1.1, piezas: () => [caja(0.1, 0.1, 0, 0.4, 0.9, 0.16, '#E8EEF4'), caja(0, 0, 0.16, 0.6, 1.1, 0.14, '#FFFFFF'), caja(0.24, 0.25, 0.3, 0.12, 0.6, 0.2, '#F4F7FA'), caja(0.24, 0.38, 0.5, 0.12, 0.34, 0.2, '#FFFFFF')] },
};

// Un cuarto de vuelta por cada g, dentro de lo que ocupa.
const CARA_GIRADA = { f: 'i', i: 't', t: 'd', d: 'f', a: 'a' };
export const medidas = ({ t, g = 0 }) => (g % 2 ? [COSAS[t].d, COSAS[t].w] : [COSAS[t].w, COSAS[t].d]);
export const piezasDe = (cosa, z, p, estacion, luz) => girarPiezas(COSAS[cosa.t].piezas(p, estacion, luz), COSAS[cosa.t], cosa, z);
// Gira las cajas de una cosa g cuartos de vuelta y las lleva a su sitio (también para los muebles, js/casa.js).
export function girarPiezas(cajas, def, cosa, z) {
  let { w, d } = def;
  for (let i = 0; i < (cosa.g || 0) % 4; i += 1) {
    const fondo = d;
    cajas = cajas.map((b) => ({ ...b, x: fondo - b.y - b.d, y: b.x, w: b.d, d: b.w, marcas: b.marcas.map((m) => ({ ...m, cara: CARA_GIRADA[m.cara || 'f'] })) }));
    [w, d] = [d, w];
  }
  return cajas.map((b) => ({ ...b, x: b.x + cosa.x, y: b.y + cosa.y, z: b.z + z }));
}

// El dibujito para el botón.
export function iconoCosa(tipo, p, estacion) {
  const e = escena({ A: 12 });
  const dentro = e.ordenar(piezasDe({ t: tipo, x: 0, y: 0 }, 0, p, estacion, true)).map(e.pintar).join('');
  const { x0, y0, x1, y1 } = e.caja;
  return `<svg viewBox="${(x0 - 1).toFixed(1)} ${(y0 - 1).toFixed(1)} ${(x1 - x0 + 2).toFixed(1)} ${(y1 - y0 + 2).toFixed(1)}" width="38" height="38" aria-hidden="true">${dentro}</svg>`;
}
