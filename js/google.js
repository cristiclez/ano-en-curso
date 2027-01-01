// =========================================================
//  GOOGLE CALENDAR · en los dos sentidos, sin servidor.
//
//  De Google a la app: los eventos de los calendarios marcados se
//  ven en Mi agenda (en azul). No cierran horas:
//  se puede poner cosas encima y el organizador no los evita.
//
//  De la app a Google: cada tarea con hora y cada evento (cita suelta)
//  de hoy en adelante se apunta en el calendario principal, con una
//  etiqueta privada (app=anoEnCurso, tarea=id o cita=id). Si se cambia en la app, se
//  cambia en Google; si se cambia en Google (hora, día, duración o
//  texto), se cambia en la app; si se borra en un lado, se borra en
//  el otro. Gana el último que cambió.
//
//  El permiso de Google dura una hora y solo se puede pedir con un
//  toque («Conectar» / «Actualizar»). Mientras dura, los cambios de
//  la app se envían solos a los pocos segundos.
//
//  Con el servidor (GOOGLE_SERVIDOR, servidor-google/worker.js) se
//  conecta una vez: Google da un permiso largo, que el servidor
//  devuelve cifrado («llave», en datos().google.llave, sincronizada
//  entre dispositivos). Con ella, el servidor da permisos nuevos sin
//  ventanas, y la app se pone al día sola cada pocos minutos.
//
//  datos().google = {
//    cuenta, enviar: true|false (apuntar las tareas en Google),
//    calendarios: [ { id, nombre, color, usar } ],
//    eventos: { 'AAAA-MM-DD': [ { i: 'HH:MM', f: 'HH:MM', t: título, c: idCalendario } ] },
//    todoDia: { 'AAAA-MM-DD': [ { t: título, c: idCalendario } ] },
//    enviado: { 't:idTarea' | 'c:idCita': { ev: idEvento, firma, upd } }  lo último que se cuadró con Google
//    llave: el permiso largo cifrado (solo con servidor),
//    actualizado: marca de tiempo (ms) }
// =========================================================

import { datos, cambiar, alCambiar } from './store.js';
import { GOOGLE_CLIENT_ID, GOOGLE_SERVIDOR } from './google-config.js';
import { tokenFirebase, estadoCuenta, alCambiarCuenta } from './sync.js';
import { aISO, desdeISO, sumarDias, hoyISO } from './fechas.js';
import { ultimoDia, cuantosDias, buscarCita, tocaRepetida, unaVez } from './varios-dias.js';

const ALCANCE = 'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events';
const API = 'https://www.googleapis.com/calendar/v3';
const APP = 'anoEnCurso';
const MARCA_HECHA = '✓ ';

let cliente = null;
let clienteCodigo = null;
let esperandoCodigo = null;
let llaveNueva = null;
let cargando = null;
let token = '';
let caduca = 0;
let esperando = null;
let ocupado = false;
let temporizador = null;
const avisos = new Set();

export const googleDisponible = () => !!GOOGLE_CLIENT_ID;
export const googleConectado = (d = datos()) => !!d.google?.actualizado;
export const enviaTareas = (d = datos()) => d.google?.enviar !== false;
export const permisoVivo = () => !!token && Date.now() < caduca;
// Conectada a través del servidor: Google no vuelve a pedir permiso.
export const permisoLargo = (d = datos()) => !!GOOGLE_SERVIDOR && !!d.google?.llave;
const servidorListo = () => !!GOOGLE_SERVIDOR && estadoCuenta().fase === 'dentro';
export const sincronizando = () => ocupado;
// Para repintar la línea «Google» cuando empieza o acaba un envío.
export function alCambiarGoogle(fn) { avisos.add(fn); return () => avisos.delete(fn); }
const avisar = () => avisos.forEach((fn) => fn());

// Carga el script de Google (una vez). Conviene llamarlo al abrir la sección,
// para que al tocar el botón la ventana de Google salga al momento.
export function prepararGoogle() {
  if (!GOOGLE_CLIENT_ID) return Promise.resolve(false);
  cargando ||= new Promise((resolver, fallar) => {
    if (window.google?.accounts?.oauth2) { resolver(); return; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolver;
    s.onerror = () => { cargando = null; fallar(new Error('sin-script')); };
    document.head.append(s);
  }).then(() => {
    cliente = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: ALCANCE,
      callback: (r) => {
        if (r.error) { esperando?.(r.error); return; }
        token = r.access_token;
        caduca = Date.now() + (Number(r.expires_in) || 3600) * 1000 - 60000;
        esperando?.(null);
      },
      error_callback: (e) => esperando?.(e?.type || 'error'),
    });
    if (GOOGLE_SERVIDOR) {
      clienteCodigo = window.google.accounts.oauth2.initCodeClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: ALCANCE,
        ux_mode: 'popup',
        callback: (r) => esperandoCodigo?.(r.error ? { error: r.error } : { code: r.code }),
        error_callback: (e) => esperandoCodigo?.({ error: e?.type || 'error' }),
      });
    }
    return true;
  });
  return cargando.catch(() => false);
}

function guardarToken(r) {
  token = r.access_token;
  caduca = Date.now() + (Number(r.expires_in) || 3600) * 1000 - 60000;
}

async function alServidor(ruta, cuerpo) {
  const sesion = await tokenFirebase().catch(() => null);
  if (!sesion) return { error: 'sin-sesion' };
  try {
    const r = await fetch(`${GOOGLE_SERVIDOR.replace(/\/$/, '')}/${ruta}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sesion}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
    const respuesta = await r.json().catch(() => ({}));
    return r.ok ? respuesta : { error: respuesta.error || 'servidor' };
  } catch {
    return { error: 'sin-red' };
  }
}

// Sin ventanas: con la llave guardada, el servidor da un permiso nuevo. null si ha ido bien.
async function permisoSilencioso() {
  const llave = datos().google?.llave;
  if (!GOOGLE_SERVIDOR || !llave) return 'sin-llave';
  const r = await alServidor('token', { llave });
  if (r.error) {
    if (r.error === 'reconectar') cambiar((d) => { if (d.google) delete d.google.llave; }); // ya no vale: hay que conectar otra vez
    return r.error;
  }
  guardarToken(r);
  return null;
}

// Con servidor: Google pregunta una vez y da el permiso largo, que vuelve cifrado.
async function pedirPermisoLargo() {
  const r = await new Promise((resolver) => {
    esperandoCodigo = (x) => { esperandoCodigo = null; resolver(x); };
    clienteCodigo.requestCode();
  });
  if (r.error) return r.error;
  const s = await alServidor('conectar', { code: r.code });
  if (s.error) return s.error === 'otra-vez' ? 'otra-vez' : 'servidor';
  guardarToken(s);
  llaveNueva = s.llave;
  cambiar((d) => { if (d.google) d.google.llave = s.llave; });
  return null;
}

// Pide el permiso (abre la ventana de Google). Hay que llamarlo justo al tocar un botón.
function pedirPermiso() {
  if (!cliente) return Promise.resolve('cargando');
  if (clienteCodigo && servidorListo()) return pedirPermisoLargo();
  return new Promise((resolver) => {
    esperando = (error) => { esperando = null; resolver(error); };
    cliente.requestAccessToken({ prompt: googleConectado() ? '' : 'consent' });
  });
}

async function pedir(ruta, parametros = {}, { method = 'GET', body } = {}) {
  const url = new URL(`${API}${ruta}`);
  Object.entries(parametros).forEach(([k, v]) => url.searchParams.set(k, v));
  const r = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) { token = ''; throw new Error('caducado'); }
  if (method === 'DELETE' && (r.status === 404 || r.status === 410)) return null; // ya no estaba
  if (!r.ok) throw new Error(`google-${r.status}`);
  return r.status === 204 ? null : r.json();
}

const dos = (n) => String(n).padStart(2, '0');
const hhmm = (f) => `${dos(f.getHours())}:${dos(f.getMinutes())}`;
const local = (f) => `${aISO(f)}T${hhmm(f)}:00`;
const zona = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';
const aMinutos = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

// Reparte un evento con hora por los días que ocupa (si pasa de medianoche).
function trocear(inicio, fin, titulo, cal, eventos) {
  for (let dia = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate()); dia < fin; dia = sumarDias(dia, 1)) {
    const manana = sumarDias(dia, 1);
    const desde = inicio > dia ? inicio : dia;
    const hasta = fin < manana ? fin : manana;
    if (hasta <= desde) continue;
    (eventos[aISO(dia)] ||= []).push({ i: hhmm(desde), f: hasta >= manana ? '24:00' : hhmm(hasta), t: titulo, c: cal });
  }
}

// ---------- Tareas y eventos de la app ↔ Google ----------
// Cada cosa se reconoce por su clave: 't:<id>' (tarea) o 'c:<id>' (evento: una cita suelta de Mi horario).

const DIA = 24 * 60;
const duracion = (t) => Number(t.duracion) || 30;
// Un evento de días enteros va a Google como «todo el día».
const diasEnteros = (c) => c.clave.startsWith('c:') && c.hora === '00:00' && c.duracion % DIA === 0;
// Minutos de reloj entre dos momentos (sin que cuente el cambio de hora).
const deReloj = (f) => Date.UTC(f.getFullYear(), f.getMonth(), f.getDate(), f.getHours(), f.getMinutes()) / 60000;
const firma = (c) => [c.iso, c.hora, c.duracion, c.texto, c.hecha ? 1 : 0].join('|');
const aHHMM = (min) => `${dos(Math.floor(min / 60))}:${dos(min % 60)}`;

const deTarea = (iso, t) => ({ clave: `t:${t.id}`, iso, hora: t.hora, duracion: duracion(t), texto: t.texto, hecha: !!t.hecha });
const deCita = (p) => ({
  clave: `c:${p.id}`, iso: p.fecha, hora: p.inicio,
  // Si dura varios días, los minutos desde que empieza hasta que acaba (cada día, 24 h).
  duracion: Math.max(5, (cuantosDias(p) - 1) * DIA + aMinutos(p.fin) - aMinutos(p.inicio)), texto: p.nombre, hecha: false,
});

// Lo que hay ahora en la app con esa clave (o null si ya no está o no tiene hora).
function buscar(d, clave) {
  const id = clave.slice(2);
  if (clave.startsWith('c:')) {
    const r = buscarCita(d.horario, id);
    if (!r || (r.x.repite && !id.includes('@'))) return null; // las que se repiten van una a una
    return deCita(r.x.repite ? unaVez(r.x, r.iso) : r.x);
  }
  for (const [iso, lista] of Object.entries(d.tareas || {})) {
    const t = lista.find((x) => x.id === id);
    if (t) return t.hora ? deTarea(iso, t) : null;
  }
  return null;
}

// Lo que va a Google: tareas con hora y eventos, de hoy hasta dentro de 4 meses.
function cosasParaGoogle(d) {
  const desde = hoyISO();
  const hasta = aISO(new Date(new Date().getFullYear(), new Date().getMonth() + 4, 1));
  const dentro = (iso) => iso >= desde && iso < hasta;
  const r = [];
  Object.entries(d.tareas || {}).forEach(([iso, lista]) => {
    if (dentro(iso)) lista.filter((t) => t.hora).forEach((t) => r.push(deTarea(iso, t)));
  });
  (d.horario?.puntuales || []).filter((p) => p.id && p.repite).forEach((p) => {
    for (let iso = desde; iso < hasta; iso = aISO(sumarDias(desdeISO(iso), 1))) if (tocaRepetida(p, iso)) r.push(deCita(unaVez(p, iso)));
  });
  (d.horario?.puntuales || []).filter((p) => p.id && !p.repite && ultimoDia(p) >= desde && p.fecha < hasta).forEach((p) => r.push(deCita(p)));
  return r;
}

// Las claves antiguas (solo el id) eran tareas.
function enviadoDe(d) {
  const r = {};
  Object.entries(d.google?.enviado || {}).forEach(([k, v]) => { r[k.includes(':') ? k : `t:${k}`] = v; });
  return r;
}

function cuerpoEvento(c) {
  const inicio = new Date(`${c.iso}T${c.hora}:00`);
  const fin = new Date(inicio);
  fin.setMinutes(fin.getMinutes() + c.duracion); // hora de reloj
  const entero = diasEnteros(c);
  // El campo que no se usa va a null, por si el evento cambia de «con horas» a «todo el día» o al revés.
  const momento = (f) => (entero ? { date: aISO(f), dateTime: null, timeZone: null } : { dateTime: local(f), timeZone: zona(), date: null });
  const id = c.clave.slice(2);
  return {
    summary: (c.hecha ? MARCA_HECHA : '') + c.texto,
    start: momento(inicio),
    end: momento(fin),
    extendedProperties: { private: c.clave.startsWith('c:') ? { app: APP, cita: id } : { app: APP, tarea: id } },
  };
}

// ¿Hay algo de la app que aún no está en Google? (para enviarlo solo o avisar)
export function hayPendientes(d = datos()) {
  if (!googleConectado(d) || !enviaTareas(d)) return false;
  const enviado = enviadoDe(d);
  const ahora = cosasParaGoogle(d);
  if (ahora.some((c) => enviado[c.clave]?.firma !== firma(c))) return true;
  const claves = new Set(ahora.map((c) => c.clave));
  // Enviadas que ya no están (borradas, sin hora o pasadas a un mes lejano)
  return Object.keys(enviado).some((k) => !claves.has(k) && !buscar(d, k));
}

// Cuadra la app con sus eventos de Google. Devuelve { enviado, cambios } para guardarlo de una vez.
async function cuadrar(d) {
  const anterior = enviadoDe(d);
  const enviado = {};
  const cambios = []; // lo que llega de Google: { clave, iso, hora, duracion, texto, hecha } o { clave, borrar }
  const desde = new Date(`${hoyISO()}T00:00`);
  const hasta = new Date(desde.getFullYear(), desde.getMonth() + 4, 1);

  // Los eventos que puso la app (también los borrados en Google, para saberlo)
  const nuestros = [];
  let pagina = '';
  for (let vuelta = 0; vuelta < 5; vuelta += 1) {
    const r = await pedir('/calendars/primary/events', {
      privateExtendedProperty: `app=${APP}`, timeMin: desde.toISOString(), timeMax: hasta.toISOString(),
      singleEvents: 'true', showDeleted: 'true', maxResults: '2500',
      fields: 'nextPageToken,items(id,status,updated,summary,start,end,extendedProperties)',
      ...(pagina ? { pageToken: pagina } : {}),
    });
    nuestros.push(...(r.items || []));
    pagina = r.nextPageToken || '';
    if (!pagina) break;
  }

  const vistos = new Set();
  for (const ev of nuestros) {
    const etiqueta = ev.extendedProperties?.private || {};
    const clave = etiqueta.tarea ? `t:${etiqueta.tarea}` : etiqueta.cita ? `c:${etiqueta.cita}` : null;
    if (!clave) continue;
    const aqui = buscar(d, clave);
    const antes = anterior[clave];
    if (ev.status === 'cancelled') {
      // Borrado en Google: si la app no lo había cambiado desde entonces, se borra también aquí.
      if (antes?.ev === ev.id && aqui && firma(aqui) === antes.firma) cambios.push({ clave, borrar: true });
      continue;
    }
    if (vistos.has(clave) || !aqui || !enviaTareas(d)) {
      // Repetido, o ya no existe / no tiene hora / ya no se envía: fuera de Google.
      await pedir(`/calendars/primary/events/${encodeURIComponent(ev.id)}`, {}, { method: 'DELETE' });
      continue;
    }
    vistos.add(clave);
    const cambiadoEnGoogle = antes && antes.ev === ev.id && ev.updated !== antes.upd;
    const cambiadoAqui = !antes || antes.ev !== ev.id || firma(aqui) !== antes.firma;
    if (cambiadoEnGoogle && (ev.start?.dateTime || (ev.start?.date && clave.startsWith('c:')))) {
      // Gana Google: su día, hora, duración y texto pasan a la app.
      const inicio = ev.start.dateTime ? new Date(ev.start.dateTime) : desdeISO(ev.start.date);
      const fin = ev.end.dateTime ? new Date(ev.end.dateTime) : desdeISO(ev.end.date);
      const titulo = ev.summary || aqui.texto;
      const hecha = clave.startsWith('t:') && titulo.startsWith(MARCA_HECHA);
      const nueva = {
        clave, iso: aISO(inicio), hora: hhmm(inicio),
        duracion: Math.max(5, Math.round(deReloj(fin) - deReloj(inicio))),
        texto: (hecha ? titulo.slice(MARCA_HECHA.length) : titulo).trim() || aqui.texto, hecha,
      };
      cambios.push(nueva);
      enviado[clave] = { ev: ev.id, firma: firma(nueva), upd: ev.updated };
    } else if (cambiadoAqui) {
      const r = await pedir(`/calendars/primary/events/${encodeURIComponent(ev.id)}`, {}, { method: 'PATCH', body: cuerpoEvento(aqui) });
      enviado[clave] = { ev: ev.id, firma: firma(aqui), upd: r.updated };
    } else {
      enviado[clave] = antes;
    }
  }

  // Lo que aún no está en Google
  if (enviaTareas(d)) {
    for (const c of cosasParaGoogle(d)) {
      if (vistos.has(c.clave) || cambios.some((x) => x.clave === c.clave && x.borrar)) continue;
      const r = await pedir('/calendars/primary/events', {}, { method: 'POST', body: cuerpoEvento(c) });
      enviado[c.clave] = { ev: r.id, firma: firma(c), upd: r.updated };
    }
  }
  return { enviado, cambios };
}

// Pasa a la app lo que cambió en Google.
function aplicarCambios(d, cambios) {
  cambios.forEach((c) => {
    const id = c.clave.slice(2);
    if (c.clave.startsWith('c:')) {
      const lista = d.horario?.puntuales || [];
      let i = lista.findIndex((x) => x.id === id);
      const [serie, dia] = id.split('@');
      if (i < 0 && dia) {
        // Una vez de una cita que se repite: ese día sale de la serie y, si se ha cambiado, queda como cita suelta.
        const s = lista.find((x) => x.id === serie);
        if (!s) return;
        (s.saltar ||= []).push(dia);
        if (c.borrar) return;
        lista.push({ id, ...(s.nota ? { nota: s.nota } : {}) });
        i = lista.length - 1;
      }
      if (i < 0) return;
      if (c.borrar) { lista.splice(i, 1); return; }
      const total = aMinutos(c.hora) + c.duracion;
      const mas = Math.floor((total - 1) / DIA); // días de más
      delete lista[i].fechaFin;
      Object.assign(lista[i], {
        fecha: c.iso, inicio: c.hora, fin: aHHMM(total - mas * DIA), nombre: c.texto,
        ...(mas ? { fechaFin: aISO(sumarDias(desdeISO(c.iso), mas)) } : {}),
      });
      return;
    }
    for (const [iso, lista] of Object.entries(d.tareas || {})) {
      const t = lista.find((x) => x.id === id);
      if (!t) continue;
      if (c.borrar) lista.splice(lista.indexOf(t), 1);
      else {
        Object.assign(t, { hora: c.hora, duracion: c.duracion, texto: c.texto, hecha: c.hecha, fija: true });
        if (c.iso !== iso) {
          lista.splice(lista.indexOf(t), 1);
          (d.tareas[c.iso] ||= []).push(t);
        }
      }
      if (!lista.length) delete d.tareas[iso];
      return;
    }
  });
}

// ---------- Lectura ----------

// Lee calendarios y eventos y cuadra las tareas. null si ha ido bien; si no, lanza el error.
async function leer() {
  const lista = await pedir('/users/me/calendarList', { minAccessRole: 'freeBusyReader', maxResults: '100' });
  const antes = new Map((datos().google?.calendarios || []).map((c) => [c.id, c]));
  const calendarios = (lista.items || []).filter((c) => !c.deleted && !c.hidden).map((c) => ({
    id: c.id,
    nombre: c.summaryOverride || c.summary || c.id,
    color: c.backgroundColor || '#6FA9C6',
    // Lo que ya habías elegido se respeta; los nuevos, como en Google (marcados o no).
    usar: antes.has(c.id) ? antes.get(c.id).usar : c.selected !== false,
    principal: !!c.primary,
  }));
  const hoy = new Date();
  const desde = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const hasta = new Date(hoy.getFullYear(), hoy.getMonth() + 4, 1);
  const eventos = {};
  const todoDia = {};
  for (const cal of calendarios.filter((c) => c.usar)) {
    let pagina = '';
    for (let vuelta = 0; vuelta < 5; vuelta += 1) {
      const r = await pedir(`/calendars/${encodeURIComponent(cal.id)}/events`, {
        timeMin: desde.toISOString(), timeMax: hasta.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '2500',
        fields: 'nextPageToken,items(summary,start,end,transparency,status,attendees(self,responseStatus),extendedProperties)',
        ...(pagina ? { pageToken: pagina } : {}),
      });
      (r.items || []).forEach((e) => {
        if (e.status === 'cancelled') return;
        if (e.extendedProperties?.private?.app === APP) return; // los puso la app: ya salen como tareas o eventos
        if (e.attendees?.some((a) => a.self && a.responseStatus === 'declined')) return; // los que rechazaste
        const titulo = (e.summary || '').slice(0, 80);
        if (e.start?.date) {
          // Todo el día: solo se ve (cumpleaños, festivos…). end.date no se incluye.
          for (let f = new Date(`${e.start.date}T00:00`); aISO(f) < e.end.date; f = sumarDias(f, 1)) (todoDia[aISO(f)] ||= []).push({ t: titulo, c: cal.id });
          return;
        }
        if (e.transparency === 'transparent') return; // marcado como «disponible» en Google
        trocear(new Date(e.start.dateTime), new Date(e.end.dateTime), titulo, cal.id, eventos);
      });
      pagina = r.nextPageToken || '';
      if (!pagina) break;
    }
  }
  Object.values(eventos).forEach((l) => l.sort((a, b) => a.i.localeCompare(b.i)));
  const { enviado, cambios } = await cuadrar(datos());
  cambiar((d) => {
    aplicarCambios(d, cambios);
    d.google = {
      cuenta: calendarios.find((c) => c.principal)?.id || d.google?.cuenta || '',
      enviar: enviaTareas(d),
      calendarios: calendarios.map(({ principal, ...c }) => c),
      eventos, todoDia, enviado, actualizado: Date.now(),
      ...(llaveNueva || d.google?.llave ? { llave: llaveNueva || d.google.llave } : {}),
    };
    llaveNueva = null;
  });
  return null;
}

// Solo envía lo que cambió en la app (sin volver a leer los calendarios).
async function enviarPendientes() {
  const { enviado, cambios } = await cuadrar(datos());
  cambiar((d) => {
    if (!d.google) return;
    aplicarCambios(d, cambios);
    d.google.enviado = enviado;
  });
}

async function conPermiso(tarea, pedirSiHaceFalta) {
  if (!GOOGLE_CLIENT_ID) return 'error';
  if (!permisoVivo()) {
    // Con la llave del servidor, sin ventanas; y si no hay o ya no vale, con la ventana de Google.
    const sinVentana = permisoLargo() ? await permisoSilencioso() : 'sin-llave';
    if (sinVentana) {
      if (!pedirSiHaceFalta) return 'sin-permiso';
      const error = await pedirPermiso();
      if (error) return error;
    }
  }
  ocupado = true;
  avisar();
  try {
    await tarea();
    return null;
  } catch (e) {
    console.warn(e);
    if (e.message === 'caducado' && (pedirSiHaceFalta || permisoLargo())) {
      const error = (permisoLargo() && !(await permisoSilencioso())) ? null : pedirSiHaceFalta ? await pedirPermiso() : 'sin-permiso';
      if (error) return error;
      try { await tarea(); return null; } catch { return 'error'; }
    }
    return 'error';
  } finally {
    ocupado = false;
    avisar();
  }
}

// Conecta o actualiza (lee y cuadra). Llamarlo al tocar un botón (puede abrir la ventana de Google).
// Devuelve null o un código de error: 'popup_closed', 'access_denied', 'popup_failed_to_open', 'cargando', 'error'.
export const actualizarGoogle = () => conPermiso(leer, true);

// Mientras dura el permiso, lo que cambias en la app se envía solo a los 3 segundos.
if (GOOGLE_CLIENT_ID) {
  alCambiar((motivo) => {
    if (motivo === 'remoto' || ocupado || (!permisoVivo() && !permisoLargo()) || !hayPendientes()) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { if (!ocupado && hayPendientes()) conPermiso(enviarPendientes, false); }, 3000);
  });
}

// Con el servidor, la app se pone al día sola: al abrirla, al volver a ella y cada 5 minutos
// (si hace 10 minutos o más de la última vez).
if (GOOGLE_CLIENT_ID && GOOGLE_SERVIDOR) {
  const ponerAlDia = () => {
    if (document.visibilityState !== 'visible' || ocupado || !permisoLargo() || estadoCuenta().fase !== 'dentro') return;
    if ((minutosDesdeGoogle() ?? 99) < 10) return;
    conPermiso(leer, false);
  };
  setTimeout(() => alCambiarCuenta(ponerAlDia), 0); // después de cargar sync.js (se importan en círculo)
  document.addEventListener('visibilitychange', ponerAlDia);
  setInterval(ponerAlDia, 5 * 60000);
}

// Elegir qué calendarios cuentan. Se vuelve a leer al «Actualizar».
export function usarCalendario(id, usar) {
  cambiar((d) => {
    const c = d.google?.calendarios?.find((x) => x.id === id);
    if (c) c.usar = usar;
  });
}

// Apuntar (o dejar de apuntar) las tareas con hora en Google. Al quitarlo, se borran de Google al actualizar.
export function enviarTareas(si) {
  cambiar((d) => { if (d.google) d.google.enviar = si; });
}

// Desconecta: quita el permiso en Google y borra la copia de los eventos (los eventos de tus tareas se quedan en Google).
export function desconectarGoogle() {
  const llave = datos().google?.llave;
  if (llave && GOOGLE_SERVIDOR) alServidor('desconectar', { llave });
  else if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  llaveNueva = null;
  token = '';
  caduca = 0;
  cambiar((d) => { delete d.google; });
}

// ---------- Para el resto de la app ----------

const usados = (d) => new Set((d.google?.calendarios || []).filter((c) => c.usar).map((c) => c.id));

// Eventos con hora de un día: [{ nombre, inicio, fin }] (en minutos).
export function eventosGoogle(d, iso) {
  if (!d.google) return [];
  const si = usados(d);
  return (d.google.eventos?.[iso] || []).filter((e) => si.has(e.c))
    .map((e) => ({ nombre: e.t || 'Google', inicio: aMinutos(e.i), fin: aMinutos(e.f) }));
}

// Eventos de todo el día: [título]
export function todoElDiaGoogle(d, iso) {
  if (!d.google) return [];
  const si = usados(d);
  return (d.google.todoDia?.[iso] || []).filter((e) => si.has(e.c)).map((e) => e.t);
}

// Minutos desde la última vez que se leyó (para «hace 2 h»).
export const minutosDesdeGoogle = (d = datos()) => (d.google?.actualizado ? Math.round((Date.now() - d.google.actualizado) / 60000) : null);
