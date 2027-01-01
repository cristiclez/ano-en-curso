// =========================================================
//  COPIAS AUTOMÁTICAS
//  Una al día, al abrir la app, y otra justo antes de algo que
//  sustituye los datos (recuperar una copia, empezar de cero,
//  entrar en una cuenta). Viven solo en este dispositivo
//  (IndexedDB) y se ven en Ajustes → Copia de seguridad.
//    { id, cuenta, cuando, motivo: 'dia' | 'antes', json }
// =========================================================

import { copiaAlArrancar, datos } from './store.js';
import { hoyISO } from './fechas.js';

const CUANTAS = { dia: 14, antes: 5 };
const cuentaActual = () => localStorage.getItem('ano-en-curso:cuenta') || '';

let abierta = null;
function abrir() {
  abierta ||= new Promise((resolver, fallar) => {
    const p = indexedDB.open('ano-en-curso-copias', 1);
    p.onupgradeneeded = () => p.result.createObjectStore('copias', { keyPath: 'id' });
    p.onsuccess = () => resolver(p.result);
    p.onerror = () => { abierta = null; fallar(p.error); };
  });
  return abierta;
}

async function hacer(modo, fn) {
  const bd = await abrir();
  return new Promise((resolver, fallar) => {
    const tr = bd.transaction('copias', modo);
    const p = fn(tr.objectStore('copias'));
    tr.oncomplete = () => resolver(p?.result);
    tr.onerror = () => fallar(tr.error);
    tr.onabort = () => fallar(tr.error);
  });
}

// Las de esta cuenta, de la más nueva a la más vieja.
export async function copias() {
  const todas = await hacer('readonly', (s) => s.getAll()).catch(() => []);
  return todas.filter((c) => c.cuenta === cuentaActual()).sort((a, b) => b.cuando - a.cuando);
}

async function guardar(motivo, json, id) {
  await hacer('readwrite', (s) => s.put({ id, cuenta: cuentaActual(), cuando: Date.now(), motivo, json }));
  const sobran = (await copias()).filter((c) => c.motivo === motivo).slice(CUANTAS[motivo]);
  if (sobran.length) await hacer('readwrite', (s) => { sobran.forEach((c) => s.delete(c.id)); });
}

// La primera vez que se abre cada día, tal como estaba al abrir.
export async function copiaDelDia() {
  if (!copiaAlArrancar) return;
  const id = `${cuentaActual()}|${hoyISO()}`;
  const ya = await hacer('readonly', (s) => s.get(id));
  if (!ya) await guardar('dia', copiaAlArrancar, id);
}

// Antes de sustituirlo todo. Nunca falla: si no se puede, devuelve false.
export const copiaAntes = () => guardar('antes', JSON.stringify(datos()), `${cuentaActual()}|antes|${Date.now()}`)
  .then(() => true, (e) => { console.warn(e); return false; });

export async function borrarCopias() {
  const mias = await copias();
  await hacer('readwrite', (s) => { mias.forEach((c) => s.delete(c.id)); });
}
