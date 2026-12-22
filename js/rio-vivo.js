// EL RÍO VIVO · lo que pasa al tocar cada cosa del río: el monigote baila, los patos hacen cuac,
// los árboles sueltan hojas, las luces se encienden… Solo es para jugar: no guarda nada.
//   tocarRio(svg, clientX, clientY) → true si hay que volver a dibujar (se ha encendido o apagado una luz)

import { t } from './i18n.js';
import { puntoEnRio, alternarLuz, temporadaDelRio } from './rio.js';
import { sinMovimiento } from './monigote.js';

const NS = 'http://www.w3.org/2000/svg';
const crear = (tipo, atributos) => { const el = document.createElementNS(NS, tipo); Object.entries(atributos).forEach(([k, v]) => el.setAttribute(k, v)); return el; };

// Cuánto hay que agrandar lo que sale para que se lea igual aunque el río se vea pequeño (en el móvil).
const escala = (svg) => Math.max(1, Math.min(2.4, 1 / (svg.getScreenCTM()?.a || 1)));

// Algo que sale, sube y se desvanece: un emoji o una palabra.
export function soltar(svg, x, y, texto, { dx = 0, dy = -46, espera = 0, tam = 17, dura = 1300 } = {}) {
  const f = escala(svg);
  tam *= f; dx *= f; dy *= f;
  const el = crear('text', { x, y, 'font-size': tam, 'text-anchor': 'middle', class: 'rio__sale' });
  el.textContent = texto;
  svg.append(el);
  if (sinMovimiento()) { setTimeout(() => el.remove(), 1500); return; }
  el.animate([{ transform: 'translate(0,0)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 0 }], { duration: dura, delay: espera, easing: 'ease-out', fill: 'both' })
    .finished.then(() => el.remove(), () => el.remove());
}
export const lluvia = (svg, x, y, signos) => signos.forEach((s, i) => soltar(svg, x + (i - (signos.length - 1) / 2) * 13 * escala(svg), y, s, { dx: (i % 2 ? 1 : -1) * 10, espera: i * 110 }));

const MOVIMIENTOS = {
  baila: [[0, 0, 1], [-10, -9, 1], [0, 0, 1], [10, -9, 1], [0, 0, 1], [-10, -9, 1], [0, 0, 1], [10, -9, 1], [0, 0, 1]],
  salta: [[0, 0, 1], [0, 2, 0.9], [0, -16, 1.05], [0, 0, 0.94], [0, -7, 1], [0, 0, 1]],
  tiembla: [[0, 0, 1], [4, 0, 1], [-4, 0, 1], [3, 0, 1], [-3, 0, 1], [0, 0, 1]],
  mece: [[0, 0, 1], [7, 0, 1], [-6, 0, 1], [4, 0, 1], [0, 0, 1]],
};
export function mover(el, cual, dura) {
  if (sinMovimiento()) return;
  el.getAnimations().forEach((a) => a.cancel());
  el.style.transformBox = 'fill-box';
  el.style.transformOrigin = '50% 100%';
  el.animate(MOVIMIENTOS[cual].map(([giro, y, alto]) => ({ transform: `translate(0,${y}px) rotate(${giro}deg) scale(1,${alto})` })), { duration: dura, easing: 'ease-in-out' });
}

function onda(svg, x, y) {
  if (sinMovimiento()) return;
  [0, 220].forEach((espera) => {
    const el = crear('ellipse', { cx: x, cy: y, rx: 14, ry: 7, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 1.5 });
    el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
    svg.append(el);
    el.animate([{ transform: 'scale(.2)', opacity: 0.9 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 900, delay: espera, fill: 'both' }).finished.then(() => el.remove(), () => el.remove());
  });
}
// Un pez salta donde tocas el agua.
function pez(svg, x, y) {
  onda(svg, x, y);
  if (sinMovimiento()) return;
  const el = crear('text', { x, y, 'font-size': 17 * escala(svg), 'text-anchor': 'middle' });
  el.textContent = '🐟';
  el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
  svg.append(el);
  el.animate([
    { transform: 'translate(14px,4px) rotate(50deg)', opacity: 0 }, { transform: 'translate(8px,-20px) rotate(30deg)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-2px,-28px) rotate(0deg)', opacity: 1, offset: 0.5 }, { transform: 'translate(-14px,-14px) rotate(-40deg)', opacity: 1, offset: 0.8 },
    { transform: 'translate(-20px,4px) rotate(-60deg)', opacity: 0 },
  ], { duration: 900 }).finished.then(() => { el.remove(); onda(svg, x - 20, y + 2); }, () => el.remove());
}

const HOJAS = { invierno: ['❄️', '❄️', '❄️'], primavera: ['🌸', '🌸', '🌸'], verano: ['🍃', '🐦', '🍃'], otono: ['🍂', '🍁', '🍂'] };
const CON_LUZ = ['casa', 'farola', 'hoguera', 'tienda'];

// La cosa que hay bajo el dedo o, si no hay, la más cercana a menos de 16 px (en el móvil salen pequeñas).
// Las piedras solo valen si se tocan de lleno: son grandes y se llevarían lo de al lado.
export function cosaCerca(svg, x, y, vale = () => true) {
  const en = (a, b) => { const el = document.elementFromPoint(a, b)?.closest?.('[data-cosa]'); return el && svg.contains(el) && vale(el.dataset.cosa) ? el : null; };
  const justo = en(x, y);
  if (justo && !justo.dataset.cosa.startsWith('piedra')) return justo;
  for (const r of [5, 10, 16]) {
    for (let i = 0; i < 8; i += 1) {
      const el = en(x + r * Math.cos(i * Math.PI / 4), y + r * Math.sin(i * Math.PI / 4));
      if (el && !el.dataset.cosa.startsWith('piedra')) return el;
    }
  }
  return justo;
}

export function tocarRio(svg, clientX, clientY) {
  const el = cosaCerca(svg, clientX, clientY);
  const m = svg.getScreenCTM()?.inverse();
  if (!m) return false;
  const p = new DOMPoint(clientX, clientY).matrixTransform(m);
  if (!el) {
    if (puntoEnRio(svg, clientX, clientY)?.donde === 'agua') pez(svg, p.x, p.y);
    return false;
  }
  const [que, n] = el.dataset.cosa.split(':');
  const caja = el.getBBox();
  const x = caja.x + caja.width / 2; const y = caja.y;
  if (que === 'yo' || que === 'pareja') {
    // Si están cerca, bailan los dos.
    const otro = svg.querySelector(`[data-cosa^="${que === 'yo' ? 'pareja' : 'yo'}:"]`);
    const juntos = otro && Math.abs(Number(otro.dataset.cosa.split(':')[1]) - Number(n)) <= 1;
    mover(el, 'baila', 1500);
    if (juntos) mover(otro, 'baila', 1500);
    lluvia(svg, x, y, juntos ? ['❤️', '🎶', '❤️'] : que === 'yo' ? ['🎵', '🎶', '🎵'] : ['💛', '🎶', '💛']);
    return false;
  }
  if (que === 'piedra') {
    mover(el, 'tiembla', 350);
    soltar(svg, x, y - 2, t('{n} puntos', { n: Number(n) * 10 }), { tam: 14, dy: -26 });
    return false;
  }
  if (CON_LUZ.includes(que)) { alternarLuz(el.dataset.cosa); return true; }
  const suenan = { pato: t('¡Cuac!'), patos: t('¡Cuac!'), cisne: '🤍', oveja: t('¡Beee!'), vaca: t('¡Muuu!'), conejo: '🥕' };
  if (suenan[que]) { mover(el, 'salta', 700); soltar(svg, x, y - 2, suenan[que], { tam: 15, dy: -26 }); return false; }
  if (['arbol', 'pino', 'palmera', 'arbusto'].includes(que)) { mover(el, 'mece', 700); lluvia(svg, x, y + caja.height * 0.4, que === 'palmera' ? ['🥥'] : HOJAS[temporadaDelRio()]); return false; }
  if (['flores', 'jardin', 'nenufar', 'nenufares'].includes(que)) { mover(el, 'mece', 700); lluvia(svg, x, y, ['🦋']); return false; }
  if (['barca', 'barquito', 'flotador'].includes(que)) { mover(el, 'mece', 1100); onda(svg, x, y + caja.height); return false; }
  const otros = { bandera: ['🎉', '🏁', '🎉'], banco: ['💕'], picnic: ['🍓', '🥪', '🍇'], nieve: ['❄️', '⛄', '❄️'], seta: ['✨', '✨'], puente: ['👣', '👣'] };
  mover(el, otros[que] ? 'salta' : 'tiembla', otros[que] ? 700 : 350);
  if (otros[que]) lluvia(svg, x, y, otros[que]);
  return false;
}
