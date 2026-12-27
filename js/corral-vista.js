// =========================================================
//  EL CORRAL · lo que se ve y se toca (la lógica, en js/corral.js).
//
//  Un solo dibujo (SVG) que se actualiza por capas mientras se juega,
//  sin volver a pintar la página:
//    · tocar la hierba pone una valla; arrastrar dibuja la cerca entera
//    · arrastrar una valla la mueve; tocarla la quita
//    · con el teclado: flechas y espacio
//  La mejor cerca cerrada se guarda sola: probar otra cosa no la pierde.
// =========================================================

import { t, tn } from './i18n.js';
import { esc } from './ui.js';
import { analizar, puntosPrado } from './corral.js';

const C = 40; // lado de una casilla en el dibujo
let mano = null;     // lo que hace el dedo: { modo: 'poner'|'mover', ultima, origen, movida, antes }
let vallas = null;   // las vallas mientras se dibuja (null = las guardadas)
let pasado = [];     // para deshacer
let cursor = -1;     // casilla elegida con el teclado
let aviso = '';

export const corralEnMano = () => Boolean(mano);
export function reiniciarCorral() { mano = null; vallas = null; pasado = []; cursor = -1; aviso = ''; }

const cx = (p, i) => (i % p.ancho) * C + C / 2;
const cy = (p, i) => Math.floor(i / p.ancho) * C + C / 2;

// ---------- Dibujos ----------

const oveja = (x, y) => `<g transform="translate(${x} ${y})">
  <ellipse cx="0" cy="14" rx="12" ry="3" fill="#000" opacity=".14"/>
  <path d="M-6 8v6M6 8v6" stroke="#3B3033" stroke-width="3" stroke-linecap="round"/>
  <g fill="#FFFDF9" stroke="#CFC4B4" stroke-width="1"><circle cx="-7" cy="2" r="7"/><circle cx="7" cy="2" r="7"/><circle cx="0" cy="-3" r="8"/><circle cx="0" cy="5" r="7"/></g>
  <circle cx="0" cy="1" r="8" fill="#FFFDF9"/>
  <ellipse cx="0" cy="1" rx="5" ry="6" fill="#4A3D40"/><ellipse cx="-6.5" cy="-1" rx="3" ry="1.8" fill="#4A3D40"/><ellipse cx="6.5" cy="-1" rx="3" ry="1.8" fill="#4A3D40"/>
  <circle cx="-2" cy="0" r="1.1" fill="#fff"/><circle cx="2" cy="0" r="1.1" fill="#fff"/></g>`;
const lobo = (x, y) => `<g transform="translate(${x} ${y})">
  <ellipse cx="0" cy="14" rx="12" ry="3" fill="#000" opacity=".16"/>
  <path d="M-12 -13L-4 -8H4L12 -13L11 1Q7 11 0 14Q-7 11 -11 1Z" fill="#6D7480" stroke="#464C57" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M-9.500 -9L-6 -6.500L-9 -3ZM9.500 -9L6 -6.500L9 -3Z" fill="#E7B9C0"/>
  <path d="M0 0Q-8 3 -8 5Q-4 11 0 13Q4 11 8 5Q8 3 0 0Z" fill="#E9E6E1"/>
  <path d="M-7.500 -2L-3 0M7.500 -2L3 0" stroke="#2A2124" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="0" cy="7" rx="2.600" ry="2" fill="#2A2124"/></g>`;
const trebol = (x, y) => `<g transform="translate(${x} ${y})">
  <path d="M0 1Q2 8 -1 13" stroke="#3F6B2E" stroke-width="2.200" fill="none" stroke-linecap="round"/>
  <g fill="#4F8A3C" stroke="#FFFDF9" stroke-width="1.200"><circle cx="0" cy="-7" r="5.600"/><circle cx="-6.500" cy="1.500" r="5.600"/><circle cx="6.500" cy="1.500" r="5.600"/></g>
  <circle cx="0" cy="-1" r="3" fill="#4F8A3C"/></g>`;

// Lo que no cambia: hierba, agua y tréboles.
function fondo(p) {
  let hierba = ''; let agua = ''; let brillo = ''; let treboles = '';
  const es = (x, y, c) => x >= 0 && y >= 0 && x < p.ancho && y < p.alto && p.mapa[y * p.ancho + x] === c;
  [...p.mapa].forEach((c, i) => {
    const x = i % p.ancho; const y = Math.floor(i / p.ancho);
    if ((x + y) % 2) hierba += `<rect x="${x * C}" y="${y * C}" width="${C}" height="${C}"/>`;
    if (c === '~') {
      const X = x * C; const Y = y * C;
      agua += `<rect x="${X + 2}" y="${Y + 2}" width="${C - 4}" height="${C - 4}" rx="13"/>`;
      if (es(x + 1, y, '~')) agua += `<rect x="${X + C / 2}" y="${Y + 2}" width="${C}" height="${C - 4}"/>`;
      if (es(x, y + 1, '~')) agua += `<rect x="${X + 2}" y="${Y + C / 2}" width="${C - 4}" height="${C}"/>`;
      if (es(x + 1, y, '~') && es(x, y + 1, '~') && es(x + 1, y + 1, '~')) agua += `<rect x="${X + C / 2}" y="${Y + C / 2}" width="${C}" height="${C}"/>`;
      if ((x * 3 + y * 5) % 3 === 0) brillo += `<path d="M${X + 11} ${Y + 17}q5 -4 9 0t9 0"/>`;
    }
    if (c === '*') treboles += trebol(cx(p, i), cy(p, i));
  });
  return {
    suelo: `<g class="prado__cuadros">${hierba}</g>`,
    agua: `<g class="prado__agua">${agua}</g><g class="prado__brillo">${brillo}</g>`,
    treboles,
  };
}

// La cerca: un poste por casilla y maderos hacia lo que tenga al lado (otra valla, también en diagonal, o el agua).
function cerca(p, lista) {
  const set = new Set(lista); let rieles = ''; let postes = '';
  const riel = (x1, y1, x2, y2) => {
    rieles += `<path d="M${x1} ${y1 - 5}L${x2} ${y2 - 5}M${x1} ${y1 + 4}L${x2} ${y2 + 4}"/>`;
  };
  lista.forEach((i) => {
    const x = i % p.ancho; const y = Math.floor(i / p.ancho); const X = cx(p, i); const Y = cy(p, i);
    const en = (dx, dy) => {
      const a = x + dx; const b = y + dy;
      if (a < 0 || b < 0 || a >= p.ancho || b >= p.alto) return '';
      const j = b * p.ancho + a;
      return set.has(j) ? 'valla' : p.mapa[j];
    };
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => {
      const q = en(dx, dy);
      if (q === 'valla' && dx + dy > 0) riel(X, Y, X + dx * C, Y + dy * C);
      if (q === '~') riel(X, Y, X + dx * C * 0.55, Y + dy * C * 0.55);
    });
    [[1, 1], [-1, 1]].forEach(([dx, dy]) => {
      const tapa = (q) => q === 'valla' || q === '~';
      if (en(dx, dy) === 'valla' && !tapa(en(dx, 0)) && !tapa(en(0, dy))) riel(X, Y, X + dx * C, Y + dy * C);
    });
    postes += `<rect x="${X - 5}" y="${Y - 14}" width="10" height="28" rx="3"/><rect class="prado__tapa" x="${X - 5}" y="${Y - 14}" width="10" height="5" rx="2.500"/>`;
  });
  return `<g class="prado__rieles">${rieles}</g><g class="prado__postes">${postes}</g>`;
}

function capas(p, lista, { rastro = true } = {}) {
  const r = analizar(p, lista);
  const zona = [...r.zona].map((i) => `<rect x="${(i % p.ancho) * C}" y="${Math.floor(i / p.ancho) * C}" width="${C}" height="${C}"/>`).join('');
  const huellas = rastro ? r.fugas.map((camino) => {
    const d = camino.map((i, k) => `${k ? 'L' : 'M'}${cx(p, i)} ${cy(p, i)}`).join('');
    // Si se escapa del prado, la línea sigue hasta fuera.
    const u = camino[camino.length - 1]; const x = u % p.ancho; const y = Math.floor(u / p.ancho);
    const fuera = p.mapa[u] === 'L' ? '' : x === 0 ? `H0` : x === p.ancho - 1 ? `H${p.ancho * C}` : y === 0 ? 'V0' : `V${p.alto * C}`;
    return `<path d="${d}${fuera}"/>`;
  }).join('') : '';
  return { r, zona: `<g class="prado__zona ${r.cerrado ? 'prado__zona--cerrada' : ''}">${zona}</g>`, cerca: cerca(p, lista), huellas };
}

function dibujo(p, lista, { tocable = false, mini = false } = {}) {
  const f = fondo(p); const c = capas(p, lista, { rastro: tocable });
  const animales = [...p.mapa].map((x, i) => (x === 'o' ? oveja(cx(p, i), cy(p, i)) : x === 'L' ? lobo(cx(p, i), cy(p, i)) : '')).join('');
  return `<svg class="prado ${mini ? 'prado--mini' : ''} ${tocable ? 'prado--tocable' : ''}" viewBox="0 0 ${p.ancho * C} ${p.alto * C}"
      ${tocable ? `data-prado tabindex="0" role="application" aria-label="${esc(t('El prado. Muévete con las flechas y pon o quita vallas con la barra espaciadora.'))}"` : `role="img" aria-label="${esc(t('El prado con sus vallas'))}"`}>
    ${f.suelo}<g data-capa="zona">${c.zona}</g>${f.agua}${f.treboles}<g class="prado__huellas" data-capa="huellas">${c.huellas}</g>
    <g data-capa="cerca">${c.cerca}</g>${animales}<g data-capa="cursor"></g></svg>`;
}

// ---------- La tarjeta ----------

const guardadas = (juego) => juego?.vallas || [];
const actuales = (juego) => vallas || guardadas(juego);

function marcador(p, juego) {
  const lista = actuales(juego);
  const r = analizar(p, lista); const mejor = juego?.mejor?.area || 0;
  const quedan = p.vallas - lista.length;
  let estado;
  if (r.cerrado) estado = `<span class="corral2__bien">${t('Cerrado: {n}', { n: r.valor })}</span>`;
  else if (r.lobo && !r.salida) estado = t('Un lobo llega hasta las ovejas');
  else estado = t('Se escapan por la línea de puntos');
  return `
    <div class="corral2__cifras">
      <p class="${quedan ? '' : 'corral2__sin'}" data-quedan><strong>${quedan}</strong><span>${tn(quedan, 'valla', 'vallas')}</span></p>
      <p><strong>${mejor || '–'}</strong><span>${t('tu mejor')}</span></p>
      <p><strong>${p.meta}</strong><span>${t('lo máximo')}</span></p>
    </div>
    <div class="corral2__barra" role="img" aria-label="${esc(t('Tu mejor corral: {n} de {m}', { n: mejor, m: p.meta }))}">
      <i style="width: ${(100 * (r.cerrado ? r.valor : 0)) / p.meta}%"></i><b style="width: ${(100 * mejor) / p.meta}%"></b></div>
    <p class="corral2__estado" role="status">${aviso || estado}</p>`;
}

function botones(p, juego) {
  const lista = actuales(juego); const mejor = juego?.mejor;
  const esMejor = mejor && mejor.vallas.length === lista.length && mejor.vallas.every((x) => lista.includes(x));
  return `
    <button class="boton boton--suave" type="button" data-corral="deshacer" ${pasado.length ? '' : 'disabled'}>↶ ${t('Deshacer')}</button>
    <button class="boton boton--suave" type="button" data-corral="vaciar" ${lista.length ? '' : 'disabled'}>${t('Vaciar')}</button>
    <button class="boton boton--suave" type="button" data-corral="mejor" ${mejor && !esMejor ? '' : 'disabled'}>${t('Volver a mi mejor')}</button>
    <button class="boton corral2__entregar" type="button" data-corral="entregar" ${mejor ? '' : 'disabled'}>${mejor
      ? t('Entregar mi mejor: {n} puntos', { n: puntosPrado(p, mejor.area) }) : t('Entregar')}</button>`;
}

export function htmlCorral(p, juego, { nuevo = false } = {}) {
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-corral">
      <div class="tarjeta__cabecera"><h2 class="tarjeta__titulo" id="titulo-corral">${t('El corral')}</h2></div>
      <p class="corral2__lema">${t('Encierra a las dos ovejas en el terreno más grande que puedas. Ningún lobo puede llegar hasta ellas.')}</p>
      <details class="como-se-juega" ${nuevo ? 'open' : ''}>
        <summary>${t('Cómo se juega')}</summary>
        <p>${t('Dibuja la cerca con el dedo sobre la hierba. Para mover una valla, arrástrala; para quitarla, tócala.')}</p>
        <p>${t('Los animales andan en cruz, no en diagonal, y no cruzan el agua. Pueden ir en un solo corral o cada una en el suyo.')}</p>
        <p>${t('Cada casilla dentro vale 1, y cada trébol, {n}. Tu mejor cerca se guarda sola: prueba sin miedo y entrega cuando quieras.', { n: 4 })}</p>
      </details>
      <div data-corral-marcador>${marcador(p, juego)}</div>
      ${dibujo(p, actuales(juego), { tocable: true })}
      <div class="corral2__botones" data-corral-botones>${botones(p, juego)}</div>
    </section>`;
}

export function resumenCorral(p, juego) {
  const area = juego.area || 0; const suyo = juego.mejor?.vallas || juego.vallas;
  return `
    <p class="${area >= p.meta ? 'reto__ok' : 'reto__mal'}">${area >= p.meta
      ? t('¡Perfecto! {n}: no se puede hacer más grande.', { n: area })
      : t('Tu corral: {n}. Lo máximo era {m}.', { n: area, m: p.meta })}</p>
    ${dibujo(p, suyo, { mini: area < p.meta })}
    ${area < p.meta ? `<p class="lista-sub">${t('Una forma de llegar a {m}', { m: p.meta })}</p>${dibujo(p, p.solucion, { mini: true })}` : ''}`;
}

// ---------- Jugar ----------

// prado() y juego() dan lo de hoy (null si hoy no toca o ya está entregado);
// guardar(vallas, mejor) lo apunta; entregar() cierra el día; repasar() mueve los monigotes.
export function conectarCorral(lienzo, { prado, juego, guardar, entregar, alSoltar }) {
  const svg = () => lienzo.querySelector('[data-prado]');

  function refrescar() {
    const s = svg(); const p = prado();
    if (!s || !p) return;
    const c = capas(p, actuales(juego()));
    s.querySelector('[data-capa="zona"]').innerHTML = c.zona;
    s.querySelector('[data-capa="huellas"]').innerHTML = c.huellas;
    s.querySelector('[data-capa="cerca"]').innerHTML = c.cerca;
    s.querySelector('[data-capa="cursor"]').innerHTML = cursor < 0 ? ''
      : `<rect class="prado__cursor" x="${(cursor % p.ancho) * C + 2}" y="${Math.floor(cursor / p.ancho) * C + 2}" width="${C - 4}" height="${C - 4}" rx="6"/>`;
    lienzo.querySelector('[data-corral-marcador]').innerHTML = marcador(p, juego());
  }
  function refrescarBotones() {
    const zona = lienzo.querySelector('[data-corral-botones]');
    if (!zona) return;
    const foco = zona.contains(document.activeElement) ? document.activeElement.dataset.corral : '';
    zona.innerHTML = botones(prado(), juego());
    if (foco) (zona.querySelector(`[data-corral="${foco}"]:not(:disabled)`) || svg()).focus({ preventScroll: true });
  }

  // Deja estas vallas puestas: guarda, recuerda la mejor y actualiza lo que se ve.
  function dejar(lista, { recordar = true, antes = guardadas(juego()) } = {}) {
    const p = prado();
    if (recordar) { pasado.push([...antes]); pasado = pasado.slice(-60); }
    const r = analizar(p, lista); const mejor = juego()?.mejor;
    const nueva = r.cerrado && r.valor > (mejor?.area || 0) ? { vallas: [...lista], area: r.valor } : null;
    vallas = null;
    guardar(lista, nueva);
    if (nueva) {
      aviso = nueva.area >= p.meta ? t('¡Perfecto! No se puede hacer más grande.')
        : mejor ? t('¡Tu mejor corral: {n}!', { n: nueva.area }) : '';
    }
    refrescar();
    refrescarBotones();
    if (nueva) alSoltar?.();
  }

  const casillaEn = (e) => {
    const s = svg(); const p = prado(); const m = s.getBoundingClientRect();
    const x = Math.floor(((e.clientX - m.left) / m.width) * p.ancho); const y = Math.floor(((e.clientY - m.top) / m.height) * p.alto);
    return x < 0 || y < 0 || x >= p.ancho || y >= p.alto ? -1 : y * p.ancho + x;
  };
  const avisar = (texto) => {
    aviso = texto;
    const q = lienzo.querySelector('[data-quedan]');
    if (q) { q.classList.remove('corral2__toque'); void q.offsetWidth; q.classList.add('corral2__toque'); }
  };
  const poner = (i) => {
    const p = prado();
    if (i < 0 || p.mapa[i] !== '.' || vallas.includes(i)) return false;
    if (vallas.length >= p.vallas) { mano.sinVallas = true; return false; }
    vallas.push(i);
    navigator.vibrate?.(6);
    return true;
  };

  lienzo.addEventListener('pointerdown', (e) => {
    const p = prado();
    if (!p || mano || !e.target.closest?.('[data-prado]') || e.button > 0) return;
    const i = casillaEn(e);
    if (i < 0) return;
    e.preventDefault();
    try { svg().setPointerCapture(e.pointerId); } catch { /* el dedo ya no está */ }
    aviso = ''; cursor = -1;
    vallas = [...guardadas(juego())];
    mano = { id: e.pointerId, ultima: i, antes: [...vallas], modo: vallas.includes(i) ? 'mover' : 'poner', valla: i };
    if (mano.modo === 'poner') poner(i);
    refrescar();
  });

  lienzo.addEventListener('pointermove', (e) => {
    if (!mano || e.pointerId !== mano.id || !svg()) return;
    const p = prado(); const i = casillaEn(e);
    if (i < 0 || i === mano.ultima) return;
    if (mano.modo === 'mover') {
      mano.ultima = i;
      if (p.mapa[i] !== '.' || vallas.includes(i)) return;
      vallas[vallas.indexOf(mano.valla)] = i;
      mano.valla = i; mano.movida = true;
    } else {
      // Si el dedo va rápido se salta casillas: se rellenan las de en medio.
      const a = [mano.ultima % p.ancho, Math.floor(mano.ultima / p.ancho)]; const b = [i % p.ancho, Math.floor(i / p.ancho)];
      const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      for (let k = 1; k <= n; k += 1) poner(Math.round(a[1] + ((b[1] - a[1]) * k) / n) * p.ancho + Math.round(a[0] + ((b[0] - a[0]) * k) / n));
      mano.ultima = i;
    }
    refrescar();
  });

  const soltar = (e) => {
    if (!mano || e.pointerId !== mano.id) return;
    const { antes, modo, movida, valla, sinVallas } = mano;
    let lista = vallas;
    mano = null;
    if (e.type === 'pointercancel' || !prado()) { vallas = null; refrescar(); return; }
    if (modo === 'mover' && !movida) lista = lista.filter((x) => x !== valla);
    if (sinVallas) avisar(t('No te quedan vallas: arrastra una de las puestas.'));
    if (lista.length === antes.length && lista.every((x, k) => x === antes[k])) { vallas = null; refrescar(); if (sinVallas) avisar(aviso); return; }
    dejar(lista, { antes });
  };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);

  lienzo.addEventListener('keydown', (e) => {
    const p = prado();
    if (!p || !e.target.matches?.('[data-prado]')) return;
    const paso = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (paso) {
      e.preventDefault();
      if (cursor < 0) cursor = p.mapa.indexOf('o');
      else {
        const x = Math.max(0, Math.min(p.ancho - 1, (cursor % p.ancho) + paso[0])); const y = Math.max(0, Math.min(p.alto - 1, Math.floor(cursor / p.ancho) + paso[1]));
        cursor = y * p.ancho + x;
      }
      aviso = NOMBRES()[guardadas(juego()).includes(cursor) ? 'valla' : p.mapa[cursor]];
      refrescar();
    } else if ((e.key === ' ' || e.key === 'Enter') && cursor >= 0) {
      e.preventDefault();
      const lista = [...guardadas(juego())]; const k = lista.indexOf(cursor);
      aviso = '';
      if (k >= 0) lista.splice(k, 1);
      else if (p.mapa[cursor] !== '.') return;
      else if (lista.length >= p.vallas) { avisar(t('No te quedan vallas: arrastra una de las puestas.')); refrescar(); return; }
      else lista.push(cursor);
      dejar(lista);
    }
  });

  lienzo.addEventListener('click', (e) => {
    const que = e.target.closest?.('[data-corral]')?.dataset.corral;
    if (!que || !prado()) return;
    aviso = '';
    if (que === 'deshacer') { const antes = pasado.pop(); if (antes) dejar(antes, { recordar: false }); }
    if (que === 'vaciar') dejar([]);
    if (que === 'mejor') dejar([...juego().mejor.vallas]);
    if (que === 'entregar') {
      const p = prado(); const { area } = juego().mejor;
      if (area < p.meta && !confirm(t('Vas a entregar un corral de {n} (lo máximo es {m}). ¿Lo das por terminado?', { n: area, m: p.meta }))) return;
      entregar();
    }
  });
}

const NOMBRES = () => ({ '.': t('hierba'), '~': t('agua'), o: t('una oveja'), L: t('un lobo'), '*': t('trébol'), valla: t('valla') });
