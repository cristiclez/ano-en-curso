// LA FICHA · al tocar una tarea o un evento se abre esta ventanita con todo lo que tiene:
// cuándo es, cuánto dura, importancia, fecha límite, si se repite, su objetivo, los pasos (se marcan
// y se añaden aquí) y las notas (se guardan solas). Desde ella se cambia, se mueve o se borra.
//   abrirFicha('t:<id>' tarea | 'c:<id>' evento | 's:<id>' tarea sin día, { propuesta: '10:00' })
//   abrirInfo({ nombre, inicio, fin, tipo, iso })  lo que no se cambia aquí (trabajo, planes, Google…): solo se ve
//   conectarFichas(lienzo): abre las de [data-ficha] y [data-info] al tocarlos
// Al cerrar, si algo ha cambiado, avisa con window 'agenda-cambiada' (app.js vuelve a dibujar la sección).

import { datos, cambiar, nuevoId } from './store.js';
import { esc } from './ui.js';
import { icono } from './iconos.js';
import { t } from './i18n.js';
import { hoyISO, aISO, sumarDias, desdeISO, fechaLarga } from './fechas.js';
import { aMin, deMin, durTexto, horasTexto, duracionDe, importanciaDe, IMPORTANCIAS } from './horario.js';
import { ultimoDia, cuandoEs, cuantosDias } from './varios-dias.js';
import { reglaDe, describir } from './repetidas.js';
import { buscar, abrirApunte } from './apunte.js';
import { textoLimite } from './tareas.js';

let dialogo = null;
let clave = null;      // lo que se está viendo
let propuesta = null;  // hora en la que cabría (tareas sin hora, en la agenda)
let info = null;       // algo que solo se ve
let cambiado = false;

const buscarAqui = (d) => {
  if (!clave?.startsWith('s:')) return clave && buscar(d, clave);
  const x = (d.sinDia || []).find((y) => y.id === clave.slice(2));
  return x ? { tipo: 'sin-dia', iso: '', x } : null;
};

const mayuscula = (s) => s[0].toUpperCase() + s.slice(1);
function diaTexto(iso) {
  const hoy = hoyISO();
  const largo = mayuscula(fechaLarga(desdeISO(iso)));
  if (iso === hoy) return `${t('Hoy')} · ${largo}`;
  if (iso === aISO(sumarDias(desdeISO(hoy), 1))) return `${t('Mañana')} · ${largo}`;
  return largo;
}

const linea = (emoji, texto, clase = '') => `<li class="${clase}"><span aria-hidden="true">${emoji}</span><span>${texto}</span></li>`;
const cabeza = (etiqueta, titulo, hecha = false) => `
  <div class="ficha-tarea__cabeza">
    <div>
      <p class="lista-sub">${etiqueta}</p>
      <h2 class="ficha-tarea__titulo ${hecha ? 'ficha-tarea__titulo--hecha' : ''}" id="ficha-titulo" tabindex="-1">${titulo}</h2>
    </div>
    <button class="boton-icono boton-icono--visible" type="button" data-ficha-cerrar aria-label="${t('Cerrar')}">✕</button>
  </div>`;

function htmlFicha() {
  const d = datos();
  const { tipo, iso, x } = buscarAqui(d);
  const evento = tipo === 'evento';
  const serie = evento && !!x.repite;
  const hoy = hoyISO();
  const lineas = [];
  if (tipo === 'sin-dia') lineas.push(linea('📅', x.algunDia ? t('Algún día') : t('Sin día: cuando haya hueco')));
  else if (evento && ultimoDia(x) > iso) lineas.push(linea('📅', esc(cuandoEs(x))));
  else lineas.push(linea('📅', diaTexto(iso)));
  if (evento && ultimoDia(x) > iso) lineas.push(linea('🕐', t('{n} días seguidos', { n: cuantosDias(x) })));
  else if (evento) lineas.push(linea('🕐', `${x.inicio}–${x.fin} · ${durTexto(aMin(x.fin) - aMin(x.inicio))}`));
  if (serie) lineas.push(linea('↻', t('Se repite: {x}', { x: describir(x.repite) })));
  if (!evento) {
    const dur = duracionDe(x);
    lineas.push(x.hora
      ? linea('🕐', `${x.hora}–${deMin(Math.min(24 * 60, aMin(x.hora) + dur))} · ${durTexto(dur)}${x.fija ? ` · 📌 ${t('hora fija')}` : ''}`)
      : linea('🕐', `${t('Sin hora')} · ${durTexto(dur)}`));
    const imp = importanciaDe(x);
    lineas.push(linea('⚑', t('Importancia: {x}', { x: IMPORTANCIAS[imp].nombre.toLowerCase() })));
    if (x.limite) { const l = textoLimite(x.limite); lineas.push(linea('⏰', mayuscula(l.texto), l.urgente && !x.hecha ? 'ficha-tarea__urgente' : '')); }
    const regla = reglaDe(x);
    if (regla) lineas.push(linea('↻', t('Se repite: {x}', { x: describir(regla) })));
    const o = x.objetivoId && d.objetivos.find((y) => y.id === x.objetivoId);
    if (o) lineas.push(linea('◎', `<button class="enlace-boton" type="button" data-ficha-objetivo="${o.id}">${esc(o.titulo)}</button>`));
  }
  const pasos = x.pasos || [];
  const boton = (accion, texto, clase = 'boton-mini') => `<button class="${clase}" type="button" data-ficha-${accion}>${texto}</button>`;
  return `
    ${cabeza(evento ? t('Cita') : t('Tarea'), esc(evento ? x.nombre : x.texto), x.hecha)}
    ${tipo === 'tarea' ? `<button class="boton ${x.hecha ? 'boton--suave' : ''} ficha-tarea__hecha" type="button" data-ficha-hecha aria-pressed="${!!x.hecha}">${icono('check')} ${x.hecha ? t('Hecha · tocar para desmarcar') : t('Marcar como hecha')}</button>` : ''}
    <ul class="ficha-tarea__datos">${lineas.join('')}</ul>
    ${propuesta && !x.hora && tipo === 'tarea' ? `<p class="ficha-tarea__propuesta"><span>${t('Te cabría a las {h}.', { h: propuesta })}</span> ${boton('propuesta', t('Ponerla a esa hora'))}</p>` : ''}
    ${evento ? '' : `
      <section class="ficha-tarea__bloque">
        <h3 class="campo-etiqueta">${t('Pasos')}${pasos.length ? ` · ${pasos.filter((p) => p.hecho).length}/${pasos.length}` : ''}</h3>
        ${pasos.length ? `<ul class="ficha-tarea__pasos">${pasos.map((p) => `
          <li><label class="paso-mini ${p.hecho ? 'paso-mini--hecho' : ''}"><input type="checkbox" data-ficha-paso="${p.id}" ${p.hecho ? 'checked' : ''}> <span>${esc(p.texto)}</span></label>
          <button class="boton-icono boton-icono--visible" type="button" data-ficha-quitar-paso="${p.id}" aria-label="${t('Borrar «{x}»', { x: esc(p.texto) })}">${icono('cerrar')}</button></li>`).join('')}</ul>` : ''}
        ${pasos.length < 30 ? `<form class="lista__nuevo" data-ficha-nuevo-paso>
          <input class="campo" name="paso" maxlength="140" autocomplete="off" placeholder="${t('Añade un paso')}" aria-label="${t('Añade un paso')}">
          <button class="boton-redondo" type="submit" aria-label="${t('Añadir')}">${icono('mas')}</button>
        </form>` : ''}
      </section>`}
    <section class="ficha-tarea__bloque">
      <label class="campo-etiqueta" for="ficha-nota">${t('Notas')}</label>
      <textarea class="campo" id="ficha-nota" rows="3" maxlength="2000" placeholder="${t('Dirección, teléfono, qué llevar… Se guarda solo.')}">${esc(x.nota || '')}</textarea>
    </section>
    <div class="ficha-tarea__botones">
      ${tipo === 'sin-dia' ? boton('hoy', `→ ${t('Ponerla hoy')}`, 'boton') : boton('cambiar', `${icono('lapiz')} ${t('Cambiar nombre, día u hora')}`, 'boton boton--suave')}
      ${tipo === 'tarea' ? boton('mas', t('Importancia, límite y repetir')) : ''}
      ${tipo === 'tarea' && !x.hecha && iso === hoy ? boton('foco', `⏱ ${t('Concentrarme')}`) : ''}
      ${tipo === 'tarea' && !x.hecha ? boton('siguiente', `→ ${iso < hoy ? t('Pasar a hoy') : t('Pasar al día siguiente')}`) : ''}
      ${tipo === 'tarea' && !x.hecha && !x.repetidaId ? boton('sin-dia', t('Quitarle el día')) : ''}
      ${serie ? boton('solo-hoy', t('Quitar solo este día')) : ''}
      ${boton('borrar', `🗑 ${serie ? t('Borrar todas las veces') : t('Borrar')}`)}
    </div>`;
}

const ORIGEN = {
  bloque: () => [t('Ocupación fija'), t('Se cambia en Mi horario.'), '#/horario', t('Abrir Mi horario')],
  plan: () => [t('Plan juntos'), t('Se cambia en Nosotros.'), '#/nosotros', t('Abrir Nosotros')],
  pareja: () => [t('Tu pareja'), t('Solo se ve que está ocupado, sin detalles.')],
  'pareja-nombre': () => [t('Tu pareja'), t('Solo lo ves: es de tu pareja.')],
  google: () => [t('Google Calendar'), t('Viene de tu Google Calendar: se cambia allí.')],
};
function htmlInfo() {
  const [etiqueta, nota, enlace, texto] = (ORIGEN[info.tipo] || ORIGEN.bloque)();
  return `
    ${cabeza(etiqueta, esc(info.nombre))}
    <ul class="ficha-tarea__datos">
      ${linea('📅', info.cuando ? esc(info.cuando) : diaTexto(info.iso))}
      ${info.cuando ? linea('🕐', `${diaTexto(info.iso)}: ${horasTexto(info.inicio, info.fin)}`) : linea('🕐', `${deMin(info.inicio)}–${deMin(info.fin)} · ${durTexto(info.fin - info.inicio)}`)}
    </ul>
    <p class="nota-pie">${nota}</p>
    ${enlace ? `<a class="boton boton--suave" href="${enlace}" data-ficha-cerrar>${texto}</a>` : ''}`;
}

function pintar(enfocar) {
  if (!info && !buscarAqui(datos())) { dialogo.close(); return; }
  const arriba = dialogo.scrollTop;
  dialogo.innerHTML = info ? htmlInfo() : htmlFicha();
  dialogo.scrollTop = arriba;
  if (enfocar) dialogo.querySelector(enfocar)?.focus({ preventScroll: true });
}

// Cambia la tarea y vuelve a dibujar la ficha.
function tocar(fn, enfocar) {
  cambiar((d) => { const r = buscarAqui(d); if (r) fn(r.x, d, r); });
  cambiado = true;
  if (enfocar !== false) pintar(enfocar);
}

// Si viene de un paso de acción, el paso se marca igual en su objetivo.
function marcarHecha(d, x, hecha) {
  x.hecha = hecha;
  const paso = x.pasoId && d.objetivos.find((o) => o.id === x.objetivoId)?.pasos?.find((p) => p.id === x.pasoId);
  if (paso) paso.hecho = hecha;
}

// Saca la tarea de donde está y la pone en otro día (o en «Sin día», con iso null).
function llevarA(iso) {
  tocar((x, d, r) => {
    if (r.tipo === 'sin-dia') d.sinDia = d.sinDia.filter((y) => y !== x);
    else {
      r.lista.splice(r.lista.indexOf(x), 1);
      if (!r.lista.length) delete d.tareas[r.iso];
    }
    delete x.hora; delete x.fija; delete x.algunDia;
    if (iso) (d.tareas[iso] ||= []).push(x); else (d.sinDia ||= []).push(x);
  }, false);
  clave = `${iso ? 't' : 's'}:${clave.slice(2)}`;
  propuesta = null;
  pintar('#ficha-titulo');
}

function crear() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'apunte ficha-tarea';
  dialogo.setAttribute('aria-labelledby', 'ficha-titulo');
  document.body.append(dialogo);

  dialogo.addEventListener('close', () => {
    if (cambiado) window.dispatchEvent(new CustomEvent('agenda-cambiada'));
    cambiado = false;
  });
  dialogo.addEventListener('input', (e) => {
    if (e.target.id !== 'ficha-nota') return;
    const nota = e.target.value;
    tocar((x) => { if (nota.trim()) x.nota = nota; else delete x.nota; }, false);
  });
  dialogo.addEventListener('change', (e) => {
    const id = e.target.dataset.fichaPaso;
    if (!id) return;
    tocar((x, d, r) => {
      const p = x.pasos?.find((y) => y.id === id);
      if (!p) return;
      p.hecho = e.target.checked;
      // Con todos los pasos hechos, la tarea queda hecha (y al desmarcar uno, vuelve a pendiente).
      const todos = x.pasos.every((y) => y.hecho);
      if (r.tipo === 'tarea' && todos !== !!x.hecha) marcarHecha(d, x, todos);
    }, `[data-ficha-paso="${id}"]`);
  });
  dialogo.addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = e.target.paso?.value.trim();
    if (!texto) return;
    tocar((x) => { (x.pasos ||= []).push({ id: nuevoId(), texto, hecho: false }); }, '[name="paso"]');
  });
  dialogo.addEventListener('click', (e) => {
    const b = (sel) => e.target.closest(sel);
    if (e.target === dialogo || b('[data-ficha-cerrar]')) { dialogo.close(); return; }
    if (info) return;
    const r = buscarAqui(datos());
    if (!r) { dialogo.close(); return; }
    if (b('[data-ficha-hecha]')) tocar((x, d) => marcarHecha(d, x, !x.hecha), '[data-ficha-hecha]');
    else if (b('[data-ficha-quitar-paso]')) {
      const id = b('[data-ficha-quitar-paso]').dataset.fichaQuitarPaso;
      tocar((x) => { x.pasos = x.pasos.filter((p) => p.id !== id); if (!x.pasos.length) delete x.pasos; }, '[name="paso"]');
    } else if (b('[data-ficha-propuesta]')) {
      const hora = propuesta;
      tocar((x) => { x.hora = hora; x.fija = true; }, '#ficha-titulo');
    } else if (b('[data-ficha-cambiar]')) {
      const mia = clave;
      dialogo.close();
      abrirApunte({ clave: mia });
    } else if (b('[data-ficha-mas]')) {
      cambiado = false; // se redibuja al ir al editor
      dialogo.close();
      import('./secciones/planner.js').then((p) => {
        p.abrirEnEditor(r.iso, r.x.id);
        if (location.hash !== '#/planner') location.hash = '#/planner'; else window.dispatchEvent(new CustomEvent('agenda-cambiada'));
      });
    } else if (b('[data-ficha-foco]')) {
      dialogo.close();
      import('./foco.js').then((f) => f.abrirFoco({ tareaId: r.x.id }));
    } else if (b('[data-ficha-siguiente]')) llevarA(r.iso < hoyISO() ? hoyISO() : aISO(sumarDias(desdeISO(r.iso), 1)));
    else if (b('[data-ficha-sin-dia]')) llevarA(null);
    else if (b('[data-ficha-hoy]')) llevarA(hoyISO());
    else if (b('[data-ficha-objetivo]')) {
      const o = datos().objetivos.find((y) => y.id === r.x.objetivoId);
      dialogo.close();
      Promise.all([import('./secciones/objetivos.js'), import('./anio.js')]).then(([s, a]) => { s.abrirObjetivo(o.id, a.anioDe(o)); location.hash = '#/objetivos'; });
    } else if (b('[data-ficha-solo-hoy]')) {
      tocar((x) => { (x.saltar ||= []).push(r.iso); }, false);
      dialogo.close();
    } else if (b('[data-ficha-borrar]')) {
      if (!confirm(t(r.x.repite ? '¿Borrar «{x}» todos los días que se repite?' : '¿Borrar «{x}»?', { x: r.x.texto || r.x.nombre }))) return;
      tocar((x, d, q) => {
        if (q.tipo === 'evento') d.horario.puntuales = d.horario.puntuales.filter((y) => y !== x);
        else if (q.tipo === 'sin-dia') d.sinDia = d.sinDia.filter((y) => y !== x);
        else { q.lista.splice(q.lista.indexOf(x), 1); if (!q.lista.length) delete d.tareas[q.iso]; }
      }, false);
      dialogo.close();
    }
  });
}

function abrir() {
  if (!dialogo) crear();
  cambiado = false;
  if (!info && !buscarAqui(datos())) return;
  pintar();
  if (!dialogo.open) dialogo.showModal();
  dialogo.scrollTop = 0;
  dialogo.querySelector('#ficha-titulo')?.focus({ preventScroll: true }); // sin abrir el teclado del móvil
}
export function abrirFicha(cual, { propuesta: hora = null } = {}) { info = null; clave = cual; propuesta = hora; abrir(); }
export function abrirInfo(x) { info = x; clave = null; abrir(); }

// Para poner en data-info lo que solo se ve.
export const datosInfo = (o, iso) => esc(JSON.stringify({ nombre: o.nombre ?? o.texto, inicio: o.inicio, fin: o.fin, tipo: o.origen ?? o.tipo, iso, cuando: o.cuando }));

export function conectarFichas(lienzo) {
  lienzo.addEventListener('click', (e) => {
    const f = e.target.closest('[data-ficha]');
    if (f) { abrirFicha(f.dataset.ficha); return; }
    const i = e.target.closest('[data-info]');
    if (i) abrirInfo(JSON.parse(i.dataset.info));
  });
}
