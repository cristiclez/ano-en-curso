// Sección «Nuestra ciudad» (se abre desde Juegos; no sale en el menú): la mini ciudad que se va ampliando.
// La lógica y el dibujo están en js/ciudad.js; lo que se construye, en js/edificios.js; las monedas, en js/monedas.js.

import { cabecera, esc } from '../ui.js';
import { t, tn } from '../i18n.js';
import { nuevoId } from '../store.js';
import { nombrePareja } from '../pareja.js';
import { hayNosotros, alCambiarNosotros } from '../nosotros.js';
import { conectarGiro, VUELTA } from '../cubos.js';
import { sinMovimiento } from '../monigote.js';
import { cosaCerca, mover, soltar, lluvia } from '../rio-vivo.js';
import { paleta } from '../paleta.js';
import { EDIFICIOS, GRUPOS_CIUDAD, colorCiudad, admiteColor } from '../edificios.js';
import { misMonedas, susMonedas, REGALO } from '../monedas.js';
import { saldo } from '../casa.js';
import {
  cosas, lado, nivelTerreno, TERRENOS, vecinos, rangoCiudad, valorDe, centroDe, ciudadSVG, zonasSVG, bocetoSVG, iconoCiudad, puntoEnCiudad,
  colocarEn, colocarDondeQuepa, encajar, estorbo, casillasValidas, pisa, guardarVarias, ampliarTerreno, alternarLuzCiudad, MAX_COSAS_CIUDAD,
} from '../ciudad.js';

let giro = 0;
let cerca = false;     // en el móvil: ampliada, se pasea con el dedo
let construyendo = false;
let grupo = 'suelo';   // pestaña de la tienda (GRUPOS_CIUDAD) o 'terreno'
let pincel = '';       // calle, agua, árboles…: se pinta arrastrando, sin confirmar
let boceto = null;     // lo que se está colocando o cambiando: no se guarda hasta tocar ✓ (con id = ya estaba construido)
let pasos = [];        // para deshacer: [[{ id, antes, ahora }]]
let aviso = null;      // { tipo: 'error' | 'ok', texto }

const sePinta = (tipo) => { const x = EDIFICIOS[tipo]; return x.capa === 'base' || (x.grupo === 'detalles' && x.precio <= 5); };
const nueva = (tipo) => ({ t: tipo, g: 0, c: EDIFICIOS[tipo].c || 0, n: 1, v: 0 });
const CAMBIOS = ['x', 'y', 'g', 'c', 'n', 'v'];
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

const MOTIVOS = () => ({ ocupado: t('Ahí ya hay algo: prueba en otro sitio.'), via: t('Eso va por la calle: pon antes una.'), agua: t('Eso va en el agua: pon antes un poco.'), base: t('Ahí no: ese suelo es para otra cosa.') });

// Lo que cuesta (o devuelve) el boceto tal como está ahora.
const costeBoceto = () => valorDe(boceto) - (boceto.id ? valorDe(cosas().find((x) => x.id === boceto.id) || boceto) : 0);

function htmlBoceto(tengo) {
  const def = EDIFICIOS[boceto.t];
  const no = estorbo(boceto, cosas());
  const coste = costeBoceto();
  const caro = coste > tengo;
  return `
    <p class="obra__guia ${no || caro ? 'obra__guia--no' : ''}" role="status">${no ? MOTIVOS()[no] : caro ? t('No hay monedas suficientes.') : t('{x}: arrástralo o toca otra casilla para moverlo.', { x: nombreDe(boceto.t) })}</p>
    ${admiteColor(boceto.t) ? paleta('color', colorCiudad(boceto), def.tinte || '') : ''}
    <div class="obra__botones">
      ${boceto.id === 'hogar' ? `<a class="boton-mini" href="#/casa">🚪 ${t('Entrar en casa')}</a>` : ''}
      ${def.plantas && boceto.n < def.plantas ? `<button type="button" class="boton-mini" data-subir ${coste + def.mejora > tengo ? 'disabled' : ''}>⬆ ${t('Una planta más')} ${moneda(def.mejora)}</button>` : ''}
      ${def.capa === 'base' ? '' : `<button type="button" class="boton-mini" data-girar-cosa>↻ ${t('Girar')}</button>`}
      ${def.formas ? `<button type="button" class="boton-mini" data-forma>◆ ${t('Otra forma')} ${boceto.v + 1}/${def.formas}</button>` : ''}
      ${boceto.id && boceto.id !== 'hogar' ? `<button type="button" class="boton-mini" data-devolver>🗑 ${t('Quitar')} +${moneda(valorDe(cosas().find((x) => x.id === boceto.id) || boceto))}</button>` : ''}
    </div>
    <div class="obra__decidir">
      <button type="button" class="boton boton--suave" data-cancelar>✕ ${t('Cancelar')}</button>
      <button type="button" class="boton" data-poner ${no || caro ? 'disabled' : ''}>✓ ${boceto.id ? t('Dejarlo así') : t('Ponerlo')}${coste > 0 ? ` <span class="obra__precio">· ${moneda(coste)}</span>` : ''}</button>
    </div>`;
}

function htmlTienda(tengo) {
  const nombres = nombreGrupo();
  return `
    <div class="obra__linea">${aviso ? htmlAviso() : `<p class="obra__guia" role="status">${pincel ? t('{x}: arrastra por el terreno para pintar, o toca una casilla.', { x: nombreDe(pincel) }) : t('Elige algo de aquí abajo, o toca algo ya construido para cambiarlo.')}</p>`}${pincel ? `<button type="button" class="boton-mini" data-soltar aria-label="${t('Dejar de pintar')}">✓ ${t('Listo')}</button>` : ''}</div>
    <div class="obra__tira" data-tira="grupos" role="group" aria-label="${t('Qué quieres construir')}">
      ${[...GRUPOS_CIUDAD, 'terreno'].map((id) => `<button type="button" class="filtro" data-grupo="${id}" aria-pressed="${grupo === id}">${nombres[id]}</button>`).join('')}
    </div>
    ${grupo === 'terreno' ? `<div class="obra__terreno">${htmlTerreno(tengo)}</div>` : `<div class="obra__tira obra__tira--cosas" data-tira="cosas">${Object.keys(EDIFICIOS).filter((k) => EDIFICIOS[k].grupo === grupo).map((k) => `
      <button type="button" class="cosa" data-comprar="${k}" aria-pressed="${pincel === k}" ${EDIFICIOS[k].precio > tengo ? 'disabled' : ''}>${iconoCiudad(k)}<span>${nombreDe(k)}${EDIFICIOS[k].gente ? ` <small>👤 ${EDIFICIOS[k].gente}</small>` : ''}</span><strong>${moneda(EDIFICIOS[k].precio)}</strong></button>`).join('')}</div>`}`;
}

// La barra de abajo mientras se construye: siempre a la vista.
function htmlObra() {
  const tengo = saldo();
  return `
    <div class="obra__cabeza">
      <span class="monedas" aria-label="${t('{n} monedas', { n: tengo })}">${moneda(tengo)}</span>
      <button type="button" class="boton-mini" data-deshacer ${pasos.length ? '' : 'disabled'}>↶ ${t('Deshacer')}</button>
      <button type="button" class="boton-mini" data-construir>✓ ${t('Terminar')}</button>
    </div>
    ${boceto ? htmlBoceto(tengo) : htmlTienda(tengo)}`;
}
const htmlAviso = () => `<p class="aviso ${aviso.tipo === 'error' ? 'aviso--error' : 'aviso--ok'}" role="status">${aviso.texto}</p>`;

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
    <section class="tarjeta tarjeta--casa ${construyendo ? 'tarjeta--obra' : ''}" aria-labelledby="titulo-ciudad">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-ciudad">${dos ? t('La ciudad de los dos') : t('Mi ciudad')}</h2>
        <span class="monedas" aria-label="${t('{n} monedas', { n: saldo() })}">${moneda(saldo())}</span>
      </div>
      ${htmlRango()}
      ${aviso && !construyendo ? htmlAviso() : ''}
      <div class="girar ${construyendo ? 'girar--decorando' : ''} ${cerca ? 'girar--cerca' : ''}" data-girar="ciudad" ${cerca ? 'data-cerca tabindex="0"' : ''}>${dibujo()}</div>
      <div class="girar__botones">
        <button type="button" class="boton-icono" data-vuelta="-1" aria-label="${t('Girar a la izquierda')}">↺</button>
        <span>${construyendo ? '' : cerca ? t('Arrastra para pasear') : t('Arrastra para girarlo')}</span>
        <button type="button" class="boton-icono" data-vuelta="1" aria-label="${t('Girar a la derecha')}">↻</button>
      </div>
      <button type="button" class="boton-mini rio-cerca" data-acercar aria-pressed="${cerca}">🔍 ${cerca ? t('Verlo entero') : t('Acercar')}</button>
      ${construyendo ? `<div class="obra">${htmlObra()}</div>` : `<button class="boton boton--mini" type="button" data-construir>🏗 ${t('Construir y ampliar')}</button>
      <p class="nota-pie">${t('Toca lo que quieras: casi todo hace algo. Toca vuestra casa para entrar.')}</p>`}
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

const dibujo = (girando = false) => ciudadSVG({ giro, girando, oculta: boceto?.id || '', etiqueta: t('Ciudad con {n} cosas', { n: cosas().length }) });

export default {
  render(lienzo) {
    construyendo = false; pincel = ''; boceto = null; pasos = []; aviso = null; grupo = 'suelo';
    const marco = () => lienzo.querySelector('[data-girar]');
    const svg = () => marco()?.querySelector('svg');
    const enfocar = (que) => { if (que) lienzo.querySelector(que)?.focus({ preventScroll: true }); };
    // Las tiras de la tienda se quedan por donde iban.
    const tiras = () => Object.fromEntries([...lienzo.querySelectorAll('[data-tira]')].map((x) => [x.dataset.tira, x.scrollLeft]));
    const volverTiras = (antes) => lienzo.querySelectorAll('[data-tira]').forEach((x) => { x.scrollLeft = antes[x.dataset.tira] || 0; });
    function pintar(foco) {
      const m = marco(); const donde = m && [m.scrollLeft, m.scrollTop]; const antes = tiras(); // ampliada, se queda donde estaba
      lienzo.innerHTML = html();
      if (donde && cerca) { marco().scrollLeft = donde[0]; marco().scrollTop = donde[1]; }
      volverTiras(antes); pintarCapas(); enfocar(foco);
    }
    function redibujar(girando) { const m = marco(); if (m) { m.innerHTML = dibujo(girando); pintarCapas(); } }
    // Solo la barra de abajo: el dibujo no se toca.
    function pintarObra(foco) {
      const o = lienzo.querySelector('.obra'); if (!o) return;
      const antes = tiras();
      o.innerHTML = htmlObra(); volverTiras(antes); enfocar(foco);
    }
    let trazo = null; // lo que se lleva pintado sin levantar el dedo
    let zonas = { clave: '', casillas: [] };
    function pintarCapas() {
      const s = svg(); if (!s || !construyendo) return;
      const que = boceto || (pincel ? nueva(pincel) : null);
      const [z, b] = ['zonas', 'boceto'].map((k) => s.querySelector(`[data-capa="${k}"]`));
      if (que) {
        const lista = cosas(); const clave = `${que.id || ''}|${que.t}|${que.g % 2}|${lado()}|${JSON.stringify(lista.map((x) => [x.id, x.x, x.y, x.g]))}`;
        if (zonas.clave !== clave) zonas = { clave, casillas: casillasValidas(que, lista) };
      }
      z.innerHTML = que ? zonasSVG(zonas.casillas, giro) : '';
      pintarBoceto(b);
    }
    function pintarBoceto(b = svg()?.querySelector('[data-capa="boceto"]')) {
      if (b) b.innerHTML = trazo?.puestas.length ? bocetoSVG(trazo.puestas, giro) : boceto ? bocetoSVG([boceto], giro, !estorbo(boceto, cosas())) : '';
    }
    const soltarTodo = () => { pincel = ''; boceto = null; trazo = null; aviso = null; };
    const mal = (texto) => { aviso = { tipo: 'error', texto }; };

    // Hace un cambio, vuelve a pintar y, si la nube falla, lo dice. Si la ciudad sube de rango, se celebra.
    let guardando = false;
    let ultima = '';
    const huella = () => JSON.stringify([cosas(), lado(), saldo()]);
    function guardar(hacer, foco, siFalla = () => {}) {
      const antes = rangoCiudad().rango;
      aviso = null;
      guardando = true;
      const promesa = hacer();
      guardando = false; ultima = huella();
      const ahora = rangoCiudad().rango;
      if (ahora.desde > antes.desde) aviso = { tipo: 'ok', texto: `🎉 ${t('¡Ha crecido! Ahora es: {x}.', { x: t(ahora.nombre) })}` };
      promesa.then((error) => {
        if (!error) return;
        siFalla();
        if (!lienzo.isConnected) return;
        boceto = null; mal(t('No se ha podido guardar: la ciudad es de los dos y hace falta conexión.')); pintar();
      });
      pintar(foco);
    }
    // cambios: [{ id, antes, ahora }] (null = no estaba / se quita). Se guardan a la vez y se deshacen a la vez.
    function construir(cambios, foco) {
      if (!cambios.length) { pintar(foco); return; }
      pasos.push(cambios);
      if (pasos.length > 30) pasos.shift();
      guardar(() => guardarVarias(cambios), foco, () => { pasos = pasos.filter((p) => p !== cambios); });
    }
    function deshacer() {
      soltarTodo();
      const cambios = pasos.pop();
      if (!cambios) { pintar(); return; }
      const lista = cosas();
      const igual = (a, b) => (!a && !b) || (a && b && ['t', ...CAMBIOS].every((k) => a[k] === b[k]));
      const resto = lista.filter((x) => !cambios.some((c) => c.id === x.id));
      const coste = cambios.reduce((s, c) => s + (c.antes ? valorDe(c.antes) : 0) - (c.ahora ? valorDe(c.ahora) : 0), 0);
      // Puede que la otra persona haya tocado lo mismo, o que ese sitio ya no esté libre.
      if (cambios.some((c) => !igual(lista.find((x) => x.id === c.id), c.ahora) || (c.antes && estorbo(c.antes, resto)))) { mal(t('Eso ya no se puede deshacer: ha cambiado después.')); pintar('[data-deshacer]'); return; }
      if (coste > saldo()) { pasos.push(cambios); mal(t('No hay monedas suficientes.')); pintar('[data-deshacer]'); return; }
      // Lo que sostenía algo (una calle con un coche encima) no se puede quitar.
      const sinEllo = [...resto, ...cambios.map((c) => c.antes).filter(Boolean)];
      if (cambios.some((c) => c.ahora && EDIFICIOS[c.ahora.t].capa === 'base') && sinEllo.some((x) => EDIFICIOS[x.t].sobre && estorbo(x, sinEllo))) { pasos.push(cambios); mal(t('Quita antes lo que hay encima.')); pintar('[data-deshacer]'); return; }
      guardar(() => guardarVarias(cambios.map((c) => ({ id: c.id, ahora: c.antes }))), '[data-deshacer]', () => pasos.push(cambios));
    }

    // ---------- Pintar arrastrando y mover el boceto con el dedo ----------

    let gesto = null; // { id: puntero, tipo: 'pintar' | 'mover', dx, dy, x, y }
    let repintar = false; let paseo = 0;
    function pintarEn(p) {
      const hasta = [Math.floor(p.x), Math.floor(p.y)];
      let [x, y] = trazo.fin || hasta;
      // De casilla en casilla, sin saltos en diagonal: así las calles quedan unidas.
      for (;;) {
        const lista = [...trazo.lista, ...trazo.puestas];
        const r = colocarEn(nueva(pincel), { x: x + 0.5, y: y + 0.5 }, lista);
        if (typeof r === 'string') { if (!trazo.puestas.length && !lista.some((c) => c.t === pincel && c.x === x && c.y === y)) trazo.motivo = MOTIVOS()[r]; }
        else if (lista.length >= MAX_COSAS_CIUDAD) trazo.motivo = t('Ya no cabe nada más: quita algo primero.');
        else if ((trazo.puestas.length + 1) * EDIFICIOS[pincel].precio > trazo.tengo) trazo.motivo = t('No hay monedas suficientes.');
        else trazo.puestas.push({ ...r, v: Math.floor(Math.random() * (EDIFICIOS[pincel].formas || 1)), id: nuevoId(), creado: Date.now() + trazo.puestas.length });
        const [fx, fy] = [hasta[0] - x, hasta[1] - y];
        if (!fx && !fy) break;
        if (Math.abs(fx) >= Math.abs(fy)) x += Math.sign(fx); else y += Math.sign(fy);
      }
      trazo.fin = hasta;
      pintarBoceto();
      const guia = lienzo.querySelector('.obra__guia');
      const n = trazo.puestas.length;
      if (guia && n) guia.innerHTML = `${nombreDe(pincel)} × ${n} · ${moneda(n * EDIFICIOS[pincel].precio)}`;
    }
    function seguir() {
      const p = puntoEnCiudad(svg(), gesto.x, gesto.y, true);
      if (!p) return;
      if (gesto.tipo === 'pintar') { if (pisa({ t: 'via', g: 0, x: Math.floor(p.x), y: Math.floor(p.y) }, p, 1) && p.x >= 0 && p.y >= 0 && p.x < lado() && p.y < lado()) pintarEn(p); return; }
      const r = encajar(boceto, { x: p.x + gesto.dx, y: p.y + gesto.dy });
      if (r.x === boceto.x && r.y === boceto.y) return;
      boceto = r; aviso = null;
      pintarBoceto(); pintarObra();
    }
    // Ampliada, al llegar con el dedo al borde el dibujo se va corriendo.
    function pasear() {
      const m = marco();
      if (!gesto || !m || !cerca) return;
      const r = m.getBoundingClientRect(); const B = 34;
      const v = (a, min, max) => (a < min + B ? -5 : a > max - B ? 5 : 0);
      const [sx, sy] = [m.scrollLeft, m.scrollTop];
      if (gesto.movido) { m.scrollLeft += v(gesto.x, r.left, r.right); m.scrollTop += v(gesto.y, r.top, r.bottom); }
      if (m.scrollLeft !== sx || m.scrollTop !== sy) seguir();
      paseo = requestAnimationFrame(pasear);
    }
    const sobreBoceto = (e) => {
      if (!boceto) return false;
      const p = puntoEnCiudad(svg(), e.clientX, e.clientY, true);
      return Boolean(e.target.closest?.('[data-capa="boceto"]') || (p && pisa(boceto, p, 0.4)));
    };
    lienzo.addEventListener('pointerdown', (e) => {
      if (gesto) { if (gesto.tipo === 'pintar' && e.pointerId !== gesto.id) dejarGesto(false); e.stopImmediatePropagation(); return; } // otro dedo: no se pinta
      if (!construyendo || e.button || !e.target.closest?.('[data-girar]')) return;
      if (!pincel && !sobreBoceto(e)) return;
      e.stopImmediatePropagation();
      const p = puntoEnCiudad(svg(), e.clientX, e.clientY, true);
      try { marco().setPointerCapture(e.pointerId); } catch { /* el dedo ya no está */ }
      gesto = { id: e.pointerId, tipo: pincel ? 'pintar' : 'mover', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, movido: false, dx: 0, dy: 0 };
      if (pincel) { trazo = { puestas: [], lista: cosas(), tengo: saldo(), fin: null, motivo: '' }; seguir(); } else { const c = centroDe(boceto); gesto.dx = c.x - p.x; gesto.dy = c.y - p.y; }
      cancelAnimationFrame(paseo); paseo = requestAnimationFrame(pasear);
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (!gesto || e.pointerId !== gesto.id) return;
      gesto.x = e.clientX; gesto.y = e.clientY;
      if (!gesto.movido && Math.hypot(e.clientX - gesto.x0, e.clientY - gesto.y0) < 6) return;
      gesto.movido = true;
      seguir();
    });
    function dejarGesto(vale) {
      const g = gesto; gesto = null; cancelAnimationFrame(paseo);
      if (!g) return;
      const hecho = trazo; trazo = null;
      if (g.tipo === 'pintar') {
        aviso = null;
        if (vale && hecho.motivo) mal(hecho.motivo);
        const motivo = aviso;
        if (vale && hecho.puestas.length) { construir(hecho.puestas.map((x) => ({ id: x.id, antes: null, ahora: x }))); if (motivo) { aviso = motivo; pintarObra(); } } else pintar();
      } else if (repintar) pintar();
      repintar = false;
    }
    const suelta = (e) => { if (gesto && e.pointerId === gesto.id) dejarGesto(e.type === 'pointerup'); };
    lienzo.addEventListener('pointerup', suelta);
    lienzo.addEventListener('pointercancel', suelta);
    // Al pintar o al mover el boceto, el dedo no desliza la página.
    lienzo.addEventListener('touchstart', (e) => {
      if (!construyendo || !e.target.closest?.('[data-girar]')) return;
      if (pincel || (e.touches.length === 1 && sobreBoceto({ target: e.target, clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }))) e.preventDefault();
    }, { passive: false });

    // Ampliada, que lo que se está colocando quede a la vista.
    function verBoceto() {
      const m = marco(); const b = svg()?.querySelector('[data-capa="boceto"]')?.getBoundingClientRect();
      if (!cerca || !b?.width) return;
      const r = m.getBoundingClientRect();
      if (b.left < r.left || b.right > r.right || b.top < r.top || b.bottom > r.bottom) { m.scrollLeft += b.left + b.width / 2 - r.left - r.width / 2; m.scrollTop += b.top + b.height / 2 - r.top - r.height / 2; }
    }

    function tocar(x, y) {
      const lista = cosas();
      if (construyendo) {
        const punto = puntoEnCiudad(svg(), x, y);
        const deNadie = (k) => !/^(yo|pareja|vecino):/.test(k);
        const real = boceto?.id && lista.find((c) => c.id === boceto.id);
        const sinTocar = real && CAMBIOS.every((k) => real[k] === boceto[k]);
        if (!boceto || sinTocar) {
          // Sin nada a medias: se elige lo que se ha tocado.
          const id = (boceto ? document.elementFromPoint(x, y)?.closest?.('[data-cosa]') : cosaCerca(svg(), x, y, deNadie))?.dataset.cosa.split(':')[1];
          const otra = lista.find((c) => c.id === id && c.id !== boceto?.id);
          const cabe = boceto && punto && !estorbo(encajar(boceto, punto), lista);
          if (otra && !cabe) { soltarTodo(); boceto = { ...otra }; pintar(); return; }
        }
        if (boceto && punto) { boceto = encajar(boceto, punto); aviso = null; pintarBoceto(); pintarObra(); }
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

    // Ampliada, se empieza por vuestra casa.
    function centrar() {
      const m = marco(); const yo = m.querySelector('[data-cosa^="hogar:"]')?.getBoundingClientRect();
      if (yo) { const r = m.getBoundingClientRect(); m.scrollLeft += yo.left + yo.width / 2 - r.left - r.width / 2; m.scrollTop += yo.top + yo.height / 2 - r.top - r.height / 2; }
    }
    lienzo.addEventListener('click', (e) => {
      const b = (s) => e.target.closest(s);
      const lista = cosas();
      if (b('[data-vuelta]')) darVuelta(Number(b('[data-vuelta]').dataset.vuelta));
      else if (b('[data-acercar]')) {
        cerca = !cerca;
        pintar('[data-acercar]');
        if (cerca) centrar();
        if (boceto) verBoceto();
      } else if (b('[data-construir]')) {
        construyendo = !construyendo; soltarTodo(); pasos = [];
        // En el móvil, con el terreno grande, las casillas se ven pequeñas: se empieza de cerca.
        const amplia = construyendo && !cerca && lado() > 6 && matchMedia('(max-width: 860px)').matches;
        if (amplia) cerca = true;
        pintar(construyendo ? '' : '[data-construir]');
        if (amplia) centrar();
        if (construyendo) lienzo.querySelector('.tarjeta--obra').scrollIntoView({ block: 'start', behavior: sinMovimiento() ? 'auto' : 'smooth' });
      } else if (b('[data-deshacer]')) deshacer();
      else if (b('[data-grupo]')) { grupo = b('[data-grupo]').dataset.grupo; soltarTodo(); pintarCapas(); pintarObra(`[data-grupo="${grupo}"]`); const f = lienzo.querySelector('[data-tira="cosas"]'); if (f) f.scrollLeft = 0; }
      else if (b('[data-comprar]')) {
        const k = b('[data-comprar]').dataset.comprar;
        const ya = pincel === k;
        soltarTodo();
        if (sePinta(k)) { if (!ya) pincel = k; pintarCapas(); pintarObra(`[data-comprar="${k}"]`); return; }
        if (lista.length >= MAX_COSAS_CIUDAD) { mal(t('Ya no cabe nada más: quita algo primero.')); pintarObra(); return; }
        const m = marco().getBoundingClientRect();
        const r = colocarDondeQuepa(nueva(k), lista, puntoEnCiudad(svg(), m.left + m.width / 2, m.top + m.height / 2));
        if (typeof r === 'string') mal(r === 'ocupado' ? t('No queda sitio para eso: amplía el terreno o quita algo.') : MOTIVOS()[r]); else boceto = r;
        pintarCapas(); pintarObra(boceto ? '[data-poner]' : `[data-comprar="${k}"]`); verBoceto();
      } else if (b('[data-soltar]')) { soltarTodo(); pintarCapas(); pintarObra(`[data-grupo="${grupo}"]`); }
      else if (b('[data-cancelar]')) { soltarTodo(); pintar(`[data-grupo="${grupo}"]`); }
      else if (b('[data-ampliar]')) {
        const sig = TERRENOS[nivelTerreno() + 1];
        if (sig && sig.precio <= saldo()) guardar(ampliarTerreno, '[data-ampliar]');
      } else if (boceto && b('[data-poner]')) {
        const antes = boceto.id ? lista.find((x) => x.id === boceto.id) || null : null;
        if (estorbo(boceto, lista) || costeBoceto() > saldo()) { pintarObra(); return; }
        const ahora = { ...boceto, id: boceto.id || nuevoId(), creado: boceto.creado || (boceto.id ? 0 : Date.now()) };
        const cambia = !antes || CAMBIOS.some((k) => antes[k] !== ahora[k]);
        soltarTodo();
        construir(cambia ? [{ id: ahora.id, antes, ahora }] : [], `[data-grupo="${grupo}"]`);
      } else if (boceto && b('[data-devolver]')) {
        const antes = lista.find((x) => x.id === boceto.id);
        soltarTodo();
        construir(antes ? [{ id: antes.id, antes, ahora: null }] : [], '[data-deshacer]');
      } else if (boceto) {
        const foco = ['[data-subir]', '[data-girar-cosa]', '[data-forma]', '[data-color]'].find((s) => b(s));
        if (!foco) return;
        if (foco === '[data-color]') { const { color } = b(foco).dataset; pintarColor(color === '0' ? 0 : color, `[data-color="${color}"]`); return; }
        if (foco === '[data-subir]') boceto = { ...boceto, n: Math.min(EDIFICIOS[boceto.t].plantas, boceto.n + 1) };
        else if (foco === '[data-forma]') boceto = { ...boceto, v: (boceto.v + 1) % EDIFICIOS[boceto.t].formas };
        else {
          // Si girado no cabe de una forma, se prueba la siguiente.
          const giros = [1, 2, 3].map((n) => encajar({ ...boceto, g: (boceto.g + n) % 4 }, centroDe(boceto)));
          boceto = giros.find((x) => !estorbo(x, lista)) || giros[0];
        }
        aviso = null; pintarCapas(); pintarObra(foco);
      }
    });
    function pintarColor(c, foco) { boceto = { ...boceto, c }; aviso = null; pintarBoceto(); pintarObra(foco); }
    lienzo.addEventListener('change', (e) => { if (boceto && e.target.matches('[data-color-libre]')) pintarColor(e.target.value, '[data-color-libre]'); });
    // Con el teclado: las flechas mueven el boceto y Esc lo cancela.
    lienzo.addEventListener('keydown', (e) => {
      const FLECHAS = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 };
      if (e.key === 'Escape' && (boceto || pincel)) { soltarTodo(); pintar(`[data-grupo="${grupo}"]`); return; }
      if (!boceto || !(e.key in FLECHAS)) return;
      e.preventDefault();
      const i = (((FLECHAS[e.key] - Math.round(giro / (VUELTA / 4))) % 4) + 4) % 4;
      const c = centroDe(boceto); const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i];
      boceto = encajar(boceto, { x: c.x + dx, y: c.y + dy }); aviso = null;
      pintarBoceto(); pintarObra('[data-poner]'); verBoceto();
    });

    // Lo que construye la otra persona se ve al momento.
    ultima = huella();
    const dejar = alCambiarNosotros(() => {
      if (!lienzo.isConnected) { dejar(); return; }
      const h = huella();
      if (guardando || h === ultima) return;
      ultima = h;
      if (boceto?.id && !cosas().some((x) => x.id === boceto.id)) boceto = null; // la otra persona lo ha quitado
      if (gesto) { repintar = true; return; }
      pintar();
    });
    pintar();
  },
};
