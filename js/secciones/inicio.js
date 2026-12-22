// INICIO · el día de un vistazo: «Tu día» (citas, eventos, planes y tareas por horas, y las
// atrasadas), hábitos de hoy, «Hoy toca» (juego y frase), notas y objetivos en marcha.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import { htmlTareas, htmlAtrasadas, htmlCerrarDia, conectarTareas } from '../tareas.js';
import { planDelDia } from '../horario.js';
import { nombrePareja } from '../pareja.js';
import { JUEGOS, juegoDelDia, partida, puntosDe } from '../juegos.js';
import { miFraseDeHoy, textoDe, significadoDe, loQueAprendo } from '../frases.js';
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
import { paraRepasar } from '../repaso.js';
import { listasParaTachar } from '../metas.js';
import { TONOS } from '../ui.js';
import { tocarHabito, conCantidad, estadoDia } from '../habitos.js';
import { htmlRutina, conectarRutinas } from '../rutinas.js';
import { cuadroHabito } from './habitos.js';

// Pósits: cuál se está editando, el color del nuevo y el último error.
let notaEditando = null;
const rutinasAbiertas = new Set();
let colorNota = 'amarillo';
let errorNota = '';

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

function habito(d, h, hoy) {
  const e = estadoDia(d, h, hoy);
  return `
    <li class="habito-hoy">
      <span class="punto" style="background: var(--${h.color}-fuerte)"></span>
      <span class="habito-hoy__nombre">${esc(h.nombre)}${conCantidad(h) ? ` <small class="habito-hoy__n">${e.n}/${e.meta}${h.cantidad.unidad ? ` ${esc(h.cantidad.unidad)}` : ''}</small>` : ''}</span>
      ${cuadroHabito(d, h, hoy, t('{x}: hecho hoy', { x: esc(h.nombre) }))}
    </li>`;
}

// «¿Cómo estás hoy?»: cinco caritas, se guarda en d.animos[hoy] (mapa en Progreso).
function htmlAnimo(d, hoy) {
  const elegido = d.animos?.[hoy];
  return `
    <section class="tarjeta animo-hoy" aria-labelledby="titulo-animo-hoy">
      <h2 class="tarjeta__titulo" id="titulo-animo-hoy">${t('¿Cómo estás hoy?')}</h2>
      <div class="animos" role="group" aria-labelledby="titulo-animo-hoy">
        ${ANIMOS.map((a) => `
          <button class="animo ${elegido === a.n ? 'animo--elegido' : ''}" type="button" data-animo-hoy="${a.n}" aria-pressed="${elegido === a.n}">
            <span class="animo__cara" aria-hidden="true">${a.cara}</span>
            <span class="animo__nombre">${a.nombre}</span>
          </button>`).join('')}
      </div>
      ${elegido ? `<p class="nota-pie">${t('Apuntado. En <a href="#/progreso">Progreso</a> ves el mapa de tus días.')}</p>` : ''}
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

function cabeceraTarjeta(titulo, enlace, textoEnlace) {
  return `
    <div class="tarjeta__cabecera">
      <h2 class="tarjeta__titulo">${titulo}</h2>
      <a class="enlace-suave" href="#/${enlace}">${textoEnlace} ${icono('flecha')}</a>
    </div>`;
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

// El juego de hoy y, con pareja, la frase del día.
function hoyToca(hoy) {
  const id = juegoDelDia(hoy);
  const j = JUEGOS[id];
  const p = puntosDe(partida(hoy));
  const juego = `
    <a class="toca" href="#/juegos">
      <span class="toca__emoji" aria-hidden="true">${j.emoji}</span>
      <span class="toca__textos"><span class="toca__que">${t('Juego de hoy')}</span><strong>${j.nombre}</strong></span>
      <span class="toca__estado">${p.terminado ? `✓ ${tn(p.total, '{n} punto', '{n} puntos')}` : partida(hoy) ? t('A medias') : t('Jugar')} ${icono('flecha')}</span>
    </a>`;
  let frase = '';
  const f = hayNosotros() ? miFraseDeHoy() : null;
  if (f?.f) {
    const lengua = loQueAprendo();
    frase = `
      <a class="toca" href="#/idiomas">
        <span class="toca__emoji" aria-hidden="true">${lengua === 'el' ? '🇬🇷' : '🇪🇸'}</span>
        <span class="toca__textos"><span class="toca__que">${t('Tu frase de hoy')}</span><strong lang="${lengua}">${esc(textoDe(f.f, lengua))}</strong>
          <small>${esc(significadoDe(f.f, lengua))}</small></span>
        <span class="toca__estado">${f.sabida ? '✓' : ''} ${icono('flecha')}</span>
      </a>`;
  }
  const fila = (emoji, que, texto, estado) => `
      <a class="toca" href="#/idiomas">
        <span class="toca__emoji" aria-hidden="true">${emoji}</span>
        <span class="toca__textos"><span class="toca__que">${que}</span><strong>${texto}</strong></span>
        <span class="toca__estado">${estado} ${icono('flecha')}</span>
      </a>`;
  let repasar = '';
  const n = paraRepasar(hoy).length;
  if (n) repasar = fila('🔁', t('Repaso de idiomas'), tn(n, '{n} por repasar', '{n} por repasar'), '');
  return `
    <section class="tarjeta" aria-labelledby="titulo-toca">
      <h2 class="tarjeta__titulo" id="titulo-toca">${t('Hoy toca')}</h2>
      <div class="tocas">${juego}${frase}${repasar}${hayNosotros() ? `
        <button type="button" class="toca" data-abrir-gestos>
          <span class="toca__emoji" aria-hidden="true">🤗</span>
          <span class="toca__textos"><span class="toca__que">${t('Un gesto para {nombre}', { nombre: esc(nombrePareja()) })}</span><strong>${t('Abrazo, beso, baile…')}</strong></span>
          <span class="toca__estado">${icono('flecha')}</span>
        </button>` : ''}</div>
    </section>`;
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
  return `
    <section class="tarjeta tarjeta-postits" aria-labelledby="titulo-notas">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-notas">${t('Mis notas')}</h2>
        ${notas.length ? `<span class="contador">${notas.length}</span>` : ''}
      </div>
      <form class="nota-nueva" data-accion="nota" style="--tono: var(--${colorNota})">
        <textarea class="postit__campo" name="texto" maxlength="500" rows="2" placeholder="${t('Apunta algo para no olvidarlo…')}" aria-label="${t('Nueva nota')}"></textarea>
        <div class="nota-nueva__pie">
          ${colores(colorNota, 'data-color-nota')}
          ${casillaCompartir(false)}
          <button class="boton boton--mini" type="submit">${icono('mas')} ${t('Pegar nota')}</button>
        </div>
        ${errorNota ? `<p class="aviso-gasto aviso-gasto--error" role="alert">${errorNota}</p>` : ''}
      </form>
      ${notas.length ? `<ul class="postits">${notas.map(postit).join('')}</ul>` : ''}
    </section>`;
}

// ---------- Página completa ----------

function html() {
  const d = datos();
  const hoy = hoyISO();
  const tareas = d.tareas[hoy] || [];
  const hechas = tareas.filter((x) => x.hecha).length;
  const objetivos = objetivosDelPlan(d);
  const enMarcha = objetivos.filter((o) => progresoObjetivo(o) < 100);
  const nombre = (d.perfil.nombre || '').trim().replace(/\*/g, '');
  const plan = planDelDia(d, hoy);
  // Los avisos, de uno en uno: el primero que toque.
  const aviso = htmlCerrarDia(d) || avisoRevision(d) || avisoBingo(d) || avisoAnioNuevo(d);

  return `
    ${cabecera({
      etiqueta: `${fechaLarga()} · ${cuentaAtras()}`,
      titulo: nombre ? `${saludo()}, *${esc(nombre)}*` : `${saludo()}, *${t('qué bien verte')}*`,
      traducir: false,
    })}

    ${nombre ? '' : `
      <form class="tarjeta aviso-nombre" data-accion="nombre">
        <label for="campo-nombre">${t('¿Cómo quieres que te llame?')}</label>
        <input class="campo" id="campo-nombre" name="nombre" maxlength="40" autocomplete="given-name" placeholder="${t('Tu nombre')}">
        <button class="boton" type="submit">${t('Guardar')}</button>
      </form>`}

    ${aviso}

    <div class="inicio-rejilla">
      <div class="columna">
        <section class="tarjeta" aria-labelledby="titulo-tu-dia">
          <div class="tarjeta__cabecera">
            <h2 class="tarjeta__titulo" id="titulo-tu-dia">${t('Tu día')}</h2>
            <span class="contador">${tareas.length ? tn(hechas, '{n} hecha', '{n} hechas') + ` / ${tareas.length}` : ''}</span>
          </div>
          ${htmlAtrasadas(d)}
          ${htmlTareas(tareas, {
            vacio: plan.ocupados.length || plan.google.length ? '' : t('Nada apuntado para hoy todavía. ¿Qué te gustaría sacar adelante?'),
            placeholder: t('Añade una tarea para hoy'),
            ocupados: [...plan.ocupados, ...plan.google].sort((a, b) => a.inicio - b.inicio),
          })}
          <div class="tu-dia__pie">
            <button class="boton-mini" type="button" data-abrir-foco>⏱ ${t('Concentrarme')}</button>
            <a class="enlace-suave tu-dia__planner" href="#/planner">${t('Ver mi agenda')} ${icono('flecha')}</a>
          </div>
        </section>
      </div>

      <div class="columna">
        ${htmlAnimo(d, hoy)}

        <section class="tarjeta">
          ${cabeceraTarjeta(t('Hábitos de hoy'), 'habitos', t('Ver hábitos'))}
          ${d.habitos.length
            ? `<ul class="lista-habitos">${d.habitos.map((h) => habito(d, h, hoy)).join('')}</ul>`
            : (d.rutinas || []).length ? '' : `<p class="vacio">${t('Aún no tienes hábitos. Los crearás en la sección <a href="#/habitos">Hábitos</a>.')}</p>`}
          ${(d.rutinas || []).length ? `<div class="rutinas__lista rutinas__lista--inicio">${d.rutinas.map((r) => htmlRutina(d, r, hoy, { abierta: rutinasAbiertas.has(r.id) })).join('')}</div>` : ''}
        </section>

        ${hoyToca(hoy)}

        ${htmlNotas(d)}

        <section class="tarjeta">
          ${cabeceraTarjeta(t('Objetivos en marcha'), 'objetivos', t('Ver objetivos'))}
          ${enMarcha.length
            ? `<ul class="lista-objetivos">${enMarcha.slice(0, 3).map(objetivo).join('')}</ul>`
            : `<p class="vacio">${objetivos.length
                ? t('¡Has completado todos tus objetivos! 🎉')
                : t('Todavía no hay objetivos. Los crearás en <a href="#/objetivos">Mis objetivos</a>.')}</p>`}
        </section>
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
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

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
