// Sección «Juegos»: arriba la escalera de hoy (los monigotes suben un escalón
// cada 10 puntos), debajo la parte del reto que toca, y el marcador y el monigote.
// La lógica (retos, puntos, monigotes) está en js/juegos.js.

import { cabecera, esc } from '../ui.js';
import { icono } from '../iconos.js';
import { datos } from '../store.js';
import { t, tn } from '../i18n.js';
import { hoyISO } from '../fechas.js';
import { nombrePareja } from '../pareja.js';
import { hayNosotros, alCambiarNosotros } from '../nosotros.js';
import {
  JUEGOS, juegoDelDia, retoLogica, partida, cambiarPartida, puntosDe, calculoTerminado, SEGUNDOS_CALCULO,
  fichasTras, operar, OPERADORES, puntosNumero, puntosDelDia, resumenSemana, resumenTotal, lunesDe,
  miMonigote, suMonigote, guardarMonigote, monigoteSVG, OPCIONES_MONIGOTE, ponerAlDia,
  escaleraSVG, figurasSVG, escalonDe,
} from '../juegos.js';

let seleccion = { a: null, op: null }; // número del día: ficha y operación elegidas
let aviso = '';                          // mensaje corto del número del día
let editandoMonigote = false;
let borradorMonigote = null;
let vistos = {};                         // escalón que se ve de cada monigote (para animar la subida)
let animacion = 0;

const yoNombre = () => esc(datos().perfil.nombre?.trim() || t('Yo'));
const suNombre = () => esc(nombrePareja() || t('tu pareja'));

// ---------- Reto: secuencias ----------

function htmlSecuencias(iso, reto, p) {
  const estados = reto.secuencias.map((_, i) => p?.secuencias?.[i] || { intentos: [] });
  const actual = estados.findIndex((e) => e.puntos === undefined);
  const s = reto.secuencias[actual];
  const estado = estados[actual];
  const nivel = [t('Fácil'), t('Media'), t('Difícil')][actual];
  const hechas = reto.secuencias.slice(0, actual).map((x, i) => (estados[i].puntos > 0
    ? `<li class="reto__ok">✓ ${x.respuesta} · +${estados[i].puntos}</li>`
    : `<li class="reto__mal">${t('Era {x}', { x: x.respuesta })} · +0</li>`)).join('');
  const otraVez = estado.intentos.length === 1 ? `<p class="reto__pista">${t('No es {x}. Te queda un intento.', { x: estado.intentos[0] })}</p>` : '';
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-secuencias">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-secuencias">${t('Secuencias')}</h2>
        <span class="reto__puntos">${puntosDe(p).secuencias}/30</span>
      </div>
      <p class="texto-suave">${t('¿Qué número viene después? 10 puntos a la primera y 5 a la segunda.')}</p>
      <div class="serie">
        <span class="serie__nivel">${t('Secuencia {n} de 3', { n: actual + 1 })} · ${nivel}</span>
        <span class="serie__terminos">${s.terminos.join(', ')}, <strong>?</strong></span>
        <form class="reto__form" data-accion="secuencia" data-i="${actual}">
          <input class="campo campo--numero" name="valor" type="number" inputmode="numeric" required aria-label="${t('Siguiente número')}" id="secuencia-${actual}">
          <button class="boton boton--mini" type="submit">${t('Comprobar')}</button>
        </form>
        ${otraVez}
      </div>
      ${hechas ? `<ul class="series-hechas">${hechas}</ul>` : ''}
    </section>`;
}

// ---------- Reto: número del día ----------

function htmlNumero(iso, reto, p) {
  const { numeros, objetivo, solucion } = reto.numero;
  const estado = p?.numero || { pasos: [], entregado: false };
  const cabeza = `
    <div class="tarjeta__cabecera">
      <h2 class="tarjeta__titulo" id="titulo-numero">${t('Número del día')}</h2>
      <span class="reto__puntos">${puntosDe(p).numero}/40</span>
    </div>`;
  const textoPaso = ([a, op, b, v]) => `${a} ${op} ${b} = ${v}`;

  if (estado.entregado) {
    const dif = Math.abs(objetivo - estado.valor);
    return `
      <section class="tarjeta reto" aria-labelledby="titulo-numero">
        ${cabeza}
        <p class="numero__objetivo"><small>${t('Objetivo')}</small>${objetivo}</p>
        <p class="${dif === 0 ? 'reto__ok' : 'reto__mal'}">${dif === 0 ? t('¡Exacto! Llegaste a {x}.', { x: estado.valor }) : t('Llegaste a {x}, a {d} del objetivo.', { x: estado.valor, d: dif })} +${estado.puntos}</p>
        <p class="lista-sub">${t('Una forma de conseguirlo')}</p>
        <ul class="numero__pasos">${solucion.map((s) => `<li>${textoPaso(s)}</li>`).join('')}</ul>
      </section>`;
  }

  const fichas = fichasTras(numeros, estado.pasos);
  const mejor = fichas.reduce((m, f) => (Math.abs(objetivo - f.valor) < Math.abs(objetivo - m.valor) ? f : m), fichas[0]);
  // Las cuentas ya hechas, con sus valores.
  const pasosHechos = estado.pasos.map(([ia, op, ib], k) => {
    const hasta = fichasTras(numeros, estado.pasos.slice(0, k));
    const a = hasta.find((f) => f.id === ia); const b = hasta.find((f) => f.id === ib);
    return a && b ? `<li>${textoPaso([a.valor, op, b.valor, operar(a.valor, op, b.valor)])}</li>` : '';
  }).join('');
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-numero">
      ${cabeza}
      <p class="texto-suave">${t('Combina los números con + − × ÷ para acercarte al objetivo. Cada número se usa una vez. 40 puntos si lo clavas.')}</p>
      <p class="numero__objetivo"><small>${t('Objetivo')}</small>${objetivo}</p>
      <div class="numero__fichas" role="group" aria-label="${t('Números')}">
        ${fichas.map((f) => `<button class="ficha ${f.nueva ? 'ficha--nueva' : ''}" type="button" data-ficha="${f.id}" aria-pressed="${seleccion.a === f.id}">${f.valor}</button>`).join('')}
      </div>
      <div class="numero__ops" role="group" aria-label="${t('Operaciones')}">
        ${OPERADORES.map((op) => `<button class="ficha ficha--op" type="button" data-op="${op}" aria-pressed="${seleccion.op === op}" ${seleccion.a ? '' : 'disabled'}>${op}</button>`).join('')}
      </div>
      <p class="numero__aviso" role="status">${aviso || (seleccion.a ? (seleccion.op ? t('Ahora elige el segundo número.') : t('Elige una operación.')) : t('Elige un número.'))}</p>
      ${pasosHechos ? `<ul class="numero__pasos">${pasosHechos}</ul>` : ''}
      <div class="ajuste-botones">
        <button class="boton" type="button" data-entregar>${t('Entregar {x}', { x: mejor.valor })}</button>
        ${estado.pasos.length ? `<button class="boton boton--suave" type="button" data-deshacer>${t('Deshacer')}</button>` : ''}
      </div>
    </section>`;
}

// ---------- Reto: cálculo rápido ----------

function htmlCalculo(iso, reto, p) {
  const c = p?.calculo || { inicio: 0, aciertos: 0 };
  const puntos = puntosDe(p).calculo;
  const cabeza = `
    <div class="tarjeta__cabecera">
      <h2 class="tarjeta__titulo" id="titulo-calculo">${t('Cálculo rápido')}</h2>
      <span class="reto__puntos" data-calculo-puntos>${puntos}/30</span>
    </div>`;
  if (!c.inicio) {
    return `
      <section class="tarjeta reto" aria-labelledby="titulo-calculo">
        ${cabeza}
        <p class="texto-suave">${t('Tienes {s} segundos para resolver todas las cuentas que puedas. 2 puntos por acierto. Cuando empieces, el reloj no se para.', { s: SEGUNDOS_CALCULO })}</p>
        <button class="boton" type="button" data-empezar-calculo>${t('Empezar')}</button>
      </section>`;
  }
  if (calculoTerminado(p)) {
    return `
      <section class="tarjeta reto" aria-labelledby="titulo-calculo">
        ${cabeza}
        <p class="reto__ok">${tn(c.aciertos, '{n} acierto', '{n} aciertos')} · +${puntos}</p>
      </section>`;
  }
  const cuenta = reto.cuentas[c.aciertos % reto.cuentas.length];
  const queda = Math.max(0, Math.ceil((c.inicio + SEGUNDOS_CALCULO * 1000 - Date.now()) / 1000));
  return `
    <section class="tarjeta reto reto--calculo" aria-labelledby="titulo-calculo">
      ${cabeza}
      <div class="calculo">
        <span class="calculo__reloj" data-reloj>${queda} s</span>
        <form class="calculo__form" data-accion="calculo">
          <label class="calculo__cuenta" for="calculo-respuesta" data-cuenta>${cuenta.texto} =</label>
          <input class="campo campo--numero" id="calculo-respuesta" name="valor" type="number" inputmode="numeric" autocomplete="off" required>
          <button class="boton boton--mini" type="submit">OK</button>
        </form>
        <span class="calculo__aciertos" data-aciertos>${tn(c.aciertos, '{n} acierto', '{n} aciertos')}</span>
      </div>
    </section>`;
}

// ---------- La escalera de hoy ----------

function figurasDeHoy(iso) {
  const hoy = puntosDelDia(iso);
  const enlazados = hayNosotros();
  const mios = hoy.yo?.puntos || 0;
  const suyos = hoy.pareja?.puntos || 0;
  const lider = enlazados && mios !== suyos ? (mios > suyos ? 'yo' : 'pareja') : null;
  const figuras = [{ id: 'yo', m: miMonigote(), escalon: escalonDe(mios), bx: enlazados ? 0.2 : 0.7, corona: lider === 'yo' }];
  if (enlazados) figuras.push({ id: 'pareja', m: suMonigote(), escalon: escalonDe(suyos), bx: 1.2, corona: lider === 'pareja' });
  return figuras;
}

function htmlEscalera(iso, info) {
  const hoy = puntosDelDia(iso);
  const enlazados = hayNosotros();
  const mios = puntosDe(partida(iso)).total;
  const chip = (m, nombre, texto) => `<span class="escalera__chip">${monigoteSVG(m, { tam: 22, soloCabeza: true })}<strong>${nombre}</strong><span>${texto}</span></span>`;
  const etiqueta = [t('{a}: {x} puntos hoy', { a: yoNombre(), x: mios })]
    .concat(enlazados ? [t('{a}: {x} puntos hoy', { a: suNombre(), x: hoy.pareja?.puntos || 0 })] : []).join(' · ');
  return `
    <section class="tarjeta tarjeta--escalera" aria-labelledby="titulo-escalera">
      <div class="escalera__cabecera">
        <div>
          <p class="lista-sub">${t('Hoy toca')} · ${info.nombre}</p>
          <h2 class="tarjeta__titulo" id="titulo-escalera">${t('La escalera de hoy')}</h2>
        </div>
        <div class="escalera__chips">
          ${chip(miMonigote(), yoNombre(), `<span data-mis-puntos>${mios}</span>/100`)}
          ${enlazados ? chip(suMonigote(), suNombre(), hoy.pareja ? `${hoy.pareja.puntos}/100` : t('aún no ha jugado')) : ''}
        </div>
      </div>
      ${escaleraSVG(figurasDeHoy(iso).map((f) => ({ ...f, escalon: vistos[f.id] ?? f.escalon })), { etiqueta })}
      <p class="nota-pie">${t('Cada 10 puntos, un escalón. Arriba del todo, 100 puntos.')}</p>
    </section>`;
}

// Mueve los monigotes hasta su escalón, saltando de uno en uno.
function moverMonigotes(lienzo) {
  const g = lienzo.querySelector('[data-figuras]');
  if (!g) return;
  const figuras = figurasDeHoy(hoyISO());
  const desde = figuras.map((f) => ({ ...f, desde: vistos[f.id] ?? f.escalon }));
  figuras.forEach((f) => { vistos[f.id] = f.escalon; });
  cancelAnimationFrame(animacion);
  const pasos = Math.max(0, ...desde.map((f) => Math.abs(f.escalon - f.desde)));
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!pasos || quieto) { g.innerHTML = figurasSVG(figuras); return; }
  const duracion = pasos * 480;
  const inicio = performance.now();
  const cuadro = (ahora) => {
    const f = Math.min(1, (ahora - inicio) / duracion);
    g.innerHTML = figurasSVG(desde.map((x) => ({ ...x, escalon: x.desde + (x.escalon - x.desde) * f })));
    if (f < 1 && g.isConnected) animacion = requestAnimationFrame(cuadro);
  };
  g.innerHTML = figurasSVG(desde.map((x) => ({ ...x, escalon: x.desde })));
  animacion = requestAnimationFrame(cuadro);
}

// Las tres partes del reto, en orden: se ve solo la que toca.
function htmlFases(p) {
  const pts = puntosDe(p);
  const estado = [
    (p?.secuencias || []).every((s) => s.puntos !== undefined) && !!p,
    !!p?.numero?.entregado,
    calculoTerminado(p),
  ];
  const actual = estado.indexOf(false);
  const nombres = [[t('Secuencias'), pts.secuencias, 30], [t('Número del día'), pts.numero, 40], [t('Cálculo rápido'), pts.calculo, 30]];
  return `<ol class="fases">${nombres.map(([n, x, max], i) => `
    <li class="fase ${estado[i] ? 'fase--hecha' : ''} ${i === actual ? 'fase--ahora' : ''}" ${i === actual ? 'aria-current="step"' : ''}>
      <span class="fase__num">${estado[i] ? '✓' : i + 1}</span><span>${n}</span><span class="fase__pts">${x}/${max}</span>
    </li>`).join('')}</ol>`;
}

function htmlRetoActual(iso, reto, p) {
  const tieneSecuencias = !p || (p.secuencias || []).some((s) => s.puntos === undefined);
  if (tieneSecuencias) return htmlSecuencias(iso, reto, p);
  if (!p.numero?.entregado) return htmlNumero(iso, reto, p);
  if (!calculoTerminado(p)) return htmlCalculo(iso, reto, p);
  const pts = puntosDe(p);
  const { objetivo, solucion } = reto.numero;
  const dif = Math.abs(objetivo - p.numero.valor);
  return `
    <section class="tarjeta reto reto--fin" aria-labelledby="titulo-fin">
      <h2 class="tarjeta__titulo" id="titulo-fin">${t('¡Reto de hoy terminado! Mañana, otro.')}</h2>
      <p class="reto__total"><strong>${pts.total}</strong>/100</p>
      <p class="lista-sub">${t('Número del día')} · ${objetivo}</p>
      <p class="${dif === 0 ? 'reto__ok' : 'reto__mal'}">${dif === 0 ? t('¡Exacto! Llegaste a {x}.', { x: p.numero.valor }) : t('Llegaste a {x}, a {d} del objetivo.', { x: p.numero.valor, d: dif })}</p>
      <p class="lista-sub">${t('Una forma de conseguirlo')}</p>
      <ul class="numero__pasos">${solucion.map(([a, op, b, v]) => `<li>${a} ${op} ${b} = ${v}</li>`).join('')}</ul>
    </section>`;
}

function htmlMarcador(iso) {
  if (!hayNosotros()) {
    return `
      <section class="tarjeta" aria-labelledby="titulo-marcador">
        <h2 class="tarjeta__titulo" id="titulo-marcador">${t('Marcador')}</h2>
        <p class="texto-suave">${t('Para competir, enlaza tu app con la de tu pareja en <a href="#/ajustes">Ajustes → Mi pareja</a>. Mientras tanto, tus puntos se guardan igual.')}</p>
      </section>`;
  }
  const hoy = puntosDelDia(iso);
  const semana = resumenSemana(lunesDe(iso));
  const total = resumenTotal();
  const textoHoy = (x) => (x ? `${x.puntos}${x.terminado ? '' : ` · ${t('jugando')}`}` : t('aún no ha jugado'));
  let racha = '';
  if (total.racha.dias >= 2) {
    racha = t('{a} lleva {n} victorias seguidas', { a: total.racha.quien === 'yo' ? yoNombre() : suNombre(), n: total.racha.dias });
  }
  return `
    <section class="tarjeta" aria-labelledby="titulo-marcador">
      <h2 class="tarjeta__titulo" id="titulo-marcador">${t('Marcador')}</h2>
      <table class="marcador">
        <thead><tr><th></th><th>${yoNombre()}</th><th>${suNombre()}</th></tr></thead>
        <tbody>
          <tr><th>${t('Hoy')}</th><td>${textoHoy(hoy.yo)}</td><td>${textoHoy(hoy.pareja)}</td></tr>
          <tr><th>${t('Esta semana')}</th><td>${semana.yo}</td><td>${semana.pareja}</td></tr>
          <tr><th>${t('Días ganados')}</th><td>${total.yo}</td><td>${total.pareja}</td></tr>
        </tbody>
      </table>
      ${total.empates ? `<p class="nota-pie">${tn(total.empates, '{n} empate', '{n} empates')}</p>` : ''}
      ${racha ? `<p class="marcador__racha">🔥 ${racha}</p>` : ''}
    </section>`;
}

// ---------- Monigote ----------

const ETIQUETAS_OPCION = { piel: 'Piel', color: 'Ropa', pelo: 'Pelo', colorPelo: 'Color de pelo', cara: 'Cara', accesorio: 'Accesorio' };
const NOMBRES_OPCION = {
  pelo: { corto: 'Corto', largo: 'Largo', mono: 'Moño', rizos: 'Rizos', ninguno: 'Sin pelo' },
  cara: { sonrisa: 'Sonrisa', guino: 'Guiño', sorpresa: 'Sorpresa', tranquila: 'Tranquila' },
  accesorio: { nada: 'Nada', gafas: 'Gafas', gorro: 'Gorro', pajarita: 'Pajarita', flor: 'Flor' },
};

function htmlMonigote() {
  const m = editandoMonigote ? borradorMonigote : miMonigote();
  if (!editandoMonigote) {
    return `
      <section class="tarjeta tarjeta--monigote" aria-labelledby="titulo-monigote">
        <h2 class="tarjeta__titulo" id="titulo-monigote">${t('Mi monigote')}</h2>
        <div class="monigote-vista">${monigoteSVG(m, { tam: 120, titulo: t('Mi monigote') })}</div>
        <button class="boton boton--suave" type="button" data-editar-monigote>${icono('lapiz')} ${t('Diseñar mi monigote')}</button>
      </section>`;
  }
  const muestras = (clave, valores, pintarValor) => `
    <div class="monigote-opcion" role="group" aria-label="${t(ETIQUETAS_OPCION[clave])}">
      <span class="monigote-opcion__nombre">${t(ETIQUETAS_OPCION[clave])}</span>
      <div class="monigote-opcion__valores">${valores.map((v) => `<button type="button" class="${pintarValor ? 'color-muestra' : 'filtro'}" data-monigote="${clave}" data-valor="${v}" aria-pressed="${m[clave] === v}" ${pintarValor ? `style="background:${pintarValor(v)}" aria-label="${v}"` : ''}>${pintarValor ? '' : t(NOMBRES_OPCION[clave][v])}</button>`).join('')}</div>
    </div>`;
  return `
    <section class="tarjeta tarjeta--monigote" aria-labelledby="titulo-monigote">
      <h2 class="tarjeta__titulo" id="titulo-monigote">${t('Mi monigote')}</h2>
      <div class="monigote-vista">${monigoteSVG(m, { tam: 130, titulo: t('Mi monigote') })}</div>
      ${muestras('piel', OPCIONES_MONIGOTE.piel, (v) => v)}
      ${muestras('color', OPCIONES_MONIGOTE.color, (v) => `var(--${v}-fuerte)`)}
      ${muestras('pelo', OPCIONES_MONIGOTE.pelo)}
      ${muestras('colorPelo', OPCIONES_MONIGOTE.colorPelo, (v) => v)}
      ${muestras('cara', OPCIONES_MONIGOTE.cara)}
      ${muestras('accesorio', OPCIONES_MONIGOTE.accesorio)}
      <div class="ajuste-botones">
        <button class="boton" type="button" data-guardar-monigote>${t('Guardar')}</button>
        <button class="boton boton--suave" type="button" data-cancelar-monigote>${t('Cancelar')}</button>
      </div>
    </section>`;
}

// ---------- Página ----------

function html() {
  const iso = hoyISO();
  const reto = retoLogica(iso);
  const p = partida(iso);
  const info = JUEGOS[juegoDelDia(iso)];
  return `
    ${cabecera({ etiqueta: 'Juegos', titulo: 'Jugamos, *cada día*' })}
    <div class="juegos">
      ${htmlEscalera(iso, info)}
      <div class="juegos__reto">
        ${htmlFases(p)}
        ${htmlRetoActual(iso, reto, p)}
      </div>
      <div class="juegos__lado">
        ${htmlMarcador(iso)}
        ${htmlMonigote()}
      </div>
    </div>`;
}

export default {
  render(lienzo) {
    seleccion = { a: null, op: null };
    aviso = '';
    editandoMonigote = false;
    vistos = {};
    ponerAlDia();

    let reloj = null;
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
      arrancarReloj();
      moverMonigotes(lienzo);
    };

    // El reloj del cálculo rápido: solo cambia el número, sin redibujar (así no se pierde el foco).
    function arrancarReloj() {
      clearInterval(reloj);
      const p = partida(hoyISO());
      if (!p?.calculo?.inicio || calculoTerminado(p)) return;
      reloj = setInterval(() => {
        if (!lienzo.isConnected) { clearInterval(reloj); return; }
        const q = partida(hoyISO());
        const queda = Math.max(0, Math.ceil((q.calculo.inicio + SEGUNDOS_CALCULO * 1000 - Date.now()) / 1000));
        const el = lienzo.querySelector('[data-reloj]');
        if (el) el.textContent = `${queda} s`;
        if (queda <= 0) {
          clearInterval(reloj);
          cambiarPartida(hoyISO(), (x) => { x.calculo.terminado = true; });
          pintar();
        }
      }, 250);
    }

    const dejar = alCambiarNosotros(() => {
      if (!lienzo.isConnected) { dejar(); return; }
      if (lienzo.contains(document.activeElement) && document.activeElement.matches('input')) return;
      pintar();
    });

    lienzo.addEventListener('submit', (e) => {
      const f = e.target;
      const iso = hoyISO();
      const reto = retoLogica(iso);
      if (f.dataset.accion === 'secuencia') {
        e.preventDefault();
        const i = Number(f.dataset.i);
        const valor = Number(f.valor.value);
        if (f.valor.value === '') return;
        cambiarPartida(iso, (p) => {
          const s = p.secuencias[i];
          if (s.puntos !== undefined) return;
          s.intentos.push(valor);
          if (valor === reto.secuencias[i].respuesta) s.puntos = s.intentos.length === 1 ? 10 : 5;
          else if (s.intentos.length >= 2) s.puntos = 0;
        });
        const s = partida(iso).secuencias[i];
        pintar(s.puntos === undefined ? `#secuencia-${i}` : (i < 2 ? `#secuencia-${i + 1}` : '[data-ficha]'));
      } else if (f.dataset.accion === 'calculo') {
        e.preventDefault();
        const p = partida(iso);
        if (!p || calculoTerminado(p)) { pintar(); return; }
        const cuenta = reto.cuentas[p.calculo.aciertos % reto.cuentas.length];
        const campo = f.valor;
        if (Number(campo.value) === cuenta.respuesta && campo.value !== '') {
          cambiarPartida(iso, (x) => { x.calculo.aciertos += 1; });
          const q = partida(iso);
          lienzo.querySelector('[data-cuenta]').textContent = `${reto.cuentas[q.calculo.aciertos % reto.cuentas.length].texto} =`;
          lienzo.querySelector('[data-aciertos]').textContent = tn(q.calculo.aciertos, '{n} acierto', '{n} aciertos');
          lienzo.querySelector('[data-calculo-puntos]').textContent = `${puntosDe(q).calculo}/30`;
          lienzo.querySelector('[data-mis-puntos]').textContent = puntosDe(q).total;
          moverMonigotes(lienzo);
          campo.value = '';
        } else {
          campo.classList.remove('campo--mal');
          void campo.offsetWidth; // vuelve a lanzar la animación
          campo.classList.add('campo--mal');
          campo.select();
        }
        campo.focus();
      }
    });

    lienzo.addEventListener('click', (e) => {
      const b = (sel) => e.target.closest(sel);
      const iso = hoyISO();
      const reto = retoLogica(iso);

      if (b('[data-ficha]')) {
        const id = b('[data-ficha]').dataset.ficha;
        aviso = '';
        if (!seleccion.a || !seleccion.op || seleccion.a === id) {
          seleccion = { a: seleccion.a === id ? null : id, op: null };
        } else {
          const fichas = fichasTras(reto.numero.numeros, partida(iso)?.numero?.pasos || []);
          const a = fichas.find((f) => f.id === seleccion.a); const c = fichas.find((f) => f.id === id);
          const v = a && c ? operar(a.valor, seleccion.op, c.valor) : null;
          if (v === null) {
            aviso = t('Esa cuenta no da un número entero positivo. Prueba otra.');
            seleccion = { a: seleccion.a, op: null };
          } else {
            cambiarPartida(iso, (p) => { p.numero.pasos.push([seleccion.a, seleccion.op, id]); });
            const pasos = partida(iso).numero.pasos;
            seleccion = { a: `p${pasos.length - 1}`, op: null };
            if (v === reto.numero.objetivo) { // ¡exacto! se entrega solo
              cambiarPartida(iso, (p) => { p.numero.entregado = true; p.numero.valor = v; p.numero.puntos = 40; });
              seleccion = { a: null, op: null };
            }
          }
        }
        pintar(`[data-ficha="${seleccion.a || id}"]`);
      } else if (b('[data-op]')) {
        seleccion.op = b('[data-op]').dataset.op;
        aviso = '';
        pintar(`[data-op="${seleccion.op}"]`);
      } else if (b('[data-deshacer]')) {
        cambiarPartida(iso, (p) => { p.numero.pasos.pop(); });
        seleccion = { a: null, op: null };
        aviso = '';
        pintar('[data-entregar]');
      } else if (b('[data-entregar]')) {
        const fichas = fichasTras(reto.numero.numeros, partida(iso)?.numero?.pasos || []);
        const { objetivo } = reto.numero;
        const mejor = fichas.reduce((m, f) => (Math.abs(objetivo - f.valor) < Math.abs(objetivo - m.valor) ? f : m), fichas[0]);
        cambiarPartida(iso, (p) => { p.numero.entregado = true; p.numero.valor = mejor.valor; p.numero.puntos = puntosNumero(objetivo, mejor.valor); });
        seleccion = { a: null, op: null };
        pintar();
      } else if (b('[data-empezar-calculo]')) {
        cambiarPartida(iso, (p) => { if (!p.calculo.inicio) p.calculo.inicio = Date.now(); });
        pintar('#calculo-respuesta');
      } else if (b('[data-editar-monigote]')) {
        editandoMonigote = true;
        borradorMonigote = miMonigote();
        pintar('[data-monigote]');
      } else if (b('[data-monigote]')) {
        const x = b('[data-monigote]');
        borradorMonigote = { ...borradorMonigote, [x.dataset.monigote]: x.dataset.valor };
        pintar(`[data-monigote="${x.dataset.monigote}"][data-valor="${x.dataset.valor}"]`);
      } else if (b('[data-guardar-monigote]')) {
        guardarMonigote(borradorMonigote);
        editandoMonigote = false;
        pintar('[data-editar-monigote]');
      } else if (b('[data-cancelar-monigote]')) {
        editandoMonigote = false;
        pintar('[data-editar-monigote]');
      }
    });

    pintar();
  },
};

