// PALETA para pintar cosas de la casa y la ciudad: unos colores ya elegidos y un botón para cualquier otro.
// Los botones llevan [data-<atributo>="#rrggbb"] (o "0" = el color de siempre); el libre es un <input type="color" data-<atributo>-libre>.

import { t } from './i18n.js';
import { COLORES_MUEBLE } from './muebles.js';

const NOMBRES = ['Rosa', 'Azul', 'Verde', 'Amarillo', 'Lila', 'Melocotón', 'Crema', 'Gris oscuro', 'Granate', 'Azul marino', 'Verde bosque', 'Rosa claro'];

// actual: el color que tiene ahora ('#rrggbb'); deSiempre: el que trae si no se le pone otro ('' = no se ofrece)
export function paleta(atributo, actual, deSiempre = '') {
  const igual = (c) => String(actual).toLowerCase() === c.toLowerCase();
  const libre = !igual(deSiempre) && !COLORES_MUEBLE.some(igual);
  const boton = (valor, color, nombre) => `<button type="button" class="color-muestra" data-${atributo}="${valor}" style="background:${color}" aria-label="${nombre}" title="${nombre}" aria-pressed="${igual(color)}"></button>`;
  return `
    <div class="tira-colores" role="group" aria-label="${t('Color')}" data-tira="paleta">
      ${deSiempre && !COLORES_MUEBLE.includes(deSiempre) ? boton('0', deSiempre, t('El color de siempre')) : ''}${COLORES_MUEBLE.map((c, i) => boton(c, c, t(NOMBRES[i]))).join('')}
      <label class="color-libre ${libre ? 'color-libre--puesto' : ''}" title="${t('Cualquier color')}"><input type="color" data-${atributo}-libre value="${actual}" aria-label="${t('Cualquier color')}"></label>
    </div>`;
}
