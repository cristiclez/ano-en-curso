// AJUSTES · tu nombre, copia de seguridad (descargar y recuperar),
// la cuenta para sincronizar (llega en la fase final) y empezar de cero.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar, reemplazar } from '../store.js';
import { hoyISO } from '../fechas.js';
import { TEMAS, temaElegido, elegirTema } from '../tema.js';
import { estadoCuenta, alCambiarCuenta, entrar, crearCuenta, recordarClave, salir } from '../sync.js';

const CLAVES = ['perfil', 'tareas', 'habitos', 'registrosHabitos', 'objetivos', 'intenciones', 'areas', 'bingo', 'horario', 'repetidas', 'revisiones'];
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
    return `${estado('pendiente', 'Ahora tus datos se guardan solo en este navegador.')}
      <p class="texto-suave">Muy pronto podrás entrar con tu usuario y contraseña para tener lo mismo en el portátil y en el móvil.
        Mientras tanto, descarga de vez en cuando una copia de seguridad.</p>`;
  }
  if (c.fase === 'cargando') return estado('pendiente', 'Conectando…');
  if (c.fase === 'sin-conexion') {
    return `${estado('pendiente', 'Sin conexión.')}
      <p class="texto-suave">Tus cambios se guardan en este dispositivo. Cuando vuelvas a tener internet, abre la app y se sincronizarán.</p>`;
  }
  if (c.fase === 'dentro') {
    const hora = c.ultima ? c.ultima.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : null;
    return `${estado('ok', `Conectada como <strong>${esc(c.email)}</strong>`)}
      <p class="texto-suave">${hora ? `Última sincronización: ${hora}.` : 'Sincronizando…'}
        Usa esta misma cuenta en el portátil y en el móvil y verás lo mismo en los dos.</p>
      ${avisoError}
      <div class="ajuste-botones"><button class="boton boton--suave" type="button" data-salir ${ocupada ? 'disabled' : ''}>Cerrar sesión</button></div>`;
  }
  // fase 'fuera'
  return `${estado('pendiente', 'Sin conectar: tus datos están solo en este dispositivo.')}
    <form class="form-cuenta" data-accion="cuenta" novalidate>
      <label class="campo-etiqueta" for="cuenta-email">Email</label>
      <input class="campo" id="cuenta-email" name="email" type="email" autocomplete="username" required>
      <label class="campo-etiqueta" for="cuenta-clave">Contraseña</label>
      <input class="campo" id="cuenta-clave" name="clave" type="password" autocomplete="current-password" minlength="6" required>
      ${avisoError}
      <div class="ajuste-botones">
        <button class="boton" type="submit" value="entrar" ${ocupada ? 'disabled' : ''}>Entrar</button>
        <button class="boton boton--suave" type="submit" value="crear" ${ocupada ? 'disabled' : ''}>Crear mi cuenta</button>
        <button class="enlace-boton" type="submit" value="recordar" ${ocupada ? 'disabled' : ''}>He olvidado mi contraseña</button>
      </div>
      <p class="nota-pie">La primera vez, pulsa «Crear mi cuenta» (la contraseña, de al menos 6 caracteres). En el otro dispositivo, «Entrar» con los mismos datos.</p>
    </form>`;
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function resumenDatos(d) {
  const tareas = Object.values(d.tareas).reduce((s, l) => s + l.length, 0);
  const bingo = d.bingo.casillas.filter((c) => c.texto.trim()).length;
  return [
    plural(tareas, 'tarea', 'tareas'),
    plural(d.habitos.length, 'hábito', 'hábitos'),
    plural(d.objetivos.length, 'objetivo', 'objetivos'),
    `${bingo}/25 casillas de bingo`,
  ].join(' · ');
}

function html() {
  const d = datos();
  return `
    ${cabecera({ etiqueta: 'Ajustes', titulo: 'A tu *manera*' })}

    ${aviso ? `<p class="aviso aviso--${aviso.tipo}" role="status">${esc(aviso.texto)}</p>` : ''}

    <div class="ajustes">
      <section class="tarjeta">
        <h2 class="tarjeta__titulo">Sobre ti</h2>
        <form class="ajuste-fila" data-accion="nombre">
          <label class="campo-etiqueta" for="ajuste-nombre">¿Cómo quieres que te llame?</label>
          <div class="ajuste-fila__control">
            <input class="campo" id="ajuste-nombre" name="nombre" maxlength="40" autocomplete="given-name"
              value="${esc(d.perfil.nombre)}" placeholder="Tu nombre">
            <button class="boton" type="submit">Guardar</button>
          </div>
          <p class="nota-pie">Sale en el saludo de Inicio y abajo en el menú.</p>
        </form>
      </section>

      <section class="tarjeta">
        <h2 class="tarjeta__titulo" id="titulo-apariencia">Apariencia</h2>
        <div class="filtros" role="group" aria-labelledby="titulo-apariencia">
          ${TEMAS.map((t) => `<button class="filtro" type="button" data-elegir-tema="${t.id}" aria-pressed="${t.id === temaElegido()}">${t.nombre}</button>`).join('')}
        </div>
        <p class="nota-pie">Automático sigue a tu móvil o tu ordenador: si ellos se ponen oscuros por la noche, la app también. Se elige en cada dispositivo por separado.</p>
      </section>

      <section class="tarjeta" id="tarjeta-cuenta">
        <h2 class="tarjeta__titulo">Mi cuenta y sincronización</h2>
        ${htmlCuenta()}
      </section>

      <section class="tarjeta">
        <h2 class="tarjeta__titulo">Copia de seguridad</h2>
        <p class="texto-suave">Ahora tienes: ${resumenDatos(d)}.</p>
        <div class="ajuste-botones">
          <button class="boton" type="button" data-descargar>Descargar copia</button>
          <label class="boton boton--suave boton-archivo">
            Recuperar una copia
            <input type="file" accept=".json,application/json" data-recuperar class="sr-only">
          </label>
        </div>
        <p class="nota-pie">La copia es un archivo que se guarda en tu carpeta de Descargas. Al recuperarla, sustituye lo que hay ahora.</p>
      </section>

      <section class="tarjeta tarjeta--peligro">
        <h2 class="tarjeta__titulo">Empezar de cero</h2>
        <p class="texto-suave">Borra todas tus tareas, hábitos, objetivos, notas y el bingo de este navegador. No se puede deshacer.</p>
        <button class="boton boton--peligro" type="button" data-borrar-todo>Borrar todos mis datos</button>
      </section>
    </div>

    <p class="pie-app">Año <em>en curso</em> · hecho a medida para tu 2027</p>`;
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

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };
    const avisar = (tipo, texto, enfocar) => { aviso = { tipo, texto }; pintar(enfocar); };

    // Solo se redibuja la tarjeta de la cuenta (así no se pierde lo que escribes en otras).
    const pintarCuenta = (enfocar) => {
      const tarjeta = lienzo.querySelector('#tarjeta-cuenta');
      if (!tarjeta) return;
      const email = tarjeta.querySelector('#cuenta-email')?.value;
      tarjeta.innerHTML = `<h2 class="tarjeta__titulo">Mi cuenta y sincronización</h2>${htmlCuenta()}`;
      const campoEmail = tarjeta.querySelector('#cuenta-email');
      if (campoEmail && email) campoEmail.value = email;
      if (enfocar) tarjeta.querySelector(enfocar)?.focus();
    };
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
        if (!email) { errorCuenta = 'Escribe tu email.'; pintarCuenta('#cuenta-email'); return; }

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
          avisar('ok', `Te he enviado un email a ${email} para cambiar la contraseña. Mira también en spam.`);
          return;
        }
        if (!error) aviso = { tipo: 'ok', texto: accion === 'crear' ? '¡Cuenta creada! Tus datos ya se sincronizan.' : '¡Hola de nuevo! Ya estás conectada.' };
        if (lienzo.isConnected) pintar(error ? '#cuenta-clave' : null);
        return;
      }

      if (e.target.dataset.accion !== 'nombre') return;
      e.preventDefault();
      const nombre = e.target.nombre.value.trim();
      cambiar((d) => { d.perfil.nombre = nombre; });
      avisar('ok', nombre ? `¡Hecho! Te llamaré ${nombre}.` : 'Nombre borrado.', '#ajuste-nombre');
    });

    lienzo.addEventListener('click', async (e) => {
      const tema = e.target.closest('[data-elegir-tema]');
      if (tema) {
        elegirTema(tema.dataset.elegirTema);
        aviso = null;
        pintar(`[data-elegir-tema="${tema.dataset.elegirTema}"]`);
        return;
      }
      if (e.target.closest('[data-salir]')) {
        if (!confirm('¿Cerrar sesión? Tus datos se quedan en este dispositivo, pero dejarán de sincronizarse.')) return;
        await salir();
        avisar('ok', 'Sesión cerrada.');
        return;
      }
      if (e.target.closest('[data-descargar]')) {
        descargarCopia();
        avisar('ok', 'Copia descargada. Guárdala en un sitio seguro.', '[data-descargar]');
        return;
      }
      if (e.target.closest('[data-borrar-todo]')) {
        if (!confirm('¿Seguro que quieres borrar TODOS tus datos de este navegador? No se puede deshacer.')) return;
        reemplazar();
        avisar('ok', 'Listo: empiezas de cero.');
      }
    });

    lienzo.addEventListener('change', async (e) => {
      if (!e.target.hasAttribute('data-recuperar')) return;
      const archivo = e.target.files[0];
      if (!archivo) return;
      const nuevos = leerCopia(await archivo.text());
      if (!nuevos) {
        avisar('error', 'Ese archivo no es una copia de Año en curso.');
        return;
      }
      if (!confirm('Vas a sustituir tus datos actuales por los de la copia. ¿Seguimos?')) {
        e.target.value = '';
        return;
      }
      reemplazar(nuevos);
      avisar('ok', 'Copia recuperada. Ya tienes tus datos de vuelta.');
    });

    aviso = null;
    errorCuenta = '';
    pintar();
  },
};
