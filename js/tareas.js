// Lista de tareas de un día, compartida por Inicio y Mi agenda.
// Uso:
//   htmlTareas(tareas, { vacio, placeholder, detalles, ocupados, formulario })  → HTML (formulario: false = sin «añadir»)
//     detalles: true  → botón para editar duración, importancia, límite y hora,
//                       y el formulario de añadir pide duración e importancia
//     ocupados: [{ nombre, inicio, fin }] → se intercalan en la agenda (minutos)
//   conectarTareas(lienzo, () => fechaISO, pintar)                   → eventos
// La casilla tacha la tarea; tocar su texto abre la ficha (js/ficha.js).

import { esc } from './ui.js';
import { icono } from './iconos.js';
import { datos, cambiar, nuevoId } from './store.js';
import {
  aISO, desdeISO, sumarDias, hoyISO, DIAS_CORTOS, nombreDiaSemana, fechaCorta as fechaCortaDe,
} from './fechas.js';
import {
  DURACIONES, IMPORTANCIAS, duracionDe, importanciaDe, aMin, deMin, durTexto,
} from './horario.js';
import { reglaDe, describir, guardarRepeticion } from './repetidas.js';
import { tr, tn } from './i18n.js';
import { conectarFichas, datosInfo } from './ficha.js';

// Tareas sin hacer de días anteriores (de los últimos 60 días; las que se repiten no, porque vuelven solas).
export function atrasadas(d) {
  const hoy = hoyISO();
  const desde = aISO(sumarDias(new Date(), -60));
  return Object.entries(d.tareas || {})
    .filter(([iso]) => iso < hoy && iso >= desde)
    .flatMap(([iso, lista]) => lista.filter((x) => !x.hecha && !x.repetidaId).map((t) => ({ t, iso })))
    .sort((a, b) => a.iso.localeCompare(b.iso));
}

export function htmlAtrasadas(d) {
  const lista = atrasadas(d);
  if (!lista.length) return '';
  const nombres = lista.slice(0, 3).map(({ t, iso }) => `<button class="enlace-boton" type="button" data-ficha="t:${t.id}">${esc(t.texto)}</button> <small>(${fechaCorta(iso)})</small>`).join(' · ');
  return `
    <div class="atrasadas" role="note">
      <p>⏳ ${tn(lista.length, 'Tienes {n} tarea de días anteriores:', 'Tienes {n} tareas de días anteriores:')} ${nombres}${lista.length > 3 ? ` ${tr('y {n} más', { n: lista.length - 3 })}` : ''}</p>
      <button class="boton boton--suave boton--mini" type="button" data-pasar-atrasadas>${tr('Pasar a hoy')}</button>
    </div>`;
}

// ---------- Cerrar el día ----------
// Desde las 19:00, si quedan tareas de hoy sin hacer: ¿qué hacemos con ellas?
const CLAVE_CERRADO = 'ano-en-curso:dia-cerrado';

export function htmlCerrarDia(d, ahora = new Date()) {
  const hoy = hoyISO();
  if (ahora.getHours() < 19 || localStorage.getItem(CLAVE_CERRADO) === hoy) return '';
  const todas = d.tareas[hoy] || [];
  const quedan = todas.filter((x) => !x.hecha && !x.repetidaId);
  if (!quedan.length) return '';
  const hechas = todas.filter((x) => x.hecha).length;
  const repes = todas.filter((x) => !x.hecha && x.repetidaId).length;
  return `
    <section class="tarjeta cerrar-dia" aria-labelledby="titulo-cerrar-dia">
      <h2 class="tarjeta__titulo" id="titulo-cerrar-dia">🌙 ${tr('Cerrar el día')}</h2>
      <p class="cerrar-dia__texto">${tr('Has hecho {h} de {n}. ¿Qué hacemos con lo que queda?', { h: hechas, n: todas.length })}</p>
      <ul class="cerrar-dia__lista">
        ${quedan.map((x) => `
          <li>
            <button class="cerrar-dia__nombre boton-plano" type="button" data-ficha="t:${x.id}">${esc(x.texto)}</button>
            <span class="cerrar-dia__botones">
              <button class="boton-mini" type="button" data-cerrar-manana="${x.id}">${tr('Mañana')}</button>
              <button class="boton-mini" type="button" data-cerrar-sindia="${x.id}">${tr('Sin día')}</button>
              <button class="boton-icono boton-icono--visible" type="button" data-cerrar-borrar="${x.id}" aria-label="${tr('Borrar «{x}»', { x: esc(x.texto) })}" title="${tr('Borrar')}">${icono('cerrar')}</button>
            </span>
          </li>`).join('')}
      </ul>
      ${repes ? `<p class="nota-pie">${tn(repes, 'Además queda {n} que se repite: esa vuelve sola.', 'Además quedan {n} que se repiten: esas vuelven solas.')}</p>` : ''}
      <div class="cerrar-dia__pie">
        ${quedan.length > 1 ? `<button class="boton boton--mini" type="button" data-cerrar-todo>${tr('Todo a mañana')}</button>` : ''}
        <button class="boton boton--suave boton--mini" type="button" data-cerrar-listo>${tr('Así está bien por hoy')}</button>
      </div>
    </section>`;
}

// Saca una tarea de hoy y la pone mañana o sin día (sin hora).
function moverDeHoy(d, id, destino) {
  const hoy = hoyISO();
  const lista = d.tareas[hoy] || [];
  const t = lista.find((x) => x.id === id);
  if (!t) return;
  d.tareas[hoy] = lista.filter((x) => x.id !== id);
  if (!d.tareas[hoy].length) delete d.tareas[hoy];
  delete t.hora;
  delete t.fija;
  if (destino === 'sin-dia') (d.sinDia ||= []).push(t);
  else (d.tareas[aISO(sumarDias(new Date(), 1))] ||= []).push(t);
}

let editando = null; // id de la tarea que se está editando

// Abre el editor de una tarea (lo usa Mi agenda desde «No caben»).
export function abrirEditor(id) {
  editando = id;
}

const TAMANOS_PARTE = [30, 60, 90, 120];

const fechaCorta = (iso) => fechaCortaDe(desdeISO(iso));

export function textoLimite(iso) {
  const hoy = hoyISO();
  if (iso < hoy) return { texto: tr('venció {fecha}', { fecha: fechaCorta(iso) }), urgente: true };
  if (iso === hoy) return { texto: tr('vence hoy'), urgente: true };
  if (iso === aISO(sumarDias(new Date(), 1))) return { texto: tr('vence mañana'), urgente: true };
  return { texto: tr('hasta {fecha}', { fecha: fechaCorta(iso) }), urgente: false };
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
  if (t.pasos?.length) partes.push(`<span class="chip">☑ ${t.pasos.filter((x) => x.hecho).length}/${t.pasos.length}</span>`);
  if (t.nota) partes.push(`<span class="chip" title="${tr('Tiene notas')}">✎ ${tr('notas')}</span>`);
  if (t.fija && t.hora) partes.push(`<span class="chip" title="${tr('Hora puesta a mano: el organizador no la mueve')}">📌 ${tr('fija')}</span>`);
  const regla = reglaDe(t);
  if (regla) partes.push(`<span class="chip chip--repite" title="${tr('Se repite')}">↻ ${describir(regla)}</span>`);
  return partes.length ? `<span class="tarea__chips">${partes.join('')}</span>` : '';
}

// Bloque «Repetir» del editor. dia: el día de la tarea.
function bloqueRepetir(t, dia) {
  const r = reglaDe(t);
  const modo = !r ? 'no' : r.tipo === 'mensual' ? 'mes' : (r.dias.length === 7 && (r.cada || 1) === 1 ? 'dia' : 'semana');
  const diaSem = (desdeISO(dia).getDay() + 6) % 7;
  const dias = r?.dias || [diaSem];
  const cada = r?.cada || 1;
  const diaMes = r?.diaMes || desdeISO(dia).getDate();
  return `
    <fieldset class="repetir" data-modo="${modo}">
      <legend>${tr('Repetir')}</legend>
      <select class="campo" name="repetir" aria-label="${tr('Cómo se repite')}">
        <option value="no" ${modo === 'no' ? 'selected' : ''}>${tr('No se repite')}</option>
        <option value="dia" ${modo === 'dia' ? 'selected' : ''}>${tr('Cada día')}</option>
        <option value="semana" ${modo === 'semana' ? 'selected' : ''}>${tr('Ciertos días de la semana')}</option>
        <option value="mes" ${modo === 'mes' ? 'selected' : ''}>${tr('Una vez al mes')}</option>
      </select>
      <div class="repetir__semana">
        <div class="dias-chips" role="group" aria-label="${tr('Días')}">
          ${DIAS_CORTOS.map((n, i) => `
            <label class="dia-chip" title="${nombreDiaSemana(i)}">
              <input type="checkbox" name="rdias" value="${i}" ${dias.includes(i) ? 'checked' : ''}><span>${n}</span>
            </label>`).join('')}
        </div>
        <select class="campo campo--mini" name="rcada" aria-label="${tr('Cada cuántas semanas')}">
          ${[1, 2, 3, 4].map((n) => `<option value="${n}" ${n === cada ? 'selected' : ''}>${n === 1 ? tr('todas las semanas') : tr('cada {n} semanas', { n })}</option>`).join('')}
        </select>
      </div>
      <label class="repetir__mes">${tr('El día {campo} de cada mes', { campo: `<input class="campo campo--mini" type="number" name="rdiames" min="1" max="31" value="${diaMes}">` })}</label>
      <p class="nota-pie repetir__nota">${tr('Aparecerá sola en tu agenda, de este día en adelante. Si la cambias, cambian también las próximas.')}</p>
    </fieldset>`;
}

// Fila «Dividir en partes» (solo si la tarea dura al menos 1 h).
function bloqueDividir(t) {
  const dur = duracionDe(t);
  const tamanos = TAMANOS_PARTE.filter((m) => m < dur);
  if (dur < 60 || t.hecha) return '';
  return `
    <div class="dividir">
      <label for="et-dividir">${tr('Dividir en partes de')}</label>
      <select class="campo campo--mini" id="et-dividir" name="tamano">
        ${tamanos.map((m) => `<option value="${m}" ${m === Math.min(120, tamanos.at(-1)) ? 'selected' : ''}>${durTexto(m)}</option>`).join('')}
      </select>
      <button class="boton boton--suave" type="button" data-dividir="${t.id}">${tr('Dividir')}</button>
    </div>`;
}

function editor(t, dia) {
  const imp = importanciaDe(t);
  const durs = DURACIONES.includes(duracionDe(t)) ? DURACIONES : [...DURACIONES, duracionDe(t)].sort((a, b) => a - b);
  return `
    <li class="tarea-editor">
      <form data-accion="editar-tarea" data-id="${t.id}">
        <label class="campo-etiqueta" for="et-texto">${tr('Tarea')}</label>
        <input class="campo" id="et-texto" name="texto" maxlength="140" value="${esc(t.texto)}" required>
        <div class="tarea-editor__fila">
          <label>${tr('Duración')}
            <select class="campo" name="duracion">
              ${durs.map((m) => `<option value="${m}" ${m === duracionDe(t) ? 'selected' : ''}>${durTexto(m)}</option>`).join('')}
            </select>
          </label>
          <fieldset class="importancia">
            <legend>${tr('Importancia')}</legend>
            ${Object.entries(IMPORTANCIAS).map(([id, i]) => `
              <label class="importancia__opcion importancia__opcion--${id}">
                <input type="radio" name="importancia" value="${id}" ${id === imp ? 'checked' : ''}>
                <span>${i.nombre}</span>
              </label>`).join('')}
          </fieldset>
        </div>
        <div class="tarea-editor__fila">
          <label>${tr('Fecha límite')} <span class="opcional">${tr('(opcional)')}</span>
            <input class="campo" type="date" name="limite" value="${t.limite || ''}">
          </label>
          <label>${tr('Hora fija')} <span class="opcional">${tr('(opcional)')}</span>
            <input class="campo" type="time" name="hora" step="300" value="${t.fija ? (t.hora || '') : ''}">
          </label>
        </div>
        <p class="nota-pie">${tr('Con hora fija, «Organizar mi semana» la deja donde está. Sin ella, la coloca en tu mejor hueco libre.')}</p>
        <label class="campo-etiqueta" for="et-pasos">${tr('Pasos')} <span class="opcional">${tr('(uno por línea, opcional)')}</span></label>
        <textarea class="campo" id="et-pasos" name="pasos" rows="3" maxlength="1500" placeholder="${tr('Por ejemplo: comprar billetes, hacer la maleta…')}">${esc((t.pasos || []).map((x) => x.texto).join('\n'))}</textarea>
        ${bloqueRepetir(t, dia)}
        ${bloqueDividir(t)}
        <div class="tarea-editor__botones">
          <button class="boton" type="submit">${tr('Guardar')}</button>
          <button class="boton boton--suave" type="button" data-cancelar-tarea>${tr('Cancelar')}</button>
        </div>
      </form>
    </li>`;
}

// Si la tarea viene de un paso de un objetivo, debajo se ve el objetivo.
function item(t, { detalles, dia }) {
  if (editando === t.id && detalles) return editor(t, dia);
  const objetivo = t.objetivoId && datos().objetivos.find((o) => o.id === t.objetivoId);
  const hora = t.hora ? `<span class="tarea__hora">${t.hora}<small>${deMin(aMin(t.hora) + duracionDe(t))}</small></span>` : '';
  const imp = importanciaDe(t);
  return `
    <li class="tarea ${t.hecha ? 'tarea--hecha' : ''} ${t.hora ? 'tarea--con-hora' : ''} tarea--${imp}">
      ${hora}
      <label class="casilla">
        <input type="checkbox" data-tarea="${t.id}" ${t.hecha ? 'checked' : ''} aria-label="${tr('Hecha: {x}', { x: esc(t.texto) })}">
        <span class="casilla__marca">${icono('check')}</span>
      </label>
      <button class="tarea__textos boton-plano" type="button" data-ficha="t:${t.id}" title="${tr('Ver los detalles')}">
        <span class="tarea__texto">${esc(t.texto)}</span>
        ${chips(t)}
        ${objetivo ? `<span class="tarea__objetivo">${icono('diana')} ${esc(objetivo.titulo)}</span>` : ''}
      </button>
      ${detalles ? `<button class="boton-icono" type="button" data-editar-tarea="${t.id}" aria-label="${tr('Editar «{x}»', { x: esc(t.texto) })}" title="${tr('Duración, importancia, fecha límite y hora')}">${icono('lapiz')}</button>` : ''}
      ${t.hecha ? '' : `<button class="boton-icono" type="button" data-mover="${t.id}" aria-label="${tr('Pasar «{x}» al día siguiente', { x: esc(t.texto) })}" title="${tr('Pasar al día siguiente')}">${icono('flecha')}</button>`}
      <button class="boton-icono" type="button" data-borrar="${t.id}" aria-label="${tr('Borrar «{x}»', { x: esc(t.texto) })}" title="${tr('Borrar')}">${icono('cerrar')}</button>
      ${t.pasos?.length ? `
        <ul class="tarea__pasos">
          ${t.pasos.map((x) => `
            <li><label class="paso-mini ${x.hecho ? 'paso-mini--hecho' : ''}">
              <input type="checkbox" data-paso="${t.id}:${x.id}" ${x.hecho ? 'checked' : ''}> ${esc(x.texto)}
            </label></li>`).join('')}
        </ul>` : ''}
    </li>`;
}

const filaOcupada = (o, dia) => `
  <li class="ocupado ${o.tipo === 'cita' ? 'ocupado--cita' : ''} ${o.tipo === 'pareja' ? 'ocupado--pareja' : ''} ${o.tipo === 'plan' ? 'ocupado--plan' : ''} ${o.tipo === 'google' ? 'ocupado--google' : ''}">
    <span class="tarea__hora">${o.inicio <= 0 && o.fin >= 24 * 60 ? `<small>${tr('todo el día')}</small>` : `${deMin(o.inicio)}<small>${deMin(o.fin)}</small>`}</span>
    <button class="ocupado__nombre boton-plano" type="button" ${o.tipo === 'cita' && o.id ? `data-ficha="c:${o.id}"` : `data-info="${datosInfo(o, dia)}"`}>${esc(o.nombre)}</button>
  </li>`;

export function htmlTareas(tareas, {
  vacio, placeholder = tr('Añade una tarea'), detalles = false, ocupados = [], dia = hoyISO(), formulario = true,
}) {
  // Agenda: lo que tiene hora (tareas y ocupaciones) por orden; luego lo que no tiene hora.
  const conHora = tareas.filter((t) => t.hora);
  const sinHora = tareas.filter((t) => !t.hora);
  const agenda = [
    ...conHora.map((t) => ({ inicio: aMin(t.hora), html: item(t, { detalles, dia }) })),
    ...ocupados.map((o) => ({ inicio: o.inicio, html: filaOcupada(o, dia) })),
  ].sort((a, b) => a.inicio - b.inicio);
  const hayAgenda = agenda.length > 0;

  const lista = !tareas.length && !hayAgenda
    ? `<p class="vacio">${vacio}</p>`
    : `${hayAgenda ? `<ul class="lista-tareas agenda">${agenda.map((x) => x.html).join('')}</ul>` : ''}
       ${sinHora.length ? `
         ${hayAgenda ? `<p class="lista-sub">${tr('Sin hora')}</p>` : ''}
         <ul class="lista-tareas">${sinHora.map((t) => item(t, { detalles, dia })).join('')}</ul>` : ''}`;

  const extras = detalles ? `
      <select class="campo campo--mini" name="duracion" aria-label="${tr('Duración')}">
        ${DURACIONES.map((m) => `<option value="${m}" ${m === 30 ? 'selected' : ''}>${durTexto(m)}</option>`).join('')}
      </select>
      <select class="campo campo--mini" name="importancia" aria-label="${tr('Importancia')}">
        <option value="alta">${tr('Alta')}</option>
        <option value="media" selected>${tr('Media')}</option>
        <option value="baja">${tr('Baja')}</option>
      </select>` : '';

  if (!formulario) return lista;
  return `
    ${lista}
    <form class="nueva-tarea ${detalles ? 'nueva-tarea--detalles' : ''}" data-accion="tarea">
      <input class="campo" name="texto" maxlength="140" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off">
      ${extras}
      <button class="boton-redondo" type="submit" aria-label="${tr('Añadir tarea')}">${icono('mas')}</button>
    </form>`;
}

// Lee el bloque «Repetir» del editor → null o { tipo, dias, cada, diaMes }.
function leerRepeticion(f, dia) {
  const modo = f.repetir?.value || 'no';
  if (modo === 'no') return null;
  if (modo === 'dia') return { tipo: 'semanal', dias: [0, 1, 2, 3, 4, 5, 6], cada: 1 };
  if (modo === 'mes') {
    const n = Math.min(31, Math.max(1, Math.round(Number(f.rdiames.value) || desdeISO(dia).getDate())));
    return { tipo: 'mensual', diaMes: n };
  }
  let dias = [...f.querySelectorAll('[name="rdias"]:checked')].map((x) => Number(x.value));
  if (!dias.length) dias = [(desdeISO(dia).getDay() + 6) % 7];
  return { tipo: 'semanal', dias, cada: Number(f.rcada.value) || 1 };
}

// Parte una tarea en trozos de «tamano» minutos: «Pintar (1/4)», «Pintar (2/4)»…
// Se quedan en el mismo día, sin hora, para que el organizador las reparta.
function dividir(d, dia, id, tamano) {
  const lista = d.tareas[dia] || [];
  const pos = lista.findIndex((x) => x.id === id);
  if (pos < 0) return;
  const t = lista[pos];
  const total = duracionDe(t);
  const n = Math.ceil(total / tamano);
  if (n < 2) return;
  const partes = Array.from({ length: n }, (_, i) => {
    const p = {
      id: nuevoId(),
      texto: `${t.texto} (${i + 1}/${n})`,
      hecha: false,
      duracion: i < n - 1 ? tamano : total - tamano * (n - 1),
      importancia: importanciaDe(t),
    };
    if (t.limite) p.limite = t.limite;
    if (t.nota) p.nota = t.nota;
    if (t.objetivoId) p.objetivoId = t.objetivoId;
    // El paso del objetivo se marca al terminar la última parte.
    if (t.pasoId && i === n - 1) p.pasoId = t.pasoId;
    return p;
  });
  lista.splice(pos, 1, ...partes);
}

// fecha: función que devuelve el día ('AAAA-MM-DD') de la lista que se ve.
export function conectarTareas(lienzo, fecha, pintar) {
  const alCampo = '.nueva-tarea .campo';
  editando = null;
  conectarFichas(lienzo);

  // «Cerrar el día»
  lienzo.addEventListener('click', (e) => {
    const b = (sel) => e.target.closest(sel);
    const hoy = hoyISO();
    if (b('[data-cerrar-manana]')) cambiar((d) => moverDeHoy(d, b('[data-cerrar-manana]').dataset.cerrarManana, 'manana'));
    else if (b('[data-cerrar-sindia]')) cambiar((d) => moverDeHoy(d, b('[data-cerrar-sindia]').dataset.cerrarSindia, 'sin-dia'));
    else if (b('[data-cerrar-borrar]')) {
      const id = b('[data-cerrar-borrar]').dataset.cerrarBorrar;
      cambiar((d) => {
        d.tareas[hoy] = (d.tareas[hoy] || []).filter((x) => x.id !== id);
        if (!d.tareas[hoy].length) delete d.tareas[hoy];
      });
    } else if (b('[data-cerrar-todo]')) {
      cambiar((d) => (d.tareas[hoy] || []).filter((x) => !x.hecha && !x.repetidaId).forEach((x) => moverDeHoy(d, x.id, 'manana')));
    } else if (b('[data-cerrar-listo]')) localStorage.setItem(CLAVE_CERRADO, hoy);
    else return;
    pintar();
  });

  // «Pasar a hoy» del aviso de atrasadas: sin hora, al final de hoy.
  lienzo.addEventListener('click', (e) => {
    if (!e.target.closest('[data-pasar-atrasadas]')) return;
    const hoy = hoyISO();
    cambiar((d) => {
      atrasadas(d).forEach(({ t, iso }) => {
        d.tareas[iso] = (d.tareas[iso] || []).filter((x) => x.id !== t.id);
        if (!d.tareas[iso].length) delete d.tareas[iso];
        delete t.hora;
        delete t.fija;
        (d.tareas[hoy] ||= []).push(t);
      });
    });
    pintar();
  });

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
        const antes = t.pasos || [];
        const pasos = f.pasos.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 30)
          .map((texto) => antes.find((x) => x.texto === texto) || { id: nuevoId(), texto, hecho: false });
        if (pasos.length) t.pasos = pasos; else delete t.pasos;
        guardarRepeticion(d, t, dia, leerRepeticion(f, dia));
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
    if (e.target.name === 'repetir') {
      e.target.closest('.repetir').dataset.modo = e.target.value;
      return;
    }
    if (e.target.dataset.paso) {
      const [idT, idP] = e.target.dataset.paso.split(':');
      const dia = fecha();
      cambiar((d) => {
        const t = (d.tareas[dia] || []).find((x) => x.id === idT);
        const paso = t?.pasos?.find((x) => x.id === idP);
        if (!paso) return;
        paso.hecho = e.target.checked;
        // Con todos los pasos hechos, la tarea queda hecha (y al desmarcar uno, vuelve a pendiente).
        const todos = t.pasos.every((x) => x.hecho);
        if (todos !== !!t.hecha) {
          t.hecha = todos;
          const o = t.pasoId && d.objetivos.find((x) => x.id === t.objetivoId);
          const pasoObj = o?.pasos?.find((x) => x.id === t.pasoId);
          if (pasoObj) pasoObj.hecho = t.hecha;
        }
      });
      pintar(`[data-paso="${idT}:${idP}"]`);
      return;
    }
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
    const partir = e.target.closest('[data-dividir]');
    if (partir) {
      const id = partir.dataset.dividir;
      const tamano = Number(partir.closest('form').tamano.value);
      const dia = fecha();
      cambiar((d) => dividir(d, dia, id, tamano));
      editando = null;
      pintar(alCampo);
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
