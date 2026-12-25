// Sección «Nuestra casa» (se entra tocando vuestra casa en la ciudad; no sale en el menú): la habitación de cubitos.
// La lógica y el dibujo están en js/casa.js; los muebles, en js/muebles.js; las monedas, en js/monedas.js.

import { cabecera, esc } from '../ui.js';
import { t, tn } from '../i18n.js';
import { nombrePareja } from '../pareja.js';
import { hayNosotros, alCambiarNosotros } from '../nosotros.js';
import { conectarGiro, VUELTA } from '../cubos.js';
import { sinMovimiento } from '../monigote.js';
import { cosaCerca, mover, soltar, lluvia } from '../rio-vivo.js';
import { MUEBLES, GRUPOS_CASA, colorDe } from '../muebles.js';
import { paleta } from '../paleta.js';
import { misMonedas, susMonedas, REGALO } from '../monedas.js';
import {
  muebles, estilo, saldo, casaSVG, iconoMueble, puntoEnCasa, colocarMueble, colocarDondeQuepa, medidasDe,
  guardarMueble, quitarMueble, guardarEstilo, alternarLuzCasa, PAREDES, SUELOS, PAPELES, HABITACIONES, MAX_MUEBLES, abierta, abrirHabitacion, colorPared,
} from '../casa.js';

const NOMBRES_PARED = { crema: 'Crema', rosa: 'Rosa', azul: 'Azul', verde: 'Verde', lila: 'Lila', melocoton: 'Melocotón', granate: 'Granate', noche: 'Azul noche', blanca: 'Blanca', menta: 'Menta', mostaza: 'Mostaza', terracota: 'Terracota' };
const NOMBRES_PAPEL = { liso: 'Liso', rayas: 'Rayas', lunares: 'Lunares', flores: 'Flores', zocalo: 'Zócalo blanco', azulejos: 'Azulejos', ladrillo: 'Ladrillo' };
const NOMBRES_SUELO = { madera: 'Madera', clara: 'Madera clara', baldosa: 'Baldosas', ajedrez: 'Ajedrez', moqueta: 'Moqueta', cesped: 'Césped', oscura: 'Madera oscura', hidraulico: 'Baldosa azul', barro: 'Barro', piedra: 'Piedra' };

let giro = 0;
let decorando = false;
let hab = 'salon';     // la habitación que se ve
let grupo = 'estar';   // pestaña de la tienda (GRUPOS_CASA) o 'estilo'
let enMano = '';       // mueble de la tienda que se va a colocar
let elegido = '';      // id del mueble puesto que se está cambiando
let aviso = '';

export const moneda = (n) => `<span class="moneda" aria-hidden="true"></span>${n}`;
const nombreDe = (tipo) => t(MUEBLES[tipo].nombre);

const nombreGrupo = () => ({
  estar: t('Para estar'), dormir: t('Dormir'), agua: t('Cocina y baño'), aficiones: t('Aficiones'), fuera: t('Jardín'), alfombra: t('Alfombras'), pared: t('Para la pared'), estilo: `🎨 ${t('Paredes y suelo')}`,
});
const grupos = () => [...GRUPOS_CASA.filter((g) => g !== 'pared' || !HABITACIONES[hab].fuera), 'estilo'];

function htmlEstilo() {
  const e = estilo(hab);
  const fila = (titulo, dentro) => `<div class="monigote-opcion" role="group" aria-label="${titulo}"><span class="monigote-opcion__nombre">${titulo}</span><div class="obra__tira" data-tira="${titulo}">${dentro}</div></div>`;
  const pastillas = (clave, valores, nombres, color) => valores.map((v) => `<button type="button" class="filtro" data-estilo="${clave}" data-valor="${v}" aria-pressed="${e[clave] === v}">${color ? `<span class="muestra" style="background:${color(v)}"></span>` : ''}${t(nombres[v])}</button>`).join('');
  return `<div class="obra__estilo">
    ${HABITACIONES[hab].fuera ? '' : `${fila(t('Paredes'), `${pastillas('pared', Object.keys(PAREDES), NOMBRES_PARED, (v) => PAREDES[v])}<label class="color-libre ${PAREDES[e.pared] ? '' : 'color-libre--puesto'}" title="${t('Cualquier color')}"><input type="color" data-pared-libre value="${colorPared(e.pared)}" aria-label="${t('Cualquier color')}"></label>`)}
    ${fila(t('Papel de la pared'), pastillas('papel', PAPELES, NOMBRES_PAPEL))}`}
    ${fila(t('Suelo'), pastillas('suelo', Object.keys(SUELOS), NOMBRES_SUELO, (v) => SUELOS[v][0]))}
  </div>`;
}

// La barra de abajo mientras se decora: siempre a la vista, como en la ciudad.
function htmlObra() {
  const tengo = saldo();
  const el = muebles(hab).find((m) => m.id === elegido);
  const def = el && MUEBLES[el.t];
  const guia = el ? t('{x}: toca otro sitio para moverlo.', { x: nombreDe(el.t) })
    : enMano ? t(MUEBLES[enMano].donde === 'pared' ? '{x}: toca la pared donde lo quieras.' : '{x}: toca el suelo donde lo quieras.', { x: nombreDe(enMano) })
      : t('Elige algo de aquí abajo y toca dónde lo quieres. Toca un mueble ya puesto para cambiarlo.');
  const otras = Object.keys(HABITACIONES).filter((h) => h !== hab && abierta(h) && !(def?.donde === 'pared' && HABITACIONES[h].fuera));
  const nombres = nombreGrupo();
  if (HABITACIONES[hab].fuera) nombres.estilo = `🎨 ${t('Suelo')}`;
  return `
    <div class="obra__cabeza">
      <span class="monedas" aria-label="${t('{n} monedas', { n: tengo })}">${moneda(tengo)}</span>
      <button type="button" class="boton-mini" data-decorar>✓ ${t('Terminar')}</button>
    </div>
    ${aviso ? `<p class="aviso aviso--error" role="alert">${aviso}</p>` : `<p class="obra__guia" role="status">${guia}</p>`}
    ${el ? `
      ${def.color ? paleta('color', colorDe(el.c)) : ''}
      <div class="obra__botones">
        ${def.donde === 'pared' ? '' : `<button type="button" class="boton-mini" data-girar-mueble>↻ ${t('Girar')}</button>`}
        ${otras.length ? `<select class="boton-mini" data-llevar aria-label="${t('Llevar a otra habitación')}"><option value="">🚚 ${t('Llevar a…')}</option>${otras.map((h) => `<option value="${h}">${t(HABITACIONES[h].nombre)}</option>`).join('')}</select>` : ''}
        <button type="button" class="boton-mini" data-devolver>🗑 ${t('Devolver')} +${moneda(def.precio)}</button>
        <button type="button" class="boton-mini" data-soltar>✓ ${t('Listo')}</button>
      </div>` : `
      ${enMano ? `<div class="obra__botones"><button type="button" class="boton-mini" data-donde-quepa>🎲 ${t('Ponlo donde quepa')}</button><button type="button" class="boton-mini" data-soltar>✕ ${t('No, mejor no')}</button></div>` : ''}
      <div class="obra__tira" data-tira="grupos" role="group" aria-label="${t('Qué quieres cambiar')}">
        ${grupos().map((id) => `<button type="button" class="filtro" data-grupo="${id}" aria-pressed="${grupo === id}">${nombres[id]}</button>`).join('')}
      </div>
      ${grupo === 'estilo' ? htmlEstilo() : `<div class="obra__tira obra__tira--cosas" data-tira="cosas">${Object.keys(MUEBLES).filter((k) => MUEBLES[k].grupo === grupo).map((k) => `
        <button type="button" class="cosa" data-comprar="${k}" aria-pressed="${enMano === k}" ${MUEBLES[k].precio > tengo ? 'disabled' : ''}>${iconoMueble(k)}<span>${nombreDe(k)}</span><strong>${moneda(MUEBLES[k].precio)}</strong></button>`).join('')}</div>`}`}`;
}

// Las habitaciones: las cerradas se pueden ver antes de abrirlas.
const htmlHabitaciones = () => `
  <div class="obra__tira habitaciones" data-tira="habitaciones" role="group" aria-label="${t('Habitaciones')}">
    ${Object.entries(HABITACIONES).map(([id, h]) => `<button type="button" class="filtro" data-hab="${id}" aria-pressed="${hab === id}">${abierta(id) ? h.icono : '🔒'} ${t(h.nombre)}</button>`).join('')}
  </div>`;
function htmlAbrir() {
  const { precio, nombre } = HABITACIONES[hab]; const falta = precio - saldo();
  return `
    ${aviso ? `<p class="aviso aviso--error" role="alert">${aviso}</p>` : ''}
    <button type="button" class="boton" data-abrir ${falta > 0 ? 'disabled' : ''}>${t('Abrir: {x}', { x: t(nombre) })} · ${moneda(precio)}</button>
    <p class="nota-pie">${falta > 0 ? tn(falta, 'Falta {n} moneda.', 'Faltan {n} monedas.') : t('Lo que cuesta una habitación no se puede devolver.')}</p>`;
}

function html() {
  const dos = hayNosotros();
  const nombre = dos ? esc(nombrePareja()) : '';
  return `
    ${cabecera({ etiqueta: 'Juegos', titulo: dos ? 'Nuestra casa, *cubito a cubito*' : 'Mi casa, *cubito a cubito*' })}
    <p class="fila-gestos"><a class="enlace-suave" href="#/ciudad">← ${t('Volver a la ciudad')}</a></p>
    <section class="tarjeta tarjeta--casa ${decorando ? 'tarjeta--obra' : ''}" aria-labelledby="titulo-casa">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-casa">${dos ? t('La casa de los dos') : t('Mi casa')}</h2>
        <span class="monedas" aria-label="${t('{n} monedas', { n: saldo() })}">${moneda(saldo())}</span>
      </div>
      ${htmlHabitaciones()}
      <div class="girar ${decorando ? 'girar--decorando' : ''}" data-girar="casa">${dibujo()}</div>
      <div class="girar__botones">
        <button type="button" class="boton-icono" data-vuelta="-1" aria-label="${t('Girar a la izquierda')}">↺</button>
        <span>${t('Arrastra para girarlo')}</span>
        <button type="button" class="boton-icono" data-vuelta="1" aria-label="${t('Girar a la derecha')}">↻</button>
      </div>
      ${!abierta(hab) ? htmlAbrir() : decorando ? `<div class="obra">${htmlObra()}</div>` : `<button class="boton boton--mini" type="button" data-decorar>🛋 ${t('Comprar y colocar')}</button>
      <p class="nota-pie">${t('Toca lo que quieras: casi todo hace algo.')}</p>`}
    </section>
    <section class="tarjeta" aria-labelledby="titulo-monedas">
      <h2 class="tarjeta__titulo" id="titulo-monedas">${t('Cómo se ganan las monedas')}</h2>
      <ul class="lista-monedas">
        <li>🎲 ${t('Juego del día: 1 moneda por cada 10 puntos.')}</li>
        <li>✓ ${t('Tareas hechas: 1 cada una, hasta 5 al día.')}</li>
        <li>✦ ${t('Hábitos marcados: 1 cada uno, hasta 5 al día.')}</li>
      </ul>
      <p class="texto-suave">${dos
    ? t('Tú has ganado {a} y {nombre}, {b}. Con las {r} de regalo, son de los dos.', { a: misMonedas(), b: susMonedas(), nombre, r: REGALO })
    : t('Has ganado {a}, más {r} de regalo.', { a: misMonedas(), r: REGALO })} ${t('Si devuelves un mueble, recuperas todas sus monedas.')}</p>
    </section>`;
}

const dibujo = (girando = false) => casaSVG({ hab, giro, girando, elegido: decorando ? elegido : '', etiqueta: `${t(HABITACIONES[hab].nombre)}: ${t('Habitación con {n} cosas', { n: muebles(hab).length })}` });

export default {
  render(lienzo) {
    giro = 0; decorando = false; enMano = ''; elegido = ''; aviso = ''; hab = 'salon'; grupo = 'estar';
    const pintar = (enfocar) => {
      const antes = Object.fromEntries([...lienzo.querySelectorAll('[data-tira]')].map((x) => [x.dataset.tira, x.scrollLeft]));
      lienzo.innerHTML = html();
      lienzo.querySelectorAll('[data-tira]').forEach((x) => { x.scrollLeft = antes[x.dataset.tira] || 0; }); // las tiras se quedan por donde iban
      if (enfocar) lienzo.querySelector(enfocar)?.focus({ preventScroll: true });
    };
    const redibujar = (girando) => { const z = lienzo.querySelector('[data-girar]'); if (z) z.innerHTML = dibujo(girando); };
    const svg = () => lienzo.querySelector('[data-girar] svg');
    const soltarTodo = () => { enMano = ''; elegido = ''; aviso = ''; };

    // Guarda, vuelve a pintar y, si la nube falla, lo dice.
    function guardar(promesa, enfocar) {
      aviso = '';
      promesa.then((error) => {
        if (!error || !lienzo.isConnected) return;
        aviso = t('No se ha podido guardar: la casa es de los dos y hace falta conexión.');
        elegido = '';
        pintar();
      });
      pintar(enfocar);
    }
    const AVISOS = () => ({ suelo: t('Eso va en el suelo.'), pared: t('Eso va en la pared.'), ocupado: t('Ahí ya hay algo: prueba en otro sitio.') });
    function comprar(r, enfocar) {
      if (typeof r === 'string') { aviso = AVISOS()[r]; pintar(enfocar); return; }
      if (muebles(hab).length >= MAX_MUEBLES) { aviso = t('Ya no cabe nada más: devuelve algo primero.'); pintar(enfocar); return; }
      if (MUEBLES[r.t].precio > saldo()) { aviso = t('No hay monedas suficientes.'); enMano = ''; pintar(enfocar); return; }
      const promesa = guardarMueble(r);
      if (MUEBLES[r.t].precio > saldo()) enMano = ''; // ya no da para otro igual
      guardar(promesa, enfocar);
    }

    function tocar(x, y) {
      const lista = muebles(hab);
      if (decorando) {
        const exacto = enMano || elegido;
        const cosa = exacto ? document.elementFromPoint(x, y)?.closest?.('[data-cosa]') : cosaCerca(svg(), x, y, (k) => !/^(yo|pareja):/.test(k));
        const id = cosa?.dataset.cosa.split(':')[1];
        const tocado = lista.find((m) => m.id === id);
        // Con algo en la mano, una alfombra no estorba: se pone encima.
        const estorba = tocado && !(MUEBLES[tocado.t].donde === 'alfombra' && (enMano || elegido) && MUEBLES[enMano || lista.find((m) => m.id === elegido)?.t]?.donde === 'suelo');
        if (estorba && tocado.id !== elegido) { soltarTodo(); elegido = tocado.id; pintar(); return; }
        const punto = puntoEnCasa(svg(), x, y, hab);
        const el = lista.find((m) => m.id === elegido);
        if (!punto || (!el && !enMano)) return;
        if (!el) { comprar(colocarMueble({ t: enMano, h: hab, g: 0, c: MUEBLES[enMano].c || 0 }, punto, lista)); return; }
        const r = colocarMueble(el, punto, lista);
        if (typeof r === 'string') { aviso = AVISOS()[r]; pintar(); } else guardar(guardarMueble(r));
        return;
      }
      const cosa = cosaCerca(svg(), x, y);
      if (!cosa) return;
      const [tipo, id] = cosa.dataset.cosa.split(':');
      const b = cosa.getBBox(); const cx = b.x + b.width / 2;
      if (tipo === 'yo' || tipo === 'pareja') {
        svg().querySelectorAll('[data-cosa^="yo:"], [data-cosa^="pareja:"]').forEach((m) => mover(m, 'baila', 1500));
        lluvia(svg(), cx, b.y, hayNosotros() ? ['❤️', '🎶', '❤️'] : ['🎵', '🎶', '🎵']);
        return;
      }
      const { toca, donde } = MUEBLES[tipo];
      if (toca === 'luz') { alternarLuzCasa(id); redibujar(false); return; }
      if (!toca) return;
      mover(cosa, donde === 'pared' ? 'tiembla' : 'salta', 600);
      if (toca.length === 1 && /\w/.test(toca[0])) soltar(svg(), cx, b.y - 2, t(toca[0]), { tam: 15, dy: -26 });
      else lluvia(svg(), cx, b.y, toca);
    }

    let pendiente = 0; let vuelta = 0;
    conectarGiro(lienzo, (que, cambio, fin) => {
      cancelAnimationFrame(vuelta);
      giro = (giro + cambio) % VUELTA;
      cancelAnimationFrame(pendiente);
      if (fin) redibujar(false); else pendiente = requestAnimationFrame(() => redibujar(true));
    }, (que, x, y) => tocar(x, y));

    function darVuelta(lado) {
      cancelAnimationFrame(vuelta);
      const desde = giro;
      const hasta = (Math.round(desde / (VUELTA / 4)) + lado) * (VUELTA / 4);
      if (sinMovimiento()) { giro = hasta % VUELTA; redibujar(false); return; }
      const inicio = performance.now();
      const cuadro = (ahora) => {
        const f = Math.max(0, Math.min(1, (ahora - inicio) / 420));
        giro = f < 1 ? desde + (hasta - desde) * (1 - (1 - f) ** 3) : hasta % VUELTA;
        redibujar(f < 1);
        if (f < 1 && lienzo.isConnected) vuelta = requestAnimationFrame(cuadro);
      };
      vuelta = requestAnimationFrame(cuadro);
    }

    lienzo.addEventListener('click', (e) => {
      const b = (s) => e.target.closest(s);
      const lista = muebles(hab);
      const el = lista.find((m) => m.id === elegido);
      if (b('[data-vuelta]')) darVuelta(Number(b('[data-vuelta]').dataset.vuelta));
      else if (b('[data-hab]')) {
        const id = b('[data-hab]').dataset.hab;
        if (id !== hab) { hab = id; soltarTodo(); if (!grupos().includes(grupo)) grupo = 'estar'; if (!abierta(hab)) decorando = false; }
        pintar(`[data-hab="${id}"]`);
      } else if (b('[data-abrir]')) {
        if (abierta(hab) || HABITACIONES[hab].precio > saldo()) { pintar(); return; }
        decorando = true; grupo = { dormitorio: 'dormir', cocina: 'agua', bano: 'agua', estudio: 'aficiones', jardin: 'fuera' }[hab] || 'estar';
        guardar(abrirHabitacion(hab), `[data-grupo="${grupo}"]`);
      } else if (b('[data-decorar]')) {
        decorando = !decorando; soltarTodo(); pintar(decorando ? `[data-grupo="${grupo}"]` : '[data-decorar]');
        if (decorando) lienzo.querySelector('.tarjeta--obra').scrollIntoView({ block: 'start', behavior: sinMovimiento() ? 'auto' : 'smooth' });
      }
      else if (b('[data-grupo]')) { grupo = b('[data-grupo]').dataset.grupo; soltarTodo(); pintar(`[data-grupo="${grupo}"]`); }
      else if (b('[data-comprar]')) {
        const k = b('[data-comprar]').dataset.comprar;
        const ya = enMano === k;
        soltarTodo();
        if (!ya) enMano = k;
        pintar(`[data-comprar="${k}"]`);
      } else if (b('[data-soltar]')) { soltarTodo(); pintar(`[data-grupo="${grupo}"]`); }
      else if (b('[data-donde-quepa]')) {
        const r = colocarDondeQuepa({ t: enMano, h: hab, g: 0, c: MUEBLES[enMano].c || 0 }, lista, giro);
        if (typeof r === 'string') { aviso = t('No queda sitio libre para eso.'); pintar('[data-donde-quepa]'); } else comprar(r, '[data-donde-quepa]');
      } else if (b('[data-estilo]')) {
        const { estilo: clave, valor } = b('[data-estilo]').dataset;
        guardar(guardarEstilo(hab, clave, valor), `[data-estilo="${clave}"][data-valor="${valor}"]`);
      } else if (el && b('[data-girar-mueble]')) {
        const [w, d] = medidasDe(el);
        const centro = { x: el.x + w / 2, y: el.y + d / 2 };
        const r = [1, 2, 3].map((n) => colocarMueble({ ...el, g: (el.g + n) % 4 }, centro, lista)).find((x) => typeof x === 'object');
        if (r) guardar(guardarMueble(r), '[data-girar-mueble]'); else { aviso = t('Aquí no cabe girado: muévelo un poco.'); pintar('[data-girar-mueble]'); }
      } else if (el && b('[data-color]')) { const c = b('[data-color]').dataset.color; guardar(guardarMueble({ ...el, c }), `[data-color="${c}"]`); }
      else if (el && b('[data-devolver]')) { elegido = ''; guardar(quitarMueble(el.id), `[data-grupo="${grupo}"]`); }
    });

    lienzo.addEventListener('change', (e) => {
      const el = muebles(hab).find((m) => m.id === elegido);
      if (e.target.matches('[data-pared-libre]')) guardar(guardarEstilo(hab, 'pared', e.target.value), '[data-pared-libre]');
      else if (el && e.target.matches('[data-color-libre]')) guardar(guardarMueble({ ...el, c: e.target.value }), '[data-color-libre]');
      else if (el && e.target.matches('[data-llevar]') && e.target.value) {
        const otra = e.target.value;
        const r = muebles(otra).length >= MAX_MUEBLES ? '' : colocarDondeQuepa({ ...el, h: otra }, muebles(otra), 0);
        if (typeof r === 'string') { aviso = t('No queda sitio libre para eso.'); pintar(); return; }
        hab = otra; giro = 0;
        guardar(guardarMueble(r), '[data-soltar]');
      }
    });

    // Lo que cambia la otra persona se ve al momento.
    let ultimo = '';
    const huella = () => JSON.stringify([muebles(), Object.keys(HABITACIONES).map((h) => [abierta(h), estilo(h)]), saldo()]);
    const dejar = alCambiarNosotros(() => {
      if (!lienzo.isConnected) { dejar(); return; }
      const h = huella();
      if (h !== ultimo) { ultimo = h; pintar(); }
    });
    ultimo = huella();
    pintar();
  },
};
