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
//  Nada que cambiar aquí: solo hace falta el secreto GOOGLE_CLIENT_SECRET.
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
      return responder({ ok: true, app: 'ano-en-curso', listo: !!env.GOOGLE_CLIENT_SECRET });
    }
    if (peticion.method !== 'POST' || !ORIGENES.includes(origen)) return responder({ error: 'no-permitido' }, 403);
    if (!env.GOOGLE_CLIENT_SECRET) return responder({ error: 'falta-secreto' }, 500);

    let uid;
    try { uid = await quienEs(peticion.headers.get('Authorization') || ''); } catch { return responder({ error: 'sin-sesion' }, 401); }
    let cuerpo = {};
    try { cuerpo = await peticion.json(); } catch { /* vacío */ }
    const clave = await claveCifrado(env.GOOGLE_CLIENT_SECRET);

    try {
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
};

async function pedirAGoogle(campos) {
  const r = await fetch(GOOGLE_TOKEN, { method: 'POST', body: new URLSearchParams(campos) });
  let datos = {};
  try { datos = await r.json(); } catch { /* vacío */ }
  return { ok: r.ok, datos };
}

// ---------- Quién pide: su sesión de Firebase ----------

const b64url = (texto) => Uint8Array.from(atob(texto.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((texto.length + 3) % 4)), (c) => c.charCodeAt(0));
const aB64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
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

async function claveCifrado(secreto) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('ano-en-curso'), info: new TextEncoder().encode('llave-google') },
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
