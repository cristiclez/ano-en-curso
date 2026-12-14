// Lista de tareas de un día, compartida por Inicio y el Planner.
// Uso:
//   htmlTareas(tareas, { vacio, placeholder, detalles, ocupados })  → HTML
//     detalles: true  → botón para editar duración, importancia, límite y hora,
//                       y el formulario de añadir pide duración e importancia
//     ocupados: [{ nombre, inicio, fin }] → se intercalan en la agenda (minutos)
//   conectarTareas(lienzo, () => fechaISO, pintar)                   → eventos

import { esc } from './ui.js';
import { icono } from './iconos.js';
import { datos, cambiar, nuevoId } from './store.js';
import { aISO, desdeISO, sumarDias, hoyISO } from './fechas.js';
import {
  DURACIONES, IMPORTANCIAS, duracionDe, importanciaDe, aMin, deMin, durTexto,
} from './horario.js';

let editando = null; // id de la tarea que se está editando

const fechaCorta = (iso) => new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric' }).format(desdeISO(iso));

function textoLimite(iso) {
  const hoy = hoyISO();
  if (iso < hoy) return { texto: `venció ${fechaCorta(iso)}`, urgente: true };
  if (iso === hoy) return { texto: 'vence hoy', urgente: true };
  if (iso === aISO(sumarDias(new Date(), 1))) return { texto: 'vence mañana', urgente: true };
  return { texto: `hasta ${fechaCorta(iso)}`, urgente: false };
}

// Detalles bajo el texto: duración, importancia y fecha límite.
function chips(t) {
  const partes = [];
  if (t.duracion) partes.push(`<span class="chip">${durTexto(t.duracion)}</span>`);
  const imp = importanciaDe(t);
  if (t.importancia && imp !== 'media') partes.push(`<span class="chip chip--${imp}"><span class="chip__punto"></span>${IMPORTANCIAS[imp].nombre}</span>`);
  if (t.limite) {
    const l = textoLimite(t.limite);
    partes.push(`<span class="chip ${l.urgente && !t.hecha ? 'chip--urgente' : ''}">⏰ ${l.texto}</span>`);
  }
  if (t.fija && t.hora) partes.push('<span class="chip" title="Hora puesta a mano: el organizador no la mueve">📌 fija</span>');
  return partes.length ? `<span class="tarea__chips">${partes.join('')}</span>` : '';
}

function editor(t) {
  const imp = importanciaDe(t);
  return `
    <li class="tarea-editor">
      <form data-accion="editar-tarea" data-id="${t.id}">
        <label class="campo-etiqueta" for="et-texto">Tarea</label>
        <input class="campo" id="et-texto" name="texto" maxlength="140" value="${esc(t.texto)}" required>
        <div class="tarea-editor__fila">
          <label>Duración
            <select class="campo" name="duracion">
              ${DURACIONES.map((m) => `<option value="${m}" ${m === duracionDe(t) ? 'selected' : ''}>${durTexto(m)}</option>`).join('')}
            </select>
          </label>
          <fieldset class="importancia">
            <legend>Importancia</legend>
            ${Object.entries(IMPORTANCIAS).map(([id, i]) => `
              <label class="importancia__opcion importancia__opcion--${id}">
                <input type="radio" name="importancia" value="${id}" ${id === imp ? 'checked' : ''}>
                <span>${i.nombre}</span>
              </label>`).join('')}
          </fieldset>
        </div>
        <div class="tarea-editor__fila">
          <label>Fecha límite <span class="opcional">(opcional)</span>
            <input class="campo" type="date" name="limite" value="${t.limite || ''}">
          </label>
          <label>Hora fija <span class="opcional">(opcional)</span>
            <input class="campo" type="time" name="hora" step="300" value="${t.fija ? (t.hora || '') : ''}">
          </label>
        </div>
        <p class="nota-pie">Con hora fija, «Organizar mi semana» la deja donde está. Sin ella, la coloca en tu mejor hueco libre.</p>
        <div class="tarea-editor__botones">
          <button class="boton" type="submit">Guardar</button>
          <button class="boton boton--suave" type="button" data-cancelar-tarea>Cancelar</button>
        </div>
      </form>
    </li>`;
}

// Si la tarea viene de un paso de un objetivo, debajo se ve el objetivo.
function item(t, { detalles }) {
  if (editando === t.id) return editor(t);
  const objetivo = t.objetivoId && datos().objetivos.find((o) => o.id === t.objetivoId);
  const hora = t.hora ? `<span class="tarea__hora">${t.hora}<small>${deMin(aMin(t.hora) + duracionDe(t))}</small></span>` : '';
  const imp = importanciaDe(t);
  return `
    <li class="tarea ${t.hecha ? 'tarea--hecha' : ''} ${t.hora ? 'tarea--con-hora' : ''} tarea--${imp}">
      ${hora}
      <label class="casilla">
        <input type="checkbox" data-tarea="${t.id}" ${t.hecha ? 'checked' : ''}>
        <span class="casilla__marca">${icono('check')}</span>
        <span class="tarea__textos">
          <span class="tarea__texto">${esc(t.texto)}</span>
          ${chips(t)}
          ${objetivo ? `<span class="tarea__objetivo">${icono('diana')} ${esc(objetivo.titulo)}</span>` : ''}
        </span>
      </label>
      ${detalles ? `<button class="boton-icono" type="button" data-editar-tarea="${t.id}" aria-label="Editar «${esc(t.texto)}»" title="Duración, importancia, fecha límite y hora">${icono('lapiz')}</button>` : ''}
      ${t.hecha ? '' : `<button class="boton-icono" type="button" data-mover="${t.id}" aria-label="Pasar «${esc(t.texto)}» al día siguiente" title="Pasar al día siguiente">${icono('flecha')}</button>`}
      <button class="boton-icono" type="button" data-borrar="${t.id}" aria-label="Borrar «${esc(t.texto)}»" title="Borrar">${icono('cerrar')}</button>
    </li>`;
}

const filaOcupada = (o) => `
  <li class="ocupado ${o.tipo === 'cita' ? 'ocupado--cita' : ''}">
    <span class="tarea__hora">${deMin(o.inicio)}<small>${deMin(o.fin)}</small></span>
    <span class="ocupado__nombre">${esc(o.nombre)}</span>
  </li>`;

export function htmlTareas(tareas, { vacio, placeholder = 'Añade una tarea', detalles = false, ocupados = [] }) {
  // Agenda: lo que tiene hora (tareas y ocupaciones) por orden; luego lo que no tiene hora.
  const conHora = tareas.filter((t) => t.hora);
  const sinHora = tareas.filter((t) => !t.hora);
  const agenda = [
    ...conHora.map((t) => ({ inicio: aMin(t.hora), html: item(t, { detalles }) })),
    ...(conHora.length || ocupados.length ? ocupados.map((o) => ({ inicio: o.inicio, html: filaOcupada(o) })) : []),
  ].sort((a, b) => a.inicio - b.inicio);
  const hayAgenda = conHora.length > 0;

  const lista = !tareas.length
    ? `<p class="vacio">${vacio}</p>`
    : `${hayAgenda ? `<ul class="lista-tareas agenda">${agenda.map((x) => x.html).join('')}</ul>` : ''}
       ${sinHora.length ? `
         ${hayAgenda ? '<p class="lista-sub">Sin hora</p>' : ''}
         <ul class="lista-tareas">${sinHora.map((t) => item(t, { detalles })).join('')}</ul>` : ''}`;

  const extras = detalles ? `
      <select class="campo campo--mini" name="duracion" aria-label="Duración">
        ${DURACIONES.map((m) => `<option value="${m}" ${m === 30 ? 'selected' : ''}>${durTexto(m)}</option>`).join('')}
      </select>
      <select class="campo campo--mini" name="importancia" aria-label="Importancia">
        <option value="alta">Alta</option>
        <option value="media" selected>Media</option>
        <option value="baja">Baja</option>
      </select>` : '';

  return `
    ${lista}
    <form class="nueva-tarea ${detalles ? 'nueva-tarea--detalles' : ''}" data-accion="tarea">
      <input class="campo" name="texto" maxlength="140" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off">
      ${extras}
      <button class="boton-redondo" type="submit" aria-label="Añadir tarea">${icono('mas')}</button>
    </form>`;
}

// fecha: función que devuelve el día ('AAAA-MM-DD') de la lista que se ve.
export function conectarTareas(lienzo, fecha, pintar) {
  const alCampo = '.nueva-tarea .campo';
  editando = null;

  lienzo.addEventListener('submit', (e) => {
    const accion = e.target.dataset.accion;

    if (accion === 'editar-tarea') {
      e.preventDefault();
      const f = e.target;
      const id = f.dataset.id;
      const texto = f.texto.value.trim();
      if (!texto) return;
      const dia = fecha();
      cambiar((d) => {
        const t = (d.tareas[dia] || []).find((x) => x.id === id);
        if (!t) return;
        t.texto = texto;
        t.duracion = Number(f.duracion.value);
        t.importancia = f.importancia.value;
        if (f.limite.value) t.limite = f.limite.value; else delete t.limite;
        if (f.hora.value) {
          t.hora = f.hora.value;
          t.fija = true;
        } else if (t.fija) {
          delete t.hora;
          delete t.fija;
        }
      });
      editando = null;
      pintar(`[data-editar-tarea="${id}"]`);
      return;
    }

    if (accion !== 'tarea') return;
    e.preventDefault();
    const f = e.target;
    const texto = f.texto.value.trim();
    if (!texto) return;
    const dia = fecha();
    const nueva = { id: nuevoId(), texto, hecha: false };
    if (f.duracion) nueva.duracion = Number(f.duracion.value);
    if (f.importancia) nueva.importancia = f.importancia.value;
    cambiar((d) => {
      (d.tareas[dia] ||= []).push(nueva);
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
    const editar = e.target.closest('[data-editar-tarea]');
    if (editar) {
      editando = editar.dataset.editarTarea;
      pintar('#et-texto');
      return;
    }
    if (e.target.closest('[data-cancelar-tarea]')) {
      const id = editando;
      editando = null;
      pintar(`[data-editar-tarea="${id}"]`);
      return;
    }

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
        // Al cambiar de día, la hora deja de valer.
        delete t.hora;
        delete t.fija;
        const siguiente = aISO(sumarDias(desdeISO(dia), 1));
        (d.tareas[siguiente] ||= []).push(t);
      }
    });
    pintar(alCampo);
  });
}
