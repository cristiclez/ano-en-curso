// =========================================================
//  SINCRONIZACIÓN CON FIREBASE
//  - Cuenta: email y contraseña (Firebase Authentication).
//  - Datos: un documento por usuaria en Firestore,
//    usuarios/{uid} = { json, modificado, actualizado }.
//  - Los datos siguen guardándose al momento en este dispositivo
//    (store.js); aquí solo se suben y se bajan.
//  - Si las dos copias han cambiado, gana la más reciente.
//  - La primera vez que un dispositivo con datos entra en la
//    cuenta, se pregunta qué datos conservar.
// =========================================================

import { FIREBASE_CONFIG } from './firebase-config.js';
import { datos, alCambiar, aplicarRemoto, hayDatos } from './store.js';
import { t, locale } from './i18n.js';
import { usarNube } from './pareja.js';
import { usarNubeNosotros } from './nosotros.js';

const VERSION_FIREBASE = '13.5.0';
const urlModulo = (m) => `https://www.gstatic.com/firebasejs/${VERSION_FIREBASE}/firebase-${m}.js`;
const CLAVE_CUENTA = 'ano-en-curso:cuenta'; // uid con el que ya se sincronizó este dispositivo

// fase: 'sin-configurar' | 'cargando' | 'sin-conexion' | 'fuera' | 'dentro'
let cuenta = { fase: FIREBASE_CONFIG ? 'cargando' : 'sin-configurar', email: '', ultima: null, error: '' };
const oyentes = new Set();

let fbAuth, fbStore, auth, db;
let referencia = null;
let dejarDeEscuchar = null;
let temporizador = null;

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
}

// ---------- Subir y bajar ----------

function conectar(usuario) {
  referencia = fbStore.doc(db, 'usuarios', usuario.uid);
  actualizar({ fase: 'dentro', email: usuario.email, error: '' });
  const compartida = nubeCompartida(usuario.uid);
  usarNube(compartida);
  usarNubeNosotros(compartida);
  const primeraVez = localStorage.getItem(CLAVE_CUENTA) !== usuario.uid;

  dejarDeEscuchar = fbStore.onSnapshot(referencia, (foto) => {
    if (foto.metadata.hasPendingWrites) return; // es nuestro propio cambio, aún en camino

    if (!foto.exists()) {
      subir(); // cuenta nueva: se sube lo que hay aquí
    } else {
      const remoto = foto.data();
      const local = datos().modificado || 0;
      let usarRemoto = remoto.modificado > local;

      if (primeraVez && hayDatos() && remoto.modificado !== local) {
        const fecha = new Date(remoto.modificado).toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'short' });
        usarRemoto = confirm(
          `${t('Tu cuenta ya tiene datos (último cambio: {fecha}) y este dispositivo también.', { fecha })}\n\n`
          + `${t('Aceptar: usar los datos de la cuenta (recomendado).')}\n`
          + t('Cancelar: usar los de este dispositivo y subirlos a la cuenta.'),
        );
      }

      if (usarRemoto) {
        try {
          aplicarRemoto({ ...JSON.parse(remoto.json), modificado: remoto.modificado });
        } catch (error) {
          console.error('Los datos de la nube no se han podido leer', error);
        }
      } else if (remoto.modificado !== local) {
        subir();
      }
    }

    localStorage.setItem(CLAVE_CUENTA, usuario.uid);
    if (!foto.metadata.fromCache) actualizar({ ultima: new Date() });
  }, (error) => {
    console.error(error);
    actualizar({ error: t('No se ha podido sincronizar. Lo intentaré de nuevo.') });
  });
}

function desconectar() {
  usarNube(null);
  usarNubeNosotros(null);
  dejarDeEscuchar?.();
  dejarDeEscuchar = null;
  referencia = null;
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
  temporizador = setTimeout(subir, 800); // espera a que dejes de escribir
}

function subir() {
  if (!referencia) return;
  const d = datos();
  fbStore.setDoc(referencia, {
    json: JSON.stringify(d),
    modificado: d.modificado || Date.now(),
    actualizado: fbStore.serverTimestamp(),
  })
    .then(() => actualizar({ ultima: new Date(), error: '' }))
    .catch((error) => {
      console.error(error);
      actualizar({ error: t('No se ha podido subir el último cambio. Lo intentaré de nuevo.') });
    });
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
