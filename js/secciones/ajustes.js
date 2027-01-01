// AJUSTES · tu nombre, copia de seguridad (descargar y recuperar),
// la cuenta para sincronizar (llega en la fase final) y empezar de cero.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar, reemplazar } from '../store.js';
import { hoyISO } from '../fechas.js';
import { anioPlan } from '../anio.js';
import { LENGUAS_MATERNAS } from '../perfil.js';
import { TEMAS, temaElegido, elegirTema } from '../tema.js';
import { estadoCuenta, alCambiarCuenta, entrar, crearCuenta, recordarClave, salir } from '../sync.js';
import { htmlTarjetaPareja, conectarTarjetaPareja } from '../tarjeta-pareja.js';
import { htmlTarjetaGoogle, conectarTarjetaGoogle } from '../tarjeta-google.js';
import { htmlTarjetaAvisos, conectarTarjetaAvisos } from '../tarjeta-avisos.js';
import { htmlVivo, conectarVivo } from '../tarjeta-vivo.js';
import { apagarAvisos } from '../avisos.js';
import { copias, copiaAntes, borrarCopias } from '../copias.js';
import {
  t, tn, IDIOMAS, idioma, locale,
} from '../i18n.js';

const CLAVES = ['perfil', 'tareas', 'habitos', 'registrosHabitos', 'objetivos', 'intenciones', 'areas', 'bingo', 'bingos', 'anioPlan', 'horario', 'repetidas', 'revisiones', 'juegos', 'dinero', 'notas', 'google', 'listas', 'sinDia', 'cantidadesHabitos', 'descansosHabitos', 'animos', 'rutinas', 'rutinasHechas', 'focos', 'repasos', 'aprender', 'avisos'];
let aviso = null; // { tipo: 'ok' | 'error', texto }
let errorCuenta = '';
let ocupada = false; // mientras se habla con Firebase

const estado = (color, texto) =>
  `<p class="estado-cuenta"><span class="punto punto--${color}" aria-hidden="true"></span> ${texto}</p>`;

function htmlCuenta() {
  const c = estadoCuenta();
  const error = errorCuenta || c.error;
  const avisoError = error ? `<p class="aviso aviso--error" role="alert">${esc(error)}</p>` : '';

  if (c.fase === 'sin-configurar') {
    return `${estado('pendiente', t('Ahora tus datos se guardan solo en este navegador.'))}
      <p class="texto-suave">${t('Muy pronto podrás entrar con tu usuario y contraseña para tener lo mismo en el portátil y en el móvil. Mientras tanto, descarga de vez en cuando una copia de seguridad.')}</p>`;
  }
  if (c.fase === 'cargando') return estado('pendiente', t('Conectando…'));
  if (c.fase === 'sin-conexion') {
    return `${estado('pendiente', t('Sin conexión.'))}
      <p class="texto-suave">${t('Tus cambios se guardan en este dispositivo. Cuando vuelvas a tener internet, abre la app y se sincronizarán.')}</p>`;
  }
  if (c.fase === 'dentro') {
    const hora = c.ultima ? c.ultima.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : null;
    return `${estado('ok', t('Conectada como {email}', { email: `<strong>${esc(c.email)}</strong>` }))}
      <p class="texto-suave">${hora ? t('Última sincronización: {hora}.', { hora }) : t('Sincronizando…')}
        ${t('Usa esta misma cuenta en el portátil y en el móvil y verás lo mismo en los dos.')}</p>
      ${avisoError}
      <div class="ajuste-botones"><button class="boton boton--suave" type="button" data-salir ${ocupada ? 'disabled' : ''}>${t('Cerrar sesión')}</button></div>`;
  }
  // fase 'fuera'
  return `${estado('pendiente', t('Sin conectar: tus datos están solo en este dispositivo.'))}
    <form class="form-cuenta" data-accion="cuenta" novalidate>
      <label class="campo-etiqueta" for="cuenta-email">${t('Email')}</label>
      <input class="campo" id="cuenta-email" name="email" type="email" autocomplete="username" required>
      <label class="campo-etiqueta" for="cuenta-clave">${t('Contraseña')}</label>
      <input class="campo" id="cuenta-clave" name="clave" type="password" autocomplete="current-password" minlength="6" required>
      ${avisoError}
      <div class="ajuste-botones">
        <button class="boton" type="submit" value="entrar" ${ocupada ? 'disabled' : ''}>${t('Entrar')}</button>
        <button class="boton boton--suave" type="submit" value="crear" ${ocupada ? 'disabled' : ''}>${t('Crear mi cuenta')}</button>
        <button class="enlace-boton" type="submit" value="recordar" ${ocupada ? 'disabled' : ''}>${t('He olvidado mi contraseña')}</button>
      </div>
      <p class="nota-pie">${t('La primera vez, pulsa «Crear mi cuenta» (la contraseña, de al menos 6 caracteres). En el otro dispositivo, «Entrar» con los mismos datos.')}</p>
    </form>`;
}

function resumenDatos(d) {
  const tareas = Object.values(d.tareas).reduce((s, l) => s + l.length, 0);
  const casillas = d.bingo?.casillas || [];
  const bingo = casillas.filter((c) => c?.texto?.trim()).length;
  return [
    tn(tareas, '{n} tarea', '{n} tareas'),
    tn(d.habitos.length, '{n} hábito', '{n} hábitos'),
    tn(d.objetivos.length, '{n} objetivo', '{n} objetivos'),
    t('{n}/{total} casillas de bingo', { n: bingo, total: casillas.length || 9 }),
  ].join(' · ');
}

function html() {
  const d = datos();
  return `
    ${cabecera({ etiqueta: 'Ajustes', titulo: 'A tu *manera*' })}

    ${aviso ? `<p class="aviso aviso--${aviso.tipo}" role="status">${esc(aviso.texto)}</p>` : ''}

    <div class="ajustes">
      <section class="tarjeta">
        <h2 class="tarjeta__titulo">${t('Sobre ti')}</h2>
        <form class="ficha-form" data-accion="nombre">
          <label class="campo-etiqueta" for="ajuste-nombre">${t('¿Cómo quieres que te llame?')}</label>
          <input class="campo" id="ajuste-nombre" name="nombre" maxlength="40" autocomplete="given-name"
            value="${esc(d.perfil.nombre)}" placeholder="${t('Tu nombre')}">
          <label class="campo-etiqueta" for="ajuste-cumple">${t('Tu cumpleaños')}</label>
          <input class="campo campo--fecha" id="ajuste-cumple" name="cumple" type="date" value="${esc(d.perfil.cumple || '')}" autocomplete="bday">
          <fieldset class="ficha-form__grupo">
            <legend class="campo-etiqueta">${t('Ahora mismo…')}</legend>
            <label class="campo-linea"><input type="checkbox" name="trabaja" ${d.perfil.trabaja ? 'checked' : ''}> ${t('Trabajo')}</label>
            <label class="campo-linea"><input type="checkbox" name="estudia" ${d.perfil.estudia ? 'checked' : ''}> ${t('Estudio')}</label>
          </fieldset>
          <label class="campo-etiqueta" for="ajuste-lengua">${t('Tu lengua materna')}</label>
          <select class="campo campo--corto" id="ajuste-lengua" name="lengua">
            <option value="">—</option>
            ${LENGUAS_MATERNAS.map((l) => `<option value="${l.id}" ${l.id === d.perfil.lengua ? 'selected' : ''}>${l.nombre}</option>`).join('')}
          </select>
          <button class="boton" type="submit">${t('Guardar')}</button>
          <p class="nota-pie">${t('Tu nombre sale en el saludo de Inicio. Si tienes pareja enlazada, verá esta ficha en Nosotros y vuestros cumpleaños saldrán como fechas especiales.')}</p>
          ${(d.perfil.trabaja || d.perfil.estudia) && !(d.horario?.bloques || []).length
            ? `<p class="aviso aviso--ok">${t('¿Añades tus horas de trabajo o clases en <a href="#/horario">Mi horario</a>? Así el organizador no te pondrá tareas encima.')}</p>` : ''}
        </form>
      </section>

      <section class="tarjeta">
        <h2 class="tarjeta__titulo">${t('Dónde vivo y mis festivos')}</h2>
        ${htmlVivo()}
      </section>

      <section class="tarjeta">
        <h2 class="tarjeta__titulo" id="titulo-idioma">${t('Idioma')}</h2>
        <div class="filtros" role="group" aria-labelledby="titulo-idioma">
          ${IDIOMAS.map((i) => `<button class="filtro" type="button" data-idioma="${i.id}" lang="${i.id}" aria-pressed="${i.id === idioma()}">${i.nombre}</button>`).join('')}
        </div>
        <p class="nota-pie">${t('Lo que escribes tú (tareas, objetivos, notas…) se queda como lo escribiste. El idioma se guarda en tu cuenta.')}</p>
      </section>

      <section class="tarjeta">
        <h2 class="tarjeta__titulo" id="titulo-apariencia">${t('Apariencia')}</h2>
        <div class="filtros" role="group" aria-labelledby="titulo-apariencia">
          ${TEMAS.map((x) => `<button class="filtro" type="button" data-elegir-tema="${x.id}" aria-pressed="${x.id === temaElegido()}">${t(x.nombre)}</button>`).join('')}
        </div>
        <p class="nota-pie">${t('Automático sigue a tu móvil o tu ordenador: si ellos se ponen oscuros por la noche, la app también. Se elige en cada dispositivo por separado.')}</p>
      </section>

      <section class="tarjeta" id="tarjeta-cuenta">
        <h2 class="tarjeta__titulo">${t('Mi cuenta y sincronización')}</h2>
        ${htmlCuenta()}
      </section>

      ${htmlTarjetaPareja()}

      ${htmlTarjetaAvisos()}

      ${htmlTarjetaGoogle()}

      <section class="tarjeta">
        <h2 class="tarjeta__titulo">${t('Copia de seguridad')}</h2>
        <p class="texto-suave">${t('Ahora tienes: {x}.', { x: resumenDatos(d) })}</p>
        <div class="ajuste-botones">
          <button class="boton" type="button" data-descargar>${t('Descargar copia')}</button>
          <label class="boton boton--suave boton-archivo">
            ${t('Recuperar una copia')}
            <input type="file" accept=".json,application/json" data-recuperar class="sr-only">
          </label>
        </div>
        <p class="nota-pie">${t('La copia es un archivo que se guarda en tu carpeta de Descargas. Al recuperarla, sustituye lo que hay ahora.')}</p>
        <div id="copias-auto"></div>
      </section>

      <section class="tarjeta tarjeta--peligro">
        <h2 class="tarjeta__titulo">${t('Empezar de cero')}</h2>
        <p class="texto-suave">${t('Borra todo lo tuyo de este dispositivo y de tu cuenta. Justo antes se guarda una copia aquí, por si te arrepientes.')}</p>
        <button class="boton boton--peligro" type="button" data-borrar-todo>${t('Borrar todos mis datos')}</button>
      </section>
    </div>

    <p class="pie-app">${t('Año <em>en curso</em> · hecho a medida para tu {anio}', { anio: anioPlan(d) })}</p>`;
}

// ---------- Copia de seguridad ----------

function descargarCopia() {
  const contenido = JSON.stringify({ app: 'ano-en-curso', version: 1, fecha: hoyISO(), datos: datos() }, null, 2);
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
  enlace.download = `ano-en-curso-copia-${hoyISO()}.json`;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}

// Comprueba que el archivo es una copia de esta app y devuelve sus datos.
export function leerCopia(texto) {
  let archivo;
  try { archivo = JSON.parse(texto); } catch { return null; }
  const d = archivo?.app === 'ano-en-curso' ? archivo.datos : null;
  if (!d || typeof d !== 'object' || !Object.keys(d).some((k) => CLAVES.includes(k))) return null;
  return Object.fromEntries(Object.entries(d).filter(([k]) => CLAVES.includes(k)));
}

// Pone los datos de una copia. El enlace con la pareja y Google se quedan como están ahora.
async function recuperar(nuevos) {
  await copiaAntes();
  const { pareja, google } = datos();
  reemplazar({ ...nuevos, pareja, ...(google ? { google } : {}) });
}

// Las copias que la app guarda sola (js/copias.js).
let guardadas = [];
let copiasAbiertas = false;
function htmlCopias() {
  if (!guardadas.length) return `<p class="nota-pie">${t('Además, la app guarda sola una copia al día en este dispositivo.')}</p>`;
  return `<details class="copias" ${copiasAbiertas ? 'open' : ''}>
    <summary>${t('Copias automáticas')} · ${guardadas.length}</summary>
    <p class="nota-pie">${t('La app guarda sola una copia al día en este dispositivo, las 14 últimas, y otra antes de cambiar todos tus datos.')}</p>
    <ul>${guardadas.map((c) => `<li>
      <span><strong>${esc(new Date(c.cuando).toLocaleString(locale(), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))}</strong>
        <small>${c.motivo === 'antes' ? `${t('Antes de cambiarlo todo')} · ` : ''}${resumenDatos(c.datos)}</small></span>
      <button class="boton boton--suave" type="button" data-copia="${esc(c.id)}">${t('Recuperar')}</button></li>`).join('')}</ul>
    <button class="enlace-boton" type="button" data-borrar-copias>${t('Borrar estas copias')}</button>
  </details>`;
}

export default {
  render(lienzo) {
    const pintarCopias = async () => {
      guardadas = (await copias()).flatMap((c) => {
        try { return [{ ...c, datos: { tareas: {}, habitos: [], objetivos: [], ...JSON.parse(c.json) } }]; } catch { return []; }
      });
      const sitio = lienzo.querySelector('#copias-auto');
      if (sitio) sitio.innerHTML = htmlCopias();
    };
    lienzo.addEventListener('toggle', (e) => { if (e.target.matches('.copias')) copiasAbiertas = e.target.open; }, true);
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      pintarCopias();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };
    const avisar = (tipo, texto, enfocar) => { aviso = { tipo, texto }; pintar(enfocar); };

    // Solo se redibuja la tarjeta de la cuenta (así no se pierde lo que escribes en otras).
    const pintarCuenta = (enfocar) => {
      const tarjeta = lienzo.querySelector('#tarjeta-cuenta');
      if (!tarjeta) return;
      const email = tarjeta.querySelector('#cuenta-email')?.value;
      tarjeta.innerHTML = `<h2 class="tarjeta__titulo">${t('Mi cuenta y sincronización')}</h2>${htmlCuenta()}`;
      const campoEmail = tarjeta.querySelector('#cuenta-email');
      if (campoEmail && email) campoEmail.value = email;
      if (enfocar) tarjeta.querySelector(enfocar)?.focus();
    };
    conectarVivo(lienzo);
    conectarTarjetaPareja(lienzo);
    conectarTarjetaGoogle(lienzo);
    conectarTarjetaAvisos(lienzo);
    const dejar = alCambiarCuenta(() => {
      if (!lienzo.isConnected) { dejar(); return; } // ya no estás en Ajustes
      pintarCuenta();
    });

    lienzo.addEventListener('submit', async (e) => {
      if (e.target.dataset.accion === 'cuenta') {
        e.preventDefault();
        const accion = e.submitter?.value || 'entrar';
        const email = e.target.email.value.trim();
        const clave = e.target.clave.value;
        if (!email) { errorCuenta = t('Escribe tu email.'); pintarCuenta('#cuenta-email'); return; }

        ocupada = true;
        errorCuenta = '';
        pintarCuenta();
        let error;
        if (accion === 'recordar') error = await recordarClave(email);
        else if (accion === 'crear') error = await crearCuenta(email, clave);
        else error = await entrar(email, clave);
        ocupada = false;
        errorCuenta = error || '';
        if (!error && accion === 'recordar') {
          avisar('ok', t('Te he enviado un email a {email} para cambiar la contraseña. Mira también en spam.', { email }));
          return;
        }
        if (!error) aviso = { tipo: 'ok', texto: t(accion === 'crear' ? '¡Cuenta creada! Tus datos ya se sincronizan.' : '¡Hola de nuevo! Ya estás conectada.') };
        if (lienzo.isConnected) pintar(error ? '#cuenta-clave' : null);
        return;
      }

      if (e.target.dataset.accion !== 'nombre') return;
      e.preventDefault();
      const f = e.target;
      const nombre = f.nombre.value.trim();
      cambiar((d) => {
        d.perfil.nombre = nombre;
        d.perfil.cumple = f.cumple.value || '';
        d.perfil.trabaja = f.trabaja.checked;
        d.perfil.estudia = f.estudia.checked;
        d.perfil.lengua = f.lengua.value;
      });
      avisar('ok', nombre ? t('¡Guardado, {nombre}!', { nombre }) : t('Guardado.'), '#ajuste-nombre');
    });

    lienzo.addEventListener('click', async (e) => {
      const botonIdioma = e.target.closest('[data-idioma]');
      if (botonIdioma) {
        const id = botonIdioma.dataset.idioma;
        // Al cambiar, app.js vuelve a dibujar el menú y esta sección en el idioma nuevo.
        aviso = null;
        cambiar((d) => { d.perfil.idioma = id; });
        pintar(`[data-idioma="${id}"]`);
        return;
      }
      const tema = e.target.closest('[data-elegir-tema]');
      if (tema) {
        elegirTema(tema.dataset.elegirTema);
        aviso = null;
        pintar(`[data-elegir-tema="${tema.dataset.elegirTema}"]`);
        return;
      }
      if (e.target.closest('[data-salir]')) {
        if (!confirm(t('¿Cerrar sesión? Tus datos se quedan en este dispositivo, pero dejarán de sincronizarse.'))) return;
        await apagarAvisos(); // sin la cuenta, este dispositivo deja de recibir los avisos
        await salir();
        avisar('ok', t('Sesión cerrada.'));
        return;
      }
      if (e.target.closest('[data-descargar]')) {
        descargarCopia();
        avisar('ok', t('Copia descargada. Guárdala en un sitio seguro.'), '[data-descargar]');
        return;
      }
      const deCopia = e.target.closest('[data-copia]');
      if (deCopia) {
        const c = guardadas.find((x) => x.id === deCopia.dataset.copia);
        if (!c || !confirm(t('Vas a sustituir tus datos actuales por los de la copia. ¿Seguimos?'))) return;
        await recuperar(Object.fromEntries(Object.entries(c.datos).filter(([k]) => CLAVES.includes(k))));
        avisar('ok', t('Copia recuperada. Ya tienes tus datos de vuelta.'));
        window.scrollTo(0, 0);
        return;
      }
      if (e.target.closest('[data-borrar-copias]')) {
        if (!confirm(t('¿Borrar las copias automáticas de este dispositivo? Tus datos de ahora no se tocan.'))) return;
        await borrarCopias();
        copiasAbiertas = false;
        pintarCopias();
        return;
      }
      if (e.target.closest('[data-borrar-todo]')) {
        if (!confirm(t('¿Seguro que quieres borrar TODOS tus datos, aquí y en tu cuenta?'))) return;
        if (!(await copiaAntes()) && !confirm(t('No he podido guardar la copia de ahora. ¿Seguimos igualmente?'))) return;
        reemplazar();
        avisar('ok', t('Listo: empiezas de cero.'));
      }
    });

    lienzo.addEventListener('change', async (e) => {
      if (!e.target.hasAttribute('data-recuperar')) return;
      const archivo = e.target.files[0];
      if (!archivo) return;
      const nuevos = leerCopia(await archivo.text());
      if (!nuevos) {
        avisar('error', t('Ese archivo no es una copia de Año en curso.'));
        return;
      }
      if (!confirm(t('Vas a sustituir tus datos actuales por los de la copia. ¿Seguimos?'))) {
        e.target.value = '';
        return;
      }
      await recuperar(nuevos);
      avisar('ok', t('Copia recuperada. Ya tienes tus datos de vuelta.'));
    });

    aviso = null;
    errorCuenta = '';
    pintar();
  },
};
