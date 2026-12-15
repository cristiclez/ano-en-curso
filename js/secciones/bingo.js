// BINGO DE METAS · un cartón que sale de tus objetivos y crece:
// empieza en 3×3 y, al completarlo, pasa a 4×4 y después a 5×5.
// Las casillas de objetivos se marcan solas (cuando cumples el hito,
// el mes o el objetivo); las propias se marcan tocándolas.
// La lógica está en js/metas.js.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import { icono } from '../iconos.js';
import { t, tn } from '../i18n.js';
import { anioPlan, aniosConAlgo, bingoDe } from '../anio.js';
import {
  bingoAlDia, candidatas, estadoCasilla, lineas, esLibre, rellenar, agrandar,
} from '../metas.js';

let editar = false;   // modo «Cambiar casillas»
let eligiendo = null; // índice de la casilla vacía para la que se elige qué poner
let anioVisto = null;  // año de las pastillas (null = el del plan); los pasados solo se ven

const anioActual = () => (anioVisto && bingoDe(anioVisto) ? anioVisto : anioPlan());
const esPasado = () => anioActual() !== anioPlan();

function estado() {
  const d = datos();
  const { tamano, casillas } = bingoDe(anioActual(), d);
  const lista = candidatas(d, anioActual());
  const porClave = new Map(lista.map((x) => [x.clave, x]));
  const celdas = casillas.map((c, i) => (esLibre(tamano, i) ? { libre: true, hecha: true } : estadoCasilla(c, porClave)));
  const hechas = celdas.map((c) => !!c?.hecha);
  const lns = lineas(tamano, hechas);
  const total = celdas.filter((c) => !c?.libre).length;
  const llenas = celdas.filter((c) => c && !c.libre).length;
  const nHechas = celdas.filter((c) => c?.hecha && !c.libre).length;
  const usadas = new Set(casillas.filter((c) => c?.clave).map((c) => c.clave));
  return {
    tamano, celdas, lineas: lns, enLinea: new Set(lns.flat()), total, llenas, nHechas,
    libres: lista.filter((x) => !usadas.has(x.clave)), completo: llenas === total && nHechas === total,
  };
}

function casilla(c, i, est) {
  const linea = est.enLinea.has(i) ? 'casilla-bingo--linea' : '';
  if (c?.libre) return `<div class="casilla-bingo casilla-bingo--hecha casilla-bingo--libre ${linea}">${t('Libre')} ✦</div>`;
  if (!c && esPasado()) return '<div class="casilla-bingo casilla-bingo--vacia"></div>';
  if (!c) {
    return `<button class="casilla-bingo casilla-bingo--vacia ${eligiendo === i ? 'casilla-bingo--eligiendo' : ''}" type="button" data-elegir-casilla="${i}" aria-label="${t('Elegir qué poner en la casilla {n}', { n: i + 1 })}">${icono('mas')}</button>`;
  }
  const titulo = c.objetivo && c.objetivo !== c.texto ? ` title="${esc(c.objetivo)}"` : '';
  const quitar = editar ? `<button class="casilla-bingo__quitar" type="button" data-quitar-casilla="${i}" aria-label="${t('Quitar «{x}» del cartón', { x: esc(c.texto) })}">${icono('cerrar')}</button>` : '';
  const clase = `casilla-bingo ${c.hecha ? 'casilla-bingo--hecha' : ''} ${linea} ${c.perdida ? 'casilla-bingo--perdida' : ''}`;
  const dentro = `<span class="casilla-bingo__texto">${esc(c.texto)}</span>${c.objetivo && c.objetivo !== c.texto ? `<small>${esc(c.objetivo)}</small>` : ''}`;
  // Las propias se marcan tocándolas; las de objetivos se marcan solas.
  if (c.propia && !editar && !esPasado()) {
    return `<button class="${clase}" type="button" data-marcar="${i}" aria-pressed="${c.hecha}">${dentro}</button>`;
  }
  return `<div class="${clase}"${titulo}>${dentro}${quitar}</div>`;
}

function htmlElegir(est) {
  if (eligiendo === null) return '';
  const grupos = new Map();
  est.libres.forEach((x) => { if (!grupos.has(x.objetivo)) grupos.set(x.objetivo, []); grupos.get(x.objetivo).push(x); });
  const nombreTipo = { objetivo: t('Objetivo entero'), hito: t('Hito'), paso: t('Paso'), mes: t('Mes') };
  return `
    <section class="tarjeta elegir-casilla" aria-labelledby="titulo-elegir">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-elegir">${t('¿Qué pongo en esta casilla?')}</h2>
        <button class="boton-icono boton-icono--visible" type="button" data-cerrar-elegir aria-label="${t('Cerrar')}">${icono('cerrar')}</button>
      </div>
      ${grupos.size ? [...grupos.entries()].map(([obj, xs]) => `
        <p class="lista-sub">${esc(obj)}</p>
        <div class="opciones-casilla">${xs.map((x) => `
          <button class="opcion-casilla ${x.hecha ? 'opcion-casilla--hecha' : ''}" type="button" data-poner="${esc(x.clave)}">
            <small>${nombreTipo[x.tipo]}</small>${x.hecha ? '✓ ' : ''}${esc(x.texto)}
          </button>`).join('')}</div>`).join('')
    : `<p class="vacio">${t('Ya está en el cartón todo lo de tus objetivos. Crea más en <a href="#/objetivos">Mis objetivos</a>, o escribe una casilla propia.')}</p>`}
      <form class="nueva-tarea" data-accion="propia">
        <input class="campo" name="texto" maxlength="60" autocomplete="off" placeholder="${t('O escribe una casilla propia')}" aria-label="${t('Casilla propia')}">
        <button class="boton-redondo" type="submit" aria-label="${t('Poner en el cartón')}">${icono('mas')}</button>
      </form>
    </section>`;
}

function html() {
  const est = estado();
  const n = est.tamano;
  const nLineas = est.lineas.length;
  let aviso = '';
  if (esPasado()) aviso = `<p class="bingo-aviso">${t('Así quedó tu cartón de {anio}.', { anio: anioActual() })}</p>`;
  else if (est.completo && n < 5) {
    aviso = `<div class="bingo-aviso bingo-aviso--crecer" role="status">
      <span>${t('¡Cartón completo! Tu bingo puede crecer.')}</span>
      <button class="boton" type="button" data-agrandar>${t('Agrandar a {n}×{n}', { n: n + 1 })}</button>
    </div>`;
  } else if (est.completo) aviso = `<p class="bingo-aviso" role="status">${t('¡Cartón completo! Qué año más bonito. 🎉')}</p>`;
  else if (nLineas) aviso = `<p class="bingo-aviso" role="status">${tn(nLineas, '¡Bingo! Llevas {n} línea. A por la siguiente.', '¡Bingo! Llevas {n} líneas. A por la siguiente.')}</p>`;

  const vacias = est.total - est.llenas;
  return `
    ${cabecera({ etiqueta: t('Bingo de metas · {anio}', { anio: anioActual() }), titulo: t('Un cartón *que crece contigo*'), traducir: false })}
    ${pastillasAnio()}

    <div class="bingo-barra">
      <div class="filtros" role="group" aria-label="${t('Modo del cartón')}" ${esPasado() ? 'hidden' : ''}>
        <button class="filtro" type="button" data-editar-bingo="no" aria-pressed="${!editar}">${icono('check')} ${t('Ver')}</button>
        <button class="filtro" type="button" data-editar-bingo="si" aria-pressed="${editar}">${icono('lapiz')} ${t('Cambiar casillas')}</button>
      </div>
      <div class="bingo-cifras">
        <div class="cifra cifra--mini" style="background: var(--azul)">
          <p class="cifra__etiqueta">${t('Cartón')}</p>
          <p class="cifra__valor">${n}×${n}</p>
        </div>
        <div class="cifra cifra--mini" style="background: var(--amarillo)">
          <p class="cifra__etiqueta">${t('Casillas')}</p>
          <p class="cifra__valor">${est.nHechas}<small>/${est.total}</small></p>
        </div>
        <div class="cifra cifra--mini" style="background: var(--rosa)">
          <p class="cifra__etiqueta">${t('Líneas')}</p>
          <p class="cifra__valor">${nLineas}<small>/${2 * n + 2}</small></p>
        </div>
      </div>
    </div>

    ${aviso}

    <section class="tarjeta bingo-carton" aria-label="${t('Cartón de bingo')}">
      <div class="bingo" style="--n: ${n}">${est.celdas.map((c, i) => casilla(c, i, est)).join('')}</div>
      ${vacias && est.libres.length && !esPasado() ? `<button class="boton boton--suave bingo-rellenar" type="button" data-rellenar>${icono('varita')} ${tn(vacias, 'Rellenar la casilla vacía con mis objetivos', 'Rellenar las {n} casillas vacías con mis objetivos')}</button>` : ''}
    </section>

    ${htmlElegir(est)}

    <p class="pista">${t(est.llenas
      ? 'Las casillas de tus objetivos se marcan solas cuando cumples el hito, el mes o el objetivo. Las que escribes tú se marcan tocándolas. Completa el cartón y crecerá: de 3×3 a 4×4 y a 5×5.'
      : 'Tu cartón sale de tus objetivos: toca una casilla para elegir qué poner, o rellénalo de una vez.')}</p>`;
}

function pastillasAnio() {
  const anios = aniosConAlgo().filter((a) => bingoDe(a));
  if (anios.length < 2) return '';
  return `
    <div class="filtros filtros--anio" role="group" aria-label="${t('Año')}">
      ${anios.map((a) => `<button class="filtro" type="button" data-anio="${a}" aria-pressed="${a === anioActual()}">${a}</button>`).join('')}
    </div>`;
}

export default {
  render(lienzo) {
    eligiendo = null;
    // Pasa el bingo viejo (5×5 escrito a mano) al nuevo, solo una vez, y se guarda.
    if (datos().bingo?.version !== 2) cambiar((d) => { bingoAlDia(d); });

    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    lienzo.addEventListener('click', (e) => {
      const b = (sel) => e.target.closest(sel);
      let x;
      if ((x = b('[data-anio]'))) {
        anioVisto = Number(x.dataset.anio);
        editar = false;
        eligiendo = null;
        pintar(`[data-anio="${anioVisto}"]`);
        return;
      }
      if (esPasado()) return; // un cartón pasado solo se mira
      if ((x = b('[data-editar-bingo]'))) {
        editar = x.dataset.editarBingo === 'si';
        eligiendo = null;
        pintar(`[data-editar-bingo="${x.dataset.editarBingo}"]`);
      } else if ((x = b('[data-elegir-casilla]'))) {
        eligiendo = Number(x.dataset.elegirCasilla);
        pintar('#titulo-elegir');
        lienzo.querySelector('.elegir-casilla')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (b('[data-cerrar-elegir]')) {
        const i = eligiendo;
        eligiendo = null;
        pintar(`[data-elegir-casilla="${i}"]`);
      } else if ((x = b('[data-poner]'))) {
        const clave = x.dataset.poner;
        const c = candidatas(datos()).find((y) => y.clave === clave);
        const i = eligiendo;
        if (c && i !== null) cambiar((d) => { d.bingo.casillas[i] = { clave, texto: c.texto }; });
        eligiendo = null;
        pintar();
        lienzo.querySelector('.bingo-carton')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if ((x = b('[data-quitar-casilla]'))) {
        const i = Number(x.dataset.quitarCasilla);
        cambiar((d) => { d.bingo.casillas[i] = null; });
        pintar(`[data-elegir-casilla="${i}"]`);
      } else if ((x = b('[data-marcar]'))) {
        const i = Number(x.dataset.marcar);
        cambiar((d) => { const c = d.bingo.casillas[i]; if (c?.propia) c.hecha = !c.hecha; });
        pintar(`[data-marcar="${i}"]`);
      } else if (b('[data-rellenar]')) {
        cambiar((d) => { rellenar(d); });
        eligiendo = null;
        pintar();
      } else if (b('[data-agrandar]')) {
        cambiar((d) => { agrandar(d); });
        pintar();
      }
    });

    lienzo.addEventListener('submit', (e) => {
      if (e.target.dataset.accion !== 'propia') return;
      e.preventDefault();
      const texto = e.target.texto.value.trim();
      if (!texto || eligiendo === null) { e.target.texto.focus(); return; }
      const i = eligiendo;
      cambiar((d) => { d.bingo.casillas[i] = { propia: true, texto, hecha: false }; });
      eligiendo = null;
      pintar(`[data-marcar="${i}"]`);
    });

    pintar();
  },
};
