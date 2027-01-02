// Arranque de la app: dibuja la barra lateral y muestra la
// sección que indica la dirección (por ejemplo #/habitos).

import { GRUPOS, SECCIONES } from './secciones.js';
import { icono } from './iconos.js';
import { datos, alCambiar } from './store.js';
import { iniciarSync, estadoCuenta, alCambiarCuenta } from './sync.js';
import { aplicarTema, colorDeArriba } from './tema.js';
import { t, idioma } from './i18n.js';
import { anioPlan } from './anio.js';
import { abrirApunte, sugerirDia } from './apunte.js';
import { abrirFoco, iniciarFoco } from './foco.js';
import { abrirBuscar } from './buscar.js';

aplicarTema(); // claro u oscuro; y sigue al dispositivo si está en Automático

const app = document.getElementById('app');
const menu = document.getElementById('menu');
const lateral = document.getElementById('lateral');
const contenido = document.getElementById('contenido');
const velo = document.getElementById('velo');
const esMovil = window.matchMedia('(max-width: 860px)');

// Botón «+» para apuntar algo desde cualquier sección (js/apunte.js).
const botonMas = document.createElement('button');
botonMas.type = 'button';
botonMas.className = 'boton-mas';
botonMas.innerHTML = '<span aria-hidden="true">+</span>';
botonMas.addEventListener('click', () => {
  abrirApunte({ avisar: seccionActual() !== 'planner', seccion: seccionActual() });
});

// En el móvil, cinco botones abajo: Inicio, Agenda, «+», Juegos y Menú. En pantalla ancha solo se ve el «+», flotando.
const abajo = document.createElement('nav');
abajo.className = 'abajo';
const enlaceAbajo = (id, dibujo) => `<a class="abajo__uno" href="#/${id}" data-id="${id}">${icono(dibujo)}<span></span></a>`;
abajo.innerHTML = `${enlaceAbajo('inicio', 'casa')}${enlaceAbajo('planner', 'calendario')}${enlaceAbajo('juegos', 'dado')}
  <button class="abajo__uno" type="button" aria-controls="lateral" aria-expanded="false">${icono('menu')}<span></span></button>`;
abajo.children[1].after(botonMas);
const botonMenu = abajo.lastElementChild;
// Tocar la sección en la que ya estás lleva arriba del todo.
abajo.addEventListener('click', (e) => { if (e.target.closest('a')?.dataset.id === seccionActual()) window.scrollTo({ top: 0, behavior: 'smooth' }); });
document.body.append(abajo);

// Modo concentración (js/foco.js): cualquier botón [data-abrir-foco] lo abre; si había un rato en marcha, sigue.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-abrir-foco]');
  if (b) abrirFoco({ tareaId: b.dataset.abrirFoco || '' });
});
iniciarFoco();

// Buscador (js/buscar.js): botón en la barra lateral y en la barra del móvil; Ctrl+K o «/».
function botonBuscar(clase) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `boton-buscar ${clase}`;
  b.innerHTML = `${icono('buscar')}<span class="boton-buscar__texto"></span>`;
  b.addEventListener('click', () => abrirBuscar());
  return b;
}
const buscarLateral = botonBuscar('boton-buscar--lateral');
document.querySelector('.lateral__cabecera').append(buscarLateral);
const buscarMovil = botonBuscar('boton-buscar--movil');
document.querySelector('.barra-movil').append(buscarMovil);
document.addEventListener('click', (e) => { if (e.target.closest('[data-abrir-buscar]')) abrirBuscar(); }); // la lupa de la portada de Inicio
document.addEventListener('keydown', (e) => {
  const escribiendo = e.target.closest?.('input, textarea, select, [contenteditable]');
  if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !escribiendo && !document.querySelector('dialog[open], [data-fila-actual]'))) {
    e.preventDefault();
    abrirBuscar();
  }
});
const seccionActual = () => location.hash.replace(/^#\/?/, '') || 'inicio';

// Rellena los huecos <span data-icono="..."> del HTML.
document.querySelectorAll('[data-icono]').forEach((el) => {
  el.outerHTML = icono(el.dataset.icono);
});

// ---------- Barra lateral ----------

// Textos fijos de index.html, en el idioma elegido.
function pintarTextosFijos() {
  document.documentElement.lang = idioma();
  const anio = anioPlan();
  document.querySelector('.marca__lema').textContent = t('mi {anio}, a mi manera', { anio });
  document.querySelector('.usuario__detalle').textContent = t('Edición {anio}', { anio });
  abajo.setAttribute('aria-label', t('Accesos rápidos'));
  [t('Inicio'), t('Agenda'), t('Juegos'), t('Menú')].forEach((texto, i) => { abajo.querySelectorAll('.abajo__uno span')[i].textContent = texto; });
  botonMas.setAttribute('aria-label', t('Apuntar algo'));
  botonMas.title = t('Apuntar algo');
  [buscarLateral, buscarMovil].forEach((b) => b.setAttribute('aria-label', t('Buscar')));
  buscarLateral.querySelector('.boton-buscar__texto').textContent = t('Buscar');
  menu.setAttribute('aria-label', t('Secciones'));
}

let idiomaPintado = null;
let menuPintado = ''; // qué secciones opcionales se ven (p. ej. «Nosotros»)
const clavesMenu = () => `${anioPlan()}:${SECCIONES.filter((s) => !s.mostrar || s.mostrar()).map((s) => s.id).join()}`;

function pintarMenu() {
  idiomaPintado = idioma();
  menuPintado = clavesMenu();
  pintarTextosFijos();
  menu.innerHTML = GRUPOS.map((grupo) => {
    const enlaces = SECCIONES.filter((s) => s.grupo === grupo && (!s.mostrar || s.mostrar()))
      .map((s) => `
        <a class="menu__enlace" href="#/${s.id}" data-id="${s.id}">
          ${icono(s.icono)}<span>${s.nombre}</span>
        </a>`)
      .join('');
    return enlaces ? `<p class="menu__grupo">${t(grupo, { anio: anioPlan() })}</p>${enlaces}` : '';
  }).join('');
}

// ---------- Menú desplegable en el móvil ----------

function abrirMenu(abrir) {
  app.classList.toggle('menu-abierto', abrir);
  velo.hidden = !abrir;
  botonMenu.setAttribute('aria-expanded', String(abrir));
  actualizarAccesoMenu();
  if (abrir) menu.querySelector('[aria-current="page"]')?.focus();
}

// En el móvil, con el menú cerrado, sus enlaces no deben poder recibir el foco.
function actualizarAccesoMenu() {
  lateral.inert = esMovil.matches && !app.classList.contains('menu-abierto');
}

botonMenu.addEventListener('click', () => abrirMenu(!app.classList.contains('menu-abierto')));
velo.addEventListener('click', () => abrirMenu(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && app.classList.contains('menu-abierto')) {
    abrirMenu(false);
    botonMenu.focus();
  }
});
esMovil.addEventListener('change', () => { abrirMenu(false); colorDeArriba(app.dataset.seccion === 'inicio' && esMovil.matches); });

// ---------- Mostrar la sección elegida ----------

let turno = 0;

async function mostrarSeccion({ mantenerScroll = false } = {}) {
  const id = location.hash.replace(/^#\/?/, '') || 'inicio';
  if (id === 'calendario') { // la dirección antigua de «Mi calendario»: ahora es la vista Mes de Mi agenda
    (await import('./secciones/planner.js')).abrirMes();
    location.replace('#/planner');
    return;
  }
  const seccion = SECCIONES.find((s) => s.id === id) || SECCIONES[0];
  const miTurno = ++turno;

  marcarActiva(seccion.id);
  app.dataset.seccion = seccion.id; // Inicio lleva su propia portada en lugar de la barra de arriba
  colorDeArriba(seccion.id === 'inicio' && esMovil.matches);
  if (!mantenerScroll) sugerirDia(null); // cada sección dice qué día está viendo
  document.title = `${seccion.nombre} · Año en curso`;

  try {
    const modulo = await import(`./secciones/${seccion.id}.js`);
    if (miTurno !== turno) return; // se eligió otra sección mientras cargaba
    // Cada sección se dibuja en un "lienzo" nuevo, así no se mezclan sus eventos.
    const lienzo = document.createElement('div');
    lienzo.className = `seccion seccion--${seccion.id}`;
    contenido.replaceChildren(lienzo);
    modulo.default.render(lienzo);
  } catch (error) {
    console.error(error);
    contenido.innerHTML = `<p>${t('No se ha podido cargar esta sección.')}</p>`;
  }

  if (mantenerScroll) return; // redibujo por datos nuevos: todo se queda donde estaba
  if (app.classList.contains('menu-abierto')) abrirMenu(false);
  window.scrollTo(0, 0);
  contenido.focus({ preventScroll: true });
}

function marcarActiva(id = location.hash.replace(/^#\/?/, '') || 'inicio') {
  const enMenu = { horario: 'planner', ciudad: 'juegos', casa: 'juegos' }[id] || id; // Mi horario vive dentro de Mi agenda; la ciudad y la casa, en Juegos
  [...menu.querySelectorAll('.menu__enlace'), ...abajo.querySelectorAll('a')].forEach((a) => {
    if (a.dataset.id === enMenu) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

// ---------- Pie de la barra lateral: nombre y estado de guardado ----------

const nombreUsuaria = document.querySelector('.usuario__nombre');
const estadoGuardado = document.querySelector('.estado-guardado');

let ultimoResultado = 'guardado';

function pintarPie(resultado = ultimoResultado) {
  if (resultado !== 'remoto') ultimoResultado = resultado;
  // Si el idioma ha cambiado (en Ajustes o desde el otro dispositivo), el menú también.
  if (idioma() !== idiomaPintado) {
    pintarMenu();
    mostrarSeccion({ mantenerScroll: true });
  } else if (clavesMenu() !== menuPintado) {
    pintarMenu(); // se ha enlazado o desenlazado: aparece o desaparece «Nosotros»
    marcarActiva();
  }
  nombreUsuaria.textContent = datos().perfil.nombre?.trim() || t('Tu nombre');
  const ok = ultimoResultado !== 'error';
  const nube = estadoCuenta().fase === 'dentro' && !estadoCuenta().error;
  const texto = t(!ok ? 'No se ha podido guardar' : nube ? 'Sincronizado' : 'Todo guardado');
  estadoGuardado.innerHTML = `${icono(ok ? 'check' : 'cerrar')} ${texto}`;
  estadoGuardado.classList.toggle('estado-guardado--error', !ok);
}
alCambiar(pintarPie);

// El monigote celebra los logros (se carga aparte para no retrasar el arranque).
import('./celebrar.js').then((m) => m.iniciarCelebraciones()).catch((e) => console.warn(e));
// Avisos en el móvil (js/avisos.js).
import('./monedas.js').then((m) => m.iniciarMonedas()).catch((e) => console.warn(e));
import('./gestos.js').then((m) => m.iniciarGestos()).catch((e) => console.warn(e));
import('./avisos.js').then((m) => m.iniciarAvisos()).catch((e) => console.warn(e));
alCambiarCuenta(() => pintarPie());

// ---------- Datos que llegan del otro dispositivo ----------

// Se vuelve a dibujar la sección, salvo si estás escribiendo en ella:
// entonces se espera a que salgas del campo.
let redibujoPendiente = false;
alCambiar((resultado) => {
  if (resultado !== 'remoto') return;
  const escribiendo = contenido.contains(document.activeElement)
    && document.activeElement.matches('input, textarea, select');
  if (escribiendo) redibujoPendiente = true;
  else mostrarSeccion({ mantenerScroll: true });
});
contenido.addEventListener('focusout', () => {
  if (!redibujoPendiente) return;
  setTimeout(() => {
    if (contenido.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return;
    redibujoPendiente = false;
    mostrarSeccion({ mantenerScroll: true });
  }, 0);
});

// Se ha apuntado, movido o borrado algo en la agenda: se vuelve a dibujar la sección.
window.addEventListener('agenda-cambiada', () => mostrarSeccion({ mantenerScroll: true }));

setTimeout(() => document.querySelector('.apertura')?.remove(), 1600);
pintarMenu();
pintarPie();
actualizarAccesoMenu();
window.addEventListener('hashchange', () => mostrarSeccion());
mostrarSeccion();
iniciarSync();

// Para instalarla como app y abrirla sin conexión.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => console.warn('Service worker:', error));
  // Has tocado un aviso con la app ya abierta: se va a esa sección.
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.ir) location.hash = new URL(e.data.ir).hash || '#/inicio'; });
}
