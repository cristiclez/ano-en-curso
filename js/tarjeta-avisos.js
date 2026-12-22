// Tarjeta «Avisos» de Ajustes: encenderlos en este dispositivo, elegir cuáles y probar. La lógica está en js/avisos.js.

import { esc } from './ui.js';
import { t } from './i18n.js';
import { estadoCuenta, alCambiarCuenta } from './sync.js';
import { nombrePareja } from './pareja.js';
import { hayNosotros } from './nosotros.js';
import { GOOGLE_SERVIDOR } from './google-config.js';
import { googleConectado, enviaTareas } from './google.js';
import {
  avisosPosibles, avisosAqui, avisosBloqueados, ajustesAvisos, encenderAvisos, apagarAvisos, probarAviso, cambiarAvisos, POR_DEFECTO,
} from './avisos.js';

let mensaje = null;
let ocupada = false;

const errorAvisos = (codigo) => ({
  'sin-permiso': t('No has dado permiso para los avisos. Toca otra vez y elige «Permitir».'),
  'sin-sesion': t('Para tener avisos, primero entra en tu cuenta (en «Mi cuenta y sincronización»).'),
  'sin-avisos': t('El servidor aún no está preparado para mandar avisos.'),
  'no-existe': t('El servidor aún no está preparado para mandar avisos.'),
  'sin-red': t('No hay conexión con el servidor de la app. Revisa tu internet y prueba otra vez.'),
  'sin-alta': t('Este dispositivo ya no estaba apuntado. Apaga los avisos y enciéndelos otra vez.'),
}[codigo] || t('No se han podido preparar los avisos. Prueba otra vez en un rato.'));

function contenido() {
  const aviso = mensaje ? `<p class="aviso aviso--${mensaje.tipo}" role="status">${esc(mensaje.texto)}</p>` : '';
  const intro = `<p class="texto-suave">${t('Tu móvil te avisa aunque la app esté cerrada: antes de cada cosa con hora, por la mañana y por la noche.')}</p>`;
  if (!avisosPosibles()) return `${intro}<p class="nota-pie">${t('Este navegador no admite avisos. En un iPhone, añade antes la app a la pantalla de inicio y ábrela desde ahí.')}</p>`;
  if (estadoCuenta().fase !== 'dentro') return `${intro}${aviso}<p class="nota-pie">${errorAvisos('sin-sesion')}</p>`;
  if (!avisosAqui()) {
    return `${intro}${aviso}
      ${avisosBloqueados() ? `<p class="aviso aviso--error">${t('Los avisos están bloqueados para esta app. En el móvil: mantén pulsado el icono de la app → Información → Notificaciones → Permitir.')}</p>`
        : `<button class="boton" type="button" data-avisos-encender ${ocupada ? 'disabled' : ''}>🔔 ${ocupada ? t('Preparando…') : t('Encender los avisos aquí')}</button>`}
      <p class="nota-pie">${t('Se enciende en cada dispositivo por separado.')}</p>`;
  }
  const a = ajustesAvisos();
  const hora = (clave, texto) => `
    <div class="aviso-fila">
      <label class="campo-linea"><input type="checkbox" data-aviso-si="${clave}" ${a[clave] ? 'checked' : ''}> ${texto}</label>
      ${a[clave] ? `<input class="campo campo--mini" type="time" value="${a[clave]}" data-aviso-hora="${clave}" aria-label="${texto}">` : ''}
    </div>`;
  const opciones = [
    [0, t('a la hora')], [5, t('{n} min antes', { n: 5 })], [10, t('{n} min antes', { n: 10 })],
    [15, t('{n} min antes', { n: 15 })], [30, t('{n} min antes', { n: 30 })], [60, t('1 hora antes')],
  ];
  return `
    <p class="estado-cuenta"><span class="punto punto--ok" aria-hidden="true"></span> ${t('Encendidos en este dispositivo.')}</p>
    ${aviso}
    <div class="aviso-fila">
      <label class="campo-linea"><input type="checkbox" data-aviso-si="antes" ${a.antes !== null ? 'checked' : ''}> ${t('Tareas, eventos y planes con hora')}</label>
      ${a.antes !== null ? `<select class="campo campo--mini" data-aviso-antes aria-label="${t('Cuánto antes')}">${opciones.map(([n, x]) => `<option value="${n}" ${n === a.antes ? 'selected' : ''}>${x}</option>`).join('')}</select>` : ''}
    </div>
    ${hora('manana', t('Resumen de la mañana'))}
    ${hora('noche', t('Por la noche, si queda algo por marcar'))}
    ${hayNosotros() ? `<div class="aviso-fila"><label class="campo-linea"><input type="checkbox" data-aviso-si="pareja" ${a.pareja ? 'checked' : ''}> ${t('Lo que hace {nombre}: planes, notas, frases y respuestas', { nombre: esc(nombrePareja() || t('tu pareja')) })}</label></div>` : ''}
    ${googleConectado() && enviaTareas() && a.antes !== null ? `<p class="nota-pie">${t('Google Calendar también avisa de tus tareas con hora: si te salen dos avisos, quita uno de los dos.')}</p>` : ''}
    <div class="ajuste-botones">
      <button class="boton boton--suave" type="button" data-avisos-probar ${ocupada ? 'disabled' : ''}>${t('Mandarme uno de prueba')}</button>
      <button class="boton boton--suave" type="button" data-avisos-apagar ${ocupada ? 'disabled' : ''}>${t('Apagarlos aquí')}</button>
    </div>
    <p class="nota-pie">${t('Si pasas más de dos semanas sin abrir la app, los avisos se paran hasta que vuelvas a abrirla.')}</p>`;
}

export function htmlTarjetaAvisos() {
  if (!GOOGLE_SERVIDOR) return '';
  return `
    <section class="tarjeta" id="tarjeta-avisos" aria-labelledby="titulo-avisos">
      <h2 class="tarjeta__titulo" id="titulo-avisos">${t('Avisos')}</h2>
      ${contenido()}
    </section>`;
}

export function conectarTarjetaAvisos(lienzo) {
  if (!GOOGLE_SERVIDOR) return;
  mensaje = null;
  ocupada = false;
  const pintar = (enfocar) => {
    const tarjeta = lienzo.querySelector('#tarjeta-avisos');
    if (!tarjeta) return;
    tarjeta.outerHTML = htmlTarjetaAvisos();
    if (enfocar) lienzo.querySelector(enfocar)?.focus();
  };
  const dejar = alCambiarCuenta(() => { if (lienzo.isConnected) pintar(); else dejar(); });

  const hacer = async (fn, ok, enfocar) => {
    ocupada = true;
    mensaje = null;
    const promesa = fn(); // la pregunta del navegador sale aquí, con el toque
    pintar();
    const error = await promesa;
    ocupada = false;
    mensaje = error ? { tipo: 'error', texto: errorAvisos(error) } : { tipo: 'ok', texto: ok };
    pintar(enfocar);
  };

  lienzo.addEventListener('click', (e) => {
    if (e.target.closest('[data-avisos-encender]')) hacer(encenderAvisos, t('¡Encendidos! Mándate uno de prueba para verlo.'), '[data-avisos-probar]');
    else if (e.target.closest('[data-avisos-probar]')) hacer(probarAviso, t('Enviado: te llegará en unos segundos.'), '[data-avisos-probar]');
    else if (e.target.closest('[data-avisos-apagar]')) hacer(apagarAvisos, t('Avisos apagados en este dispositivo.'), '[data-avisos-encender]');
  });

  lienzo.addEventListener('change', (e) => {
    const x = e.target.dataset;
    if (x.avisoSi) {
      const apagado = { antes: null, manana: '', noche: '', pareja: false }[x.avisoSi];
      cambiarAvisos({ [x.avisoSi]: e.target.checked ? POR_DEFECTO[x.avisoSi] : apagado });
      pintar(`[data-aviso-si="${x.avisoSi}"]`);
    } else if (x.avisoHora && e.target.value) cambiarAvisos({ [x.avisoHora]: e.target.value });
    else if (x.avisoAntes !== undefined) cambiarAvisos({ antes: Number(e.target.value) });
  });
}
