// MIS OBJETIVOS · lista con porcentaje y, al elegir uno: su tipo y cómo
// se mide (una vez, una cifra, cada mes o un hábito), cómo será
// conseguirlo, por qué, obstáculos y plan B, hitos y pasos de acción
// (se pueden llevar a las tareas de hoy). Los tipos están en js/metas.js.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar, nuevoId } from '../store.js';
import { AREAS, area as buscarArea } from '../areas.js';
import { progresoObjetivo } from '../calculos.js';
import { hoyISO, desdeISO, diasEntre } from '../fechas.js';
import { icono } from '../iconos.js';
import { tr, locale } from '../i18n.js';
import { TIPOS_OBJETIVO, tipoDe, nombreTipo, mesesDe, nombreMesCorto, semanasCumplidas } from '../metas.js';
import {
  anioPlan, anioDe, objetivosDe, pasadosDe, puedeEmpezar, editable, aniosConAlgo, empezarAnio,
} from '../anio.js';

// Los textos largos del objetivo; se guardan solos mientras escribes.
const TEXTOS = [
  { campo: 'vision', etiqueta: 'Cómo será cuando lo consiga', ejemplo: 'Imagínalo: qué verás, qué sentirás, qué habrá cambiado…' },
  { campo: 'porque', etiqueta: 'Por qué es importante para mí', ejemplo: 'Lo que cambiará en tu vida cuando lo consigas…' },
  { campo: 'obstaculos', etiqueta: 'Qué me puede frenar', ejemplo: 'Falta de tiempo, el cansancio, gastos imprevistos…' },
  { campo: 'planB', etiqueta: 'Mi plan B', ejemplo: 'Si pasa eso, haré…' },
];

// Se recuerdan mientras la app siga abierta.
let seleccionado = null;
let filtro = 'todos';
let editando = false;
let anioVisto = null;      // año de las pastillas (null = el del plan)
let preparando = false;    // abierta la lista de «Empezar el año siguiente»

// Para el buscador: abre ese objetivo (en su año).
export function abrirObjetivo(id, anio) {
  seleccionado = id;
  filtro = 'todos';
  editando = false;
  if (anio) anioVisto = anio;
}

const anioActual = () => (anioVisto && aniosConAlgo().includes(anioVisto) ? anioVisto : anioPlan());

function opcionesTipo(elegido) {
  return TIPOS_OBJETIVO.map((x) => `<option value="${x.id}" ${x.id === elegido ? 'selected' : ''}>${x.nombre}</option>`).join('');
}

const FILTROS = [
  { id: 'todos', nombre: 'Todos' },
  { id: 'marcha', nombre: 'En marcha' },
  { id: 'conseguidos', nombre: 'Conseguidos' },
]; // los nombres se traducen al mostrarlos

function objetivoElegido() {
  const objs = objetivosDe(anioActual());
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
        <span class="objetivo-fila__area">${a.nombre} · ${nombreTipo(o)}</span>
      </button>
    </li>`;
}

// Los que empezaron este año y siguen en uno posterior.
function filaPasado(o) {
  return `
    <li>
      <button class="objetivo-fila objetivo-fila--pasado" type="button" data-ir-anio="${anioDe(o)}" data-elegir="${o.id}">
        <span class="objetivo-fila__cabeza">
          <span class="objetivo-fila__titulo">${esc(o.titulo)}</span>
          <span class="objetivo-fila__pct">→ ${anioDe(o)}</span>
        </span>
        <span class="objetivo-fila__area">${tr('Sigue en {anio}', { anio: anioDe(o) })}</span>
      </button>
    </li>`;
}

function pastillasAnio() {
  const anios = aniosConAlgo();
  if (anios.length < 2) return '';
  return `
    <div class="filtros filtros--anio" role="group" aria-label="${tr('Año')}">
      ${anios.map((a) => `<button class="filtro" type="button" data-anio="${a}" aria-pressed="${a === anioActual()}">${a}</button>`).join('')}
    </div>`;
}

function lista(elegido) {
  const objs = objetivosDe(anioActual());
  const pasados = pasadosDe(anioActual());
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
  if (pasados.length && filtro !== 'conseguidos') contenido += `<ul class="lista-objetivos-grande">${pasados.map(filaPasado).join('')}</ul>`;

  return `
    <section class="tarjeta objetivos-lista">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${tr('Mis objetivos de {anio}', { anio: anioActual() })}</h2>
        <span class="contador">${tr('{x} de {y} conseguidos', { x: conseguidos, y: objs.length })}</span>
      </div>
      ${pastillasAnio()}
      ${editable(anioActual()) ? '' : `<p class="nota-pie">${tr('Así quedó {anio}. Los años pasados se pueden ver, pero no cambiar.', { anio: anioActual() })}</p>`}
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
        <label class="campo-fecha">
          <span>${tr('Tipo')}</span>
          <select class="campo campo--corto" name="tipo" data-tipo-edicion>${opcionesTipo(tipoDe(o))}</select>
        </label>
        <div class="config-tipo" data-config="cifra" ${tipoDe(o) === 'cifra' ? '' : 'hidden'}>
          <label class="campo-fecha"><span>${tr('Cifra que quiero alcanzar')}</span>
            <input class="campo campo--corto" type="number" name="meta" min="0" step="any" inputmode="decimal" value="${o.cifra?.meta ?? ''}" placeholder="3000"></label>
          <label class="campo-fecha"><span>${tr('En qué la mido')}</span>
            <input class="campo campo--corto" name="unidad" maxlength="20" value="${esc(o.cifra?.unidad || '')}" placeholder="${tr('€, libros, km…')}"></label>
        </div>
        <div class="config-tipo" data-config="habito" ${tipoDe(o) === 'habito' ? '' : 'hidden'}>
          <label class="campo-fecha"><span>${tr('Hábito')}</span>
            <select class="campo campo--corto" name="habito">${datos().habitos.length
              ? datos().habitos.map((h) => `<option value="${h.id}" ${h.id === o.habitoId ? 'selected' : ''}>${esc(h.nombre)}</option>`).join('')
              : `<option value="">${tr('Aún no tienes hábitos')}</option>`}</select></label>
          <label class="campo-fecha"><span>${tr('Semanas cumpliendo su meta')}</span>
            <input class="campo campo--corto" type="number" name="semanas" min="1" max="104" value="${o.semanas || 12}"></label>
        </div>
        <p class="nota-pie">${TIPOS_OBJETIVO.find((x) => x.id === tipoDe(o)).ayuda}</p>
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

// Cómo se mide, según el tipo.
function medida(o, conHitos) {
  const tipo = tipoDe(o);
  if (tipo === 'cifra') {
    const c = o.cifra || {};
    if (!(Number(c.meta) > 0)) {
      return `<p class="aviso-medida">${tr('Falta la cifra que quieres alcanzar.')} <button class="enlace-boton" type="button" data-editar-objetivo>${tr('Ponerla')}</button></p>`;
    }
    const num = (n) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(Number(n) || 0);
    return `
      <div class="medida">
        <p class="medida__cifra"><strong>${num(c.actual)}</strong> ${tr('de {x}', { x: num(c.meta) })} ${esc(c.unidad || '')}</p>
        <form class="medida__form" data-accion="cifra">
          <input class="campo campo--corto" name="valor" type="number" step="any" inputmode="decimal" aria-label="${tr('Cantidad')}" placeholder="0">
          <button class="boton boton--mini" type="submit" name="modo" value="sumar">${tr('Sumar')}</button>
          <button class="boton boton--mini boton--suave" type="submit" name="modo" value="poner">${tr('Poner total')}</button>
        </form>
      </div>`;
  }
  if (tipo === 'mensual') {
    const actual = hoyISO().slice(0, 7);
    const meses = mesesDe(o);
    const variosAnios = new Set(meses.map((m) => m.slice(0, 4))).size > 1;
    return `
      <div class="medida">
        <p class="etiqueta">${tr('Toca cada mes que lo cumplas')}</p>
        <div class="meses-objetivo">${meses.map((m) => `
          <button class="mes-objetivo ${o.meses?.[m] ? 'mes-objetivo--hecho' : ''} ${m === actual ? 'mes-objetivo--actual' : ''}" type="button" data-mes-objetivo="${m}" aria-pressed="${!!o.meses?.[m]}" ${m > actual ? 'disabled' : ''}>
            ${o.meses?.[m] ? '✓ ' : ''}${nombreMesCorto(m)}${variosAnios ? ` <small>${m.slice(2, 4)}</small>` : ''}
          </button>`).join('')}</div>
      </div>`;
  }
  if (tipo === 'habito') {
    const h = datos().habitos.find((x) => x.id === o.habitoId);
    if (!h) {
      return `<p class="aviso-medida">${tr('Elige qué hábito cuenta para este objetivo.')} <button class="enlace-boton" type="button" data-editar-objetivo>${tr('Elegir')}</button></p>`;
    }
    return `
      <div class="medida">
        <p class="medida__cifra"><strong>${semanasCumplidas(o, datos())}</strong> ${tr('de {x} semanas cumpliendo «{h}»', { x: o.semanas || 12, h: esc(h.nombre) })}</p>
        <p class="nota-pie">${tr('Cuenta cada semana en la que marcas el hábito al menos {n} días. Se marca en Hábitos.', { n: h.metaSemanal || 7 })}</p>
      </div>`;
  }
  return conHitos
    ? `<p class="nota-pie">${tr('El porcentaje se calcula con los hitos cumplidos.')}</p>`
    : `
      <div class="deslizador">
        <label class="etiqueta" for="progreso-manual">${tr('Progreso a mano')}</label>
        <input type="range" id="progreso-manual" min="0" max="100" step="5" value="${o.progreso || 0}" data-campo="progreso">
        <p class="nota-pie">${tr('Si añades hitos, el porcentaje se calculará solo.')}</p>
      </div>`;
}

function detalle(o) {
  if (!o) {
    return `
      <section class="tarjeta objetivos-pista">
        <p>${tr('Piensa en algo que te haría ilusión conseguir antes de que acabe {anio}.', { anio: anioActual() })}</p>
        <p>${tr('Escríbelo en «Nuevo objetivo» y aquí podrás dividirlo en hitos y pasos pequeños.')}</p>
      </section>`;
  }
  const a = buscarArea(o.area);
  const pct = progresoObjetivo(o);
  const conHitos = (o.hitos || []).length > 0;

  const soloVer = !editable(anioDe(o));
  return `
    <section class="tarjeta detalle-objetivo" id="detalle-objetivo" style="--tono: var(--${a.color}); --tono-fuerte: var(--${a.color}-fuerte)">
      <fieldset class="solo-ver" ${soloVer ? 'disabled' : ''}>
      ${cabezaDetalle(o, pct)}
      ${pct === 100 ? `<p class="conseguido">${tr('¡Conseguido! Tómate un momento para celebrarlo. 🎉')}</p>` : ''}
      <div class="barra barra--gruesa"><span data-barra style="width: ${pct}%; background: var(--tono-fuerte)"></span></div>
      ${medida(o, conHitos)}

      <div class="textos-objetivo">
        ${TEXTOS.map((x) => `
          <div class="detalle-objetivo__bloque">
            <label class="etiqueta" for="texto-${x.campo}">${tr(x.etiqueta)}</label>
            <textarea class="campo campo--intencion" id="texto-${x.campo}" data-texto="${x.campo}" maxlength="600"
              placeholder="${tr(x.ejemplo)}">${esc(o[x.campo] || '')}</textarea>
          </div>`).join('')}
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

      ${editando || soloVer ? '' : `
        <div class="detalle-objetivo__acciones">
          <button class="boton boton--suave" type="button" data-editar-objetivo>${icono('lapiz')} ${tr('Editar título, área, fecha y tipo')}</button>
          <button class="boton-texto" type="button" data-eliminar-objetivo>${tr('Eliminar objetivo')}</button>
        </div>`}
      </fieldset>
    </section>`;
}

// ---------- Empezar el año siguiente ----------

function htmlEmpezar() {
  if (!puedeEmpezar()) return '';
  const viejo = anioPlan();
  const nuevo = viejo + 1;
  const sinTerminar = objetivosDe(viejo).filter((o) => progresoObjetivo(o) < 100);
  const yaEs = new Date().getFullYear() >= nuevo;
  if (!preparando) {
    return `
      <section class="tarjeta empezar-anio">
        <p class="empezar-anio__titulo">${yaEs ? tr('¡Empieza {anio}!', { anio: nuevo }) : tr('Se acerca {anio}', { anio: nuevo })}</p>
        <p>${tr('Prepara tu {nuevo}: elige qué objetivos sin terminar te llevas y estrena un bingo. Lo de {viejo} se queda guardado y lo podrás ver cuando quieras.', { nuevo, viejo })}</p>
        <button class="boton" type="button" data-preparar>${tr('Preparar {anio}', { anio: nuevo })}</button>
      </section>`;
  }
  return `
    <section class="tarjeta empezar-anio">
      <p class="empezar-anio__titulo">${tr('¿Qué te llevas a {anio}?', { anio: nuevo })}</p>
      ${sinTerminar.length ? `
        <p>${tr('Marca los objetivos que quieres seguir persiguiendo. Pasan con sus hitos, pasos y lo que ya llevas.')}</p>
        <form data-accion="empezar-anio">
          <ul class="empezar-anio__lista">${sinTerminar.map((o) => `
            <li>
              <label class="casilla">
                <input type="checkbox" name="llevar" value="${o.id}">
                <span class="casilla__marca">${icono('check')}</span>
                <span class="tarea__texto">${esc(o.titulo)} <small>${progresoObjetivo(o)}%</small></span>
              </label>
            </li>`).join('')}</ul>
          <div class="ajuste-botones">
            <button class="boton" type="submit">${tr('Empezar {anio}', { anio: nuevo })}</button>
            <button class="boton boton--suave" type="button" data-no-preparar>${tr('Ahora no')}</button>
          </div>
        </form>` : `
        <p>${tr('¡Has terminado todos tus objetivos de {anio}! Empiezas el año nuevo con la lista en blanco.', { anio: viejo })}</p>
        <form data-accion="empezar-anio">
          <div class="ajuste-botones">
            <button class="boton" type="submit">${tr('Empezar {anio}', { anio: nuevo })}</button>
            <button class="boton boton--suave" type="button" data-no-preparar>${tr('Ahora no')}</button>
          </div>
        </form>`}
    </section>`;
}

function htmlNuevo() {
  return `
      <section class="tarjeta nuevo-objetivo">
        <div class="tarjeta__cabecera"><h2 class="tarjeta__titulo">${tr('Nuevo objetivo')}</h2></div>
        <form class="habito-form" data-accion="nuevo-objetivo">
          <input class="campo" name="titulo" maxlength="100" required placeholder="${tr('Ej.: Ahorrar 3.000 €')}" aria-label="${tr('Título del nuevo objetivo')}" autocomplete="off">
          <select class="campo campo--corto" name="area" aria-label="${tr('Área de vida')}">${opcionesArea('carrera')}</select>
          <select class="campo campo--corto" name="tipo" aria-label="${tr('Tipo')}">${opcionesTipo('puntual')}</select>
          <button class="boton" type="submit">${icono('mas')} ${tr('Añadir')}</button>
        </form>
      </section>`;
}

// ---------- Página completa ----------

function html() {
  const elegido = objetivoElegido();
  return `
    ${cabecera({ etiqueta: 'Mis objetivos', titulo: 'A dónde voy, *y cómo*' })}
    ${htmlEmpezar()}
    <div class="objetivos-rejilla ${editable(anioActual()) ? '' : 'objetivos-rejilla--pasado'}">
      ${lista(elegido)}
      ${detalle(elegido)}
      ${editable(anioActual()) ? htmlNuevo() : ''}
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
      const clave = e.target.dataset.texto;
      if (clave) {
        const texto = e.target.value;
        const id = objetivoElegido()?.id;
        pendiente = () => cambiar((d) => {
          const o = d.objetivos.find((x) => x.id === id);
          if (o) o[clave] = texto;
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
      if (e.target.hasAttribute('data-tipo-edicion')) { // muestra los campos del tipo elegido
        lienzo.querySelectorAll('[data-config]').forEach((x) => { x.hidden = x.dataset.config !== e.target.value; });
        const ayuda = TIPOS_OBJETIVO.find((x) => x.id === e.target.value)?.ayuda;
        const nota = e.target.closest('form').querySelector('.nota-pie');
        if (nota && ayuda) nota.textContent = ayuda;
        return;
      }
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
          d.objetivos.push({ id, titulo, area: form.area.value, tipo: form.tipo.value, anio: anioActual(), creado: hoyISO(), porque: '', fecha: '', progreso: 0, hitos: [], pasos: [] });
        });
        seleccionado = id;
        // Con cifra o hábito, se abre la edición para completar lo que falta.
        editando = ['cifra', 'habito'].includes(form.tipo.value);
        if (editando) { pintar('.editar-objetivo [name="tipo"]'); verDetalle(); return; }
        if (filtro === 'conseguidos') filtro = 'todos';
        pintar('[data-anadir="hitos"] .campo');
        verDetalle();
        return;
      }

      if (form.dataset.accion === 'empezar-anio') {
        const ids = [...form.querySelectorAll('[name="llevar"]:checked')].map((x) => x.value);
        const nuevo = anioPlan() + 1;
        const texto = ids.length
          ? tr('¿Empezar {anio} llevándote {n} objetivos? Tu bingo de {viejo} se guarda y empiezas uno nuevo de 3×3.', { anio: nuevo, n: ids.length, viejo: nuevo - 1 })
          : tr('¿Empezar {anio} sin llevarte ningún objetivo? Tu bingo de {viejo} se guarda y empiezas uno nuevo de 3×3.', { anio: nuevo, viejo: nuevo - 1 });
        if (!confirm(texto)) return;
        cambiar((d) => empezarAnio(d, ids));
        preparando = false;
        anioVisto = null;
        seleccionado = null;
        pintar('.objetivos-lista .tarjeta__titulo');
        return;
      }

      if (form.dataset.accion === 'editar-objetivo') {
        const titulo = form.titulo.value.trim();
        if (!titulo) return;
        conObjetivo((o) => {
          o.titulo = titulo;
          o.area = form.area.value;
          o.fecha = form.fecha.value || '';
          o.tipo = form.tipo.value;
          o.creado ||= hoyISO();
          if (o.tipo === 'cifra') {
            const meta = Number(form.meta.value);
            o.cifra = { actual: o.cifra?.actual || 0, meta: meta > 0 ? meta : 0, unidad: form.unidad.value.trim() };
          }
          if (o.tipo === 'habito') {
            o.habitoId = form.habito.value || null;
            o.semanas = Math.max(1, Math.min(104, Math.round(Number(form.semanas.value) || 12)));
          }
        });
        editando = false;
        pintar('[data-editar-objetivo]');
        return;
      }

      if (form.dataset.accion === 'cifra') {
        const valor = Number(form.valor.value);
        if (form.valor.value === '' || !Number.isFinite(valor)) { form.valor.focus(); return; }
        const poner = e.submitter?.value === 'poner';
        conObjetivo((o) => {
          o.cifra ||= { meta: 0, actual: 0, unidad: '' };
          o.cifra.actual = Math.round(((poner ? 0 : Number(o.cifra.actual) || 0) + valor) * 100) / 100;
        });
        pintar('.medida__form [name="valor"]');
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

      if ((b = el('[data-anio]'))) {
        anioVisto = Number(b.dataset.anio);
        seleccionado = null;
        editando = false;
        pintar(`[data-anio="${anioVisto}"]`);
      } else if (el('[data-preparar]')) {
        preparando = true;
        pintar('[name="llevar"], .empezar-anio .boton');
      } else if (el('[data-no-preparar]')) {
        preparando = false;
        pintar('[data-preparar]');
      } else if ((b = el('[data-filtro]'))) {
        filtro = b.dataset.filtro;
        pintar(`[data-filtro="${filtro}"]`);
      } else if ((b = el('[data-elegir]'))) {
        if (b.dataset.irAnio) anioVisto = Number(b.dataset.irAnio);
        seleccionado = b.dataset.elegir;
        editando = false;
        pintar(`[data-elegir="${seleccionado}"]`);
        verDetalle();
      } else if ((b = el('[data-quitar]'))) {
        const { quitar: tipo, id } = b.dataset;
        conObjetivo((o) => { o[tipo] = (o[tipo] || []).filter((x) => x.id !== id); });
        pintar(`[data-anadir="${tipo}"] .campo`);
      } else if ((b = el('[data-mes-objetivo]'))) {
        const mes = b.dataset.mesObjetivo;
        conObjetivo((o) => {
          o.meses ||= {};
          if (o.meses[mes]) delete o.meses[mes]; else o.meses[mes] = true;
        });
        pintar(`[data-mes-objetivo="${mes}"]`);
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
