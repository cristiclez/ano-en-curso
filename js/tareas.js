// Lista de tareas de un día, compartida por Inicio y el Planner.
// Uso:
//   htmlTareas(tareas, { vacio: 'texto si no hay tareas' })  → HTML
//   conectarTareas(lienzo, () => fechaISO, pintar)           → eventos

import { esc } from './ui.js';
import { icono } from './iconos.js';
import { datos, cambiar, nuevoId } from './store.js';
import { aISO, desdeISO, sumarDias } from './fechas.js';

// Si la tarea viene de un paso de un objetivo, debajo se ve el objetivo.
function item(t) {
  const objetivo = t.objetivoId && datos().objetivos.find((o) => o.id === t.objetivoId);
  return `
    <li class="tarea ${t.hecha ? 'tarea--hecha' : ''}">
      <label class="casilla">
        <input type="checkbox" data-tarea="${t.id}" ${t.hecha ? 'checked' : ''}>
        <span class="casilla__marca">${icono('check')}</span>
        <span class="tarea__textos">
          <span class="tarea__texto">${esc(t.texto)}</span>
          ${objetivo ? `<span class="tarea__objetivo">${icono('diana')} ${esc(objetivo.titulo)}</span>` : ''}
        </span>
      </label>
      ${t.hecha ? '' : `<button class="boton-icono" type="button" data-mover="${t.id}" aria-label="Pasar «${esc(t.texto)}» al día siguiente" title="Pasar al día siguiente">${icono('flecha')}</button>`}
      <button class="boton-icono" type="button" data-borrar="${t.id}" aria-label="Borrar «${esc(t.texto)}»" title="Borrar">${icono('cerrar')}</button>
    </li>`;
}

export function htmlTareas(tareas, { vacio, placeholder = 'Añade una tarea' }) {
  return `
    ${tareas.length
      ? `<ul class="lista-tareas">${tareas.map(item).join('')}</ul>`
      : `<p class="vacio">${vacio}</p>`}
    <form class="nueva-tarea" data-accion="tarea">
      <input class="campo" name="texto" maxlength="140" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off">
      <button class="boton-redondo" type="submit" aria-label="Añadir tarea">${icono('mas')}</button>
    </form>`;
}

// fecha: función que devuelve el día ('AAAA-MM-DD') de la lista que se ve.
export function conectarTareas(lienzo, fecha, pintar) {
  const alCampo = '.nueva-tarea .campo';

  lienzo.addEventListener('submit', (e) => {
    if (e.target.dataset.accion !== 'tarea') return;
    e.preventDefault();
    const texto = e.target.texto.value.trim();
    if (!texto) return;
    const dia = fecha();
    cambiar((d) => {
      (d.tareas[dia] ||= []).push({ id: nuevoId(), texto, hecha: false });
    });
    pintar(alCampo);
  });

  lienzo.addEventListener('change', (e) => {
    const id = e.target.dataset.tarea;
    if (!id) return;
    const dia = fecha();
    cambiar((d) => {
      const t = (d.tareas[dia] || []).find((x) => x.id === id);
      if (!t) return;
      t.hecha = e.target.checked;
      // Si viene de un paso de acción, el paso se marca igual en su objetivo.
      if (t.pasoId) {
        const o = d.objetivos.find((x) => x.id === t.objetivoId);
        const paso = o?.pasos?.find((p) => p.id === t.pasoId);
        if (paso) paso.hecho = t.hecha;
      }
    });
    pintar(`[data-tarea="${id}"]`);
  });

  lienzo.addEventListener('click', (e) => {
    const borrar = e.target.closest('[data-borrar]');
    const mover = e.target.closest('[data-mover]');
    if (!borrar && !mover) return;
    const dia = fecha();
    const id = borrar ? borrar.dataset.borrar : mover.dataset.mover;
    cambiar((d) => {
      const lista = d.tareas[dia] || [];
      const t = lista.find((x) => x.id === id);
      d.tareas[dia] = lista.filter((x) => x.id !== id);
      if (!d.tareas[dia].length) delete d.tareas[dia];
      if (mover && t) {
        const siguiente = aISO(sumarDias(desdeISO(dia), 1));
        (d.tareas[siguiente] ||= []).push(t);
      }
    });
    pintar(alCampo);
  });
}
