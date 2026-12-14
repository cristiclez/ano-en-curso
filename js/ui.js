// Piezas de interfaz que comparten todas las secciones.

import { icono } from './iconos.js';
import { numeroSemana, rangoSemana } from './fechas.js';
import { t } from './i18n.js';

// Los 6 pasteles, en orden, con su nombre para mostrar.
export const TONOS = [
  { id: 'amarillo', get nombre() { return t('Amarillo'); } },
  { id: 'rosa', get nombre() { return t('Rosa'); } },
  { id: 'azul', get nombre() { return t('Azul'); } },
  { id: 'verde', get nombre() { return t('Verde'); } },
  { id: 'lila', get nombre() { return t('Lila'); } },
  { id: 'melocoton', get nombre() { return t('Melocotón'); } },
];

// Barra ‹ SEMANA 51 · 14 dic – 20 dic 2026 › [Hoy]
// La sección escucha los clics en [data-semana="-1|1"] y [data-ir-hoy].
export function barraSemana(lunes, { mostrarHoy }) {
  return `
    <div class="semana__barra">
      <button class="boton-icono boton-icono--visible" type="button" data-semana="-1" aria-label="${t('Semana anterior')}">${icono('izquierda')}</button>
      <div class="semana__rango">
        <p class="semana__numero">${t('Semana {n}', { n: numeroSemana(lunes) })}</p>
        <p class="semana__fechas">${rangoSemana(lunes)}</p>
      </div>
      ${mostrarHoy ? `<button class="boton boton--suave" type="button" data-ir-hoy>${t('Hoy')}</button>` : ''}
      <button class="boton-icono boton-icono--visible" type="button" data-semana="1" aria-label="${t('Semana siguiente')}">${icono('derecha')}</button>
    </div>`;
}

// Protege el texto que escribe la usuaria antes de meterlo en el HTML.
export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

// Convierte *palabra* en cursiva granate: 'Tu día, *de un vistazo*'
function conCursiva(texto) {
  return texto.replace(/\*(.+?)\*/g, '<em>$1</em>');
}

// Cabecera de sección: etiqueta pequeña en mayúsculas + título serif.
// Los textos fijos se traducen aquí; si llevan datos de ella (Inicio), traducir: false.
export function cabecera({ etiqueta, titulo, traducir = true }) {
  if (traducir) { etiqueta = t(etiqueta); titulo = t(titulo); }
  return `
    <header class="cabecera">
      <p class="cabecera__etiqueta">${etiqueta}</p>
      <h1 class="cabecera__titulo">${conCursiva(titulo)}</h1>
    </header>`;
}

// Tarjeta provisional mientras una sección no está construida.
export function proximamente(descripcion) {
  const tonos = ['amarillo', 'rosa', 'azul', 'verde', 'lila', 'melocoton'];
  return `
    <section class="tarjeta proximamente">
      <div class="paleta" aria-hidden="true">
        ${tonos.map((t) => `<span style="background: var(--${t})"></span>`).join('')}
      </div>
      <h2 class="proximamente__titulo">${t('En *construcción*').replace(/\*(.+?)\*/g, '<em>$1</em>')}</h2>
      <p>${descripcion}</p>
    </section>`;
}
