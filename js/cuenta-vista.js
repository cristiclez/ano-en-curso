// =========================================================
//  LA CUENTA ESCONDIDA · lo que se ve y se toca (la lógica, en js/cuenta.js).
//
//  Al escribir solo cambia la fila, sin volver a pintar la página:
//    · las casillas verdes ya sabidas pasan solas a la fila siguiente
//    · se puede tocar cualquier casilla para corregir solo esa
//    · la app va diciendo cuánto da lo escrito, y al tocarlo lo pone
// =========================================================

import { t, tn, locale } from './i18n.js';
import { esc } from './ui.js';
import {
  LARGO_CUENTA, INTENTOS_CUENTA, TECLAS, verSimbolo, verCuenta, deTecla, TAPADAS, revisarCuenta, coloresCuenta,
  coloresTeclado, cuentaTerminada, evaluar,
} from './cuenta.js';

let fila = [];        // lo que se está escribiendo: un símbolo o '' por casilla
let cursor = 0;
let paraIntento = -1; // a qué intento corresponde la fila
let recien = -1;      // el intento que se acaba de comprobar (para destaparlo casilla a casilla)
let aviso = '';

export function reiniciarCuenta() { fila = []; cursor = 0; paraIntento = -1; recien = -1; aviso = ''; }

const NOMBRES_COLOR = () => ({ ok: t('en su sitio'), casi: t('en otro sitio'), no: t('no está'), muda: t('tapada') });

// Las verdes que ya se saben, cada una en su casilla.
function sabidas(c, secreta, mudas) {
  return Array.from({ length: LARGO_CUENTA }, (_, i) => (!mudas.includes(i) && c.intentos.some((x) => x[i] === secreta[i]) ? secreta[i] : ''));
}
function prepararFila(c, secreta, mudas) {
  if (paraIntento === c.intentos.length) return;
  paraIntento = c.intentos.length;
  fila = sabidas(c, secreta, mudas);
  cursor = Math.max(0, fila.indexOf(''));
}

// ---------- Dibujar ----------

function filaHecha(texto, secreta, mudas, destapar) {
  const nombres = NOMBRES_COLOR();
  return `<div class="cuenta__fila ${destapar ? 'cuenta__fila--destapar' : ''}" style="--n: ${secreta.length}">${coloresCuenta(texto, secreta, mudas).map((col, i) => `
    <span class="cuenta__casilla cuenta__casilla--${col}" style="--i: ${i}" role="img" aria-label="${esc(`${verSimbolo(texto[i])}: ${nombres[col]}`)}">${esc(verSimbolo(texto[i]))}</span>`).join('')}</div>`;
}

function casillasActuales(verdes, mudas) {
  return fila.map((x, i) => `<button type="button" class="cuenta__casilla ${x ? 'cuenta__casilla--llena' : ''} ${x && x === verdes[i] ? 'cuenta__casilla--sabida' : ''} ${mudas.includes(i) ? 'cuenta__casilla--muda' : ''} ${i === cursor ? 'cuenta__casilla--cursor' : ''}"
    data-casilla="${i}" tabindex="-1" aria-label="${esc(t('Casilla {n}: {x}', { n: i + 1, x: x ? verSimbolo(x) : t('vacía') }))}${mudas.includes(i) ? `, ${esc(t('tapada'))}` : ''}">${esc(verSimbolo(x))}</button>`).join('');
}

// Lo que da lo escrito hasta el «=» (o hasta el primer hueco): { texto, cifras?, desde? }
function loQueDa() {
  const igual = fila.indexOf('='); const hueco = fila.indexOf('');
  const hasta = igual >= 0 && (hueco < 0 || igual < hueco) ? igual : hueco;
  if (hasta < 1) return null;
  const e = evaluar(fila.slice(0, hasta).join(''));
  if (!e || !e.ops) return null;
  const v = Math.round(e.v * 100) / 100;
  if (e.v < 0 || Math.abs(e.v - Math.round(e.v)) > 1e-9) return { texto: `= ${v.toLocaleString(locale())} · ${t('tiene que dar un número entero')}` };
  const cifras = `=${Math.round(e.v)}`; const sobra = LARGO_CUENTA - hasta - cifras.length;
  if (sobra > 0) return { texto: `= ${cifras.slice(1)} · ${tn(sobra, 'sobra {n} casilla', 'sobran {n} casillas')}` };
  if (sobra < 0) return { texto: `= ${cifras.slice(1)} · ${tn(-sobra, 'falta {n} casilla', 'faltan {n} casillas')}` };
  if (fila.slice(hasta).join('') === cifras) return { texto: `= ${cifras.slice(1)} ✓` };
  return { texto: `= ${cifras.slice(1)}`, cifras, desde: hasta };
}
function htmlDa() {
  const d = loQueDa();
  if (aviso) return `<span class="cuenta__aviso">${aviso}</span>`;
  if (!d) return `<span>${t('Escribe y te digo cuánto da.')}</span>`;
  return d.cifras ? `<button type="button" class="cuenta__poner" data-poner-resultado>${esc(d.texto)} <small>${t('Ponerlo')}</small></button>` : `<span>${esc(d.texto)}</span>`;
}

export function htmlCuenta(secreta, mudas, c, { nuevo = false } = {}) {
  prepararFila(c, secreta, mudas);
  const teclado = coloresTeclado(c.intentos, secreta, mudas); const verdes = sabidas(c, secreta, mudas);
  const tecla = (x) => `<button class="cuenta__tecla ${teclado[x] ? `cuenta__tecla--${teclado[x]}` : ''}" type="button" data-tecla="${x}" aria-label="${esc(verSimbolo(x))}${teclado[x] ? `, ${NOMBRES_COLOR()[teclado[x]]}` : ''}">${esc(verSimbolo(x))}</button>`;
  const quedan = INTENTOS_CUENTA - c.intentos.length;
  const destapar = recien; recien = -1;
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-cuenta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-cuenta">${t('La cuenta escondida')}</h2>
        <span class="reto__puntos">${tn(quedan, 'Último intento', 'Te quedan {n} intentos')}</span>
      </div>
      <details class="como-se-juega" ${nuevo ? 'open' : ''}>
        <summary>${t('Cómo se juega')}</summary>
        <p>${t('Hay una cuenta escondida de {n} símbolos, por ejemplo {e}. Tienes {m} intentos para adivinarla.', { n: LARGO_CUENTA, e: '<strong>(5+7)×4=48</strong>', m: INTENTOS_CUENTA })}</p>
        <p>${t('Cada intento tiene que ser una cuenta que dé bien. Primero van los paréntesis, luego × y ÷, y al final + y −.')}</p>
        <p class="como-se-juega__colores">
          <span><span class="cuenta__muestra cuenta__casilla--ok"></span>${t('en su sitio')}</span>
          <span><span class="cuenta__muestra cuenta__casilla--casi"></span>${t('está, pero en otro sitio')}</span>
          <span><span class="cuenta__muestra cuenta__casilla--no"></span>${t('no está')}</span>
          <span><span class="cuenta__muestra cuenta__casilla--muda"></span>${t('tapada')}</span>
        </p>
        <p>${t('Cada día hay {n} casillas tapadas, las rayadas: no te dicen nada de lo que pongas en ellas. Tendrás que deducirlas.', { n: TAPADAS })}</p>
        <p>${t('Las verdes pasan solas a la fila siguiente. Toca una casilla para cambiar solo esa.')}</p>
        <p>${t('Puntos: hasta el tercer intento, 100; luego 85, 70 y 55. Si no la sacas, 4 por cada casilla verde.')}</p>
      </details>
      <div class="cuenta__tablero">
        ${c.intentos.map((x, k) => filaHecha(x, secreta, mudas, k === destapar)).join('')}
        <div class="cuenta__fila cuenta__fila--actual" style="--n: ${LARGO_CUENTA}" data-fila-actual>${casillasActuales(verdes, mudas)}</div>
      </div>
      <p class="cuenta__da" role="status" data-da>${htmlDa()}</p>
      <div class="cuenta__teclado">
        <div class="cuenta__teclas">${TECLAS.slice(0, 10).map(tecla).join('')}</div>
        <div class="cuenta__teclas cuenta__teclas--signos">${TECLAS.slice(10).map(tecla).join('')}</div>
        <div class="cuenta__acciones">
          <button class="cuenta__tecla cuenta__tecla--ancha" type="button" data-vaciar-fila>${t('Vaciar')}</button>
          <button class="boton cuenta__comprobar" type="button" data-comprobar-cuenta ${fila.includes('') ? 'disabled' : ''}>${t('Comprobar')}</button>
          <button class="cuenta__tecla cuenta__tecla--ancha" type="button" data-borrar-tecla aria-label="${t('Borrar')}">⌫</button>
        </div>
      </div>
    </section>`;
}

// Acertada, se ve todo en verde; si no, las tapadas siguen tapadas y debajo sale la cuenta.
export function resumenCuenta(secreta, mudas, c) {
  const destapar = recien; recien = -1;
  return `
    <div class="cuenta__tablero">${c.intentos.map((x, k) => filaHecha(x, secreta, c.acertado ? [] : mudas, k === destapar)).join('')}</div>
    <p class="${c.acertado ? 'reto__ok' : 'reto__mal'}">${c.acertado
      ? tn(c.intentos.length, '¡La sacaste a la primera!', '¡La sacaste en {n} intentos!')
      : t('Era {x}.', { x: `<strong>${esc(verCuenta(secreta))}</strong>` })}</p>`;
}

// ---------- Jugar ----------

// secreta() y cuenta() dan lo de hoy (null si hoy no toca o ya está terminada);
// intentar(texto) lo apunta; pintar() vuelve a dibujar la sección.
export function conectarCuenta(lienzo, { secreta, tapadas, cuenta, intentar, pintar }) {
  const jugando = () => secreta() && !cuentaTerminada(cuenta());

  function refrescar() {
    const zona = lienzo.querySelector('[data-fila-actual]');
    if (!zona) return;
    zona.innerHTML = casillasActuales(sabidas(cuenta(), secreta(), tapadas()), tapadas());
    lienzo.querySelector('[data-da]').innerHTML = htmlDa();
    lienzo.querySelector('[data-comprobar-cuenta]').disabled = fila.includes('');
  }
  const mensaje = (fallo) => ({
    largo: t('Faltan símbolos: la cuenta tiene que tener {n}.', { n: LARGO_CUENTA }),
    igual: t('Tiene que llevar un solo «=».'),
    forma: t('Así no se puede leer. A la derecha del «=» va solo el resultado.'),
    mal: t('Esa cuenta no da bien.'),
  }[fallo]);

  function escribir(x) {
    aviso = '';
    fila[cursor] = x;
    // A la siguiente casilla vacía; si no quedan, a la de al lado.
    const vacia = fila.findIndex((y, i) => i > cursor && !y);
    if (vacia >= 0) cursor = vacia;
    else if (fila.includes('')) cursor = fila.indexOf('');
    else cursor = Math.min(LARGO_CUENTA - 1, cursor + 1);
    refrescar();
  }
  function borrar() {
    aviso = '';
    const verdes = sabidas(cuenta(), secreta(), tapadas());
    if (!fila[cursor]) {
      // Hacia atrás, saltando las verdes que se pusieron solas.
      let k = cursor - 1;
      while (k >= 0 && (!fila[k] || fila[k] === verdes[k])) k -= 1;
      if (k < 0) return;
      cursor = k;
    }
    fila[cursor] = '';
    refrescar();
  }
  function comprobar() {
    const texto = fila.join('');
    const fallo = fila.includes('') ? 'largo' : revisarCuenta(texto);
    if (fallo) {
      aviso = mensaje(fallo);
      refrescar();
      const zona = lienzo.querySelector('[data-fila-actual]');
      zona.classList.remove('cuenta__fila--no'); void zona.offsetWidth; zona.classList.add('cuenta__fila--no');
      return;
    }
    aviso = '';
    recien = cuenta().intentos.length;
    intentar(texto);
    pintar(cuentaTerminada(cuenta()) ? '#titulo-fin' : '');
  }

  // También con el teclado del ordenador.
  const teclado = (e) => {
    if (!lienzo.isConnected) { document.removeEventListener('keydown', teclado); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog') || !jugando()) return;
    if (e.key === 'Enter') {
      if (e.target.closest?.('button, a, summary') && !e.target.closest('.cuenta__teclado, .cuenta__tablero')) return;
      e.preventDefault(); comprobar(); return;
    }
    if (e.key === 'Backspace') { e.preventDefault(); borrar(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      cursor = Math.max(0, Math.min(LARGO_CUENTA - 1, cursor + (e.key === 'ArrowLeft' ? -1 : 1)));
      refrescar(); return;
    }
    const x = deTecla(e.key);
    if (x) { e.preventDefault(); escribir(x); }
  };
  document.addEventListener('keydown', teclado);

  lienzo.addEventListener('click', (e) => {
    const b = (s) => e.target.closest?.(s);
    if (!jugando()) return;
    if (b('[data-tecla]')) escribir(b('[data-tecla]').dataset.tecla);
    else if (b('[data-borrar-tecla]')) borrar();
    else if (b('[data-vaciar-fila]')) { aviso = ''; fila = Array(LARGO_CUENTA).fill(''); cursor = 0; refrescar(); }
    else if (b('[data-casilla]')) { cursor = Number(b('[data-casilla]').dataset.casilla); refrescar(); }
    else if (b('[data-poner-resultado]')) {
      const d = loQueDa();
      if (d?.cifras) { [...d.cifras].forEach((x, i) => { fila[d.desde + i] = x; }); cursor = LARGO_CUENTA - 1; refrescar(); }
    } else if (b('[data-comprobar-cuenta]')) comprobar();
  });
}
