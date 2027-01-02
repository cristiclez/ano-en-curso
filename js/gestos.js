// GESTOS ENTRE LOS DOS · un abrazo, un beso, un baile… con los dos monigotes.
// abrirGestos(tipo) → ventanita para elegir y mandar uno (cualquier botón [data-abrir-gestos="tipo"] la abre).
// htmlLosDos() → tarjeta de Inicio: los dos monigotes, quietos; al darle a ▶ se mueven un momento con el último gesto.
// htmlGestos() → tarjeta de Nosotros con los últimos, para volver a verlos ([data-ver-gesto]).
// El que recibes se ve al abrir la app; si llega mientras la usas, sale un aviso abajo que se toca para verlo.
//
// En el documento común: gestos[uid de quien manda] = [{ id, tipo, texto, creado }] (los 10 últimos), y
// acuerdos['gestos_<uid de quien recibe>'] = «creado» del último que ha visto (así no se repite en su otro dispositivo).

import { esc } from './ui.js';
import { nuevoId } from './store.js';
import { t, locale } from './i18n.js';
import { monigoteSVG, deLaManoSVG, miMonigote, suMonigote, sinMovimiento } from './monigote.js';
import { nombrePareja } from './pareja.js';
import { hayNosotros, alCambiarNosotros, gestosDe, guardarGestos, gestoVisto, marcarGestoVisto, yoSoy, otroEs } from './nosotros.js';

// brazos: grados que levanta cada uno el brazo del lado del otro (el) y el de fuera (fuera), quien manda y quien recibe.
// salen: lo que flota. Los movimientos de cada escena están en css (.gesto--<tipo>).
export const GESTOS = [
  { id: 'abrazo', emoji: '🤗', nombre: 'Abrazo', llega: '{nombre} te manda un abrazo', brazos: [[80, 20], [80, 20]], cara: 'risa', salen: ['❤️', '💛', '❤️'] },
  { id: 'beso', emoji: '😘', nombre: 'Beso', llega: '{nombre} te manda un beso', brazos: [[35, 0], [35, 0]], cara: 'enamorada', salen: ['💋', '❤️', '💕'] },
  { id: 'baile', emoji: '💃', nombre: 'Baile', llega: '{nombre} te saca a bailar', brazos: [[120, 120], [120, 120]], cara: 'risa', salen: ['🎵', '🎶', '🎵'], gira: true },
  { id: 'choca', emoji: '🙌', nombre: 'Choca esos cinco', llega: '{nombre} te choca los cinco', brazos: [[125, 0], [125, 0]], cara: 'risa', salen: ['✨', '💥', '✨'] },
  { id: 'flor', emoji: '🌹', nombre: 'Una flor', llega: '{nombre} te regala una flor', brazos: [[70, 0], [30, 0]], cara: 'enamorada', salen: ['🌸', '✨', '🌸'], pasa: '🌹' },
  { id: 'corazon', emoji: '❤️', nombre: 'Te quiero', llega: '{nombre} te dice que te quiere', brazos: [[40, 40], [40, 40]], cara: 'enamorada', salen: ['💗', '💗', '💗'], grande: '❤️' },
  { id: 'animo', emoji: '💪', nombre: 'Ánimo', llega: '{nombre} te manda ánimos', brazos: [[150, 150], [0, 0]], cara: 'risa', salen: ['⭐', '💪', '⭐'] },
  { id: 'noches', emoji: '🌙', nombre: 'Dulces sueños', llega: '{nombre} te da las buenas noches', brazos: [[25, 0], [0, 0]], cara: '', salen: ['💤', '⭐', '💤'], noche: true },
];
const gesto = (id) => GESTOS.find((g) => g.id === id);
const POR_PERSONA = 10;
const CUARTO = Math.PI / 2;

// ---------- La escena: quien manda, a la izquierda ----------

function figura(m, g, lado, vuelta = 0) {
  const [el, fuera] = g.brazos[lado];
  return monigoteSVG({ ...m, mano: 'nada' }, {
    tam: 170, fijo: true, mascota: false, anim: 'parpadea', expresion: g.cara,
    giro: (lado ? 0 : -CUARTO) + vuelta, brazos: lado ? { izq: el, der: fuera } : { izq: fuera, der: el },
  });
}

export function escenaGesto(tipo, manda, recibe) {
  const g = gesto(tipo);
  const flotan = [...g.salen, ...g.salen].map((s, i) => `<span class="gesto__sale" style="--i:${i}; left:${12 + i * 15}%">${s}</span>`).join('');
  return `
    <div class="gesto gesto--${tipo} ${g.noche ? 'gesto--noche' : ''}" data-escena="${tipo}" role="img" aria-label="${t(g.nombre)}">
      ${g.noche ? '<span class="gesto__luna">🌙</span>' : ''}
      <div class="gesto__pareja">
        <div class="gesto__uno">${figura(manda, g, 0)}</div>
        <div class="gesto__dos">${figura(recibe, g, 1)}</div>
      </div>
      ${g.pasa ? `<span class="gesto__pasa">${g.pasa}</span>` : ''}
      ${g.grande ? `<span class="gesto__grande">${g.grande}</span>` : ''}
      ${flotan}
    </div>`;
}

// Los dos juntos, sin moverse.
function escenaQuieta() {
  const [yo, otro] = [miMonigote(), suMonigote()];
  if (yo.pose === 'mano' || otro.pose === 'mano') return `<div class="gesto gesto--quieto gesto--mano" role="img" aria-label="${t('Los dos, de la mano')}">${deLaManoSVG(yo, otro)}</div>`;
  const uno = (m, lado) => monigoteSVG(m, { tam: 170, fijo: true, mascota: false, giro: lado ? 0 : -CUARTO });
  return `
    <div class="gesto gesto--quieto" role="img" aria-label="${t('Los dos')}">
      <div class="gesto__pareja"><div class="gesto__uno">${uno(yo, 0)}</div><div class="gesto__dos">${uno(otro, 1)}</div></div>
    </div>`;
}

// En el baile dan vueltas de verdad: se vuelven a dibujar mientras la escena esté a la vista.
let vueltas = null;
function bailar(raiz, tipo, manda, recibe) {
  clearInterval(vueltas);
  if (!gesto(tipo).gira || sinMovimiento()) return;
  let a = 0;
  vueltas = setInterval(() => {
    const uno = raiz.querySelector('.gesto--baile .gesto__uno');
    if (!uno?.isConnected) { clearInterval(vueltas); return; }
    a += 0.2;
    uno.innerHTML = figura(manda, gesto(tipo), 0, a);
    raiz.querySelector('.gesto__dos').innerHTML = figura(recibe, gesto(tipo), 1, -a);
  }, 70);
}

// ---------- La ventanita ----------

let dialogo = null;
let estado = null; // { modo: 'elegir' | 'ver', tipo, texto, aviso, cola: [gestos por ver], mio: lo mandé yo }

const enviados = () => (hayNosotros() ? gestosDe(yoSoy()) : []).filter((x) => gesto(x?.tipo));
const recibidos = () => (hayNosotros() ? gestosDe(otroEs()) : []).filter((x) => gesto(x?.tipo));
const sinVer = () => recibidos().filter((x) => x.creado > gestoVisto(yoSoy())).sort((a, b) => a.creado - b.creado);

// Los últimos, mandados y recibidos, del más nuevo al más viejo.
const ultimos = (n) => [...enviados().map((x) => ({ ...x, mio: true })), ...recibidos()].sort((a, b) => b.creado - a.creado).slice(0, n);
const cuando = (ms) => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));

export function htmlGestos() {
  const nombre = esc(nombrePareja());
  const lista = ultimos(20);
  const fila = (x) => `
        <li><button type="button" class="gestos-vistos__uno" data-ver-gesto="${esc(x.id)}">
          <span class="gestos-vistos__emoji" aria-hidden="true">${gesto(x.tipo).emoji}</span>
          <span class="gestos-vistos__texto"><strong>${x.mio ? t('Tú: {x}', { x: t(gesto(x.tipo).nombre) }) : `${nombre}: ${t(gesto(x.tipo).nombre)}`}</strong>${x.texto ? ` «${esc(x.texto)}»` : ''}
          <small>${cuando(x.creado)}${x.mio ? ` · ${gestoVisto(otroEs()) >= x.creado ? t('visto ✓') : t('aún no lo ha visto')}` : ''}</small></span>
          <span class="gestos-vistos__ver">▶ ${t('Ver')}</span>
        </button></li>`;
  const ul = (trozo) => `<ul class="gestos-vistos">${trozo.map(fila).join('')}</ul>`;
  return `
    <section class="tarjeta tarjeta--gestos" aria-labelledby="titulo-gestos">
      <h2 class="tarjeta__titulo" id="titulo-gestos">${t('Nuestros gestos')}</h2>
      ${lista.length ? ul(lista.slice(0, 3)) + (lista.length > 3 ? `<details class="gestos-antes"><summary>${t('Ver los anteriores')}</summary>${ul(lista.slice(3))}</details>` : '')
    : `<p class="vacio">${t('Aquí se quedan los que os mandéis, para volver a verlos.')}</p>`}
      <button type="button" class="boton" data-abrir-gestos>🤗 ${t('Mandarle un gesto')}</button>
    </section>`;
}
// Lo que sale en la ficha pequeña de Inicio: las dos caritas y lo último que te ha mandado.
export function resumenLosDos() {
  if (!hayNosotros()) return null;
  const [x] = ultimos(1);
  const cara = (m) => monigoteSVG(m, { tam: 44, soloCabeza: true });
  return {
    dibujo: cara(miMonigote()) + cara(suMonigote()),
    titulo: t('Nosotros dos'),
    texto: x ? `${gesto(x.tipo).emoji} ${x.mio ? t('Tú: {x}', { x: t(gesto(x.tipo).nombre) }) : t(gesto(x.tipo).llega, { nombre: esc(nombrePareja()) })}` : t('Mandarle un gesto'),
  };
}
export function htmlLosDos() {
  if (!hayNosotros()) return '';
  const nombre = esc(nombrePareja());
  const [x] = ultimos(1);
  return `
    <section class="tarjeta tarjeta--los-dos" aria-labelledby="titulo-los-dos">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-los-dos">${t('Nosotros dos')}</h2>
        <a class="enlace-suave" href="#/nosotros">${t('Ver todos')} →</a>
      </div>
      <div data-los-dos>${escenaQuieta()}</div>
      ${x ? `
        <button type="button" class="gestos-vistos__uno" data-gesto-aqui="${esc(x.id)}">
          <span class="gestos-vistos__emoji" aria-hidden="true">${gesto(x.tipo).emoji}</span>
          <span class="gestos-vistos__texto"><strong>${x.mio ? t('Tú: {x}', { x: t(gesto(x.tipo).nombre) }) : `${nombre}: ${t(gesto(x.tipo).nombre)}`}</strong>${x.texto ? ` «${esc(x.texto)}»` : ''}<small>${cuando(x.creado)}</small></span>
          <span class="gestos-vistos__ver">▶ ${t('Ver')}</span>
        </button>` : ''}
      <div class="los-dos__mandar" role="group" aria-label="${t('Un gesto para {nombre}', { nombre })}">
        ${GESTOS.map((g) => `<button type="button" data-abrir-gestos="${g.id}" aria-label="${t(g.nombre)}" title="${t(g.nombre)}">${g.emoji}</button>`).join('')}
      </div>
    </section>`;
}
let vuelveQuieto = null;
function verAqui(boton) {
  const x = ultimos(20).find((y) => y.id === boton.dataset.gestoAqui);
  const sitio = boton.closest('section').querySelector('[data-los-dos]');
  if (!x) return;
  const [manda, recibe] = x.mio ? [miMonigote(), suMonigote()] : [suMonigote(), miMonigote()];
  sitio.innerHTML = escenaGesto(x.tipo, manda, recibe);
  bailar(sitio, x.tipo, manda, recibe);
  clearTimeout(vuelveQuieto);
  vuelveQuieto = setTimeout(() => { if (sitio.isConnected) sitio.innerHTML = escenaQuieta(); }, 6000);
}
function verOtraVez(id) {
  const x = ultimos(20).find((y) => y.id === id);
  if (x) abrir({ modo: 'ver', cola: [x], mio: x.mio });
}

const cabeza = (titulo) => `
  <div class="apunte__cabeza">
    <h2 class="apunte__titulo">${titulo}</h2>
    <button class="boton-icono boton-icono--visible" type="button" data-gesto-cerrar aria-label="${t('Cerrar')}">✕</button>
  </div>`;

function htmlElegir() {
  const ultimo = enviados().sort((a, b) => b.creado - a.creado)[0];
  const nombre = esc(nombrePareja());
  return `
    ${cabeza(t('Un gesto para {nombre}', { nombre }))}
    ${escenaGesto(estado.tipo, miMonigote(), suMonigote())}
    <div class="gestos-lista" role="group" aria-label="${t('Qué le mandas')}">
      ${GESTOS.map((g) => `<button type="button" class="gestos-lista__uno" data-gesto="${g.id}" aria-pressed="${g.id === estado.tipo}"><span aria-hidden="true">${g.emoji}</span>${t(g.nombre)}</button>`).join('')}
    </div>
    <form data-gesto-mandar>
      <label class="campo-etiqueta" for="gesto-texto">${t('Unas palabras (opcional)')}</label>
      <input class="campo" id="gesto-texto" name="texto" maxlength="80" autocomplete="off" value="${esc(estado.texto)}" placeholder="${t('Pensando en ti…')}">
      ${estado.aviso ? `<p class="aviso aviso--${estado.aviso.tipo}" role="status">${estado.aviso.texto}</p>` : ''}
      <div class="apunte__botones"><button class="boton" type="submit" ${estado.mandando ? 'disabled' : ''}>${t('Mandar')} ${gesto(estado.tipo).emoji}</button></div>
    </form>
    ${ultimo ? `<p class="nota-pie">${t('Lo último que mandaste: {x}', { x: `${gesto(ultimo.tipo).emoji} ${t(gesto(ultimo.tipo).nombre)}` })} · ${gestoVisto(otroEs()) >= ultimo.creado ? t('visto ✓') : t('aún no lo ha visto')}</p>` : ''}`;
}

function htmlVer() {
  const x = estado.cola[0];
  const g = gesto(x.tipo);
  return `
    ${cabeza(`${g.emoji} ${estado.mio ? t('Tú: {x}', { x: t(g.nombre) }) : t(g.llega, { nombre: esc(nombrePareja()) })}`)}
    ${estado.mio ? escenaGesto(x.tipo, miMonigote(), suMonigote()) : escenaGesto(x.tipo, suMonigote(), miMonigote())}
    ${x.texto ? `<p class="gesto-texto">«${esc(x.texto)}»</p>` : ''}
    <div class="apunte__botones">
      ${estado.mio ? '' : `<button class="boton" type="button" data-gesto-devolver>${g.emoji} ${t('Devolvérselo')}</button>`}
      <button class="boton boton--suave" type="button" data-gesto-otro>${t('Mandarle otra cosa')}</button>
      ${estado.cola.length > 1 ? `<button class="boton boton--suave" type="button" data-gesto-siguiente>${t('Ver el siguiente')}</button>` : ''}
    </div>`;
}

function pintar(enfocar) {
  dialogo.innerHTML = estado.modo === 'ver' ? htmlVer() : htmlElegir();
  if (estado.modo === 'ver' && !estado.mio) bailar(dialogo, estado.cola[0].tipo, suMonigote(), miMonigote());
  else if (estado.modo === 'ver') bailar(dialogo, estado.cola[0].tipo, miMonigote(), suMonigote());
  else bailar(dialogo, estado.tipo, miMonigote(), suMonigote());
  if (enfocar) dialogo.querySelector(enfocar)?.focus();
}

async function mandar(tipo, texto) {
  const nuevo = { id: nuevoId(), tipo, texto: texto.trim().slice(0, 80), creado: Date.now() };
  const lista = [...enviados(), nuevo].sort((a, b) => a.creado - b.creado).slice(-POR_PERSONA);
  const e = estado;
  e.mandando = true;
  e.aviso = null;
  pintar();
  const error = await guardarGestos(lista, `${gesto(tipo).emoji} ${nuevo.texto}`.trim());
  if (estado !== e) return; // se ha cerrado mientras tanto
  e.mandando = false;
  e.aviso = error
    ? { tipo: 'error', texto: t('No se ha podido mandar: hace falta internet y tu cuenta abierta.') }
    : { tipo: 'ok', texto: t('¡Mandado! {nombre} lo verá al abrir la app.', { nombre: esc(nombrePareja()) }) };
  if (!error) e.texto = '';
  pintar();
}

function crear() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'apunte ventana-gestos';
  document.body.append(dialogo);
  dialogo.addEventListener('close', () => { clearInterval(vueltas); estado = null; dialogo.innerHTML = ''; });
  dialogo.addEventListener('input', (e) => { if (e.target.name === 'texto') estado.texto = e.target.value; });
  dialogo.addEventListener('submit', (e) => { e.preventDefault(); if (!estado.mandando) mandar(estado.tipo, estado.texto); });
  dialogo.addEventListener('click', (e) => {
    if (e.target === dialogo) { dialogo.close(); return; }
    const b = (s) => e.target.closest(s);
    if (b('[data-gesto-cerrar]')) dialogo.close();
    else if (b('[data-gesto]')) {
      estado.tipo = b('[data-gesto]').dataset.gesto;
      estado.aviso = null;
      pintar(`[data-gesto="${estado.tipo}"]`);
    } else if (b('[data-gesto-siguiente]')) { estado.cola.shift(); pintar('[data-gesto-devolver]'); }
    else if (b('[data-gesto-devolver]')) {
      const { tipo } = estado.cola[0];
      estado = { modo: 'elegir', tipo, texto: '', aviso: null };
      mandar(tipo, '');
    } else if (b('[data-gesto-otro]')) {
      estado = { modo: 'elegir', tipo: 'abrazo', texto: '', aviso: null };
      pintar('[data-gesto="abrazo"]');
    }
  });
}

function abrir(nuevo) {
  if (!dialogo) crear();
  estado = nuevo;
  pintar();
  if (!dialogo.open) dialogo.showModal();
}

export function abrirGestos(tipo) {
  if (hayNosotros()) abrir({ modo: 'elegir', tipo: gesto(tipo) ? tipo : 'abrazo', texto: '', aviso: null });
}

function verRecibidos() {
  const cola = sinVer().slice(-3);
  if (!cola.length) return;
  abrir({ modo: 'ver', cola });
  marcarGestoVisto(cola[cola.length - 1].creado);
}

// ---------- Cuando llega uno ----------

let entrada = Date.now(); // cuándo se ha abierto la app o se ha vuelto a ella
let avisado = 0;          // el último del que ya se ha avisado

function mirar() {
  if (document.visibilityState !== 'visible' || !hayNosotros()) return;
  const cola = sinVer();
  const ultimo = cola[cola.length - 1];
  if (!ultimo || ultimo.creado <= avisado) return;
  avisado = ultimo.creado;
  const ocupada = document.querySelector('dialog[open], .bingo-fiesta') || document.activeElement?.matches?.('input, textarea, select');
  if (!ocupada && Date.now() - entrada < 15000) { verRecibidos(); return; }
  // Está haciendo otra cosa: un aviso abajo, sin interrumpir.
  document.querySelector('.gesto-aviso')?.remove();
  const aviso = document.createElement('button');
  aviso.type = 'button';
  aviso.className = 'gesto-aviso';
  aviso.innerHTML = `${monigoteSVG(suMonigote(), { tam: 40, soloCabeza: true })}<span>${gesto(ultimo.tipo).emoji} ${t(gesto(ultimo.tipo).llega, { nombre: esc(nombrePareja()) })}</span><strong>${t('Verlo')}</strong>`;
  aviso.addEventListener('click', () => { aviso.remove(); verRecibidos(); });
  document.body.append(aviso);
}

export function iniciarGestos() {
  document.addEventListener('click', (e) => { 
    const abre = e.target.closest('[data-abrir-gestos]');
    if (abre) abrirGestos(abre.dataset.abrirGestos);
    const aqui = e.target.closest('[data-gesto-aqui]');
    if (aqui) verAqui(aqui);
    const ver = e.target.closest('[data-ver-gesto]');
    if (ver) verOtraVez(ver.dataset.verGesto);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { entrada = Date.now(); mirar(); } });
  alCambiarNosotros(() => {
    mirar();
    // Visto en el otro dispositivo: el aviso ya no hace falta.
    if (!sinVer().length) document.querySelector('.gesto-aviso')?.remove();
  });
  mirar();
}
