// MI AGENDA · un solo sitio para los días, con cuatro vistas: Día (por horas), Semana (por horas),
// Mes (js/mes.js; tocar un día lo abre) y Lista (con el editor completo). En Día y Lista: los hábitos
// de ese día, el tiempo libre, las atrasadas, las tareas sin día y, plegadas, las que se repiten.

import { cabecera, barraSemana, esc } from '../ui.js';
import { datos, cambiar, nuevoId } from '../store.js';
import {
  aISO, hoyISO, desdeISO, sumarDias, inicioSemana, fechaLarga, DIAS_CORTOS, fechaCorta, nombreDia as nombreDeDia,
} from '../fechas.js';
import { tr, tn } from '../i18n.js';
import { htmlTareas, htmlAtrasadas, htmlCerrarDia, conectarTareas, abrirEditor } from '../tareas.js';
import { asegurarRepetidas, describir, dejarDeRepetir } from '../repetidas.js';
import { icono } from '../iconos.js';
import {
  planDelDia, huecosDelDia, minutosLibres, duracionDe, durTexto, deMin,
} from '../horario.js';
import { organizar, aplicarPropuesta } from '../organizador.js';
import { htmlDiaPorHoras, htmlSemanaPorHoras, bloquesDelDia } from '../dia-horas.js';
import { conectarAgenda } from '../agenda.js';
import { sugerirDia } from '../apunte.js';
import { todoElDiaGoogle } from '../google.js';
import { lineaGoogle, conectarLineaGoogle } from '../tarjeta-google.js';
import { htmlMes, primerDia } from '../mes.js';
import { fechasDelDia, aniosDe } from '../nosotros.js';
import { miFestivo } from '../festivos.js';
import { tocarHabito, conCantidad, estadoDia } from '../habitos.js';
import { cuadroHabito } from './habitos.js';
import {
  ocupadoPareja, hayDatosPareja, nombrePareja, estadoPareja, alCambiarPareja,
} from '../pareja.js';

// Día elegido. Se recuerda mientras la app siga abierta.
let elegido = hoyISO();

// Para abrir la agenda en un día concreto (la usa el buscador).
export function abrirDia(iso) {
  elegido = iso;
  if (vistaDia === 'mes' || vistaDia === 'semana') vistaDia = 'horas';
}
// La dirección antigua de «Mi calendario» (#/calendario) abre el mes.
export function abrirMes() {
  vistaDia = 'mes';
  mes = primerDia(desdeISO(elegido));
}
// Para «Más opciones» de la ventanita de apuntar: ese día en lista, con el editor de la tarea abierto.
export function abrirEnEditor(iso, id) {
  elegido = iso;
  vistaDia = 'lista';
  editorPendiente = id; // se abre al dibujar la agenda (conectarTareas cierra el editor al empezar)
}
let editorPendiente = null;
let propuesta = null; // resultado de «Organizar mi semana», a la espera de aceptarlo
let mensaje = '';
let vistaDia = 'horas'; // 'horas' (el día por horas), 'semana' (la semana por horas), 'mes' o 'lista'
let mes = primerDia(new Date()); // el mes que se ve en la vista Mes
let diaEntero = false; // hoy, la agenda empieza una hora antes de ahora; con esto, desde el principio

// Periodo que se organiza: la semana que se ve, desde hoy si es la actual.
function periodo() {
  const lunes = aISO(inicioSemana(desdeISO(elegido)));
  const domingo = aISO(sumarDias(desdeISO(lunes), 6));
  const hoy = hoyISO();
  if (domingo < hoy) return null; // semana pasada
  const desde = lunes > hoy ? lunes : hoy;
  return { desde, hasta: domingo, incluirAtrasadas: desde === hoy, incluirSinDia: true };
}

const diaCorto = (iso) => fechaCorta(desdeISO(iso));

const nombreDia = (iso) => {
  const n = nombreRelativo(iso);
  return `${n[0].toUpperCase()}${n.slice(1)} ${desdeISO(iso).getDate()}`;
};
const desdeTexto = (iso) => (iso === 'sin-dia' ? tr('sin día') : iso === hoyISO() ? tr('hoy') : nombreRelativo(iso).toLowerCase());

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
            ${n.larga && n.origen !== 'sin-dia' ? `<button class="boton boton--suave boton--mini" type="button" data-partir="${n.id}" data-origen="${n.origen}">${tr('Dividir')}</button>` : ''}
          </li>`).join('')}
      </ul>
      <p class="nota-pie">${tr('Se quedan en su día, sin hora. Puedes acortarlas, quitar algo o hacer hueco en <a href="#/horario">Mi horario</a>.')}</p>
    </div>` : '';

  const vacio = !colocadas.length && !noCaben.length;

  return `
    <section class="tarjeta propuesta" aria-labelledby="titulo-propuesta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-propuesta">${tr('Propuesta para tu semana')}</h2>
        <span class="contador">${tn(colocadas.length, '{n} tarea colocada', '{n} tareas colocadas')}</span>
      </div>
      ${sinHorario ? `<p class="aviso aviso--error">${tr('Aún no has rellenado <a href="#/horario">Mi horario</a>: he supuesto que puedes hacer tareas de 8:00 a 21:00 entre semana y de 10:00 a 20:00 el fin de semana.')}</p>` : ''}
      ${vacio ? `<p class="vacio">${tr('No hay tareas pendientes que colocar en estos días.')}</p>` : `<div class="propuesta__dias">${dias}</div>${fuera}`}
      <p class="nota-pie">${tr('Primero va lo que vence antes y lo más importante. Las tareas con hora fija (📌) no se mueven.')}</p>
      <div class="ajuste-botones">
        ${colocadas.length ? `<button class="boton" type="button" data-aplicar>${tr('Aplicar a mi semana')}</button>` : ''}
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

// Lo que hay cada día, en puntitos de su color (como en las horas): citas, planes, Google y tareas.
function puntosDia(iso, ts) {
  const plan = planDelDia(datos(), iso);
  const colores = [
    plan.ocupados.some((o) => o.tipo === 'plan') && 'granate',
    plan.ocupados.some((o) => o.tipo === 'cita') && 'rosa-fuerte',
    plan.google.length && 'azul-fuerte',
    ts.length && (ts.some((x) => !x.hecha) ? 'amarillo-fuerte' : 'verde-fuerte'),
  ].filter(Boolean);
  return `<span class="dia__puntos">${colores.map((c) => `<i style="background: var(--${c})"></i>`).join('')}</span>`;
}

function selectorSemana(dias, { conDias = true } = {}) {
  const hoy = hoyISO();

  const botones = dias.map((f, i) => {
    const iso = aISO(f);
    const ts = tareasDe(iso);
    const pendientes = ts.filter((t) => !t.hecha).length;
    const resumen = !ts.length ? tr('sin tareas') : `${tn(ts.length, '{n} tarea', '{n} tareas')}, ${tn(pendientes, '{n} pendiente', '{n} pendientes')}`;
    const festivo = miFestivo(iso);
    return `
      <button class="dia ${festivo ? 'dia--festivo' : ''} ${iso === elegido ? 'dia--elegido' : ''} ${iso === hoy ? 'dia--hoy' : ''}" type="button"
        data-dia="${iso}" aria-pressed="${iso === elegido}" aria-label="${esc(`${fechaLarga(f)}: ${festivo ? `${festivo.nombre}, ` : ''}${resumen}`)}">
        <span class="dia__nombre">${DIAS_CORTOS[i]}</span>
        <span class="dia__numero">${f.getDate()}</span>
        ${puntosDia(iso, ts)}
      </button>`;
  }).join('');

  // La intención que escribió en la revisión de la semana anterior.
  const intencion = datos().revisiones?.[aISO(sumarDias(dias[0], -7))]?.siguiente?.trim();
  return `
    <section class="tarjeta semana" aria-label="${tr('Elegir semana y día')}">
      ${barraSemana(dias[0], { mostrarHoy: elegido !== hoy })}
      ${conDias ? `<div class="semana__dias">${botones}</div>` : ''}
      ${mensaje ? `<p class="aviso aviso--ok" role="status">${esc(mensaje)}</p>` : ''}
      ${intencion ? `<p class="intencion-semana">${tr('Tu intención para esta semana:')} <em>«${esc(intencion)}»</em></p>` : ''}
    </section>`;
}

// Tareas sin día: «cuando haya hueco» (el organizador las coloca) y, plegadas, «algún día».
function htmlSinDia(d) {
  const todas = (d.sinDia || []).filter((x) => !x.hecha);
  const hueco = todas.filter((x) => !x.algunDia);
  const algun = todas.filter((x) => x.algunDia);
  const a = nombreRelativo(elegido);
  const destino = [tr('Hoy'), tr('Mañana'), tr('Ayer')].includes(a) ? a : diaCorto(elegido);
  const fila = (x) => `
    <li class="sin-dia__item">
      <button class="sin-dia__texto boton-plano" type="button" data-ficha="s:${x.id}">${esc(x.texto)} <small>${durTexto(duracionDe(x))}</small></button>
      <span class="sin-dia__botones">
        ${elegido >= hoyISO() ? `<button class="boton-mini" type="button" data-sindia-al-dia="${x.id}" title="${tr('Pasarla al día que estás viendo')}">→ ${esc(destino)}</button>` : ''}
        <button class="boton-mini" type="button" data-sindia-algun="${x.id}">${x.algunDia ? tr('Cuando haya hueco') : tr('Algún día')}</button>
        <button class="boton-icono boton-icono--visible" type="button" data-sindia-borrar="${x.id}" aria-label="${tr('Borrar «{x}»', { x: esc(x.texto) })}" title="${tr('Borrar')}">${icono('cerrar')}</button>
      </span>
    </li>`;
  return `
    <section class="tarjeta sin-dia" aria-labelledby="titulo-sin-dia">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-sin-dia">${tr('Sin día')}</h2>
        ${hueco.length ? `<span class="contador">${hueco.length}</span>` : ''}
      </div>
      <p class="nota-pie">${tr('Lo que quieres hacer pero no sabes cuándo. «Organizar mi semana» lo coloca en tus huecos libres.')}</p>
      <form class="lista__nuevo" data-accion="sin-dia">
        <input class="campo" name="texto" maxlength="140" placeholder="${tr('Apunta algo sin día')}" aria-label="${tr('Apunta algo sin día')}" autocomplete="off" required>
        <button class="boton" type="submit" aria-label="${tr('Añadir')}">${icono('mas')}</button>
      </form>
      ${hueco.length ? `<ul class="sin-dia__lista">${hueco.map(fila).join('')}</ul>` : ''}
      <details class="plegable sin-dia__algun" ${algun.length ? '' : 'hidden'}>
        <summary><span>☾ ${tr('Algún día')} <span class="contador">${algun.length}</span></span></summary>
        <p class="nota-pie">${tr('Ideas sin prisa. El organizador no las toca.')}</p>
        <ul class="sin-dia__lista">${algun.map(fila).join('')}</ul>
      </details>
    </section>`;
}

// Las que se repiten, plegadas: se cambian muy de vez en cuando.
function tarjetaRepetidas() {
  const rs = datos().repetidas || [];
  if (!rs.length) return '';
  return `
    <section class="tarjeta tarjeta--plegable" aria-label="${tr('Se repiten')}">
      <details class="plegable">
        <summary><h2 class="tarjeta__titulo" id="titulo-repetidas" tabindex="-1">${tr('Se repiten')} <span class="contador">${rs.length}</span></h2></summary>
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
        <p class="consejo">${tr('Para cambiar una, pulsa {icono} en cualquiera de sus días.', { icono: icono('lapiz') })}</p>
      </details>
    </section>`;
}

// Cómo está repartido el día: una barra de colores con lo que ocupa cada cosa
// entre las 7:00 y las 23:00 (o más, si hay algo antes o después) y lo que queda libre.
const PARTES_DIA = [
  { id: 'trabajo', emoji: '💼', nombre: 'Trabajo', color: 'melocoton' },
  { id: 'estudio', emoji: '🎓', nombre: 'Estudios', color: 'lila' },
  { id: 'fijas', emoji: '📌', nombre: 'Otras ocupaciones', color: 'gris' },
  { id: 'citas', emoji: '♥', nombre: 'Citas y planes', color: 'rosa' },
  { id: 'tareas', emoji: '✓', nombre: 'Tareas', color: 'amarillo' },
  { id: 'descansos', emoji: '☕', nombre: 'Descansos', color: 'verde' },
];

// Dentro de la franja en la que haces tareas (hoy, desde ahora): lo ocupado, las tareas
// pendientes, los descansos entre ellas y lo que queda sin planes. Cuadra con «Te quedan X libres».
// En una línea; al tocarla se abre lo que significa cada color y el horario de la pareja.
let repartoAbierto = false;
function resumenDia(d, ts, plan, desdeMin, libres, tiempo, extra) {
  const { barra, leyenda } = partesDia(d, ts, plan, desdeMin, libres);
  if (!leyenda && !extra) return tiempo;
  return `
    <details class="reparto" data-reparto ${repartoAbierto ? 'open' : ''}>
      <summary>${barra}${tiempo}</summary>
      ${leyenda}${extra}
    </details>`;
}

function partesDia(d, ts, plan, desdeMin, libres) {
  const nada = { barra: '', leyenda: '' };
  if (!plan.jornada) return nada;
  const desde = Math.max(plan.jornada.inicio, desdeMin);
  const hasta = plan.jornada.fin;
  if (hasta <= desde) return nada;
  const minutos = Object.fromEntries(PARTES_DIA.map((p) => [p.id, 0]));
  plan.ocupados.forEach((o) => {
    const parte = o.tipo === 'bloque' ? (o.clase === 'trabajo' ? 'trabajo' : o.clase === 'estudio' ? 'estudio' : 'fijas') : 'citas';
    minutos[parte] += Math.max(0, Math.min(o.fin, hasta) - Math.max(o.inicio, desde));
  });
  const pendientes = ts.filter((x) => !x.hecha);
  minutos.tareas = pendientes.reduce((s, x) => s + duracionDe(x), 0);
  minutos.descansos = pendientes.length > 1 ? (d.horario.descanso ?? 10) * (pendientes.length - 1) : 0;
  const libre = Math.max(0, libres - minutos.tareas - minutos.descansos);
  const usado = Object.values(minutos).reduce((s, m) => s + m, 0);
  if (!usado) return nada;
  const escala = Math.max(hasta - desde, usado + libre);
  const trozo = (m, color, titulo) => (m ? `<span class="reparto__trozo" style="width:${(m / escala) * 100}%; background: var(--${color})" title="${titulo}"></span>` : '');
  const barra = PARTES_DIA.map((p) => trozo(minutos[p.id], `${p.color}-fuerte`, `${tr(p.nombre)} · ${durTexto(minutos[p.id])}`)).join('')
    + trozo(libre, 'linea', `${tr('Sin planes')} · ${durTexto(libre)}`);
  const leyenda = PARTES_DIA.filter((p) => minutos[p.id]).map((p) => `
    <li><span class="punto" style="background: var(--${p.color}-fuerte)"></span>${p.emoji} ${tr(p.nombre)} <strong>${durTexto(minutos[p.id])}</strong></li>`).join('')
    + `<li><span class="punto" style="background: var(--linea-fuerte)"></span>🌿 ${tr('Sin planes')} <strong>${durTexto(libre)}</strong></li>`;
  return {
    barra: `<div class="reparto__barra" role="img" aria-label="${PARTES_DIA.filter((p) => minutos[p.id]).map((p) => `${tr(p.nombre)} ${durTexto(minutos[p.id])}`).join(', ')}, ${tr('Sin planes')} ${durTexto(libre)}">${barra}</div>`,
    leyenda: `<p class="reparto__titulo">${desdeMin ? tr('Lo que queda de hoy, de {a} a {b}', { a: deMin(desde), b: deMin(hasta) }) : tr('Tu día de {a} a {b}', { a: deMin(desde), b: deMin(hasta) })}</p>
      <ul class="reparto__leyenda">${leyenda}</ul>`,
  };
}


// Lo que tiene hora en un día, como bloques de la agenda. Las tareas y los eventos
// (citas sueltas) se pueden tocar, arrastrar y estirar (js/agenda.js).
const AYUDA_AGENDA = 'Toca una hora vacía para apuntar algo. Para mover algo, arrástralo (con el dedo, mantenlo pulsado).';

const botonesVista = () => `
  <div class="agenda-barra">
    <div class="agenda-vistas" role="group" aria-label="${tr('Cómo verlo')}">
      ${[['horas', tr('Día')], ['semana', tr('Semana')], ['mes', tr('Mes')], ['lista', tr('Lista')]].map(([id, nombre]) => `
        <button class="agenda-vista" type="button" data-vista-dia="${id}" aria-pressed="${vistaDia === id}">${nombre}</button>`).join('')}
    </div>
    <div class="agenda-barra__mas">
      ${vistaDia !== 'mes' && periodo() ? `<button class="boton-mini agenda-organizar" type="button" data-organizar>${icono('varita')} ${tr('Organizar mi semana')}</button>` : ''}
      <a class="enlace-suave" href="#/horario" title="${tr('Tus horas de trabajo, clases, viajes y festivos')}">${icono('reloj')} ${tr('Mi horario')}</a>
    </div>
  </div>`;

// Los hábitos del día que se ve, para marcarlos aquí mismo (los de días futuros no salen).
function htmlHabitos(d) {
  if (!d.habitos.length || elegido > hoyISO()) return '';
  const hechos = d.habitos.filter((h) => estadoDia(d, h, elegido).hecho).length;
  return `
    <div class="agenda-habitos">
      <p class="agenda-habitos__titulo"><span>${tr('Hábitos')} · ${hechos}/${d.habitos.length}</span><a class="enlace-suave" href="#/habitos">${tr('Ver hábitos')}</a></p>
      <ul class="agenda-habitos__lista">${d.habitos.map((h) => {
        const e = estadoDia(d, h, elegido);
        return `
        <li class="agenda-habitos__item">
          <span class="punto" style="background: var(--${h.color}-fuerte)"></span>
          <span class="agenda-habitos__nombre">${esc(h.nombre)}${conCantidad(h) ? ` <small class="habito-hoy__n">${e.n}/${e.meta}${h.cantidad.unidad ? ` ${esc(h.cantidad.unidad)}` : ''}</small>` : ''}</span>
          ${cuadroHabito(d, h, elegido, esc(h.nombre))}
        </li>`;
      }).join('')}</ul>
    </div>`;
}

const EMOJI_FECHA = { cumple: '🎂', aniversario: '💞', otra: '⭐' };
function htmlFechas() {
  const fechas = fechasDelDia(elegido);
  const festivo = miFestivo(elegido);
  if (!fechas.length && !festivo) return '';
  return `<ul class="dia-fechas">${festivo ? `<li>☀ <strong>${esc(festivo.nombre)}</strong> · ${tr('festivo')}</li>` : ''}${fechas.map((f) => {
    const anios = aniosDe(f, elegido);
    return `<li>${EMOJI_FECHA[f.tipo] || '⭐'} <strong>${esc(f.titulo)}</strong>${anios > 0 ? ` · ${tn(anios, '{n} año', '{n} años')}` : ''}</li>`;
  }).join('')}</ul>`;
}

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
          ${miFestivo(iso) ? `<small class="semana-horas__festivo">☀ ${esc(miFestivo(iso).nombre)}</small>` : ''}
          ${sinHora ? `<small>${tr('+{n} sin hora', { n: sinHora })}</small>` : ''}
        </button>`,
    };
  });
  return `
    <section class="tarjeta tarjeta--semana-horas" aria-labelledby="titulo-semana-horas">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-semana-horas">${tr('Tu semana por horas')}</h2>
      </div>
      ${htmlSemanaPorHoras(lista)}
      <p class="nota-pie">${tr(AYUDA_AGENDA)} ${tr('Toca el nombre de un día para verlo entero.')}</p>
    </section>`;
}

// Las tareas sin hora de un día, colocadas donde las pondría el organizador (solo de hoy en adelante).
function propuestaDelDia(d, ts, plan) {
  const sinHora = ts.filter((x) => !x.hora && !x.hecha);
  if (elegido < hoyISO() || !sinHora.length || !plan.jornada) return [];
  const r = organizar(d, { desde: elegido, hasta: elegido });
  return r.colocadas.filter((c) => c.dia === elegido && sinHora.some((x) => x.id === c.id));
}

// El día por horas: lo que ya tiene hora, y las que no tienen hora colocadas (en discontinua)
// donde las pondría el organizador, con «Aceptar estas horas». Debajo, solo las sin hora que no caben
// y las hechas. Hoy empieza una hora antes de ahora (salvo si pide ver el día entero).
function htmlPorHoras(d, ts, plan, ocupadosPareja, esHoy, ahoraMin) {
  const bloques = [
    ...bloquesDelDia(d, elegido, plan),
    ...ocupadosPareja.map((o) => ({ inicio: o.inicio, fin: o.fin, texto: o.nombre, tipo: 'pareja' })),
  ];
  const colocadas = propuestaDelDia(d, ts, plan);
  colocadas.forEach((c) => bloques.push({ inicio: c.inicio, fin: c.fin, texto: c.texto, tipo: 'propuesta', mover: `t:${c.id}` }));
  const resto = ts.filter((x) => !x.hora && !colocadas.some((c) => c.id === x.id));
  const desdeHora = esHoy && !diaEntero ? Math.max(0, Math.floor(ahoraMin / 60) * 60 - 60) : null;
  const ocultos = desdeHora !== null && desdeHora > 7 * 60;
  return `
    ${ocultos ? `<button class="enlace-boton ver-antes" type="button" data-dia-entero>${tr('Ver antes de las {h}', { h: deMin(desdeHora) })}</button>` : ''}
    ${htmlDiaPorHoras(bloques, { ahora: esHoy ? ahoraMin : null, iso: elegido, desde: ocultos ? desdeHora : null })}
    ${colocadas.length ? `
      <div class="propuesta-dia">
        <p>${tn(colocadas.length, 'En discontinua, {n} tarea sin hora: ahí te cabría.', 'En discontinua, {n} tareas sin hora: ahí te cabrían.')}</p>
        <button class="boton boton--mini" type="button" data-aceptar-horas>${icono('varita')} ${tr('Aceptar estas horas')}</button>
      </div>` : ''}
    <p class="nota-pie">${tr(AYUDA_AGENDA)}</p>
    ${resto.length ? `<p class="lista-sub">${tr('Sin hora')}</p>${htmlTareas(resto, { vacio: '', detalles: true, dia: elegido, formulario: false })}` : ''}`;
}

function html() {
  const fecha = desdeISO(elegido);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(inicioSemana(fecha), i));
  const ts = tareasDe(elegido);
  const hechas = ts.filter((t) => t.hecha).length;
  const relativo = nombreRelativo(elegido);
  const esRelativo = [tr('Hoy'), tr('Mañana'), tr('Ayer')].includes(relativo);
  const titulo = esRelativo
    ? `${relativo}, ${nombreDeDia(fecha)} ${fecha.getDate()}`
    : `${relativo[0].toUpperCase()}${relativo.slice(1)} ${fecha.getDate()}`;

  // Tiempo del día: libre según Mi horario frente a lo que suman las pendientes.
  const d = datos();
  const plan = planDelDia(d, elegido);
  // Hoy solo cuenta lo que queda desde ahora.
  const esHoy = elegido === hoyISO();
  const ahora = new Date();
  const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
  const desdeMin = esHoy ? Math.ceil(ahoraMin / 15) * 15 : 0;
  const libres = plan.jornada ? minutosLibres(huecosDelDia(d, elegido, { desdeMin })) : 0;
  const carga = ts.filter((t) => !t.hecha).reduce((s, t) => s + duracionDe(t), 0);
  let tiempo;
  if (plan.excepcion && !plan.jornada) {
    tiempo = `<p class="dia-info">${plan.excepcion.modo === 'nada' ? '✈' : '☀'} <strong>${esc(plan.excepcion.nombre)}</strong>: ${tr(plan.excepcion.modo === 'nada' ? 'sin tareas este día' : 'día libre')}${carga ? ` · ${tr('tareas {x}', { x: durTexto(carga) })}` : ''}</p>`;
  } else if (!plan.jornada) {
    tiempo = `<p class="dia-info">${tr('Según Mi horario, este día no haces tareas.')}</p>`;
  } else {
    const ex = plan.excepcion;
    const motivo = ex && !ex.auto ? `${ex.modo === 'nada' ? '✈' : '☀'} <strong>${esc(ex.nombre)}</strong>: ${ex.modo === 'nada'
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

  const cabeceraDia = `
    <div class="tarjeta__cabecera">
      <h2 class="tarjeta__titulo" id="titulo-dia">${titulo}</h2>
      <span class="contador">${tn(ts.length - hechas, '{n} pendiente', '{n} pendientes')} · ${tn(hechas, '{n} hecha', '{n} hechas')}</span>
    </div>`;

  if (vistaDia === 'mes') {
    return `
      ${cabecera({ etiqueta: 'Mi agenda', titulo: 'Tu tiempo, *en un solo sitio*' })}
      ${botonesVista()}
      ${htmlMes(d, mes, elegido)}
      <p class="nota-pie">${tr('Toca un día para abrirlo.')}</p>
      ${lineaGoogle()}`;
  }

  if (vistaDia === 'semana') {
    return `
      ${cabecera({ etiqueta: 'Mi agenda', titulo: 'Tu tiempo, *en un solo sitio*' })}
      ${botonesVista()}
      ${selectorSemana(dias, { conDias: false })}
      ${htmlPropuesta()}
      ${htmlSemana(d, dias)}
      ${htmlSinDia(d)}
      ${tarjetaRepetidas()}`;
  }

  return `
    ${cabecera({ etiqueta: 'Mi agenda', titulo: 'Tu tiempo, *en un solo sitio*' })}
    ${botonesVista()}
    ${selectorSemana(dias)}
    ${htmlPropuesta()}
    <section class="tarjeta tarjeta--dia" aria-labelledby="titulo-dia">
      ${cabeceraDia}
      ${htmlFechas()}
      ${todoElDiaGoogle(d, elegido).length ? `<p class="dia-info">📅 ${todoElDiaGoogle(d, elegido).map(esc).join(' · ')} <small>· ${tr('todo el día')}</small></p>` : ''}
      ${resumenDia(d, ts, plan, desdeMin, libres, tiempo, lineaPareja)}
      ${esHoy ? htmlAtrasadas(d) : ''}
      ${vistaDia === 'horas' ? htmlPorHoras(d, ts, plan, ocupadosPareja, esHoy, ahoraMin) : htmlTareas(ts, {
        vacio: tr(esHoy ? 'Hoy aún está en blanco. Empieza por algo pequeño.' : 'Nada planeado para este día.'),
        placeholder: tr('Añade una tarea para este día'),
        detalles: true,
        ocupados: [...plan.ocupados, ...plan.google, ...ocupadosPareja].sort((a, b) => a.inicio - b.inicio),
        dia: elegido,
      })}
      ${esHoy && ts.some((x) => !x.hecha) ? `<p class="agenda-foco"><button class="boton-mini" type="button" data-abrir-foco>⏱ ${tr('Concentrarme')}</button></p>` : ''}
      ${esHoy ? htmlCerrarDia(d) : ''}
      ${htmlHabitos(d)}
      ${lineaGoogle()}
    </section>
    ${htmlSinDia(d)}
    ${tarjetaRepetidas()}`;
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      // Crea las tareas repetidas que falten hasta el final de la semana (o del mes) que se ve.
      const finMes = aISO(new Date(mes.getFullYear(), mes.getMonth() + 1, 0));
      const hasta = vistaDia === 'mes' ? finMes : aISO(sumarDias(inicioSemana(desdeISO(elegido)), 6));
      if (hasta >= hoyISO()) asegurarRepetidas(hasta);
      sugerirDia(elegido); // el botón «+» apunta en el día que estás viendo
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    conectarTareas(lienzo, () => elegido, pintar);
    conectarAgenda(lienzo);
    if (editorPendiente) { abrirEditor(editorPendiente); editorPendiente = null; }
    conectarLineaGoogle(lienzo, pintar);

    lienzo.addEventListener('toggle', (e) => { if (e.target.matches?.('[data-reparto]')) repartoAbierto = e.target.open; }, true);

    lienzo.addEventListener('submit', (e) => {
      if (e.target.dataset.accion !== 'sin-dia') return;
      e.preventDefault();
      const texto = e.target.texto.value.trim();
      if (!texto) return;
      cambiar((d) => { (d.sinDia ||= []).push({ id: nuevoId(), texto, hecha: false, creado: Date.now() }); });
      pintar('.sin-dia [name="texto"]');
    });

    lienzo.addEventListener('click', (e) => {
      const vista = e.target.closest('[data-vista-dia]');
      if (vista) {
        vistaDia = vista.dataset.vistaDia;
        if (vistaDia === 'mes') mes = primerDia(desdeISO(elegido));
        pintar(`[data-vista-dia="${vistaDia}"]`);
        return;
      }
      const cuadro = e.target.closest('[data-marcar]');
      if (cuadro) {
        const { marcar: id, fecha } = cuadro.dataset;
        cambiar((d) => {
          const h = d.habitos.find((x) => x.id === id);
          if (h) tocarHabito(d, h, fecha);
        });
        pintar(`[data-marcar="${id}"]`);
        return;
      }
      const otroMes = e.target.closest('[data-mes]');
      if (otroMes) {
        mes = new Date(mes.getFullYear(), mes.getMonth() + Number(otroMes.dataset.mes), 1);
        pintar(`[data-mes="${otroMes.dataset.mes}"]`);
        return;
      }
      if (e.target.closest('[data-mes-hoy]')) {
        elegido = hoyISO();
        mes = primerDia(new Date());
        pintar('[data-mes="1"]');
        return;
      }
      const verDia = e.target.closest('[data-ver-dia]');
      if (verDia) { // de la semana al día
        elegido = verDia.dataset.verDia;
        vistaDia = 'horas';
        pintar(`[data-dia="${elegido}"]`);
        return;
      }
      if (e.target.closest('[data-dia-entero]')) {
        diaEntero = true;
        pintar('[data-vista-dia="horas"]');
        return;
      }
      if (e.target.closest('[data-aceptar-horas]')) {
        cambiar((d) => {
          const ts = d.tareas[elegido] || [];
          const colocadas = propuestaDelDia(d, ts, planDelDia(d, elegido));
          aplicarPropuesta(d, { colocadas, noCaben: [] }, deMin);
        });
        pintar('#titulo-dia');
        return;
      }
      if (e.target.closest('[data-organizar]')) {
        const p = periodo();
        if (!p) return;
        propuesta = organizar(datos(), p);
        mensaje = '';
        pintar('#titulo-propuesta');
        lienzo.querySelector('.propuesta')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (e.target.closest('[data-aplicar]')) {
        const p = periodo();
        // Se recalcula por si algo cambió desde que se vio la propuesta.
        const final = p ? organizar(datos(), p) : propuesta;
        cambiar((d) => aplicarPropuesta(d, final, deMin));
        mensaje = tn(final.colocadas.length, '¡Listo! {n} tarea tiene ya su día y su hora.', '¡Listo! {n} tareas tienen ya su día y su hora.');
        propuesta = null;
        pintar('[data-organizar]');
        return;
      }
      const partir = e.target.closest('[data-partir]');
      const alDia = e.target.closest('[data-sindia-al-dia]');
      const algun = e.target.closest('[data-sindia-algun]');
      const borrarSd = e.target.closest('[data-sindia-borrar]');
      if (alDia || algun || borrarSd) {
        const id = (alDia || algun || borrarSd).dataset[alDia ? 'sindiaAlDia' : algun ? 'sindiaAlgun' : 'sindiaBorrar'];
        cambiar((d) => {
          const t = (d.sinDia || []).find((x) => x.id === id);
          if (!t) return;
          if (algun) { if (t.algunDia) delete t.algunDia; else t.algunDia = true; return; }
          d.sinDia = d.sinDia.filter((x) => x.id !== id);
          if (alDia) { delete t.algunDia; (d.tareas[elegido] ||= []).push(t); }
        });
        pintar(alDia ? '#titulo-dia' : '#titulo-sin-dia');
        return;
      }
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
        pintar('[data-organizar]');
        return;
      }

      const dia = e.target.closest('button[data-dia]');
      if (dia) {
        elegido = dia.dataset.dia;
        if (vistaDia === 'mes') { // del mes al día
          vistaDia = 'horas';
          window.scrollTo(0, 0);
        }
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

    // Si llega su horario mientras miras la agenda, se actualiza (salvo si estás escribiendo).
    const dejar = alCambiarPareja(() => {
      if (!lienzo.isConnected) { dejar(); return; }
      if (lienzo.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return;
      pintar();
    });

    propuesta = null;
    mensaje = '';
    diaEntero = false;
    pintar();
    if (lienzo.querySelector('.tarea-editor')) { // viene de «Más opciones»: ir al editor
      setTimeout(() => {
        lienzo.querySelector('.tarea-editor')?.scrollIntoView({ block: 'center' });
        lienzo.querySelector('#et-texto')?.focus({ preventScroll: true });
      }, 50);
    }
  },
};
