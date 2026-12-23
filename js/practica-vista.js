// PRACTICAR (pestaña de Idiomas) · lo que se ve y lo que pasa al tocar. Las preguntas salen de js/practica.js.
// La sección Idiomas llama a htmlPracticar() y a tocarPracticar(e, pintar), que devuelve true si el toque era suyo.

import { esc } from './ui.js';
import { icono } from './iconos.js';
import { t, tn, idioma } from './i18n.js';
import { azar } from './azar.js';
import { loQueAprendo, textoDe, significadoDe, puedeHablar, hablar, misFrases } from './frases.js';
import { CONVERSACIONES } from './conversaciones-datos.js';
import { vista, conversacionHecha, marcarConversacion } from './vocabulario.js';
import { repasarManana } from './repaso.js';
import { crearParejas, crearEscucha, crearHuecos, faltanPalabras } from './practica.js';

let conv = null;   // { c, n: paso, ver, mal: Set, pasada, fallos }
let juego = null;  // lo que devuelve crearParejas(), crearEscucha() o crearHuecos()
let espera = 0;

export function cerrarPractica() { conv = null; juego = null; clearTimeout(espera); }
export function abrirConversacion(id) {
  cerrarPractica();
  const c = CONVERSACIONES.find((x) => x.id === id);
  if (c) conv = { c, n: 0, ver: false, mal: new Set(), pasada: null, fallos: 0, dichas: [] };
}
export const siguienteConversacion = () => CONVERSACIONES.find((c) => !conversacionHecha(c.id)) || null;
export const tituloConversacion = (c) => enMio(c.titulo);

const enMio = (x) => x[idioma()] || x.en;
const leer = (f, mini = true) => (puedeHablar(loQueAprendo())
  ? `<button class="${mini ? 'boton-icono boton-icono--visible' : 'boton boton--suave'}" type="button" data-oir="${esc(textoDe(f, loQueAprendo()))}" aria-label="${t('Escuchar «{x}»', { x: esc(textoDe(f, loQueAprendo())) })}">🔊${mini ? '' : ` ${t('Escuchar otra vez')}`}</button>` : '');
const pron = (f) => (loQueAprendo() === 'el' && f.pron ? `<i>${esc(f.pron)}</i>` : '');

// ---------- Conversaciones ----------

const globo = (f, mio, sentido) => `
  <div class="globo ${mio ? 'globo--mio' : ''}">
    <div><p lang="${loQueAprendo()}">${esc(textoDe(f, loQueAprendo()))}</p>
    ${pron(f) ? `<small>${pron(f)}</small>` : ''}
    ${sentido ? `<small class="globo__sentido">${esc(significadoDe(f, loQueAprendo()))}</small>` : ''}</div>${leer(f)}
  </div>`;

// Las respuestas, siempre en el mismo orden barajado: [{ f, vale }]
function respuestas(c, n) {
  const r = azar(`conversacion-${c.id}-${n}`);
  return c.pasos[n].o.map((f, i) => ({ f, vale: i < c.pasos[n].b, x: r() })).sort((a, b) => a.x - b.x);
}

function htmlConversacion() {
  const { c, n, mal, fallos } = conv;
  const lengua = loQueAprendo();
  const paso = c.pasos[n];
  const antes = conv.dichas.map((mia, i) => globo(c.pasos[i].d, false, true) + globo(mia, true, true)).join('');
  let ahora;
  if (!paso) {
    const sig = siguienteConversacion() || CONVERSACIONES[(CONVERSACIONES.indexOf(c) + 1) % CONVERSACIONES.length];
    ahora = `
      ${globo(c.fin, false, true)}
      <div class="charla__fin" role="status" tabindex="-1">
        <p class="repaso__fin">🎉 ${fallos ? tn(fallos, '¡Conversación hecha, con {n} tropiezo!', '¡Conversación hecha, con {n} tropiezos!') : t('¡Conversación perfecta, sin un solo tropiezo!')}</p>
        <p class="frase-hoy__nota">💡 ${esc(enMio(c.consejo))}</p>
        <div class="frase-hoy__botones">
          <button class="boton" type="button" data-conversacion="${sig.id}">${sig.emoji} ${esc(enMio(sig.titulo))}</button>
          <button class="boton boton--suave" type="button" data-conversacion="${c.id}">↻ ${t('Repetir')}</button>
        </div>
      </div>`;
  } else {
    const lista = respuestas(c, n);
    const ultima = [...mal].pop();
    ahora = `
      ${globo(paso.d, false, conv.ver)}
      ${conv.ver ? '' : `<button class="boton-mini charla__ver" type="button" data-que-dice>👁 ${t('¿Qué ha dicho?')}</button>`}
      <p class="charla__turno">${t('¿Qué le contestas?')}</p>
      <div class="examen__opciones">
        ${lista.map((o, i) => `<button class="examen__opcion ${mal.has(i) ? 'examen__opcion--mal' : ''}" type="button" data-contesta="${i}" ${mal.has(i) ? 'disabled' : ''}>
          <span lang="${lengua}">${mal.has(i) ? '✕ ' : ''}${esc(textoDe(o.f, lengua))}</span>${pron(o.f) ? `<small>${pron(o.f)}</small>` : ''}</button>`).join('')}
      </div>
      <p class="charla__pista" role="status">${ultima === undefined ? '' : t('Eso significa «{x}» y no contesta a lo que te ha dicho. Prueba otra.', { x: esc(significadoDe(lista[ultima].f, lengua)) })}</p>`;
  }
  return `
    <button class="boton boton--suave boton--mini enlace-volver" type="button" data-practica-cerrar>← ${t('Volver a Practicar')}</button>
    <section class="tarjeta charla" aria-labelledby="titulo-charla">
      <p class="etiqueta-dia">${esc(enMio(c.quien))} · ${t('{n} de {m}', { n: Math.min(n + 1, c.pasos.length), m: c.pasos.length })}</p>
      <h2 class="leccion__titulo" id="titulo-charla" tabindex="-1">${c.emoji} ${esc(enMio(c.titulo))}</h2>
      ${antes}${ahora}
    </section>`;
}

// ---------- Juegos ----------

const JUEGOS = {
  parejas: { emoji: '🧩', crear: crearParejas, nombre: () => t('Une las parejas'), que: () => t('Cada palabra con su significado') },
  escucha: {
    emoji: '👂', crear: crearEscucha,
    nombre: () => (puedeHablar(loQueAprendo()) ? t('Escucha y elige') : loQueAprendo() === 'el' ? t('¿Cómo se escribe?') : t('¿Qué significa?')),
    que: () => (puedeHablar(loQueAprendo()) ? t('Oyes una palabra y eliges qué es') : loQueAprendo() === 'el' ? t('Lees cómo suena y la buscas en letras griegas') : t('Lees una palabra y eliges qué es')),
  },
  huecos: { emoji: '✏️', crear: crearHuecos, nombre: () => t('Completa la frase'), que: () => t('Falta una palabra: ¿cuál es?') },
};

function htmlParejas() {
  const r = juego.rondas[juego.n];
  const lengua = loQueAprendo();
  const ficha = (f, lado) => {
    const id = `${lado}:${f.id}`;
    const clase = juego.hechas.has(f.id) ? 'ficha-par--hecha' : juego.mal?.includes(id) ? 'ficha-par--mal' : '';
    return `<button class="ficha-par ${clase}" type="button" data-par="${esc(id)}" aria-pressed="${juego.elegida === id}" ${juego.hechas.has(f.id) ? 'disabled' : ''}>
      ${lado === 'i' ? `<span lang="${lengua}">${esc(textoDe(f, lengua))}</span>${pron(f) ? `<small>${pron(f)}</small>` : ''}` : esc(significadoDe(f, lengua))}</button>`;
  };
  return `<div class="parejas"><div>${r.izq.map((f) => ficha(f, 'i')).join('')}</div><div>${r.der.map((f) => ficha(f, 'd')).join('')}</div></div>`;
}

const clasesOpcion = (buena, tocada) => (juego.tocada === null ? '' : buena ? 'examen__opcion--bien' : tocada ? 'examen__opcion--mal' : '');
const seguir = (texto) => (juego.tocada === null || juego.acierto ? '' : `
  <div class="charla__pista" role="status"><p>${texto}</p><button class="boton" type="button" data-juego-seguir>${t('Seguir')}</button></div>`);

function htmlEscucha() {
  const { f, opciones } = juego.preguntas[juego.n];
  const lengua = loQueAprendo(); const voz = puedeHablar(lengua);
  const escribe = !voz && lengua === 'el' && !!f.pron;
  return `
    <div class="juego__pregunta">
      ${voz ? `<p class="examen__tipo">${t('¿Qué has oído?')}</p>${leer(f, false)}`
    : escribe ? `<p class="examen__tipo">${t('¿Cómo se escribe?')}</p><p class="frase-hoy__texto">${pron(f)}</p>`
      : `<p class="examen__tipo">${t('¿Qué significa?')}</p><p class="frase-hoy__texto" lang="${lengua}">${esc(textoDe(f, lengua))}</p>`}
    </div>
    <div class="examen__opciones">
      ${opciones.map((o, i) => `<button class="examen__opcion ${clasesOpcion(o === f, juego.tocada === i)}" type="button" data-elige="${i}" ${juego.tocada === null ? '' : 'disabled'} ${escribe ? `lang="${lengua}"` : ''}>${esc(escribe ? textoDe(o, lengua) : significadoDe(o, lengua))}</button>`).join('')}
    </div>
    ${seguir(t('Era «{x}»: {y}', { x: esc(textoDe(f, lengua)), y: esc(significadoDe(f, lengua)) }))}`;
}

function htmlHuecos() {
  const p = juego.preguntas[juego.n];
  const lengua = loQueAprendo();
  const dentro = juego.tocada === null ? '<span class="falta" aria-label="…">&nbsp;</span>' : `<strong class="falta falta--puesta">${esc(p.hueco)}</strong>`;
  return `
    <div class="juego__pregunta">
      <p class="examen__tipo">${t('¿Qué palabra falta?')}</p>
      <p class="frase-hoy__texto" lang="${lengua}">${esc(p.antes)} ${dentro} ${esc(p.despues)}</p>
      <p class="frase-hoy__sentido">${esc(significadoDe(p.f, lengua))}</p>
    </div>
    <div class="examen__opciones examen__opciones--dos">
      ${p.opciones.map((o, i) => `<button class="examen__opcion ${clasesOpcion(o === p.palabra, juego.tocada === i)}" type="button" lang="${lengua}" data-elige="${i}" ${juego.tocada === null ? '' : 'disabled'}>${esc(o)}</button>`).join('')}
    </div>
    ${seguir(`${t('Era «{x}».', { x: esc(p.palabra) })} ${pron(p.f)}`)}`;
}

function htmlFinJuego() {
  const { bien, total, falladas, tipo } = juego;
  const lengua = loQueAprendo();
  const vuelven = juego.vuelven || 0;
  return `
    <div role="status" class="juego__fin" tabindex="-1">
      <p class="repaso__fin">${falladas.length ? '👏' : '🎉'} ${t('{n} de {m} a la primera', { n: bien, m: total })}</p>
      ${falladas.length ? `
      <p class="nota-pie">${t('Para mirarlas otra vez:')}</p>
      <ul class="frases-lista">${falladas.map((f) => `
        <li class="frase-fila"><span class="frase-fila__texto"><strong lang="${lengua}">${esc(textoDe(f, lengua))}</strong><small>${pron(f) ? `${pron(f)} · ` : ''}${esc(significadoDe(f, lengua))}</small></span>${leer(f)}</li>`).join('')}</ul>
      ${vuelven ? `<p class="nota-pie">${tn(vuelven, '{n} vuelve mañana al repaso.', '{n} vuelven mañana al repaso.')}</p>` : ''}` : `<p class="nota-pie">${t('¡No has fallado ninguna!')}</p>`}
      <div class="frase-hoy__botones">
        <button class="boton" type="button" data-jugar="${tipo}">↻ ${t('Otra partida')}</button>
        <button class="boton boton--suave" type="button" data-practica-cerrar>${t('Cerrar')}</button>
      </div>
    </div>`;
}

const pasos = () => (juego.tipo === 'parejas' ? juego.rondas.length : juego.preguntas.length);
const acabado = () => juego.n >= pasos();

function htmlJuego() {
  const x = JUEGOS[juego.tipo];
  const cuerpo = acabado() ? htmlFinJuego() : { parejas: htmlParejas, escucha: htmlEscucha, huecos: htmlHuecos }[juego.tipo]();
  return `
    <button class="boton boton--suave boton--mini enlace-volver" type="button" data-practica-cerrar>← ${t('Volver a Practicar')}</button>
    <section class="tarjeta charla" aria-labelledby="titulo-juego-palabras">
      <h2 class="leccion__titulo" id="titulo-juego-palabras">${x.emoji} ${x.nombre()}</h2>
      ${acabado() ? '' : `<div class="juego__avance"><div class="barra" aria-hidden="true"><span class="barra__relleno" style="width: ${(juego.n / pasos()) * 100}%; background: var(--granate)"></span></div><span>${juego.n + 1}/${pasos()}</span></div>`}
      ${cuerpo}
    </section>`;
}

// ---------- La pestaña ----------

export function htmlPracticar() {
  if (conv) return htmlConversacion();
  if (juego) return htmlJuego();
  const toca = siguienteConversacion()?.id;
  const hechas = CONVERSACIONES.filter((c) => conversacionHecha(c.id)).length;
  return `
    <section class="tarjeta" aria-labelledby="titulo-juegos-palabras">
      <h2 class="tarjeta__titulo" id="titulo-juegos-palabras">${t('Jugar con mis palabras')}</h2>
      <p class="texto-suave">${t('Unos 2 minutos cada uno. Lo que falles vuelve mañana al repaso.')}${faltanPalabras() ? ` ${t('Como aún tienes pocas palabras, salen también otras fáciles.')}` : ''}</p>
      <div class="practica-juegos">
        ${Object.entries(JUEGOS).map(([id, x]) => `<button class="practica-juego" type="button" data-jugar="${id}"><span aria-hidden="true">${x.emoji}</span><strong>${x.nombre()}</strong><small>${x.que()}</small></button>`).join('')}
      </div>
    </section>
    <section class="tarjeta" aria-labelledby="titulo-charlas">
      <h2 class="tarjeta__titulo" id="titulo-charlas">${t('Conversaciones')}</h2>
      <p class="texto-suave">${t('Te hablan y eliges qué contestar, como en la vida real. Llevas {n} de {m}.', { n: hechas, m: CONVERSACIONES.length })}</p>
      <ul class="lecciones">
        ${CONVERSACIONES.map((c) => {
    const h = conversacionHecha(c.id);
    return `<li><button class="leccion-fila${c.id === toca ? ' leccion-fila--toca' : ''}" type="button" data-conversacion="${c.id}">
          <span class="leccion-fila__n" aria-hidden="true">${c.emoji}</span>
          <span class="leccion-fila__titulo">${esc(enMio(c.titulo))}</span>
          ${h ? `<span class="leccion-fila__toca">✓ ${h.fallos ? t('Hecha') : t('Perfecta')}</span>` : c.id === toca ? `<span class="leccion-fila__toca">${t('Te toca')}</span>` : icono('flecha')}
        </button></li>`;
  }).join('')}
      </ul>
    </section>`;
}

const oir = (f) => hablar(textoDe(f, loQueAprendo()), loQueAprendo());

function fallar(f) {
  if (juego.falladas.includes(f)) return;
  juego.falladas.push(f);
  // Solo lo que ya había visto: lo demás no está en el repaso.
  if ((vista(f.id) || misFrases().some((x) => x.f.id === f.id)) && repasarManana(f.id)) juego.vuelven = (juego.vuelven || 0) + 1;
}
function avanzar(pintar) {
  clearTimeout(espera);
  juego.n += 1; juego.tocada = null; juego.acierto = false; juego.hechas = new Set(); juego.elegida = null; juego.mal = null;
  if (acabado()) juego.bien = juego.total - juego.falladas.length;
  pintar(acabado() ? '.juego__fin' : juego.tipo === 'parejas' ? '[data-par]' : '[data-elige]');
  if (juego.tipo === 'escucha' && !acabado()) oir(juego.preguntas[juego.n].f);
}
// Pasa solo a la siguiente un momento después de acertar.
function luego(pintar) {
  const este = juego; const { n } = juego;
  clearTimeout(espera);
  espera = setTimeout(() => { if (juego === este && juego.n === n) avanzar(pintar); }, 850);
}

export function tocarPracticar(e, pintar) {
  const b = (s) => e.target.closest(s);
  if (b('[data-oir]')) { hablar(b('[data-oir]').dataset.oir, loQueAprendo()); return true; }
  if (b('[data-practica-cerrar]')) {
    const volver = conv ? `[data-conversacion="${conv.c.id}"]` : `[data-jugar="${juego?.tipo}"]`;
    cerrarPractica(); pintar(volver); return true;
  }
  if (b('[data-conversacion]')) { abrirConversacion(b('[data-conversacion]').dataset.conversacion); window.scrollTo({ top: 0 }); pintar('#titulo-charla'); return true; }
  if (conv && b('[data-que-dice]')) { conv.ver = true; pintar('[data-contesta]'); return true; }
  if (conv && b('[data-contesta]')) {
    const i = Number(b('[data-contesta]').dataset.contesta);
    const o = respuestas(conv.c, conv.n)[i];
    if (!o.vale) { conv.mal.add(i); conv.fallos += 1; pintar('[data-contesta]:not(:disabled)'); return true; }
    conv.dichas.push(o.f);
    conv.n += 1; conv.ver = false; conv.mal = new Set();
    if (conv.n >= conv.c.pasos.length) { marcarConversacion(conv.c.id, conv.fallos); pintar('.charla__fin'); } else pintar('[data-contesta]');
    return true;
  }
  if (b('[data-jugar]')) {
    cerrarPractica();
    juego = JUEGOS[b('[data-jugar]').dataset.jugar].crear();
    window.scrollTo({ top: 0 });
    pintar(juego.tipo === 'parejas' ? '[data-par]' : '[data-elige]');
    if (juego.tipo === 'escucha') oir(juego.preguntas[0].f);
    return true;
  }
  if (juego && b('[data-juego-seguir]')) { avanzar(pintar); return true; }
  if (juego && b('[data-elige]')) {
    if (juego.tocada !== null) return true;
    const p = juego.preguntas[juego.n]; const i = Number(b('[data-elige]').dataset.elige);
    juego.tocada = i;
    juego.acierto = juego.tipo === 'huecos' ? p.opciones[i] === p.palabra : p.opciones[i] === p.f;
    if (!juego.acierto) fallar(p.f);
    pintar(juego.acierto ? '' : '[data-juego-seguir]');
    if (juego.tipo === 'huecos') oir(p.f);
    if (juego.acierto) luego(pintar);
    return true;
  }
  if (juego && b('[data-par]')) {
    const id = b('[data-par]').dataset.par;
    const foco = `[data-par="${CSS.escape(id)}"]`;
    const ronda = juego.rondas[juego.n];
    const palabraDe = (x) => ronda.izq.find((f) => f.id === x.slice(2));
    juego.mal = null;
    if (id[0] === 'i') oir(palabraDe(id));
    // La primera, o cambiar de idea dentro de la misma columna.
    if (!juego.elegida || juego.elegida[0] === id[0]) { juego.elegida = juego.elegida === id ? null : id; pintar(foco); return true; }
    const [a, z] = [juego.elegida, id];
    juego.elegida = null;
    if (a.slice(2) === z.slice(2)) juego.hechas.add(id.slice(2));
    else { juego.mal = [a, z]; fallar(palabraDe(a[0] === 'i' ? a : z)); }
    pintar(juego.mal ? foco : '[data-par]:not(:disabled)');
    if (juego.hechas.size === ronda.izq.length) luego(pintar);
    return true;
  }
  return false;
}
