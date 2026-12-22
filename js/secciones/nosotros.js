// Sección «Nosotros»: calendario del mes de los dos, «Libres los dos»,
// planes juntos (que el otro acepta) y fechas especiales.
// Los datos compartidos viven en js/nosotros.js; el horario del otro, en js/pareja.js.

import { cabecera, esc } from '../ui.js';
import { icono } from '../iconos.js';
import { datos } from '../store.js';
import { t, tn, locale, idioma } from '../i18n.js';
import {
  aISO, desdeISO, hoyISO, sumarDias, inicioSemana, fechaLarga, fechaCorta, nombreMes, DIAS_CORTOS,
} from '../fechas.js';
import {
  aMin, deMin, durTexto, restar,
} from '../horario.js';
import { enlaceGoogle } from '../calendario.js';
import { cabezasDelDia } from '../juegos.js';
import {
  estadoPareja, nombrePareja, ocupadoPareja, hayDatosPareja, ocupadoDelDia, alCambiarPareja,
} from '../pareja.js';
import {
  hayNosotros, yoSoy, todosLosPlanes, planesDelDia, fechasDelDia, todasLasFechas, tocaFecha, aniosDe,
  proponerPlan, aceptarPlan, rechazarPlan, borrarPlan, anadirFecha, borrarFecha, alCambiarNosotros,
  fichaPareja, idiomaComun, guardarIdiomaComun,
} from '../nosotros.js';
import {
  fichaPropia, textoOcupacion, nombreLenguaMaterna, edad,
} from '../perfil.js';
import { IDIOMAS_COMUNES, nombreIdiomaComun } from '../tarjeta-pareja.js';
import {
  miFraseDeHoy, suFraseDeHoy, fijarFrasesDeHoy, recomendar, marcarSabida, misFrases, frasesDeLaSemana, lunesDeHoy,
  paraRecomendar, loQueAprendo, loQueAprendeElOtro, cambiarLoQueAprendo, textoDe, significadoDe, frase,
  hayFraseEl, puedeHablar, hablar, alLlegarVoces, LENGUAS, notaDe, aprendoPorLenguaMaterna,
} from '../frases.js';
import { TEMAS_FRASES } from '../frases-datos.js';
import { paraRepasar, apuntarRepaso, diasSiguiente } from '../repaso.js';
import { preguntaDelDia, preguntasPasadas, responder, LARGO_RESPUESTA } from '../preguntas.js';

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
let eligiendoFrase = false;   // abierta la lista para recomendarle una frase
let temaFrase = 'dia';
let repaso = null;            // { cola: [{ id, f, nivel }], total, vista, falladas: Set } mientras repasas
let respuestaBorrador = null; // lo que escribes en la pregunta del día (null = sin empezar o ya guardada)

const otro = () => esc(nombrePareja() || t('tu pareja'));
const textoHoras = (p) => `${p.inicio}–${p.fin}`;

// ---------- Cálculos del día ----------

function ocupadoMio(iso) {
  const mio = ocupadoDelDia(datos(), iso).map(([inicio, fin]) => ({ inicio, fin }));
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

function textoOcupado(lista, sabe = true) {
  if (!sabe) return t('aún no sé su horario de este día');
  if (todoElDia(lista)) return t('fuera todo el día');
  const dentro = lista.filter((o) => o.fin > VENTANA.inicio && o.inicio < VENTANA.fin)
    .sort((a, b) => a.inicio - b.inicio);
  if (!dentro.length) return t('libre todo el día');
  return `${t('ocupado')} ${dentro.map((o) => `${deMin(o.inicio)}–${deMin(o.fin)}`).join(' · ')}`;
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
  const pendientes = todosLosPlanes().filter((p) => p.fecha >= hoyISO() || p.estado === 'rechazado')
    .filter((p) => p.estado === 'propuesto' || (p.estado === 'rechazado' && p.creadoPor === yo));
  if (!pendientes.length) return '';
  const fila = (p) => {
    const cuando = `${fechaCorta(desdeISO(p.fecha))} · ${textoHoras(p)}`;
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
    const mio = ocupadoMio(iso);
    const sabe = hayDatosPareja(iso);
    const suyo = ocupadoPareja(iso);
    const marcas = [
      ...planes.map((p) => `<span class="marca-dia marca-dia--plan ${p.estado === 'propuesto' ? 'marca-dia--propuesto' : ''}"></span>`),
      ...fechas.map(() => '<span class="marca-dia marca-dia--fecha"></span>'),
    ].slice(0, 4).join('');
    const viaje = todoElDia(mio) || (sabe && todoElDia(suyo)) ? `<span class="cal__viaje" aria-hidden="true">✈</span>` : '';
    const barra = (lista, clase) => `<span class="cal__barra ${clase}"><span style="width:${Math.round(fraccion(lista) * 100)}%"></span></span>`;
    const etiqueta = [
      fechaLarga(dia),
      ...fechas.map((f) => f.titulo),
      ...planes.map((p) => `${p.titulo} ${textoHoras(p)}${p.estado === 'propuesto' ? ` (${t('propuesta')})` : ''}`),
    ].join(' · ');
    celdas.push(`
      <button class="cal__dia ${fuera ? 'cal__dia--fuera' : ''} ${iso === hoy ? 'cal__dia--hoy' : ''} ${iso === elegido ? 'cal__dia--elegido' : ''} ${iso < hoy ? 'cal__dia--pasado' : ''}"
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
      </p>
      <p class="nota-pie">${t('Las barritas muestran cuánto está ocupado cada uno entre las 8:00 y las 23:00.')}</p>
    </section>`;
}

function htmlDia() {
  const iso = elegido;
  const dia = desdeISO(iso);
  const pasado = iso < hoyISO();
  const fechas = fechasDelDia(iso).map((f) => {
    const anios = aniosDe(f, iso);
    const extra = anios > 0 ? ` · ${tn(anios, '{n} año', '{n} años')}` : '';
    return `<li class="dia-fecha">${TIPOS_FECHA[f.tipo]?.emoji || '⭐'} <strong>${esc(f.titulo)}</strong>${extra}</li>`;
  }).join('');
  const planes = planesDelDia(iso).map((p) => {
    const tarea = { texto: p.titulo, hora: p.inicio, duracion: Math.max(15, aMin(p.fin) - aMin(p.inicio)) };
    const google = p.estado === 'aceptado' && !pasado
      ? `<a class="boton-mini" href="${enlaceGoogle(tarea, iso)}" target="_blank" rel="noopener">📅 ${t('Al calendario')}</a>` : '';
    const estado = p.estado === 'propuesto' ? `<span class="chip chip--propuesta">${t('propuesta')}</span>` : '';
    return `
      <li class="plan">
        <span class="tarea__hora">${p.inicio}<small>${p.fin}</small></span>
        <span class="plan__texto"><strong>♥ ${esc(p.titulo)}</strong> ${estado}${p.nota ? `<span class="plan__nota">${esc(p.nota)}</span>` : ''}</span>
        <span class="plan__botones">${google}
          <button class="boton-icono boton-icono--visible" type="button" data-cancelar-plan="${p.id}" aria-label="${t('Cancelar plan')}">${icono('cerrar')}</button>
        </span>
      </li>`;
  }).join('');

  const sabe = hayDatosPareja(iso);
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
      ${planes ? `<ul class="planes">${planes}</ul>` : ''}
      <ul class="quien">
        <li><span class="punto punto--yo" aria-hidden="true"></span> <span><strong>${t('Yo')}</strong>: ${textoOcupado(ocupadoMio(iso))}</span></li>
        <li><span class="punto punto--pareja" aria-hidden="true"></span> <span><strong>${otro()}</strong>: ${textoOcupado(ocupadoPareja(iso), sabe)}</span></li>
      </ul>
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
      <div class="form-plan__fila">
        <input class="campo campo--fecha" type="date" name="fecha" value="${b.fecha}" min="${hoyISO()}" required aria-label="${t('Día')}">
      </div>
      <div class="form-plan__fila">
        <input class="campo campo--hora" type="time" name="inicio" value="${b.inicio}" required aria-label="${t('Desde')}">
        <span aria-hidden="true">–</span>
        <input class="campo campo--hora" type="time" name="fin" value="${b.fin}" required aria-label="${t('Hasta')}">
      </div>
      <input class="campo" name="nota" maxlength="140" placeholder="${t('Una nota, si quieres (dónde, qué llevar…)')}" aria-label="${t('Nota')}">
      <button class="boton" type="submit">${t('Proponer plan')}</button>
      <p class="nota-pie">${t('{nombre} lo verá como propuesta y podrá aceptarlo. Cuando lo acepte, saldrá en el Planner de los dos.', { nombre: otro() })}</p>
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
      <p class="campo-etiqueta">${t('Entre nosotros hablamos en…')}</p>
      <div class="filtros" role="group" aria-label="${t('Entre nosotros hablamos en…')}">
        ${IDIOMAS_COMUNES.map((x) => `<button class="filtro" type="button" data-idioma-comun="${x.id}" aria-pressed="${x.id === comun}">${nombreIdiomaComun(x.id)}</button>`).join('')}
      </div>
    </section>`;
}

// ---------- Una frase al día del idioma del otro ----------

const NOMBRE_LENGUA = { el: 'griego', es: 'español' };
const NOMBRE_TEMA = { dia: 'Día a día', carino: 'Cariñosas', familia: 'Familia y comidas', viajes: 'Viajes y salir' };
const LANG = { el: 'el', es: 'es' };

// La frase en el idioma en que uso yo la app (para entender lo que aprende el otro).
function enMiIdioma(f) {
  const yo = idioma();
  return yo === 'en' ? f.en : yo === 'el' ? f.el : f.es;
}

const botonEscuchar = (f, lengua, mini = false) => (puedeHablar(lengua)
  ? `<button class="${mini ? 'boton-icono' : 'boton boton--suave boton--mini'}" type="button" data-escuchar="${f.id}" data-lengua="${lengua}" aria-label="${t('Escuchar «{x}»', { x: esc(textoDe(f, lengua)) })}">🔊${mini ? '' : ` ${t('Escuchar')}`}</button>`
  : '');

function htmlMiFrase() {
  const lengua = loQueAprendo();
  const d = miFraseDeHoy();
  const titulo = t('Tu {lengua} de hoy', { lengua: t(NOMBRE_LENGUA[lengua]) });
  if (!d) {
    const semana = frasesDeLaSemana(yoSoy(), lunesDeHoy());
    return `
      <div class="frase-hoy">
        <p class="etiqueta-dia">${titulo}</p>
        <p class="frase-hoy__quien">${t('Hoy es domingo: no hay frase nueva. Repasa las de la semana y haz el examen en Juegos.')}</p>
        ${semana.length ? `<ul class="frases-lista">${semana.map((x) => filaFrase(x, lengua)).join('')}</ul>` : `<p class="vacio">${t('Esta semana aún no has tenido frases.')}</p>`}
      </div>`;
  }
  const quien = d.por === 'app' ? t('Te la propone la app:') : t('{nombre} te recomienda:', { nombre: otro() });
  return `
    <div class="frase-hoy">
      <p class="etiqueta-dia">${titulo}</p>
      <p class="frase-hoy__quien">${quien}</p>
      <p class="frase-hoy__texto" lang="${LANG[lengua]}">${esc(textoDe(d.f, lengua))}</p>
      ${lengua === 'el' ? `<p class="frase-hoy__pron">${esc(d.f.pron)}</p>` : ''}
      <p class="frase-hoy__sentido">${esc(significadoDe(d.f, lengua))}</p>
      ${notaDe(d.f, lengua) ? `<p class="frase-hoy__nota">💡 ${esc(notaDe(d.f, lengua))}</p>` : ''}
      <div class="frase-hoy__botones">
        ${botonEscuchar(d.f, lengua)}
        <button class="boton ${d.sabida ? '' : 'boton--suave'} boton--mini" type="button" data-sabida="${hoyISO()}" aria-pressed="${!!d.sabida}">${d.sabida ? `✓ ${t('Ya me la sé')}` : t('Ya me la sé')}</button>
      </div>
    </div>`;
}

function htmlSuFrase() {
  const lengua = loQueAprendeElOtro();
  const d = suFraseDeHoy();
  const titulo = t('Lo que aprende {nombre} hoy', { nombre: otro() });
  if (!d) {
    return `
      <div class="frase-otro">
        <p class="etiqueta-dia">${titulo}</p>
        <p class="frase-hoy__quien">${t('El domingo descansa: repasa lo de la semana.')}</p>
      </div>`;
  }
  const traduccion = enMiIdioma(d.f) !== textoDe(d.f, lengua) ? `<p class="frase-hoy__sentido">${esc(enMiIdioma(d.f))}</p>` : '';
  const quien = d.por === yoSoy() ? t('Se la has recomendado tú.') : t('Se la propone la app. ¿Le recomiendas otra?');
  return `
    <div class="frase-otro">
      <p class="etiqueta-dia">${titulo}</p>
      <p class="frase-otro__texto" lang="${LANG[lengua]}">${esc(textoDe(d.f, lengua))}</p>
      ${traduccion}
      <p class="frase-hoy__quien">${quien}${d.sabida ? ` · ✓ ${t('Ya se la sabe')}` : ''}</p>
      <button class="boton boton--suave boton--mini" type="button" data-elegir-frase aria-expanded="${eligiendoFrase}">${eligiendoFrase ? t('Cerrar la lista') : t('Elegir otra frase para {nombre}', { nombre: otro() })}</button>
    </div>`;
}

function htmlElegirFrase() {
  if (!eligiendoFrase || !suFraseDeHoy()) return '';
  const lengua = loQueAprendeElOtro();
  const actual = suFraseDeHoy()?.frase;
  const opciones = paraRecomendar(temaFrase).map((f) => `
    <li>
      <button class="frase-opcion" type="button" data-recomendar="${f.id}" aria-pressed="${f.id === actual}">
        <span lang="${LANG[lengua]}">${esc(textoDe(f, lengua))}</span>
        ${enMiIdioma(f) !== textoDe(f, lengua) ? `<small>${esc(enMiIdioma(f))}</small>` : ''}
      </button>
    </li>`).join('');
  return `
    <div class="frases-elegir">
      <p class="frase-hoy__quien">${t('Elige la frase que quieres que aprenda hoy:')}</p>
      <div class="filtros" role="group" aria-label="${t('Temas')}">
        ${TEMAS_FRASES.map((tm) => `<button class="filtro" type="button" data-tema-frase="${tm}" aria-pressed="${tm === temaFrase}">${t(NOMBRE_TEMA[tm])}</button>`).join('')}
      </div>
      ${opciones ? `<ul class="frases-opciones">${opciones}</ul>` : `<p class="vacio">${t('Ya ha tenido todas las frases de este tema.')}</p>`}
    </div>`;
}

function filaFrase(x, lengua) {
  const nota = notaDe(x.f, lengua);
  return `
    <li class="frase-fila">
      <span class="frase-fila__texto"><strong lang="${LANG[lengua]}">${esc(textoDe(x.f, lengua))}</strong>
        <small>${lengua === 'el' ? `${esc(x.f.pron)} · ` : ''}${esc(significadoDe(x.f, lengua))}</small>
        ${nota ? `<details class="frase-fila__nota"><summary>💡 ${t('Por qué se dice así')}</summary><p>${esc(nota)}</p></details>` : ''}</span>
      ${x.sabida ? `<span class="frase-fila__ok" title="${t('Ya me la sé')}">✓</span>` : ''}
      ${botonEscuchar(x.f, lengua, true)}
    </li>`;
}

// ---------- Repaso ----------

function htmlRepaso() {
  const lengua = loQueAprendo();
  if (!repaso) {
    const n = paraRepasar().length;
    if (!n) return misFrases().length > 1 ? `<p class="repaso-aviso repaso-aviso--nada">✓ ${t('Hoy no te toca repasar ninguna frase.')}</p>` : '';
    return `
      <div class="repaso-aviso">
        <span>🔁 ${tn(n, 'Te toca repasar {n} frase antes de que se te olvide.', 'Te toca repasar {n} frases antes de que se te olviden.')}</span>
        <button class="boton boton--mini" type="button" data-repasar>${t('Repasar')}</button>
      </div>`;
  }
  const x = repaso.cola[0];
  if (!x) {
    return `
      <div class="repaso" role="status">
        <p class="repaso__fin">🎉 ${t('¡Repaso hecho!')}</p>
        <p class="nota-pie">${repaso.falladas.size
          ? tn(repaso.falladas.size, '{n} frase vuelve mañana; las demás, más adelante.', '{n} frases vuelven mañana; las demás, más adelante.')
          : t('Las recordabas todas. Volverán más adelante.')}</p>
        <button class="boton boton--suave boton--mini" type="button" data-repaso-cerrar>${t('Cerrar')}</button>
      </div>`;
  }
  const vuelve = (como) => { const dias = diasSiguiente(x.nivel, como); return tn(dias, 'en {n} día', 'en {n} días'); };
  const boton = (como, texto) => `<button class="boton boton--suave repaso__boton" type="button" data-repaso="${como}">${texto}${repaso.falladas.has(x.id) ? '' : `<small>${vuelve(como)}</small>`}</button>`;
  return `
    <div class="repaso">
      <div class="repaso__cabeza">
        <span class="etiqueta-dia">${t('Quedan {n}', { n: repaso.cola.length })}</span>
        <button class="boton-icono boton-icono--visible" type="button" data-repaso-cerrar aria-label="${t('Dejar el repaso')}">✕</button>
      </div>
      <p class="frase-hoy__texto" lang="${LANG[lengua]}">${esc(textoDe(x.f, lengua))}</p>
      ${lengua === 'el' ? `<p class="frase-hoy__pron">${esc(x.f.pron)}</p>` : ''}
      ${repaso.vista ? `
        <p class="frase-hoy__sentido repaso__sentido" tabindex="-1">${esc(significadoDe(x.f, lengua))}</p>
        ${notaDe(x.f, lengua) ? `<p class="frase-hoy__nota">💡 ${esc(notaDe(x.f, lengua))}</p>` : ''}
        <p class="nota-pie">${t('¿Te acordabas?')}</p>
        <div class="repaso__botones">${boton('no', t('No'))}${boton('casi', t('Me ha costado'))}${boton('si', t('Sí'))}</div>`
      : `<p class="nota-pie">${t('¿Qué significa? Piénsalo y luego míralo.')}</p>
        <div class="frase-hoy__botones">
          <button class="boton" type="button" data-repaso-ver>${t('Ver el significado')}</button>
          ${botonEscuchar(x.f, lengua)}
        </div>`}
    </div>`;
}

// ---------- Pregunta del día ----------

function htmlRespuesta(quien, x, mia) {
  return `<div class="respuesta ${mia ? 'respuesta--mia' : ''}"><span class="respuesta__quien">${quien}</span><p>${esc(x.texto)}</p></div>`;
}

function htmlPregunta() {
  const p = preguntaDelDia();
  const pasadas = preguntasPasadas().slice(0, 60);
  const escribiendo = !p.mia || respuestaBorrador !== null;
  const cuerpo = escribiendo ? `
      ${p.suyaLista ? `<p class="frase-hoy__quien">💌 ${t('{nombre} ya ha contestado. Contesta tú y podrás leerlo.', { nombre: otro() })}</p>` : ''}
      <form class="pregunta__form" data-accion="respuesta">
        <textarea class="campo" name="respuesta" rows="3" maxlength="${LARGO_RESPUESTA}" required aria-label="${t('Tu respuesta')}" placeholder="${t('Tu respuesta')}">${esc(respuestaBorrador ?? '')}</textarea>
        <button class="boton boton--mini" type="submit">${t('Contestar')}</button>
        ${p.mia ? `<button class="boton boton--suave boton--mini" type="button" data-respuesta-cancelar>${t('Cancelar')}</button>` : ''}
      </form>` : `
      <div class="respuestas">
        ${htmlRespuesta(t('Tú'), p.mia, true)}
        ${p.suya ? htmlRespuesta(otro(), p.suya) : ''}
      </div>
      ${p.suya ? '' : `<p class="frase-hoy__quien">⏳ ${t('Esperando la respuesta de {nombre}.', { nombre: otro() })} <button class="enlace-boton" type="button" data-respuesta-cambiar>${t('Cambiar la mía')}</button></p>`}`;
  return `
    <section class="tarjeta pregunta" aria-labelledby="titulo-pregunta">
      <h2 class="tarjeta__titulo" id="titulo-pregunta">${t('La pregunta de hoy')}</h2>
      <p class="pregunta__texto">${esc(p.texto)}</p>
      ${cuerpo}
      ${pasadas.length ? `
        <details class="frases-aprendidas">
          <summary>${t('Lo que nos hemos contado')} · ${pasadas.length}</summary>
          <ul class="preguntas-pasadas">${pasadas.map((x) => `
            <li>
              <p class="preguntas-pasadas__que"><strong>${esc(x.texto)}</strong> <small>${esc(fechaCorta(desdeISO(x.fecha)))} ${esc(nombreMes(desdeISO(x.fecha).getMonth(), 'short'))}</small></p>
              <div class="respuestas">${htmlRespuesta(t('Tú'), x.mia, true)}${x.suya ? htmlRespuesta(otro(), x.suya) : `<p class="nota-pie">${t('{nombre} no contestó ese día.', { nombre: otro() })}</p>`}</div>
            </li>`).join('')}</ul>
        </details>` : ''}
    </section>`;
}

function htmlFrases() {
  const lengua = loQueAprendo();
  const mias = misFrases();
  const sabidas = mias.filter((x) => x.sabida).length;
  return `
    <section class="tarjeta tarjeta--frases" aria-labelledby="titulo-frases">
      <h2 class="tarjeta__titulo" id="titulo-frases">${t('Una frase al día')}</h2>
      <div class="frases">
        ${htmlMiFrase()}
        ${htmlSuFrase()}
      </div>
      ${htmlElegirFrase()}
      ${htmlRepaso()}
      ${mias.length ? `
        <details class="frases-aprendidas">
          <summary>${t('Lo que llevo aprendido')} · ${tn(mias.length, '{n} frase', '{n} frases')}${sabidas ? ` · ✓ ${sabidas}` : ''}</summary>
          <ul class="frases-lista">${mias.map((x) => filaFrase(x, lengua)).join('')}</ul>
        </details>` : ''}
      <div class="frases-ajuste">
        ${aprendoPorLenguaMaterna()
          ? `<span>${t('Aprendes {lengua}, la lengua materna de {nombre}.', { lengua: t(NOMBRE_LENGUA[lengua]), nombre: otro() })}</span>`
          : `<span>${t('Estoy aprendiendo:')}</span>
        ${LENGUAS.map((l) => `<button class="filtro" type="button" data-aprendo="${l}" aria-pressed="${l === lengua}">${t(NOMBRE_LENGUA[l])}</button>`).join('')}
        <small>${t('Si los dos ponéis vuestra lengua materna en Ajustes → Sobre ti, se elige sola.')}</small>`}
        ${lengua === 'el' ? `<small>${t('Cómo leer la pronunciación: th suena como la z de «zapato», d como la d suave de «cada», j como una j suave, z como una s zumbona y la tilde marca el acento.')}</small>` : ''}
      </div>
    </section>`;
}

function html() {
  if (!hayNosotros()) return htmlSinPareja();
  const p = estadoPareja();
  const avisoEnlace = p.fase === 'esperando'
    ? `<p class="aviso aviso--ok" role="status">${t('Falta que {nombre} abra la app para terminar. En cuanto lo haga, verás su horario en tu Planner.', { nombre: otro() })}</p>`
    : p.fase === 'sin-acceso'
      ? `<p class="aviso aviso--error" role="status">${t('{nombre} ya no comparte su horario contigo.', { nombre: otro() })}</p>` : '';
  return `
    ${cabecera({ etiqueta: 'Nosotros', titulo: 'Lo nuestro, *a dos*' })}
    ${avisoEnlace}
    ${htmlAviso()}
    ${htmlPropuestas()}
    ${htmlPregunta()}
    ${htmlFrases()}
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

export default {
  render(lienzo) {
    if (!mes) { const h = new Date(); mes = new Date(h.getFullYear(), h.getMonth(), 1); }
    if (!elegido) elegido = hoyISO();
    mensaje = null;
    repaso = null;

    const pintar = (enfocar) => {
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
      fijarFrasesDeHoy();
      if (lienzo.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return;
      pintar();
    };
    const dejar1 = alCambiarNosotros(repintar);
    const dejar2 = alCambiarPareja(repintar);
    const dejar3 = alLlegarVoces(() => { if (lienzo.isConnected) repintar(); else dejar3(); });
    fijarFrasesDeHoy();

    lienzo.addEventListener('click', async (e) => {
      const b = (sel) => e.target.closest(sel);
      if (b('[data-mes]')) {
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
        resultado(await aceptarPlan(b('[data-aceptar-plan]').dataset.aceptarPlan), t('¡Plan aceptado! Ya está en el Planner de los dos.'));
      } else if (b('[data-rechazar-plan]')) {
        resultado(await rechazarPlan(b('[data-rechazar-plan]').dataset.rechazarPlan));
      } else if (b('[data-retirar-plan]') || b('[data-borrar-plan]')) {
        const id = (b('[data-retirar-plan]') || b('[data-borrar-plan]')).dataset;
        resultado(await borrarPlan(id.retirarPlan || id.borrarPlan));
      } else if (b('[data-cancelar-plan]')) {
        if (!confirm(t('¿Cancelar este plan? Desaparecerá también del calendario de {nombre}.', { nombre: nombrePareja() || t('tu pareja') }))) return;
        resultado(await borrarPlan(b('[data-cancelar-plan]').dataset.cancelarPlan));
      } else if (b('[data-escuchar]')) {
        const x = b('[data-escuchar]').dataset;
        const f = frase(x.escuchar);
        if (f) hablar(textoDe(f, x.lengua), x.lengua);
      } else if (b('[data-repasar]')) {
        const cola = paraRepasar();
        repaso = { cola, vista: false, falladas: new Set() };
        pintar('[data-repaso-ver]');
      } else if (b('[data-repaso-ver]')) {
        repaso.vista = true;
        pintar('.repaso__sentido');
      } else if (b('[data-repaso]')) {
        const como = b('[data-repaso]').dataset.repaso;
        const x = repaso.cola.shift();
        // Lo que falla vuelve al final de la tanda; ya está apuntado para mañana y no cambia.
        if (!repaso.falladas.has(x.id)) {
          apuntarRepaso(x.id, x.nivel, como);
          if (como === 'no') repaso.falladas.add(x.id);
        }
        if (como === 'no') repaso.cola.push(x);
        repaso.vista = false;
        pintar(repaso.cola.length ? '[data-repaso-ver]' : '[data-repaso-cerrar]');
      } else if (b('[data-repaso-cerrar]')) {
        repaso = null;
        pintar('[data-repasar]');
      } else if (b('[data-respuesta-cambiar]')) {
        respuestaBorrador = preguntaDelDia().mia?.texto || '';
        pintar('[name="respuesta"]');
      } else if (b('[data-respuesta-cancelar]')) {
        respuestaBorrador = null;
        pintar('[data-respuesta-cambiar]');
      } else if (b('[data-sabida]')) {
        const iso = b('[data-sabida]').dataset.sabida;
        const ya = b('[data-sabida]').getAttribute('aria-pressed') === 'true';
        const error = await marcarSabida(iso, !ya);
        if (error) resultado(error); else pintar('[data-sabida]');
      } else if (b('[data-elegir-frase]')) {
        eligiendoFrase = !eligiendoFrase;
        pintar('[data-elegir-frase]');
      } else if (b('[data-tema-frase]')) {
        temaFrase = b('[data-tema-frase]').dataset.temaFrase;
        pintar(`[data-tema-frase="${temaFrase}"]`);
      } else if (b('[data-recomendar]')) {
        const error = await recomendar(b('[data-recomendar]').dataset.recomendar);
        if (!error) eligiendoFrase = false;
        resultado(error, t('¡Hecho! {nombre} verá tu frase en su app.', { nombre: nombrePareja() || t('tu pareja') }), '[data-elegir-frase]');
      } else if (b('[data-idioma-comun]')) {
        const x = b('[data-idioma-comun]').dataset.idiomaComun;
        resultado(await guardarIdiomaComun(x), null, `[data-idioma-comun="${x}"]`);
      } else if (b('[data-aprendo]')) {
        const error = await cambiarLoQueAprendo(b('[data-aprendo]').dataset.aprendo);
        if (!error) await fijarFrasesDeHoy();
        resultado(error, null, `[data-aprendo="${loQueAprendo()}"]`);
      } else if (b('[data-borrar-fecha]')) {
        if (!confirm(t('¿Borrar esta fecha especial? Se borra para los dos.'))) return;
        resultado(await borrarFecha(b('[data-borrar-fecha]').dataset.borrarFecha));
      }
    });

    lienzo.addEventListener('input', (e) => {
      if (e.target.name === 'respuesta') respuestaBorrador = e.target.value; // por si llega algo de la nube y se redibuja
    });

    lienzo.addEventListener('submit', async (e) => {
      const f = e.target;
      if (f.dataset.accion === 'respuesta') {
        e.preventDefault();
        const texto = f.respuesta.value.trim();
        if (!texto) return;
        const error = await responder(texto);
        if (!error) respuestaBorrador = null;
        resultado(error, null, error ? '[name="respuesta"]' : '#titulo-pregunta');
        return;
      }
      if (f.dataset.accion === 'plan') {
        e.preventDefault();
        const titulo = f.titulo.value.trim();
        const { value: fecha } = f.fecha;
        const inicio = f.inicio.value; const fin = f.fin.value;
        if (!titulo || !fecha || !inicio || !fin) return;
        if (aMin(fin) <= aMin(inicio)) { mensaje = { tipo: 'error', texto: t('La hora de fin tiene que ser después de la de inicio.') }; pintar(); return; }
        borrador = null;
        const error = await proponerPlan({ titulo, fecha, inicio, fin, nota: f.nota.value.trim() });
        if (!error) {
          elegido = fecha;
          const d = desdeISO(fecha); mes = new Date(d.getFullYear(), d.getMonth(), 1);
        }
        resultado(error, t('Plan propuesto. Cuando {nombre} lo acepte, saldrá en vuestros Planners.', { nombre: nombrePareja() || t('tu pareja') }));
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
