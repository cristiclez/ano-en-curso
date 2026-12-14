// PLANNER DIARIO · selector de semana, tareas del día elegido
// y resumen de la semana.

import { cabecera, barraSemana } from '../ui.js';
import { datos } from '../store.js';
import {
  aISO, hoyISO, desdeISO, sumarDias, inicioSemana, fechaLarga, DIAS_CORTOS,
} from '../fechas.js';
import { htmlTareas, conectarTareas } from '../tareas.js';
import { icono } from '../iconos.js';

// Día elegido. Se recuerda mientras la app siga abierta.
let elegido = hoyISO();

function tareasDe(iso) {
  return datos().tareas[iso] || [];
}

function nombreRelativo(iso) {
  const hoy = new Date();
  if (iso === aISO(hoy)) return 'Hoy';
  if (iso === aISO(sumarDias(hoy, 1))) return 'Mañana';
  if (iso === aISO(sumarDias(hoy, -1))) return 'Ayer';
  return new Intl.DateTimeFormat('es-ES', { weekday: 'long' }).format(desdeISO(iso));
}

function selectorSemana(dias) {
  const hoy = hoyISO();

  const botones = dias.map((f, i) => {
    const iso = aISO(f);
    const ts = tareasDe(iso);
    const pendientes = ts.filter((t) => !t.hecha).length;
    const marca = !ts.length ? '' : pendientes ? 'dia__marca--pendiente' : 'dia__marca--hecho';
    const resumen = !ts.length ? 'sin tareas' : `${ts.length} ${ts.length === 1 ? 'tarea' : 'tareas'}, ${pendientes} pendientes`;
    return `
      <button class="dia ${iso === elegido ? 'dia--elegido' : ''} ${iso === hoy ? 'dia--hoy' : ''}" type="button"
        data-dia="${iso}" aria-pressed="${iso === elegido}" aria-label="${fechaLarga(f)}: ${resumen}">
        <span class="dia__nombre">${DIAS_CORTOS[i]}</span>
        <span class="dia__numero">${f.getDate()}</span>
        <span class="dia__marca ${marca}"></span>
      </button>`;
  }).join('');

  return `
    <section class="tarjeta semana" aria-label="Elegir semana y día">
      ${barraSemana(dias[0], { mostrarHoy: elegido !== hoy })}
      <div class="semana__dias">${botones}</div>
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
        <h2 class="tarjeta__titulo">Esta semana</h2>
        <span class="porcentaje">${pct}%</span>
      </div>
      <div class="barra" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Tareas completadas esta semana">
        <span style="width: ${pct}%; background: var(--granate)"></span>
      </div>
      <dl class="resumen">
        <div><dt>Planificadas</dt><dd>${planificadas}</dd></div>
        <div><dt>Completadas</dt><dd>${completadas}</dd></div>
        <div><dt>Pendientes</dt><dd>${planificadas - completadas}</dd></div>
      </dl>
      <p class="consejo">Pulsa ${icono('flecha')} en una tarea para pasarla al día siguiente.</p>
    </section>`;
}

function html() {
  const fecha = desdeISO(elegido);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(inicioSemana(fecha), i));
  const ts = tareasDe(elegido);
  const hechas = ts.filter((t) => t.hecha).length;
  const relativo = nombreRelativo(elegido);

  return `
    ${cabecera({ etiqueta: 'Planner diario', titulo: 'Lo de hoy, *paso a paso*' })}
    ${selectorSemana(dias)}
    <div class="planner-rejilla">
      <section class="tarjeta">
        <div class="tarjeta__cabecera">
          <div>
            <p class="tarjeta__sub">${relativo}</p>
            <h2 class="tarjeta__titulo">${fechaLarga(fecha)}</h2>
          </div>
          <span class="contador">${ts.length - hechas} pendientes · ${hechas} hechas</span>
        </div>
        ${htmlTareas(ts, {
          vacio: relativo === 'Hoy' ? 'Hoy aún está en blanco. Empieza por algo pequeño.' : 'Nada planeado para este día.',
          placeholder: 'Añade una tarea para este día',
        })}
      </section>
      ${resumenSemana(dias)}
    </div>`;
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    conectarTareas(lienzo, () => elegido, pintar);

    lienzo.addEventListener('click', (e) => {
      const dia = e.target.closest('[data-dia]');
      if (dia) {
        elegido = dia.dataset.dia;
        pintar(`[data-dia="${elegido}"]`);
        return;
      }
      const semana = e.target.closest('[data-semana]');
      if (semana) {
        const paso = Number(semana.dataset.semana);
        elegido = aISO(sumarDias(desdeISO(elegido), 7 * paso));
        pintar(`[data-semana="${paso}"]`);
        return;
      }
      if (e.target.closest('[data-ir-hoy]')) {
        elegido = hoyISO();
        pintar(`[data-dia="${elegido}"]`);
      }
    });

    pintar();
  },
};
