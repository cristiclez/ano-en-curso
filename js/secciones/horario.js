// MI HORARIO · la semana tipo (cuándo hago tareas y qué tengo fijo),
// las citas sueltas y las excepciones (viajes, festivos). Lo usa
// «Organizar mi semana» de Mi agenda.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar, nuevoId } from '../store.js';
import { DIAS_CORTOS, hoyISO, desdeISO, nombreDiaSemana } from '../fechas.js';
import { aMin, durTexto, restar, minutosLibres } from '../horario.js';
import { ultimoDia, cuandoEs } from '../varios-dias.js';
import { describir } from '../repetidas.js';
import { icono } from '../iconos.js';
import { tr, locale } from '../i18n.js';
import { textoSitio } from '../festivos.js';
import { hayNosotros } from '../nosotros.js';

// 'Lunes'… 'Domingo', en el idioma elegido
const diasLargos = () => [0, 1, 2, 3, 4, 5, 6].map((i) => {
  const n = nombreDiaSemana(i);
  return n.charAt(0).toUpperCase() + n.slice(1);
});
const ESCALA = { inicio: 6 * 60, fin: 24 * 60 }; // la barra va de 6:00 a 24:00
const SUGERENCIAS = ['Trabajo', 'Clases', 'Comer', 'Gimnasio', 'Trayecto']; // se traducen al mostrarlas
// Qué es cada ocupación fija: así los festivos saben qué quitar.
const TIPOS_BLOQUE = [
  { id: 'trabajo', emoji: '💼', nombre: 'Trabajo' },
  { id: 'estudio', emoji: '🎓', nombre: 'Estudios' },
  { id: '', emoji: '', nombre: 'Otra cosa' },
];
const TIPO_SUGERENCIA = { Trabajo: 'trabajo', Clases: 'estudio' };

let aviso = null;

const fechaBonita = (iso) => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' }).format(desdeISO(iso));
const pct = (min) => ((Math.min(Math.max(min, ESCALA.inicio), ESCALA.fin) - ESCALA.inicio) / (ESCALA.fin - ESCALA.inicio)) * 100;

// ---------- Vista de la semana tipo ----------

function semanaTipo(h) {
  const filas = diasLargos().map((nombre, i) => {
    const j = h.jornadas[i];
    const bloques = h.bloques.filter((b) => b.dias.includes(i))
      .map((b) => ({ ...b, ini: aMin(b.inicio), fi: aMin(b.fin) }));
    const libres = j ? minutosLibres(restar([{ inicio: aMin(j.inicio), fin: aMin(j.fin) }], bloques.map((b) => ({ inicio: b.ini, fin: b.fi })))) : 0;
    const segmentos = [
      j ? `<span class="franja__jornada" style="left: ${pct(aMin(j.inicio))}%; width: ${pct(aMin(j.fin)) - pct(aMin(j.inicio))}%"></span>` : '',
      ...bloques.map((b) => `<span class="franja__bloque" style="left: ${pct(b.ini)}%; width: ${pct(b.fi) - pct(b.ini)}%" title="${esc(b.nombre)} · ${b.inicio}–${b.fin}"></span>`),
    ].join('');
    const descripcion = j
      ? `${tr('{dia}: tareas de {desde} a {hasta}', { dia: nombre, desde: j.inicio, hasta: j.fin })}${bloques.length ? `; ${tr('ocupada:')} ${bloques.map((b) => `${b.nombre} ${b.inicio}–${b.fin}`).join(', ')}` : ''}. ${tr('Libre {x}', { x: durTexto(libres) })}.`
      : tr('{dia}: sin tareas.', { dia: nombre });
    return `
      <li class="franja" aria-label="${esc(descripcion)}">
        <span class="franja__dia" aria-hidden="true">${DIAS_CORTOS[i]}</span>
        <span class="franja__barra" aria-hidden="true">${segmentos}</span>
        <span class="franja__libre" aria-hidden="true">${j ? durTexto(libres) : '—'}</span>
      </li>`;
  }).join('');

  const horas = [6, 9, 12, 15, 18, 21, 24].map((hh) => `<span style="left: ${pct(hh * 60)}%">${hh}</span>`).join('');

  return `
    <section class="tarjeta horario-semana">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${tr('Mi semana tipo')}</h2>
        <span class="contador">${tr('libre para tareas')}</span>
      </div>
      <ul class="franjas">${filas}</ul>
      <div class="franjas__horas" aria-hidden="true"><span></span><span class="franjas__escala">${horas}</span><span></span></div>
      <div class="leyenda-horario" aria-hidden="true">
        <span><i class="franja__jornada"></i> ${tr('Hago tareas')}</span>
        <span><i class="franja__bloque"></i> ${tr('Ocupada')}</span>
      </div>
    </section>`;
}

// ---------- Cuándo hago tareas ----------

function jornadas(h) {
  const filas = diasLargos().map((nombre, i) => {
    const j = h.jornadas[i];
    return `
      <li class="jornada">
        <label class="jornada__dia">
          <input type="checkbox" data-jornada-activa="${i}" ${j ? 'checked' : ''}>
          ${nombre}
        </label>
        ${j ? `
          <input class="campo campo--hora" type="time" step="900" value="${j.inicio}" data-jornada="${i}" data-campo="inicio" aria-label="${nombre}: ${tr('desde')}">
          <span class="jornada__a">${tr('a')}</span>
          <input class="campo campo--hora" type="time" step="900" value="${j.fin}" data-jornada="${i}" data-campo="fin" aria-label="${nombre}: ${tr('hasta')}">`
          : `<span class="jornada__nada">${tr('No hago tareas')}</span>`}
      </li>`;
  }).join('');

  return `
    <section class="tarjeta">
      <h2 class="tarjeta__titulo">${tr('Cuándo hago tareas')}</h2>
      <p class="texto-suave">${tr('La franja de cada día en la que te pueden caer tareas. Fuera de ella, nada.')}</p>
      <ul class="jornadas">${filas}</ul>
      <label class="campo-linea">${tr('Descanso entre tareas')}
        <select class="campo campo--mini" data-descanso>
          ${[0, 5, 10, 15, 30].map((m) => `<option value="${m}" ${m === (h.descanso ?? 10) ? 'selected' : ''}>${m ? durTexto(m) : tr('Sin descanso')}</option>`).join('')}
        </select>
      </label>
    </section>`;
}

// ---------- Ocupaciones fijas ----------

function bloques(h) {
  const lista = [...h.bloques].sort((a, b) => a.inicio.localeCompare(b.inicio)).map((b) => `
    <li class="elemento-horario">
      <span class="elemento-horario__nombre">${TIPOS_BLOQUE.find((x) => x.id === (b.tipo || ''))?.emoji || ''} ${esc(b.nombre)}</span>
      <span class="elemento-horario__detalle">${b.dias.length === 7 ? tr('Todos los días') : [...b.dias].sort((x, y) => x - y).map((i) => DIAS_CORTOS[i]).join(' ')} · ${b.inicio}–${b.fin}</span>
      <button class="boton-icono" type="button" data-quitar="bloques" data-id="${b.id}" aria-label="${tr('Quitar «{x}»', { x: esc(b.nombre) })}">${icono('cerrar')}</button>
    </li>`).join('');

  // Si en «Sobre ti» dice que trabaja o estudia y aún no hay ninguna de ese tipo, se lo recuerda.
  const p = datos().perfil || {};
  const faltan = [
    p.trabaja && !h.bloques.some((b) => b.tipo === 'trabajo') ? { tipo: 'trabajo', texto: tr('Dices que trabajas: ¿cuándo?'), nombre: tr('Trabajo') } : null,
    p.estudia && !h.bloques.some((b) => b.tipo === 'estudio') ? { tipo: 'estudio', texto: tr('Dices que estudias: ¿cuándo tienes clase?'), nombre: tr('Clases') } : null,
  ].filter(Boolean);
  const recordatorio = faltan.map((x) => `
    <p class="aviso aviso--ok aviso-horario">${x.texto}
      <button class="boton boton--mini" type="button" data-sugerencia="${esc(x.nombre)}" data-tipo="${x.tipo}">${tr('Añadir {x}', { x: x.nombre.toLowerCase() })}</button></p>`).join('');

  return `
    <section class="tarjeta">
      <h2 class="tarjeta__titulo">${tr('Ocupaciones fijas')}</h2>
      <p class="texto-suave">${tr('Lo que se repite cada semana: trabajo, clases, comidas, gimnasio…')}</p>
      ${recordatorio}
      ${lista ? `<ul class="elementos-horario">${lista}</ul>` : `
        <p class="vacio">${tr('Aún no hay ninguna. Ideas:')}</p>
        <div class="chips-sugerencia">${SUGERENCIAS.map((s) => `<button class="chip-sugerencia" type="button" data-sugerencia="${tr(s)}" data-tipo="${TIPO_SUGERENCIA[s] || ''}">${tr(s)}</button>`).join('')}</div>`}
      <form class="form-horario" data-accion="bloque">
        <input class="campo" name="nombre" maxlength="40" placeholder="${tr('Por ejemplo: Trabajo')}" aria-label="${tr('Nombre')}" required>
        <label class="campo-linea">${tr('Es…')}
          <select class="campo campo--mini" name="tipo">
            ${TIPOS_BLOQUE.map((x) => `<option value="${x.id}">${x.emoji} ${tr(x.nombre)}</option>`).join('')}
          </select>
        </label>
        <fieldset class="dias-chips">
          <legend class="sr-only">${tr('Días')}</legend>
          ${DIAS_CORTOS.map((d, i) => `<label class="dia-chip"><input type="checkbox" name="dias" value="${i}" ${i < 5 ? 'checked' : ''}><span>${d}</span></label>`).join('')}
        </fieldset>
        <div class="form-horario__horas">
          <input class="campo campo--hora" type="time" step="900" name="inicio" value="09:00" aria-label="${tr('Desde')}" required>
          <span>${tr('a')}</span>
          <input class="campo campo--hora" type="time" step="900" name="fin" value="14:00" aria-label="${tr('Hasta')}" required>
          <button class="boton" type="submit">${tr('Añadir')}</button>
        </div>
      </form>
    </section>`;
}

// ---------- Citas sueltas ----------

function puntuales(h) {
  const hoy = hoyISO();
  const futuras = h.puntuales.filter((p) => p.repite || ultimoDia(p) >= hoy)
    .sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio));
  const lista = futuras.map((p) => `
    <li class="elemento-horario">
      <span class="elemento-horario__nombre">${esc(p.nombre)}</span>
      <span class="elemento-horario__detalle">${p.repite ? `↻ ${describir(p.repite)} · ${p.inicio}–${p.fin}` : ultimoDia(p) > p.fecha ? cuandoEs(p) : `${fechaBonita(p.fecha)} · ${p.inicio}–${p.fin}`}</span>
      <button class="boton-icono" type="button" data-quitar="puntuales" data-id="${p.id}" aria-label="${tr('Quitar «{x}»', { x: esc(p.nombre) })}">${icono('cerrar')}</button>
    </li>`).join('');

  return `
    <section class="tarjeta">
      <h2 class="tarjeta__titulo">${tr('Citas sueltas')}</h2>
      <p class="texto-suave">${tr('Algo puntual que te ocupa unas horas: médico, examen, una comida…')}</p>
      ${lista ? `<ul class="elementos-horario">${lista}</ul>` : `<p class="vacio">${tr('No tienes citas próximas.')}</p>`}
      <form class="form-horario" data-accion="puntual">
        <input class="campo" name="nombre" maxlength="40" placeholder="${tr('Por ejemplo: Dentista')}" aria-label="${tr('Nombre')}" required>
        <div class="form-horario__horas">
          <input class="campo campo--fecha" type="date" name="fecha" value="${hoy}" min="${hoy}" aria-label="${tr('Día')}" required>
          <input class="campo campo--hora" type="time" step="900" name="inicio" value="10:00" aria-label="${tr('Desde')}" required>
          <span>${tr('a')}</span>
          <input class="campo campo--hora" type="time" step="900" name="fin" value="11:00" aria-label="${tr('Hasta')}" required>
          <button class="boton" type="submit">${tr('Añadir')}</button>
        </div>
      </form>
    </section>`;
}

// ---------- Excepciones ----------

// Qué pasa ese día, en pocas palabras.
function detalleExcepcion(x, h) {
  if (x.modo === 'nada') return x.horas ? tr('tareas de {a} a {b}', { a: x.horas.inicio, b: x.horas.fin }) : tr('sin tareas');
  if (!Array.isArray(x.quitar)) return tr('sin ocupaciones fijas');
  const nombres = h.bloques.filter((b) => x.quitar.includes(b.id)).map((b) => b.nombre);
  return nombres.length ? tr('sin {x}', { x: nombres.join(', ') }) : tr('todo igual');
}

// Festivo: las ocupaciones fijas que se pueden quitar (trabajo y estudios, ya marcadas).
function casillasQuitar(h) {
  if (!h.bloques.length) return `<p class="nota-pie">${tr('No tienes ocupaciones fijas: ese día podrás hacer tareas en tu franja de siempre.')}</p>`;
  return `
    <fieldset class="quitar-bloques">
      <legend class="campo-etiqueta">${tr('¿Qué no tienes ese día?')}</legend>
      ${[...h.bloques].sort((a, b) => a.inicio.localeCompare(b.inicio)).map((b) => `
        <label class="campo-linea"><input type="checkbox" name="quitar" value="${b.id}" ${b.tipo === 'trabajo' || b.tipo === 'estudio' ? 'checked' : ''}>
          ${b.tipo === 'trabajo' ? '💼' : b.tipo === 'estudio' ? '🎓' : ''} ${esc(b.nombre)} <small>${b.inicio}–${b.fin}</small></label>`).join('')}
    </fieldset>`;
}

function excepciones(h) {
  const hoy = hoyISO();
  const proximas = h.excepciones.filter((x) => (x.hasta || x.desde) >= hoy).sort((a, b) => a.desde.localeCompare(b.desde));
  const lista = proximas.map((x) => `
    <li class="elemento-horario">
      <span class="elemento-horario__nombre">${x.modo === 'nada' ? '✈' : '☀'} ${esc(x.nombre)}</span>
      <span class="elemento-horario__detalle">${fechaBonita(x.desde)}${x.hasta && x.hasta !== x.desde ? ` – ${fechaBonita(x.hasta)}` : ''} · ${detalleExcepcion(x, h)}</span>
      <button class="boton-icono" type="button" data-quitar="excepciones" data-id="${x.id}" aria-label="${tr('Quitar «{x}»', { x: esc(x.nombre) })}">${icono('cerrar')}</button>
    </li>`).join('');

  return `
    <section class="tarjeta">
      <h2 class="tarjeta__titulo">${tr('Viajes, festivos y excepciones')}</h2>
      <p class="texto-suave">${tr('<strong>Viaje o vacaciones:</strong> no cuentan tus ocupaciones fijas y eliges si quieres hacer tareas y a qué horas. <strong>Festivo:</strong> eliges qué ocupaciones no tienes ese día (el trabajo y las clases ya vienen marcados).')}</p>
      <p class="aviso aviso--ok">☀ ${datos().perfil?.vivo?.pais
    ? tr('Los festivos de {sitio} ya salen solos.', { sitio: esc(textoSitio(datos().perfil.vivo) || tr('Otro país')) })
    : tr('Dime dónde vives y los festivos se ponen solos.')} <a href="${hayNosotros() ? '#/nosotros' : '#/ajustes'}">${datos().perfil?.vivo?.pais ? tr('Ver mis festivos') : tr('Decir dónde vivo')}</a></p>
      ${lista ? `<ul class="elementos-horario">${lista}</ul>` : `<p class="vacio">${tr('No hay excepciones próximas.')}</p>`}
      <form class="form-horario" data-accion="excepcion">
        <input class="campo" name="nombre" maxlength="40" placeholder="${tr('Por ejemplo: Viaje a Lisboa')}" aria-label="${tr('Nombre')}" required>
        <div class="form-horario__horas">
          <label class="mini-etiqueta">${tr('Desde')} <input class="campo campo--fecha" type="date" name="desde" value="${hoy}" required></label>
          <label class="mini-etiqueta">${tr('Hasta')} <input class="campo campo--fecha" type="date" name="hasta" value="${hoy}"></label>
        </div>
        <div class="form-horario__horas">
          <select class="campo" name="modo" aria-label="${tr('Tipo')}" data-modo-excepcion>
            <option value="nada">✈ ${tr('Viaje o vacaciones')}</option>
            <option value="libre">☀ ${tr('Festivo o día libre')}</option>
          </select>
        </div>
        <div data-solo-modo="nada">
          <label class="campo-linea"><input type="checkbox" name="conTareas" data-con-tareas> ${tr('Quiero meter tareas esos días')}</label>
          <div class="form-horario__horas" data-horas-viaje hidden>
            <label class="mini-etiqueta">${tr('Desde')} <input class="campo campo--hora" type="time" step="900" name="inicio" value="10:00"></label>
            <label class="mini-etiqueta">${tr('Hasta')} <input class="campo campo--hora" type="time" step="900" name="fin" value="12:00"></label>
          </div>
        </div>
        <div data-solo-modo="libre" hidden>${casillasQuitar(h)}</div>
        <button class="boton" type="submit">${tr('Añadir')}</button>
      </form>
    </section>`;
}

function html() {
  const h = datos().horario;
  return `
    <a class="enlace-suave enlace-volver" href="#/planner">← ${tr('Mi agenda')}</a>
    ${cabecera({ etiqueta: 'Mi horario', titulo: 'Tu semana *tipo*' })}
    <p class="intro-seccion">${tr('Con esto, «Organizar mi semana» de <a href="#/planner">Mi agenda</a> sabe cuándo puedes hacer cada cosa.')}</p>
    ${aviso ? `<p class="aviso aviso--${aviso.tipo}" role="status">${esc(aviso.texto)}</p>` : ''}
    ${semanaTipo(h)}
    <div class="horario-rejilla">
      ${jornadas(h)}
      ${bloques(h)}
      ${puntuales(h)}
      ${excepciones(h)}
    </div>`;
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };
    const avisar = (tipo, texto, enfocar) => { aviso = { tipo, texto }; pintar(enfocar); };
    const horasValidas = (inicio, fin) => inicio && fin && aMin(fin) > aMin(inicio);

    lienzo.addEventListener('change', (e) => {
      const t = e.target;
      // Formulario de viajes y festivos: se ve solo lo del tipo elegido.
      if (t.hasAttribute('data-modo-excepcion')) {
        t.form.querySelectorAll('[data-solo-modo]').forEach((x) => { x.hidden = x.dataset.soloModo !== t.value; });
        return;
      }
      if (t.hasAttribute('data-con-tareas')) {
        t.form.querySelector('[data-horas-viaje]').hidden = !t.checked;
        return;
      }
      if (t.dataset.jornadaActiva !== undefined) {
        const i = Number(t.dataset.jornadaActiva);
        cambiar((d) => { d.horario.jornadas[i] = t.checked ? { inicio: i < 5 ? '08:00' : '10:00', fin: i < 5 ? '21:00' : '20:00' } : null; });
        aviso = null;
        pintar(`[data-jornada-activa="${i}"]`);
        return;
      }
      if (t.dataset.jornada !== undefined) {
        const i = Number(t.dataset.jornada);
        const j = { ...datos().horario.jornadas[i], [t.dataset.campo]: t.value };
        if (!horasValidas(j.inicio, j.fin)) {
          avisar('error', `${diasLargos()[i]}: ${tr('la hora de fin tiene que ser después de la de inicio.')}`);
          return;
        }
        cambiar((d) => { d.horario.jornadas[i] = j; });
        aviso = null;
        pintar();
        return;
      }
      if (t.hasAttribute('data-descanso')) {
        cambiar((d) => { d.horario.descanso = Number(t.value); });
      }
    });

    lienzo.addEventListener('submit', (e) => {
      const f = e.target;
      const accion = f.dataset.accion;
      if (!accion) return;
      e.preventDefault();
      const nombre = f.nombre.value.trim();
      if (!nombre) return;

      if (accion === 'bloque') {
        const dias = [...f.querySelectorAll('[name="dias"]:checked')].map((x) => Number(x.value));
        if (!dias.length) { avisar('error', tr('Elige al menos un día.')); return; }
        if (!horasValidas(f.inicio.value, f.fin.value)) { avisar('error', tr('La hora de fin tiene que ser después de la de inicio.')); return; }
        cambiar((d) => { d.horario.bloques.push({ id: nuevoId(), nombre, tipo: f.tipo.value, dias, inicio: f.inicio.value, fin: f.fin.value }); });
        avisar('ok', tr('Añadido: {x}.', { x: nombre }), '[data-accion="bloque"] [name="nombre"]');
      } else if (accion === 'puntual') {
        if (!horasValidas(f.inicio.value, f.fin.value)) { avisar('error', tr('La hora de fin tiene que ser después de la de inicio.')); return; }
        cambiar((d) => { d.horario.puntuales.push({ id: nuevoId(), nombre, fecha: f.fecha.value, inicio: f.inicio.value, fin: f.fin.value }); });
        avisar('ok', tr('Añadida la cita: {x}.', { x: nombre }), '[data-accion="puntual"] [name="nombre"]');
      } else if (accion === 'excepcion') {
        const desde = f.desde.value;
        const hasta = f.hasta.value && f.hasta.value >= desde ? f.hasta.value : desde;
        const x = { id: nuevoId(), nombre, desde, hasta, modo: f.modo.value };
        if (x.modo === 'nada' && f.conTareas.checked) {
          if (!horasValidas(f.inicio.value, f.fin.value)) { avisar('error', tr('La hora de fin tiene que ser después de la de inicio.')); return; }
          x.horas = { inicio: f.inicio.value, fin: f.fin.value };
        }
        if (x.modo === 'libre') x.quitar = [...f.querySelectorAll('[name="quitar"]:checked')].map((c) => c.value);
        cambiar((d) => { d.horario.excepciones.push(x); });
        avisar('ok', tr('Añadido: {x}.', { x: nombre }), '[data-accion="excepcion"] [name="nombre"]');
      }
    });

    lienzo.addEventListener('click', (e) => {
      const quitar = e.target.closest('[data-quitar]');
      if (quitar) {
        const { quitar: lista, id } = quitar.dataset;
        cambiar((d) => { d.horario[lista] = d.horario[lista].filter((x) => x.id !== id); });
        aviso = null;
        pintar();
        return;
      }
      const sugerencia = e.target.closest('[data-sugerencia]');
      if (sugerencia) {
        const form = lienzo.querySelector('[data-accion="bloque"]');
        form.nombre.value = sugerencia.dataset.sugerencia;
        form.tipo.value = sugerencia.dataset.tipo || '';
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        form.nombre.focus({ preventScroll: true });
      }
    });

    aviso = null;
    pintar();
  },
};
