// HÁBITOS · vista por semanas, casillas por día, meta semanal y rachas.

import { cabecera, barraSemana, esc, TONOS } from '../ui.js';
import { datos, cambiar, nuevoId } from '../store.js';
import { aISO, hoyISO, desdeISO, sumarDias, inicioSemana, fechaLarga, DIAS_CORTOS } from '../fechas.js';
import { rachaHabito, mejorRachaHabito } from '../calculos.js';
import { icono } from '../iconos.js';
import { tr, tn } from '../i18n.js';

// Se recuerdan mientras la app siga abierta.
let lunesVisto = aISO(inicioSemana(new Date()));
let editando = null; // id del hábito que se está editando

const SUGERENCIAS = ['Beber 2 litros de agua', 'Leer 10 páginas', 'Caminar 30 minutos', 'Meditar 5 minutos', 'Acostarme antes de las 23:30'];

// ---------- Piezas ----------

function camposHabito(h = {}, colorPorDefecto = 'rosa') {
  const color = h.color || colorPorDefecto;
  const meta = h.metaSemanal || 7;
  return `
    <input class="campo" name="nombre" maxlength="60" required placeholder="${tr('Ej.: Estirar 10 minutos')}"
      aria-label="${tr('Nombre del hábito')}" autocomplete="off" value="${esc(h.nombre || '')}">
    <fieldset class="colores">
      <legend class="sr-only">${tr('Color')}</legend>
      ${TONOS.map((t) => `
        <label class="color" title="${t.nombre}">
          <input type="radio" name="color" value="${t.id}" ${t.id === color ? 'checked' : ''}>
          <span style="background: var(--${t.id})"></span>
          <span class="sr-only">${t.nombre}</span>
        </label>`).join('')}
    </fieldset>
    <select class="campo campo--corto" name="meta" aria-label="${tr('Veces por semana')}">
      ${[1, 2, 3, 4, 5, 6, 7].map((n) => `
        <option value="${n}" ${n === meta ? 'selected' : ''}>${n === 7 ? tr('Cada día') : tn(n, '{n} vez / semana', '{n} veces / semana')}</option>`).join('')}
    </select>`;
}

function filaCabecera(dias, hoy) {
  return `
    <div class="habitos-fila habitos-fila--cabecera" aria-hidden="true">
      <span class="habitos-fila__nombre">${tr('Hábito')}</span>
      ${dias.map((f, i) => `
        <span class="habitos-dia ${aISO(f) === hoy ? 'habitos-dia--hoy' : ''}">${DIAS_CORTOS[i]}<small>${f.getDate()}</small></span>`).join('')}
      <span class="habitos-racha">${tr('Racha')}</span>
    </div>`;
}

function filaHabito(h, dias, hoy, registros) {
  if (editando === h.id) {
    return `
      <li class="habitos-fila habitos-fila--editando">
        <form class="habito-form" data-accion="guardar-habito" data-id="${h.id}">
          ${camposHabito(h)}
          <button class="boton" type="submit">${tr('Guardar')}</button>
          <button class="boton boton--suave" type="button" data-cancelar>${tr('Cancelar')}</button>
          <button class="boton-texto" type="button" data-eliminar="${h.id}">${tr('Eliminar')}</button>
        </form>
        <p class="habito-form__nota">${(() => {
          const m = mejorRachaHabito(h, registros);
          return m.semanas
            ? tn(m.n, 'Mejor racha: {n} semana cumpliendo la meta', 'Mejor racha: {n} semanas cumpliendo la meta')
            : tn(m.n, 'Mejor racha: {n} día', 'Mejor racha: {n} días');
        })()}</p>
      </li>`;
  }

  const meta = h.metaSemanal || 7;
  const enSemana = dias.filter((f) => registros[aISO(f)]).length;
  const { n: r, semanas } = rachaHabito(h, registros);

  const casillas = dias.map((f) => {
    const iso = aISO(f);
    const hecho = !!registros[iso];
    const futuro = iso > hoy;
    return `
      <button class="cuadro ${hecho ? 'cuadro--hecho' : ''}" type="button" data-marcar="${h.id}" data-fecha="${iso}"
        aria-pressed="${hecho}" aria-label="${esc(h.nombre)}, ${fechaLarga(f)}" ${futuro ? 'disabled' : ''}>${icono('check')}</button>`;
  }).join('');

  return `
    <li class="habitos-fila">
      <div class="habitos-fila__nombre">
        <span class="punto" style="background: var(--${h.color}-fuerte)"></span>
        <button class="habito-nombre" type="button" data-editar="${h.id}" title="${tr('Editar hábito')}" aria-label="${tr('Editar «{x}»', { x: esc(h.nombre) })}">
          ${esc(h.nombre)} ${icono('lapiz')}
        </button>
        <span class="habito-meta ${enSemana >= meta ? 'habito-meta--ok' : ''}">
          ${enSemana >= meta ? '✓ ' : ''}${tr('{x} esta semana', { x: `${enSemana}/${meta}` })}
        </span>
      </div>
      ${casillas}
      <span class="habitos-racha ${r ? '' : 'habitos-racha--cero'}" title="${semanas
        ? tn(r, 'Racha actual: {n} semana seguida cumpliendo la meta', 'Racha actual: {n} semanas seguidas cumpliendo la meta')
        : tn(r, 'Racha actual: {n} día seguido', 'Racha actual: {n} días seguidos')}">
        ${icono('llama')} ${semanas ? tr('{n} sem', { n: r }) : tr('{n} d', { n: r })}
      </span>
    </li>`;
}

// ---------- Página completa ----------

function html() {
  const d = datos();
  const hoy = hoyISO();
  const lunes = desdeISO(lunesVisto);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const hechosHoy = d.habitos.filter((h) => d.registrosHabitos[h.id]?.[hoy]).length;
  const marcasSemana = d.habitos.reduce(
    (s, h) => s + dias.filter((f) => d.registrosHabitos[h.id]?.[aISO(f)]).length, 0);
  const esEstaSemana = lunesVisto === aISO(inicioSemana(new Date()));
  const siguienteColor = TONOS[d.habitos.length % TONOS.length].id;

  const tabla = d.habitos.length
    ? `
      ${filaCabecera(dias, hoy)}
      <ul class="habitos-lista">
        ${d.habitos.map((h) => filaHabito(h, dias, hoy, d.registrosHabitos[h.id] || {})).join('')}
      </ul>
      <div class="habitos-pie">
        <em>${tr('Mejor pequeño y constante que grande y de vez en cuando.')}</em>
        <span>${tn(marcasSemana, '{n} marca esta semana', '{n} marcas esta semana')}</span>
      </div>`
    : `
      <p class="vacio">${tr('Aún no tienes hábitos. Empieza por uno tan pequeño que puedas cumplirlo hasta en un mal día.')}</p>
      <div class="sugerencias">
        ${SUGERENCIAS.map((s) => tr(s)).map((s) => `<button class="chip" type="button" data-sugerencia="${esc(s)}">${icono('mas')} ${esc(s)}</button>`).join('')}
      </div>`;

  return `
    ${cabecera({ etiqueta: 'Hábitos', titulo: 'Lo pequeño, *cada día*' })}

    <section class="tarjeta semana semana--sola" aria-label="${tr('Elegir semana')}">
      ${barraSemana(lunes, { mostrarHoy: !esEstaSemana })}
    </section>

    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${tr('Mis hábitos')}</h2>
        <span class="contador">${tr('{x} de {y} hechos hoy', { x: hechosHoy, y: d.habitos.length })}</span>
      </div>
      ${tabla}
    </section>

    <section class="tarjeta nuevo-habito">
      <div class="tarjeta__cabecera"><h2 class="tarjeta__titulo">${tr('Nuevo hábito')}</h2></div>
      <form class="habito-form" data-accion="nuevo-habito">
        ${camposHabito({}, siguienteColor)}
        <button class="boton" type="submit">${icono('mas')} ${tr('Añadir')}</button>
      </form>
    </section>`;
}

// ---------- Interacción ----------

function leerFormulario(form) {
  return {
    nombre: form.nombre.value.trim(),
    color: form.color.value || 'rosa',
    metaSemanal: Number(form.meta.value) || 7,
  };
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    lienzo.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.target;
      const valores = leerFormulario(form);
      if (!valores.nombre) return;

      if (form.dataset.accion === 'nuevo-habito') {
        cambiar((d) => { d.habitos.push({ id: nuevoId(), ...valores }); });
        pintar('.nuevo-habito [name="nombre"]');
      }
      if (form.dataset.accion === 'guardar-habito') {
        const id = form.dataset.id;
        cambiar((d) => { Object.assign(d.habitos.find((h) => h.id === id), valores); });
        editando = null;
        pintar(`[data-editar="${id}"]`);
      }
    });

    lienzo.addEventListener('click', (e) => {
      const el = (sel) => e.target.closest(sel);
      let b;

      if ((b = el('[data-marcar]'))) {
        const { marcar: id, fecha } = b.dataset;
        cambiar((d) => {
          const registro = (d.registrosHabitos[id] ||= {});
          if (registro[fecha]) delete registro[fecha];
          else registro[fecha] = true;
        });
        pintar(`[data-marcar="${id}"][data-fecha="${fecha}"]`);
      } else if ((b = el('[data-semana]'))) {
        const paso = Number(b.dataset.semana);
        lunesVisto = aISO(sumarDias(desdeISO(lunesVisto), 7 * paso));
        pintar(`[data-semana="${paso}"]`);
      } else if (el('[data-ir-hoy]')) {
        lunesVisto = aISO(inicioSemana(new Date()));
        pintar('[data-semana="1"]');
      } else if ((b = el('[data-editar]'))) {
        editando = b.dataset.editar;
        pintar('.habitos-fila--editando [name="nombre"]');
      } else if (el('[data-cancelar]')) {
        const id = editando;
        editando = null;
        pintar(`[data-editar="${id}"]`);
      } else if ((b = el('[data-eliminar]'))) {
        const id = b.dataset.eliminar;
        const h = datos().habitos.find((x) => x.id === id);
        if (!confirm(tr('¿Eliminar «{x}» y todo su historial? No se puede deshacer.', { x: h.nombre }))) return;
        cambiar((d) => {
          d.habitos = d.habitos.filter((x) => x.id !== id);
          delete d.registrosHabitos[id];
        });
        editando = null;
        pintar();
      } else if ((b = el('[data-sugerencia]'))) {
        cambiar((d) => {
          d.habitos.push({
            id: nuevoId(),
            nombre: b.dataset.sugerencia,
            color: TONOS[d.habitos.length % TONOS.length].id,
            metaSemanal: 7,
          });
        });
        pintar();
      }
    });

    pintar();
  },
};
