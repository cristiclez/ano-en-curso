// INICIO · resumen del día: cifras, tareas de hoy,
// hábitos de hoy y objetivos en marcha.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import { htmlTareas, conectarTareas } from '../tareas.js';
import { asegurarRepetidas } from '../repetidas.js';
import { semanaARevisar } from './revision.js';
import { hoyISO, fechaLarga, saludo, diasEntre } from '../fechas.js';
import { progresoObjetivo } from '../calculos.js';
import { area } from '../areas.js';
import { icono } from '../iconos.js';
import { t, tn } from '../i18n.js';
import { anioPlan, objetivosDelPlan, puedeEmpezar } from '../anio.js';

// ---------- Piezas ----------

// Antes de que empiece el año del plan, la cuenta atrás; durante el año, «Día N/365» (o 366).
function cuentaAtras(hoy = new Date()) {
  const anio = anioPlan();
  if (anio > hoy.getFullYear()) {
    const faltan = diasEntre(hoy, new Date(anio, 0, 1));
    return { etiqueta: t('Para {anio}', { anio }), valor: `${faltan}<small> ${tn(faltan, 'día', 'días')}</small>` };
  }
  const y = hoy.getFullYear();
  const dia = diasEntre(new Date(y, 0, 1), hoy) + 1;
  const total = diasEntre(new Date(y, 0, 1), new Date(y + 1, 0, 1));
  return { etiqueta: t('Día del año'), valor: `${dia}<small>/${total}</small>` };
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

function cifra(color, etiqueta, valor) {
  return `
    <div class="cifra" style="background: var(--${color})">
      <p class="cifra__etiqueta">${etiqueta}</p>
      <p class="cifra__valor">${valor}</p>
    </div>`;
}

function habito(h, hecho) {
  return `
    <li class="habito-hoy">
      <span class="punto" style="background: var(--${h.color}-fuerte)"></span>
      <span class="habito-hoy__nombre">${esc(h.nombre)}</span>
      <button class="cuadro ${hecho ? 'cuadro--hecho' : ''}" type="button" data-habito="${h.id}"
        aria-pressed="${hecho}" aria-label="${t('{x}: hecho hoy', { x: esc(h.nombre) })}">${icono('check')}</button>
    </li>`;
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

// ---------- Página completa ----------

function html() {
  const d = datos();
  const hoy = hoyISO();
  const tareas = d.tareas[hoy] || [];
  const hechas = tareas.filter((t) => t.hecha).length;
  const habitosHechos = d.habitos.filter((h) => d.registrosHabitos[h.id]?.[hoy]).length;
  const objetivos = objetivosDelPlan(d);
  const enMarcha = objetivos.filter((o) => progresoObjetivo(o) < 100);
  const media = objetivos.length
    ? Math.round(objetivos.reduce((s, o) => s + progresoObjetivo(o), 0) / objetivos.length)
    : 0;
  const nombre = (d.perfil.nombre || '').trim().replace(/\*/g, '');
  const cuenta = cuentaAtras();

  return `
    ${cabecera({
      etiqueta: fechaLarga(),
      titulo: nombre ? `${saludo()}, *${esc(nombre)}*` : `${saludo()}, *${t('qué bien verte')}*`,
      traducir: false,
    })}

    ${nombre ? '' : `
      <form class="tarjeta aviso-nombre" data-accion="nombre">
        <label for="campo-nombre">${t('¿Cómo quieres que te llame?')}</label>
        <input class="campo" id="campo-nombre" name="nombre" maxlength="40" autocomplete="given-name" placeholder="${t('Tu nombre')}">
        <button class="boton" type="submit">${t('Guardar')}</button>
      </form>`}

    ${avisoAnioNuevo(d)}
    ${avisoRevision(d)}

    <section class="cifras" aria-label="${t('Resumen')}">
      ${cifra('amarillo', t('Tareas de hoy'), `${hechas}<small>/${tareas.length}</small>`)}
      ${cifra('rosa', t('Hábitos de hoy'), `${habitosHechos}<small>/${d.habitos.length}</small>`)}
      ${cifra('azul', t('Avance de objetivos'), `${media}<small>%</small>`)}
      ${cifra('verde', cuenta.etiqueta, cuenta.valor)}
    </section>

    <div class="inicio-rejilla">
      <div class="columna">
        <section class="tarjeta">
          ${cabeceraTarjeta(t('Tareas de hoy'), 'planner', t('Ver planner'))}
          ${htmlTareas(tareas, {
            vacio: t('Nada apuntado para hoy todavía. ¿Qué te gustaría sacar adelante?'),
            placeholder: t('Añade una tarea para hoy'),
          })}
        </section>

      </div>

      <div class="columna">
        <section class="tarjeta">
          ${cabeceraTarjeta(t('Hábitos de hoy'), 'habitos', t('Ver hábitos'))}
          ${d.habitos.length
            ? `<ul class="lista-habitos">${d.habitos.map((h) => habito(h, !!d.registrosHabitos[h.id]?.[hoy])).join('')}</ul>`
            : `<p class="vacio">${t('Aún no tienes hábitos. Los crearás en la sección <a href="#/habitos">Hábitos</a>.')}</p>`}
        </section>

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

    lienzo.addEventListener('submit', (e) => {
      const form = e.target;
      if (form.dataset.accion !== 'nombre') return;
      e.preventDefault();
      const nombre = form.nombre.value.trim();
      if (!nombre) return;
      cambiar((d) => { d.perfil.nombre = nombre; });
      pintar();
    });

    lienzo.addEventListener('click', (e) => {
      const boton = e.target.closest('[data-habito]');
      if (boton) {
        const id = boton.dataset.habito;
        cambiar((d) => {
          const registro = (d.registrosHabitos[id] ||= {});
          if (registro[hoy]) delete registro[hoy];
          else registro[hoy] = true;
        });
        pintar(`[data-habito="${id}"]`);
      }
    });


    pintar();
  },
};
