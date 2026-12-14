// BINGO DE METAS · cartón de 5×5. Modo «Escribir» para rellenar las
// casillas y modo «Marcar» para tacharlas. Cuenta casillas y líneas.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import { lineasBingo } from '../calculos.js';
import { icono } from '../iconos.js';
import { t, tn } from '../i18n.js';

const CENTRO = 12;
let modo = null; // 'marcar' | 'escribir' (se elige solo la primera vez)

function estadoCarton() {
  const { casillas, centroLibre } = datos().bingo;
  const esLibre = (i) => centroLibre && i === CENTRO;
  const hechas = casillas.map((c, i) => esLibre(i) || (c.hecha && !!c.texto.trim()));
  const lineas = lineasBingo(hechas);
  return { casillas, esLibre, hechas, lineas, enLinea: new Set(lineas.flat()) };
}

function casillaMarcar(c, i, est) {
  if (est.esLibre(i)) {
    return `<div class="casilla-bingo casilla-bingo--hecha casilla-bingo--libre ${est.enLinea.has(i) ? 'casilla-bingo--linea' : ''}">${t('Libre')} ✦</div>`;
  }
  const texto = c.texto.trim();
  const hecha = est.hechas[i];
  return `
    <button class="casilla-bingo ${hecha ? 'casilla-bingo--hecha' : ''} ${est.enLinea.has(i) ? 'casilla-bingo--linea' : ''}"
      type="button" data-casilla="${i}" aria-pressed="${hecha}" ${texto ? '' : `disabled aria-label="${t('Casilla vacía')}"`}>
      ${texto ? esc(texto) : '·'}
    </button>`;
}

function casillaEscribir(c, i, est) {
  if (est.esLibre(i)) return `<div class="casilla-bingo casilla-bingo--hecha casilla-bingo--libre">${t('Libre')} ✦</div>`;
  return `
    <label class="casilla-bingo casilla-bingo--editar">
      <span class="sr-only">${t('Casilla {n}', { n: i + 1 })}</span>
      <textarea data-indice="${i}" maxlength="60" placeholder="${t('Escribe…')}">${esc(c.texto)}</textarea>
    </label>`;
}

function html() {
  const est = estadoCarton();
  const conTexto = est.casillas.filter((c, i) => c.texto.trim() || est.esLibre(i)).length;
  if (!modo) modo = conTexto <= 1 ? 'escribir' : 'marcar';
  const nHechas = est.hechas.filter(Boolean).length;
  const nLineas = est.lineas.length;
  const pintarCasilla = modo === 'escribir' ? casillaEscribir : casillaMarcar;

  let aviso = '';
  if (modo === 'marcar' && nHechas === 25) aviso = t('¡Cartón completo! Qué año más bonito. 🎉');
  else if (modo === 'marcar' && nLineas) aviso = tn(nLineas, '¡Bingo! Llevas {n} línea. A por la siguiente.', '¡Bingo! Llevas {n} líneas. A por la siguiente.');

  return `
    ${cabecera({ etiqueta: 'Bingo de metas · 2027', titulo: 'Veinticinco cosas *que me ilusionan*' })}

    <div class="bingo-barra">
      <div class="filtros" role="group" aria-label="${t('Modo del cartón')}">
        <button class="filtro" type="button" data-modo="marcar" aria-pressed="${modo === 'marcar'}">${icono('check')} ${t('Marcar')}</button>
        <button class="filtro" type="button" data-modo="escribir" aria-pressed="${modo === 'escribir'}">${icono('lapiz')} ${t('Escribir')}</button>
      </div>
      <div class="bingo-cifras">
        <div class="cifra cifra--mini" style="background: var(--amarillo)">
          <p class="cifra__etiqueta">${t('Casillas')}</p>
          <p class="cifra__valor">${nHechas}<small>/25</small></p>
        </div>
        <div class="cifra cifra--mini" style="background: var(--rosa)">
          <p class="cifra__etiqueta">${t('Líneas')}</p>
          <p class="cifra__valor">${nLineas}<small>/12</small></p>
        </div>
      </div>
    </div>

    ${aviso ? `<p class="bingo-aviso" role="status">${aviso}</p>` : ''}

    <section class="tarjeta bingo-carton" aria-label="${t('Cartón de bingo')}">
      <div class="bingo">${est.casillas.map((c, i) => pintarCasilla(c, i, est)).join('')}</div>
    </section>

    ${modo === 'escribir'
      ? `<div class="bingo-pie">
          <label class="interruptor">
            <input type="checkbox" data-centro ${datos().bingo.centroLibre ? 'checked' : ''}>
            ${t('Casilla libre en el centro')}
          </label>
          <p class="nota-pie">${t('Se guarda mientras escribes. Ideas: cosas grandes, pequeñas, algunas locas… Cuando acabes, pasa a «Marcar».')}</p>
        </div>`
      : `<p class="pista">${t(conTexto <= 1
          ? 'Tu cartón está vacío. Pulsa «Escribir» para llenarlo.'
          : 'Toca una casilla cuando la consigas. Completa una fila, una columna o una diagonal para cantar bingo.')}</p>`}`;
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    lienzo.addEventListener('click', (e) => {
      const botonModo = e.target.closest('[data-modo]');
      if (botonModo) {
        modo = botonModo.dataset.modo;
        pintar(`[data-modo="${modo}"]`);
        return;
      }
      const casilla = e.target.closest('[data-casilla]');
      if (casilla) {
        const i = Number(casilla.dataset.casilla);
        cambiar((d) => { d.bingo.casillas[i].hecha = !d.bingo.casillas[i].hecha; });
        pintar(`[data-casilla="${i}"]`);
      }
    });

    // Escribir: se guarda en cada tecla, sin redibujar (no se pierde el cursor).
    lienzo.addEventListener('input', (e) => {
      const i = e.target.dataset.indice;
      if (i === undefined) return;
      const texto = e.target.value;
      cambiar((d) => {
        const c = d.bingo.casillas[Number(i)];
        c.texto = texto;
        if (!texto.trim()) c.hecha = false;
      });
    });

    lienzo.addEventListener('change', (e) => {
      if (!e.target.hasAttribute('data-centro')) return;
      cambiar((d) => { d.bingo.centroLibre = e.target.checked; });
      pintar('[data-centro]');
    });

    pintar();
  },
};
