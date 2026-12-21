// MODO CONCENTRACIÓN · un temporizador para una tarea (o sin tarea).
// abrirFoco({ tareaId, iso }) abre la ventanita. El rato en marcha se guarda en este dispositivo
// (localStorage 'ano-en-curso:foco'), así sigue contando aunque cambies de sección o cierres la app.
// Mientras corre y la ventanita está cerrada, una pastilla abajo a la izquierda enseña lo que queda.
// Al acabar, los minutos se suman en datos().focos[iso] (se sincroniza).

import { esc } from './ui.js';
import { datos, cambiar } from './store.js';
import { t, tn } from './i18n.js';
import { hoyISO } from './fechas.js';

const CLAVE = 'ano-en-curso:foco';
const MINUTOS = [15, 25, 45, 60];

let dialogo = null;
let pastilla = null;
let reloj = null;
let eleccion = { minutos: 25, tareaId: '' };

// ---------- Estado guardado ----------
// { minutos, fin (ms) | null, queda (ms, si está en pausa), tareaId, iso, texto, terminado? }
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch { return null; } };
const guardar = (e) => { if (e) localStorage.setItem(CLAVE, JSON.stringify(e)); else localStorage.removeItem(CLAVE); };
const quedaDe = (e) => (e.fin ? Math.max(0, e.fin - Date.now()) : e.queda || 0);
const mmss = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const tareasDeHoy = () => (datos().tareas[hoyISO()] || []).filter((x) => !x.hecha);

// ---------- Pintar ----------

function htmlElegir() {
  const tareas = tareasDeHoy();
  const minutosHoy = datos().focos?.[hoyISO()] || 0;
  return `
    <div class="foco__cabeza">
      <h2 class="foco__titulo">⏱ ${t('Concentrarme')}</h2>
      <button class="boton-icono boton-icono--visible" type="button" data-foco-cerrar aria-label="${t('Cerrar')}">✕</button>
    </div>
    <p class="nota-pie">${t('Elige en qué y cuánto rato. Mientras tanto, solo eso: el móvil boca abajo y a por ello.')}</p>
    <label class="campo-etiqueta" for="foco-tarea">${t('¿En qué?')}</label>
    <select class="campo" id="foco-tarea" name="tarea">
      <option value="">${t('Sin tarea concreta')}</option>
      ${tareas.map((x) => `<option value="${x.id}" ${x.id === eleccion.tareaId ? 'selected' : ''}>${esc(x.texto)}</option>`).join('')}
    </select>
    <span class="campo-etiqueta">${t('¿Cuánto rato?')}</span>
    <div class="filtros foco__minutos" role="group" aria-label="${t('¿Cuánto rato?')}">
      ${MINUTOS.map((m) => `<button class="filtro" type="button" data-foco-min="${m}" aria-pressed="${m === eleccion.minutos}">${m} min</button>`).join('')}
    </div>
    <button class="boton foco__empezar" type="button" data-foco-empezar>▶ ${t('Empezar')}</button>
    ${minutosHoy ? `<p class="nota-pie foco__hoy">${t('Hoy llevas {x} de concentración.', { x: tn(minutosHoy, '{n} minuto', '{n} minutos') })}</p>` : ''}`;
}

function htmlCorriendo(e) {
  const queda = quedaDe(e);
  const total = e.minutos * 60000;
  const hecho = Math.min(1, 1 - queda / total);
  const r = 88;
  const largo = 2 * Math.PI * r;
  return `
    <div class="foco__cabeza">
      <h2 class="foco__titulo">⏱ ${t('En marcha')}</h2>
      <button class="boton-icono boton-icono--visible" type="button" data-foco-cerrar aria-label="${t('Minimizar')}" title="${t('Minimizar: sigue contando')}">–</button>
    </div>
    ${e.texto ? `<p class="foco__tarea">${esc(e.texto)}</p>` : ''}
    <div class="foco__reloj" role="timer" aria-live="off">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="${r}" class="foco__fondo"></circle>
        <circle cx="100" cy="100" r="${r}" class="foco__avance" stroke-dasharray="${largo}" stroke-dashoffset="${largo * (1 - hecho)}"></circle>
      </svg>
      <span class="foco__tiempo">${mmss(queda)}</span>
      ${e.fin ? '' : `<span class="foco__pausa">${t('en pausa')}</span>`}
    </div>
    <div class="foco__botones">
      ${e.fin ? `<button class="boton boton--suave" type="button" data-foco-pausa>⏸ ${t('Pausa')}</button>`
        : `<button class="boton" type="button" data-foco-seguir>▶ ${t('Seguir')}</button>`}
      <button class="boton-texto" type="button" data-foco-parar>${t('Dejarlo aquí')}</button>
    </div>`;
}

function htmlTerminado(e) {
  const tarea = e.tareaId && (datos().tareas[e.iso] || []).find((x) => x.id === e.tareaId);
  return `
    <div class="foco__cabeza">
      <h2 class="foco__titulo">🎉 ${t('¡Tiempo!')}</h2>
      <button class="boton-icono boton-icono--visible" type="button" data-foco-cerrar aria-label="${t('Cerrar')}">✕</button>
    </div>
    <p class="foco__fin">${t('{x} de concentración. ¡Bien hecho!', { x: tn(e.minutos, '{n} minuto', '{n} minutos') })}</p>
    ${tarea && !tarea.hecha ? `<button class="boton" type="button" data-foco-hecha>✓ ${t('Marcar «{x}» como hecha', { x: esc(tarea.texto) })}</button>` : ''}
    <div class="foco__botones">
      <button class="boton boton--suave" type="button" data-foco-otro>${t('Otro rato')}</button>
      <button class="boton-texto" type="button" data-foco-cerrar>${t('Cerrar')}</button>
    </div>`;
}

function pintar() {
  const e = leer();
  if (dialogo?.open) {
    dialogo.innerHTML = !e ? htmlElegir() : e.terminado ? htmlTerminado(e) : htmlCorriendo(e);
  }
  pintarPastilla(e);
}

function pintarPastilla(e) {
  const ver = e && !e.terminado && !dialogo?.open;
  if (!ver) { pastilla?.remove(); pastilla = null; return; }
  if (!pastilla) {
    pastilla = document.createElement('button');
    pastilla.type = 'button';
    pastilla.className = 'foco-pastilla';
    pastilla.addEventListener('click', () => abrirFoco());
    document.body.append(pastilla);
  }
  pastilla.textContent = `⏱ ${mmss(quedaDe(e))}${e.fin ? '' : ` · ${t('en pausa')}`}`;
  pastilla.setAttribute('aria-label', t('Concentración: quedan {x}. Abrir', { x: mmss(quedaDe(e)) }));
}

// ---------- El reloj ----------

function tic() {
  const e = leer();
  if (!e) { pararReloj(); pintar(); return; }
  if (e.fin && !e.terminado && Date.now() >= e.fin) terminar(e);
  if (dialogo?.open) {
    // Solo cambian el número y el aro: así no se pierde el foco del teclado.
    const tiempo = dialogo.querySelector('.foco__tiempo');
    if (tiempo && !leer()?.terminado) {
      const x = leer();
      tiempo.textContent = mmss(quedaDe(x));
      const aro = dialogo.querySelector('.foco__avance');
      const largo = Number(aro.getAttribute('stroke-dasharray'));
      aro.setAttribute('stroke-dashoffset', String(largo * (quedaDe(x) / (x.minutos * 60000))));
    } else if (!tiempo) pintar();
  }
  pintarPastilla(leer());
}
function arrancarReloj() { if (!reloj) reloj = setInterval(tic, 1000); }
function pararReloj() { clearInterval(reloj); reloj = null; }

function terminar(e) {
  e.terminado = true;
  e.fin = null;
  guardar(e);
  cambiar((d) => { d.focos ||= {}; d.focos[e.iso] = (d.focos[e.iso] || 0) + e.minutos; });
  avisar();
  pararReloj();
  if (!dialogo?.open) abrirFoco(); else pintar();
}

// Un aviso corto: vibración y un «ding» (si el navegador deja).
function avisar() {
  try { navigator.vibrate?.([200, 120, 200]); } catch { /* sin vibración */ }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.28].forEach((retraso, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = i ? 880 : 660;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + retraso);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + retraso + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + retraso + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + retraso);
      o.stop(ctx.currentTime + retraso + 0.65);
    });
  } catch { /* sin sonido */ }
}

// ---------- Ventanita ----------

function crearDialogo() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'foco';
  dialogo.setAttribute('aria-label', t('Concentrarme'));
  document.body.append(dialogo);
  dialogo.addEventListener('close', () => pintarPastilla(leer()));
  dialogo.addEventListener('change', (ev) => { if (ev.target.name === 'tarea') eleccion.tareaId = ev.target.value; });
  dialogo.addEventListener('click', (ev) => {
    const b = (sel) => ev.target.closest(sel);
    if (ev.target === dialogo || b('[data-foco-cerrar]')) {
      const e = leer();
      if (e?.terminado) guardar(null);
      dialogo.close();
      return;
    }
    if (b('[data-foco-min]')) {
      eleccion.minutos = Number(b('[data-foco-min]').dataset.focoMin);
      pintar();
      dialogo.querySelector(`[data-foco-min="${eleccion.minutos}"]`)?.focus();
    } else if (b('[data-foco-empezar]')) {
      const tarea = tareasDeHoy().find((x) => x.id === eleccion.tareaId);
      guardar({ minutos: eleccion.minutos, fin: Date.now() + eleccion.minutos * 60000, tareaId: tarea?.id || '', iso: hoyISO(), texto: tarea?.texto || '' });
      arrancarReloj();
      pintar();
    } else if (b('[data-foco-pausa]')) {
      const e = leer();
      guardar({ ...e, queda: quedaDe(e), fin: null });
      pintar();
    } else if (b('[data-foco-seguir]')) {
      const e = leer();
      guardar({ ...e, fin: Date.now() + (e.queda || 0), queda: null });
      arrancarReloj();
      pintar();
    } else if (b('[data-foco-parar]')) {
      if (!confirm(t('¿Dejarlo aquí? Este rato no se cuenta.'))) return;
      guardar(null);
      pararReloj();
      pintar();
    } else if (b('[data-foco-hecha]')) {
      const e = leer();
      cambiar((d) => {
        const x = (d.tareas[e.iso] || []).find((y) => y.id === e.tareaId);
        if (!x) return;
        x.hecha = true;
        const paso = x.pasoId && d.objetivos.find((o) => o.id === x.objetivoId)?.pasos?.find((p) => p.id === x.pasoId);
        if (paso) paso.hecho = true;
      });
      window.dispatchEvent(new CustomEvent('agenda-cambiada'));
      pintar();
    } else if (b('[data-foco-otro]')) {
      guardar(null);
      pintar();
    }
  });
}

export function abrirFoco({ tareaId } = {}) {
  if (!dialogo) crearDialogo();
  if (tareaId) eleccion.tareaId = tareaId;
  if (!dialogo.open) dialogo.showModal();
  pintar();
  const e = leer();
  if (e && !e.terminado && e.fin) arrancarReloj();
  dialogo.querySelector(e ? '.foco__botones button' : '[data-foco-empezar]')?.focus();
}

// Al abrir la app: si había un rato en marcha, sigue (y si ya acabó, avisa).
export function iniciarFoco() {
  const e = leer();
  if (!e) return;
  if (e.terminado) { guardar(null); return; }
  if (e.fin && Date.now() >= e.fin) { terminar(e); return; }
  if (e.fin) arrancarReloj();
  pintarPastilla(e);
}
