// HÁBITOS · vista por semanas, casillas por día, meta semanal y rachas.

import { cabecera, barraSemana, esc, TONOS } from '../ui.js';
import { datos, cambiar, nuevoId } from '../store.js';
import { aISO, hoyISO, desdeISO, sumarDias, inicioSemana, fechaLarga, DIAS_CORTOS } from '../fechas.js';
import { rachaHabito, mejorRachaHabito } from '../calculos.js';
import { icono } from '../iconos.js';
import { tr, tn } from '../i18n.js';
import { estadoDia, tocarHabito, conCantidad, admiteDescanso, borrarRastro } from '../habitos.js';
import { htmlRutina, conectarRutinas, EMOJIS_RUTINA } from '../rutinas.js';

// Se recuerdan mientras la app siga abierta.
let lunesVisto = aISO(inicioSemana(new Date()));
let editando = null; // id del hábito que se está editando
let rutinaEditando = null; // id de la rutina que se cambia, o 'nueva'
const rutinasAbiertas = new Set();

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
    </select>
    <span class="habito-form__cantidad">
      <input class="campo campo--mini" type="number" name="cantidad" min="2" max="99" inputmode="numeric" value="${conCantidad(h) ? h.cantidad.meta : ''}"
        placeholder="${tr('Cuántas')}" aria-label="${tr('Cuántas veces al día (opcional)')}">
      <input class="campo campo--unidad" name="unidad" maxlength="20" autocomplete="off" value="${esc(h.cantidad?.unidad || '')}"
        placeholder="${tr('vasos, páginas…')}" aria-label="${tr('De qué (opcional)')}">
    </span>`;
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

function filaHabito(h, dias, hoy, registros, d) {
  const descansos = d.descansosHabitos?.[h.id] || {};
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
          const m = mejorRachaHabito(h, registros, new Date(), descansos);
          return m.semanas
            ? tn(m.n, 'Mejor racha: {n} semana cumpliendo la meta', 'Mejor racha: {n} semanas cumpliendo la meta')
            : tn(m.n, 'Mejor racha: {n} día', 'Mejor racha: {n} días');
        })()}</p>
      </li>`;
  }

  const meta = h.metaSemanal || 7;
  const enSemana = dias.filter((f) => registros[aISO(f)]).length;
  const { n: r, semanas } = rachaHabito(h, registros, new Date(), descansos);

  const casillas = dias.map((f) => {
    const iso = aISO(f);
    const futuro = iso > hoy;
    return cuadroHabito(d, h, iso, `${esc(h.nombre)}, ${fechaLarga(f)}`, futuro);
  }).join('');

  return `
    <li class="habitos-fila">
      <div class="habitos-fila__nombre">
        <span class="punto" style="background: var(--${h.color}-fuerte)"></span>
        <button class="habito-nombre" type="button" data-editar="${h.id}" title="${tr('Editar hábito')}" aria-label="${tr('Editar «{x}»', { x: esc(h.nombre) })}">
          ${esc(h.nombre)} ${icono('lapiz')}
        </button>
        <span class="habito-meta ${enSemana >= meta ? 'habito-meta--ok' : ''}">
          ${enSemana >= meta ? '✓ ' : ''}${tr('{x} esta semana', { x: `${enSemana}/${meta}` })}${conCantidad(h) ? ` · ${tr('{n} {unidad} al día', { n: h.cantidad.meta, unidad: esc(h.cantidad.unidad || tr('veces')) })}` : ''}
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

// El cuadro de un día: ✓ hecho, ☾ descanso, o cuántas lleva (con un relleno que sube).
export function cuadroHabito(d, h, iso, etiqueta, desactivado = false) {
  const e = estadoDia(d, h, iso);
  const parcial = conCantidad(h) && !e.hecho && e.n > 0;
  const estado = e.hecho ? tr('hecho') : e.descanso ? tr('día de descanso') : conCantidad(h) ? tr('{n} de {meta}', { n: e.n, meta: e.meta }) : tr('sin hacer');
  return `
    <button class="cuadro ${e.hecho ? 'cuadro--hecho' : ''} ${e.descanso ? 'cuadro--descanso' : ''} ${parcial ? 'cuadro--parcial' : ''}" type="button"
      data-marcar="${h.id}" data-fecha="${iso}" aria-pressed="${e.hecho}" aria-label="${etiqueta}: ${estado}"
      ${parcial ? `style="--relleno: ${Math.round((e.n / e.meta) * 100)}%"` : ''} ${desactivado ? 'disabled' : ''}>${
      e.descanso ? '<span class="cuadro__luna" aria-hidden="true">☾</span>' : parcial ? `<span class="cuadro__n" aria-hidden="true">${e.n}</span>` : icono('check')}</button>`;
}

// ---------- Rutinas ----------

const sugerenciasRutina = () => [
  { emoji: '☀️', nombre: tr('Al despertar'), pasos: [tr('Beber un vaso de agua'), tr('Estirar 5 minutos'), tr('Mirar el plan del día')] },
  { emoji: '🌙', nombre: tr('Antes de dormir'), pasos: [tr('Dejar la ropa preparada'), tr('Leer un rato'), tr('Móvil fuera de la cama')] },
];

function formRutina(r = {}) {
  const emoji = r.emoji || EMOJIS_RUTINA[0];
  return `
    <form class="rutina-form" data-accion="rutina" data-id="${r.id || ''}">
      <input class="campo" name="nombre" maxlength="40" required placeholder="${tr('Nombre: Al despertar, Antes de trabajar…')}" aria-label="${tr('Nombre de la rutina')}" autocomplete="off" value="${esc(r.nombre || '')}">
      <fieldset class="rutina-form__emojis">
        <legend class="sr-only">${tr('Icono')}</legend>
        ${EMOJIS_RUTINA.map((e) => `<label class="emoji-opcion"><input type="radio" name="emoji" value="${e}" ${e === emoji ? 'checked' : ''}><span>${e}</span></label>`).join('')}
      </fieldset>
      <label class="campo-etiqueta" for="rutina-pasos-${r.id || 'nueva'}">${tr('Pasos, uno por línea')}</label>
      <textarea class="campo" id="rutina-pasos-${r.id || 'nueva'}" name="pasos" rows="4" maxlength="1500" required>${esc((r.pasos || []).map((p) => p.texto).join('\n'))}</textarea>
      <div class="rutina-form__botones">
        <button class="boton" type="submit">${tr('Guardar')}</button>
        <button class="boton boton--suave" type="button" data-cancelar-rutina>${tr('Cancelar')}</button>
        ${r.id ? `<button class="boton-texto" type="button" data-borrar-rutina="${r.id}">${tr('Eliminar')}</button>` : ''}
      </div>
    </form>`;
}

function htmlRutinas(d) {
  const rutinas = d.rutinas || [];
  const hoy = hoyISO();
  return `
    <section class="tarjeta rutinas" aria-labelledby="titulo-rutinas">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-rutinas">${tr('Mis rutinas')}</h2>
        ${rutinaEditando ? '' : `<button class="boton-mini" type="button" data-nueva-rutina>${icono('mas')} ${tr('Nueva rutina')}</button>`}
      </div>
      <p class="nota-pie">${tr('Una lista de pasos que haces seguidos. Se marca cada día y mañana empieza de cero.')}</p>
      ${rutinas.length ? `<div class="rutinas__lista">${rutinas.map((r) => (rutinaEditando === r.id ? formRutina(r)
        : htmlRutina(d, r, hoy, { abierta: rutinasAbiertas.has(r.id), editar: true }))).join('')}</div>` : ''}
      ${rutinaEditando === 'nueva' ? formRutina() : ''}
      ${!rutinas.length && !rutinaEditando ? `
        <div class="sugerencias">
          ${sugerenciasRutina().map((r, i) => `<button class="chip" type="button" data-sugerencia-rutina="${i}">${icono('mas')} ${r.emoji} ${esc(r.nombre)}</button>`).join('')}
        </div>` : ''}
    </section>`;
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
        ${d.habitos.map((h) => filaHabito(h, dias, hoy, d.registrosHabitos[h.id] || {}, d)).join('')}
      </ul>
      <div class="habitos-pie">
        <em>${tr('Mejor pequeño y constante que grande y de vez en cuando.')}</em>
        <span>${tn(marcasSemana, '{n} marca esta semana', '{n} marcas esta semana')}</span>
      </div>
      ${d.habitos.some(admiteDescanso) ? `<p class="nota-pie habitos-ayuda">${tr('¿Un día no puedes? Toca dos veces su cuadro y queda como día de descanso (☾): no rompe la racha. Uno por semana.')}</p>` : ''}
      ${d.habitos.some(conCantidad) ? `<p class="nota-pie habitos-ayuda">${tr('En los hábitos con cantidad, cada toque suma uno. Al llegar a la meta se marca solo.')}</p>` : ''}`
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

    ${htmlRutinas(d)}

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
  const n = Math.min(99, Math.round(Number(form.cantidad.value) || 0));
  return {
    nombre: form.nombre.value.trim(),
    color: form.color.value || 'rosa',
    metaSemanal: Number(form.meta.value) || 7,
    cantidad: n > 1 ? { meta: n, unidad: form.unidad.value.trim() } : null,
  };
}
const aplicar = (h, v) => {
  Object.assign(h, v);
  if (!v.cantidad) delete h.cantidad;
};

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    conectarRutinas(lienzo, hoyISO, pintar, rutinasAbiertas);

    lienzo.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.target;
      if (form.dataset.accion === 'rutina') {
        const nombre = form.nombre.value.trim();
        const textos = form.pasos.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 30);
        if (!nombre || !textos.length) return;
        const id = form.dataset.id || nuevoId();
        cambiar((d) => {
          d.rutinas ||= [];
          let r = d.rutinas.find((x) => x.id === id);
          if (!r) { r = { id, pasos: [] }; d.rutinas.push(r); }
          const antes = r.pasos;
          r.nombre = nombre;
          r.emoji = form.emoji.value || EMOJIS_RUTINA[0];
          r.pasos = textos.map((texto) => antes.find((p) => p.texto === texto) || { id: nuevoId(), texto });
        });
        rutinaEditando = null;
        rutinasAbiertas.add(id);
        pintar('#titulo-rutinas');
        return;
      }
      const valores = leerFormulario(form);
      if (!valores.nombre) return;

      if (form.dataset.accion === 'nuevo-habito') {
        cambiar((d) => { const h = { id: nuevoId() }; aplicar(h, valores); d.habitos.push(h); });
        pintar('.nuevo-habito [name="nombre"]');
      }
      if (form.dataset.accion === 'guardar-habito') {
        const id = form.dataset.id;
        cambiar((d) => {
          const h = d.habitos.find((x) => x.id === id);
          const antes = h.cantidad?.meta || 0;
          aplicar(h, valores);
          // Si cambia la cantidad, los días se vuelven a mirar con la meta nueva.
          if ((h.cantidad?.meta || 0) !== antes) {
            const reg = (d.registrosHabitos[id] ||= {});
            Object.entries(d.cantidadesHabitos?.[id] || {}).forEach(([iso, n]) => {
              if (!h.cantidad) { if (n > 0) reg[iso] = true; } else if (n >= h.cantidad.meta) reg[iso] = true; else delete reg[iso];
            });
            if (!h.cantidad) delete d.cantidadesHabitos?.[id];
            if (h.cantidad) delete d.descansosHabitos?.[id];
          }
        });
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
          const h = d.habitos.find((x) => x.id === id);
          if (h) tocarHabito(d, h, fecha);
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
          borrarRastro(d, id);
        });
        editando = null;
        pintar();
      } else if (el('[data-nueva-rutina]')) {
        rutinaEditando = 'nueva';
        pintar('.rutina-form [name="nombre"]');
      } else if ((b = el('[data-editar-rutina]'))) {
        rutinaEditando = b.dataset.editarRutina;
        pintar('.rutina-form [name="nombre"]');
      } else if (el('[data-cancelar-rutina]')) {
        rutinaEditando = null;
        pintar('#titulo-rutinas');
      } else if ((b = el('[data-borrar-rutina]'))) {
        const id = b.dataset.borrarRutina;
        const r = (datos().rutinas || []).find((x) => x.id === id);
        if (!r || !confirm(tr('¿Eliminar la rutina «{x}»?', { x: r.nombre }))) return;
        cambiar((d) => { d.rutinas = d.rutinas.filter((x) => x.id !== id); });
        rutinaEditando = null;
        pintar('#titulo-rutinas');
      } else if ((b = el('[data-sugerencia-rutina]'))) {
        const sug = sugerenciasRutina()[Number(b.dataset.sugerenciaRutina)];
        const id = nuevoId();
        cambiar((d) => {
          (d.rutinas ||= []).push({ id, nombre: sug.nombre, emoji: sug.emoji, pasos: sug.pasos.map((texto) => ({ id: nuevoId(), texto })) });
        });
        rutinasAbiertas.add(id);
        pintar('#titulo-rutinas');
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
