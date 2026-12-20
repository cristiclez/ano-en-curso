// Sección «Mi calendario»: el mes de un vistazo, solo con lo suyo
// (tareas, citas, ocupaciones fijas, viajes, hábitos y, si está enlazada,
// los planes juntos y las fechas especiales). Al tocar un día se ve un resumen
// corto (lo que tiene hora, lo que no y los hábitos); para organizarlo, «Abrir en el Planner».

import { cabecera, esc } from '../ui.js';
import { icono } from '../iconos.js';
import { datos } from '../store.js';
import { t, tn, locale } from '../i18n.js';
import {
  aISO, desdeISO, hoyISO, sumarDias, inicioSemana, fechaLarga, DIAS_CORTOS, nombreDia,
} from '../fechas.js';
import { aMin, deMin, durTexto, duracionDe, excepcionDe, bloquesActivos } from '../horario.js';
import { sugerirDia } from '../apunte.js';
import { asegurarRepetidas } from '../repetidas.js';
import { planesDelDia, fechasDelDia, aniosDe, hayNosotros } from '../nosotros.js';
import { abrirDia } from './planner.js';
import { cabezasDelDia } from '../juegos.js';
import { eventosGoogle, todoElDiaGoogle } from '../google.js';
import { lineaGoogle, conectarLineaGoogle } from '../tarjeta-google.js';

const EMOJI_FECHA = { cumple: '🎂', aniversario: '💞', otra: '⭐' };

// Se recuerdan mientras la app siga abierta.
let mes = null;      // primer día del mes que se ve
let elegido = null;  // 'AAAA-MM-DD'

const esteMes = () => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth(), 1); };

// Todo lo de un día, para la celda y el detalle.
function delDia(d, iso) {
  const tareas = d.tareas[iso] || [];
  const excepcion = excepcionDe(d.horario, iso);
  const fijos = bloquesActivos(d.horario, iso, excepcion);
  return {
    tareas,
    pendientes: tareas.filter((x) => !x.hecha).length,
    hechas: tareas.filter((x) => x.hecha).length,
    citas: d.horario.puntuales.filter((p) => p.fecha === iso),
    fijos,
    excepcion,
    habitos: d.habitos.filter((h) => d.registrosHabitos[h.id]?.[iso]),
    planes: planesDelDia(iso, { soloAceptados: true }),
    fechas: fechasDelDia(iso),
    google: eventosGoogle(d, iso),
    googleDia: todoElDiaGoogle(d, iso),
  };
}

function htmlMes(d) {
  const hoy = hoyISO();
  const siguiente = new Date(mes.getFullYear(), mes.getMonth() + 1, 1);
  const celdas = [];
  for (let dia = inicioSemana(mes); dia < siguiente || celdas.length % 7; dia = sumarDias(dia, 1)) {
    const iso = aISO(dia);
    const x = delDia(d, iso);
    const fuera = dia.getMonth() !== mes.getMonth();
    const marcas = [];
    if (x.pendientes) marcas.push('<span class="marca-dia marca-dia--pendiente"></span>');
    else if (x.hechas) marcas.push('<span class="marca-dia marca-dia--hecho"></span>');
    x.citas.forEach(() => marcas.push('<span class="marca-dia marca-dia--cita"></span>'));
    x.planes.forEach(() => marcas.push('<span class="marca-dia marca-dia--plan" aria-hidden="true"></span>'));
    if (x.google.length || x.googleDia.length) marcas.push('<span class="marca-dia marca-dia--google"></span>');
    x.fechas.forEach(() => marcas.push('<span class="marca-dia marca-dia--fecha"></span>'));
    const viaje = x.excepcion?.modo === 'nada' ? '<span class="cal__viaje" aria-hidden="true">✈</span>' : '';
    const pie = x.tareas.length ? `<span class="cal__cuenta">${x.hechas}/${x.tareas.length}</span>` : '';
    const habitos = x.habitos.length ? `<span class="cal__habitos" aria-hidden="true">✓${x.habitos.length}</span>` : '';
    const etiqueta = [
      fechaLarga(dia),
      x.tareas.length ? tn(x.tareas.length, '{n} tarea', '{n} tareas') + (x.pendientes ? ` (${tn(x.pendientes, '{n} pendiente', '{n} pendientes')})` : '') : '',
      ...x.citas.map((c) => c.nombre),
      ...x.planes.map((p) => p.titulo),
      ...x.fechas.map((f) => f.titulo),
      x.excepcion ? x.excepcion.nombre : '',
    ].filter(Boolean).join(' · ');
    celdas.push(`
      <button class="cal__dia ${fuera ? 'cal__dia--fuera' : ''} ${iso === hoy ? 'cal__dia--hoy' : ''} ${iso === elegido ? 'cal__dia--elegido' : ''} ${iso < hoy ? 'cal__dia--pasado' : ''} ${x.excepcion?.modo === 'nada' ? 'cal__dia--viaje' : ''}"
        type="button" data-dia="${iso}" aria-pressed="${iso === elegido}" aria-label="${esc(etiqueta)}">
        <span class="cal__num">${dia.getDate()}<span class="cal__iconos">${cabezasDelDia(iso)}${viaje}</span></span>
        <span class="cal__marcas">${marcas.slice(0, 5).join('')}</span>
        <span class="cal__pie">${pie}${habitos}</span>
      </button>`);
  }
  const iniciales = [0, 1, 2, 3, 4, 5, 6].map((i) => `<span class="cal__inicial" aria-hidden="true">${DIAS_CORTOS[i]}</span>`).join('');
  const titulo = new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).formatToParts(mes)
    .filter((p) => p.type === 'month' || p.type === 'year').map((p) => p.value).join(' ');
  const enEsteMes = mes.getTime() === esteMes().getTime();
  return `
    <section class="tarjeta tarjeta--calendario" aria-labelledby="titulo-mes">
      <div class="cal__cabecera">
        <button class="boton-icono boton-icono--visible" type="button" data-mes="-1" aria-label="${t('Mes anterior')}">${icono('izquierda')}</button>
        <h2 class="cal__titulo" id="titulo-mes">${esc(titulo)}</h2>
        <button class="boton-icono boton-icono--visible" type="button" data-mes="1" aria-label="${t('Mes siguiente')}">${icono('derecha')}</button>
        ${enEsteMes ? '' : `<button class="boton-mini cal__hoy" type="button" data-mes-hoy>${t('Hoy')}</button>`}
      </div>
      <div class="cal__rejilla">${iniciales}${celdas.join('')}</div>
      <p class="cal__leyenda">
        <span><span class="marca-dia marca-dia--pendiente"></span> ${t('Pendientes')}</span>
        <span><span class="marca-dia marca-dia--hecho"></span> ${t('Todo hecho')}</span>
        <span><span class="marca-dia marca-dia--cita"></span> ${t('Cita')}</span>
        ${hayNosotros() ? `<span><span class="marca-dia marca-dia--plan"></span> ${t('Plan juntos')}</span>
        <span><span class="marca-dia marca-dia--fecha"></span> ${t('Fecha especial')}</span>` : ''}
        ${d.google ? `<span><span class="marca-dia marca-dia--google"></span> ${t('Google')}</span>` : ''}
      </p>
    </section>`;
}

// Título del día como en el Planner: «Hoy, domingo 20» o «Martes 22 de diciembre».
function tituloDia(iso) {
  const f = desdeISO(iso);
  const rel = { [hoyISO()]: t('Hoy'), [aISO(sumarDias(new Date(), 1))]: t('Mañana'), [aISO(sumarDias(new Date(), -1))]: t('Ayer') }[iso];
  if (rel) return `${rel}, ${nombreDia(f)} ${f.getDate()}`;
  return fechaLarga(f);
}

// Resumen corto del día: lo que tiene hora (en orden), lo que no y los hábitos.
function htmlDia(d) {
  const iso = elegido;
  const x = delDia(d, iso);
  const lista = [];
  const conHora = [
    ...x.fijos.map((b) => ({ inicio: aMin(b.inicio), fin: aMin(b.fin), texto: b.nombre, clase: 'bloque' })),
    ...x.citas.map((c) => ({ inicio: aMin(c.inicio), fin: aMin(c.fin), texto: c.nombre, clase: 'cita' })),
    ...x.planes.map((p) => ({ inicio: aMin(p.inicio), fin: aMin(p.fin), texto: p.titulo, clase: 'plan' })),
    ...x.google.map((g) => ({ inicio: g.inicio, fin: g.fin, texto: g.nombre, clase: 'google' })),
    ...x.tareas.filter((tarea) => tarea.hora).map((tarea) => ({
      inicio: aMin(tarea.hora), fin: Math.min(24 * 60, aMin(tarea.hora) + duracionDe(tarea)), texto: tarea.texto, clase: 'tarea', hecha: tarea.hecha,
    })),
  ].sort((a, b) => a.inicio - b.inicio);
  const sinHora = x.tareas.filter((tarea) => !tarea.hora);

  if (x.excepcion) {
    const texto = x.excepcion.modo === 'nada' ? t('Fuera: {x}', { x: esc(x.excepcion.nombre) }) : t('Día libre: {x}', { x: esc(x.excepcion.nombre) });
    lista.push(`<p class="dia-info">${x.excepcion.modo === 'nada' ? '✈ ' : ''}${texto}</p>`);
  }
  if (x.googleDia.length) lista.push(`<ul class="dia-fechas">${x.googleDia.map((g) => `<li>📅 ${esc(g)} <small>· ${t('todo el día')}</small></li>`).join('')}</ul>`);
  if (x.fechas.length) {
    lista.push(`<ul class="dia-fechas">${x.fechas.map((f) => {
      const anios = aniosDe(f, iso);
      return `<li>${EMOJI_FECHA[f.tipo] || '⭐'} <strong>${esc(f.titulo)}</strong>${anios > 0 ? ` · ${tn(anios, '{n} año', '{n} años')}` : ''}</li>`;
    }).join('')}</ul>`);
  }
  if (conHora.length) {
    lista.push(`<ul class="resumen-horas">${conHora.map((c) => `
      <li class="resumen-horas__item resumen-horas__item--${c.clase} ${c.hecha ? 'resumen-tarea--hecha' : ''}">
        <span class="resumen-horas__hora">${deMin(c.inicio)}–${deMin(c.fin)}</span>
        <span class="resumen-horas__marca" aria-hidden="true">${c.clase === 'plan' ? '♥' : c.clase === 'tarea' ? (c.hecha ? '✓' : '○') : ''}</span>
        <span class="resumen-horas__texto">${esc(c.texto)}</span>
      </li>`).join('')}</ul>`);
  }
  if (sinHora.length) {
    lista.push(`<p class="lista-sub">${t('Sin hora')}</p>
      <ul class="resumen-sin-hora">${sinHora.map((tarea) => `<li class="${tarea.hecha ? 'resumen-tarea--hecha' : ''}">${tarea.hecha ? '✓' : '○'} ${esc(tarea.texto)} <small>${durTexto(duracionDe(tarea))}</small></li>`).join('')}</ul>`);
  }
  if (x.habitos.length) {
    lista.push(`<p class="lista-sub">${t('Hábitos')}</p>
      <p class="resumen-habitos">${x.habitos.map((h) => `<span class="chip"><span class="chip__punto" style="background:var(--${h.color}-fuerte)"></span>${esc(h.nombre)}</span>`).join(' ')}</p>`);
  }
  if (!lista.length) lista.push(`<p class="vacio">${t('Nada apuntado este día.')}</p>`);

  const resumen = x.tareas.length ? tn(x.tareas.length, '{n} tarea', '{n} tareas') + ` · ${tn(x.hechas, '{n} hecha', '{n} hechas')}` : '';
  return `
    <section class="tarjeta" aria-labelledby="titulo-dia-cal" id="dia-cal">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-dia-cal">${esc(tituloDia(iso))}</h2>
        ${resumen ? `<span class="contador">${resumen}</span>` : ''}
      </div>
      ${lista.join('')}
      ${lineaGoogle()}
      <button class="boton" type="button" data-abrir-planner>${icono('calendario')} ${t('Abrir en el Planner')}</button>
    </section>`;
}

function html() {
  const d = datos();
  return `
    ${cabecera({ etiqueta: 'Mi calendario', titulo: 'Tu mes, *de un vistazo*' })}
    <div class="mi-calendario">
      <div class="mi-calendario__mes">${htmlMes(d)}</div>
      <div class="mi-calendario__dia">${htmlDia(d)}</div>
    </div>`;
}

export default {
  render(lienzo) {
    if (!mes) mes = esteMes();
    if (!elegido) elegido = hoyISO();

    const pintar = (enfocar) => {
      // Las tareas que se repiten se crean hasta el final del mes que se ve (nunca hacia atrás).
      const fin = aISO(new Date(mes.getFullYear(), mes.getMonth() + 1, 0));
      if (fin >= hoyISO()) asegurarRepetidas(fin);
      sugerirDia(elegido); // el botón «+» apunta en el día que estás mirando
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };
    conectarLineaGoogle(lienzo, pintar);

    lienzo.addEventListener('click', (e) => {
      const b = (sel) => e.target.closest(sel);
      if (b('[data-mes]')) {
        const paso = Number(b('[data-mes]').dataset.mes);
        mes = new Date(mes.getFullYear(), mes.getMonth() + paso, 1);
        pintar(`[data-mes="${paso}"]`);
      } else if (b('[data-mes-hoy]')) {
        mes = esteMes();
        elegido = hoyISO();
        pintar('[data-mes="1"]');
      } else if (b('[data-dia]')) {
        elegido = b('[data-dia]').dataset.dia;
        const dia = desdeISO(elegido);
        if (dia.getMonth() !== mes.getMonth()) mes = new Date(dia.getFullYear(), dia.getMonth(), 1);
        pintar(`[data-dia="${elegido}"]`);
        if (window.matchMedia('(max-width: 860px)').matches) lienzo.querySelector('#dia-cal')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (b('[data-abrir-planner]')) {
        abrirDia(elegido);
        location.hash = '#/planner';
      }
    });

    pintar();
  },
};
