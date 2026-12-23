// Sección «Nuestra ciudad» (se abre desde Juegos; no sale en el menú): la mini ciudad que se va ampliando.
// La lógica y el dibujo están en js/ciudad.js; lo que se construye, en js/edificios.js; las monedas, en js/monedas.js.

import { cabecera, esc } from '../ui.js';
import { t, tn } from '../i18n.js';
import { nombrePareja } from '../pareja.js';
import { hayNosotros, alCambiarNosotros } from '../nosotros.js';
import { conectarGiro, VUELTA } from '../cubos.js';
import { sinMovimiento } from '../monigote.js';
import { cosaCerca, mover, soltar, lluvia } from '../rio-vivo.js';
import { COLORES_MUEBLE } from '../muebles.js';
import { EDIFICIOS, GRUPOS_CIUDAD } from '../edificios.js';
import { misMonedas, susMonedas, REGALO } from '../monedas.js';
import { saldo } from '../casa.js';
import {
  cosas, lado, nivelTerreno, TERRENOS, vecinos, rangoCiudad, valorDe, centroDe, ciudadSVG, iconoCiudad, puntoEnCiudad, colocarEn, colocarDondeQuepa,
  guardarCosa, quitarCosa, ampliarTerreno, alternarLuzCiudad, MAX_COSAS_CIUDAD,
} from '../ciudad.js';

let giro = 0;
let cerca = false;     // en el móvil: ampliada, se pasea con el dedo
let construyendo = false;
let grupo = 'suelo';   // pestaña de la tienda (GRUPOS_CIUDAD) o 'terreno'
let enMano = '';       // lo que se va a construir
let elegida = '';      // id de lo que se está cambiando
let aviso = null;      // { tipo: 'error' | 'ok', texto }

const moneda = (n) => `<span class="moneda" aria-hidden="true"></span>${n}`;
const nombreDe = (tipo) => t(EDIFICIOS[tipo].nombre);
const nombreGrupo = () => ({
  suelo: t('Calles y suelo'), casas: t('Casas'), tiendas: t('Tiendas'), publico: t('Para todos'), ocio: t('Ocio'), detalles: t('Plantas y detalles'), vehiculos: t('Vehículos'), terreno: `⤢ ${t('Terreno')}`,
});

function htmlTerreno(tengo) {
  const sig = TERRENOS[nivelTerreno() + 1];
  const N = lado();
  if (!sig) return `<p class="texto-suave">${t('Vuestro terreno ya es el más grande: {n} × {n} casillas.', { n: N })}</p>`;
  return `
    <p class="texto-suave">${t('Ahora tiene {n} × {n} casillas.', { n: N })} ${t('El terreno no se puede devolver.')}</p>
    <button type="button" class="boton" data-ampliar ${sig.precio > tengo ? 'disabled' : ''}>${t('Ampliar a {n} × {n}', { n: sig.lado })} · ${moneda(sig.precio)}</button>
    ${sig.precio > tengo ? `<p class="nota-pie">${tn(sig.precio - tengo, 'Falta {n} moneda.', 'Faltan {n} monedas.')}</p>` : ''}`;
}

function htmlElegida(el, tengo) {
  const def = EDIFICIOS[el.t];
  const sube = def.plantas && el.n < def.plantas;
  return `<div class="cosas-guia__botones">
    ${el.t === 'hogar' ? `<a class="boton-mini" href="#/casa">🚪 ${t('Entrar en casa')}</a>` : ''}
    ${sube ? `<button type="button" class="boton-mini" data-subir ${def.mejora > tengo ? 'disabled' : ''}>⬆ ${t('Una planta más')} ${moneda(def.mejora)}</button>` : ''}
    ${def.capa === 'base' ? '' : `<button type="button" class="boton-mini" data-girar-cosa>↻ ${t('Girar')}</button>`}
    ${def.color ? `<button type="button" class="boton-mini" data-color-cosa><span class="muestra" style="background:${COLORES_MUEBLE[(el.c + 1) % COLORES_MUEBLE.length]}"></span>${t('Otro color')}</button>` : ''}
    ${el.t === 'hogar' ? '' : `<button type="button" class="boton-mini" data-devolver>${t('Quitar')} +${moneda(valorDe(el))}</button>`}
    <button type="button" class="boton-mini" data-soltar>✓ ${t('Listo')}</button></div>`;
}

function htmlTienda() {
  const tengo = saldo();
  const el = cosas().find((x) => x.id === elegida);
  const guia = el ? t('{x}: toca otro sitio para moverlo.', { x: nombreDe(el.t) })
    : enMano ? t('{x}: toca el terreno donde lo quieras. Puedes poner varios seguidos.', { x: nombreDe(enMano) })
      : t('Elige algo y toca el terreno donde lo quieras. Toca algo ya construido para cambiarlo.');
  const nombres = nombreGrupo();
  return `
    <div class="decorar">
      <div class="cosas-guia" role="status">
        <p>${guia}</p>
        ${el ? htmlElegida(el, tengo) : ''}
        ${enMano ? `<div class="cosas-guia__botones"><button type="button" class="boton-mini" data-donde-quepa>🎲 ${t('Ponlo donde quepa')}</button><button type="button" class="boton-mini" data-soltar>✕ ${t('Ya no quiero más')}</button></div>` : ''}
      </div>
      <div class="filtros monigote-grupos" role="group" aria-label="${t('Qué quieres construir')}">
        ${[...GRUPOS_CIUDAD, 'terreno'].map((id) => `<button type="button" class="filtro" data-grupo="${id}" aria-pressed="${grupo === id}">${nombres[id]}</button>`).join('')}
      </div>
      ${grupo === 'terreno' ? htmlTerreno(tengo) : `<div class="cosas cosas--tienda">${Object.keys(EDIFICIOS).filter((k) => EDIFICIOS[k].grupo === grupo).map((k) => `
        <button type="button" class="cosa" data-comprar="${k}" aria-pressed="${enMano === k}" ${EDIFICIOS[k].precio > tengo ? 'disabled' : ''}>${iconoCiudad(k)}<span>${nombreDe(k)}${EDIFICIOS[k].gente ? ` <small>👤 ${EDIFICIOS[k].gente}</small>` : ''}</span><strong>${moneda(EDIFICIOS[k].precio)}</strong></button>`).join('')}</div>`}
    </div>`;
}

function htmlRango() {
  const n = vecinos();
  const { rango, siguiente, faltan } = rangoCiudad(n);
  const parte = siguiente ? ((n - rango.desde) / (siguiente.desde - rango.desde)) * 100 : 100;
  return `
    <div class="rango">
      <p><strong>${t(rango.nombre)}</strong> · 👤 ${tn(n, '{n} vecino', '{n} vecinos')}</p>
      <div class="barra" aria-hidden="true"><span class="barra__relleno" style="width:${parte.toFixed(0)}%; background: var(--granate)"></span></div>
      <p class="nota-pie">${siguiente ? tn(faltan, 'Falta {n} vecino para subir a «{x}». Los traen las casas.', 'Faltan {n} vecinos para subir a «{x}». Los traen las casas.', { x: t(siguiente.nombre) }) : t('Es lo más grande que se puede ser. ¡Enhorabuena!')}</p>
    </div>`;
}

function html() {
  const dos = hayNosotros();
  const nombre = dos ? esc(nombrePareja()) : '';
  return `
    ${cabecera({ etiqueta: 'Juegos', titulo: dos ? 'Nuestra ciudad, *cubito a cubito*' : 'Mi ciudad, *cubito a cubito*' })}
    <p class="fila-gestos"><a class="enlace-suave" href="#/juegos">← ${t('Volver a Juegos')}</a></p>
    <section class="tarjeta tarjeta--casa" aria-labelledby="titulo-ciudad">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-ciudad">${dos ? t('La ciudad de los dos') : t('Mi ciudad')}</h2>
        <span class="monedas" aria-label="${t('{n} monedas', { n: saldo() })}">${moneda(saldo())}</span>
      </div>
      ${htmlRango()}
      ${aviso ? `<p class="aviso ${aviso.tipo === 'error' ? 'aviso--error' : 'aviso--ok'}" role="status">${aviso.texto}</p>` : ''}
      <div class="girar ${construyendo ? 'girar--decorando' : ''} ${cerca ? 'girar--cerca' : ''}" data-girar="ciudad" ${cerca ? 'data-cerca tabindex="0"' : ''}>${dibujo()}</div>
      <div class="girar__botones">
        <button type="button" class="boton-icono" data-vuelta="-1" aria-label="${t('Girar a la izquierda')}">↺</button>
        <span>${cerca ? t('Arrastra para pasear') : t('Arrastra para girarlo')}</span>
        <button type="button" class="boton-icono" data-vuelta="1" aria-label="${t('Girar a la derecha')}">↻</button>
      </div>
      <button type="button" class="boton-mini rio-cerca" data-acercar aria-pressed="${cerca}">🔍 ${cerca ? t('Verlo entero') : t('Acercar')}</button>
      <button class="boton ${construyendo ? 'boton--suave' : ''} boton--mini" type="button" data-construir aria-expanded="${construyendo}">${construyendo ? `✓ ${t('Terminar')}` : `🏗 ${t('Construir y ampliar')}`}</button>
      ${construyendo ? htmlTienda() : `<p class="nota-pie">${t('Toca lo que quieras: casi todo hace algo. Toca vuestra casa para entrar.')}</p>`}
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
    : t('Has ganado {a}, más {r} de regalo.', { a: misMonedas(), r: REGALO })} ${t('Si quitas algo, recuperas todas sus monedas.')}</p>
    </section>`;
}

const dibujo = (girando = false) => ciudadSVG({ giro, girando, elegida: construyendo ? elegida : '', etiqueta: t('Ciudad con {n} cosas', { n: cosas().length }) });

export default {
  render(lienzo) {
    construyendo = false; enMano = ''; elegida = ''; aviso = null; grupo = 'suelo';
    const marco = () => lienzo.querySelector('[data-girar]');
    const svg = () => marco()?.querySelector('svg');
    const pintar = (enfocar) => {
      const m = marco(); const donde = m && [m.scrollLeft, m.scrollTop]; // ampliada, se queda donde estaba
      lienzo.innerHTML = html();
      if (donde && cerca) { marco().scrollLeft = donde[0]; marco().scrollTop = donde[1]; }
      if (enfocar) lienzo.querySelector(enfocar)?.focus({ preventScroll: true });
    };
    const redibujar = (girando) => { const m = marco(); if (m) m.innerHTML = dibujo(girando); };
    const soltarTodo = () => { enMano = ''; elegida = ''; aviso = null; };
    const mal = (texto) => { aviso = { tipo: 'error', texto }; };
    const MOTIVOS = () => ({ ocupado: t('Ahí ya hay algo: prueba en otro sitio.'), via: t('Eso va por la calle: pon antes una.'), agua: t('Eso va en el agua: pon antes un poco.'), base: t('Ahí no: ese suelo es para otra cosa.') });

    // Hace un cambio, vuelve a pintar y, si la nube falla, lo dice. Si la ciudad sube de rango, se celebra.
    function guardar(hacer, enfocar) {
      const antes = rangoCiudad().rango;
      aviso = null;
      const promesa = hacer();
      const ahora = rangoCiudad().rango;
      const sube = ahora.desde > antes.desde;
      if (sube) aviso = { tipo: 'ok', texto: `🎉 ${t('¡Ha crecido! Ahora es: {x}.', { x: t(ahora.nombre) })}` };
      promesa.then((error) => {
        if (!lienzo.isConnected) return;
        if (error) { mal(t('No se ha podido guardar: la ciudad es de los dos y hace falta conexión.')); elegida = ''; pintar(); return; }
        // Con pareja, lo guardado llega un poco después.
        const despues = rangoCiudad().rango;
        if (!sube && despues.desde > antes.desde) { aviso = { tipo: 'ok', texto: `🎉 ${t('¡Ha crecido! Ahora es: {x}.', { x: t(despues.nombre) })}` }; pintar(enfocar); }
      });
      pintar(enfocar);
    }
    function construir(r, enfocar) {
      if (typeof r === 'string') { mal(MOTIVOS()[r]); pintar(enfocar); return; }
      const precio = EDIFICIOS[r.t].precio;
      if (cosas().length >= MAX_COSAS_CIUDAD) { mal(t('Ya no cabe nada más: quita algo primero.')); pintar(enfocar); return; }
      if (precio > saldo()) { mal(t('No hay monedas suficientes.')); enMano = ''; pintar(enfocar); return; }
      guardar(() => { const p = guardarCosa(r); if (precio > saldo()) enMano = ''; return p; }, enfocar);
    }

    function tocar(x, y) {
      const lista = cosas();
      if (construyendo) {
        const el = lista.find((c) => c.id === elegida);
        const deNadie = (k) => !/^(yo|pareja|vecino):/.test(k);
        if (!enMano) {
          const id = (el ? document.elementFromPoint(x, y)?.closest?.('[data-cosa]') : cosaCerca(svg(), x, y, deNadie))?.dataset.cosa.split(':')[1];
          const otra = lista.find((c) => c.id === id && c.id !== elegida);
          // Si se está moviendo algo que cabe justo ahí (un coche en la calle), se mueve; si no, se elige lo tocado.
          const punto = puntoEnCiudad(svg(), x, y);
          const r = el && punto ? colocarEn(el, punto, lista) : null;
          if (otra && typeof r !== 'object' || otra && !r) { soltarTodo(); elegida = otra.id; pintar(); return; }
          if (!el || !punto) return;
          if (typeof r === 'string') { mal(MOTIVOS()[r]); pintar(); } else guardar(() => guardarCosa(r));
          return;
        }
        const punto = puntoEnCiudad(svg(), x, y);
        if (punto) construir(colocarEn({ t: enMano, g: 0, c: EDIFICIOS[enMano].c || 0, n: 1 }, punto, lista));
        return;
      }
      const cosa = cosaCerca(svg(), x, y);
      if (!cosa) return;
      const [tipo, id] = cosa.dataset.cosa.split(':');
      const b = cosa.getBBox(); const cx = b.x + b.width / 2;
      if (tipo === 'hogar') { location.hash = '#/casa'; return; }
      if (tipo === 'yo' || tipo === 'pareja') {
        svg().querySelectorAll('[data-cosa^="yo:"], [data-cosa^="pareja:"]').forEach((m) => mover(m, 'baila', 1500));
        lluvia(svg(), cx, b.y, hayNosotros() ? ['❤️', '🎶', '❤️'] : ['🎵', '🎶', '🎵']);
        return;
      }
      if (tipo === 'vecino') { mover(cosa, 'salta', 700); soltar(svg(), cx, b.y - 2, '👋'); return; }
      const { toca, capa, sobre } = EDIFICIOS[tipo];
      if (toca === 'luz') { alternarLuzCiudad(id); redibujar(false); return; }
      if (capa !== 'base') mover(cosa, sobre === 'agua' || capa === 'objeto' && !sobre ? 'mece' : 'salta', 700);
      if (!toca) { if (EDIFICIOS[tipo].gente) lluvia(svg(), cx, b.y, ['👋', '🏠', '👋']); return; }
      if (toca.length === 1) soltar(svg(), cx, b.y - 2, t(toca[0]), { tam: 15, dy: -26 }); else lluvia(svg(), cx, b.y, toca);
    }

    let pendiente = 0; let vuelta = 0;
    conectarGiro(lienzo, (que, cambio, fin) => {
      cancelAnimationFrame(vuelta);
      giro = (giro + cambio) % VUELTA;
      cancelAnimationFrame(pendiente);
      if (fin) redibujar(false); else pendiente = requestAnimationFrame(() => redibujar(true));
    }, (que, x, y) => tocar(x, y));

    function darVuelta(hacia) {
      cancelAnimationFrame(vuelta);
      const desde = giro;
      const hasta = (Math.round(desde / (VUELTA / 4)) + hacia) * (VUELTA / 4);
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
      const lista = cosas();
      const el = lista.find((x) => x.id === elegida);
      if (b('[data-vuelta]')) darVuelta(Number(b('[data-vuelta]').dataset.vuelta));
      else if (b('[data-acercar]')) {
        cerca = !cerca;
        pintar('[data-acercar]');
        const m = marco(); const yo = m.querySelector('[data-cosa^="hogar:"]')?.getBoundingClientRect();
        if (cerca && yo) { const r = m.getBoundingClientRect(); m.scrollLeft += yo.left + yo.width / 2 - r.left - r.width / 2; m.scrollTop += yo.top + yo.height / 2 - r.top - r.height / 2; }
      } else if (b('[data-construir]')) { construyendo = !construyendo; soltarTodo(); pintar('[data-construir]'); }
      else if (b('[data-grupo]')) { grupo = b('[data-grupo]').dataset.grupo; soltarTodo(); pintar(`[data-grupo="${grupo}"]`); }
      else if (b('[data-comprar]')) {
        const k = b('[data-comprar]').dataset.comprar;
        const ya = enMano === k;
        soltarTodo();
        if (!ya) enMano = k;
        pintar(`[data-comprar="${k}"]`);
      } else if (b('[data-soltar]')) { soltarTodo(); pintar(`[data-grupo="${grupo}"]`); }
      else if (b('[data-donde-quepa]')) construir(colocarDondeQuepa({ t: enMano, g: 0, c: EDIFICIOS[enMano].c || 0, n: 1 }, lista), '[data-donde-quepa]');
      else if (b('[data-ampliar]')) {
        const sig = TERRENOS[nivelTerreno() + 1];
        if (sig && sig.precio <= saldo()) guardar(ampliarTerreno, '[data-ampliar]');
      } else if (el && b('[data-subir]')) {
        if (EDIFICIOS[el.t].mejora <= saldo()) guardar(() => guardarCosa({ ...el, n: el.n + 1 }), '[data-subir]');
      } else if (el && b('[data-girar-cosa]')) {
        const r = [1, 2, 3].map((n) => colocarEn({ ...el, g: (el.g + n) % 4 }, centroDe(el), lista)).find((x) => typeof x === 'object');
        if (r) guardar(() => guardarCosa(r), '[data-girar-cosa]'); else { mal(t('Aquí no cabe girado: muévelo un poco.')); pintar('[data-girar-cosa]'); }
      } else if (el && b('[data-color-cosa]')) guardar(() => guardarCosa({ ...el, c: (el.c + 1) % COLORES_MUEBLE.length }), '[data-color-cosa]');
      else if (el && b('[data-devolver]')) { elegida = ''; guardar(() => quitarCosa(el.id), `[data-grupo="${grupo}"]`); }
    });

    // Lo que construye la otra persona se ve al momento.
    const huella = () => JSON.stringify([cosas(), lado(), saldo()]);
    let ultima = huella();
    const dejar = alCambiarNosotros(() => {
      if (!lienzo.isConnected) { dejar(); return; }
      const h = huella();
      if (h !== ultima) { ultima = h; pintar(); }
    });
    pintar();
  },
};
