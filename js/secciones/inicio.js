// INICIO · resumen del día: cifras, tareas de hoy, intención,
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

// ---------- Piezas ----------

function cuentaAtras(hoy = new Date()) {
  const dia = diasEntre(new Date(2027, 0, 1), hoy) + 1;
  if (dia < 1) {
    const faltan = 1 - dia;
    return { etiqueta: 'Para 2027', valor: `${faltan}<small> ${faltan === 1 ? 'día' : 'días'}</small>` };
  }
  if (dia <= 365) return { etiqueta: 'Día del año', valor: `${dia}<small>/365</small>` };
  return { etiqueta: 'Tu 2027', valor: '¡Completado!' };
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
        aria-pressed="${hecho}" aria-label="${esc(h.nombre)}: hecho hoy">${icono('check')}</button>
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
      <p>${dia === 0 ? 'Es domingo' : 'Empieza la semana'}: ¿te tomas diez minutos para <em>cerrar la ${dia === 0 ? 'semana' : 'anterior'}</em>?</p>
      <a class="boton boton--suave" href="#/revision">Revisión semanal ${icono('flecha')}</a>
    </section>`;
}

// ---------- Página completa ----------

function html() {
  const d = datos();
  const hoy = hoyISO();
  const tareas = d.tareas[hoy] || [];
  const hechas = tareas.filter((t) => t.hecha).length;
  const habitosHechos = d.habitos.filter((h) => d.registrosHabitos[h.id]?.[hoy]).length;
  const enMarcha = d.objetivos.filter((o) => progresoObjetivo(o) < 100);
  const media = d.objetivos.length
    ? Math.round(d.objetivos.reduce((s, o) => s + progresoObjetivo(o), 0) / d.objetivos.length)
    : 0;
  const nombre = (d.perfil.nombre || '').trim().replace(/\*/g, '');
  const cuenta = cuentaAtras();

  return `
    ${cabecera({
      etiqueta: fechaLarga(),
      titulo: nombre ? `${saludo()}, *${esc(nombre)}*` : `${saludo()}, *qué bien verte*`,
    })}

    ${nombre ? '' : `
      <form class="tarjeta aviso-nombre" data-accion="nombre">
        <label for="campo-nombre">¿Cómo quieres que te llame?</label>
        <input class="campo" id="campo-nombre" name="nombre" maxlength="40" autocomplete="given-name" placeholder="Tu nombre">
        <button class="boton" type="submit">Guardar</button>
      </form>`}

    ${avisoRevision(d)}

    <section class="cifras" aria-label="Resumen">
      ${cifra('amarillo', 'Tareas de hoy', `${hechas}<small>/${tareas.length}</small>`)}
      ${cifra('rosa', 'Hábitos de hoy', `${habitosHechos}<small>/${d.habitos.length}</small>`)}
      ${cifra('azul', 'Avance de objetivos', `${media}<small>%</small>`)}
      ${cifra('verde', cuenta.etiqueta, cuenta.valor)}
    </section>

    <div class="inicio-rejilla">
      <div class="columna">
        <section class="tarjeta">
          ${cabeceraTarjeta('Tareas de hoy', 'planner', 'Ver planner')}
          ${htmlTareas(tareas, {
            vacio: 'Nada apuntado para hoy todavía. ¿Qué te gustaría sacar adelante?',
            placeholder: 'Añade una tarea para hoy',
          })}
        </section>

        <section class="tarjeta">
          <div class="tarjeta__cabecera"><h2 class="tarjeta__titulo">Mi intención para hoy</h2></div>
          <textarea class="campo campo--intencion" data-campo="intencion" maxlength="280"
            aria-label="Mi intención para hoy" placeholder="Una frase que te acompañe durante el día…">${esc(d.intenciones[hoy] || '')}</textarea>
        </section>
      </div>

      <div class="columna">
        <section class="tarjeta">
          ${cabeceraTarjeta('Hábitos de hoy', 'habitos', 'Ver hábitos')}
          ${d.habitos.length
            ? `<ul class="lista-habitos">${d.habitos.map((h) => habito(h, !!d.registrosHabitos[h.id]?.[hoy])).join('')}</ul>`
            : '<p class="vacio">Aún no tienes hábitos. Los crearás en la sección <a href="#/habitos">Hábitos</a>.</p>'}
        </section>

        <section class="tarjeta">
          ${cabeceraTarjeta('Objetivos en marcha', 'objetivos', 'Ver objetivos')}
          ${enMarcha.length
            ? `<ul class="lista-objetivos">${enMarcha.slice(0, 3).map(objetivo).join('')}</ul>`
            : `<p class="vacio">${d.objetivos.length
                ? '¡Has completado todos tus objetivos! 🎉'
                : 'Todavía no hay objetivos. Los crearás en <a href="#/objetivos">Mis objetivos</a>.'}</p>`}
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

    // La intención se guarda mientras escribes, sin redibujar la página.
    let espera;
    lienzo.addEventListener('input', (e) => {
      if (e.target.dataset.campo !== 'intencion') return;
      clearTimeout(espera);
      const texto = e.target.value;
      espera = setTimeout(() => {
        cambiar((d) => {
          if (texto.trim()) d.intenciones[hoy] = texto;
          else delete d.intenciones[hoy];
        });
      }, 400);
    });

    pintar();
  },
};
