// RUTINAS · una lista de pasos que se marca cada día y empieza de cero al día siguiente
// («Mañana: estirar, desayunar, repasar el día»). Se crean en Hábitos y se marcan allí y en Inicio.
//
//  datos().rutinas = [ { id, nombre, emoji, pasos: [ { id, texto } ] } ]
//  datos().rutinasHechas = { 'AAAA-MM-DD': { idRutina: [ idPaso, … ] } }

import { esc } from './ui.js';
import { datos, cambiar } from './store.js';
import { tr } from './i18n.js';

export const EMOJIS_RUTINA = ['☀️', '🌙', '🏃', '💼', '🧘', '🏠', '📚', '✨'];

export const pasosHechos = (d, r, iso) => (d.rutinasHechas?.[iso]?.[r.id] || []).filter((id) => r.pasos.some((p) => p.id === id));
export const rutinaCompleta = (d, r, iso) => r.pasos.length > 0 && pasosHechos(d, r, iso).length === r.pasos.length;

// Marca o desmarca un paso (dentro de cambiar()).
export function tocarPaso(d, idRutina, idPaso, iso) {
  d.rutinasHechas ||= {};
  const dia = (d.rutinasHechas[iso] ||= {});
  const lista = (dia[idRutina] ||= []);
  const i = lista.indexOf(idPaso);
  if (i >= 0) lista.splice(i, 1); else lista.push(idPaso);
  if (!lista.length) delete dia[idRutina];
  if (!Object.keys(dia).length) delete d.rutinasHechas[iso];
}

// Una rutina plegable con sus pasos para marcar. abierta: si se ve desplegada.
export function htmlRutina(d, r, iso, { abierta = false, editar = false } = {}) {
  const hechos = pasosHechos(d, r, iso);
  const completa = rutinaCompleta(d, r, iso);
  return `
    <details class="rutina ${completa ? 'rutina--completa' : ''}" data-rutina="${r.id}" ${abierta ? 'open' : ''}>
      <summary class="rutina__cabeza">
        <span class="rutina__emoji" aria-hidden="true">${esc(r.emoji || '✨')}</span>
        <span class="rutina__nombre">${esc(r.nombre)}</span>
        <span class="rutina__cuenta">${completa ? `✓ ${tr('hecha')}` : `${hechos.length}/${r.pasos.length}`}</span>
      </summary>
      <div class="rutina__cuerpo">
        <span class="barra rutina__barra"><span style="width:${r.pasos.length ? (hechos.length / r.pasos.length) * 100 : 0}%"></span></span>
        <ul class="rutina__pasos">
          ${r.pasos.map((p) => `
            <li><label class="paso-mini ${hechos.includes(p.id) ? 'paso-mini--hecho' : ''}">
              <input type="checkbox" data-rutina-paso="${r.id}:${p.id}" ${hechos.includes(p.id) ? 'checked' : ''}> ${esc(p.texto)}
            </label></li>`).join('')}
        </ul>
        ${editar ? `<div class="rutina__acciones">
          <button class="boton-mini" type="button" data-editar-rutina="${r.id}">✎ ${tr('Cambiar')}</button>
        </div>` : ''}
      </div>
    </details>`;
}

// Escucha los pasos marcados. iso: función que da el día; pintar(selector) redibuja.
// Recuerda qué rutinas estaban abiertas para que no se cierren al redibujar.
export function conectarRutinas(lienzo, iso, pintar, abiertas) {
  lienzo.addEventListener('change', (e) => {
    const c = e.target.dataset?.rutinaPaso;
    if (!c) return;
    const [idR, idP] = c.split(':');
    abiertas.add(idR);
    cambiar((d) => tocarPaso(d, idR, idP, iso()));
    pintar(`[data-rutina-paso="${c}"]`);
  });
  lienzo.addEventListener('toggle', (e) => {
    const id = e.target.dataset?.rutina;
    if (!id) return;
    if (e.target.open) abiertas.add(id); else abiertas.delete(id);
  }, true);
}

export const hayRutinas = () => (datos().rutinas || []).length > 0;
