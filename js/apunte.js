// =========================================================
//  APUNTAR ALGO · la ventanita rápida, al estilo de un calendario:
//  se abre al tocar una hora vacía de la agenda, al tocar algo
//  de la agenda (para cambiarlo) o con el botón «+» de cualquier
//  sección. Escribes «Dentista mañana a las 10» y entiende el día,
//  la hora y la duración (js/texto-rapido.js).
//
//  Arriba se elige qué es (desde el 1-1-2027; antes solo tarea o evento):
//   - Tarea: va a d.tareas[día] y se tacha cuando la haces (con o sin hora).
//   - Cita (por dentro, 'evento'): va a d.horario.puntuales: solo ocupa su hueco.
//     Puede durar varios días (fechaFin; las horas, opcionales) o repetirse (repite; js/varios-dias.js).
//   - Plan juntos (solo con pareja): se propone con js/nosotros.js.
//   - Lista, gasto, nota, fecha especial y hábitos de hoy: js/apunte-tipos.js.
//  Según la sección desde la que se abre, sale ya elegido lo suyo (POR_SECCION).
//
//  Claves: 't:<id>' tarea, 'c:<id>' cita, 'c:<id>@<día>' una vez de una cita que se repite.
//  abrirApunte({ iso, hora, duracion, clave, entenderTexto, avisar, seccion })
//  moverAlgo(clave, iso, inicio, fin) (minutos): lo usa el arrastre de la agenda.
//  Después de guardar avisa con window 'agenda-cambiada' (app.js vuelve a dibujar la sección).
// =========================================================

import { datos, cambiar, nuevoId } from './store.js';
import { esc } from './ui.js';
import { t } from './i18n.js';
import { hoyISO, aISO, sumarDias, desdeISO, diasEntre, fechaLarga } from './fechas.js';
import { aMin, deMin, durTexto, IMPORTANCIAS, importanciaDe } from './horario.js';
import { tramo, cuandoEs, cuantosDias, buscarCita } from './varios-dias.js';
import { guardarRepeticion, describir } from './repetidas.js';
import { hayNosotros, proponerPlan } from './nosotros.js';
import { nombrePareja } from './pareja.js';
import { OTROS_TIPOS, tocarOtro } from './apunte-tipos.js';
import { entender } from './texto-rapido.js';

const DURS = [15, 30, 45, 60, 90, 120, 180];
const TIPOS = () => [
  ['tarea', '✓', t('Tarea')], ['evento', '📍', t('Cita')],
  ...(hayNosotros() ? [['plan', '♥', t('Plan juntos')], ['fecha', '🎂', t('Fecha especial')]] : []),
  ['lista', '🛒', t('Lista')], ['gasto', '💶', t('Gasto')], ['nota', '📝', t('Nota')], ['habito', '✦', t('Hábitos')],
];
const DE_AGENDA = ['tarea', 'evento', 'plan'];
const POR_SECCION = { dinero: 'gasto', listas: 'lista', habitos: 'habito', nosotros: 'plan' };
const CLAVE_TIPO = 'ano-en-curso:tipo-apunte';
let sugerido = null; // día que se ve en la sección (Mi agenda lo pone), para el «+»
export const sugerirDia = (iso) => { sugerido = iso; };
export const diaSugerido = () => sugerido || hoyISO();

// ---------- Datos ----------

export function buscar(d, clave) {
  const [tipo, id] = [clave.slice(0, 1), clave.slice(2)];
  if (tipo === 't') {
    for (const [iso, lista] of Object.entries(d.tareas || {})) {
      const x = lista.find((y) => y.id === id);
      if (x) return { tipo: 'tarea', iso, x, lista };
    }
  } else if (tipo === 'c') {
    const c = buscarCita(d.horario, id);
    if (c) return { tipo: 'evento', iso: c.iso, x: c.x };
  }
  return null;
}

const avisarCambio = () => window.dispatchEvent(new CustomEvent('agenda-cambiada'));

function quitar(d, clave) {
  const r = buscar(d, clave);
  if (!r) return null;
  if (r.tipo === 'tarea') {
    r.lista.splice(r.lista.indexOf(r.x), 1);
    if (!r.lista.length) delete d.tareas[r.iso];
  } else {
    d.horario.puntuales.splice(d.horario.puntuales.indexOf(r.x), 1);
  }
  return r;
}

// Mover (o estirar) arrastrando en la agenda.
export function moverAlgo(clave, iso, inicio, fin) {
  cambiar((d) => {
    const r = buscar(d, clave);
    if (!r) return;
    if (r.tipo === 'tarea') {
      Object.assign(r.x, { hora: deMin(inicio), duracion: fin - inicio, fija: true });
      if (iso !== r.iso) {
        r.lista.splice(r.lista.indexOf(r.x), 1);
        if (!r.lista.length) delete d.tareas[r.iso];
        (d.tareas[iso] ||= []).push(r.x);
      }
    } else {
      delete r.x.fechaFin;
      Object.assign(r.x, { fecha: iso, inicio: deMin(inicio), fin: deMin(fin) });
    }
  });
  avisarCambio();
}

// ---------- Cada cuánto se repite ----------

const REPITE = () => [
  ['', t('No se repite')], ['dia', t('Cada día')], ['laborables', t('De lunes a viernes')], ['semana', t('Cada semana')],
  ['2semanas', t('Cada 2 semanas')], ['mes', t('Cada mes')],
];
// De lo elegido a la regla que se guarda (js/repetidas.js), según el día en que empieza.
function reglaPara(cual, iso) {
  const f = desdeISO(iso); const dow = (f.getDay() + 6) % 7;
  return {
    dia: { tipo: 'semanal', dias: [0, 1, 2, 3, 4, 5, 6], cada: 1 }, laborables: { tipo: 'semanal', dias: [0, 1, 2, 3, 4], cada: 1 },
    semana: { tipo: 'semanal', dias: [dow], cada: 1 }, '2semanas': { tipo: 'semanal', dias: [dow], cada: 2 }, mes: { tipo: 'mensual', diaMes: f.getDate() },
  }[cual] || null;
}
function repiteDe(regla) {
  if (!regla) return '';
  if (regla.tipo === 'mensual') return 'mes';
  return regla.dias.length === 7 ? 'dia' : regla.dias.length === 5 ? 'laborables' : regla.cada === 2 ? '2semanas' : 'semana';
}

// ¿Dura varios días? (las citas y los planes)
const varios = (x) => x.tipo !== 'tarea' && !!x.fechaFin && x.fechaFin > x.iso;
const tramoDe = (x) => tramo({ fecha: x.iso, fechaFin: x.fechaFin, inicio: x.hora, fin: x.horaFin });

function guardar(e) {
  const fin = e.hora ? Math.min(24 * 60, aMin(e.hora) + e.dur) : null;
  let nuevaClave = e.clave;
  cambiar((d) => {
    const antes = e.clave ? buscar(d, e.clave) : null;
    const mismoTipo = antes && antes.tipo === e.tipo;
    if (antes && !mismoTipo) quitar(d, e.clave); // ha cambiado de tarea a evento o al revés
    if (e.tipo === 'tarea') {
      let x;
      if (mismoTipo) {
        x = antes.x;
        if (antes.iso !== e.iso) {
          antes.lista.splice(antes.lista.indexOf(x), 1);
          if (!antes.lista.length) delete d.tareas[antes.iso];
          (d.tareas[e.iso] ||= []).push(x);
        }
      } else {
        x = { id: nuevoId(), hecha: false };
        if (e.iso) (d.tareas[e.iso] ||= []).push(x);
        else { (d.sinDia ||= []).push(x); e.hora = null; } // sin día: sin hora
        if (antes?.x.nota || e.nota) x.nota = antes?.x.nota || e.nota;
        nuevaClave = `t:${x.id}`;
      }
      x.texto = e.texto;
      x.duracion = e.dur;
      x.importancia = e.importancia;
      if (e.hora) Object.assign(x, { hora: e.hora, fija: true });
      else { delete x.hora; delete x.fija; }
      if (x.hecha !== e.hecha) {
        x.hecha = e.hecha;
        // Si viene de un paso de acción, el paso se marca igual en su objetivo.
        const paso = x.pasoId && d.objetivos.find((o) => o.id === x.objetivoId)?.pasos?.find((p) => p.id === x.pasoId);
        if (paso) paso.hecho = x.hecha;
      }
      if (!e.clave && e.repite && e.iso) guardarRepeticion(d, x, e.iso, reglaPara(e.repite, e.iso));
    } else {
      const datosEvento = { nombre: e.texto, ...(varios(e) ? tramoDe(e) : { fecha: e.iso, inicio: e.hora, fin: deMin(fin) }) };
      const repite = varios(e) ? null : reglaPara(e.repite, e.iso);
      if (repite) datosEvento.repite = repite;
      if (mismoTipo) { delete antes.x.fechaFin; delete antes.x.repite; if (!repite) delete antes.x.saltar; Object.assign(antes.x, datosEvento); }
      else {
        const id = nuevoId();
        d.horario.puntuales.push({ id, ...datosEvento, ...(antes?.x.nota || e.nota ? { nota: antes?.x.nota || e.nota } : {}) });
        nuevaClave = `c:${id}`;
      }
    }
  });
  avisarCambio();
  return nuevaClave;
}

// ---------- La ventanita ----------

let dialogo = null;
let e = null; // lo que se está apuntando

const diaTexto = (iso) => {
  if (!iso) return t('Sin día');
  const hoy = hoyISO();
  if (iso === hoy) return t('Hoy');
  if (iso === aISO(sumarDias(desdeISO(hoy), 1))) return t('Mañana');
  return fechaLarga(desdeISO(iso));
};

function resumen() {
  if (!e.texto.trim()) return t('Prueba a escribirlo todo seguido: «Dentista mañana a las 10» o «Gimnasio cada lunes a las 18:00».');
  const cuando = varios(e) ? cuandoEs({ fechaFin: e.fechaFin, ...tramoDe(e) }) : e.hora
    ? `${diaTexto(e.iso)} · ${e.hora}–${deMin(Math.min(24 * 60, aMin(e.hora) + e.dur))}`
    : `${diaTexto(e.iso)} · ${t('sin hora')}`;
  const cada = e.repite && !varios(e) && e.iso ? ` · ↻ ${describir(reglaPara(e.repite, e.iso))}` : '';
  return `${cuando}${cada}`;
}

const opcion = (valor, texto, elegido) => `<option value="${valor}" ${valor === elegido ? 'selected' : ''}>${texto}</option>`;

// Tarea, cita o plan: qué, cuándo y lo demás en una rejilla de dos.
function htmlAgenda() {
  const manana = aISO(sumarDias(desdeISO(hoyISO()), 1));
  const largo = varios(e);
  return `
      <input class="campo apunte__texto" id="apunte-texto" name="texto" autocomplete="off" maxlength="200"
        value="${esc(e.textoEscrito)}" placeholder="${{ tarea: t('¿Qué tienes que hacer?'), evento: t('¿Qué cita es? Dentista, clase, cena…'), plan: t('¿Qué hacemos? (cena, cine, paseo…)') }[e.tipo]}" aria-label="${t('¿Qué es?')}">
      <p class="apunte__resumen" aria-live="polite">${esc(resumen())}</p>

      <div class="apunte__fila">
        <span class="campo-etiqueta">${largo || (e.repite && e.tipo !== 'plan') ? t('Empieza') : t('Día')}</span>
        <div class="apunte__opciones">
          <button class="filtro" type="button" data-apunte-dia="${hoyISO()}" aria-pressed="${e.iso === hoyISO()}">${t('Hoy')}</button>
          <button class="filtro" type="button" data-apunte-dia="${manana}" aria-pressed="${e.iso === manana}">${t('Mañana')}</button>
          ${e.tipo === 'tarea' && !e.clave ? `<button class="filtro" type="button" data-apunte-dia="" aria-pressed="${!e.iso}" title="${t('Para cuando haya hueco: sale en Mi agenda, en «Sin día»')}">${t('Sin día')}</button>` : ''}
          <input class="campo apunte__fecha" type="date" name="dia" value="${e.iso}" aria-label="${t('Día')}">
        </div>
      </div>
      <div class="apunte__dos">
        <div class="apunte__celda">
          <span class="apunte__etiqueta"><label class="campo-etiqueta" for="apunte-hora">${t('Hora')}</label>${e.tipo === 'tarea' && e.hora ? `<button class="enlace-boton" type="button" data-apunte-sin-hora>${t('Sin hora')}</button>` : ''}</span>
          <input class="campo" type="time" id="apunte-hora" name="hora" step="300" value="${e.hora || ''}">
        </div>
        <label class="apunte__celda"><span class="campo-etiqueta">${t('Duración')}</span>
          <select class="campo" name="dur">
            ${[...new Set([...DURS, e.dur])].sort((a, b) => a - b).map((m) => opcion(String(m), durTexto(m), largo ? '' : String(e.dur))).join('')}
            ${opcion('varios', t('Varios días'), largo ? 'varios' : '')}
          </select></label>
        ${largo ? `
        <label class="apunte__celda"><span class="campo-etiqueta">${t('Termina')} · ${t('{n} días seguidos', { n: cuantosDias({ fecha: e.iso, fechaFin: e.fechaFin }) })}</span>
          <input class="campo" type="date" name="diaFin" value="${e.fechaFin}" min="${aISO(sumarDias(desdeISO(e.iso), 1))}" aria-label="${t('Día en que termina')}"></label>
        <label class="apunte__celda"><span class="campo-etiqueta">${t('Hora a la que termina')}</span>
          <input class="campo" type="time" name="horaFin" step="300" value="${e.horaFin || ''}"></label>` : ''}
        ${!largo && e.tipo !== 'plan' && !(e.clave && e.tipo === 'tarea') ? `
        <label class="apunte__celda ${e.tipo === 'evento' ? 'apunte__celda--ancha' : ''}"><span class="campo-etiqueta">↻ ${t('Se repite')}</span>
          <select class="campo" name="repite" ${e.iso ? '' : 'disabled'}>${REPITE().map(([id, n]) => opcion(id, n, e.repite)).join('')}</select></label>` : ''}
        ${e.tipo === 'tarea' ? `
        <label class="apunte__celda"><span class="campo-etiqueta">${t('Importancia')}</span>
          <select class="campo" name="importancia">${Object.keys(IMPORTANCIAS).map((k) => opcion(k, IMPORTANCIAS[k].nombre, e.importancia)).join('')}</select></label>` : ''}
      </div>
      ${largo ? `<p class="nota-pie apunte__ayuda">${t('Las horas puedes dejarlas vacías: serán días enteros.')}</p>` : ''}
      ${e.clave ? '' : `<input class="campo apunte__detalle" name="nota" autocomplete="off" maxlength="300" value="${esc(e.nota)}" placeholder="${t('Nota: dirección, teléfono, qué llevar… (opcional)')}" aria-label="${t('Nota')}">`}
      ${e.tipo === 'plan' ? `<p class="nota-pie apunte__ayuda">${t('Le llega como propuesta. Cuando {nombre} lo acepte, saldrá en vuestras agendas.', { nombre: esc(nombrePareja() || t('tu pareja')) })}</p>` : ''}
      ${e.clave && e.tipo === 'tarea' ? `
        <label class="campo-linea"><input type="checkbox" name="hecha" ${e.hecha ? 'checked' : ''}> ${t('Hecha')}</label>` : ''}

      <div class="apunte__botones">
        <button class="boton" type="submit">${e.tipo === 'plan' ? t('Proponerlo') : t('Guardar')}</button>
        ${e.clave ? `<button class="boton boton--suave" type="button" data-apunte-borrar>🗑 ${t('Borrar')}</button>` : ''}
        ${e.clave && e.tipo === 'tarea' ? `<button class="enlace-boton" type="button" data-apunte-mas>${t('Más opciones')}</button>` : ''}
      </div>`;
}

function htmlDialogo() {
  // Al cambiar algo, solo tarea o cita; al tocar una hora de la agenda, lo que va en la agenda.
  const tipos = TIPOS().filter(([id]) => (e.clave ? ['tarea', 'evento'] : e.base.hora ? DE_AGENDA : [id]).includes(id));
  return `
    <form method="dialog" class="apunte__form" novalidate>
      <div class="apunte__cabeza">
        <h2 class="apunte__titulo">${t(e.clave ? 'Cambiar' : 'Apuntar algo')}</h2>
        <button class="boton-icono boton-icono--visible" type="button" data-apunte-cerrar aria-label="${t('Cerrar')}">✕</button>
      </div>
      <div class="apunte__tipos" style="--n: ${tipos.length > 6 ? 4 : Math.min(3, tipos.length)}" role="group" aria-label="${t('Tipo')}">
        ${tipos.map(([id, emoji, nombre]) => `<button class="apunte__tipo" type="button" data-apunte-tipo="${id}" aria-pressed="${e.tipo === id}"><span aria-hidden="true">${emoji}</span>${nombre}</button>`).join('')}
      </div>
      ${e.error ? `<p class="aviso aviso--error" role="alert">${esc(e.error)}</p>` : ''}
      ${e.ok ? `<p class="aviso aviso--ok" role="status">${esc(e.ok)}</p>` : ''}
      ${DE_AGENDA.includes(e.tipo) ? htmlAgenda() : OTROS_TIPOS[e.tipo].html({ texto: e.textoEscrito })}
    </form>`;
}

function pintar(enfocar) {
  const texto = dialogo.querySelector('#apunte-texto');
  const conFoco = texto && document.activeElement === texto;
  const pos = texto?.selectionStart;
  const arriba = dialogo.scrollTop;
  dialogo.innerHTML = htmlDialogo();
  dialogo.scrollTop = arriba;
  if (enfocar) dialogo.querySelector(enfocar)?.focus();
  else if (conFoco) {
    const nuevo = dialogo.querySelector('#apunte-texto');
    nuevo.focus();
    nuevo.setSelectionRange(pos, pos);
  }
}

// Lo que se entiende del texto rellena el día, la hora y la duración, salvo lo que hayas tocado a mano.
function leerTexto(valor) {
  e.textoEscrito = valor;
  const r = e.entender ? entender(valor) : { texto: valor };
  e.texto = (r.texto || valor).trim();
  if (!e.tocado.dia) e.iso = r.fecha || e.base.iso;
  if (!e.tocado.hora) e.hora = r.hora || e.base.hora;
  if (!e.tocado.fin) {
    e.fechaFin = r.fechaFin || null;
    if (e.fechaFin && e.tipo === 'tarea' && !e.clave) e.tipo = 'evento'; // «del 3 al 6 de enero»
  }
  if (!e.tocado.repite) e.repite = e.fechaFin ? '' : r.repite || '';
  if (!e.tocado.dur) e.dur = r.duracion || e.base.dur || (e.tipo === 'tarea' ? 30 : 60);
}

// Al cambiar el día en que empieza, lo de varios días sigue durando lo mismo.
function ponerDia(iso) {
  if (varios(e) && iso) e.fechaFin = aISO(sumarDias(desdeISO(iso), diasEntre(desdeISO(e.iso), desdeISO(e.fechaFin))));
  e.iso = iso;
  e.tocado.dia = true;
}

function crearDialogo() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'apunte';
  document.body.append(dialogo);

  dialogo.addEventListener('input', (ev) => {
    if (ev.target.name === 'nota' && DE_AGENDA.includes(e.tipo)) e.nota = ev.target.value;
    if (ev.target.id === 'apunte-texto' && !DE_AGENDA.includes(e.tipo)) e.textoEscrito = ev.target.value;
    else if (ev.target.id === 'apunte-texto') {
      const antes = `${e.tipo}|${e.fechaFin}`;
      leerTexto(ev.target.value);
      e.error = '';
      if (antes !== `${e.tipo}|${e.fechaFin}`) { pintar(); return; } // salen o se van los campos de «Termina»
      dialogo.querySelector('.apunte__resumen').textContent = resumen();
      // Se cambian los campos sin redibujar (así el teclado del móvil no se cierra)
      const f = dialogo.querySelector('form');
      f.dia.value = e.iso;
      f.hora.value = e.hora || '';
      dialogo.querySelectorAll('[data-apunte-dia]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.apunteDia === e.iso)));
      if (f.repite) f.repite.value = e.repite;
      if (!varios(e)) {
        if (![...f.dur.options].some((o) => o.value === String(e.dur))) f.dur.add(new Option(durTexto(e.dur), e.dur), 0);
        f.dur.value = e.dur;
      }
    }
  });
  dialogo.addEventListener('change', (ev) => {
    if (!ev.target.form || !DE_AGENDA.includes(e.tipo)) return;
    if (ev.target.name === 'dur') {
      const largo = ev.target.value === 'varios'; e.tocado.fin = true;
      if (largo) {
        e.iso ||= diaSugerido();
        if (e.tipo === 'tarea') e.tipo = 'evento'; // una tarea es de un solo día
        e.fechaFin = aISO(sumarDias(desdeISO(e.iso), 1)); e.repite = '';
      } else { e.fechaFin = null; e.dur = Number(ev.target.value); e.tocado.dur = true; }
      pintar(largo ? '[name="diaFin"]' : '[name="dur"]');
    }
    if (ev.target.name === 'repite') { e.repite = ev.target.value; e.tocado.repite = true; pintar('[name="repite"]'); }
    if (ev.target.name === 'importancia') e.importancia = ev.target.value;
    if (ev.target.name === 'dia' && ev.target.value) { ponerDia(ev.target.value); pintar(); }
    if (ev.target.name === 'hora') { e.hora = ev.target.value || null; e.tocado.hora = true; pintar(); }
    if (ev.target.name === 'diaFin' && ev.target.value) { e.fechaFin = ev.target.value > e.iso ? ev.target.value : null; e.tocado.fin = true; pintar(); }
    if (ev.target.name === 'horaFin') { e.horaFin = ev.target.value || null; pintar(); }
    if (ev.target.name === 'hecha') e.hecha = ev.target.checked;
  });
  dialogo.addEventListener('click', (ev) => {
    const b = (sel) => ev.target.closest(sel);
    if (ev.target === dialogo || b('[data-apunte-cerrar]')) { dialogo.close(); return; } // tocar fuera cierra
    const otro = tocarOtro(b);
    if (otro) { e.ok = ''; if (b('[data-apunte-habito]')) e.cambiado = true; pintar(otro); return; }
    if (b('[data-apunte-tipo]')) {
      e.tipo = b('[data-apunte-tipo]').dataset.apunteTipo; e.error = ''; e.ok = '';
      if (['tarea', 'evento'].includes(e.tipo)) localStorage.setItem(CLAVE_TIPO, e.tipo);
      if (DE_AGENDA.includes(e.tipo)) {
        leerTexto(e.textoEscrito);
        if (e.tipo !== 'tarea' && !e.iso) e.iso = diaSugerido(); // una cita siempre tiene día
      }
      pintar(OTROS_TIPOS[e.tipo]?.foco || '#apunte-texto');
    } else if (b('[data-apunte-dia]')) {
      ponerDia(b('[data-apunte-dia]').dataset.apunteDia);
      pintar(`[data-apunte-dia="${e.iso}"]`);
    } else if (b('[data-apunte-sin-hora]')) {
      e.hora = null; e.tocado.hora = true;
      pintar('#apunte-hora');
    } else if (b('[data-apunte-borrar]')) {
      if (!confirm(t(e.deSerie ? '¿Borrar «{x}» todos los días que se repite?' : '¿Borrar «{x}»?', { x: e.texto }))) return;
      cambiar((d) => { quitar(d, e.clave); });
      dialogo.close();
      avisarCambio();
    } else if (b('[data-apunte-mas]')) {
      const { clave, iso } = e;
      dialogo.close();
      import('./secciones/planner.js').then((p) => {
        p.abrirEnEditor(iso, clave.slice(2));
        if (location.hash !== '#/planner') location.hash = '#/planner'; else avisarCambio();
      });
    }
  });
  dialogo.addEventListener('close', () => { if (e?.cambiado) { e.cambiado = false; avisarCambio(); } });
  dialogo.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (e.guardando) return;
    const mio = e; const f = ev.target;
    const fallo = (texto, foco) => { mio.error = texto; if (e === mio) pintar(foco); };
    if (!DE_AGENDA.includes(e.tipo)) {
      if (!OTROS_TIPOS[e.tipo].enviar) return;
      mio.guardando = true;
      const r = await OTROS_TIPOS[e.tipo].enviar(f, ev.submitter).catch(() => ({ error: t('No se ha podido guardar. Inténtalo otra vez.') }));
      mio.guardando = false;
      if (e !== mio) return;
      if (r.error) { // sin volver a pintar, para no perder lo escrito
        e.ok = '';
        dialogo.querySelector('.apunte__tipos ~ .aviso')?.remove();
        dialogo.querySelector('.apunte__tipos').insertAdjacentHTML('afterend', `<p class="aviso aviso--error" role="alert">${esc(r.error)}</p>`);
        dialogo.querySelector(r.foco)?.focus();
        return;
      }
      e.cambiado = true; e.error = '';
      if (r.seguir) { e.textoEscrito = ''; e.ok = `✓ ${r.texto}`; pintar('#apunte-texto'); return; }
      dialogo.close();
      avisar(r.texto, location.hash === `#/${r.ir}` ? null : () => { location.hash = `#/${r.ir}`; });
      return;
    }
    leerTexto(dialogo.querySelector('#apunte-texto').value);
    if (!e.texto) { fallo(t('Escribe qué es.'), '#apunte-texto'); return; }
    if (e.tipo !== 'tarea' && !e.hora && !varios(e)) { fallo(e.tipo === 'plan' ? t('Pon una hora para el plan.') : t('Pon una hora para la cita (o apúntala como tarea).'), '#apunte-hora'); return; }
    if (e.tipo === 'plan') {
      const cuando = varios(e) ? tramoDe(e) : { fecha: e.iso, inicio: e.hora, fin: deMin(Math.min(24 * 60, aMin(e.hora) + e.dur)) };
      mio.guardando = true;
      const error = await proponerPlan({ titulo: e.texto, ...cuando, nota: e.nota.trim() });
      mio.guardando = false;
      if (error) { fallo(error === 'sin-nube' ? t('Hace falta conexión para guardar esto.') : t('No se ha podido guardar. Inténtalo otra vez.'), '#apunte-texto'); return; }
      if (e === mio) dialogo.close();
      avisarCambio();
      avisar(t('♥ Plan propuesto a {nombre}', { nombre: nombrePareja() || t('tu pareja') }), () => { location.hash = '#/nosotros'; });
      return;
    }
    e.nota = e.nota.trim();
    const nuevo = !e.clave;
    guardar(e);
    dialogo.close();
    if (nuevo && e.avisar) {
      avisar(`✓ ${t('Apuntado: {x}', { x: `${diaTexto(e.iso).toLowerCase()}${e.hora ? ` · ${e.hora}` : ''}` })}`, () => {
        import('./secciones/planner.js').then((p) => {
          p.abrirDia(mio.iso || hoyISO());
          if (location.hash !== '#/planner') location.hash = '#/planner'; else avisarCambio();
        });
      });
    }
  });
}

// Aviso abajo cuando se guarda algo que no se ve en esta pantalla: «Apuntado: mañana · 10:00 · Ver»
function avisar(texto, ver) {
  document.querySelector('.apuntado')?.remove();
  const aviso = document.createElement('div');
  aviso.className = 'apuntado';
  aviso.setAttribute('role', 'status');
  aviso.innerHTML = `<span>${esc(texto)}</span>${ver ? `<button class="enlace-boton" type="button">${t('Ver')}</button>` : ''}`;
  aviso.querySelector('button')?.addEventListener('click', () => { aviso.remove(); ver(); });
  document.body.append(aviso);
  setTimeout(() => aviso.remove(), 5000);
}

// opciones: { iso, hora, duracion, clave (para cambiar algo que ya existe), entenderTexto, avisar, seccion (desde dónde se abre con el «+») }
export function abrirApunte({ iso = null, hora = null, duracion = null, clave = null, entenderTexto = true, avisar: conAviso = false, seccion = '' } = {}) {
  if (!dialogo) crearDialogo();
  const deSeccion = POR_SECCION[seccion];
  const guardado = deSeccion && (deSeccion !== 'plan' || hayNosotros()) ? deSeccion : localStorage.getItem(CLAVE_TIPO) === 'evento' ? 'evento' : 'tarea';
  const r = clave ? buscar(datos(), clave) : null;
  if (clave && !r) return;
  if (r) {
    const largo = r.tipo === 'evento' && r.x.fechaFin > r.x.fecha;
    const inicio = r.tipo === 'tarea' ? r.x.hora : largo && r.x.inicio === '00:00' ? null : r.x.inicio;
    const dur = largo ? 60 : r.tipo === 'tarea' ? (Number(r.x.duracion) || 30) : Math.max(5, aMin(r.x.fin) - aMin(r.x.inicio));
    const nombre = r.tipo === 'tarea' ? r.x.texto : r.x.nombre;
    e = {
      clave, tipo: r.tipo, iso: r.tipo === 'evento' ? r.x.fecha : r.iso, hora: hora || inicio || null, dur: duracion || dur, hecha: !!r.x.hecha,
      texto: nombre, textoEscrito: nombre, entender: false, tocado: { dia: true, hora: true, dur: true, fin: true, repite: true },
      repite: repiteDe(r.tipo === 'evento' && r.x.repite), deSerie: !!r.x.repite, importancia: importanciaDe(r.x), nota: '', ok: '',
      fechaFin: largo ? r.x.fechaFin : null, horaFin: largo && r.x.fin !== '24:00' ? r.x.fin : null, base: {}, error: '', avisar: false,
    };
  } else {
    const tipo = guardado;
    e = {
      clave: null, tipo, iso: iso || diaSugerido(), hora, dur: duracion || (tipo === 'tarea' ? 30 : 60), hecha: false,
      texto: '', textoEscrito: '', entender: entenderTexto, tocado: {}, error: '', ok: '', avisar: conAviso, fechaFin: null, horaFin: null,
      repite: '', importancia: 'media', nota: '',
      base: { iso: iso || diaSugerido(), hora, dur: duracion },
    };
  }
  pintar();
  dialogo.showModal();
  dialogo.scrollTop = 0;
  // Con el dedo, el «+» no abre el teclado: taparía lo que se puede elegir.
  if (seccion && window.matchMedia('(pointer: coarse)').matches) { dialogo.querySelector('[data-apunte-tipo][aria-pressed="true"]').focus(); return; }
  const texto = dialogo.querySelector(OTROS_TIPOS[e.tipo]?.foco || '#apunte-texto');
  texto?.focus();
  if (texto?.id === 'apunte-texto') texto.setSelectionRange(texto.value.length, texto.value.length);
}
