// Sección «Nosotros»: calendario del mes de los dos, «Libres los dos»,
// planes juntos (que el otro acepta) y fechas especiales.
// Los datos compartidos viven en js/nosotros.js; el horario del otro, en js/pareja.js.

import { cabecera, esc } from '../ui.js';
import { htmlGestos } from '../gestos.js';
import { icono } from '../iconos.js';
import { datos } from '../store.js';
import { t, tn, locale } from '../i18n.js';
import {
  aISO, desdeISO, hoyISO, sumarDias, inicioSemana, fechaLarga, fechaCorta, nombreMes, diasEntre, DIAS_CORTOS,
} from '../fechas.js';
import {
  aMin, deMin, durTexto, restar,
} from '../horario.js';
import { htmlDiaDeDos, bloquesDelDia } from '../dia-horas.js';
import { conectarAgenda } from '../agenda.js';
import { conectarFichas } from '../ficha.js';
import { miFestivo, festivoDe, textoSitio } from '../festivos.js';
import { htmlVivo, conectarVivo } from '../tarjeta-vivo.js';
import { sugerirDia } from '../apunte.js';
import { enlaceGoogle, enlaceGoogleVarios } from '../calendario.js';
import { cabezasDelDia } from '../juegos.js';
import {
  estadoPareja, nombrePareja, ocupadoPareja, diaPareja, compartoNombres, compartirNombres, hayDatosPareja, ocupadoDelDia, alCambiarPareja,
} from '../pareja.js';
import {
  hayNosotros, yoSoy, todosLosPlanes, planesDelDia, fechasDelDia, todasLasFechas, tocaFecha, aniosDe,
  proponerPlan, aceptarPlan, rechazarPlan, borrarPlan, anadirFecha, borrarFecha, alCambiarNosotros,
  fichaPareja, idiomaComun, guardarIdiomaComun, finDelPlan, cuandoEsPlan,
} from '../nosotros.js';
import {
  fichaPropia, textoOcupacion, nombreLenguaMaterna, edad,
} from '../perfil.js';
import { IDIOMAS_COMUNES, nombreIdiomaComun } from '../tarjeta-pareja.js';

// Franja en la que se buscan huecos para estar juntos y se mide lo ocupado.
const VENTANA = { inicio: 8 * 60, fin: 23 * 60 };
const HUECO_MINIMO = 60;

const TIPOS_FECHA = {
  cumple: { emoji: '🎂', get nombre() { return t('Cumpleaños'); } },
  aniversario: { emoji: '💞', get nombre() { return t('Aniversario'); } },
  otra: { emoji: '⭐', get nombre() { return t('Otra fecha'); } },
};

// Se recuerdan mientras la app siga abierta.
let mes = null;      // primer día del mes que se ve (Date)
let elegido = null;  // 'AAAA-MM-DD'
let mensaje = null;  // { tipo, texto }
let borrador = null; // { fecha, inicio, fin } para el formulario de plan

const otro = () => esc(nombrePareja() || t('tu pareja'));
const textoHoras = (p) => (p.cuando ? `(${p.cuando})` : `${p.inicio}–${p.fin}`);

// ---------- Cálculos del día ----------

const sinPlanes = (iso) => ocupadoDelDia(datos(), iso).map(([inicio, fin]) => ({ inicio, fin }));
function ocupadoMio(iso) {
  const mio = sinPlanes(iso);
  const planes = planesDelDia(iso, { soloAceptados: true }).map((p) => ({ inicio: aMin(p.inicio), fin: aMin(p.fin) }));
  return [...mio, ...planes];
}

const todoElDia = (lista) => lista.some((o) => o.inicio <= 0 && o.fin >= 24 * 60);

// Fracción ocupada (0-1) dentro de la franja de 8 a 23.
function fraccion(lista) {
  const libres = restar([{ ...VENTANA }], lista);
  const libre = libres.reduce((s, l) => s + (l.fin - l.inicio), 0);
  return 1 - libre / (VENTANA.fin - VENTANA.inicio);
}

// Huecos en los que estáis libres los dos (null si aún no se sabe su horario).
function libresLosDos(iso) {
  if (!hayDatosPareja(iso)) return null;
  let desde = VENTANA.inicio;
  if (iso === hoyISO()) {
    const ahora = new Date();
    desde = Math.max(desde, Math.ceil((ahora.getHours() * 60 + ahora.getMinutes()) / 15) * 15);
  }
  if (iso < hoyISO() || desde >= VENTANA.fin) return [];
  return restar([{ inicio: desde, fin: VENTANA.fin }], [...ocupadoMio(iso), ...ocupadoPareja(iso)])
    .filter((h) => h.fin - h.inicio >= HUECO_MINIMO);
}

// ---------- Trozos de HTML ----------

function htmlSinPareja() {
  return `
    ${cabecera({ etiqueta: 'Nosotros', titulo: 'Lo nuestro, *a dos*' })}
    <section class="tarjeta">
      <p class="texto-suave">${t('Aquí veréis vuestro calendario juntos, los huecos en los que estáis libres los dos y vuestros planes.')}</p>
      <p class="texto-suave">${t('Para empezar, enlaza tu app con la de tu pareja en <a href="#/ajustes">Ajustes → Mi pareja</a>.')}</p>
    </section>`;
}

function htmlAviso() {
  if (!mensaje) return '';
  return `<p class="aviso aviso--${mensaje.tipo}" role="status">${esc(mensaje.texto)}</p>`;
}

function htmlPropuestas() {
  const yo = yoSoy();
  const pendientes = todosLosPlanes().filter((p) => finDelPlan(p) >= hoyISO() || p.estado === 'rechazado')
    .filter((p) => p.estado === 'propuesto' || (p.estado === 'rechazado' && p.creadoPor === yo));
  if (!pendientes.length) return '';
  const fila = (p) => {
    const cuando = cuandoEsPlan(p);
    const nota = p.nota ? `<span class="plan__nota">${esc(p.nota)}</span>` : '';
    let texto; let botones;
    if (p.estado === 'rechazado') {
      texto = t('{nombre} no puede:', { nombre: otro() });
      botones = `<button class="boton-mini" type="button" data-borrar-plan="${p.id}">${t('Vale')}</button>`;
    } else if (p.creadoPor === yo) {
      texto = t('Esperando a {nombre}:', { nombre: otro() });
      botones = `<button class="boton-mini" type="button" data-retirar-plan="${p.id}">${t('Retirar')}</button>`;
    } else {
      texto = t('{nombre} propone:', { nombre: otro() });
      botones = `
        <button class="boton boton--mini" type="button" data-aceptar-plan="${p.id}">${t('Aceptar')}</button>
        <button class="boton-mini" type="button" data-rechazar-plan="${p.id}">${t('No puedo')}</button>`;
    }
    return `
      <li class="prop-plan ${p.estado === 'rechazado' ? 'prop-plan--no' : ''}">
        <div class="prop-plan__texto">
          <span class="prop-plan__quien">${texto}</span>
          <strong>${esc(p.titulo)}</strong> <span class="prop-plan__cuando">${cuando}</span>${nota}
        </div>
        <div class="prop-plan__botones">${botones}</div>
      </li>`;
  };
  return `
    <section class="tarjeta tarjeta--propuestas" aria-labelledby="titulo-propuestas">
      <h2 class="tarjeta__titulo" id="titulo-propuestas">${t('Propuestas')}</h2>
      <ul class="props-plan">${pendientes.map(fila).join('')}</ul>
    </section>`;
}

// El festivo de cada uno ese día: si lo es para los dos, una línea; si no, de quién es.
function festivosDia(iso) {
  const mio = miFestivo(iso); const suyo = festivoDe(fichaPareja(), iso);
  if (mio && suyo) return [{ nombre: mio.nombre === suyo.nombre ? mio.nombre : `${mio.nombre} / ${suyo.nombre}`, quien: '' }];
  if (mio) return [{ nombre: mio.nombre, quien: fichaPareja()?.vivo?.pais ? t('solo yo') : '' }];
  return suyo ? [{ nombre: suyo.nombre, quien: t('solo {nombre}', { nombre: otro() }) }] : [];
}

function htmlMes() {
  const hoy = hoyISO();
  const primero = mes;
  const lunes = inicioSemana(primero);
  const siguiente = new Date(primero.getFullYear(), primero.getMonth() + 1, 1);
  const celdas = [];
  for (let dia = lunes; dia < siguiente || celdas.length % 7; dia = sumarDias(dia, 1)) {
    const iso = aISO(dia);
    const fuera = dia.getMonth() !== primero.getMonth();
    const planes = planesDelDia(iso);
    const fechas = fechasDelDia(iso);
    const festivos = festivosDia(iso);
    const mio = ocupadoMio(iso);
    const sabe = hayDatosPareja(iso);
    const suyo = ocupadoPareja(iso);
    const marcas = [
      ...planes.map((p) => `<span class="marca-dia marca-dia--plan ${p.estado === 'propuesto' ? 'marca-dia--propuesto' : ''}"></span>`),
      ...fechas.map(() => '<span class="marca-dia marca-dia--fecha"></span>'),
    ].slice(0, 4).join('');
    const viaje = todoElDia(sinPlanes(iso)) || (sabe && todoElDia(suyo)) ? `<span class="cal__viaje" aria-hidden="true">✈</span>` : festivos.length ? '<span class="cal__viaje cal__sol" aria-hidden="true">☀</span>' : '';
    const barra = (lista, clase) => `<span class="cal__barra ${clase}"><span style="width:${Math.round(fraccion(lista) * 100)}%"></span></span>`;
    const etiqueta = [
      fechaLarga(dia),
      ...festivos.map((f) => `${t('festivo')}: ${f.nombre}`),
      ...fechas.map((f) => f.titulo),
      ...planes.map((p) => `${p.titulo} ${textoHoras(p)}${p.estado === 'propuesto' ? ` (${t('propuesta')})` : ''}`),
    ].join(' · ');
    celdas.push(`
      <button class="cal__dia ${fuera ? 'cal__dia--fuera' : ''} ${iso === hoy ? 'cal__dia--hoy' : ''} ${iso === elegido ? 'cal__dia--elegido' : ''} ${iso < hoy ? 'cal__dia--pasado' : ''} ${festivos.length ? 'cal__dia--festivo' : ''}"
        type="button" data-dia="${iso}" aria-pressed="${iso === elegido}" aria-label="${esc(etiqueta)}">
        <span class="cal__num">${dia.getDate()}<span class="cal__iconos">${cabezasDelDia(iso)}${viaje}</span></span>
        <span class="cal__marcas">${marcas}</span>
        <span class="cal__barras">${barra(mio, 'cal__barra--yo')}${sabe ? barra(suyo, 'cal__barra--pareja') : '<span class="cal__barra cal__barra--nada"></span>'}</span>
      </button>`);
  }
  const iniciales = [0, 1, 2, 3, 4, 5, 6].map((i) => `<span class="cal__inicial" aria-hidden="true">${DIAS_CORTOS[i]}</span>`).join('');
  // Mes y año juntos, para que salga en la forma correcta (en griego, «Δεκέμβριος» y no «Δεκεμβρίου»).
  const titulo = new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).formatToParts(primero)
    .filter((x) => x.type === 'month' || x.type === 'year').map((x) => x.value).join(' ');
  const esteMes = primero.getFullYear() === new Date().getFullYear() && primero.getMonth() === new Date().getMonth();
  return `
    <section class="tarjeta tarjeta--calendario" aria-labelledby="titulo-mes">
      <div class="cal__cabecera">
        <button class="boton-icono boton-icono--visible" type="button" data-mes="-1" aria-label="${t('Mes anterior')}">${icono('izquierda')}</button>
        <h2 class="cal__titulo" id="titulo-mes">${esc(titulo)}</h2>
        <button class="boton-icono boton-icono--visible" type="button" data-mes="1" aria-label="${t('Mes siguiente')}">${icono('derecha')}</button>
        ${esteMes ? '' : `<button class="boton-mini cal__hoy" type="button" data-mes-hoy>${t('Hoy')}</button>`}
      </div>
      <div class="cal__rejilla">${iniciales}${celdas.join('')}</div>
      <p class="cal__leyenda">
        <span><span class="marca-dia marca-dia--plan"></span> ${t('Plan')}</span>
        <span><span class="marca-dia marca-dia--plan marca-dia--propuesto"></span> ${t('Propuesta')}</span>
        <span><span class="marca-dia marca-dia--fecha"></span> ${t('Fecha especial')}</span>
        <span><span class="cal__barra cal__barra--yo cal__barra--muestra"><span style="width:100%"></span></span> ${t('Yo')}</span>
        <span><span class="cal__barra cal__barra--pareja cal__barra--muestra"><span style="width:100%"></span></span> ${otro()}</span>
        <span>✈ ${t('Fuera')}</span>
        <span><span class="cal__sol" aria-hidden="true">☀</span> ${t('Festivo')}</span>
      </p>
      <p class="nota-pie">${t('Las barritas muestran cuánto está ocupado cada uno entre las 8:00 y las 23:00.')} ${t('Aquí sale lo de los dos; tus tareas y citas, con su nombre, están en')} <a class="enlace-suave" href="#/calendario">${t('Mi agenda')}</a>.</p>
    </section>`;
}

// Mi día y el suyo, uno al lado del otro. En el mío se puede tocar para apuntar, cambiar y mover.
function htmlDosDias(iso, libres) {
  const sabe = hayDatosPareja(iso);
  const mio = ocupadoMio(iso);
  const suyo = ocupadoPareja(iso);
  const planes = planesDelDia(iso).map((p) => ({ inicio: aMin(p.inicio), fin: aMin(p.fin), texto: `♥ ${p.titulo}`, tipo: p.estado === 'aceptado' ? 'plan' : 'propuesta', origen: 'plan', cuando: p.cuando }));
  const propuestas = planes.filter((p) => p.tipo === 'propuesta');
  const fueraYo = todoElDia(sinPlanes(iso)); const fueraEl = sabe && todoElDia(suyo);
  const sinHora = (datos().tareas[iso] || []).filter((x) => !x.hora && !x.hecha).length;
  const n = new Date();
  const cabeza = (clase, nombre, nota) => `<strong><span class="punto punto--${clase}" aria-hidden="true"></span> ${nombre}</strong><small>${nota}</small>`;
  return `
    ${htmlDiaDeDos([
    { iso, cabecera: cabeza('yo', t('Yo'), fueraYo ? `✈ ${t('fuera todo el día')}` : sinHora ? t('+{n} sin hora', { n: sinHora }) : !mio.length ? t('libre todo el día') : ''), bloques: [...bloquesDelDia(datos(), iso), ...propuestas] },
    { dia: iso, cabecera: cabeza('pareja', otro(), !sabe ? t('aún no sé su horario de este día') : fueraEl ? `✈ ${t('fuera todo el día')}` : !suyo.length && !planes.some((p) => p.tipo === 'plan') ? t('libre todo el día') : ''), bloques: [...(fueraEl ? [] : diaPareja(iso).map((o) => ({ ...o, texto: o.texto || t('Ocupado'), tipo: 'pareja', origen: o.texto ? 'pareja-nombre' : 'pareja' }))), ...planes] },
  ], { ahora: iso === hoyISO() ? n.getHours() * 60 + n.getMinutes() : null, libres: libres || [] })}
    <p class="nota-pie">${libres?.length ? `<span class="muestra-libre" aria-hidden="true"></span> ${t('En verde, cuando estáis libres los dos.')} ` : ''}${t('Toca una hora de tu columna para apuntar algo.')}</p>
    <label class="campo-linea"><input type="checkbox" data-con-nombres ${compartoNombres() ? 'checked' : ''}> ${t('Que {nombre} vea también qué hago, no solo las horas', { nombre: otro() })}</label>
    ${compartoNombres() ? `<p class="nota-pie">${t('Ve el nombre de tus tareas y eventos con hora. ¡Ojo con las sorpresas! Lo de Google Calendar va siempre sin nombre.')}</p>` : ''}`;
}

function htmlDia() {
  const iso = elegido;
  const dia = desdeISO(iso);
  const pasado = iso < hoyISO();
  const festivos = festivosDia(iso).map((f) => `<li class="dia-fecha">☀ <strong>${esc(f.nombre)}</strong> · ${t('festivo')}${f.quien ? ` (${f.quien})` : ''}</li>`).join('');
  const fechas = festivos + fechasDelDia(iso).map((f) => {
    const anios = aniosDe(f, iso);
    const extra = anios > 0 ? ` · ${tn(anios, '{n} año', '{n} años')}` : '';
    return `<li class="dia-fecha">${TIPOS_FECHA[f.tipo]?.emoji || '⭐'} <strong>${esc(f.titulo)}</strong>${extra}</li>`;
  }).join('');
  const planes = planesDelDia(iso).map((p) => {
    const entero = todosLosPlanes().find((x) => x.id === p.id); // sin cortar por días
    const tarea = { texto: p.titulo, hora: p.inicio, duracion: Math.max(15, aMin(p.fin) - aMin(p.inicio)) };
    const google = p.estado === 'aceptado' && !pasado
      ? `<a class="boton-mini" href="${esc(p.dias ? enlaceGoogleVarios(entero) : enlaceGoogle(tarea, iso))}" target="_blank" rel="noopener">📅 ${t('Al calendario')}</a>` : '';
    const estado = p.estado === 'propuesto' ? `<span class="chip chip--propuesta">${t('propuesta')}</span>` : '';
    return `
      <li class="plan">
        <span class="tarea__hora">${p.entero ? `<small>${t('todo el día')}</small>` : `${p.inicio}<small>${p.fin}</small>`}</span>
        <span class="plan__texto"><strong>♥ ${esc(p.titulo)}</strong> ${estado}${p.cuando ? `<span class="plan__nota">${p.cuando}</span>` : ''}${p.nota ? `<span class="plan__nota">${esc(p.nota)}</span>` : ''}</span>
        <span class="plan__botones">${google}
          <button class="boton-icono boton-icono--visible" type="button" data-cancelar-plan="${p.id}" aria-label="${t('Cancelar plan')}">${icono('cerrar')}</button>
        </span>
      </li>`;
  }).join('');

  const libres = libresLosDos(iso);
  let bloqueLibres;
  if (pasado) bloqueLibres = '';
  else if (libres === null) bloqueLibres = `<p class="vacio">${t('Aún no sé el horario de {nombre} para este día: se comparten las próximas seis semanas.', { nombre: otro() })}</p>`;
  else if (!libres.length) bloqueLibres = `<p class="vacio">${t('Este día no tenéis ningún hueco de una hora o más los dos a la vez.')}</p>`;
  else {
    bloqueLibres = `<ul class="huecos">${libres.map((h) => `
      <li><button class="hueco" type="button" data-hueco="${h.inicio}-${h.fin}">
        <span>${deMin(h.inicio)}–${deMin(h.fin)}</span><small>${durTexto(h.fin - h.inicio)}</small>
        <span class="hueco__mas">${icono('mas')} ${t('Plan')}</span>
      </button></li>`).join('')}</ul>`;
  }

  return `
    <section class="tarjeta tarjeta--dia-nos" aria-labelledby="titulo-dia-nos" id="dia-nos">
      <p class="etiqueta-dia">${iso === hoyISO() ? t('Hoy') : ''}</p>
      <h2 class="tarjeta__titulo" id="titulo-dia-nos">${esc(fechaLarga(dia))}</h2>
      ${fechas ? `<ul class="dia-fechas">${fechas}</ul>` : ''}
      ${htmlDosDias(iso, libres)}
      ${planes ? `<ul class="planes">${planes}</ul>` : ''}
      ${pasado ? '' : `<h3 class="subtitulo">${t('Libres los dos')}</h3>${bloqueLibres}`}
      ${pasado ? '' : htmlFormularioPlan(iso)}
    </section>`;
}

function htmlFormularioPlan(iso) {
  const b = borrador && borrador.fecha === iso ? borrador : { fecha: iso, inicio: '', fin: '' };
  return `
    <form class="form-plan" data-accion="plan" id="form-plan">
      <h3 class="subtitulo">${t('Proponer un plan')}</h3>
      <input class="campo" name="titulo" id="plan-titulo" maxlength="80" required placeholder="${t('¿Qué hacemos? (cena, cine, paseo…)')}" aria-label="${t('Plan')}">
      <div class="form-plan__cuando">
        <span>${t('Desde')}</span>
        <input class="campo campo--fecha" type="date" name="fecha" value="${b.fecha}" min="${hoyISO()}" required aria-label="${t('Día en que empieza')}">
        <input class="campo campo--hora" type="time" name="inicio" value="${b.inicio}" required aria-label="${t('Hora a la que empieza')}">
        <span>${t('Hasta')}</span>
        <input class="campo campo--fecha" type="date" name="fechaFin" value="${b.fecha}" min="${b.fecha}" required aria-label="${t('Día en que termina')}">
        <input class="campo campo--hora" type="time" name="fin" value="${b.fin}" required aria-label="${t('Hora a la que termina')}">
      </div>
      <p class="nota-pie" data-ayuda-dias aria-live="polite">${t('¿Dura varios días? Cambia el día de «Hasta».')}</p>
      <input class="campo" name="nota" maxlength="140" placeholder="${t('Una nota, si quieres (dónde, qué llevar…)')}" aria-label="${t('Nota')}">
      <button class="boton" type="submit">${t('Proponer plan')}</button>
      <p class="nota-pie">${t('{nombre} lo verá como propuesta y podrá aceptarlo. Cuando lo acepte, saldrá en la agenda de los dos.', { nombre: otro() })}</p>
    </form>`;
}

// Próximas fechas especiales (en los próximos 12 meses), ordenadas.
function proximaVez(f) {
  const hoy = hoyISO();
  if (!f.anual) return f.fecha >= hoy ? f.fecha : null;
  for (let i = 0; i < 2; i += 1) {
    const anio = Number(hoy.slice(0, 4)) + i;
    let iso = `${anio}${f.fecha.slice(4)}`;
    if (!tocaFecha(f, iso)) iso = `${anio}-02-28`; // 29 de febrero en año no bisiesto
    if (iso >= hoy && tocaFecha(f, iso)) return iso;
  }
  return null;
}

function htmlFechas() {
  const lista = todasLasFechas()
    .map((f) => ({ f, cuando: proximaVez(f) }))
    .sort((a, b) => (a.cuando || '9999').localeCompare(b.cuando || '9999'));
  const filas = lista.map(({ f, cuando }) => {
    const tipo = TIPOS_FECHA[f.tipo] || TIPOS_FECHA.otra;
    const texto = cuando
      ? `${fechaCorta(desdeISO(cuando))} ${nombreMes(desdeISO(cuando).getMonth(), 'short')}${f.anual ? ` · ${t('cada año')}` : ''}`
      : t('ya pasó');
    return `
      <li class="fecha-esp">
        <span class="fecha-esp__emoji" aria-hidden="true">${tipo.emoji}</span>
        <span class="fecha-esp__texto"><strong>${esc(f.titulo)}</strong><small>${tipo.nombre} · ${texto}</small></span>
        ${f.auto
          ? `<small class="fecha-esp__auto">${t('de vuestras fichas')}</small>`
          : `<button class="boton-icono" type="button" data-borrar-fecha="${f.id}" aria-label="${t('Borrar «{x}»', { x: esc(f.titulo) })}">${icono('cerrar')}</button>`}
      </li>`;
  }).join('');
  return `
    <section class="tarjeta" aria-labelledby="titulo-fechas">
      <h2 class="tarjeta__titulo" id="titulo-fechas">${t('Fechas especiales')}</h2>
      ${filas ? `<ul class="fechas-esp">${filas}</ul>` : `<p class="vacio">${t('Cumpleaños, vuestro aniversario, el día que os conocisteis… Las veréis los dos en el calendario.')}</p>`}
      <form class="form-fecha" data-accion="fecha">
        <input class="campo" name="titulo" maxlength="60" required placeholder="${t('Por ejemplo: Cumple de mamá')}" aria-label="${t('Nombre de la fecha')}">
        <div class="form-plan__fila">
          <input class="campo campo--fecha" type="date" name="fecha" required aria-label="${t('Fecha')}">
          <select class="campo campo--mini" name="tipo" aria-label="${t('Tipo')}">
            ${Object.entries(TIPOS_FECHA).map(([id, tf]) => `<option value="${id}">${tf.emoji} ${tf.nombre}</option>`).join('')}
          </select>
        </div>
        <label class="campo-linea"><input type="checkbox" name="anual" checked> ${t('Se repite cada año')}</label>
        <button class="boton boton--suave" type="submit">${icono('mas')} ${t('Añadir fecha')}</button>
      </form>
    </section>`;
}

// ---------- Sobre nosotros: las dos fichas y el idioma en que habláis ----------

function htmlFicha(f, nombre, esMia) {
  if (!f) {
    return `<div class="persona"><p class="persona__nombre">${nombre}</p><small>${t('Aún no ha rellenado su ficha.')}</small></div>`;
  }
  const n = edad(f.cumple);
  const cumple = f.cumple
    ? `🎂 ${new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' }).format(desdeISO(f.cumple))}${n !== null ? ` · ${tn(n, '{n} año', '{n} años')}` : ''}` : '';
  const lineas = [
    cumple,
    textoOcupacion(f) ? `💼 ${textoOcupacion(f)}` : '',
    f.lengua ? `🗣 ${t('Lengua materna: {x}', { x: nombreLenguaMaterna(f.lengua) })}` : '',
    textoSitio(f.vivo) ? `🏠 ${esc(textoSitio(f.vivo))}` : '',
  ].filter(Boolean);
  return `
    <div class="persona">
      <p class="persona__nombre">${esc(f.nombre || nombre)}</p>
      ${lineas.length ? lineas.map((l) => `<p>${l}</p>`).join('') : `<small>${t('Sin datos todavía.')}</small>`}
      ${esMia ? `<small><a href="#/ajustes">${t('Cambiar mi ficha')}</a></small>` : ''}
    </div>`;
}

function htmlSobreNosotros() {
  const comun = idiomaComun();
  return `
    <section class="tarjeta" aria-labelledby="titulo-sobre">
      <h2 class="tarjeta__titulo" id="titulo-sobre">${t('Sobre nosotros')}</h2>
      <div class="fichas">
        ${htmlFicha(fichaPropia(), t('Yo'), true)}
        ${htmlFicha(fichaPareja(), otro(), false)}
      </div>
      <h3 class="subtitulo" id="donde-vivo" tabindex="-1">${t('Dónde vivo y mis festivos')}</h3>
      ${htmlVivo({ conOcupacion: true })}
      <p class="nota-pie">${t('{nombre} rellena lo suyo en su app. Si vivís juntos, le saldrá un botón para poner lo mismo que tú.', { nombre: otro() })}</p>
      <p class="campo-etiqueta">${t('Entre nosotros hablamos en…')}</p>
      <div class="filtros" role="group" aria-label="${t('Entre nosotros hablamos en…')}">
        ${IDIOMAS_COMUNES.map((x) => `<button class="filtro" type="button" data-idioma-comun="${x.id}" aria-pressed="${x.id === comun}">${nombreIdiomaComun(x.id)}</button>`).join('')}
      </div>
    </section>`;
}

function html() {
  if (!hayNosotros()) return htmlSinPareja();
  const p = estadoPareja();
  const avisoEnlace = p.fase === 'esperando'
    ? `<p class="aviso aviso--ok" role="status">${t('Falta que {nombre} abra la app para terminar. En cuanto lo haga, verás su horario en tu agenda.', { nombre: otro() })}</p>`
    : p.fase === 'sin-acceso'
      ? `<p class="aviso aviso--error" role="status">${t('{nombre} ya no comparte su horario contigo.', { nombre: otro() })}</p>` : '';
  return `
    ${cabecera({ etiqueta: 'Nosotros', titulo: 'Lo nuestro, *a dos*' })}
    ${avisoEnlace}
    ${htmlAviso()}
    ${datos().perfil?.vivo?.pais ? '' : `<p class="aviso aviso--ok aviso-vivo">☀ ${t('Dime dónde vives y pongo yo los festivos en tu agenda.')} <button class="boton boton--mini" type="button" data-ir-vivo>${t('Decir dónde vivo')}</button></p>`}
    ${htmlGestos()}
    ${htmlPropuestas()}
    <div class="nosotros">
      <div class="nosotros__calendario">${htmlMes()}</div>
      <div class="nosotros__dia">${htmlDia()}</div>
      <div class="nosotros__fechas">${htmlFechas()}</div>
    </div>
    ${htmlSobreNosotros()}`;
}

// ---------- Eventos ----------

const ERRORES = {
  'sin-nube': 'Para guardar planes hace falta estar conectada a tu cuenta y a internet.',
  error: 'No se ha podido guardar. Revisa tu internet e inténtalo de nuevo.',
};

// El día de «Hasta» sigue al de «Desde». Con varios días, las horas son opcionales.
function ajustarDias(f, tocado) {
  f.fin.setCustomValidity('');
  if (tocado === 'fecha' && f.fecha.value) {
    const seguia = !f.fechaFin.value || f.fechaFin.value === f.fechaFin.min;
    f.fechaFin.min = f.fecha.value;
    if (seguia || f.fechaFin.value < f.fecha.value) f.fechaFin.value = f.fecha.value;
  }
  const varios = f.fechaFin.value > f.fecha.value;
  f.inicio.required = !varios;
  f.fin.required = !varios;
  f.querySelector('[data-ayuda-dias]').textContent = varios
    ? t('{n} días seguidos. Las horas puedes dejarlas vacías.', { n: diasEntre(desdeISO(f.fecha.value), desdeISO(f.fechaFin.value)) + 1 })
    : t('¿Dura varios días? Cambia el día de «Hasta».');
}

export default {
  render(lienzo) {
    if (!mes) { const h = new Date(); mes = new Date(h.getFullYear(), h.getMonth(), 1); }
    if (!elegido) elegido = hoyISO();
    mensaje = null;

    const pintar = (enfocar) => {
      sugerirDia(elegido); // el «+» apunta en el día que se ve
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };
    const resultado = (error, ok, enfocar) => {
      mensaje = error ? { tipo: 'error', texto: t(ERRORES[error] || ERRORES.error) } : (ok ? { tipo: 'ok', texto: ok } : null);
      pintar(enfocar);
    };

    // Lo que llega de la nube se pinta al momento, salvo si estás escribiendo.
    const repintar = () => {
      if (!lienzo.isConnected) { dejar1(); dejar2(); return; }
      if (lienzo.contains(document.activeElement) && document.activeElement.matches('input:not([type="checkbox"]), textarea, select')) return;
      pintar();
    };
    const dejar1 = alCambiarNosotros(repintar);
    const dejar2 = alCambiarPareja(repintar);

    lienzo.addEventListener('click', async (e) => {
      const b = (sel) => e.target.closest(sel);
      if (b('[data-ir-vivo]')) {
        const donde = lienzo.querySelector('#donde-vivo');
        donde.scrollIntoView({ behavior: 'smooth', block: 'start' });
        donde.focus({ preventScroll: true });
      } else if (b('[data-mes]')) {
        const paso = Number(b('[data-mes]').dataset.mes);
        mes = new Date(mes.getFullYear(), mes.getMonth() + paso, 1);
        pintar(`[data-mes="${paso}"]`);
      } else if (b('[data-mes-hoy]')) {
        const h = new Date(); mes = new Date(h.getFullYear(), h.getMonth(), 1); elegido = hoyISO();
        pintar('[data-mes="1"]');
      } else if (b('[data-dia]')) {
        elegido = b('[data-dia]').dataset.dia;
        const d = desdeISO(elegido);
        if (d.getMonth() !== mes.getMonth()) mes = new Date(d.getFullYear(), d.getMonth(), 1);
        mensaje = null;
        pintar(`[data-dia="${elegido}"]`);
        if (window.matchMedia('(max-width: 860px)').matches) lienzo.querySelector('#dia-nos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (b('[data-hueco]')) {
        const [inicio, fin] = b('[data-hueco]').dataset.hueco.split('-').map(Number);
        // Se propone un plan de hasta 2 horas al principio del hueco.
        borrador = { fecha: elegido, inicio: deMin(inicio), fin: deMin(Math.min(fin, inicio + 120)) };
        pintar('#plan-titulo');
      } else if (b('[data-aceptar-plan]')) {
        resultado(await aceptarPlan(b('[data-aceptar-plan]').dataset.aceptarPlan), t('¡Plan aceptado! Ya está en la agenda de los dos.'));
      } else if (b('[data-rechazar-plan]')) {
        resultado(await rechazarPlan(b('[data-rechazar-plan]').dataset.rechazarPlan));
      } else if (b('[data-retirar-plan]') || b('[data-borrar-plan]')) {
        const id = (b('[data-retirar-plan]') || b('[data-borrar-plan]')).dataset;
        resultado(await borrarPlan(id.retirarPlan || id.borrarPlan));
      } else if (b('[data-cancelar-plan]')) {
        if (!confirm(t('¿Cancelar este plan? Desaparecerá también del calendario de {nombre}.', { nombre: nombrePareja() || t('tu pareja') }))) return;
        resultado(await borrarPlan(b('[data-cancelar-plan]').dataset.cancelarPlan));
      } else if (b('[data-idioma-comun]')) {
        const x = b('[data-idioma-comun]').dataset.idiomaComun;
        resultado(await guardarIdiomaComun(x), null, `[data-idioma-comun="${x}"]`);
      } else if (b('[data-borrar-fecha]')) {
        if (!confirm(t('¿Borrar esta fecha especial? Se borra para los dos.'))) return;
        resultado(await borrarFecha(b('[data-borrar-fecha]').dataset.borrarFecha));
      }
    });

    conectarVivo(lienzo, pintar);
    conectarAgenda(lienzo);
    conectarFichas(lienzo);
    lienzo.addEventListener('change', (e) => {
      if (e.target.matches('[data-con-nombres]')) { compartirNombres(e.target.checked); pintar('[data-con-nombres]'); }
      const f = e.target.form;
      if (f?.dataset.accion === 'plan') ajustarDias(f, e.target.name);
    });

    lienzo.addEventListener('submit', async (e) => {
      const f = e.target;
      if (f.dataset.accion === 'plan') {
        e.preventDefault();
        const titulo = f.titulo.value.trim();
        const { value: fecha } = f.fecha;
        const fechaFin = f.fechaFin.value > fecha ? f.fechaFin.value : fecha;
        const inicio = f.inicio.value; const fin = f.fin.value;
        if (!titulo || !fecha || (fechaFin === fecha && (!inicio || !fin))) return;
        if (fechaFin === fecha && aMin(fin) <= aMin(inicio)) {
          // Sin volver a pintar, para no perder lo escrito.
          f.fin.setCustomValidity(t('La hora de fin tiene que ser después de la de inicio.'));
          f.fin.reportValidity();
          return;
        }
        borrador = null;
        const error = await proponerPlan({ titulo, fecha, fechaFin, inicio, fin, nota: f.nota.value.trim() });
        if (!error) {
          elegido = fecha;
          const d = desdeISO(fecha); mes = new Date(d.getFullYear(), d.getMonth(), 1);
        }
        resultado(error, t('Plan propuesto. Cuando {nombre} lo acepte, saldrá en vuestras agendas.', { nombre: nombrePareja() || t('tu pareja') }));
      } else if (f.dataset.accion === 'fecha') {
        e.preventDefault();
        const titulo = f.titulo.value.trim();
        if (!titulo || !f.fecha.value) return;
        const error = await anadirFecha({ titulo, fecha: f.fecha.value, tipo: f.tipo.value, anual: f.anual.checked });
        resultado(error, t('Fecha guardada. La veréis los dos en el calendario.'));
      }
    });

    pintar();
  },
};
