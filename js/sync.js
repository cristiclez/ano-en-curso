// =========================================================
//  SINCRONIZACIÓN CON FIREBASE
//  - Cuenta: email y contraseña (Firebase Authentication).
//  - Datos: un documento por usuaria en Firestore,
//    usuarios/{uid} = { json, modificado, actualizado }.
//  - Los datos siguen guardándose al momento en este dispositivo
//    (store.js); aquí solo se suben y se bajan.
//  - Si han cambiado los dos dispositivos, se juntan los cambios
//    (js/mezclar.js). Para saber quién ha cambiado qué, aquí se guarda
//    la BASE: lo último que este dispositivo compartió con la nube.
//  - Nunca se sube nada sin haber leído antes lo que hay en la nube:
//    cada subida es una transacción (leer, juntar y escribir).
//  - La primera vez que un dispositivo con datos entra en la
//    cuenta, se pregunta si juntarlos o usar los de la cuenta.
// =========================================================

import { FIREBASE_CONFIG } from './firebase-config.js';
import {
  datos, alCambiar, aplicarRemoto, hayDatos, refrescar, vacio, copiaAlArrancar,
} from './store.js';
import { mezclar, mismosDatos } from './mezclar.js';
import { copiaAntes, copiaDelDia } from './copias.js';
import { t, locale } from './i18n.js';
import { usarNube } from './pareja.js';
import { usarNubeNosotros } from './nosotros.js';

const VERSION_FIREBASE = '13.5.0';
const urlModulo = (m) => `https://www.gstatic.com/firebasejs/${VERSION_FIREBASE}/firebase-${m}.js`;
const CLAVE_CUENTA = 'ano-en-curso:cuenta'; // uid con el que ya se sincronizó este dispositivo

const CLAVE_BASE = 'ano-en-curso:base'; // { uid, datos, dudosa? }

// fase: 'sin-configurar' | 'cargando' | 'sin-conexion' | 'fuera' | 'dentro'
let cuenta = { fase: FIREBASE_CONFIG ? 'cargando' : 'sin-configurar', email: '', ultima: null, error: '' };
const oyentes = new Set();

let fbAuth, fbStore, auth, db;
let referencia = null;
let dejarDeEscuchar = null;
let temporizador = null;
let listo = false; // true cuando ya se ha leído la nube: hasta entonces no se sube nada
let subiendo = null; // la subida en marcha
let otraVez = false; // ha cambiado algo mientras tanto

copiaDelDia().catch((e) => console.warn('No se ha podido guardar la copia del día', e));
// Los dispositivos que ya sincronizaban antes de existir la base: vale lo que tenían al abrir.
if (localStorage.getItem(CLAVE_CUENTA) && !localStorage.getItem(CLAVE_BASE) && copiaAlArrancar) {
  try {
    guardarBase(localStorage.getItem(CLAVE_CUENTA), JSON.parse(copiaAlArrancar), true);
  } catch { /* una copia ilegible no sirve de base */ }
}

function actualizar(cambios) {
  cuenta = { ...cuenta, ...cambios };
  oyentes.forEach((fn) => fn(cuenta));
}

export function estadoCuenta() {
  return cuenta;
}

export function alCambiarCuenta(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

// ---------- Arranque ----------

export async function iniciarSync() {
  if (!FIREBASE_CONFIG) return;
  let fbApp;
  try {
    [fbApp, fbAuth, fbStore] = await Promise.all(['app', 'auth', 'firestore'].map((m) => import(urlModulo(m))));
  } catch (error) {
    console.warn('Firebase no se ha podido cargar (¿sin conexión?)', error);
    actualizar({ fase: 'sin-conexion' });
    return;
  }
  const app = fbApp.initializeApp(FIREBASE_CONFIG);
  auth = fbAuth.getAuth(app);
  db = fbStore.initializeFirestore(app, {
    localCache: fbStore.persistentLocalCache({ tabManager: fbStore.persistentMultipleTabManager() }),
  });

  fbAuth.onAuthStateChanged(auth, (usuario) => {
    if (usuario) conectar(usuario);
    else desconectar();
  });

  // Cada cambio hecho aquí se sube (los que llegan de la nube, no).
  alCambiar((resultado) => {
    if (resultado !== 'remoto' && referencia) programarSubida();
  });
  // Al salir de la app se sube lo que falte sin esperar; al volver, o si vuelve internet, también.
  document.addEventListener('visibilitychange', () => subir());
  window.addEventListener('online', () => subir());
}

// ---------- Subir y bajar ----------

function conectar(usuario) {
  referencia = fbStore.doc(db, 'usuarios', usuario.uid);
  actualizar({ fase: 'dentro', email: usuario.email, error: '' });
  const compartida = nubeCompartida(usuario.uid);
  usarNube(compartida);
  usarNubeNosotros(compartida);
  listo = false;

  // includeMetadataChanges: avisa también cuando la foto pasa de ser la guardada a ser la de verdad.
  dejarDeEscuchar = fbStore.onSnapshot(referencia, { includeMetadataChanges: true }, (foto) => {
    if (foto.metadata.hasPendingWrites || foto.metadata.fromCache) return; // solo vale lo que dice la nube
    if (!foto.exists()) {
      localStorage.setItem(CLAVE_CUENTA, usuario.uid);
      listo = true;
      subir(); // cuenta nueva: se sube lo que hay aquí
      return;
    }
    const nube = leerNube(foto.data());
    if (!nube) { actualizar({ error: t('No se ha podido sincronizar. Lo intentaré de nuevo.') }); return; }
    const faltaSubir = recibir(usuario.uid, nube);
    localStorage.setItem(CLAVE_CUENTA, usuario.uid);
    listo = true;
    actualizar({ ultima: new Date(), error: '' });
    if (faltaSubir) programarSubida();
  }, (error) => {
    console.error(error);
    actualizar({ error: t('No se ha podido sincronizar. Lo intentaré de nuevo.') });
  });
}

// Lo que hay en la nube, o null si no se entiende (entonces no se toca nada).
function leerNube(doc) {
  try {
    const d = JSON.parse(doc.json);
    return d && typeof d === 'object' ? { ...vacio(), ...d, modificado: doc.modificado || 0 } : null;
  } catch (error) {
    console.error('Los datos de la nube no se han podido leer', error);
    return null;
  }
}

function guardarBase(uid, d, dudosa = false) {
  try {
    localStorage.setItem(CLAVE_BASE, JSON.stringify({ uid, datos: d, ...(dudosa ? { dudosa } : {}) }));
  } catch (error) {
    console.warn(error); // se queda la anterior: al juntar, como mucho reaparece algo borrado
  }
}

// La base guardada de esta cuenta: { uid, datos, dudosa? } o null.
function leerBase(uid) {
  try {
    const b = JSON.parse(localStorage.getItem(CLAVE_BASE));
    return b?.uid === uid && b.datos ? b : null;
  } catch { return null; }
}

// Sin base (o si no es de fiar), se junta todo lo de los dos.
const baseCon = (b, nube) => (!b || (b.dudosa && (b.datos.modificado || 0) > nube.modificado)
  ? vacio() : { ...vacio(), ...b.datos });

const copiaDe = (d) => JSON.parse(JSON.stringify(d));

// Junta lo que llega con lo de aquí. Devuelve true si aquí hay algo que la nube no tiene.
function recibir(uid, nube) {
  refrescar();
  const mio = copiaDe(datos());
  let juntos;
  const primeraVez = localStorage.getItem(CLAVE_CUENTA) !== uid;
  if (primeraVez && hayDatos() && !mismosDatos(mio, nube)) {
    const fecha = new Date(nube.modificado).toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'short' });
    copiaAntes();
    juntos = confirm(
      `${t('Tu cuenta ya tiene datos (último cambio: {fecha}) y este dispositivo también.', { fecha })}\n\n`
      + `${t('Aceptar: usar los datos de la cuenta (recomendado).')}\n`
      + t('Cancelar: juntar los de la cuenta y los de este dispositivo.'),
    ) ? nube : mezclar(vacio(), mio, nube);
  } else {
    const base = primeraVez ? null : leerBase(uid);
    // Una foto más vieja que la base llega tarde: hacerle caso sería deshacer lo último.
    if (base && !base.dudosa && nube.modificado <= (base.datos.modificado || 0)) return !mismosDatos(mio, baseCon(base, nube));
    juntos = primeraVez ? nube : mezclar(baseCon(base, nube), mio, nube);
  }
  // Primero los datos y luego la base: si se cierra la app en medio, no se pierde nada.
  if (!mismosDatos(juntos, mio)) aplicarRemoto(juntos);
  guardarBase(uid, nube);
  return !mismosDatos(juntos, nube);
}

function desconectar() {
  usarNube(null);
  usarNubeNosotros(null);
  dejarDeEscuchar?.();
  dejarDeEscuchar = null;
  referencia = null;
  listo = false;
  clearTimeout(temporizador);
  actualizar({ fase: 'fuera', email: '', ultima: null });
}

// Lo que se comparte con la pareja (ver js/pareja.js): compartido/{uid} y codigos/{CODIGO}.
function nubeCompartida(uid) {
  const {
    doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp, deleteField,
  } = fbStore;
  const codigo = (c) => doc(db, 'codigos', c);
  const escuchar = (ref, fn, fnError = (e) => console.warn(e)) => onSnapshot(
    ref, (foto) => fn(foto.exists() ? foto.data() : null), fnError,
  );
  return {
    uid,
    publicar: (contenido) => setDoc(doc(db, 'compartido', uid), { ...contenido, actualizado: serverTimestamp() }),
    crearCodigo: (c, datosCodigo) => setDoc(codigo(c), datosCodigo),
    leerCodigo: async (c) => { const foto = await getDoc(codigo(c)); return foto.exists() ? foto.data() : null; },
    aceptarCodigo: (c, cambios) => updateDoc(codigo(c), cambios),
    borrarCodigo: (c) => deleteDoc(codigo(c)),
    escucharCodigo: (c, fn) => escuchar(codigo(c), fn),
    escucharPareja: (otro, fn, fnError) => escuchar(doc(db, 'compartido', otro), fn, fnError),
    // parejas/{id}: planes juntos y fechas especiales (ver js/nosotros.js)
    escribirNosotros: (id, miembros, mapa, clave, valor) => (valor
      ? setDoc(doc(db, 'parejas', id), { miembros, [mapa]: { [clave]: valor } }, { merge: true })
      : updateDoc(doc(db, 'parejas', id), { [`${mapa}.${clave}`]: deleteField() })),
    escucharNosotros: (id, fn, fnError) => escuchar(doc(db, 'parejas', id), fn, fnError),
  };
}

function programarSubida() {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => subir(), 800); // espera a que dejes de escribir
}

// Lee la nube, junta lo de aquí y lo escribe, todo de una vez.
async function subir() {
  if (!referencia || !listo) return;
  if (subiendo) { otraVez = true; return; }
  clearTimeout(temporizador);
  refrescar();
  const ref = referencia;
  const { uid } = auth.currentUser || {};
  const antes = copiaDe(datos());
  const base = uid ? leerBase(uid) : null; // la de ahora mismo: la pareja de «antes»
  if (!uid || (base && !base.dudosa && mismosDatos(antes, baseCon(base)))) return; // no hay nada nuevo

  const turno = {};
  subiendo = turno;
  // Con mala cobertura puede no contestar nunca: pasado un rato se vuelve a intentar.
  const limite = setTimeout(() => { if (subiendo === turno) { subiendo = null; programarSubida(); } }, 40000);
  try {
    let juntos;
    await fbStore.runTransaction(db, async (tr) => {
      const foto = await tr.get(ref);
      const nube = foto.exists() ? leerNube(foto.data()) : null;
      if (foto.exists() && !nube) throw new Error('nube-ilegible');
      juntos = nube ? mezclar(baseCon(base, nube), antes, nube) : antes;
      if (nube && mismosDatos(juntos, nube)) { juntos = nube; return; }
      // Siempre más que lo anterior, aunque los relojes de los dos dispositivos no vayan iguales.
      juntos = { ...juntos, modificado: Math.max(Date.now(), (nube?.modificado || 0) + 1) };
      tr.set(ref, { json: JSON.stringify(juntos), modificado: juntos.modificado, actualizado: fbStore.serverTimestamp() });
    });
    if (referencia !== ref) return; // se ha cerrado la sesión mientras tanto
    // Lo que se haya tocado mientras se subía se respeta.
    refrescar();
    const ahora = copiaDe(datos());
    const final = mismosDatos(ahora, antes) ? juntos : mezclar(antes, ahora, juntos);
    if (!mismosDatos(final, ahora)) aplicarRemoto(final);
    guardarBase(uid, juntos);
    if (!mismosDatos(final, juntos)) otraVez = true;
    actualizar({ ultima: new Date(), error: '' });
  } catch (error) {
    console.warn('No se ha podido subir', error);
    if (referencia !== ref) return;
    // Sin internet no es un error: lo pendiente está guardado aquí y se sube al volver.
    const sinRed = !navigator.onLine || ['unavailable', 'deadline-exceeded'].includes(error?.code);
    if (!sinRed) actualizar({ error: t('No se ha podido subir el último cambio. Lo intentaré de nuevo.') });
    setTimeout(() => subir(), 30000);
  } finally {
    clearTimeout(limite);
    if (subiendo === turno) subiendo = null;
    if (otraVez) { otraVez = false; if (referencia) programarSubida(); }
  }
}

// ---------- Cuenta ----------

const MENSAJES = {
  'auth/invalid-email': 'Ese email no parece correcto.',
  'auth/missing-password': 'Escribe tu contraseña.',
  'auth/invalid-credential': 'El email o la contraseña no coinciden.',
  'auth/wrong-password': 'El email o la contraseña no coinciden.',
  'auth/user-not-found': 'No hay ninguna cuenta con ese email.',
  'auth/email-already-in-use': 'Ya hay una cuenta con ese email. Pulsa «Entrar».',
  'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
  'auth/network-request-failed': 'No hay conexión a internet.',
};
const traducir = (error) => t(MENSAJES[error?.code] || 'Algo ha fallado. Inténtalo de nuevo.');

async function intentar(accion) {
  try {
    await accion();
    actualizar({ error: '' });
    return null;
  } catch (error) {
    console.warn(error);
    return traducir(error);
  }
}

export const entrar = (email, clave) => intentar(() => fbAuth.signInWithEmailAndPassword(auth, email, clave));
export const crearCuenta = (email, clave) => intentar(() => fbAuth.createUserWithEmailAndPassword(auth, email, clave));
export const recordarClave = (email) => intentar(() => fbAuth.sendPasswordResetEmail(auth, email));
export const salir = () => intentar(() => fbAuth.signOut(auth));

// La prueba de que eres tú (para el servidor de Google). null si no has entrado.
export const tokenFirebase = () => (auth?.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null));
