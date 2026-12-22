// =========================================================
//  SERVIDOR DE GOOGLE · «Año en curso»  (Cloudflare Worker)
//
//  Para que Google Calendar no pida permiso cada hora.
//  Google da a la app un «permiso largo» (refresh token) que
//  solo se puede usar junto con la clave secreta del proyecto.
//  Esa clave vive aquí, en Cloudflare, como secreto
//  GOOGLE_CLIENT_SECRET, y nunca sale de aquí.
//
//  El permiso largo no se guarda en el servidor: se devuelve
//  cifrado a la app («llave»), que lo guarda en tus datos. Sin
//  este servidor no sirve de nada, y el servidor solo lo usa si
//  quien lo pide ha entrado en la app con la misma cuenta
//  (se comprueba su sesión de Firebase).
//
//  POST /conectar     { code }   → { access_token, expires_in, llave }
//  POST /token        { llave }  → { access_token, expires_in }
//  POST /desconectar  { llave }  → { ok }
//  Siempre con la cabecera  Authorization: Bearer <sesión de Firebase>
//
//  AVISOS EN EL MÓVIL (Web Push), con la base de datos D1 enlazada como DB
//  y un «Cron Trigger» cada minuto (* * * * *):
//  POST /avisos/clave   {}                              → { clave } (pública)
//  POST /avisos/alta    { suscripcion }                 → { ok }   este dispositivo recibe avisos
//  POST /avisos/baja    { endpoint }                    → { ok }
//  POST /avisos/plan    { avisos, idioma, pareja }      → { ok }   los próximos avisos, ya escritos por la app
//  POST /avisos/probar  { endpoint, titulo, cuerpo }    → { ok }
//  POST /avisos/pareja  { para, tipo, nombre, detalle } → { ok }   solo si esa persona te tiene como pareja
//  Lo que se guarda: la dirección de avisos de cada dispositivo y los próximos avisos, cifrados.
//  Las tablas y las claves de los avisos se crean solas la primera vez.
//
//  Nada que cambiar aquí: solo hace falta el secreto GOOGLE_CLIENT_SECRET
//  y, para los avisos, el enlace DB y el cron.
// =========================================================

const CLIENT_ID = '615648637900-74v3vudfgjhtkocm2ifo0a4eakegjv2v.apps.googleusercontent.com';
const PROYECTO_FIREBASE = 'anoencurso';
const ORIGENES = ['https://cristiclez.github.io', 'http://127.0.0.1:5500'];
const CLAVES_FIREBASE = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOCAR = 'https://oauth2.googleapis.com/revoke';

export default {
  async fetch(peticion, env) {
    const origen = peticion.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const responder = (objeto, estado = 200) => new Response(JSON.stringify(objeto), {
      status: estado, headers: { ...cors, 'Content-Type': 'application/json' },
    });

    if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const ruta = new URL(peticion.url).pathname;
    if (peticion.method === 'GET' && ruta === '/') {
      return responder({ ok: true, app: 'ano-en-curso', listo: !!env.GOOGLE_CLIENT_SECRET, avisos: !!env.DB, cron: await ultimoCron(env) });
    }
    if (peticion.method !== 'POST' || !ORIGENES.includes(origen)) return responder({ error: 'no-permitido' }, 403);
    if (!env.GOOGLE_CLIENT_SECRET) return responder({ error: 'falta-secreto' }, 500);

    let uid;
    try { uid = await quienEs(peticion.headers.get('Authorization') || ''); } catch { return responder({ error: 'sin-sesion' }, 401); }
    let cuerpo = {};
    try { cuerpo = await peticion.json(); } catch { /* vacío */ }
    const clave = await claveCifrado(env.GOOGLE_CLIENT_SECRET);

    try {
      if (ruta.startsWith('/avisos/')) {
        if (!env.DB) return responder({ error: 'sin-avisos' }, 503);
        const [objeto, estado] = await avisos(ruta.slice(8), uid, cuerpo, env, peticion.headers.get('Authorization'));
        return responder(objeto, estado);
      }

      if (ruta === '/conectar') {
        if (typeof cuerpo.code !== 'string') return responder({ error: 'sin-codigo' }, 400);
        const r = await pedirAGoogle({
          code: cuerpo.code, client_id: CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: 'postmessage', grant_type: 'authorization_code',
        });
        if (!r.ok) return responder({ error: 'codigo-no-valido' }, 400);
        if (!r.datos.refresh_token) {
          // Google ya había dado permiso antes y no manda el permiso largo: se quita el permiso
          // viejo para que, al conectar otra vez, Google lo pregunte de nuevo y sí lo mande.
          await fetch(GOOGLE_REVOCAR, { method: 'POST', body: new URLSearchParams({ token: r.datos.access_token }) });
          return responder({ error: 'otra-vez' }, 409);
        }
        return responder({
          access_token: r.datos.access_token,
          expires_in: r.datos.expires_in,
          llave: await cifrar(clave, uid, r.datos.refresh_token),
        });
      }

      if (ruta === '/token' || ruta === '/desconectar') {
        let refresco;
        try { refresco = await descifrar(clave, uid, String(cuerpo.llave || '')); } catch { return responder({ error: 'reconectar' }, 401); }
        if (ruta === '/desconectar') {
          await fetch(GOOGLE_REVOCAR, { method: 'POST', body: new URLSearchParams({ token: refresco }) });
          return responder({ ok: true });
        }
        const r = await pedirAGoogle({
          refresh_token: refresco, client_id: CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: 'refresh_token',
        });
        if (!r.ok) return responder({ error: r.datos.error === 'invalid_grant' ? 'reconectar' : 'google' }, r.datos.error === 'invalid_grant' ? 401 : 502);
        return responder({ access_token: r.datos.access_token, expires_in: r.datos.expires_in });
      }
    } catch {
      return responder({ error: 'error' }, 500);
    }
    return responder({ error: 'no-existe' }, 404);
  },

  // Cada minuto: manda los avisos a los que les ha llegado la hora.
  async scheduled(evento, env) {
    if (env.DB && env.GOOGLE_CLIENT_SECRET) await mandarLosQueTocan(env);
  },
};

async function pedirAGoogle(campos) {
  const r = await fetch(GOOGLE_TOKEN, { method: 'POST', body: new URLSearchParams(campos) });
  let datos = {};
  try { datos = await r.json(); } catch { /* vacío */ }
  return { ok: r.ok, datos };
}

// ---------- Quién pide: su sesión de Firebase ----------

const b64url = (texto) => Uint8Array.from(atob(texto.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((texto.length + 3) % 4)), (c) => c.charCodeAt(0));
const aB64url = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const leerJSON = (parte) => JSON.parse(new TextDecoder().decode(b64url(parte)));

let claves = null;
let clavesHasta = 0;
async function clavesFirebase() {
  if (claves && Date.now() < clavesHasta) return claves;
  const r = await fetch(CLAVES_FIREBASE);
  const { keys } = await r.json();
  claves = Object.fromEntries(keys.map((k) => [k.kid, k]));
  clavesHasta = Date.now() + 60 * 60 * 1000;
  return claves;
}

async function quienEs(cabecera) {
  const [cabeza, carga, firma] = cabecera.replace(/^Bearer\s+/i, '').split('.');
  const h = leerJSON(cabeza);
  const p = leerJSON(carga);
  if (h.alg !== 'RS256') throw new Error('alg');
  const jwk = (await clavesFirebase())[h.kid];
  if (!jwk) throw new Error('kid');
  const llavePublica = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const valida = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', llavePublica, b64url(firma), new TextEncoder().encode(`${cabeza}.${carga}`));
  const ahora = Date.now() / 1000;
  if (!valida || p.aud !== PROYECTO_FIREBASE || p.iss !== `https://securetoken.google.com/${PROYECTO_FIREBASE}`
    || !(p.exp > ahora) || p.iat > ahora + 300 || typeof p.sub !== 'string' || !p.sub) throw new Error('sesion');
  return p.sub;
}

// ---------- La llave: el permiso largo, cifrado para esa cuenta ----------

async function claveCifrado(secreto, para = 'llave-google') {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('ano-en-curso'), info: new TextEncoder().encode(para) },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

async function cifrar(clave, uid, texto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(uid) }, clave, new TextEncoder().encode(texto),
  ));
  const todo = new Uint8Array(iv.length + cifrado.length);
  todo.set(iv);
  todo.set(cifrado, iv.length);
  return aB64url(todo);
}

async function descifrar(clave, uid, llave) {
  const todo = b64url(llave);
  const texto = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: todo.slice(0, 12), additionalData: new TextEncoder().encode(uid) }, clave, todo.slice(12),
  );
  return new TextDecoder().decode(texto);
}

// =========================================================
//  AVISOS EN EL MÓVIL
// =========================================================

const MAX_AVISOS = 200;
const MAX_DISPOSITIVOS = 10;
const TARDE = 30 * 60 * 1000; // un aviso con más de media hora de retraso ya no se manda
// Solo los servicios de avisos de los navegadores (el servidor no llama a ninguna otra dirección).
const SERVICIOS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];

const TEXTOS_PAREJA = {
  propuesta: { es: '{n} te propone un plan', en: '{n} suggests a plan', el: 'Πρόταση για σχέδιο από {n}' },
  aceptado: { es: '{n} ha aceptado tu plan', en: '{n} accepted your plan', el: 'Το σχέδιό σου έγινε δεκτό από {n}' },
  respuesta: { es: '{n} ha contestado la pregunta de hoy', en: "{n} answered today's question", el: 'Νέα απάντηση στην ερώτηση της ημέρας από {n}' },
  frase: { es: '{n} te recomienda una frase', en: '{n} recommends a phrase for you', el: 'Νέα φράση για σένα από {n}' },
  nota: { es: '{n} te ha dejado una nota', en: '{n} left you a note', el: 'Νέο σημείωμα από {n}' },
};

let tablasListas = false;
async function tablas(db) {
  if (tablasListas) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS dispositivos (endpoint TEXT PRIMARY KEY, uid TEXT, p256dh TEXT, auth TEXT, creado INTEGER)'),
    db.prepare('CREATE INDEX IF NOT EXISTS por_uid ON dispositivos (uid)'),
    db.prepare("CREATE TABLE IF NOT EXISTS planes (uid TEXT PRIMARY KEY, plan TEXT, proximo INTEGER, enviado INTEGER DEFAULT 0, idioma TEXT DEFAULT 'es', pareja INTEGER DEFAULT 1)"),
    db.prepare('CREATE INDEX IF NOT EXISTS por_hora ON planes (proximo)'),
  ]);
  tablasListas = true;
}

// Para comprobar en el navegador que el cron funciona: minutos desde la última vez, o null.
async function ultimoCron(env) {
  if (!env.DB) return null;
  try {
    const f = await env.DB.prepare("SELECT valor FROM ajustes WHERE clave = 'cron'").first();
    return f ? Math.round((Date.now() - Number(f.valor)) / 60000) : null;
  } catch { return null; }
}

// Las claves de los avisos (VAPID): se crean una vez y se quedan aquí.
async function clavesAvisos(db) {
  const leer = () => db.prepare("SELECT valor FROM ajustes WHERE clave = 'vapid'").first();
  let fila = await leer();
  if (!fila) {
    const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const publica = aB64url(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)));
    const privada = await crypto.subtle.exportKey('jwk', par.privateKey);
    await db.prepare("INSERT OR IGNORE INTO ajustes (clave, valor) VALUES ('vapid', ?)").bind(JSON.stringify({ publica, privada })).run();
    fila = await leer(); // si dos lo piden a la vez, vale la primera
  }
  return JSON.parse(fila.valor);
}

const texto = (x, max) => String(x ?? '').slice(0, max);
const siguienteDe = (lista, desde) => lista.find((a) => a.cuando > desde)?.cuando ?? null;

async function avisos(que, uid, c, env, sesion) {
  const db = env.DB;
  await tablas(db);

  if (que === 'clave') return [{ clave: (await clavesAvisos(db)).publica }];

  if (que === 'alta') {
    const s = c.suscripcion || {};
    let url;
    try { url = new URL(s.endpoint); } catch { return [{ error: 'suscripcion' }, 400]; }
    const claves = s.keys || {};
    if (url.protocol !== 'https:' || !SERVICIOS.some((r) => r.test(url.hostname)) || s.endpoint.length > 1000
      || !/^[\w-]{87}=?$/.test(claves.p256dh) || !/^[\w-]{22}=*$/.test(claves.auth)) return [{ error: 'suscripcion' }, 400];
    await db.prepare('INSERT OR REPLACE INTO dispositivos (endpoint, uid, p256dh, auth, creado) VALUES (?, ?, ?, ?, ?)')
      .bind(s.endpoint, uid, claves.p256dh, claves.auth, Date.now()).run();
    // Como mucho 10 dispositivos por persona: se quedan los últimos.
    await db.prepare('DELETE FROM dispositivos WHERE uid = ?1 AND endpoint NOT IN (SELECT endpoint FROM dispositivos WHERE uid = ?1 ORDER BY creado DESC LIMIT ?2)')
      .bind(uid, MAX_DISPOSITIVOS).run();
    return [{ ok: true }];
  }

  if (que === 'baja') {
    await db.prepare('DELETE FROM dispositivos WHERE endpoint = ? AND uid = ?').bind(texto(c.endpoint, 1000), uid).run();
    const queda = await db.prepare('SELECT 1 AS si FROM dispositivos WHERE uid = ?').bind(uid).first();
    if (!queda) await db.prepare('DELETE FROM planes WHERE uid = ?').bind(uid).run(); // sin dispositivos no se guarda nada
    return [{ ok: true, quedan: !!queda }];
  }

  if (que === 'plan') {
    if (!Array.isArray(c.avisos)) return [{ error: 'plan' }, 400];
    if (!await db.prepare('SELECT 1 AS si FROM dispositivos WHERE uid = ?').bind(uid).first()) return [{ ok: true, nadie: true }];
    const ahora = Date.now();
    const lista = c.avisos.filter((a) => Number.isFinite(a?.cuando) && a.cuando > ahora - 2 * 60000)
      .sort((a, b) => a.cuando - b.cuando).slice(0, MAX_AVISOS)
      .map((a) => ({ cuando: Math.round(a.cuando), id: texto(a.id, 80), titulo: texto(a.titulo, 120), cuerpo: texto(a.cuerpo, 240), url: texto(a.url, 40) }));
    const plan = await cifrar(await claveCifrado(env.GOOGLE_CLIENT_SECRET, 'avisos'), uid, JSON.stringify(lista));
    const antes = await db.prepare('SELECT enviado FROM planes WHERE uid = ?').bind(uid).first();
    await db.prepare(`INSERT INTO planes (uid, plan, proximo, enviado, idioma, pareja) VALUES (?1, ?2, ?3, 0, ?4, ?5)
      ON CONFLICT (uid) DO UPDATE SET plan = ?2, proximo = ?3, idioma = ?4, pareja = ?5`)
      .bind(uid, plan, siguienteDe(lista, antes?.enviado || 0), ['es', 'en', 'el'].includes(c.idioma) ? c.idioma : 'es', c.pareja === false ? 0 : 1).run();
    return [{ ok: true, avisos: lista.length }];
  }

  if (que === 'probar') {
    const d = await db.prepare('SELECT * FROM dispositivos WHERE endpoint = ? AND uid = ?').bind(texto(c.endpoint, 1000), uid).first();
    if (!d) return [{ error: 'sin-alta' }, 404];
    const estado = await mandar(db, d, { id: 'prueba', titulo: texto(c.titulo, 120), cuerpo: texto(c.cuerpo, 240), url: '#/ajustes' });
    return estado >= 200 && estado < 300 ? [{ ok: true }] : [{ error: 'envio', estado }, 502];
  }

  if (que === 'pareja') {
    const para = texto(c.para, 128);
    const textos = TEXTOS_PAREJA[c.tipo];
    if (!textos || !/^\w+$/.test(para) || para === uid) return [{ error: 'aviso' }, 400];
    // La otra persona tiene que haberte puesto como pareja: se mira con tu propia sesión,
    // así que mandan las reglas de Firestore (compartido/{uid}.pareja).
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROYECTO_FIREBASE}/databases/(default)/documents/compartido/${para}`, { headers: { Authorization: sesion } });
    const doc = r.ok ? await r.json() : null;
    if (doc?.fields?.pareja?.stringValue !== uid) return [{ error: 'no-es-tu-pareja' }, 403];
    const plan = await db.prepare('SELECT idioma, pareja FROM planes WHERE uid = ?').bind(para).first();
    if (!plan?.pareja) return [{ ok: true, nadie: true }];
    const aviso = {
      id: `pareja-${c.tipo}`, titulo: (textos[plan.idioma] || textos.es).replace('{n}', () => texto(c.nombre, 40) || '♥'),
      cuerpo: texto(c.detalle, 160), url: ['frase', 'respuesta', 'propuesta', 'aceptado'].includes(c.tipo) ? '#/nosotros' : '#/inicio',
    };
    await mandarATodos(db, para, aviso);
    return [{ ok: true }];
  }
  return [{ error: 'no-existe' }, 404];
}

async function mandarLosQueTocan(env) {
  const db = env.DB;
  await tablas(db);
  const ahora = Date.now();
  await db.prepare("INSERT OR REPLACE INTO ajustes (clave, valor) VALUES ('cron', ?)").bind(String(ahora)).run();
  const { results } = await db.prepare('SELECT * FROM planes WHERE proximo IS NOT NULL AND proximo <= ? LIMIT 10').bind(ahora).all();
  if (!results.length) return;
  const clave = await claveCifrado(env.GOOGLE_CLIENT_SECRET, 'avisos');
  for (const fila of results) {
    let lista = [];
    try { lista = JSON.parse(await descifrar(clave, fila.uid, fila.plan)); } catch { /* ilegible: se deja sin avisos */ }
    // Primero se apunta como enviado: si el cron coincidiera consigo mismo, no sale dos veces.
    const r = await db.prepare('UPDATE planes SET enviado = ?, proximo = ? WHERE uid = ? AND proximo = ?')
      .bind(ahora, siguienteDe(lista, ahora), fila.uid, fila.proximo).run();
    if (!r.meta.changes) continue;
    const tocan = lista.filter((a) => a.cuando > (fila.enviado || 0) && a.cuando <= ahora && a.cuando > ahora - TARDE).slice(0, 5);
    for (const a of tocan) await mandarATodos(db, fila.uid, a);
  }
}

async function mandarATodos(db, uid, aviso) {
  const { results } = await db.prepare('SELECT * FROM dispositivos WHERE uid = ?').bind(uid).all();
  await Promise.allSettled(results.map((d) => mandar(db, d, aviso)));
}

// Manda un aviso a un dispositivo. Devuelve el estado HTTP. Si ya no existe, se borra.
async function mandar(db, d, aviso) {
  const vapid = await clavesAvisos(db);
  const { cuando, ...contenido } = aviso;
  const cuerpo = await cifrarAviso(new TextEncoder().encode(JSON.stringify(contenido)), d.p256dh, d.auth);
  const r = await fetch(d.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${await firmaVapid(vapid, new URL(d.endpoint).origin)}, k=${vapid.publica}`,
      'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: '3600', Urgency: 'high',
    },
    body: cuerpo,
  });
  if (r.status === 404 || r.status === 410) {
    await db.prepare('DELETE FROM dispositivos WHERE endpoint = ?').bind(d.endpoint).run();
    await db.prepare('DELETE FROM planes WHERE uid = ?1 AND NOT EXISTS (SELECT 1 FROM dispositivos WHERE uid = ?1)').bind(d.uid).run();
  }
  return r.status;
}

// Firma que pide el servicio de avisos (RFC 8292).
async function firmaVapid(vapid, destino) {
  const json = (x) => aB64url(new TextEncoder().encode(JSON.stringify(x)));
  const cabeza = `${json({ typ: 'JWT', alg: 'ES256' })}.${json({ aud: destino, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: ORIGENES[0] })}`;
  const clave = await crypto.subtle.importKey('jwk', vapid.privada, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clave, new TextEncoder().encode(cabeza));
  return `${cabeza}.${aB64url(new Uint8Array(firma))}`;
}

const juntar = (...partes) => {
  const todo = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  partes.forEach((p) => { todo.set(p, i); i += p.length; });
  return todo;
};

// Cifra el aviso para que solo lo pueda leer ese dispositivo (RFC 8291, aes128gcm).
// `prueba` ({ par, sal }) solo se usa para comprobarlo con el ejemplo de la norma.
async function cifrarAviso(mensaje, p256dh, auth, prueba = null) {
  const bytes = (x) => new TextEncoder().encode(x);
  const suya = b64url(p256dh.replace(/=+$/, ''));
  const secreto = b64url(auth.replace(/=+$/, ''));
  const par = prueba?.par || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const sal = prueba?.sal || crypto.getRandomValues(new Uint8Array(16));
  const publicaSuya = await crypto.subtle.importKey('raw', suya, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: publicaSuya }, par.privateKey, 256));
  const hkdf = async (material, salt, info, largo) => {
    const k = await crypto.subtle.importKey('raw', material, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, largo * 8));
  };
  const cero = new Uint8Array([0]);
  const ikm = await hkdf(comun, secreto, juntar(bytes('WebPush: info'), cero, suya, mia), 32);
  const cek = await hkdf(ikm, sal, juntar(bytes('Content-Encoding: aes128gcm'), cero), 16);
  const nonce = await hkdf(ikm, sal, juntar(bytes('Content-Encoding: nonce'), cero), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, juntar(mensaje, new Uint8Array([2]))));
  return juntar(sal, new Uint8Array([0, 0, 16, 0, mia.length]), mia, cifrado); // tamaño de registro 4096
}
