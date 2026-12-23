// =========================================================
//  SERVICE WORKER · hace que la app se abra sin conexión.
//  - Los archivos de la app: primero la red (así siempre ves la
//    última versión) y, si no hay conexión, la copia guardada.
//  - Tipografías y Firebase: la copia guardada, que no cambian.
//  Si cambias la lista de ARCHIVOS, sube VERSION.
// =========================================================

const VERSION = 'v51';
const CACHE = `ano-en-curso-${VERSION}`;

const ARCHIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/estilos.css',
  'iconos/icono-192.png',
  'iconos/favicon.png',
  'iconos/aviso.png',
  'js/app.js',
  'js/secciones.js',
  'js/ui.js',
  'js/iconos.js',
  'js/store.js',
  'js/sync.js',
  'js/firebase-config.js',
  'js/fechas.js',
  'js/tareas.js',
  'js/ficha.js',
  'js/dia-horas.js',
  'js/agenda.js',
  'js/apunte.js',
  'js/azar.js',
  'js/cuenta.js',
  'js/corral.js',
  'js/texto-rapido.js',
  'js/dinero.js',
  'js/metas.js',
  'js/retos.js',
  'js/juegos-datos.js',
  'js/frases.js',
  'js/vocabulario.js',
  'js/vocabulario-datos.js',
  'js/practica.js',
  'js/practica-vista.js',
  'js/conversaciones-datos.js',
  'js/teoria-griego.js',
  'js/teoria-espanol.js',
  'js/secciones/idiomas.js',
  'js/frases-datos.js',
  'js/examen.js',
  'js/anio.js',
  'js/notas.js',
  'js/listas.js',
  'js/habitos.js',
  'js/rutinas.js',
  'js/foco.js',
  'js/buscar.js',
  'js/repaso.js',
  'js/pelis-datos.js',
  'js/celebrar.js',
  'js/google.js',
  'js/google-config.js',
  'js/tarjeta-google.js',
  'js/avisos.js',
  'js/tarjeta-avisos.js',
  'js/perfil.js',
  'js/frases-notas.js',
  'js/frases-notas-el.js',
  'js/secciones/dinero.js',
  'js/areas.js',
  'js/calculos.js',
  'js/horario.js',
  'js/organizador.js',
  'js/repetidas.js',
  'js/calendario.js',
  'js/tema.js',
  'js/i18n.js',
  'js/pareja.js',
  'js/nosotros.js',
  'js/secciones/nosotros.js',
  'js/mes.js',
  'js/secciones/juegos.js',
  'js/juegos.js',
  'js/cubos.js',
  'js/monigote.js',
  'js/rio.js',
  'js/rio-cosas.js',
  'js/rio-vivo.js',
  'js/gestos.js',
  'js/monedas.js',
  'js/muebles.js',
  'js/casa.js',
  'js/secciones/casa.js',
  'js/edificios.js',
  'js/ciudad.js',
  'js/secciones/ciudad.js',
  'js/tarjeta-pareja.js',
  'js/idiomas/en.js',
  'js/idiomas/el.js',
  'js/secciones/horario.js',
  'js/secciones/inicio.js',
  'js/secciones/listas.js',
  'js/secciones/planner.js',
  'js/secciones/habitos.js',
  'js/secciones/areas.js',
  'js/secciones/objetivos.js',
  'js/secciones/bingo.js',
  'js/secciones/progreso.js',
  'js/secciones/revision.js',
  'js/secciones/ajustes.js',
];

self.addEventListener('install', (e) => {
  // Uno a uno: si falta algún archivo, el resto se guarda igual.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(ARCHIVOS.map((a) => c.add(a))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function primeroRed(peticion) {
  const cache = await caches.open(CACHE);
  try {
    const respuesta = await fetch(peticion);
    if (respuesta.ok) cache.put(peticion, respuesta.clone());
    return respuesta;
  } catch {
    const guardada = await cache.match(peticion, { ignoreSearch: true });
    if (guardada) return guardada;
    if (peticion.mode === 'navigate') return cache.match('index.html');
    throw new Error('Sin conexión');
  }
}

async function primeroCopia(peticion) {
  const cache = await caches.open(CACHE);
  const guardada = await cache.match(peticion);
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.ok || respuesta.type === 'opaque') cache.put(peticion, respuesta.clone());
  return respuesta;
}

// ---------- Avisos (js/avisos.js y servidor-google/worker.js) ----------

self.addEventListener('push', (e) => {
  let a = {};
  try { a = e.data.json(); } catch { /* sin contenido */ }
  e.waitUntil(self.registration.showNotification(a.titulo || 'Año en curso', {
    body: a.cuerpo || '', tag: a.id || undefined, renotify: !!a.id, icon: 'iconos/icono-192.png', badge: 'iconos/aviso.png', data: { url: a.url || '' },
  }));
});

// Al tocar un aviso: si la app está abierta, va a esa sección; si no, se abre ahí.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { url } = e.notification.data || {};
  const destino = new URL(/^#\/[a-z]+$/.test(url) ? url : './', self.registration.scope).href;
  e.waitUntil((async () => {
    const [ventana] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!ventana) { await self.clients.openWindow(destino); return; }
    await ventana.focus();
    ventana.postMessage({ ir: destino });
  })());
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    e.respondWith(primeroRed(request));
  } else if (
    url.hostname === 'fonts.googleapis.com'
    || url.hostname === 'fonts.gstatic.com'
    || url.pathname.startsWith('/firebasejs/')
  ) {
    e.respondWith(primeroCopia(request));
  }
  // El resto (Firebase: datos y acceso) va directo a la red.
});
