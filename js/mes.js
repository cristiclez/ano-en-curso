// EL MES · la rejilla del mes de «Mi agenda» (js/secciones/planner.js): tareas, citas, viajes,
// hábitos, Google y, con pareja, los planes juntos y las fechas especiales. Tocar un día lo abre.

import { esc } from './ui.js';
import { icono } from './iconos.js';
import { t, tn, locale } from './i18n.js';
import { aISO, hoyISO, sumarDias, inicioSemana, fechaLarga, DIAS_CORTOS } from './fechas.js';
import { aMin, deMin, excepcionDe } from './horario.js';
import { planesDelDia, fechasDelDia, hayNosotros } from './nosotros.js';
import { cabezasDelDia } from './juegos.js';
import { citasDelDia } from './varios-dias.js';
import { eventosGoogle, todoElDiaGoogle } from './google.js';
import { miFestivo } from './festivos.js';

export const primerDia = (f) => new Date(f.getFullYear(), f.getMonth(), 1);
const esteMes = () => primerDia(new Date());

// Todo lo de un día, para su celda.
function delDia(d, iso) {
  const tareas = d.tareas[iso] || [];
  return {
    tareas,
    pendientes: tareas.filter((x) => !x.hecha).length,
    hechas: tareas.filter((x) => x.hecha).length,
    citas: citasDelDia(d.horario, iso),
    excepcion: excepcionDe(d.horario, iso),
    festivo: miFestivo(iso, d),
    habitos: d.habitos.filter((h) => d.registrosHabitos[h.id]?.[iso]),
    planes: planesDelDia(iso, { soloAceptados: true }),
    fechas: fechasDelDia(iso),
    google: eventosGoogle(d, iso),
    googleDia: todoElDiaGoogle(d, iso),
  };
}

// En pantalla ancha, lo que hay ese día con su nombre (hasta 3); en el móvil, solo los puntos.
function cosasDelDia(x) {
  const cosas = [
    ...(x.festivo ? [{ h: -3, texto: `☀ ${x.festivo.nombre}`, clase: 'festivo' }] : []),
    ...x.fechas.map((f) => ({ h: -2, texto: f.titulo, clase: 'fecha' })),
    ...x.googleDia.map((g) => ({ h: -1, texto: g, clase: 'google' })),
    ...x.citas.map((c) => ({ h: c.dia > 1 || c.entero ? -1 : aMin(c.inicio), texto: `${c.dia > 1 || c.entero ? '' : `${c.inicio} `}${c.nombre}`, clase: 'cita' })),
    ...x.planes.map((p) => ({ h: p.dia > 1 || p.entero ? -1 : aMin(p.inicio), texto: `${p.dia > 1 || p.entero ? '' : `${p.inicio} `}♥ ${p.titulo}`, clase: 'plan' })),
    ...x.google.map((g) => ({ h: g.inicio, texto: `${deMin(g.inicio)} ${g.nombre}`, clase: 'google' })),
    ...x.tareas.map((y) => ({ h: y.hecha ? 5000 : y.hora ? aMin(y.hora) : 3000, texto: `${y.hora ? `${y.hora} ` : ''}${y.texto}`, clase: y.hecha ? 'hecha' : 'tarea' })),
  ].sort((a, b) => a.h - b.h);
  if (!cosas.length) return '';
  const ver = cosas.length > 3 ? 2 : 3;
  return `<span class="cal__cosas" aria-hidden="true">${cosas.slice(0, ver).map((c) => `<span class="cal__cosa cal__cosa--${c.clase}">${esc(c.texto)}</span>`).join('')}${
    cosas.length > ver ? `<span class="cal__mas">${t('+{n} más', { n: cosas.length - ver })}</span>` : ''}</span>`;
}

export function htmlMes(d, mes, elegido) {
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
    const viaje = x.excepcion?.modo === 'nada' ? '<span class="cal__viaje" aria-hidden="true">✈</span>' : x.festivo ? '<span class="cal__viaje cal__sol" aria-hidden="true">☀</span>' : '';
    const pie = x.tareas.length ? `<span class="cal__cuenta">${x.hechas}/${x.tareas.length}</span>` : '';
    const habitos = x.habitos.length ? `<span class="cal__habitos" aria-hidden="true">✓${x.habitos.length}</span>` : '';
    const etiqueta = [
      fechaLarga(dia),
      x.tareas.length ? tn(x.tareas.length, '{n} tarea', '{n} tareas') + (x.pendientes ? ` (${tn(x.pendientes, '{n} pendiente', '{n} pendientes')})` : '') : '',
      ...x.citas.map((c) => c.nombre),
      ...x.planes.map((p) => p.titulo),
      ...x.fechas.map((f) => f.titulo),
      x.festivo ? `${t('festivo')}: ${x.festivo.nombre}` : '',
      x.excepcion && !x.excepcion.auto ? x.excepcion.nombre : '',
    ].filter(Boolean).join(' · ');
    celdas.push(`
      <button class="cal__dia ${fuera ? 'cal__dia--fuera' : ''} ${iso === hoy ? 'cal__dia--hoy' : ''} ${iso === elegido ? 'cal__dia--elegido' : ''} ${iso < hoy ? 'cal__dia--pasado' : ''} ${x.excepcion?.modo === 'nada' ? 'cal__dia--viaje' : x.festivo ? 'cal__dia--festivo' : ''}"
        type="button" data-dia="${iso}" aria-pressed="${iso === elegido}" aria-label="${esc(etiqueta)}">
        <span class="cal__num">${dia.getDate()}<span class="cal__iconos">${cabezasDelDia(iso)}${viaje}</span></span>
        <span class="cal__marcas">${marcas.slice(0, 5).join('')}</span>
        ${cosasDelDia(x)}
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
        ${d.perfil?.vivo?.pais ? `<span><span class="cal__sol" aria-hidden="true">☀</span> ${t('Festivo')}</span>` : ''}
        ${d.google ? `<span><span class="marca-dia marca-dia--google"></span> ${t('Google')}</span>` : ''}
      </p>
      ${hayNosotros() ? `<p class="nota-pie">${t('Este calendario es solo tuyo. Lo de los dos y cuándo estáis libres, en')} <a class="enlace-suave" href="#/nosotros">${t('Nosotros')}</a>.</p>` : ''}
    </section>`;
}
