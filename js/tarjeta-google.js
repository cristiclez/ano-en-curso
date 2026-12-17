// Tarjeta «Google Calendar» de Ajustes: conectar, apuntar o no las tareas, elegir calendarios,
// actualizar y desconectar. La lógica está en js/google.js.
// También da la línea pequeña «Google · actualizado hace…» del Planner y Mi calendario.

import { esc } from './ui.js';
import { datos } from './store.js';
import { t, tn } from './i18n.js';
import {
  googleDisponible, googleConectado, prepararGoogle, actualizarGoogle, usarCalendario, desconectarGoogle, minutosDesdeGoogle,
  enviaTareas, enviarTareas, hayPendientes, sincronizando, permisoVivo, permisoLargo, alCambiarGoogle,
} from './google.js';
import { GOOGLE_SERVIDOR } from './google-config.js';

const ERRORES = {
  popup_closed: 'Has cerrado la ventana de Google antes de terminar.',
  access_denied: 'No has dado permiso, así que no puedo ver tu calendario.',
  popup_failed_to_open: 'Tu navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes para esta página y prueba otra vez.',
  cargando: 'Google aún se está cargando. Prueba otra vez en un momento.',
  error: 'No se ha podido leer tu Google Calendar. Prueba otra vez.',
  'otra-vez': 'Google necesita que lo confirmes una vez más: toca el botón otra vez y acepta.',
  servidor: 'El servidor de la app no ha podido hablar con Google. Prueba otra vez en un rato.',
  'sin-red': 'No hay conexión con el servidor de la app. Revisa tu internet y prueba otra vez.',
  'sin-sesion': 'Para conectar Google, primero entra en tu cuenta (en «Mi cuenta y sincronización»).',
};
export const errorGoogle = (codigo) => t(ERRORES[codigo] || ERRORES.error);

let mensaje = null;
let ocupada = false;

// «hace 5 min», «hace 3 h», «hace 2 días»
export function haceCuanto(min) {
  if (min === null) return '';
  if (min < 1) return t('ahora mismo');
  if (min < 60) return t('hace {n} min', { n: min });
  if (min < 48 * 60) return tn(Math.round(min / 60), 'hace {n} hora', 'hace {n} horas');
  return tn(Math.round(min / 1440), 'hace {n} día', 'hace {n} días');
}

function contenido() {
  const d = datos();
  const aviso = mensaje ? `<p class="aviso aviso--${mensaje.tipo}" role="status">${esc(mensaje.texto)}</p>` : '';
  if (!googleConectado(d)) {
    return `
      <p class="texto-suave">${t('Tus eventos de Google Calendar saldrán en el Planner y en Mi calendario, y tus tareas con hora se apuntarán en Google Calendar. Lo que cambies en un lado se cambia en el otro.')}</p>
      ${aviso}
      <button class="boton" type="button" data-conectar-google ${ocupada ? 'disabled' : ''}>📅 ${t(ocupada ? 'Conectando…' : 'Conectar con Google Calendar')}</button>
      <p class="nota-pie">${t('Se abrirá una ventana de Google para que elijas tu cuenta y le des permiso para ver tus calendarios y apuntar tus tareas.')}</p>`;
  }
  const g = d.google;
  const calendarios = g.calendarios.map((c) => `
    <label class="campo-linea calendario-google">
      <input type="checkbox" data-calendario-google="${esc(c.id)}" ${c.usar ? 'checked' : ''}>
      <span class="punto" style="background:${esc(c.color)}"></span> ${esc(c.nombre)}
    </label>`).join('');
  return `
    <p class="texto-suave">${g.cuenta ? t('Conectada a {x}.', { x: `<strong>${esc(g.cuenta)}</strong>` }) : t('Conectada.')} ${t('Última lectura: {x}.', { x: haceCuanto(minutosDesdeGoogle(d)) })}</p>
    ${aviso}
    <label class="campo-linea">
      <input type="checkbox" data-enviar-tareas ${enviaTareas(d) ? 'checked' : ''}>
      ${t('Apuntar mis tareas con hora y mis eventos en Google Calendar')}
    </label>
    <fieldset class="calendarios-google">
      <legend class="campo-etiqueta">${t('Calendarios que se ven en la app')}</legend>
      ${calendarios || `<p class="vacio">${t('No hay calendarios.')}</p>`}
    </fieldset>
    <p class="nota-pie">${permisoLargo(d)
      ? t('Conectada para siempre: la app se pone al día sola cada pocos minutos, y lo que cambias se apunta solo. «Actualizar» lo trae al momento.')
      : GOOGLE_SERVIDOR
        ? t('Toca «Actualizar» una vez más y acepta en Google: así no volverá a pedirte permiso cada hora.')
        : t('Por seguridad, Google da el permiso para una hora: mientras dura, lo que cambias en la app se apunta solo. Después, toca «Actualizar» para traer lo nuevo y enviar lo pendiente.')}</p>
    <div class="ajuste-botones">
      <button class="boton" type="button" data-conectar-google ${ocupada ? 'disabled' : ''}>${t(ocupada ? 'Actualizando…' : 'Actualizar')}</button>
      <button class="boton boton--suave" type="button" data-desconectar-google>${t('Desconectar')}</button>
    </div>`;
}

export function htmlTarjetaGoogle() {
  if (!googleDisponible()) return '';
  return `
    <section class="tarjeta" id="tarjeta-google" aria-labelledby="titulo-google">
      <h2 class="tarjeta__titulo" id="titulo-google">${t('Google Calendar')}</h2>
      ${contenido()}
    </section>`;
}

export function conectarTarjetaGoogle(lienzo) {
  if (!googleDisponible()) return;
  mensaje = null;
  ocupada = false;
  prepararGoogle();
  const pintar = (enfocar) => {
    const tarjeta = lienzo.querySelector('#tarjeta-google');
    if (!tarjeta) return;
    tarjeta.outerHTML = htmlTarjetaGoogle();
    if (enfocar) lienzo.querySelector(enfocar)?.focus();
  };

  lienzo.addEventListener('click', async (e) => {
    if (e.target.closest('#tarjeta-google [data-conectar-google]')) {
      const primera = !googleConectado();
      ocupada = true;
      mensaje = null;
      const promesa = actualizarGoogle(); // la ventana de Google se abre aquí, con el toque
      pintar();
      const error = await promesa;
      ocupada = false;
      mensaje = error ? { tipo: 'error', texto: errorGoogle(error) }
        : { tipo: 'ok', texto: t(primera ? '¡Conectada! Tus eventos ya salen en la app y tus tareas con hora, en Google.' : 'Listo: la app y Google ya están al día.') };
      pintar('[data-conectar-google]');
      return;
    }
    if (e.target.closest('#tarjeta-google [data-desconectar-google]')) {
      if (!confirm(t('¿Desconectar Google Calendar? Dejarás de ver tus eventos en la app y tus tareas nuevas ya no irán a Google (las que ya están allí se quedan).'))) return;
      desconectarGoogle();
      mensaje = { tipo: 'ok', texto: t('Desconectada de Google Calendar.') };
      pintar('[data-conectar-google]');
    }
  });

  lienzo.addEventListener('change', (e) => {
    const envio = e.target.closest('#tarjeta-google [data-enviar-tareas]');
    if (envio) {
      enviarTareas(envio.checked);
      mensaje = { tipo: 'ok', texto: t(envio.checked
        ? 'Hecho. Toca «Actualizar» para apuntar tus tareas con hora en Google.'
        : 'Hecho. Toca «Actualizar» y las tareas que puso la app se quitarán de Google.') };
      pintar('[data-enviar-tareas]');
      return;
    }
    const c = e.target.closest('#tarjeta-google [data-calendario-google]');
    if (!c) return;
    usarCalendario(c.dataset.calendarioGoogle, c.checked);
    mensaje = { tipo: 'ok', texto: t('Hecho. Toca «Actualizar» para traer los eventos de ese calendario.') };
    pintar(`[data-calendario-google="${CSS.escape(c.dataset.calendarioGoogle)}"]`);
  });
}

// Línea pequeña para el Planner y Mi calendario: «📅 Google · hace 2 horas · Actualizar».
export function lineaGoogle() {
  const d = datos();
  if (!googleDisponible() || !googleConectado(d)) return '';
  if (sincronizando()) return `<p class="google-linea" data-linea-google>📅 ${t('Google Calendar')} · ${t('Actualizando…')}</p>`;
  const pendiente = !permisoVivo() && !permisoLargo(d) && hayPendientes(d);
  return `<p class="google-linea ${pendiente ? 'google-linea--pendiente' : ''}" data-linea-google>📅 ${t('Google Calendar')} · ${pendiente ? t('hay cambios sin enviar') : haceCuanto(minutosDesdeGoogle(d))}
    <button class="enlace-boton" type="button" data-actualizar-google>${t(pendiente ? 'Enviar' : 'Actualizar')}</button></p>`;
}

// Para las secciones con lineaGoogle(): al tocar «Actualizar», lee y vuelve a pintar.
export function conectarLineaGoogle(lienzo, pintar) {
  if (!googleDisponible()) return;
  prepararGoogle();
  // Mientras se envía solo, la línea dice «Actualizando…»; al acabar, se repinta la sección.
  const dejar = alCambiarGoogle(() => {
    if (!lienzo.isConnected) { dejar(); return; }
    // Si estás escribiendo, solo se cambia la línea (para no quitarte el campo).
    const escribiendo = lienzo.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (sincronizando() || escribiendo) { const l = lienzo.querySelector('[data-linea-google]'); if (l) l.outerHTML = lineaGoogle(); } else pintar();
  });
  lienzo.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-actualizar-google]');
    if (!b) return;
    b.disabled = true;
    b.textContent = t('Actualizando…');
    const error = await actualizarGoogle();
    pintar();
    if (error) alert(errorGoogle(error));
  });
}
