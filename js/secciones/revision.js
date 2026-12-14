// REVISIÓN SEMANAL · cerrar la semana: cómo ha ido, qué se quedó
// pendiente (y pasarlo a la siguiente), lo hecho, los hábitos y una
// intención para la semana que viene.
//
// Se guarda en datos().revisiones['AAAA-MM-DD' del lunes]:
//   { animo: 1-5, mejor, aprendi, siguiente }

import { cabecera, barraSemana, esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import {
  aISO, desdeISO, sumarDias, hoyISO, inicioSemana, fechaCorta,
} from '../fechas.js';
import { icono } from '../iconos.js';
import { tr } from '../i18n.js';

const animo = (n, cara, nombre) => ({ n, cara, get nombre() { return tr(nombre); } });
export const ANIMOS = [
  animo(1, '😣', 'Difícil'),
  animo(2, '😕', 'Regular'),
  animo(3, '😐', 'Normal'),
  animo(4, '🙂', 'Bien'),
  animo(5, '😄', '¡Genial!'),
];

// Los textos se traducen al mostrarlos.
const CAMPOS = [
  { id: 'mejor', titulo: 'Lo mejor de la semana', pista: 'Algo que salió bien, un momento bonito, algo de lo que estás orgullosa…' },
  { id: 'aprendi', titulo: 'Lo que he aprendido o cambiaría', pista: '¿Qué te ha costado? ¿Qué harías distinto?' },
  { id: 'siguiente', titulo: 'Mi intención para la semana que viene', pista: 'Una frase. La verás en el Planner toda la semana.' },
];

// La semana que toca revisar: la actual de viernes a domingo; si no, la anterior.
export function semanaARevisar(hoy = new Date()) {
  const lunes = inicioSemana(hoy);
  const dia = hoy.getDay(); // 0 = domingo
  return aISO(dia === 0 || dia >= 5 ? lunes : sumarDias(lunes, -7));
}

let lunesVisto = semanaARevisar();

const diasDe = (lunes) => Array.from({ length: 7 }, (_, i) => aISO(sumarDias(desdeISO(lunes), i)));
const diaCorto = (iso) => fechaCorta(desdeISO(iso));

// Adónde van las pendientes: el lunes siguiente (o hoy, si ese lunes ya pasó).
function destino(lunes) {
  const siguiente = aISO(sumarDias(desdeISO(lunes), 7));
  const hoy = hoyISO();
  return siguiente < hoy ? hoy : siguiente;
}
const textoDestino = (iso) => (iso === hoyISO() ? tr('a hoy') : tr('al {dia}', { dia: diaCorto(iso) }));

function cifra(color, etiqueta, valor) {
  return `
    <div class="cifra" style="background: var(--${color})">
      <p class="cifra__etiqueta">${etiqueta}</p>
      <p class="cifra__valor">${valor}</p>
    </div>`;
}

function resumen(lunes) {
  const d = datos();
  const dias = diasDe(lunes);
  const hoy = hoyISO();
  const tareas = dias.flatMap((iso) => (d.tareas[iso] || []).map((t) => ({ t, iso })));
  const hechas = tareas.filter((x) => x.t.hecha);
  const pendientes = tareas.filter((x) => !x.t.hecha && x.iso <= hoy);
  const habitos = d.habitos.map((h) => {
    const marcas = dias.filter((iso) => d.registrosHabitos[h.id]?.[iso]).length;
    return { h, marcas, meta: h.metaSemanal || 7 };
  });
  const metaTotal = habitos.reduce((s, x) => s + x.meta, 0);
  const pctHabitos = metaTotal ? Math.round((habitos.reduce((s, x) => s + Math.min(x.marcas, x.meta), 0) / metaTotal) * 100) : 0;
  const activos = dias.filter((iso) => (d.tareas[iso] || []).some((t) => t.hecha)
    || d.habitos.some((h) => d.registrosHabitos[h.id]?.[iso])).length;
  return { tareas, hechas, pendientes, habitos, pctHabitos, activos };
}

function html() {
  const d = datos();
  const lunes = lunesVisto;
  const r = d.revisiones?.[lunes] || {};
  const s = resumen(lunes);
  const elegido = ANIMOS.find((a) => a.n === r.animo);
  const dest = destino(lunes);
  const futura = lunes > hoyISO();

  const pendientes = s.pendientes.length ? `
    <ul class="lista-revision">
      ${s.pendientes.map(({ t, iso }) => `
        <li>
          <span class="lista-revision__textos">
            <span>${esc(t.texto)}</span>
            <small>${diaCorto(iso)}${t.repetidaId ? ` · ${tr('se repite')}` : ''}</small>
          </span>
          ${t.repetidaId
            ? `<button class="boton-icono boton-icono--visible" type="button" data-quitar-tarea="${t.id}" data-dia="${iso}" aria-label="${tr('Quitar «{x}»', { x: esc(t.texto) })}" title="${tr('Quitar (ya vuelve sola)')}">${icono('cerrar')}</button>`
            : `<button class="boton boton--suave boton--mini" type="button" data-pasar="${t.id}" data-dia="${iso}">→ ${textoDestino(dest)}</button>`}
        </li>`).join('')}
    </ul>
    ${s.pendientes.some(({ t }) => !t.repetidaId) ? `<button class="boton" type="button" data-pasar-todas>${tr('Pasar todas {destino}', { destino: textoDestino(dest) })}</button>` : ''}`
    : `<p class="vacio">${tr(futura ? 'Esta semana aún no ha empezado.' : '¡Nada pendiente! Lo has dejado todo hecho. 🎉')}</p>`;

  const hechas = s.hechas.length ? `
    <ul class="lista-revision lista-revision--hechas">
      ${s.hechas.slice(0, 15).map(({ t, iso }) => `
        <li><span class="lista-revision__check">${icono('check')}</span><span class="lista-revision__textos"><span>${esc(t.texto)}</span><small>${diaCorto(iso)}</small></span></li>`).join('')}
    </ul>
    ${s.hechas.length > 15 ? `<p class="nota-pie">${tr('y {n} más.', { n: s.hechas.length - 15 })}</p>` : ''}`
    : `<p class="vacio">${tr('No hay tareas marcadas como hechas esta semana.')}</p>`;

  const habitos = s.habitos.length ? `
    <ul class="lista-revision">
      ${s.habitos.map(({ h, marcas, meta }) => `
        <li>
          <span class="punto" style="background: var(--${h.color}-fuerte)"></span>
          <span class="lista-revision__textos"><span>${esc(h.nombre)}</span></span>
          <span class="revision-meta ${marcas >= meta ? 'revision-meta--ok' : ''}">${marcas}/${meta}${marcas >= meta ? ' ✓' : ''}</span>
        </li>`).join('')}
    </ul>`
    : `<p class="vacio">${tr('Aún no tienes hábitos. Los crearás en <a href="#/habitos">Hábitos</a>.')}</p>`;

  return `
    ${cabecera({ etiqueta: 'Revisión semanal', titulo: 'Cerrar la semana, *con calma*' })}

    <section class="tarjeta semana" aria-label="${tr('Elegir semana')}">
      ${barraSemana(desdeISO(lunes), { mostrarHoy: lunes !== semanaARevisar() })}
      <p class="semana__organizar-texto revision-pista">${tr('Diez minutos el domingo: mira cómo ha ido, recoloca lo pendiente y elige una intención para la semana siguiente.')}</p>
    </section>

    <section class="cifras" aria-label="${tr('Resumen de la semana')}">
      ${cifra('amarillo', tr('Tareas hechas'), `${s.hechas.length}<small>/${s.tareas.length}</small>`)}
      ${cifra('rosa', tr('Hábitos'), `${s.pctHabitos}<small>%</small>`)}
      ${cifra('verde', tr('Días activos'), `${s.activos}<small>/7</small>`)}
      ${cifra('azul', tr('Cómo ha ido'), elegido ? `${elegido.cara}<small> ${elegido.nombre}</small>` : `<small>${tr('Sin marcar')}</small>`)}
    </section>

    <div class="inicio-rejilla">
      <div class="columna">
        <section class="tarjeta">
          <div class="tarjeta__cabecera"><h2 class="tarjeta__titulo" id="titulo-animo">${tr('¿Cómo ha ido la semana?')}</h2></div>
          <div class="animos" role="group" aria-labelledby="titulo-animo">
            ${ANIMOS.map((a) => `
              <button class="animo ${r.animo === a.n ? 'animo--elegido' : ''}" type="button" data-animo="${a.n}" aria-pressed="${r.animo === a.n}">
                <span class="animo__cara" aria-hidden="true">${a.cara}</span>
                <span class="animo__nombre">${a.nombre}</span>
              </button>`).join('')}
          </div>
        </section>

        ${CAMPOS.map((c) => `
          <section class="tarjeta">
            <div class="tarjeta__cabecera"><h2 class="tarjeta__titulo"><label for="rev-${c.id}">${tr(c.titulo)}</label></h2></div>
            <textarea class="campo campo--intencion" id="rev-${c.id}" data-campo="${c.id}" maxlength="600" placeholder="${tr(c.pista)}">${esc(r[c.id] || '')}</textarea>
          </section>`).join('')}
      </div>

      <div class="columna">
        <section class="tarjeta">
          <div class="tarjeta__cabecera">
            <h2 class="tarjeta__titulo" id="titulo-pendientes">${tr('Se quedó pendiente')}</h2>
            ${s.pendientes.length ? `<span class="contador">${s.pendientes.length}</span>` : ''}
          </div>
          ${pendientes}
        </section>

        <section class="tarjeta">
          <div class="tarjeta__cabecera">
            <h2 class="tarjeta__titulo">${tr('Lo que has hecho')}</h2>
            ${s.hechas.length ? `<span class="contador">${s.hechas.length}</span>` : ''}
          </div>
          ${hechas}
        </section>

        <section class="tarjeta">
          <div class="tarjeta__cabecera"><h2 class="tarjeta__titulo">${tr('Hábitos de la semana')}</h2></div>
          ${habitos}
        </section>
      </div>
    </div>

    <p class="frase-pie"><em>${tr('Cada semana es una página nueva.')}</em></p>`;
}

// Mueve tareas pendientes a otro día (sin hora: el organizador les buscará sitio).
function pasar(d, pares, a) {
  pares.forEach(({ id, iso }) => {
    const lista = d.tareas[iso] || [];
    const t = lista.find((x) => x.id === id);
    if (!t) return;
    d.tareas[iso] = lista.filter((x) => x.id !== id);
    if (!d.tareas[iso].length) delete d.tareas[iso];
    delete t.hora;
    delete t.fija;
    (d.tareas[a] ||= []).push(t);
  });
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus({ preventScroll: true });
    };

    // Los textos se guardan mientras escribes (400 ms después de parar), sin redibujar.
    let pendiente = null;
    let espera;
    const guardarTexto = () => {
      clearTimeout(espera);
      if (pendiente) pendiente();
      pendiente = null;
    };
    lienzo.addEventListener('input', (e) => {
      const campo = e.target.dataset.campo;
      if (!campo) return;
      const texto = e.target.value;
      const lunes = lunesVisto;
      pendiente = () => cambiar((d) => {
        const r = ((d.revisiones ||= {})[lunes] ||= {});
        if (texto.trim()) r[campo] = texto; else delete r[campo];
        if (!Object.keys(r).length) delete d.revisiones[lunes];
      });
      clearTimeout(espera);
      espera = setTimeout(guardarTexto, 400);
    });
    lienzo.addEventListener('focusout', guardarTexto);

    lienzo.addEventListener('click', (e) => {
      if (e.target.closest('button')) guardarTexto();

      const semana = e.target.closest('[data-semana]');
      if (semana) {
        const paso = Number(semana.dataset.semana);
        lunesVisto = aISO(sumarDias(desdeISO(lunesVisto), 7 * paso));
        pintar(`[data-semana="${paso}"]`);
        return;
      }
      if (e.target.closest('[data-ir-hoy]')) {
        lunesVisto = semanaARevisar();
        pintar('[data-semana="1"]');
        return;
      }
      const animo = e.target.closest('[data-animo]');
      if (animo) {
        const n = Number(animo.dataset.animo);
        const lunes = lunesVisto;
        cambiar((d) => {
          const r = ((d.revisiones ||= {})[lunes] ||= {});
          if (r.animo === n) delete r.animo; else r.animo = n;
          if (!Object.keys(r).length) delete d.revisiones[lunes];
        });
        pintar(`[data-animo="${n}"]`);
        return;
      }
      const una = e.target.closest('[data-pasar]');
      if (una) {
        cambiar((d) => pasar(d, [{ id: una.dataset.pasar, iso: una.dataset.dia }], destino(lunesVisto)));
        pintar('#titulo-pendientes');
        return;
      }
      if (e.target.closest('[data-pasar-todas]')) {
        const pares = resumen(lunesVisto).pendientes.filter(({ t }) => !t.repetidaId).map(({ t, iso }) => ({ id: t.id, iso }));
        cambiar((d) => pasar(d, pares, destino(lunesVisto)));
        pintar('#titulo-pendientes');
        return;
      }
      const quitar = e.target.closest('[data-quitar-tarea]');
      if (quitar) {
        const { quitarTarea: id, dia } = quitar.dataset;
        cambiar((d) => {
          d.tareas[dia] = (d.tareas[dia] || []).filter((t) => t.id !== id);
          if (!d.tareas[dia].length) delete d.tareas[dia];
        });
        pintar('#titulo-pendientes');
      }
    });

    lunesVisto = semanaARevisar();
    pintar();
  },
};
