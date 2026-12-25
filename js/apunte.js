// =========================================================
//  APUNTAR ALGO · la ventanita rápida, al estilo de un calendario:
//  se abre al tocar una hora vacía de la agenda, al tocar algo
//  de la agenda (para cambiarlo) o con el botón «+» de cualquier
//  sección. Escribes «Dentista mañana a las 10» y entiende el día,
//  la hora y la duración (js/texto-rapido.js).
//
//  Dos tipos:
//   - Tarea: va a d.tareas[día] y se tacha cuando la haces (con o sin hora).
//   - Evento: va a d.horario.puntuales (las «citas sueltas»): solo ocupa su hueco.
//     Puede durar varios días («Varios días» → fechaFin; las horas, opcionales).
//
//  Claves: 't:<id>' tarea, 'c:<id>' evento.
//  abrirApunte({ iso, hora, duracion, clave, entenderTexto })
//  moverAlgo(clave, iso, inicio, fin) (minutos): lo usa el arrastre de la agenda.
//  Después de guardar avisa con window 'agenda-cambiada' (app.js vuelve a dibujar la sección).
// =========================================================

import { datos, cambiar, nuevoId } from './store.js';
import { esc } from './ui.js';
import { t } from './i18n.js';
import { hoyISO, aISO, sumarDias, desdeISO, diasEntre, fechaLarga } from './fechas.js';
import { aMin, deMin, durTexto } from './horario.js';
import { tramo, cuandoEs, cuantosDias } from './varios-dias.js';
import { entender } from './texto-rapido.js';

const DURS = [15, 30, 45, 60, 90, 120, 180];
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
    const x = d.horario.puntuales.find((y) => y.id === id);
    if (x) return { tipo: 'evento', iso: x.fecha, x };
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

// ¿Dura varios días? (solo los eventos)
const varios = (x) => x.tipo === 'evento' && !!x.fechaFin && x.fechaFin > x.iso;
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
        if (antes?.x.nota) x.nota = antes.x.nota;
        nuevaClave = `t:${x.id}`;
      }
      x.texto = e.texto;
      x.duracion = e.dur;
      if (e.hora) Object.assign(x, { hora: e.hora, fija: true });
      else { delete x.hora; delete x.fija; }
      if (x.hecha !== e.hecha) {
        x.hecha = e.hecha;
        // Si viene de un paso de acción, el paso se marca igual en su objetivo.
        const paso = x.pasoId && d.objetivos.find((o) => o.id === x.objetivoId)?.pasos?.find((p) => p.id === x.pasoId);
        if (paso) paso.hecho = x.hecha;
      }
    } else {
      const datosEvento = { nombre: e.texto, ...(varios(e) ? tramoDe(e) : { fecha: e.iso, inicio: e.hora, fin: deMin(fin) }) };
      if (mismoTipo) { delete antes.x.fechaFin; Object.assign(antes.x, datosEvento); }
      else {
        const id = nuevoId();
        d.horario.puntuales.push({ id, ...datosEvento, ...(antes?.x.nota ? { nota: antes.x.nota } : {}) });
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
  if (!e.texto.trim()) return t('Escribe qué es, y si quieres el día y la hora: «Dentista mañana a las 10».');
  const cuando = varios(e) ? cuandoEs({ fechaFin: e.fechaFin, ...tramoDe(e) }) : e.hora
    ? `${diaTexto(e.iso)} · ${e.hora}–${deMin(Math.min(24 * 60, aMin(e.hora) + e.dur))}`
    : `${diaTexto(e.iso)} · ${t('sin hora')}`;
  return `${e.tipo === 'tarea' ? `✓ ${t('Tarea')}` : `📅 ${t('Evento')}`} · ${cuando}`;
}

function htmlDialogo() {
  const manana = aISO(sumarDias(desdeISO(hoyISO()), 1));
  return `
    <form method="dialog" class="apunte__form" novalidate>
      <div class="apunte__cabeza">
        <h2 class="apunte__titulo">${t(e.clave ? 'Cambiar' : 'Apuntar algo')}</h2>
        <button class="boton-icono boton-icono--visible" type="button" data-apunte-cerrar aria-label="${t('Cerrar')}">✕</button>
      </div>
      <input class="campo apunte__texto" id="apunte-texto" name="texto" autocomplete="off" maxlength="200"
        value="${esc(e.textoEscrito)}" placeholder="${t('¿Qué es? Por ejemplo: Dentista mañana a las 10')}" aria-label="${t('¿Qué es?')}">
      <p class="apunte__resumen" aria-live="polite">${esc(resumen())}</p>

      <div class="filtros apunte__tipo" role="group" aria-label="${t('Tipo')}">
        <button class="filtro" type="button" data-apunte-tipo="tarea" aria-pressed="${e.tipo === 'tarea'}">✓ ${t('Tarea')}</button>
        <button class="filtro" type="button" data-apunte-tipo="evento" aria-pressed="${e.tipo === 'evento'}">📅 ${t('Evento')}</button>
      </div>
      <p class="nota-pie apunte__ayuda">${t(e.tipo === 'tarea'
        ? 'Una tarea se tacha cuando la haces. Puede ir sin hora.'
        : 'Un evento solo ocupa su hueco: dentista, cena, clase…')}</p>

      <div class="apunte__fila">
        <span class="campo-etiqueta">${varios(e) ? t('Empieza') : t('Día')}</span>
        <div class="apunte__opciones">
          <button class="filtro" type="button" data-apunte-dia="${hoyISO()}" aria-pressed="${e.iso === hoyISO()}">${t('Hoy')}</button>
          <button class="filtro" type="button" data-apunte-dia="${manana}" aria-pressed="${e.iso === manana}">${t('Mañana')}</button>
          ${e.tipo === 'tarea' && !e.clave ? `<button class="filtro" type="button" data-apunte-dia="" aria-pressed="${!e.iso}" title="${t('Para cuando haya hueco: sale en Mi agenda, en «Sin día»')}">${t('Sin día')}</button>` : ''}
          <input class="campo campo--fecha" type="date" name="dia" value="${e.iso}" aria-label="${t('Día')}">
        </div>
      </div>
      <div class="apunte__fila">
        <label class="campo-etiqueta" for="apunte-hora">${varios(e) ? t('Hora a la que empieza (si quieres)') : t('Hora')}</label>
        <div class="apunte__opciones">
          <input class="campo campo--corto" type="time" id="apunte-hora" name="hora" step="300" value="${e.hora || ''}">
          ${e.tipo === 'tarea' && e.hora ? `<button class="boton-mini" type="button" data-apunte-sin-hora>${t('Sin hora')}</button>` : ''}
        </div>
      </div>
      ${varios(e) ? `
        <div class="apunte__fila">
          <span class="campo-etiqueta">${t('Termina')} · ${t('{n} días seguidos', { n: cuantosDias({ fecha: e.iso, fechaFin: e.fechaFin }) })}</span>
          <div class="apunte__opciones">
            <input class="campo campo--fecha" type="date" name="diaFin" value="${e.fechaFin}" min="${aISO(sumarDias(desdeISO(e.iso), 1))}" aria-label="${t('Día en que termina')}">
            <input class="campo campo--corto" type="time" name="horaFin" step="300" value="${e.horaFin || ''}" aria-label="${t('Hora a la que termina')}">
          </div>
          <p class="nota-pie apunte__ayuda">${t('Las horas puedes dejarlas vacías: serán días enteros.')}</p>
        </div>` : ''}
      <div class="apunte__fila">
        <span class="campo-etiqueta">${t('Duración')}</span>
        <div class="apunte__opciones">
          ${[...new Set([...DURS, e.dur])].sort((a, b) => a - b).map((m) => `<button class="filtro" type="button" data-apunte-dur="${m}" aria-pressed="${!varios(e) && e.dur === m}">${durTexto(m)}</button>`).join('')}
          <button class="filtro" type="button" data-apunte-varios aria-pressed="${varios(e)}">${t('Varios días')}</button>
        </div>
      </div>
      ${e.clave && e.tipo === 'tarea' ? `
        <label class="campo-linea"><input type="checkbox" name="hecha" ${e.hecha ? 'checked' : ''}> ${t('Hecha')}</label>` : ''}
      ${e.error ? `<p class="aviso aviso--error" role="alert">${esc(e.error)}</p>` : ''}

      <div class="apunte__botones">
        <button class="boton" type="submit">${t('Guardar')}</button>
        ${e.clave ? `<button class="boton boton--suave" type="button" data-apunte-borrar>🗑 ${t('Borrar')}</button>` : ''}
        ${e.clave && e.tipo === 'tarea' ? `<button class="enlace-boton" type="button" data-apunte-mas>${t('Más opciones')}</button>` : ''}
      </div>
    </form>`;
}

function pintar(enfocar) {
  const texto = dialogo.querySelector('#apunte-texto');
  const conFoco = texto && document.activeElement === texto;
  const pos = texto?.selectionStart;
  dialogo.innerHTML = htmlDialogo();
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
    if (ev.target.id === 'apunte-texto') {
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
      dialogo.querySelectorAll('[data-apunte-dur]').forEach((x) => x.setAttribute('aria-pressed', String(!varios(e) && Number(x.dataset.apunteDur) === e.dur)));
    }
  });
  dialogo.addEventListener('change', (ev) => {
    const f = ev.target.form;
    if (!f) return;
    if (ev.target.name === 'dia' && ev.target.value) { ponerDia(ev.target.value); pintar(); }
    if (ev.target.name === 'hora') { e.hora = ev.target.value || null; e.tocado.hora = true; pintar(); }
    if (ev.target.name === 'diaFin' && ev.target.value) { e.fechaFin = ev.target.value > e.iso ? ev.target.value : null; e.tocado.fin = true; pintar(); }
    if (ev.target.name === 'horaFin') { e.horaFin = ev.target.value || null; pintar(); }
    if (ev.target.name === 'hecha') e.hecha = ev.target.checked;
  });
  dialogo.addEventListener('click', (ev) => {
    const b = (sel) => ev.target.closest(sel);
    if (ev.target === dialogo || b('[data-apunte-cerrar]')) { dialogo.close(); return; } // tocar fuera cierra
    if (b('[data-apunte-tipo]')) {
      e.tipo = b('[data-apunte-tipo]').dataset.apunteTipo;
      localStorage.setItem(CLAVE_TIPO, e.tipo);
      if (e.tipo === 'evento' && !e.iso) e.iso = diaSugerido(); // un evento siempre tiene día
      if (!e.tocado.dur && !e.base.dur) e.dur = e.tipo === 'tarea' ? 30 : 60;
      pintar(`[data-apunte-tipo="${e.tipo}"]`);
    } else if (b('[data-apunte-dia]')) {
      ponerDia(b('[data-apunte-dia]').dataset.apunteDia);
      pintar(`[data-apunte-dia="${e.iso}"]`);
    } else if (b('[data-apunte-dur]')) {
      e.dur = Number(b('[data-apunte-dur]').dataset.apunteDur); e.tocado.dur = true;
      e.fechaFin = null; e.tocado.fin = true; // vuelve a ser de un día
      pintar(`[data-apunte-dur="${e.dur}"]`);
    } else if (b('[data-apunte-varios]')) {
      e.iso ||= diaSugerido();
      const ya = varios(e);
      e.tipo = 'evento'; // una tarea es de un solo día
      e.fechaFin = ya ? null : aISO(sumarDias(desdeISO(e.iso), 1)); e.tocado.fin = true;
      pintar(e.fechaFin ? '[name="diaFin"]' : '[data-apunte-varios]');
    } else if (b('[data-apunte-sin-hora]')) {
      e.hora = null; e.tocado.hora = true;
      pintar('#apunte-hora');
    } else if (b('[data-apunte-borrar]')) {
      if (!confirm(t('¿Borrar «{x}»?', { x: e.texto }))) return;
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
  dialogo.addEventListener('submit', (ev) => {
    ev.preventDefault();
    leerTexto(dialogo.querySelector('#apunte-texto').value);
    if (!e.texto) { e.error = t('Escribe qué es.'); pintar('#apunte-texto'); return; }
    if (e.tipo === 'evento' && !e.hora && !varios(e)) { e.error = t('Pon una hora para el evento (o apúntalo como tarea).'); pintar('#apunte-hora'); return; }
    const nuevo = !e.clave;
    guardar(e);
    dialogo.close();
    if (nuevo && e.avisar) avisoGuardado(e);
  });
}

// Aviso abajo cuando se apunta desde fuera de la agenda: «Apuntado: mañana a las 10 · Ver»
function avisoGuardado(x) {
  document.querySelector('.apuntado')?.remove();
  const aviso = document.createElement('div');
  aviso.className = 'apuntado';
  aviso.setAttribute('role', 'status');
  aviso.innerHTML = `<span>✓ ${esc(t('Apuntado: {x}', { x: `${diaTexto(x.iso).toLowerCase()}${x.hora ? ` · ${x.hora}` : ''}` }))}</span>
    <button class="enlace-boton" type="button">${t('Ver')}</button>`;
  aviso.querySelector('button').addEventListener('click', () => {
    aviso.remove();
    import('./secciones/planner.js').then((p) => {
      p.abrirDia(x.iso || hoyISO());
      if (location.hash !== '#/planner') location.hash = '#/planner'; else avisarCambio();
    });
  });
  document.body.append(aviso);
  setTimeout(() => aviso.remove(), 5000);
}

// opciones: { iso, hora, duracion, clave (para cambiar algo que ya existe), entenderTexto, avisar }
export function abrirApunte({ iso = null, hora = null, duracion = null, clave = null, entenderTexto = true, avisar = false } = {}) {
  if (!dialogo) crearDialogo();
  const guardado = localStorage.getItem(CLAVE_TIPO) === 'evento' ? 'evento' : 'tarea';
  const r = clave ? buscar(datos(), clave) : null;
  if (clave && !r) return;
  if (r) {
    const largo = r.tipo === 'evento' && r.x.fechaFin > r.x.fecha;
    const inicio = r.tipo === 'tarea' ? r.x.hora : largo && r.x.inicio === '00:00' ? null : r.x.inicio;
    const dur = largo ? 60 : r.tipo === 'tarea' ? (Number(r.x.duracion) || 30) : Math.max(5, aMin(r.x.fin) - aMin(r.x.inicio));
    const nombre = r.tipo === 'tarea' ? r.x.texto : r.x.nombre;
    e = {
      clave, tipo: r.tipo, iso: r.iso, hora: hora || inicio || null, dur: duracion || dur, hecha: !!r.x.hecha,
      texto: nombre, textoEscrito: nombre, entender: false, tocado: { dia: true, hora: true, dur: true, fin: true },
      fechaFin: largo ? r.x.fechaFin : null, horaFin: largo && r.x.fin !== '24:00' ? r.x.fin : null, base: {}, error: '', avisar: false,
    };
  } else {
    const tipo = guardado;
    e = {
      clave: null, tipo, iso: iso || diaSugerido(), hora, dur: duracion || (tipo === 'tarea' ? 30 : 60), hecha: false,
      texto: '', textoEscrito: '', entender: entenderTexto, tocado: {}, error: '', avisar, fechaFin: null, horaFin: null,
      base: { iso: iso || diaSugerido(), hora, dur: duracion },
    };
  }
  pintar();
  dialogo.showModal();
  const texto = dialogo.querySelector('#apunte-texto');
  texto.focus();
  texto.setSelectionRange(texto.value.length, texto.value.length);
}
