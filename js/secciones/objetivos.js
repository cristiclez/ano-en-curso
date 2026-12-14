// MIS OBJETIVOS · lista con porcentaje y, al elegir uno: por qué,
// fecha límite, hitos (calculan el %) y pasos de acción (se pueden
// llevar a las tareas de hoy).

import { cabecera, esc } from '../ui.js';
import { datos, cambiar, nuevoId } from '../store.js';
import { AREAS, area as buscarArea } from '../areas.js';
import { progresoObjetivo } from '../calculos.js';
import { hoyISO, desdeISO, diasEntre } from '../fechas.js';
import { icono } from '../iconos.js';
import { tr, locale } from '../i18n.js';

// Se recuerdan mientras la app siga abierta.
let seleccionado = null;
let filtro = 'todos';
let editando = false;

const FILTROS = [
  { id: 'todos', nombre: 'Todos' },
  { id: 'marcha', nombre: 'En marcha' },
  { id: 'conseguidos', nombre: 'Conseguidos' },
]; // los nombres se traducen al mostrarlos

function objetivoElegido() {
  const objs = datos().objetivos;
  return objs.find((o) => o.id === seleccionado) || objs[0] || null;
}

function fechaBonita(iso) {
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(desdeISO(iso));
}

function opcionesArea(elegida) {
  return AREAS.map((a) => `<option value="${a.id}" ${a.id === elegida ? 'selected' : ''}>${a.nombre}</option>`).join('');
}

// ---------- Lista ----------

function filaObjetivo(o, activo) {
  const a = buscarArea(o.area);
  const pct = progresoObjetivo(o);
  return `
    <li>
      <button class="objetivo-fila ${activo ? 'objetivo-fila--activa' : ''}" type="button" data-elegir="${o.id}" aria-pressed="${activo}">
        <span class="objetivo-fila__cabeza">
          <span class="punto" style="background: var(--${a.color}-fuerte)"></span>
          <span class="objetivo-fila__titulo">${esc(o.titulo)}</span>
          <span class="objetivo-fila__pct">${pct}%</span>
        </span>
        <span class="barra"><span style="width: ${pct}%; background: var(--${a.color}-fuerte)"></span></span>
        <span class="objetivo-fila__area">${a.nombre}</span>
      </button>
    </li>`;
}

function lista(elegido) {
  const objs = datos().objetivos;
  const conseguidos = objs.filter((o) => progresoObjetivo(o) === 100).length;
  const visibles = objs.filter((o) => {
    const pct = progresoObjetivo(o);
    if (filtro === 'marcha') return pct < 100;
    if (filtro === 'conseguidos') return pct === 100;
    return true;
  });

  let contenido;
  if (!objs.length) contenido = `<p class="vacio">${tr('Todavía no hay objetivos. Escribe el primero abajo.')}</p>`;
  else if (!visibles.length) contenido = `<p class="vacio">${tr(filtro === 'conseguidos' ? 'Aún no has completado ninguno. ¡Todo llegará!' : 'Todos tus objetivos están conseguidos. 🎉')}</p>`;
  else contenido = `<ul class="lista-objetivos-grande">${visibles.map((o) => filaObjetivo(o, o.id === elegido?.id)).join('')}</ul>`;

  return `
    <section class="tarjeta objetivos-lista">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${tr('Mis objetivos')}</h2>
        <span class="contador">${tr('{x} de {y} conseguidos', { x: conseguidos, y: objs.length })}</span>
      </div>
      ${objs.length ? `
        <div class="filtros" role="group" aria-label="${tr('Filtrar objetivos')}">
          ${FILTROS.map((f) => `<button class="filtro" type="button" data-filtro="${f.id}" aria-pressed="${filtro === f.id}">${tr(f.nombre)}</button>`).join('')}
        </div>` : ''}
      ${contenido}
    </section>`;
}

// ---------- Hitos y pasos ----------

function listaChequeo(o, tipo) {
  const items = o[tipo] || [];
  const tareasHoy = datos().tareas[hoyISO()] || [];
  const filas = items.map((it) => {
    let accionHoy = '';
    if (tipo === 'pasos' && !it.hecho) {
      accionHoy = tareasHoy.some((t) => t.pasoId === it.id)
        ? `<span class="etiqueta-hoy">${tr('En hoy')}</span>`
        : `<button class="boton-mini" type="button" data-a-hoy="${it.id}" title="${tr('Añadir a las tareas de hoy')}">${icono('calendario')} ${tr('Hoy')}</button>`;
    }
    return `
      <li class="tarea ${it.hecho ? 'tarea--hecha' : ''}">
        <label class="casilla">
          <input type="checkbox" data-check="${tipo}" data-id="${it.id}" ${it.hecho ? 'checked' : ''}>
          <span class="casilla__marca">${icono('check')}</span>
          <span class="tarea__texto">${esc(it.texto)}</span>
        </label>
        ${accionHoy}
        <button class="boton-icono" type="button" data-quitar="${tipo}" data-id="${it.id}" aria-label="${tr('Borrar «{x}»', { x: esc(it.texto) })}">${icono('cerrar')}</button>
      </li>`;
  }).join('');

  const ejemplo = tr(tipo === 'hitos' ? 'Nuevo hito, p. ej. «Primeros 1.000 €»' : 'Nuevo paso, p. ej. «Abrir cuenta de ahorro»');
  return `
    ${items.length ? `<ul class="lista-tareas">${filas}</ul>` : ''}
    <form class="nueva-tarea" data-anadir="${tipo}">
      <input class="campo" name="texto" maxlength="140" placeholder="${ejemplo}" aria-label="${tr(tipo === 'hitos' ? 'Nuevo hito' : 'Nuevo paso de acción')}" autocomplete="off">
      <button class="boton-redondo" type="submit" aria-label="${tr('Añadir')}">${icono('mas')}</button>
    </form>`;
}

// ---------- Detalle del objetivo elegido ----------

function cabezaDetalle(o, pct) {
  if (editando) {
    return `
      <form class="habito-form editar-objetivo" data-accion="editar-objetivo">
        <input class="campo" name="titulo" maxlength="100" required value="${esc(o.titulo)}" aria-label="${tr('Título del objetivo')}">
        <select class="campo campo--corto" name="area" aria-label="${tr('Área de vida')}">${opcionesArea(o.area)}</select>
        <label class="campo-fecha">
          <span>${tr('Fecha límite')}</span>
          <input class="campo campo--corto" type="date" name="fecha" value="${o.fecha || ''}">
        </label>
        <button class="boton" type="submit">${tr('Guardar')}</button>
        <button class="boton boton--suave" type="button" data-cancelar-edicion>${tr('Cancelar')}</button>
      </form>`;
  }

  let plazo = '';
  if (o.fecha) {
    const dias = diasEntre(new Date(), desdeISO(o.fecha));
    const cuando = dias > 1 ? tr('quedan {n} días', { n: dias }) : dias === 1 ? tr('queda 1 día') : tr(dias === 0 ? 'es hoy' : 'la fecha ya pasó');
    plazo = `<p class="detalle-objetivo__plazo">${tr('Hasta el {fecha}', { fecha: fechaBonita(o.fecha) })} · ${cuando}</p>`;
  }
  return `
    <div class="detalle-objetivo__cabeza">
      <div>
        <p class="tarjeta__sub">${buscarArea(o.area).nombre}</p>
        <h2 class="detalle-objetivo__titulo">${esc(o.titulo)}</h2>
        ${plazo}
      </div>
      <p class="detalle-objetivo__pct" data-pct>${pct}<small>%</small></p>
    </div>`;
}

function detalle(o) {
  if (!o) {
    return `
      <section class="tarjeta objetivos-pista">
        <p>${tr('Piensa en algo que te haría ilusión conseguir antes de que acabe 2027.')}</p>
        <p>${tr('Escríbelo en «Nuevo objetivo» y aquí podrás dividirlo en hitos y pasos pequeños.')}</p>
      </section>`;
  }
  const a = buscarArea(o.area);
  const pct = progresoObjetivo(o);
  const conHitos = (o.hitos || []).length > 0;

  return `
    <section class="tarjeta detalle-objetivo" id="detalle-objetivo" style="--tono: var(--${a.color}); --tono-fuerte: var(--${a.color}-fuerte)">
      ${cabezaDetalle(o, pct)}
      ${pct === 100 ? `<p class="conseguido">${tr('¡Conseguido! Tómate un momento para celebrarlo. 🎉')}</p>` : ''}
      <div class="barra barra--gruesa"><span data-barra style="width: ${pct}%; background: var(--tono-fuerte)"></span></div>
      ${conHitos
        ? `<p class="nota-pie">${tr('El porcentaje se calcula con los hitos cumplidos.')}</p>`
        : `
          <div class="deslizador">
            <label class="etiqueta" for="progreso-manual">${tr('Progreso a mano')}</label>
            <input type="range" id="progreso-manual" min="0" max="100" step="5" value="${o.progreso || 0}" data-campo="progreso">
            <p class="nota-pie">${tr('Si añades hitos, el porcentaje se calculará solo.')}</p>
          </div>`}

      <div class="detalle-objetivo__bloque">
        <label class="etiqueta" for="porque">${tr('Por qué es importante para mí')}</label>
        <textarea class="campo campo--intencion" id="porque" data-campo="porque" maxlength="500"
          placeholder="${tr('Lo que cambiará en tu vida cuando lo consigas…')}">${esc(o.porque || '')}</textarea>
      </div>

      <div class="detalle-objetivo__bloque">
        <p class="etiqueta">${tr('Hitos')}</p>
        ${listaChequeo(o, 'hitos')}
      </div>

      <div class="detalle-objetivo__bloque">
        <p class="etiqueta">${tr('Pasos de acción')}</p>
        ${listaChequeo(o, 'pasos')}
        <p class="consejo">${tr('Pulsa «Hoy» para llevar un paso a tus tareas de hoy. Cuando lo taches allí, se marcará aquí.')}</p>
      </div>

      ${editando ? '' : `
        <div class="detalle-objetivo__acciones">
          <button class="boton boton--suave" type="button" data-editar-objetivo>${icono('lapiz')} ${tr('Editar título, área y fecha')}</button>
          <button class="boton-texto" type="button" data-eliminar-objetivo>${tr('Eliminar objetivo')}</button>
        </div>`}
    </section>`;
}

// ---------- Página completa ----------

function html() {
  const elegido = objetivoElegido();
  return `
    ${cabecera({ etiqueta: 'Mis objetivos', titulo: 'A dónde voy, *y cómo*' })}
    <div class="objetivos-rejilla">
      ${lista(elegido)}
      ${detalle(elegido)}
      <section class="tarjeta nuevo-objetivo">
        <div class="tarjeta__cabecera"><h2 class="tarjeta__titulo">${tr('Nuevo objetivo')}</h2></div>
        <form class="habito-form" data-accion="nuevo-objetivo">
          <input class="campo" name="titulo" maxlength="100" required placeholder="${tr('Ej.: Ahorrar 3.000 €')}" aria-label="${tr('Título del nuevo objetivo')}" autocomplete="off">
          <select class="campo campo--corto" name="area" aria-label="${tr('Área de vida')}">${opcionesArea('carrera')}</select>
          <button class="boton" type="submit">${icono('mas')} ${tr('Añadir')}</button>
        </form>
      </section>
    </div>`;
}

// ---------- Interacción ----------

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus({ preventScroll: true });
    };
    const conObjetivo = (fn) => cambiar((d) => {
      const o = d.objetivos.find((x) => x.id === objetivoElegido()?.id);
      if (o) fn(o, d);
    });
    const verDetalle = () => {
      const panel = lienzo.querySelector('#detalle-objetivo');
      if (panel && panel.getBoundingClientRect().top > window.innerHeight * 0.6) {
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    // «Por qué» se guarda mientras escribes; si se pulsa algo antes, al momento.
    let pendiente = null;
    let espera;
    const guardarTexto = () => {
      clearTimeout(espera);
      if (pendiente) pendiente();
      pendiente = null;
    };

    lienzo.addEventListener('input', (e) => {
      const campo = e.target.dataset.campo;
      if (campo === 'porque') {
        const texto = e.target.value;
        const id = objetivoElegido()?.id;
        pendiente = () => cambiar((d) => {
          const o = d.objetivos.find((x) => x.id === id);
          if (o) o.porque = texto;
        });
        clearTimeout(espera);
        espera = setTimeout(guardarTexto, 400);
      }
      if (campo === 'progreso') {
        // Mientras se arrastra, solo se actualiza lo que se ve.
        const v = Number(e.target.value);
        lienzo.querySelector('[data-pct]').innerHTML = `${v}<small>%</small>`;
        lienzo.querySelector('[data-barra]').style.width = `${v}%`;
      }
    });

    lienzo.addEventListener('change', (e) => {
      if (e.target.dataset.campo === 'progreso') {
        const v = Number(e.target.value);
        conObjetivo((o) => { o.progreso = v; });
        pintar('#progreso-manual');
        return;
      }
      const tipo = e.target.dataset.check;
      if (!tipo) return;
      const id = e.target.dataset.id;
      const hecho = e.target.checked;
      conObjetivo((o, d) => {
        const it = (o[tipo] || []).find((x) => x.id === id);
        if (it) it.hecho = hecho;
        // Si el paso está en el planner, se marca también allí.
        if (tipo === 'pasos') {
          Object.values(d.tareas).flat().filter((t) => t.pasoId === id).forEach((t) => { t.hecha = hecho; });
        }
      });
      pintar(`[data-check="${tipo}"][data-id="${id}"]`);
    });

    lienzo.addEventListener('submit', (e) => {
      e.preventDefault();
      guardarTexto();
      const form = e.target;

      if (form.dataset.accion === 'nuevo-objetivo') {
        const titulo = form.titulo.value.trim();
        if (!titulo) return;
        const id = nuevoId();
        cambiar((d) => {
          d.objetivos.push({ id, titulo, area: form.area.value, porque: '', fecha: '', progreso: 0, hitos: [], pasos: [] });
        });
        seleccionado = id;
        editando = false;
        if (filtro === 'conseguidos') filtro = 'todos';
        pintar('[data-anadir="hitos"] .campo');
        verDetalle();
        return;
      }

      if (form.dataset.accion === 'editar-objetivo') {
        const titulo = form.titulo.value.trim();
        if (!titulo) return;
        conObjetivo((o) => {
          o.titulo = titulo;
          o.area = form.area.value;
          o.fecha = form.fecha.value || '';
        });
        editando = false;
        pintar('[data-editar-objetivo]');
        return;
      }

      const tipo = form.dataset.anadir;
      if (tipo) {
        const texto = form.texto.value.trim();
        if (!texto) return;
        conObjetivo((o) => { (o[tipo] ||= []).push({ id: nuevoId(), texto, hecho: false }); });
        pintar(`[data-anadir="${tipo}"] .campo`);
      }
    });

    lienzo.addEventListener('click', (e) => {
      if (e.target.closest('button')) guardarTexto();
      const el = (sel) => e.target.closest(sel);
      let b;

      if ((b = el('[data-filtro]'))) {
        filtro = b.dataset.filtro;
        pintar(`[data-filtro="${filtro}"]`);
      } else if ((b = el('[data-elegir]'))) {
        seleccionado = b.dataset.elegir;
        editando = false;
        pintar(`[data-elegir="${seleccionado}"]`);
        verDetalle();
      } else if ((b = el('[data-quitar]'))) {
        const { quitar: tipo, id } = b.dataset;
        conObjetivo((o) => { o[tipo] = (o[tipo] || []).filter((x) => x.id !== id); });
        pintar(`[data-anadir="${tipo}"] .campo`);
      } else if ((b = el('[data-a-hoy]'))) {
        const pasoId = b.dataset.aHoy;
        const hoy = hoyISO();
        conObjetivo((o, d) => {
          const paso = o.pasos.find((p) => p.id === pasoId);
          if (paso) (d.tareas[hoy] ||= []).push({ id: nuevoId(), texto: paso.texto, hecha: false, objetivoId: o.id, pasoId });
        });
        pintar('[data-anadir="pasos"] .campo');
      } else if (el('[data-editar-objetivo]')) {
        editando = true;
        pintar('.editar-objetivo [name="titulo"]');
      } else if (el('[data-cancelar-edicion]')) {
        editando = false;
        pintar('[data-editar-objetivo]');
      } else if (el('[data-eliminar-objetivo]')) {
        const o = objetivoElegido();
        if (!o || !confirm(tr('¿Eliminar «{x}» con sus hitos y pasos? No se puede deshacer.', { x: o.titulo }))) return;
        cambiar((d) => { d.objetivos = d.objetivos.filter((x) => x.id !== o.id); });
        seleccionado = null;
        pintar();
      }
    });

    pintar();
  },
};
