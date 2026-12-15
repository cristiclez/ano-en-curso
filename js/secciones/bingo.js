// BINGO DE METAS · un cartón que sale de tus objetivos, tus hábitos y retos de la app,
// y crece: empieza en 3×3 y, al completarlo, pasa a 4×4 y después a 5×5.
// Cuando cumples una casilla, se queda brillando «¡Táchala!»: la tachas tú con un toque
// (con su raya de rotulador) y, si cierras una línea, sale el «¡BINGO!».
// Las propias se tachan tocándolas. La lógica está en js/metas.js.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import { icono } from '../iconos.js';
import { t, tn } from '../i18n.js';
import { anioPlan, aniosConAlgo, bingoDe } from '../anio.js';
import { monigoteSVG, miMonigote } from '../juegos.js';
import {
  bingoAlDia, candidatas, celdasBingo, lineas, rellenar, agrandar, casillaDe,
} from '../metas.js';

let editar = false;    // modo «Cambiar casillas»
let eligiendo = null;  // índice de la casilla vacía para la que se elige qué poner
let anioVisto = null;  // año de las pastillas (null = el del plan); los pasados solo se ven
let recienTachada = null; // índice de la casilla que se acaba de tachar (para la animación)
let fiesta = null;     // 'bingo' | 'carton' mientras se celebra

const anioActual = () => (anioVisto && bingoDe(anioVisto) ? anioVisto : anioPlan());
const esPasado = () => anioActual() !== anioPlan();
const familiaReto = (clave) => clave.split(':').slice(0, 3).join(':');

function estado() {
  const d = datos();
  const b = bingoDe(anioActual(), d);
  const { tamano, casillas } = b;
  // En un cartón pasado lo cumplido cuenta como tachado (ya no se puede tachar).
  const celdas = celdasBingo(d, b, anioActual()).map((c) => (c && esPasado() ? { ...c, tachada: c.hecha, lista: false } : c));
  const lns = lineas(tamano, celdas.map((c) => !!c?.tachada));
  const total = celdas.filter((c) => !c?.libre).length;
  const llenas = celdas.filter((c) => c && !c.libre).length;
  const nTachadas = celdas.filter((c) => c?.tachada && !c.libre).length;
  const usadas = new Set(casillas.filter((c) => c?.clave).map((c) => c.clave));
  const retosUsados = new Set([...usadas].filter((k) => k.startsWith('r:')).map(familiaReto));
  return {
    tamano, celdas, lineas: lns, enLinea: new Set(lns.flat()), total, llenas, nTachadas,
    listas: celdas.filter((c) => c?.lista).length,
    libres: candidatas(d, anioActual()).filter((x) => !x.oculta && !usadas.has(x.clave) && !(x.reto && retosUsados.has(familiaReto(x.clave)))),
    completo: llenas === total && nTachadas === total,
  };
}

function casilla(c, i, est) {
  const linea = est.enLinea.has(i) ? 'casilla-bingo--linea' : '';
  if (c?.libre) return `<div class="casilla-bingo casilla-bingo--hecha casilla-bingo--libre ${linea}">${t('Libre')} ✦</div>`;
  if (!c && esPasado()) return '<div class="casilla-bingo casilla-bingo--vacia"></div>';
  if (!c) {
    return `<button class="casilla-bingo casilla-bingo--vacia ${eligiendo === i ? 'casilla-bingo--eligiendo' : ''}" type="button" data-elegir-casilla="${i}" aria-label="${t('Elegir qué poner en la casilla {n}', { n: i + 1 })}">${icono('mas')}</button>`;
  }
  const quitar = editar ? `<button class="casilla-bingo__quitar" type="button" data-quitar-casilla="${i}" aria-label="${t('Quitar «{x}» del cartón', { x: esc(c.texto) })}">${icono('cerrar')}</button>` : '';
  const clase = ['casilla-bingo',
    c.tachada ? 'casilla-bingo--hecha' : '', c.lista && !editar ? 'casilla-bingo--lista' : '', linea,
    c.perdida ? 'casilla-bingo--perdida' : '', recienTachada === i ? 'casilla-bingo--tachando' : '',
  ].filter(Boolean).join(' ');
  const progreso = c.progreso && !c.tachada && !c.lista ? `
    <span class="casilla-bingo__progreso"><span class="casilla-bingo__barra"><span style="width:${Math.round((c.progreso.n / c.progreso.de) * 100)}%"></span></span>${c.progreso.n}/${c.progreso.de}</span>` : '';
  const pie = c.lista && !editar ? `<span class="casilla-bingo__tachala">${t('¡Táchala!')}</span>`
    : c.objetivo && c.objetivo !== c.texto ? `<small>${esc(c.objetivo)}</small>` : '';
  const dentro = `<span class="casilla-bingo__texto">${c.reto ? '⚑ ' : ''}${esc(c.texto)}</span>${progreso}${pie}`;
  if (!editar && !esPasado()) {
    if (c.lista) return `<button class="${clase}" type="button" data-tachar="${i}" aria-label="${t('Tachar «{x}»', { x: esc(c.texto) })}">${dentro}</button>`;
    if (c.propia) return `<button class="${clase}" type="button" data-marcar="${i}" aria-pressed="${c.tachada}">${dentro}</button>`;
  }
  return `<div class="${clase}">${dentro}${quitar}</div>`;
}

const NOMBRE_TIPO = {
  get objetivo() { return t('Objetivo entero'); }, get mitad() { return t('A mitad'); }, get hito() { return t('Hito'); },
  get mes() { return t('Mes'); }, get reto() { return t('Reto'); },
};

function htmlElegir(est) {
  if (eligiendo === null) return '';
  const bloque = (grupo, titulo) => {
    const fuentes = new Map();
    est.libres.filter((x) => x.grupo === grupo).forEach((x) => { if (!fuentes.has(x.fuente)) fuentes.set(x.fuente, []); fuentes.get(x.fuente).push(x); });
    if (!fuentes.size) return '';
    return `
      <h3 class="elegir-casilla__grupo">${titulo}</h3>
      ${[...fuentes.entries()].map(([fuente, xs]) => `
        ${grupo === 'app' ? '' : `<p class="lista-sub">${esc(fuente)}</p>`}
        <div class="opciones-casilla">${xs.map((x) => `
          <button class="opcion-casilla ${x.hecha ? 'opcion-casilla--hecha' : ''}" type="button" data-poner="${esc(x.clave)}">
            <small>${NOMBRE_TIPO[x.tipo]}</small>${x.hecha ? '✓ ' : ''}${esc(x.texto)}
          </button>`).join('')}</div>`).join('')}`;
  };
  const contenido = bloque('objetivos', `◎ ${t('De tus objetivos')}`)
    + bloque('habitos', `⚑ ${t('Retos con tus hábitos')}`)
    + bloque('app', `✦ ${t('Retos de la app')}`);
  return `
    <section class="tarjeta elegir-casilla" aria-labelledby="titulo-elegir">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-elegir">${t('¿Qué pongo en esta casilla?')}</h2>
        <button class="boton-icono boton-icono--visible" type="button" data-cerrar-elegir aria-label="${t('Cerrar')}">${icono('cerrar')}</button>
      </div>
      <p class="texto-suave">${t('Los retos empiezan a contar desde hoy.')}</p>
      ${contenido || `<p class="vacio">${t('Ya está en el cartón todo lo que te puedo proponer. Escribe una casilla propia.')}</p>`}
      <form class="nueva-tarea" data-accion="propia">
        <input class="campo" name="texto" maxlength="60" autocomplete="off" placeholder="${t('O escribe una casilla propia')}" aria-label="${t('Casilla propia')}">
        <button class="boton-redondo" type="submit" aria-label="${t('Poner en el cartón')}">${icono('mas')}</button>
      </form>
    </section>`;
}

// La celebración: un «¡BINGO!» grande con confeti de papel. Se cierra sola o tocándola.
function htmlFiesta() {
  if (!fiesta) return '';
  const colores = ['rosa', 'amarillo', 'azul', 'verde', 'lila', 'melocoton'];
  const confeti = Array.from({ length: 36 }, (_, i) => `<span style="--x:${(i * 37) % 100}%; --r:${(i * 53) % 360}deg; --t:${1.4 + ((i * 7) % 10) / 10}s; --d:${((i * 13) % 8) / 20}s; background: var(--${colores[i % colores.length]}-fuerte)"></span>`).join('');
  return `
    <div class="bingo-fiesta" data-cerrar-fiesta role="status">
      <div class="bingo-fiesta__confeti" aria-hidden="true">${confeti}</div>
      <div class="bingo-fiesta__monigote">${monigoteSVG(miMonigote(), { tam: 110, anim: 'celebra', mascota: false })}</div>
      <p class="bingo-fiesta__texto">${fiesta === 'carton' ? t('¡Cartón completo!') : t('¡BINGO!')}</p>
      <p class="bingo-fiesta__sub">${fiesta === 'carton' ? t('Has tachado todas las casillas. ¡Qué maravilla!') : t('Has completado una línea.')}</p>
    </div>`;
}

function html() {
  const est = estado();
  const n = est.tamano;
  const nLineas = est.lineas.length;
  let aviso = '';
  if (esPasado()) aviso = `<p class="bingo-aviso">${t('Así quedó tu cartón de {anio}.', { anio: anioActual() })}</p>`;
  else if (est.listas && !editar) aviso = `<p class="bingo-aviso bingo-aviso--tachar" role="status">✎ ${tn(est.listas, 'Has cumplido una casilla: ¡tócala para tacharla!', 'Has cumplido {n} casillas: ¡tócalas para tacharlas!')}</p>`;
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
          <p class="cifra__etiqueta">${t('Tachadas')}</p>
          <p class="cifra__valor">${est.nTachadas}<small>/${est.total}</small></p>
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
      ${vacias && est.libres.length && !esPasado() ? `<button class="boton boton--suave bingo-rellenar" type="button" data-rellenar>${icono('varita')} ${tn(vacias, 'Rellenar la casilla vacía', 'Rellenar las {n} casillas vacías')}</button>` : ''}
    </section>

    ${htmlElegir(est)}

    <p class="pista">${t(est.llenas
      ? 'Cuando cumples una casilla (un hito, un mes, la mitad de un objetivo, un reto con tus hábitos…) se queda brillando: tócala y táchala tú. Los retos cuentan desde el día en que los pones. Completa el cartón y crecerá: de 3×3 a 4×4 y a 5×5.'
      : 'Tu cartón sale de tus objetivos, de retos con tus hábitos y de retos de la app: toca una casilla para elegir qué poner, o rellénalo de una vez.')}</p>
    ${htmlFiesta()}`;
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
    recienTachada = null;
    fiesta = null;
    // Pone el bingo al día (el antiguo y el que se marcaba solo), solo una vez, y se guarda.
    if (datos().bingo?.version !== 3) cambiar((d) => { bingoAlDia(d); });

    let finFiesta = null;
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    // Tacha (o destacha, si es propia) y celebra si se cierra una línea o el cartón.
    const tachar = (i, propia) => {
      const antes = estado();
      cambiar((d) => {
        const c = d.bingo.casillas[i];
        if (!c) return;
        if (propia) c.hecha = !c.hecha; else c.tachada = true;
      });
      const despues = estado();
      const tachada = despues.celdas[i]?.tachada;
      recienTachada = tachada ? i : null;
      fiesta = null;
      if (tachada && despues.completo) fiesta = 'carton';
      else if (tachada && despues.lineas.length > antes.lineas.length) fiesta = 'bingo';
      pintar(`[data-marcar="${i}"]`);
      recienTachada = null;
      clearTimeout(finFiesta);
      if (fiesta) finFiesta = setTimeout(() => { fiesta = null; lienzo.querySelector('.bingo-fiesta')?.remove(); }, 3200);
    };

    lienzo.addEventListener('click', (e) => {
      const b = (sel) => e.target.closest(sel);
      let x;
      if (b('[data-cerrar-fiesta]')) { fiesta = null; b('[data-cerrar-fiesta]').remove(); return; }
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
        if (c && i !== null) cambiar((d) => { d.bingo.casillas[i] = casillaDe(c); });
        eligiendo = null;
        pintar();
        lienzo.querySelector('.bingo-carton')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if ((x = b('[data-quitar-casilla]'))) {
        const i = Number(x.dataset.quitarCasilla);
        cambiar((d) => { d.bingo.casillas[i] = null; });
        pintar(`[data-elegir-casilla="${i}"]`);
      } else if ((x = b('[data-tachar]'))) {
        tachar(Number(x.dataset.tachar), false);
      } else if ((x = b('[data-marcar]'))) {
        tachar(Number(x.dataset.marcar), true);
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
