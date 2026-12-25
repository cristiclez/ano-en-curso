// =========================================================
//  AVISOS EN EL MÓVIL (Web Push), aunque la app esté cerrada.
//
//  La app calcula los avisos de las dos próximas semanas y se los da al servidor
//  (servidor-google/worker.js), que los guarda cifrados y manda cada uno a su hora.
//  Cada vez que cambia algo, se vuelve a mandar la lista entera.
//
//  datos().avisos = { activos, antes: minutos | null, manana: 'HH:MM' | '', noche: 'HH:MM' | '', pareja: true | false }
//  localStorage['ano-en-curso:avisos'] = la dirección de este dispositivo (cada uno se enciende aparte).
// =========================================================

import { citasDelDia } from './varios-dias.js';
import { datos, cambiar, alCambiar } from './store.js';
import { GOOGLE_SERVIDOR } from './google-config.js';
import { tokenFirebase, estadoCuenta, alCambiarCuenta } from './sync.js';
import { aISO, hoyISO, sumarDias, desdeISO, inicioSemana } from './fechas.js';
import { aMin, deMin, duracionDe } from './horario.js';
import { tocaEl } from './repetidas.js';
import { estadoDia } from './habitos.js';
import { planesDelDia, otroEs, hayNosotros, alCambiarNosotros } from './nosotros.js';
import { t, tn, idioma } from './i18n.js';

const CLAVE = 'ano-en-curso:avisos';
const DIAS = 14;
const MAXIMO = 200;
export const POR_DEFECTO = { activos: false, antes: 10, manana: '08:30', noche: '21:00', pareja: true };

export const ajustesAvisos = (d = datos()) => ({ ...POR_DEFECTO, ...(d.avisos || {}) });
export const avisosPosibles = () => !!GOOGLE_SERVIDOR && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const avisosAqui = () => !!localStorage.getItem(CLAVE) && avisosPosibles() && Notification.permission === 'granted';
export const avisosBloqueados = () => avisosPosibles() && Notification.permission === 'denied';

// ---------- Hablar con el servidor ----------

async function servidor(ruta, cuerpo = {}) {
  const sesion = await tokenFirebase().catch(() => null);
  if (!sesion) return { error: 'sin-sesion' };
  try {
    const r = await fetch(`${GOOGLE_SERVIDOR.replace(/\/$/, '')}/avisos/${ruta}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sesion}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
    const x = await r.json().catch(() => ({}));
    return r.ok ? x : { error: x.error || 'servidor' };
  } catch {
    return { error: 'sin-red' };
  }
}

const deBase64 = (x) => Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((x.length + 3) % 4)), (c) => c.charCodeAt(0));

async function registro() {
  await navigator.serviceWorker.register('sw.js');
  return navigator.serviceWorker.ready;
}

// ---------- Encender y apagar en este dispositivo ----------

// Hay que llamarla con un toque: el navegador pregunta si se permiten. Devuelve null o un código de error.
export async function encenderAvisos() {
  if (!avisosPosibles()) return 'no-se-puede';
  if (await Notification.requestPermission() !== 'granted') return 'sin-permiso';
  if (estadoCuenta().fase !== 'dentro') return 'sin-sesion';
  const r = await servidor('clave');
  if (r.error) return r.error;
  const error = await suscribir(r.clave);
  if (error) return error;
  cambiar((d) => { d.avisos = { ...ajustesAvisos(d), activos: true }; });
  return mandarPlan(true);
}

async function suscribir(clave) {
  let s;
  try {
    const reg = await registro();
    await (await reg.pushManager.getSubscription())?.unsubscribe(); // por si era de otras claves
    s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deBase64(clave) });
  } catch (error) {
    console.warn(error);
    return 'suscripcion';
  }
  const r = await servidor('alta', { suscripcion: s.toJSON() });
  if (r.error) return r.error;
  localStorage.setItem(CLAVE, s.endpoint);
  return null;
}

export async function apagarAvisos() {
  const endpoint = localStorage.getItem(CLAVE);
  if (!endpoint) return null;
  const r = await servidor('baja', { endpoint });
  localStorage.removeItem(CLAVE);
  ultimoPlan = '';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    await (await reg?.pushManager.getSubscription())?.unsubscribe(); // aunque el servidor no conteste, aquí ya no llegan
  } catch (error) { console.warn(error); }
  if (r.quedan === false) cambiar((d) => { d.avisos = { ...ajustesAvisos(d), activos: false }; });
  return null;
}

export async function probarAviso() {
  const r = await servidor('probar', {
    endpoint: localStorage.getItem(CLAVE), titulo: t('¡Funciona! 🎉'), cuerpo: t('Así te llegarán los avisos de tu organizador.'),
  });
  return r.error || null;
}

export function cambiarAvisos(cambios) {
  cambiar((d) => { d.avisos = { ...ajustesAvisos(d), ...cambios }; });
}

// ---------- Los próximos avisos ----------

const momento = (iso, min) => { const f = desdeISO(iso); f.setHours(0, min, 0, 0); return f.getTime(); };

// Las tareas de un día, también las repetidas que aún no se han creado.
function tareasDe(d, iso) {
  const lista = d.tareas[iso] || [];
  const porCrear = (d.repetidas || [])
    .filter((r) => (r.generadoHasta || '') < iso && tocaEl(r, iso) && !lista.some((x) => x.repetidaId === r.id))
    .map((r) => ({ id: `r-${r.id}`, texto: r.texto, hora: r.hora, duracion: r.duracion, hecha: false }));
  return [...lista, ...porCrear];
}

function habitosPendientes(d, iso) {
  const lunes = inicioSemana(desdeISO(iso));
  return (d.habitos || []).filter((h) => {
    const e = estadoDia(d, h, iso);
    if (e.hecho || e.descanso) return false;
    const meta = h.metaSemanal || 7;
    if (meta >= 7) return true;
    const hechos = Array.from({ length: 7 }, (_, i) => aISO(sumarDias(lunes, i))).filter((x) => d.registrosHabitos?.[h.id]?.[x]).length;
    return hechos < meta;
  }).length;
}

// Lo de varios días solo avisa al empezar, y si tiene hora.
const sigue = (x) => x.dia > 1 || (!!x.cuando && x.inicio === '00:00');

export function proximosAvisos(d = datos(), ahora = Date.now()) {
  const a = ajustesAvisos(d);
  const hoy = hoyISO();
  const lista = [];
  for (let i = 0; i < DIAS; i += 1) {
    const iso = aISO(sumarDias(desdeISO(hoy), i));
    const tareas = tareasDe(d, iso).filter((x) => !x.hecha);
    const conHora = [
      ...tareas.filter((x) => x.hora).map((x) => ({ id: x.id, texto: x.texto, inicio: x.hora, fin: deMin(Math.min(aMin(x.hora) + duracionDe(x), 1439)) })),
      ...citasDelDia(d.horario, iso).map((x) => ({ id: x.id || x.nombre, texto: x.nombre, inicio: x.inicio, fin: x.fin, cuando: x.cuando, sigue: sigue(x) })),
      ...planesDelDia(iso, { soloAceptados: true }).map((x) => ({
        id: x.id, texto: `♥ ${x.titulo}`, inicio: x.inicio, fin: x.fin, cuando: x.cuando,
        sigue: sigue(x),
      })),
    ].sort((x, y) => x.inicio.localeCompare(y.inicio));

    if (a.antes !== null) {
      conHora.filter((x) => !x.sigue).forEach((x) => lista.push({
        cuando: momento(iso, aMin(x.inicio) - a.antes), id: `${x.id}-${iso}`, titulo: x.texto,
        cuerpo: `${x.cuando || `${x.inicio}–${x.fin}`}${a.antes ? ` · ${a.antes < 60 ? t('en {n} min', { n: a.antes }) : t('en 1 hora')}` : ''}`, url: '#/planner',
      }));
    }
    if (a.manana && (tareas.length || conHora.length)) {
      lista.push({
        cuando: momento(iso, aMin(a.manana)), id: `manana-${iso}`, titulo: t('Tu día de hoy'),
        cuerpo: [tareas.length ? tn(tareas.length, '{n} tarea', '{n} tareas') : '', ...conHora.slice(0, 3).map((x) => (x.sigue ? x.texto : `${x.inicio} ${x.texto}`))].filter(Boolean).join(' · '),
        url: '#/planner',
      });
    }
    if (a.noche) {
      const habitos = habitosPendientes(d, iso);
      if (tareas.length || habitos) {
        // De hoy se sabe lo que falta; de los demás días, no: un texto general.
        const falta = [tareas.length ? tn(tareas.length, '{n} tarea', '{n} tareas') : '', habitos ? tn(habitos, '{n} hábito', '{n} hábitos') : ''].filter(Boolean).join(' · ');
        lista.push({
          cuando: momento(iso, aMin(a.noche)), id: `noche-${iso}`, titulo: t('¿Cerramos el día?'),
          cuerpo: i === 0 ? t('Te queda: {x}', { x: falta }) : t('Marca lo que has hecho y descansa.'), url: '#/inicio',
        });
      }
    }
  }
  return lista.filter((x) => x.cuando > ahora).sort((x, y) => x.cuando - y.cuando).slice(0, MAXIMO);
}

// ---------- Mandar la lista cuando cambia algo ----------

let ultimoPlan = '';
let espera = null;

async function mandarPlan(ya = false) {
  const d = datos();
  const a = ajustesAvisos(d);
  if (!GOOGLE_SERVIDOR || !a.activos || estadoCuenta().fase !== 'dentro') return null;
  const plan = { avisos: proximosAvisos(d), idioma: idioma(), pareja: a.pareja };
  const firma = JSON.stringify(plan);
  if (!ya && firma === ultimoPlan) return null;
  const r = await servidor('plan', plan);
  if (r.error) return r.error;
  ultimoPlan = firma;
  return null;
}
function prontoPlan() {
  clearTimeout(espera);
  espera = setTimeout(() => mandarPlan(), 4000);
}

// Al abrir la app: si el navegador ha cambiado la dirección de este dispositivo, se apunta otra vez.
let revisado = false;
async function revisar() {
  if (revisado || !avisosAqui() || estadoCuenta().fase !== 'dentro') return;
  revisado = true;
  try {
    const s = await (await registro()).pushManager.getSubscription();
    if (s?.endpoint === localStorage.getItem(CLAVE)) return;
    const r = await servidor('clave');
    if (r.error || await suscribir(r.clave)) { revisado = false; return; }
    mandarPlan(true);
  } catch (error) { console.warn(error); }
}

// ---------- Avisar a la pareja ----------

// nosotros.js lanza 'contar-a-pareja' cuando algo se ha guardado de verdad en la nube.
function contarAPareja({ tipo, detalle = '' }) {
  if (!GOOGLE_SERVIDOR || !hayNosotros() || estadoCuenta().fase !== 'dentro') return;
  servidor('pareja', { para: otroEs(), tipo, nombre: datos().perfil.nombre?.trim() || '♥', detalle });
}

export function iniciarAvisos() {
  if (!GOOGLE_SERVIDOR) return;
  alCambiar((r) => { if (r !== 'error') prontoPlan(); });
  alCambiarNosotros(prontoPlan);
  alCambiarCuenta(() => { if (estadoCuenta().fase === 'dentro') { revisar(); prontoPlan(); } });
  document.addEventListener('visibilitychange', () => {
    // Al salir de la app no se espera: el móvil puede pararla enseguida.
    if (document.visibilityState === 'hidden') { clearTimeout(espera); mandarPlan(); } else prontoPlan();
  });
  window.addEventListener('contar-a-pareja', (e) => contarAPareja(e.detail));
  if (estadoCuenta().fase === 'dentro') { revisar(); prontoPlan(); }
}
