// PLANNER DIARIO · selector de semana, tareas del día elegido
// y resumen de la semana.

import { cabecera, barraSemana, esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import {
  aISO, hoyISO, desdeISO, sumarDias, inicioSemana, fechaLarga, DIAS_CORTOS, numeroSemana, fechaCorta, nombreDia as nombreDeDia,
} from '../fechas.js';
import { tr, tn } from '../i18n.js';
import { htmlTareas, conectarTareas, abrirEditor } from '../tareas.js';
import { asegurarRepetidas, describir, dejarDeRepetir } from '../repetidas.js';
import { icono } from '../iconos.js';
import {
  planDelDia, huecosDelDia, minutosLibres, duracionDe, durTexto, deMin, aMin,
} from '../horario.js';
import { organizar, aplicarPropuesta } from '../organizador.js';
import { htmlDiaPorHoras, htmlSemanaPorHoras } from '../dia-horas.js';
import { conectarAgenda } from '../agenda.js';
import { sugerirDia } from '../apunte.js';
import { todoElDiaGoogle } from '../google.js';
import { lineaGoogle, conectarLineaGoogle } from '../tarjeta-google.js';
import { archivoCalendario, enlaceGoogle, descargar } from '../calendario.js';
import {
  ocupadoPareja, hayDatosPareja, nombrePareja, estadoPareja, alCambiarPareja,
} from '../pareja.js';

// Día elegido. Se recuerda mientras la app siga abierta.
let elegido = hoyISO();

// Para abrir el Planner en un día concreto (lo usa «Mi calendario»).
export function abrirDia(iso) {
  elegido = iso;
}
// Para «Más opciones» de la ventanita de apuntar: ese día en lista, con el editor de la tarea abierto.
export function abrirEnEditor(iso, id) {
  elegido = iso;
  vistaDia = 'lista';
  editorPendiente = id; // se abre al dibujar el Planner (conectarTareas cierra el editor al empezar)
}
let editorPendiente = null;
let propuesta = null; // resultado de «Organizar mi semana», a la espera de aceptarlo
let modo = 'semana'; // 'semana' (Organizar mi semana) o 'hoy' (Reorganizar lo que queda de hoy)
let mensaje = '';
let calendario = false; // panel «Pasar al calendario» abierto
let avisoMin = 10;
let vistaDia = 'horas'; // 'horas' (el día por horas), 'semana' (la semana por horas) o 'lista'

// Tareas pendientes con hora del periodo que se ve (desde hoy si es la semana actual).
function tareasConHora() {
  const p = periodo();
  if (!p) return [];
  const d = datos();
  const lista = [];
  const ahora = new Date();
  const yaPasada = (t, iso) => iso === hoyISO() && t.hora < `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  for (let iso = p.desde; iso <= p.hasta; iso = aISO(sumarDias(desdeISO(iso), 1))) {
    (d.tareas[iso] || []).filter((t) => t.hora && !t.hecha && !yaPasada(t, iso))
      .sort((a, b) => a.hora.localeCompare(b.hora))
      .forEach((t) => lista.push({ t, iso }));
  }
  return lista;
}

const diaCorto = (iso) => fechaCorta(desdeISO(iso));

function htmlCalendario() {
  if (!calendario) return '';
  const lista = tareasConHora();
  const filas = lista.map(({ t, iso }) => `
    <li>
      <span class="propuesta__hora">${diaCorto(iso)} · ${t.hora}</span>
      <span class="propuesta__texto">${esc(t.texto)}</span>
      <a class="boton boton--suave boton--mini" href="${esc(enlaceGoogle(t, iso))}" target="_blank" rel="noopener">${tr('Añadir')}</a>
    </li>`).join('');
  return `
    <section class="tarjeta propuesta" aria-labelledby="titulo-calendario">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-calendario" tabindex="-1">${tr('Pasar a Google Calendar')}</h2>
        <span class="contador">${tn(lista.length, '{n} tarea con hora', '{n} tareas con hora')}</span>
      </div>
      ${!lista.length ? `<p class="vacio">${tr('Aún no hay tareas con hora en estos días. Pulsa antes «Organizar mi semana» para que cada una tenga la suya.')}</p>` : `
        <p class="nota-pie">${tr('Así tu móvil te avisará de cada tarea, aunque no abras la app.')}</p>
        <div class="calendario-opcion">
          <h3 class="propuesta__titulo-dia">${tr('Una a una')} <small>${tr('(desde el móvil)')}</small></h3>
          <p class="nota-pie">${tr('Pulsa «Añadir» y, en Google Calendar, «Guardar». Te avisará según tus avisos habituales de Google Calendar.')}</p>
          <ul class="propuesta__lista calendario-lista">${filas}</ul>
        </div>
        <div class="calendario-opcion">
          <h3 class="propuesta__titulo-dia">${tr('Todas de una vez')} <small>${tr('(desde el portátil)')}</small></h3>
          <div class="calendario-descarga">
            <label>${tr('Avisarme')}
              <select class="campo campo--mini" data-aviso>
                ${[0, 5, 10, 15, 30, 60].map((m) => `<option value="${m}" ${m === avisoMin ? 'selected' : ''}>${m ? tr('{x} antes', { x: durTexto(m) }) : tr('a la hora')}</option>`).join('')}
              </select>
            </label>
            <button class="boton" type="button" data-descargar-ics>${tr('Descargar archivo')}</button>
          </div>
          <ol class="pasos-lista">
            <li>${tr('Pulsa «Descargar archivo».')}</li>
            <li>${tr('Abre <strong>calendar.google.com</strong>, pulsa la rueda ⚙ → <strong>Configuración</strong> → <strong>Importar y exportar</strong>.')}</li>
            <li>${tr('En «Importar», elige el archivo que has descargado y pulsa <strong>Importar</strong>.')}</li>
            <li>${tr('En un minuto estarán en el Google Calendar de tu móvil, con su aviso.')}</li>
          </ol>
          <p class="nota-pie">${tr('Ojo: si después cambias la hora de una tarea, al importar otra vez saldrá como nueva y tendrás que borrar la antigua en Google Calendar.')}</p>
        </div>`}
      <div class="ajuste-botones">
        <button class="boton boton--suave" type="button" data-cerrar-calendario>${tr('Cerrar')}</button>
      </div>
    </section>`;
}

// Lo que se organiza en cada modo. En 'hoy': desde ahora hasta el final del día.
function periodoDe(m) {
  if (m === 'hoy') return { desde: hoyISO(), hasta: hoyISO() };
  return periodo();
}

// Periodo que se organiza: la semana que se ve, desde hoy si es la actual.
function periodo() {
  const lunes = aISO(inicioSemana(desdeISO(elegido)));
  const domingo = aISO(sumarDias(desdeISO(lunes), 6));
  const hoy = hoyISO();
  if (domingo < hoy) return null; // semana pasada
  const desde = lunes > hoy ? lunes : hoy;
  return { desde, hasta: domingo, incluirAtrasadas: desde === hoy };
}

const nombreDia = (iso) => {
  const n = nombreRelativo(iso);
  return `${n[0].toUpperCase()}${n.slice(1)} ${desdeISO(iso).getDate()}`;
};
const desdeTexto = (iso) => (iso === hoyISO() ? tr('hoy') : nombreRelativo(iso).toLowerCase());

function htmlPropuesta() {
  if (!propuesta) return '';
  const { colocadas, noCaben } = propuesta;
  const h = datos().horario;
  const sinHorario = !h.bloques.length && !h.puntuales.length && !h.excepciones.length;

  const porDia = {};
  colocadas.forEach((c) => (porDia[c.dia] ||= []).push(c));
  const dias = Object.entries(porDia).map(([iso, cs]) => `
    <div class="propuesta__dia">
      <h3 class="propuesta__titulo-dia">${nombreDia(iso)}</h3>
      <ul class="propuesta__lista">
        ${cs.map((c) => `
          <li>
            <span class="propuesta__hora">${deMin(c.inicio)}–${deMin(c.fin)}</span>
            <span class="propuesta__texto">${esc(c.texto)}${c.origen !== c.dia ? ` <small>${tr('(antes: {dia})', { dia: desdeTexto(c.origen) })}</small>` : ''}</span>
          </li>`).join('')}
      </ul>
    </div>`).join('');

  const fuera = noCaben.length ? `
    <div class="propuesta__nocaben" role="note">
      <h3 class="propuesta__titulo-dia">${tr('No caben ({n})', { n: noCaben.length })}</h3>
      <ul class="propuesta__lista">
        ${noCaben.map((n) => `
          <li>
            <span class="propuesta__texto"><strong>${esc(n.texto)}</strong> · ${n.motivo}</span>
            ${n.larga ? `<button class="boton boton--suave boton--mini" type="button" data-partir="${n.id}" data-origen="${n.origen}">${tr('Dividir')}</button>` : ''}
          </li>`).join('')}
      </ul>
      <p class="nota-pie">${tr(modo === 'hoy'
        ? 'Al aplicar, <strong>pasan a mañana</strong> (sin hora), para que «Organizar mi semana» les busque sitio.'
        : 'Se quedan en su día, sin hora. Puedes acortarlas, quitar algo o hacer hueco en <a href="#/horario">Mi horario</a>.')}</p>
    </div>` : '';

  const vacio = !colocadas.length && !noCaben.length;

  return `
    <section class="tarjeta propuesta" aria-labelledby="titulo-propuesta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-propuesta">${tr(modo === 'hoy' ? 'Lo que queda de hoy' : 'Propuesta para tu semana')}</h2>
        <span class="contador">${tn(colocadas.length, '{n} tarea colocada', '{n} tareas colocadas')}</span>
      </div>
      ${sinHorario ? `<p class="aviso aviso--error">${tr('Aún no has rellenado <a href="#/horario">Mi horario</a>: he supuesto que puedes hacer tareas de 8:00 a 21:00 entre semana y de 10:00 a 20:00 el fin de semana.')}</p>` : ''}
      ${vacio ? `<p class="vacio">${tr(modo === 'hoy' ? 'No te quedan tareas sin hora fija para hoy.' : 'No hay tareas pendientes que colocar en estos días.')}</p>` : `<div class="propuesta__dias">${dias}</div>${fuera}`}
      <p class="nota-pie">${modo === 'hoy' ? `${tr('Desde ahora ({hora}) hasta el final de tu franja de hoy.', { hora: deMin(Math.ceil((new Date().getHours() * 60 + new Date().getMinutes()) / 15) * 15) })} ` : ''}${tr('Primero va lo que vence antes y lo más importante. Las tareas con hora fija (📌) no se mueven.')}</p>
      <div class="ajuste-botones">
        ${colocadas.length || (modo === 'hoy' && noCaben.length) ? `<button class="boton" type="button" data-aplicar>${tr(modo === 'hoy' ? 'Aplicar a hoy' : 'Aplicar a mi semana')}</button>` : ''}
        <button class="boton boton--suave" type="button" data-descartar>${tr(colocadas.length || noCaben.length ? 'Descartar' : 'Cerrar')}</button>
      </div>
    </section>`;
}

function tareasDe(iso) {
  return datos().tareas[iso] || [];
}

function nombreRelativo(iso) {
  const hoy = new Date();
  if (iso === aISO(hoy)) return tr('Hoy');
  if (iso === aISO(sumarDias(hoy, 1))) return tr('Mañana');
  if (iso === aISO(sumarDias(hoy, -1))) return tr('Ayer');
  return nombreDeDia(desdeISO(iso));
}

function selectorSemana(dias) {
  const hoy = hoyISO();

  const botones = dias.map((f, i) => {
    const iso = aISO(f);
    const ts = tareasDe(iso);
    const pendientes = ts.filter((t) => !t.hecha).length;
    const marca = !ts.length ? '' : pendientes ? 'dia__marca--pendiente' : 'dia__marca--hecho';
    const resumen = !ts.length ? tr('sin tareas') : `${tn(ts.length, '{n} tarea', '{n} tareas')}, ${tn(pendientes, '{n} pendiente', '{n} pendientes')}`;
    return `
      <button class="dia ${iso === elegido ? 'dia--elegido' : ''} ${iso === hoy ? 'dia--hoy' : ''}" type="button"
        data-dia="${iso}" aria-pressed="${iso === elegido}" aria-label="${fechaLarga(f)}: ${resumen}">
        <span class="dia__nombre">${DIAS_CORTOS[i]}</span>
        <span class="dia__numero">${f.getDate()}</span>
        <span class="dia__marca ${marca}"></span>
      </button>`;
  }).join('');

  const p = periodo();
  // La intención que escribió en la revisión de la semana anterior.
  const intencion = datos().revisiones?.[aISO(sumarDias(dias[0], -7))]?.siguiente?.trim();
  return `
    <section class="tarjeta semana" aria-label="${tr('Elegir semana y día')}">
      ${barraSemana(dias[0], { mostrarHoy: elegido !== hoy })}
      <div class="semana__dias">${botones}</div>
      <div class="semana__organizar">
        ${p
          ? `<button class="boton" type="button" data-organizar>${icono('varita')} ${tr('Organizar mi semana')}</button>
             <button class="boton boton--suave" type="button" data-calendario>📅 ${tr('Pasar al calendario')}</button>
             <span class="semana__organizar-texto">${tr(p.desde === hoy ? 'De hoy al domingo, según tu horario, la prisa y la importancia.' : 'Esta semana, según tu horario, la prisa y la importancia.')}
               <a href="#/horario">${tr('Mi horario')}</a></span>`
          : `<span class="semana__organizar-texto">${tr('Esta semana ya pasó.')}</span>`}
      </div>
      ${mensaje && modo !== 'hoy' ? `<p class="aviso aviso--ok" role="status">${esc(mensaje)}</p>` : ''}
      ${intencion ? `<p class="intencion-semana">${tr('Tu intención para esta semana:')} <em>«${esc(intencion)}»</em></p>` : ''}
    </section>`;
}

function resumenSemana(dias) {
  let planificadas = 0;
  let completadas = 0;
  dias.forEach((f) => {
    const ts = tareasDe(aISO(f));
    planificadas += ts.length;
    completadas += ts.filter((t) => t.hecha).length;
  });
  const pct = planificadas ? Math.round((completadas / planificadas) * 100) : 0;

  return `
    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${tr('Esta semana')}</h2>
        <span class="porcentaje">${pct}%</span>
      </div>
      <div class="barra" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${tr('Tareas completadas esta semana')}">
        <span style="width: ${pct}%; background: var(--granate)"></span>
      </div>
      <dl class="resumen">
        <div><dt>${tr('Planificadas')}</dt><dd>${planificadas}</dd></div>
        <div><dt>${tr('Completadas')}</dt><dd>${completadas}</dd></div>
        <div><dt>${tr('Pendientes')}</dt><dd>${planificadas - completadas}</dd></div>
      </dl>
      <p class="consejo">${tr('Pulsa {icono} en una tarea para pasarla al día siguiente.', { icono: icono('flecha') })}</p>
    </section>`;
}

function tarjetaRepetidas() {
  const rs = datos().repetidas || [];
  return `
    <section class="tarjeta" aria-labelledby="titulo-repetidas">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-repetidas">${tr('Se repiten')}</h2>
        ${rs.length ? `<span class="contador">${rs.length}</span>` : ''}
      </div>
      ${rs.length ? `
        <ul class="lista-repetidas">
          ${rs.map((r) => `
            <li class="repetida">
              <span class="repetida__textos">
                <span class="repetida__texto">${esc(r.texto)}</span>
                <span class="repetida__cuando">↻ ${describir(r)} · ${durTexto(r.duracion || 30)}${r.hora ? ` · ${r.hora}` : ''}</span>
              </span>
              <button class="boton-icono" type="button" data-no-repetir="${r.id}" aria-label="${tr('Dejar de repetir «{x}»', { x: esc(r.texto) })}" title="${tr('Dejar de repetir')}">${icono('cerrar')}</button>
            </li>`).join('')}
        </ul>
        <p class="consejo">${tr('Para cambiar una, pulsa {icono} en cualquiera de sus días.', { icono: icono('lapiz') })}</p>`
      : `<p class="vacio">${tr('Para que una tarea se repita (cada día, ciertos días, cada mes…), pulsa {icono} en ella y elige en «Repetir».', { icono: icono('lapiz') })}</p>`}
    </section>`;
}

// Cómo está repartido el día: una barra de colores con lo que ocupa cada cosa
// entre las 7:00 y las 23:00 (o más, si hay algo antes o después) y lo que queda libre.
const PARTES_DIA = [
  { id: 'trabajo', emoji: '💼', nombre: 'Trabajo', color: 'azul' },
  { id: 'estudio', emoji: '🎓', nombre: 'Estudios', color: 'lila' },
  { id: 'fijas', emoji: '📌', nombre: 'Otras ocupaciones', color: 'melocoton' },
  { id: 'citas', emoji: '♥', nombre: 'Citas y planes', color: 'rosa' },
  { id: 'tareas', emoji: '✓', nombre: 'Tareas', color: 'verde' },
  { id: 'descansos', emoji: '☕', nombre: 'Descansos', color: 'amarillo' },
];

function resumenDia(d, ts, plan) {
  if (plan.excepcion?.modo === 'nada' && !plan.jornada) return '';
  const minutos = Object.fromEntries(PARTES_DIA.map((p) => [p.id, 0]));
  let desde = 7 * 60;
  let hasta = 23 * 60;
  plan.ocupados.forEach((o) => {
    const parte = o.tipo === 'bloque' ? (o.clase === 'trabajo' ? 'trabajo' : o.clase === 'estudio' ? 'estudio' : 'fijas') : 'citas';
    minutos[parte] += Math.max(0, o.fin - o.inicio);
    desde = Math.min(desde, o.inicio);
    hasta = Math.max(hasta, o.fin);
  });
  ts.forEach((x) => {
    minutos.tareas += duracionDe(x);
    if (x.hora) { desde = Math.min(desde, aMin(x.hora)); hasta = Math.max(hasta, aMin(x.hora) + duracionDe(x)); }
  });
  minutos.descansos = ts.length > 1 ? (d.horario.descanso ?? 10) * (ts.length - 1) : 0;
  const total = hasta - desde;
  const usado = Object.values(minutos).reduce((s, m) => s + m, 0);
  const libre = Math.max(0, total - usado);
  if (!usado) return '';
  const escala = Math.max(total, usado);
  const trozo = (m, color, titulo) => (m ? `<span class="reparto__trozo" style="width:${(m / escala) * 100}%; background: var(--${color})" title="${titulo}"></span>` : '');
  const barra = PARTES_DIA.map((p) => trozo(minutos[p.id], `${p.color}-fuerte`, `${tr(p.nombre)} · ${durTexto(minutos[p.id])}`)).join('')
    + trozo(libre, 'linea', `${tr('Libre')} · ${durTexto(libre)}`);
  const leyenda = PARTES_DIA.filter((p) => minutos[p.id]).map((p) => `
    <li><span class="punto" style="background: var(--${p.color}-fuerte)"></span>${p.emoji} ${tr(p.nombre)} <strong>${durTexto(minutos[p.id])}</strong></li>`).join('')
    + `<li><span class="punto" style="background: var(--linea-fuerte)"></span>🌿 ${tr('Libre')} <strong>${durTexto(libre)}</strong></li>`;
  return `
    <div class="reparto" aria-label="${tr('Cómo está repartido tu día')}">
      <p class="reparto__titulo">${tr('Tu día de {a} a {b}', { a: deMin(desde), b: deMin(hasta) })}</p>
      <div class="reparto__barra" role="img" aria-label="${PARTES_DIA.filter((p) => minutos[p.id]).map((p) => `${tr(p.nombre)} ${durTexto(minutos[p.id])}`).join(', ')}, ${tr('Libre')} ${durTexto(libre)}">${barra}</div>
      <ul class="reparto__leyenda">${leyenda}</ul>
    </div>`;
}

// Lo que tiene hora en un día, como bloques de la agenda. Las tareas y los eventos
// (citas sueltas) se pueden tocar, arrastrar y estirar (js/agenda.js).
function bloquesDelDia(d, iso, plan = planDelDia(d, iso)) {
  return [
    ...plan.ocupados.map((o) => ({
      inicio: o.inicio, fin: o.fin, texto: o.nombre, tipo: o.tipo, mover: o.tipo === 'cita' && o.id ? `c:${o.id}` : null,
    })),
    ...plan.google.map((o) => ({ inicio: o.inicio, fin: o.fin, texto: o.nombre, tipo: 'google' })),
    ...(d.tareas[iso] || []).filter((x) => x.hora).map((x) => ({
      inicio: aMin(x.hora), fin: Math.min(24 * 60, aMin(x.hora) + duracionDe(x)), texto: x.texto, tipo: 'tarea', mover: `t:${x.id}`, hecha: x.hecha,
    })),
  ];
}

const AYUDA_AGENDA = 'Toca una hora vacía para apuntar algo. Arrastra una tarea o un evento para moverlo (con el dedo, mantenlo pulsado un momento) y estira su borde de abajo para cambiar cuánto dura.';

const botonesVista = () => `
  <div class="filtros vista-dia" role="group" aria-label="${tr('Cómo verlo')}">
    ${[['horas', 'Día'], ['semana', 'Semana'], ['lista', 'Lista']].map(([id, nombre]) => `
      <button class="filtro" type="button" data-vista-dia="${id}" aria-pressed="${vistaDia === id}">${tr(nombre)}</button>`).join('')}
  </div>`;

// La semana entera por horas, un día por columna (en el móvil se desliza de lado).
function htmlSemana(d, dias) {
  const hoy = hoyISO();
  const ahora = new Date();
  const lista = dias.map((f, i) => {
    const iso = aISO(f);
    const sinHora = (d.tareas[iso] || []).filter((x) => !x.hora && !x.hecha).length;
    return {
      iso,
      ahora: iso === hoy ? ahora.getHours() * 60 + ahora.getMinutes() : null,
      bloques: bloquesDelDia(d, iso),
      cabecera: `
        <button class="semana-horas__boton ${iso === hoy ? 'semana-horas__boton--hoy' : ''}" type="button" data-ver-dia="${iso}" aria-label="${fechaLarga(f)}">
          <span>${DIAS_CORTOS[i]}</span><strong>${f.getDate()}</strong>
          ${sinHora ? `<small>${tr('+{n} sin hora', { n: sinHora })}</small>` : ''}
        </button>`,
    };
  });
  return `
    <section class="tarjeta tarjeta--semana-horas" aria-labelledby="titulo-semana-horas">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-semana-horas">${tr('Tu semana por horas')}</h2>
        ${botonesVista()}
      </div>
      ${htmlSemanaPorHoras(lista)}
      <p class="nota-pie">${tr(AYUDA_AGENDA)} ${tr('Toca el nombre de un día para verlo entero.')}</p>
    </section>`;
}

// El día por horas: lo que ya tiene hora, y las que no tienen hora colocadas
// (en discontinua) donde las pondría el organizador. Se pueden solapar.
function htmlPorHoras(d, ts, plan, ocupadosPareja, esHoy, desdeMin) {
  const bloques = [
    ...bloquesDelDia(d, elegido, plan),
    ...ocupadosPareja.map((o) => ({ inicio: o.inicio, fin: o.fin, texto: o.nombre, tipo: 'pareja' })),
  ];
  const sinHora = ts.filter((x) => !x.hora);
  let colocadas = [];
  if (elegido >= hoyISO() && sinHora.some((x) => !x.hecha) && plan.jornada) {
    const r = organizar(d, { desde: elegido, hasta: elegido });
    colocadas = r.colocadas.filter((c) => c.dia === elegido && sinHora.some((x) => x.id === c.id));
    colocadas.forEach((c) => bloques.push({ inicio: c.inicio, fin: c.fin, texto: c.texto, tipo: 'propuesta', mover: `t:${c.id}` }));
  }
  return `
    ${htmlDiaPorHoras(bloques, { ahora: esHoy ? desdeMin : null, iso: elegido })}
    <p class="nota-pie">${colocadas.length ? `${tr('En discontinua, las tareas sin hora: así quedarían si organizas el día.')} ` : ''}${tr(AYUDA_AGENDA)}</p>
    ${sinHora.length ? `<p class="lista-sub">${tr('Sin hora')}</p>` : ''}
    ${htmlTareas(sinHora, { vacio: '', placeholder: tr('Añade una tarea para este día'), detalles: true, dia: elegido })}`;
}

function html() {
  const fecha = desdeISO(elegido);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(inicioSemana(fecha), i));
  const ts = tareasDe(elegido);
  const hechas = ts.filter((t) => t.hecha).length;
  const relativo = nombreRelativo(elegido);

  // Tiempo del día: libre según Mi horario frente a lo que suman las pendientes.
  const d = datos();
  const plan = planDelDia(d, elegido);
  // Hoy solo cuenta lo que queda desde ahora.
  const esHoy = elegido === hoyISO();
  const ahora = new Date();
  const desdeMin = esHoy ? Math.ceil((ahora.getHours() * 60 + ahora.getMinutes()) / 15) * 15 : 0;
  const libres = plan.jornada ? minutosLibres(huecosDelDia(d, elegido, { desdeMin })) : 0;
  const carga = ts.filter((t) => !t.hecha).reduce((s, t) => s + duracionDe(t), 0);
  let tiempo;
  if (plan.excepcion && !plan.jornada) {
    tiempo = `<p class="dia-info">${plan.excepcion.modo === 'nada' ? '✈' : '☀'} <strong>${esc(plan.excepcion.nombre)}</strong>: ${tr(plan.excepcion.modo === 'nada' ? 'sin tareas este día' : 'día libre')}${carga ? ` · ${tr('tareas {x}', { x: durTexto(carga) })}` : ''}</p>`;
  } else if (!plan.jornada) {
    tiempo = `<p class="dia-info">${tr('Según Mi horario, este día no haces tareas.')}</p>`;
  } else {
    const ex = plan.excepcion;
    const motivo = ex ? `${ex.modo === 'nada' ? '✈' : '☀'} <strong>${esc(ex.nombre)}</strong>: ${ex.modo === 'nada'
      ? tr('tareas de {a} a {b}', { a: ex.horas.inicio, b: ex.horas.fin }) : tr('festivo')} · ` : '';
    tiempo = `<p class="dia-info ${carga > libres ? 'dia-info--sobrecarga' : ''}">${motivo}${esHoy ? tr('Te quedan {x} libres', { x: durTexto(libres) }) : tr('Libre {x}', { x: durTexto(libres) })} · ${carga ? tr('tareas {x}', { x: durTexto(carga) }) : tr('sin tareas pendientes')}${carga > libres ? ` · <strong>${tr('hay más tareas que tiempo')}</strong>` : ''}</p>`;
  }

  // Horario de la pareja (si estáis enlazados): una línea y sus horas en la agenda.
  const pareja = estadoPareja();
  const conPareja = ['enlazada', 'sin-acceso'].includes(pareja.fase) || hayDatosPareja(elegido);
  const suyo = ocupadoPareja(elegido);
  const quien = esc(nombrePareja() || tr('Tu pareja'));
  let lineaPareja = '';
  if (conPareja) {
    let detalle;
    if (!hayDatosPareja(elegido)) detalle = tr('aún no sé su horario de este día');
    else if (!suyo.length) detalle = tr('libre todo el día');
    else if (suyo.length === 1 && suyo[0].inicio === 0 && suyo[0].fin >= 24 * 60) detalle = tr('ocupado todo el día');
    else detalle = `${tr('ocupado')} ${suyo.map((o) => `${deMin(o.inicio)}–${deMin(o.fin)}`).join(' · ')}`;
    lineaPareja = `<p class="dia-info dia-info--pareja"><span class="punto punto--pareja" aria-hidden="true"></span> <span><strong>${quien}</strong>: ${detalle}</span></p>`;
  }
  const ocupadosPareja = suyo
    .filter((o) => !(o.inicio === 0 && o.fin >= 24 * 60))
    .map((o) => ({ ...o, tipo: 'pareja', nombre: `${nombrePareja() || tr('Tu pareja')} · ${tr('ocupado')}` }));

  if (vistaDia === 'semana') {
    return `
      ${cabecera({ etiqueta: 'Planner diario', titulo: 'Lo de hoy, *paso a paso*' })}
      ${selectorSemana(dias)}
      ${htmlPropuesta()}
      ${htmlCalendario()}
      ${htmlSemana(d, dias)}
      <div class="planner-rejilla planner-rejilla--abajo">
        <div class="columna">${resumenSemana(dias)}</div>
        <div class="columna">${tarjetaRepetidas()}</div>
      </div>`;
  }

  return `
    ${cabecera({ etiqueta: 'Planner diario', titulo: 'Lo de hoy, *paso a paso*' })}
    ${selectorSemana(dias)}
    ${htmlPropuesta()}
    ${htmlCalendario()}
    <div class="planner-rejilla">
      <section class="tarjeta">
        <div class="tarjeta__cabecera">
          <div>
            <p class="tarjeta__sub">${relativo}</p>
            <h2 class="tarjeta__titulo">${fechaLarga(fecha)}</h2>
          </div>
          <span class="contador">${tn(ts.length - hechas, '{n} pendiente', '{n} pendientes')} · ${tn(hechas, '{n} hecha', '{n} hechas')}</span>
        </div>
        ${tiempo}
        ${todoElDiaGoogle(d, elegido).length ? `<p class="dia-info">📅 ${todoElDiaGoogle(d, elegido).map(esc).join(' · ')} <small>· ${tr('todo el día')}</small></p>` : ''}
        ${resumenDia(d, ts, plan)}
        ${lineaPareja}
        ${lineaGoogle()}
        ${mensaje && modo === 'hoy' && elegido === hoyISO() ? `<p class="aviso aviso--ok" id="aviso-hoy" role="status">${esc(mensaje)}</p>` : ''}
        ${elegido === hoyISO() && ts.some((t) => !t.hecha && !t.fija) ? `
          <div class="reorganizar">
            <button class="boton boton--suave boton--mini" type="button" data-reorganizar-hoy>${icono('varita')} ${tr('Reorganizar lo que queda de hoy')}</button>
          </div>` : ''}
        ${botonesVista()}
        ${vistaDia === 'horas' ? htmlPorHoras(d, ts, plan, ocupadosPareja, esHoy, desdeMin) : htmlTareas(ts, {
          vacio: tr(esHoy ? 'Hoy aún está en blanco. Empieza por algo pequeño.' : 'Nada planeado para este día.'),
          placeholder: tr('Añade una tarea para este día'),
          detalles: true,
          ocupados: [...plan.ocupados, ...plan.google, ...ocupadosPareja].sort((a, b) => a.inicio - b.inicio),
          dia: elegido,
        })}
      </section>
      <div class="columna">
        ${resumenSemana(dias)}
        ${tarjetaRepetidas()}
      </div>
    </div>`;
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      // Crea las tareas repetidas que falten hasta el domingo de la semana que se ve.
      asegurarRepetidas(aISO(sumarDias(inicioSemana(desdeISO(elegido)), 6)));
      sugerirDia(elegido); // el botón «+» apunta en el día que estás viendo
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    conectarTareas(lienzo, () => elegido, pintar);
    conectarAgenda(lienzo);
    if (editorPendiente) { abrirEditor(editorPendiente); editorPendiente = null; }
    conectarLineaGoogle(lienzo, pintar);

    lienzo.addEventListener('click', (e) => {
      const vista = e.target.closest('[data-vista-dia]');
      if (vista) {
        vistaDia = vista.dataset.vistaDia;
        pintar(`[data-vista-dia="${vistaDia}"]`);
        return;
      }
      const verDia = e.target.closest('[data-ver-dia]');
      if (verDia) { // de la semana al día
        elegido = verDia.dataset.verDia;
        vistaDia = 'horas';
        pintar(`[data-dia="${elegido}"]`);
        return;
      }
      if (e.target.closest('[data-calendario]')) {
        calendario = true;
        propuesta = null;
        mensaje = '';
        pintar('#titulo-calendario');
        lienzo.querySelector('#titulo-calendario')?.closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (e.target.closest('[data-cerrar-calendario]')) {
        calendario = false;
        pintar('[data-calendario]');
        return;
      }
      if (e.target.closest('[data-descargar-ics]')) {
        const lista = tareasConHora();
        const lunes = inicioSemana(desdeISO(elegido));
        descargar(`ano-en-curso-semana-${numeroSemana(lunes)}.ics`, archivoCalendario(lista, avisoMin));
        return;
      }
      const pedir = e.target.closest('[data-organizar], [data-reorganizar-hoy]');
      if (pedir) {
        calendario = false;
        modo = pedir.matches('[data-reorganizar-hoy]') ? 'hoy' : 'semana';
        const p = periodoDe(modo);
        if (!p) return;
        propuesta = organizar(datos(), p);
        mensaje = '';
        pintar('#titulo-propuesta');
        lienzo.querySelector('.propuesta')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (e.target.closest('[data-aplicar]')) {
        const p = periodoDe(modo);
        // Se recalcula por si algo cambió desde que se vio la propuesta.
        const final = p ? organizar(datos(), p) : propuesta;
        const manana = aISO(sumarDias(new Date(), 1));
        cambiar((d) => {
          aplicarPropuesta(d, final, deMin);
          // Reorganizar hoy: lo que no cabe pasa a mañana.
          if (modo !== 'hoy') return;
          final.noCaben.forEach((n) => {
            const lista = d.tareas[n.origen] || [];
            const t = lista.find((x) => x.id === n.id);
            if (!t) return;
            d.tareas[n.origen] = lista.filter((x) => x.id !== n.id);
            if (!d.tareas[n.origen].length) delete d.tareas[n.origen];
            delete t.hora;
            delete t.fija;
            (d.tareas[manana] ||= []).push(t);
          });
        });
        const n = final.colocadas.length;
        const pasan = modo === 'hoy' ? final.noCaben.length : 0;
        mensaje = modo === 'hoy'
          ? `${tn(n, '¡Listo! {n} tarea tiene nueva hora', '¡Listo! {n} tareas tienen nueva hora')}${pasan ? tn(pasan, ' y {n} pasa a mañana', ' y {n} pasan a mañana') : ''}.`
          : tn(n, '¡Listo! {n} tarea tiene ya su día y su hora.', '¡Listo! {n} tareas tienen ya su día y su hora.');
        propuesta = null;
        if (modo === 'hoy') {
          pintar();
          lienzo.querySelector('#aviso-hoy')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          pintar('[data-organizar]');
        }
        return;
      }
      const partir = e.target.closest('[data-partir]');
      if (partir) {
        // Abre el editor de esa tarea en su día, con «Dividir en partes» a mano.
        elegido = partir.dataset.origen;
        abrirEditor(partir.dataset.partir);
        propuesta = null;
        pintar('#et-dividir');
        lienzo.querySelector('.tarea-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const noRepetir = e.target.closest('[data-no-repetir]');
      if (noRepetir) {
        const r = (datos().repetidas || []).find((x) => x.id === noRepetir.dataset.noRepetir);
        if (!r || !confirm(`${tr('¿Dejar de repetir «{x}»?', { x: r.texto })}\n\n${tr('Se quitarán sus tareas pendientes a partir de mañana. Las de hoy y las de días pasados se quedan.')}`)) return;
        cambiar((d) => dejarDeRepetir(d, r.id));
        pintar('#titulo-repetidas');
        return;
      }
      if (e.target.closest('[data-descartar]')) {
        propuesta = null;
        pintar(modo === 'hoy' ? '[data-reorganizar-hoy]' : '[data-organizar]');
        return;
      }

      const dia = e.target.closest('button[data-dia]');
      if (dia) {
        elegido = dia.dataset.dia;
        pintar(`[data-dia="${elegido}"]`);
        return;
      }
      const semana = e.target.closest('[data-semana]');
      if (semana) {
        const paso = Number(semana.dataset.semana);
        elegido = aISO(sumarDias(desdeISO(elegido), 7 * paso));
        propuesta = null;
        mensaje = '';
        pintar(`[data-semana="${paso}"]`);
        return;
      }
      if (e.target.closest('[data-ir-hoy]')) {
        elegido = hoyISO();
        propuesta = null;
        mensaje = '';
        pintar(`[data-dia="${elegido}"]`);
      }
    });

    lienzo.addEventListener('change', (e) => {
      if (e.target.matches('[data-aviso]')) avisoMin = Number(e.target.value);
    });

    // Si llega su horario mientras miras el Planner, se actualiza (salvo si estás escribiendo).
    const dejar = alCambiarPareja(() => {
      if (!lienzo.isConnected) { dejar(); return; }
      if (lienzo.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return;
      pintar();
    });

    propuesta = null;
    calendario = false;
    mensaje = '';
    pintar();
    if (lienzo.querySelector('.tarea-editor')) { // viene de «Más opciones»: ir al editor
      setTimeout(() => {
        lienzo.querySelector('.tarea-editor')?.scrollIntoView({ block: 'center' });
        lienzo.querySelector('#et-texto')?.focus({ preventScroll: true });
      }, 50);
    }
  },
};
