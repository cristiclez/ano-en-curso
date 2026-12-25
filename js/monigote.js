// EL MONIGOTE · un muñeco de cubitos que cada uno diseña a su gusto. Se puede girar.
//   datos().juegos.monigote  = { piel, color, pelo… } (OPCIONES_MONIGOTE); con pareja, también en parejas/{id}.monigotes
//   datos().juegos.conjuntos = [ { id, m } ]  looks guardados (privados)
// Aquí, lo que se puede elegir y el SVG. Las cajas que lo dibujan (medidas, caras, peinados…), en js/monigote-piezas.js.

import { datos, cambiar, nuevoId } from './store.js';
import { hoyISO } from './fechas.js';
import { hayNosotros, monigotes, guardarMonigoteCompartido } from './nosotros.js';
import { escena } from './cubos.js';
import { piezasMonigote, ROPA } from './monigote-piezas.js';

export { ROPA };

const COMPLEMENTOS = ['suyo', '#7A2638', '#D9466A', '#E9C46A', '#9DBF5E', '#4A6A8F', '#B88FC4', '#2A2124', '#F7F3EE'];
export const OPCIONES_MONIGOTE = {
  pose: ['normal', 'saluda', 'arriba', 'jarras', 'sentada', 'baila', 'corazon', 'mano'],
  piel: ['#FBE8D8', '#F6DCC5', '#E8B993', '#D9A077', '#C68B62', '#A66E48', '#8D5A3B', '#5E3A26'],
  color: ['rosa', 'azul', 'verde', 'amarillo', 'lila', 'melocoton'],
  pelo: ['corto', 'puntas', 'tupe', 'flequillo', 'bob', 'media', 'largo', 'rizos', 'afro', 'coleta', 'coletas', 'trenzas', 'mono', 'monitos', 'cresta', 'ninguno'],
  colorPelo: ['#5A3B2B', '#2A2124', '#D9B45A', '#B5562F', '#9C9C9C', '#EDE8E0', '#E58FB0', '#6FA0D8', '#9B7FCB'],
  cara: ['sonrisa', 'risa', 'guino', 'lengua', 'enamorada', 'timida', 'tranquila', 'sorpresa', 'pensando', 'dormida', 'triste', 'enfadada'],
  ojos: ['redondos', 'grandes', 'puntitos', 'pestanas'],
  colorOjos: ['#2A2124', '#8A5A35', '#3E86BF', '#5B9A5B', '#8A6BB1', '#7D8790'],
  cejas: ['nada', 'finas', 'gruesas'],
  mejillas: ['nada', 'coloretes', 'pecas', 'las-dos'],
  barba: ['nada', 'bigote', 'perilla', 'barba'],
  prenda: ['camiseta', 'tirantes', 'camisa', 'jersey', 'sudadera', 'chaqueta', 'abrigo', 'peto', 'vestido'],
  estampado: ['liso', 'rayas', 'lunares', 'cuadros', 'corazon', 'estrella'],
  colorDibujo: ['claro', '#7A2638', '#D9466A', '#E9C46A', '#4A6A8F', '#2A2124'],
  abajo: ['pantalon', 'corto', 'falda', 'falda-larga', 'campana'],
  colorAbajo: ['igual', '#4A6A8F', '#2A2124', '#F4F0EA', '#8A6B4F', '#7A2638', '#9DBF5E'],
  zapatos: ['ninguno', '#2A2124', '#F4F0EA', '#7A2638', '#6FA9C6', '#E9C46A'],
  calzado: ['zapatos', 'botas', 'zapatillas'],
  altura: ['bajo', 'medio', 'alto'],
  // Los complementos van por sitios: se pueden llevar varios a la vez.
  cabeza: ['nada', 'gorro', 'gorra', 'boina', 'sombrero', 'chistera', 'corona', 'corona-flores', 'flor', 'lazo', 'orejas', 'auriculares'],
  colorCabeza: COMPLEMENTOS,
  gafas: ['nada', 'gafas', 'sol', 'corazones', 'parche'],
  pendientes: ['nada', 'oro', 'plata', 'perlas', 'corazones'],
  cuello: ['nada', 'bufanda', 'panuelo', 'pajarita', 'corbata', 'collar'],
  colorCuello: COMPLEMENTOS,
  espalda: ['nada', 'mochila', 'capa', 'alas', 'mariposa'],
  colorEspalda: COMPLEMENTOS,
  mano: ['nada', 'globo', 'helado', 'cafe', 'ramo', 'libro', 'paraguas', 'varita', 'camara', 'guitarra'],
  mascota: ['nada', 'gato', 'perro', 'pollito', 'conejo', 'zorro', 'tortuga', 'pinguino', 'panda', 'rana', 'unicornio', 'dragon'],
  temporada: ['si', 'no'],
};
export const MONIGOTE_POR_DEFECTO = {
  pose: 'normal', piel: '#F6DCC5', color: 'rosa', pelo: 'largo', colorPelo: '#5A3B2B', cara: 'sonrisa',
  ojos: 'redondos', colorOjos: '#2A2124', cejas: 'nada', mejillas: 'nada', barba: 'nada', prenda: 'camiseta', estampado: 'liso', colorDibujo: 'claro',
  abajo: 'pantalon', zapatos: 'ninguno', mascota: 'nada', temporada: 'si',
  colorAbajo: 'igual', calzado: 'zapatos', altura: 'medio', mano: 'nada',
  cabeza: 'nada', colorCabeza: 'suyo', gafas: 'nada', pendientes: 'nada', cuello: 'nada', colorCuello: 'suyo', espalda: 'nada', colorEspalda: 'suyo',
};
// En estas también vale cualquier color ('#rrggbb').
export const COLOR_LIBRE = ['piel', 'color', 'colorPelo', 'colorOjos', 'colorDibujo', 'colorAbajo', 'zapatos', 'colorCabeza', 'colorCuello', 'colorEspalda'];
const ES_COLOR = /^#[0-9a-f]{6}$/i;
// Antes solo había un «accesorio»: en qué sitio va ahora cada uno.
const ACCESORIO_VIEJO = {
  gafas: ['gafas', 'gafas'], 'gafas-sol': ['gafas', 'sol'], gorro: ['cabeza', 'gorro'], flor: ['cabeza', 'flor'], 'corona-flores': ['cabeza', 'corona-flores'],
  auriculares: ['cabeza', 'auriculares'], lazo: ['cabeza', 'lazo'], sombrero: ['cabeza', 'sombrero'], pajarita: ['cuello', 'pajarita'], bufanda: ['cuello', 'bufanda'],
  pendientes: ['pendientes', 'oro'], mochila: ['espalda', 'mochila'], capa: ['espalda', 'capa'],
};
// Solo valores de las listas cerradas (o un color, donde se puede elegir libre); lo demás, por defecto.
export function monigoteValido(guardado) {
  const viejo = Object.hasOwn(ACCESORIO_VIEJO, guardado?.accesorio ?? '') && ACCESORIO_VIEJO[guardado.accesorio];
  const m = viejo && guardado[viejo[0]] === undefined ? { ...guardado, [viejo[0]]: viejo[1] } : guardado;
  const x = {};
  for (const [k, lista] of Object.entries(OPCIONES_MONIGOTE)) x[k] = lista.includes(m?.[k]) || (COLOR_LIBRE.includes(k) && ES_COLOR.test(m?.[k])) ? m[k] : MONIGOTE_POR_DEFECTO[k];
  return x;
}

export const miMonigote = () => monigoteValido(datos().juegos?.monigote);
export const suMonigote = () => {
  const otro = datos().pareja?.uid;
  return monigoteValido({ color: 'azul', pelo: 'corto', ...(otro ? monigotes()[otro] || {} : {}) });
};

export function guardarMonigote(sinRevisar) {
  const m = monigoteValido(sinRevisar);
  cambiar((d) => { d.juegos ||= {}; d.juegos.monigote = m; });
  if (hayNosotros()) guardarMonigoteCompartido(m);
}

// ---------- Conjuntos guardados: [{ id, m }] en datos().juegos.conjuntos ----------
export const MAX_CONJUNTOS = 8;
export const conjuntos = () => datos().juegos?.conjuntos || [];
export const guardarConjunto = (m) => cambiar((d) => {
  d.juegos ||= {};
  d.juegos.conjuntos = [...(d.juegos.conjuntos || []), { id: nuevoId(), m: monigoteValido(m) }].slice(-MAX_CONJUNTOS);
});
export const borrarConjunto = (id) => cambiar((d) => { d.juegos.conjuntos = (d.juegos.conjuntos || []).filter((x) => x.id !== id); });

// ---------- Dibujo ----------

const CENTRO = [1.5, 1];                   // el centro del cuerpo, sobre el que gira

// La estación del año (hemisferio norte) de un día 'AAAA-MM-DD'.
export function temporadaDe(iso = hoyISO()) {
  const mes = Number(iso.slice(5, 7));
  if (mes === 12 || mes <= 2) return 'invierno';
  if (mes <= 5) return 'primavera';
  if (mes <= 8) return 'verano';
  return 'otono';
}

// Las cajas del monigote. opciones: corona, soloCabeza, mascota, expresion, parpadea, brazos, quieta (js/monigote-piezas.js) y fecha.
export function cubitosMonigote(m, { fecha = hoyISO(), ...opciones } = {}) {
  const x = monigoteValido(m);
  return piezasMonigote(x, { ...opciones, temporada: x.temporada === 'si' ? temporadaDe(fecha) : '' });
}

// Hacia dónde es «a la derecha de quien mira», en el suelo de una escena (cubos.js) → [x, y] de largo 1.
export const alLado = ({ mira }) => { const largo = Math.hypot(mira[0], mira[1]); return [mira[1] / largo, -mira[0] / largo]; };
// El monigote colocado en una escena: de pie en (x, y, z) y con cubitos de ese tamaño.
export function monigoteEn(m, [px, py, pz], cubito, opciones = {}) {
  return cubitosMonigote(m, { mascota: false, ...opciones }).map((v) => ({
    ...v, x: px + (v.x - CENTRO[0]) * cubito, y: py + (v.y - CENTRO[1]) * cubito, z: pz + v.z * cubito, w: v.w * cubito, d: v.d * cubito, h: v.h * cubito,
  }));
}

export const sinMovimiento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const DE_CARA = -0.42;             // un poco girado hacia quien mira, para que se le vea bien la cara
const TRAZO = 'stroke="rgba(40,20,25,.16)" stroke-width=".35" stroke-linejoin="round"';
const postura = (grados) => (grados > 110 ? 'arriba' : grados >= 70 ? 'lado' : grados >= 30 ? 'dada' : 'abajo');

// SVG del monigote suelto. tam = alto en px.
// anim: 'nada' | 'parpadea' | 'salta' | 'celebra' (salta con los brazos arriba y se ríe).
// giro: en radianes (0 = en esquina, como el río y la casa; −Math.PI / 4 = de frente del todo).
// fijo: el mismo encuadre para cualquier giro (para que no cambie de tamaño al girarlo) y para que se note la altura.
// brazos: { izq, der } grados que levanta el brazo que se ve a cada lado, quieto (para los gestos, js/gestos.js).
// expresion: cambia la cara solo esta vez ('risa', 'sorpresa'…).
export function monigoteSVG(m, {
  tam = 60, corona = false, soloCabeza = false, titulo = '', anim = 'nada', expresion = '', mascota = true, giro = DE_CARA, fijo = false, brazos = null,
} = {}) {
  const movimiento = sinMovimiento() ? 'nada' : anim;
  const { P, caja, pintar, ordenar } = escena({ A: 10, giro, centro: CENTRO });
  let cada = anim === 'celebra' ? { i: 'arriba', d: 'arriba' } : null;
  if (brazos) {
    const dAlaDerecha = Math.cos(giro) >= Math.sin(giro); // el brazo x+ se ve a la derecha
    cada = { i: postura(dAlaDerecha ? brazos.izq : brazos.der), d: postura(dAlaDerecha ? brazos.der : brazos.izq) };
  }
  const cubitos = cubitosMonigote(m, {
    corona, soloCabeza, mascota, expresion: expresion || (anim === 'celebra' ? 'risa' : ''), parpadea: movimiento !== 'nada', brazos: cada,
  });
  if (soloCabeza) cubitos.forEach((v) => { v.z -= 3.6; });
  const dentro = ordenar(cubitos).map(pintar).join('');
  // Sombra en el suelo, para que no flote.
  let suelo = '';
  if (!soloCabeza) {
    const [cx, cy] = P(1.5, 1, 0);
    suelo = `<ellipse cx="${cx.toFixed(1)}" cy="${(cy + 1).toFixed(1)}" rx="25" ry="11" fill="rgba(40,20,25,.13)"/>`;
    P(1.5 - 2.2, 1 + 2.2, 0); P(1.5 + 2.2, 1 - 2.2, 0);
  }
  const salto = movimiento === 'salta' || movimiento === 'celebra'
    ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -14;0 0" keyTimes="0;.45;1" dur=".6s" repeatCount="${movimiento === 'salta' ? 3 : 5}"/>` : '';
  if (fijo) {
    const radio = Math.max(3.4, ...cubitos.flatMap((v) => [v.x, v.x + v.w].flatMap((a) => [v.y, v.y + v.d].map((b) => Math.hypot(a - 1.5, b - 1))))) * 10 * Math.SQRT2;
    const cima = Math.max(8.4, ...cubitos.map((v) => v.z + v.h)) * 10;
    Object.assign(caja, { x0: 5 - radio, x1: 5 + radio, y0: 12.5 - cima - 18, y1: 12.5 + Math.min(radio / 2, 34) });
  }
  const w = caja.x1 - caja.x0 + 2; const h = caja.y1 - caja.y0 + 2 + (salto ? 14 : 0);
  const y0 = caja.y0 - 1 - (salto ? 14 : 0);
  const etiqueta = titulo ? `role="img" aria-label="${titulo}"` : 'aria-hidden="true"';
  return `<svg class="monigote" viewBox="${(caja.x0 - 1).toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${(h + 4).toFixed(1)}" width="${Math.round((tam * w) / (h + 4))}" height="${tam}" ${etiqueta}>${suelo}<g ${TRAZO}>${dentro}${salto}</g></svg>`;
}

// Los dos cogidos de la mano, en un solo dibujo, casi de frente.
const SEPARADOS = 5.3;
export function deLaManoSVG(uno, otro, { tam = 190, giro = -Math.PI / 5 } = {}) {
  const e = escena({ A: 10, giro, centro: [CENTRO[0] + SEPARADOS / 2, CENTRO[1]] });
  const cajas = [
    ...cubitosMonigote({ ...uno, mano: 'nada' }, { mascota: false, brazos: { i: 'abajo', d: 'dada' } }),
    ...cubitosMonigote(otro, { mascota: false, brazos: { i: 'dada', d: 'abajo' } }).map((v) => ({ ...v, x: v.x + SEPARADOS })),
  ];
  const dentro = e.ordenar(cajas).map(e.pintar).join('');
  const suelo = [0, SEPARADOS].map((d) => { const [cx, cy] = e.P(CENTRO[0] + d, CENTRO[1], 0); return `<ellipse cx="${cx.toFixed(1)}" cy="${(cy + 1).toFixed(1)}" rx="25" ry="11" fill="rgba(40,20,25,.13)"/>`; }).join('');
  const { caja } = e;
  const [w, h] = [caja.x1 - caja.x0 + 4, caja.y1 - caja.y0 + 14];
  return `<svg class="monigote" viewBox="${(caja.x0 - 2).toFixed(1)} ${(caja.y0 - 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" width="${Math.round((tam * w) / h)}" height="${tam}" aria-hidden="true">${suelo}<g ${TRAZO}>${dentro}</g></svg>`;
}
