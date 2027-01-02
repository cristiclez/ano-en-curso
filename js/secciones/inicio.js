// INICIO · el día de un vistazo. Arriba, la portada granate (saludo y hábitos de hoy en círculos);
// luego «Tu día» en bloques de color (tocar el nombre abre la ficha: ahí se mueve y se borra) y, debajo,
// fichas pequeñas (nosotros, el juego, las notas y los objetivos) que se abren al tocarlas.

import { miFestivo } from '../festivos.js';
import { esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import { atrasadas, htmlAtrasadas, htmlCerrarDia, conectarTareas, textoLimite } from '../tareas.js';
import { planDelDia, aMin, deMin, importanciaDe } from '../horario.js';
import { datosInfo } from '../ficha.js';
import { abrirApunte } from '../apunte.js';
import { emojiDe } from '../emoji.js';
import { nombrePareja } from '../pareja.js';
import { JUEGOS, juegoDelDia, partida, puntosDe } from '../juegos.js';
import { asegurarRepetidas } from '../repetidas.js';
import { semanaARevisar, ANIMOS } from './revision.js';
import { hoyISO, fechaLarga, saludo, diasEntre } from '../fechas.js';
import { progresoObjetivo } from '../calculos.js';
import { area } from '../areas.js';
import { icono } from '../iconos.js';
import { t, tn } from '../i18n.js';
import { anioPlan, objetivosDelPlan, puedeEmpezar } from '../anio.js';
import { COLORES_NOTA, todasLasNotas, crearNota, cambiarNota, borrarNota } from '../notas.js';
import { hayNosotros, alCambiarNosotros } from '../nosotros.js';
import { listasParaTachar } from '../metas.js';
import { TONOS } from '../ui.js';
import { tocarHabito, conCantidad, estadoDia } from '../habitos.js';
import { htmlRutina, conectarRutinas } from '../rutinas.js';
import { htmlLosDos, resumenLosDos } from '../gestos.js';

// Pósits: cuál se está editando, el color del nuevo y el último error.
let notaEditando = null;
const rutinasAbiertas = new Set();
let colorNota = 'amarillo';
let errorNota = '';

let abierta = '';                  // la ficha de abajo que está abierta: 'dos' | 'notas' | 'objetivos'
const desplegados = new Set();     // los <details data-pliega> abiertos, para que no se cierren al redibujar

// ---------- Piezas ----------

// Junto a la fecha: antes de que empiece el año del plan, la cuenta atrás; durante el año, «Día N de 365».
function cuentaAtras(hoy = new Date()) {
  const anio = anioPlan();
  if (anio > hoy.getFullYear()) {
    const faltan = diasEntre(hoy, new Date(anio, 0, 1));
    return tn(faltan, 'Falta {n} día para {anio}', 'Faltan {n} días para {anio}', { anio });
  }
  const y = hoy.getFullYear();
  const dia = diasEntre(new Date(y, 0, 1), hoy) + 1;
  const total = diasEntre(new Date(y, 0, 1), new Date(y + 1, 0, 1));
  return t('Día {n} de {total}', { n: dia, total });
}

// Desde el 1 de diciembre: invitación a preparar el año siguiente.
function avisoAnioNuevo(d) {
  if (!puedeEmpezar(d)) return '';
  const siguiente = anioPlan(d) + 1;
  const yaEs = new Date().getFullYear() >= siguiente;
  return `
    <section class="tarjeta aviso-revision">
      <p>${yaEs
        ? t('¡Empieza {anio}! Elige qué objetivos te llevas y estrena un bingo nuevo.', { anio: siguiente })
        : t('Se acerca {anio}: ¿lo preparas? Elige qué objetivos te llevas y estrena un bingo nuevo.', { anio: siguiente })}</p>
      <a class="boton boton--suave" href="#/objetivos">${t('Preparar {anio}', { anio: siguiente })} ${icono('flecha')}</a>
    </section>`;
}

// La portada: fecha, saludo y los hábitos de hoy, que se marcan tocando su círculo.
function habito(d, h, hoy) {
  const e = estadoDia(d, h, hoy);
  const cantidad = conCantidad(h);
  const estado = e.hecho ? t('hecho') : e.descanso ? t('día de descanso') : cantidad ? t('{n} de {meta}', { n: e.n, meta: e.meta }) : t('sin hacer');
  const dibujo = emojiDe(h.nombre) || esc([...h.nombre.trim()][0]?.toUpperCase() || '·');
  return `
    <button class="habito-redondo ${e.hecho ? 'habito-redondo--hecho' : ''} ${e.descanso ? 'habito-redondo--descanso' : ''}" type="button"
      data-marcar="${h.id}" aria-pressed="${e.hecho}" aria-label="${esc(h.nombre)}: ${estado}"
      style="--tono: var(--${h.color}); --tono-fuerte: var(--${h.color}-fuerte); --lleno: ${Math.round((e.hecho ? 1 : Math.min(1, e.n / e.meta)) * 100)}%">
      <span class="habito-redondo__aro"><span class="habito-redondo__dibujo" aria-hidden="true">${e.descanso ? '☾' : dibujo}</span>${e.hecho ? `<span class="habito-redondo__ok">${icono('check')}</span>` : ''}</span>
      <span class="habito-redondo__nombre">${esc(h.nombre)}</span>
      ${cantidad ? `<span class="habito-redondo__n">${e.n}/${e.meta}</span>` : ''}
    </button>`;
}

function portada(d, hoy, nombre) {
  const festivo = miFestivo(hoy);
  return `
    <header class="portada">
      <div class="portada__arriba">
        <div>
          <p class="portada__fecha">${fechaLarga()} · ${festivo ? `☀ ${t('festivo')}: ${esc(festivo.nombre)}` : cuentaAtras()}</p>
          <h1 class="portada__saludo">${saludo()}, <em>${nombre ? esc(nombre) : t('qué bien verte')}</em></h1>
        </div>
        <button class="portada__buscar" type="button" data-abrir-buscar aria-label="${t('Buscar')}">${icono('buscar')}</button>
      </div>
      ${d.habitos.length
        ? `<div class="portada__habitos ${d.habitos.length > 5 ? 'portada__habitos--muchos' : ''}" role="group" aria-label="${t('Hábitos de hoy')}">${d.habitos.map((h) => habito(d, h, hoy)).join('')}</div>`
        : `<a class="portada__crear" href="#/habitos">${icono('mas')} ${t('Crear mi primer hábito')}</a>`}
    </header>`;
}

// ---------- «Tu día» ----------

// Una fila: la hora, el nombre (abre la ficha) y, si es una tarea, su casilla.
function filaTarea(x) {
  const limite = x.limite && !x.hecha ? textoLimite(x.limite) : null;
  const notas = [
    limite?.urgente ? `⏰ ${limite.texto}` : '',
    x.pasos?.length ? `☑ ${x.pasos.filter((p) => p.hecho).length}/${x.pasos.length}` : '',
  ].filter(Boolean).join(' · ');
  return `
    <li class="hoy-fila ${x.hora ? 'hoy-fila--tarea' : 'hoy-fila--sin-hora'} ${x.hecha ? 'hoy-fila--hecha' : ''} ${importanciaDe(x) === 'alta' && !x.hecha ? 'hoy-fila--alta' : ''}">
      <button class="hoy-fila__cuerpo" type="button" data-ficha="t:${x.id}">
        ${x.hora ? `<span class="hoy-fila__hora">${x.hora}</span>` : ''}
        <span class="hoy-fila__nombre">${esc(x.texto)}${notas ? `<small>${notas}</small>` : ''}</span>
      </button>
      <label class="hoy-fila__casilla">
        <input type="checkbox" data-tarea="${x.id}" ${x.hecha ? 'checked' : ''} aria-label="${t('Hecha: {x}', { x: esc(x.texto) })}">
        <span>${icono('check')}</span>
      </label>
    </li>`;
}

function filaOcupada(o, hoy, ahora) {
  const entero = o.inicio <= 0 && o.fin >= 24 * 60;
  const clase = o.tipo === 'bloque' ? (o.clase || 'otra') : o.tipo;
  return `
    <li class="hoy-fila hoy-fila--${clase} ${!entero && o.fin <= ahora ? 'hoy-fila--pasada' : ''}">
      <button class="hoy-fila__cuerpo" type="button" ${o.tipo === 'cita' && o.id ? `data-ficha="c:${o.id}"` : `data-info="${datosInfo(o, hoy)}"`}>
        <span class="hoy-fila__hora">${entero ? '' : deMin(o.inicio)}</span>
        <span class="hoy-fila__nombre">${esc(o.nombre)}<small>${entero ? t('todo el día') : t('hasta las {h}', { h: deMin(o.fin) })}</small></span>
      </button>
    </li>`;
}

const plegable = (id, titulo, cuerpo, clase = '') => `
  <details class="pliegue ${clase}" data-pliega="${id}" ${desplegados.has(id) ? 'open' : ''}>
    <summary>${titulo}</summary>
    <div class="pliegue__cuerpo">${cuerpo}</div>
  </details>`;

function tuDia(d, hoy) {
  const tareas = d.tareas[hoy] || [];
  const quedan = tareas.filter((x) => !x.hecha).length;
  const plan = planDelDia(d, hoy);
  const reloj = new Date();
  const ahora = reloj.getHours() * 60 + reloj.getMinutes();
  const conHora = [
    ...tareas.filter((x) => x.hora).map((x) => ({ inicio: aMin(x.hora), html: filaTarea(x) })),
    ...[...plan.ocupados, ...plan.google].map((o) => ({ inicio: o.inicio, html: filaOcupada(o, hoy, ahora) })),
  ].sort((a, b) => a.inicio - b.inicio);
  const sinHora = tareas.filter((x) => !x.hora).sort((a, b) => !!a.hecha - !!b.hecha);
  const filas = [...conHora.map((x) => x.html), ...sinHora.map(filaTarea)];
  const viejas = atrasadas(d).length;
  const cerrar = htmlCerrarDia(d);
  return `
    <section class="tu-dia" aria-labelledby="titulo-tu-dia">
      <div class="tu-dia__cabeza">
        <h2 class="titulo-llano" id="titulo-tu-dia">${t('Tu día')}</h2>
        ${tareas.length ? `<span class="tu-dia__quedan">${quedan ? tn(quedan, 'Queda {n} tarea', 'Quedan {n} tareas') : `✓ ${t('Todo hecho')}`}</span>` : ''}
      </div>
      ${filas.length
        ? `<ul class="hoy-filas">${filas.join('')}</ul>`
        : `<div class="tu-dia__vacio"><p>${t('Nada apuntado para hoy todavía. ¿Qué te gustaría sacar adelante?')}</p><button class="boton" type="button" data-apuntar-hoy>${t('Apuntar algo')}</button></div>`}
      ${viejas ? plegable('viejas', `⏳ ${tn(viejas, '{n} tarea de días anteriores', '{n} tareas de días anteriores')}`, htmlAtrasadas(d), 'pliegue--aviso') : ''}
      ${cerrar ? plegable('cerrar', `🌙 ${t('Cerrar el día')}`, cerrar, 'pliegue--noche') : ''}
      ${(d.rutinas || []).length ? `<div class="rutinas__lista rutinas__lista--inicio">${d.rutinas.map((r) => htmlRutina(d, r, hoy, { abierta: rutinasAbiertas.has(r.id) })).join('')}</div>` : ''}
      <div class="tu-dia__pie">
        <button class="tu-dia__enlace" type="button" data-abrir-foco>⏱ ${t('Concentrarme')}</button>
        <a class="tu-dia__enlace" href="#/planner">${t('Ver mi agenda')} ${icono('flecha')}</a>
      </div>
    </section>`;
}

// «¿Cómo estás hoy?»: cinco caritas, se guarda en d.animos[hoy] (mapa en Progreso).
function htmlAnimo(d, hoy) {
  const elegido = d.animos?.[hoy];
  return `
    <section class="animo-tira" aria-labelledby="titulo-animo-hoy">
      <h2 class="animo-tira__titulo" id="titulo-animo-hoy">${t('¿Cómo estás hoy?')}${elegido ? ` <strong>${ANIMOS.find((a) => a.n === elegido)?.nombre || ''}</strong>` : ''}</h2>
      <div class="animo-tira__caras" role="group" aria-labelledby="titulo-animo-hoy">
        ${ANIMOS.map((a) => `<button type="button" data-animo-hoy="${a.n}" aria-pressed="${elegido === a.n}" aria-label="${a.nombre}" title="${a.nombre}">${a.cara}</button>`).join('')}
      </div>
    </section>`;
}

function objetivo(o) {
  const pct = progresoObjetivo(o);
  const a = area(o.area);
  return `
    <li class="objetivo-mini">
      <div class="objetivo-mini__fila">
        <span class="objetivo-mini__titulo">${esc(o.titulo)}</span>
        <span class="objetivo-mini__pct">${pct}%</span>
      </div>
      <div class="barra" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(o.titulo)}">
        <span style="width: ${pct}%; background: var(--${a.color}-fuerte)"></span>
      </div>
      <p class="objetivo-mini__area">${a.nombre}</p>
    </li>`;
}

// Domingo y lunes, si la semana aún no está revisada, una invitación a hacerlo.
function avisoRevision(d) {
  const dia = new Date().getDay();
  if (dia !== 0 && dia !== 1) return '';
  if (d.revisiones?.[semanaARevisar()]) return '';
  return `
    <section class="tarjeta aviso-revision">
      <p>${t(dia === 0
        ? 'Es domingo: ¿te tomas diez minutos para <em>cerrar la semana</em>?'
        : 'Empieza la semana: ¿te tomas diez minutos para <em>cerrar la anterior</em>?')}</p>
      <a class="boton boton--suave" href="#/revision">${t('Revisión semanal')} ${icono('flecha')}</a>
    </section>`;
}

// Casillas del bingo cumplidas que esperan a que las taches.
function avisoBingo(d) {
  const n = listasParaTachar(d);
  if (!n) return '';
  return `
    <section class="tarjeta aviso-revision aviso-bingo">
      <p>🎯 ${tn(n, 'Tienes una casilla del bingo <em>lista para tachar</em>.', 'Tienes {n} casillas del bingo <em>listas para tachar</em>.')}</p>
      <a class="boton boton--suave" href="#/bingo">${t('Tacharlas')} ${icono('flecha')}</a>
    </section>`;
}

// ---------- Fichas de abajo ----------

const ficha = (id, tono, dibujo, titulo, texto, ancha = false) => `
  <button class="mosaico__uno ${ancha ? 'mosaico__uno--ancha' : ''}" type="button" data-abre="${id}" aria-expanded="${abierta === id}" style="--tono: var(--${tono})">
    <span class="mosaico__dibujo" aria-hidden="true">${dibujo}</span>
    <strong>${titulo}</strong>
    <span class="mosaico__texto">${texto}</span>
  </button>`;
const panel = (id, contenido) => (abierta === id ? `<div class="mosaico__panel" data-panel="${id}">${contenido}</div>` : '');

function mosaico(d, hoy) {
  const j = JUEGOS[juegoDelDia(hoy)];
  const p = puntosDe(partida(hoy));
  const dos = resumenLosDos();
  const notas = todasLasNotas(d);
  const objetivos = objetivosDelPlan(d);
  const enMarcha = objetivos.filter((o) => progresoObjetivo(o) < 100);
  const juego = `
    <a class="mosaico__uno ${dos ? '' : 'mosaico__uno--ancha'}" href="#/juegos" style="--tono: var(--verde)">
      <span class="mosaico__dibujo" aria-hidden="true">${j.emoji}</span>
      <strong>${j.nombre}</strong>
      <span class="mosaico__texto">${p.terminado ? `✓ ${tn(p.total, '{n} punto', '{n} puntos')}` : partida(hoy) ? t('A medias') : t('Juego de hoy')}</span>
    </a>`;
  return `
    <div class="mosaico">
      ${dos ? ficha('dos', 'rosa', dos.dibujo, dos.titulo, dos.texto) : ''}
      ${juego}
      ${panel('dos', dos ? htmlLosDos() : '')}
      ${ficha('notas', 'amarillo', '📌', t('Mis notas'), notas.length ? esc(notas[0].texto) : t('Apunta algo para no olvidarlo…'))}
      ${ficha('objetivos', 'azul', '🎯', t('Objetivos'), enMarcha.length ? tn(enMarcha.length, '{n} en marcha', '{n} en marcha') : t(objetivos.length ? 'Todos conseguidos' : 'Pon el primero'))}
      ${panel('notas', abierta === 'notas' ? htmlNotas(d) : '')}
      ${panel('objetivos', `
        <section class="tarjeta">
          <h2 class="titulo-llano">${t('Objetivos en marcha')}</h2>
          ${enMarcha.length
            ? `<ul class="lista-objetivos">${enMarcha.slice(0, 3).map(objetivo).join('')}</ul>`
            : `<p class="vacio">${t(objetivos.length ? '¡Has completado todos tus objetivos! 🎉' : 'Todavía no hay objetivos. Los crearás en <a href="#/objetivos">Mis objetivos</a>.')}</p>`}
          <a class="tu-dia__enlace" href="#/objetivos">${t('Ver objetivos')} ${icono('flecha')}</a>
        </section>`)}
    </div>`;
}

// ---------- Notas (pósits) ----------

const colores = (elegido, atributo) => `
  <div class="colores colores--nota" role="group" aria-label="${t('Color')}">
    ${COLORES_NOTA.map((c) => `<button type="button" class="color-muestra" ${atributo}="${c}" aria-pressed="${elegido === c}"
      aria-label="${TONOS.find((x) => x.id === c)?.nombre || c}" style="background: var(--${c}-fuerte)"></button>`).join('')}
  </div>`;

const casillaCompartir = (marcada) => (hayNosotros() ? `
  <label class="campo-linea nota-compartir"><input type="checkbox" name="compartida" ${marcada ? 'checked' : ''}> ♥ ${t('Compartir con {nombre}', { nombre: esc(nombrePareja()) })}</label>` : '');

function postit(n) {
  if (notaEditando === n.id) {
    return `
      <li class="postit postit--editando" style="--tono: var(--${n.color})">
        <form data-accion="editar-nota" data-id="${n.id}">
          <textarea class="postit__campo" name="texto" maxlength="500" rows="4" aria-label="${t('Texto de la nota')}">${esc(n.texto)}</textarea>
          ${colores(n.color, 'data-color-editar')}
          ${casillaCompartir(n.compartida)}
          <div class="postit__botones">
            <button class="boton boton--mini" type="submit">${t('Guardar')}</button>
            <button class="boton boton--mini boton--suave" type="button" data-cancelar-nota>${t('Cancelar')}</button>
          </div>
        </form>
      </li>`;
  }
  const quien = n.compartida ? (n.deLaPareja ? t('de {nombre}', { nombre: esc(nombrePareja()) }) : t('compartida')) : '';
  return `
    <li class="postit ${n.fijada ? 'postit--fijada' : ''}" style="--tono: var(--${n.color})">
      ${n.fijada ? '<span class="postit__chincheta" aria-hidden="true">📌</span>' : ''}
      <p class="postit__texto">${esc(n.texto)}</p>
      <div class="postit__pie">
        <span class="postit__quien">${quien ? `♥ ${quien}` : ''}</span>
        <span class="postit__acciones">
          <button class="boton-icono" type="button" data-fijar-nota="${n.id}" aria-pressed="${!!n.fijada}" title="${t(n.fijada ? 'Soltar' : 'Fijar arriba')}" aria-label="${t(n.fijada ? 'Soltar' : 'Fijar arriba')}">📌</button>
          <button class="boton-icono" type="button" data-editar-nota="${n.id}" title="${t('Editar')}" aria-label="${t('Editar')}">${icono('lapiz')}</button>
          <button class="boton-icono" type="button" data-borrar-nota="${n.id}" title="${t('Borrar')}" aria-label="${t('Borrar')}">${icono('cerrar')}</button>
        </span>
      </div>
    </li>`;
}

function htmlNotas(d) {
  const notas = todasLasNotas(d);
  const nueva = `
      <form class="nota-nueva" data-accion="nota" style="--tono: var(--${colorNota})">
        <textarea class="postit__campo" name="texto" maxlength="500" rows="2" placeholder="${t('Apunta algo para no olvidarlo…')}" aria-label="${t('Nueva nota')}"></textarea>
        <div class="nota-nueva__pie">
          ${colores(colorNota, 'data-color-nota')}
          ${casillaCompartir(false)}
          <button class="boton boton--mini" type="submit">${icono('mas')} ${t('Pegar nota')}</button>
        </div>
      </form>`;
  return `
    <section class="tarjeta tarjeta-postits" aria-labelledby="titulo-notas">
      <h2 class="titulo-llano" id="titulo-notas">${t('Mis notas')}</h2>
      ${errorNota ? `<p class="aviso-gasto aviso-gasto--error" role="alert">${errorNota}</p>` : ''}
      ${notas.length ? `<ul class="postits">${notas.map(postit).join('')}</ul>${plegable('nota-nueva', `+ ${t('Nueva nota')}`, nueva)}` : nueva}
    </section>`;
}

// ---------- Página completa ----------

function html() {
  const d = datos();
  const hoy = hoyISO();
  const nombre = (d.perfil.nombre || '').trim();
  // Los avisos, de uno en uno: el primero que toque.
  const aviso = avisoRevision(d) || avisoBingo(d) || avisoAnioNuevo(d);

  return `
    ${portada(d, hoy, nombre)}

    ${nombre ? '' : `
      <form class="tarjeta aviso-nombre" data-accion="nombre">
        <label for="campo-nombre">${t('¿Cómo quieres que te llame?')}</label>
        <input class="campo" id="campo-nombre" name="nombre" maxlength="40" autocomplete="given-name" placeholder="${t('Tu nombre')}">
        <button class="boton" type="submit">${t('Guardar')}</button>
      </form>`}

    <div class="inicio-rejilla">
      <div class="columna">${tuDia(d, hoy)}</div>
      <div class="columna">
        ${aviso}
        ${htmlAnimo(d, hoy)}
        ${mosaico(d, hoy)}
      </div>
    </div>`;
}

// ---------- Interacción ----------

export default {
  render(lienzo) {
    const hoy = hoyISO();

    // Vuelve a dibujar y devuelve el foco a donde estaba.
    const pintar = (enfocar) => {
      asegurarRepetidas(hoy);
      const corrido = lienzo.querySelector('.portada__habitos')?.scrollLeft || 0;
      lienzo.innerHTML = html();
      if (corrido) lienzo.querySelector('.portada__habitos').scrollLeft = corrido;
      if (enfocar) lienzo.querySelector(enfocar)?.focus({ preventScroll: true });
    };

    // «toggle» no sube por el documento: se escucha al bajar.
    lienzo.addEventListener('toggle', (e) => {
      const id = e.target.dataset?.pliega;
      if (!id || !e.target.isConnected) return;
      if (e.target.open) desplegados.add(id); else desplegados.delete(id);
    }, true);

    conectarTareas(lienzo, () => hoy, pintar);
    conectarRutinas(lienzo, () => hoy, pintar, rutinasAbiertas);

    const errorDe = (e) => (e === 'sin-nube' ? t('Para las notas compartidas hace falta conexión.') : e ? t('No se ha podido guardar. Prueba otra vez.') : '');

    // Lo compartido que llega de la pareja se pinta al momento, salvo si estás escribiendo.
    const dejar = alCambiarNosotros(() => {
      if (!lienzo.isConnected) { dejar(); return; }
      if (lienzo.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return;
      pintar();
    });

    lienzo.addEventListener('submit', async (e) => {
      const form = e.target;
      if (form.dataset.accion === 'nota') {
        e.preventDefault();
        const texto = form.texto.value.trim();
        if (!texto) { form.texto.focus(); return; }
        const error = await crearNota({ texto, color: colorNota, compartida: form.compartida?.checked });
        errorNota = errorDe(error);
        if (!error) colorNota = COLORES_NOTA[(COLORES_NOTA.indexOf(colorNota) + 1) % COLORES_NOTA.length];
        pintar('.nota-nueva textarea');
        if (error) lienzo.querySelector('.nota-nueva textarea').value = texto;
        return;
      }
      if (form.dataset.accion === 'editar-nota') {
        e.preventDefault();
        const texto = form.texto.value.trim();
        if (!texto) { form.texto.focus(); return; }
        const color = form.querySelector('[data-color-editar][aria-pressed="true"]')?.dataset.colorEditar;
        const cambios = { texto, color };
        if (form.compartida) cambios.compartida = form.compartida.checked;
        const error = await cambiarNota(form.dataset.id, cambios);
        errorNota = errorDe(error);
        if (!error) notaEditando = null;
        pintar();
        return;
      }
      if (form.dataset.accion !== 'nombre') return;
      e.preventDefault();
      const nombre = form.nombre.value.trim();
      if (!nombre) return;
      cambiar((d) => { d.perfil.nombre = nombre; });
      pintar();
    });

    lienzo.addEventListener('click', async (e) => {
      const b = (sel) => e.target.closest(sel);
      if (b('[data-apuntar-hoy]')) { abrirApunte({ iso: hoy }); return; }
      if (b('[data-abre]')) {
        const id = b('[data-abre]').dataset.abre;
        abierta = abierta === id ? '' : id;
        pintar(`[data-abre="${id}"]`);
        if (abierta) lienzo.querySelector(`[data-abre="${id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
      if (b('[data-color-nota]')) {
        colorNota = b('[data-color-nota]').dataset.colorNota;
        const f = lienzo.querySelector('.nota-nueva');
        f.style.setProperty('--tono', `var(--${colorNota})`);
        f.querySelectorAll('[data-color-nota]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.colorNota === colorNota));
        return;
      }
      if (b('[data-color-editar]')) {
        const c = b('[data-color-editar]').dataset.colorEditar;
        const li = b('.postit');
        li.style.setProperty('--tono', `var(--${c})`);
        li.querySelectorAll('[data-color-editar]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.colorEditar === c));
        return;
      }
      if (b('[data-editar-nota]')) { notaEditando = b('[data-editar-nota]').dataset.editarNota; errorNota = ''; pintar('.postit--editando textarea'); return; }
      if (b('[data-cancelar-nota]')) { notaEditando = null; pintar(); return; }
      if (b('[data-fijar-nota]')) {
        const id = b('[data-fijar-nota]').dataset.fijarNota;
        const n = todasLasNotas().find((x) => x.id === id);
        errorNota = errorDe(await cambiarNota(id, { fijada: !n?.fijada }));
        pintar(`[data-fijar-nota="${id}"]`);
        return;
      }
      if (b('[data-borrar-nota]')) {
        const id = b('[data-borrar-nota]').dataset.borrarNota;
        const n = todasLasNotas().find((x) => x.id === id);
        if (n?.compartida && !confirm(t('Esta nota también la ve {nombre}. ¿La borras para los dos?', { nombre: nombrePareja() }))) return;
        errorNota = errorDe(await borrarNota(id));
        pintar();
        return;
      }
      const boton = e.target.closest('[data-marcar]');
      if (boton) {
        const id = boton.dataset.marcar;
        cambiar((d) => {
          const h = d.habitos.find((x) => x.id === id);
          if (h) tocarHabito(d, h, hoy);
        });
        pintar(`[data-marcar="${id}"]`);
        return;
      }
      const animo = e.target.closest('[data-animo-hoy]');
      if (animo) {
        const n = Number(animo.dataset.animoHoy);
        cambiar((d) => {
          d.animos ||= {};
          if (d.animos[hoy] === n) delete d.animos[hoy]; else d.animos[hoy] = n;
        });
        pintar(`[data-animo-hoy="${n}"]`);
      }
    });


    pintar();
  },
};
