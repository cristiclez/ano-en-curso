// Tarjeta «Mi pareja» de Ajustes: generar o escribir un código,
// ver con quién estás enlazada y deshacer el enlace.
// Uso: htmlTarjetaPareja() dentro de la página y conectarTarjetaPareja(lienzo).

import { esc } from './ui.js';
import { t } from './i18n.js';
import { estadoCuenta, alCambiarCuenta } from './sync.js';
import {
  estadoPareja, alCambiarPareja, generarCodigo, usarCodigo, cancelarCodigo, desenlazar, codigoBonito,
} from './pareja.js';
import { idiomaComun, guardarIdiomaComun, alCambiarNosotros } from './nosotros.js';

// En qué idioma habláis entre vosotros (lo guardan los dos en el documento común).
export const IDIOMAS_COMUNES = [{ id: 'es' }, { id: 'el' }, { id: 'en' }, { id: 'otro' }];
export const nombreIdiomaComun = (id) => ({ es: 'Español', el: 'Ελληνικά', en: 'English' }[id] || t('Otro'));

function elegirIdiomaComun() {
  const comun = idiomaComun();
  return `
    <p class="campo-etiqueta">${t('Entre nosotros hablamos en…')}</p>
    <div class="filtros" role="group" aria-label="${t('Entre nosotros hablamos en…')}">
      ${IDIOMAS_COMUNES.map((x) => `<button class="filtro" type="button" data-idioma-comun="${x.id}" aria-pressed="${x.id === comun}">${nombreIdiomaComun(x.id)}</button>`).join('')}
    </div>`;
}

let mensaje = null; // { tipo: 'ok' | 'error', texto }
let ocupada = false;

const ERRORES = {
  'sin-nube': 'Para enlazaros, primero entra en tu cuenta (en «Mi cuenta y sincronización»).',
  vacio: 'Escribe el código que te ha dado tu pareja.',
  'no-existe': 'Ese código no existe. Revisa que esté bien escrito.',
  tuyo: 'Ese código es el tuyo: dáselo a tu pareja para que lo escriba en su app.',
  usado: 'Ese código ya se ha usado. Pide uno nuevo.',
  caducado: 'Ese código ha caducado. Pide uno nuevo.',
  error: 'No se ha podido conectar. Revisa tu internet e inténtalo de nuevo.',
};

const queSeComparte = () => `<p class="nota-pie">${t('Cada uno ve cuándo está ocupado el otro (trabajo, citas, tareas con hora, viajes), pero no qué es, salvo que lo actives tú en Nosotros. Vuestras tareas, hábitos y notas siguen siendo privados.')}</p>`;

function formularioCodigo() {
  return `
    <form class="ajuste-fila" data-accion="usar-codigo">
      <label class="campo-etiqueta" for="campo-codigo">${t('¿Tu pareja te ha dado un código?')}</label>
      <div class="ajuste-fila__control">
        <input class="campo campo--codigo" id="campo-codigo" name="codigo" maxlength="12" autocomplete="off"
          autocapitalize="characters" spellcheck="false" placeholder="ABCD-1234">
        <button class="boton" type="submit" ${ocupada ? 'disabled' : ''}>${t('Enlazar')}</button>
      </div>
    </form>`;
}

function cuerpo() {
  if (estadoCuenta().fase === 'sin-configurar') return `<p class="texto-suave">${t('Para enlazaros hace falta la sincronización con tu cuenta.')}</p>`;
  const p = estadoPareja();
  const nombre = esc(p.nombre || t('tu pareja'));
  const aviso = mensaje ? `<p class="aviso aviso--${mensaje.tipo}" role="status">${esc(mensaje.texto)}</p>` : '';

  if (p.fase === 'sin-nube') {
    return `<p class="texto-suave">${t('Enlaza tu app con la de tu pareja para ver cuándo estáis ocupados. Primero entra en tu cuenta (en «Mi cuenta y sincronización»).')}</p>`;
  }
  if (p.fase === 'libre') {
    return `
      <p class="texto-suave">${t('Enlaza tu app con la de tu pareja: en tu agenda verás cuándo está ocupado, y él o ella verá cuándo lo estás tú.')}</p>
      ${queSeComparte()}
      ${aviso}
      <div class="ajuste-botones">
        <button class="boton" type="button" data-generar-codigo ${ocupada ? 'disabled' : ''}>${t('Generar un código')}</button>
      </div>
      ${formularioCodigo()}`;
  }
  if (p.fase === 'codigo') {
    return `
      <p class="texto-suave">${t('Dale este código a tu pareja. En su app: Ajustes → Mi pareja → «¿Tu pareja te ha dado un código?».')}</p>
      <p class="codigo-pareja" aria-label="${t('Código')}">${codigoBonito(p.codigo)}</p>
      <p class="nota-pie">${t('Sirve una sola vez y caduca en 7 días. Cuando lo escriba, quedaréis enlazados solos.')}</p>
      ${aviso}
      <div class="ajuste-botones">
        <button class="boton boton--suave" type="button" data-cancelar-codigo>${t('Cancelar el código')}</button>
      </div>
      ${formularioCodigo()}`;
  }
  const quitar = `<button class="boton boton--suave" type="button" data-desenlazar>${t('Deshacer el enlace')}</button>`;
  if (p.fase === 'esperando') {
    return `
      ${estadoLinea('pendiente', t('Enlazando con {nombre}…', { nombre: `<strong>${nombre}</strong>` }))}
      <p class="texto-suave">${t('Falta que {nombre} abra la app para terminar. En cuanto lo haga, verás su horario en tu agenda.', { nombre })}</p>
      ${aviso}
      <div class="ajuste-botones">${quitar}</div>`;
  }
  if (p.fase === 'sin-acceso') {
    return `
      ${estadoLinea('pendiente', t('{nombre} ya no comparte su horario contigo.', { nombre: `<strong>${nombre}</strong>` }))}
      <p class="texto-suave">${t('Puede que haya deshecho el enlace. Si queréis volver a enlazaros, quita este y generad un código nuevo.')}</p>
      ${aviso}
      <div class="ajuste-botones">${quitar}</div>`;
  }
  return `
    ${estadoLinea('ok', t('Enlazada con {nombre}', { nombre: `<strong>${nombre}</strong>` }))}
    <p class="texto-suave">${t('En tu agenda verás cuándo está ocupado {nombre}, y {nombre} verá cuándo lo estás tú, durante las próximas seis semanas.', { nombre })}</p>
    ${queSeComparte()}
    ${elegirIdiomaComun()}
    ${aviso}
    <div class="ajuste-botones">${quitar}</div>`;
}

const estadoLinea = (color, texto) => `<p class="estado-cuenta"><span class="punto punto--${color}" aria-hidden="true"></span> ${texto}</p>`;

export function htmlTarjetaPareja() {
  return `
    <section class="tarjeta" id="tarjeta-pareja">
      <h2 class="tarjeta__titulo">${t('Mi pareja')}</h2>
      ${cuerpo()}
    </section>`;
}

export function conectarTarjetaPareja(lienzo) {
  mensaje = null;
  ocupada = false;
  const pintar = (enfocar) => {
    const tarjeta = lienzo.querySelector('#tarjeta-pareja');
    if (!tarjeta) return;
    const escrito = tarjeta.querySelector('#campo-codigo')?.value;
    const conFoco = tarjeta.contains(document.activeElement) && document.activeElement.id === 'campo-codigo';
    tarjeta.outerHTML = htmlTarjetaPareja();
    const campo = lienzo.querySelector('#campo-codigo');
    if (campo && escrito) campo.value = escrito;
    if (enfocar) lienzo.querySelector(enfocar)?.focus();
    else if (conFoco) campo?.focus();
  };
  const avisar = (tipo, texto, enfocar) => { mensaje = { tipo, texto }; pintar(enfocar); };

  const dejar1 = alCambiarPareja(() => { if (!lienzo.isConnected) { dejar1(); return; } pintar(); });
  const dejar2 = alCambiarCuenta(() => { if (!lienzo.isConnected) { dejar2(); return; } pintar(); });
  const dejar3 = alCambiarNosotros(() => { if (!lienzo.isConnected) { dejar3(); return; } pintar(); });

  lienzo.addEventListener('submit', async (e) => {
    if (e.target.dataset.accion !== 'usar-codigo') return;
    e.preventDefault();
    ocupada = true;
    pintar();
    const error = await usarCodigo(e.target.codigo.value);
    ocupada = false;
    if (error) avisar('error', t(ERRORES[error]), '#campo-codigo');
    else avisar('ok', t('¡Enlazados! En cuanto tu pareja abra la app, veréis vuestros horarios.'));
  });

  lienzo.addEventListener('click', async (e) => {
    const comun = e.target.closest('#tarjeta-pareja [data-idioma-comun]');
    if (comun) {
      const error = await guardarIdiomaComun(comun.dataset.idiomaComun);
      if (error) avisar('error', t(ERRORES[error] || ERRORES.error));
      else { mensaje = null; pintar(`[data-idioma-comun="${comun.dataset.idiomaComun}"]`); }
      return;
    }
    if (e.target.closest('[data-generar-codigo]')) {
      ocupada = true;
      pintar();
      const error = await generarCodigo();
      ocupada = false;
      if (error) avisar('error', t(ERRORES[error]));
      else { mensaje = null; pintar(); }
      return;
    }
    if (e.target.closest('[data-cancelar-codigo]')) {
      mensaje = null;
      await cancelarCodigo();
      pintar('[data-generar-codigo]');
      return;
    }
    if (e.target.closest('[data-desenlazar]')) {
      const nombre = estadoPareja().nombre || t('tu pareja');
      if (!confirm(t('¿Deshacer el enlace con {nombre}? Dejaréis de ver el horario del otro.', { nombre }))) return;
      desenlazar();
      avisar('ok', t('Enlace deshecho.'));
    }
  });
}
