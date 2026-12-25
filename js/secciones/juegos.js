// Sección «Juegos»: arriba el río de hoy (los monigotes saltan una piedra
// cada 10 puntos; se gira con el dedo y se decora), debajo la parte del reto que toca, y el marcador y el monigote.
// Cada día toca un juego (ROTACION en js/juegos.js).
// La lógica está en js/juegos.js y js/retos.js; los dibujos, en js/monigote.js y js/rio.js.

import { cabecera, esc } from '../ui.js';
import { icono } from '../iconos.js';
import { datos } from '../store.js';
import { t, tn } from '../i18n.js';
import { hoyISO } from '../fechas.js';
import { nombrePareja } from '../pareja.js';
import { hayNosotros, alCambiarNosotros, marcador } from '../nosotros.js';
import {
  JUEGOS, juegoDelDia, retoLogica, partida, cambiarPartida, puntosDe, calculoTerminado, SEGUNDOS_CALCULO,
  fichasTras, operar, OPERADORES, puntosNumero, puntosDelDia, resumenSemana, resumenTotal, lunesDe,
  miMonigote, suMonigote, guardarMonigote, monigoteSVG, DE_CARA, OPCIONES_MONIGOTE, MONIGOTE_POR_DEFECTO, ponerAlDia,
  escaleraSVG, figurasSVG, escalonDe, ganadorDelDia, OPCIONES_RIO, miRio, guardarRio, sinMovimiento,
  MAX_COSAS, cosasRio, guardarCosasRio, colocar, colocarSola, puntoEnRio, iconoDeCosa,
  ROPA, COLOR_LIBRE, conjuntos, guardarConjunto, borrarConjunto, MAX_CONJUNTOS,
  acertijosDe, raraDe, porcentajesDe, ordenDe, acertijoAcabado, veredictoRara, puntosRara,
} from '../juegos.js';
import { conectarGiro, escena, VUELTA } from '../cubos.js';
import { COSAS, medidas } from '../rio-cosas.js';
import { tocarRio, cosaCerca } from '../rio-vivo.js';
import {
  aciertaAcertijo, puntosAcertijo, PUNTOS_ACERTIJO, INTENTOS_ACERTIJO, nivelRara, PUNTOS_RARA, INTENTOS_RARA, normalizar, puntosPorcentaje,
} from '../retos.js';
import { fechaCorta, desdeISO, aISO, sumarDias } from '../fechas.js';
import { locale } from '../i18n.js';
import {
  LARGO_CUENTA, INTENTOS_CUENTA, TECLAS, verSimbolo, verCuenta, deTecla, revisarCuenta, coloresCuenta,
  coloresTeclado, cuentaDelDia, puntosCuenta, cuentaTerminada,
} from '../cuenta.js';
import { PUNTOS_VISTAS, edificiosDelDia, comparar, cubitos, puntosEdificio } from '../vistas.js';
import { INTENTOS_ORDEN, fijas, rondaAcabada, puntosRonda } from '../orden.js';
import { caja, cubo } from '../rio-cosas.js';
import { ANCHO_CORRAL, pradoDelDia, recorrido, puntosCorral, enBorde } from '../corral.js';

let seleccion = { a: null, op: null }; // número del día: ficha y operación elegidas
let aviso = '';                          // mensaje corto del número del día
let editandoMonigote = false;
let borradorMonigote = null;
let grupoMonigote = 'pose';               // pestaña abierta del editor del monigote
let vistos = {};                         // escalón que se ve de cada monigote (para animar la subida)
let animacion = 0;
let giros = { rio: 0, monigote: 0 };      // cuánto se ha girado cada dibujo (no se guarda)
let vuelta = 0;                          // animación de los botones de girar
let decorando = false;                   // panel «Decorar el río» abierto
let avisoRara = '';                      // «ya la has probado»
let avisoRio = '';
let rioCerca = false;                    // en el móvil: el río ampliado, se pasea con el dedo
let grupoRio = 'cosas';                  // pestaña de «Decorar el río»: 'cosas' | 'paisaje'
let enMano = '';                         // cosa del catálogo que se va colocando al tocar el río
let cosaElegida = -1;                    // cosa ya colocada que se está cambiando (índice)
let borradorCuenta = '';                 // la cuenta escondida: lo que se está escribiendo
let avisoCuenta = '';
let avisoCorral = '';
let borradorOrden = [];                  // ponlo en orden: lo colocado en cada hueco (null = vacío)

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

// ---------- Acertijos ----------

const NIVELES = () => [t('Fácil'), t('Media'), t('Difícil')];

function pistaLetras(respuesta) {
  const letras = [...respuesta.replace(/\s/g, '')];
  if (/^\d+$/.test(respuesta)) return tn(letras.length, 'Es un número de {n} cifra.', 'Es un número de {n} cifras, y empieza por {l}.').replace('{l}', letras[0]);
  return t('Empieza por «{l}» y tiene {n} letras.', { l: letras[0].toLocaleUpperCase(locale()), n: letras.length });
}

function htmlAcertijo(iso, p) {
  const reto = acertijosDe(iso);
  const estados = p?.acertijos || [0, 1, 2].map(() => ({ intentos: [], pistas: 0 }));
  const i = estados.findIndex((a) => !acertijoAcabado(a));
  const a = reto[i];
  const e = estados[i];
  const pistas = e.pistas || 0;
  const quedan = INTENTOS_ACERTIJO - e.intentos.length;
  const hechos = reto.slice(0, i).map((x, k) => (estados[k].acertado
    ? `<li class="reto__ok">✓ ${esc(x.respuesta)} · +${puntosAcertijo(k, estados[k].pistas || 0)}</li>`
    : `<li class="reto__mal">${t('Era «{x}»', { x: esc(x.respuesta) })} · +0</li>`)).join('');
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-acertijo">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-acertijo">${t('Acertijos')}</h2>
        <span class="reto__puntos">${puntosDe(p).total}/100</span>
      </div>
      <div class="serie">
        <span class="serie__nivel">${t('Acertijo {n} de 3', { n: i + 1 })} · ${NIVELES()[i]} · ${t('hasta {x} puntos', { x: puntosAcertijo(i, pistas) })}</span>
        <p class="acertijo__texto">${esc(a.texto)}</p>
        ${pistas >= 1 ? `<p class="acertijo__pista">💡 ${esc(a.pista)}</p>` : ''}
        ${pistas >= 2 ? `<p class="acertijo__pista">🔤 ${pistaLetras(a.respuesta)}</p>` : ''}
        <form class="reto__form" data-accion="acertijo" data-i="${i}">
          <input class="campo" name="valor" required autocomplete="off" autocapitalize="off" inputmode="${/^\d+$/.test(a.respuesta) ? 'numeric' : 'text'}" aria-label="${t('Tu respuesta')}" id="acertijo-${i}">
          <button class="boton boton--mini" type="submit">${t('Comprobar')}</button>
        </form>
        ${e.intentos.length ? `<p class="reto__pista">${t('«{x}» no es.', { x: esc(e.intentos.at(-1)) })} ${tn(quedan, 'Te queda {n} intento.', 'Te quedan {n} intentos.')}</p>` : ''}
        <div class="acertijo__ayudas">
          ${pistas < 2 ? `<button class="boton-texto" type="button" data-pista>${t(pistas ? 'Otra pista (te deja en el 30 %)' : 'Pedir una pista (te deja en el 60 %)')}</button>` : ''}
          <button class="boton-texto" type="button" data-rendirse>${t('Me rindo')}</button>
        </div>
      </div>
      ${hechos ? `<ul class="series-hechas">${hechos}</ul>` : ''}
    </section>`;
}

function htmlFinAcertijos(iso, p) {
  const reto = acertijosDe(iso);
  return `
    <ul class="resumen-reto">${reto.map((x, k) => {
      const e = p.acertijos[k];
      return `<li>
        <span class="resumen-reto__q">${esc(x.texto)}</span>
        <span class="${e.acertado ? 'reto__ok' : 'reto__mal'}">${e.acertado ? '✓' : t('Era')} «${esc(x.respuesta)}» · +${e.acertado ? puntosAcertijo(k, e.pistas || 0) : 0}</span>
      </li>`;
    }).join('')}</ul>`;
}

// ---------- La respuesta menos común ----------

const NOMBRE_NIVEL = () => ({
  1: t('de las más dichas'), 2: t('común'), 3: t('poco común'), rara: t('¡rara de verdad!'), comun: t('vale, pero común'), no: t('no vale'), fallo: t('ninguna estaba en mi lista'),
});

function lineaRara(p, i, r) {
  const e = p.rara[i];
  const pts = puntosRara(p, i);
  const dicho = e.texto || (e.intentos || []).join('», «');
  const nivel = e.nivel === 'fuera' ? veredictoRara(p, i) : e.nivel;
  // Unas cuantas de las poco comunes, para la próxima (siempre las mismas en esa pregunta).
  const otras = r.pocoDichas.filter((x) => x !== e.texto).filter((_, k) => (k + i) % 4 === 1).slice(0, 4);
  return `
    <li class="rara__hecha">
      <span class="resumen-reto__q">${esc(r.pregunta)}: ${dicho ? `<strong>«${esc(dicho)}»</strong>` : ''}</span>
      <span class="${pts >= 20 ? 'reto__ok' : 'reto__mal'}">${dicho ? `${NOMBRE_NIVEL()[nivel]} · ` : ''}+${pts}</span>
      <span class="rara__comunes">${t('Lo más dicho')}: ${r.masDichas.map(esc).join(', ')}. ${t('Poco comunes')}: ${otras.map(esc).join(', ')}…</span>
    </li>`;
}

function htmlRara(iso, p) {
  const reto = raraDe(iso);
  const estados = p?.rara || reto.map(() => ({}));
  const i = estados.findIndex((e) => !e.nivel);
  const fallos = estados[i]?.intentos || [];
  const hechas = reto.map((r, k) => (estados[k].nivel ? lineaRara(p, k, r) : '')).join('');
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-rara">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-rara">${t('La respuesta menos común')}</h2>
        <span class="reto__puntos">${puntosDe(p).total}/100</span>
      </div>
      ${i >= 0 ? `
        <p class="texto-suave">${t('Di algo que poca gente diría, pero que esté en mi lista. Cuanto menos común, más puntos: {a} de las más dichas, {b} común y {c} poco común. Si no está, prueba otra: tienes {n} intentos.', { a: PUNTOS_RARA[1], b: PUNTOS_RARA[2], c: PUNTOS_RARA[3], n: INTENTOS_RARA })}</p>
        <div class="serie">
          <span class="serie__nivel">${t('Pregunta {n} de {m}', { n: i + 1, m: reto.length })}</span>
          <p class="acertijo__texto">${esc(reto[i].pregunta)}</p>
          <form class="reto__form" data-accion="rara" data-i="${i}">
            <input class="campo" name="valor" required maxlength="40" autocomplete="off" autocapitalize="off" aria-label="${t('Tu respuesta')}" id="rara-${i}">
            <button class="boton boton--mini" type="submit">${t('Responder')}</button>
          </form>
          ${fallos.length ? `<p class="rara__fallo" role="status">${avisoRara || t('«{x}» no está en mi lista.', { x: esc(fallos.at(-1)) })} <strong>${tn(INTENTOS_RARA - fallos.length, 'Te queda {n} intento.', 'Te quedan {n} intentos.')}</strong></p>
          <button class="enlace-boton" type="button" data-pasar-rara="${i}">${t('No se me ocurre otra')}</button>` : ''}
        </div>` : ''}
      ${hechas ? `<ul class="resumen-reto">${hechas}</ul>` : ''}
    </section>`;
}

// ---------- Adivina el porcentaje ----------

const pct = (v, aprox) => `${aprox ? '≈' : ''}${new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v)} %`;

function resumenPorcentajes(iso, p) {
  const reto = porcentajesDe(iso);
  const estados = p?.porcentajes || reto.map(() => ({}));
  const filas = reto.map((r, k) => (estados[k].valor === undefined ? '' : `
    <li>
      <span class="resumen-reto__q">${esc(r.pregunta)}</span>
      <span class="${puntosPorcentaje(r.valor, estados[k].valor) >= 15 ? 'reto__ok' : 'reto__mal'}">${t('Era {x}; dijiste {y}', { x: pct(r.valor, r.aprox), y: pct(estados[k].valor) })} · +${puntosPorcentaje(r.valor, estados[k].valor)}</span>
    </li>`)).join('');
  return filas.trim() ? `<ul class="resumen-reto">${filas}</ul>` : '';
}

function htmlPorcentaje(iso, p) {
  const reto = porcentajesDe(iso);
  const estados = p?.porcentajes || reto.map(() => ({}));
  const i = estados.findIndex((e) => e.valor === undefined);
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-porcentaje">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-porcentaje">${t('Adivina el porcentaje')}</h2>
        <span class="reto__puntos">${puntosDe(p).total}/100</span>
      </div>
      ${i >= 0 ? `
        <p class="texto-suave">${t('Cada pregunta pide un porcentaje: 0 % es nada y 100 % es todo (50 %, la mitad). Mueve la barra hasta donde creas.')}<br>${t('20 puntos si te quedas a 2 o menos del número real, 15 a 5, 10 a 10 y 5 a 20.')}</p>
        <div class="serie">
          <span class="serie__nivel">${t('Pregunta {n} de {m}', { n: i + 1, m: reto.length })}</span>
          <p class="acertijo__texto">${esc(reto[i].pregunta)}</p>
          <form class="porcentaje" data-accion="porcentaje" data-i="${i}">
            <output class="porcentaje__valor" data-valor-porcentaje>50 %</output>
            <input class="porcentaje__barra" type="range" name="valor" min="0" max="100" step="1" value="50" aria-label="${t('Tu porcentaje')}" id="porcentaje-${i}">
            <div class="porcentaje__ajuste">
              <button class="ficha ficha--op" type="button" data-ajustar="-1" aria-label="${t('Uno menos')}">−</button>
              <button class="boton" type="submit">${t('Responder')}</button>
              <button class="ficha ficha--op" type="button" data-ajustar="1" aria-label="${t('Uno más')}">+</button>
            </div>
          </form>
        </div>` : ''}
      ${resumenPorcentajes(iso, p)}
    </section>`;
}

// ---------- La cuenta escondida (viernes) ----------

const NOMBRES_COLOR = () => ({ ok: t('en su sitio'), casi: t('en otro sitio'), no: t('no está') });

function filaCuenta(texto, colores, { actual = false } = {}) {
  const nombres = NOMBRES_COLOR();
  const casillas = Array.from({ length: LARGO_CUENTA }, (_, i) => {
    const c = texto[i] || '';
    const col = colores ? colores[i] : '';
    const etiqueta = c && col ? `${verSimbolo(c)}: ${nombres[col]}` : (c ? verSimbolo(c) : t('vacía'));
    return `<span class="cuenta__casilla ${col ? `cuenta__casilla--${col}` : ''} ${c && !col ? 'cuenta__casilla--llena' : ''}" role="img" aria-label="${esc(etiqueta)}">${c ? esc(verSimbolo(c)) : ''}</span>`;
  }).join('');
  return `<div class="cuenta__fila ${actual ? 'cuenta__fila--actual' : ''}">${casillas}</div>`;
}

function tableroCuenta(c, secreta, { conBorrador = true } = {}) {
  const filas = [];
  for (let k = 0; k < INTENTOS_CUENTA; k += 1) {
    if (k < c.intentos.length) filas.push(filaCuenta(c.intentos[k], coloresCuenta(c.intentos[k], secreta)));
    else if (k === c.intentos.length && conBorrador && !cuentaTerminada(c)) filas.push(filaCuenta(borradorCuenta, null, { actual: true }));
    else filas.push(filaCuenta('', null));
  }
  return `<div class="cuenta__tablero">${filas.join('')}</div>`;
}

const MENSAJES_CUENTA = () => ({
  largo: t('Faltan símbolos: la cuenta tiene que tener {n}.', { n: LARGO_CUENTA }),
  igual: t('Tiene que llevar un solo «=».'),
  forma: t('Así no se puede leer: pon números, una o dos operaciones, «=» y el resultado (sin ceros delante).'),
  mal: t('Esa cuenta no da bien. Cada intento tiene que ser una cuenta correcta.'),
});

function htmlCuenta(iso, p) {
  const secreta = cuentaDelDia(iso);
  const c = p?.cuenta || { intentos: [] };
  const teclado = coloresTeclado(c.intentos, secreta);
  const tecla = (x) => `<button class="cuenta__tecla ${teclado[x] ? `cuenta__tecla--${teclado[x]}` : ''}" type="button" data-tecla="${x}" aria-label="${esc(verSimbolo(x))}${teclado[x] ? `, ${NOMBRES_COLOR()[teclado[x]]}` : ''}">${esc(verSimbolo(x))}</button>`;
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-cuenta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-cuenta">${t('La cuenta escondida')}</h2>
        <span class="reto__puntos">${t('Intento {n} de {m}', { n: Math.min(c.intentos.length + 1, INTENTOS_CUENTA), m: INTENTOS_CUENTA })}</span>
      </div>
      <details class="como-se-juega" ${c.intentos.length ? '' : 'open'}>
        <summary>${t('Cómo se juega')}</summary>
        <p>${t('Hay una cuenta escondida de {n} símbolos, por ejemplo {e}. Tienes {m} intentos para adivinarla.', { n: LARGO_CUENTA, e: '<strong>12+35=47</strong>', m: INTENTOS_CUENTA })}</p>
        <p>${t('Cada intento tiene que ser una cuenta que dé bien. Multiplicar y dividir va antes que sumar y restar.')}</p>
        <p class="como-se-juega__colores">
          <span><span class="cuenta__muestra cuenta__casilla--ok"></span>${t('en su sitio')}</span>
          <span><span class="cuenta__muestra cuenta__casilla--casi"></span>${t('está, pero en otro sitio')}</span>
          <span><span class="cuenta__muestra cuenta__casilla--no"></span>${t('no está')}</span>
        </p>
        <p>${t('Puntos: a la primera o a la segunda, 100; luego 90, 80, 70 y 60. Si no la sacas, 4 por cada casilla verde.')}</p>
      </details>
      ${tableroCuenta(c, secreta)}
      <p class="numero__aviso" role="status">${avisoCuenta}</p>
      <div class="cuenta__teclado">
        <div class="cuenta__teclas">${TECLAS.slice(0, 10).map(tecla).join('')}</div>
        <div class="cuenta__teclas">${TECLAS.slice(10).map(tecla).join('')}
          <button class="cuenta__tecla cuenta__tecla--ancha" type="button" data-borrar-tecla aria-label="${t('Borrar')}">⌫</button>
        </div>
        <button class="boton cuenta__comprobar" type="button" data-comprobar-cuenta ${borradorCuenta.length === LARGO_CUENTA ? '' : 'disabled'}>${t('Comprobar')}</button>
      </div>
    </section>`;
}

function resumenCuenta(iso, p) {
  const secreta = cuentaDelDia(iso);
  const c = p.cuenta;
  return `
    ${tableroCuenta(c, secreta, { conBorrador: false })}
    <p class="${c.acertado ? 'reto__ok' : 'reto__mal'}">${c.acertado
      ? tn(c.intentos.length, '¡La sacaste a la primera!', '¡La sacaste en {n} intentos!')
      : t('Era {x}.', { x: `<strong>${esc(verCuenta(secreta))}</strong>` })}</p>`;
}

// ---------- El corral (sábado) ----------

function tableroCorral(prado, vallas, { tocable = true, zona = null, solucion = false } = {}) {
  const set = new Set(vallas);
  const r = zona || recorrido(prado, vallas);
  const dentro = new Set(r.zona);
  const celdas = prado.agua.map((agua, i) => {
    let tipo = 'hierba'; let texto = ''; let nombre = t('hierba');
    if (agua) { tipo = 'agua'; nombre = t('agua'); }
    else if (i === prado.oveja) { tipo = 'oveja'; texto = '🐑'; nombre = t('la oveja'); }
    else if (set.has(i)) { tipo = 'valla'; nombre = t('valla'); }
    // Cerrado: el corral, en verde claro. Abierto: en rosa, las casillas del borde por donde se escapa.
    let marca = '';
    if (dentro.has(i) && !agua && i !== prado.oveja) {
      if (r.cerrado) marca = ' corral__celda--dentro';
      else if (enBorde(i)) marca = ' corral__celda--fuga';
    }
    const fila = Math.floor(i / ANCHO_CORRAL) + 1; const col = (i % ANCHO_CORRAL) + 1;
    const puede = tocable && (tipo === 'hierba' || tipo === 'valla');
    return puede
      ? `<button class="corral__celda corral__celda--${tipo}${marca}" type="button" data-celda="${i}" aria-label="${esc(`${nombre}, ${t('fila {f}, columna {c}', { f: fila, c: col })}`)}" aria-pressed="${tipo === 'valla'}">${texto}</button>`
      : `<span class="corral__celda corral__celda--${tipo}${marca}" role="img" aria-label="${esc(nombre)}">${texto}</span>`;
  }).join('');
  return `<div class="corral__prado ${solucion ? 'corral__prado--mini' : ''}" style="--ancho: ${ANCHO_CORRAL}">${celdas}</div>`;
}

function htmlCorral(iso, p) {
  const prado = pradoDelDia(iso);
  const vallas = p?.cerca?.vallas || [];
  const r = recorrido(prado, vallas);
  const quedan = prado.vallas - vallas.length;
  const estado = r.cerrado
    ? `<span class="reto__ok">${t('¡Cerrado! Corral de {n} casillas', { n: r.zona.length })} · ${puntosCorral(prado.meta, r.zona.length)} ${t('puntos')}</span>`
    : `<span class="reto__mal">${t('La oveja aún puede salir del prado por las casillas rosas.')}</span>`;
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-corral">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-corral">${t('El corral')}</h2>
        <span class="reto__puntos">${t('Meta: {n} casillas', { n: prado.meta })}</span>
      </div>
      <details class="como-se-juega" ${vallas.length ? '' : 'open'}>
        <summary>${t('Cómo se juega')}</summary>
        <p>${t('Toca la hierba para poner una valla (y otra vez para quitarla). La oveja anda en cruz, no en diagonal, y no cruza el agua.')}</p>
        <p>${t('Ciérrale el paso para que no llegue al borde del prado, y deja el corral lo más grande que puedas.')}</p>
        <p>${t('Puntos: si tu corral llega a la meta, 100. Si es más pequeño, menos: con la mitad de casillas, 50.')}</p>
      </details>
      <p class="corral__cuenta"><strong>${tn(quedan, 'Te queda {n} valla', 'Te quedan {n} vallas')}</strong> · ${estado}</p>
      ${tableroCorral(prado, vallas)}
      <p class="numero__aviso" role="status">${avisoCorral}</p>
      <div class="ajuste-botones">
        <button class="boton boton--suave" type="button" data-quitar-vallas ${vallas.length ? '' : 'disabled'}>${t('Quitar todas las vallas')}</button>
        <button class="boton" type="button" data-cerrar-corral ${r.cerrado ? '' : 'disabled'}>${t('Ya está: cerrar el corral')}</button>
      </div>
    </section>`;
}

function resumenCorral(iso, p) {
  const prado = pradoDelDia(iso);
  const area = p.cerca.area || 0;
  const mas = area > prado.meta;
  return `
    <p class="${area >= prado.meta ? 'reto__ok' : 'reto__mal'}">${mas
      ? t('¡Tu corral, de {n} casillas, es más grande que el mío ({m})!', { n: area, m: prado.meta })
      : t('Tu corral: {n} casillas. Meta: {m}.', { n: area, m: prado.meta })}</p>
    ${tableroCorral(prado, p.cerca.vallas, { tocable: false })}
    ${area < prado.meta ? `
      <p class="lista-sub">${t('Una forma de llegar a {m}', { m: prado.meta })}</p>
      ${tableroCorral(prado, prado.solucion.vallas, { tocable: false, solucion: true })}` : ''}`;
}

// ---------- Las dos vistas ----------

const COLORES_ALTURA = ['#F7E4A3', '#F2C68A', '#E89C7C', '#C9707F'];
const FRENTE = '#C9707F'; const LADO = '#5E9CBF';

// El edificio en 3D. Delante va el borde rosa; a la derecha, el azul.
function edificioSVG(reto, alturas, giro = 0, tam = 0) {
  const { n, arbol, alto } = reto;
  const A = 30; const e = escena({ A, giro, centro: [n / 2, n / 2] });
  const suelo = e.pintar(caja(-0.1, -0.1, -0.25, n + 0.2, n + 0.2, 0.25, '#D9CDB8', [{ cara: 'f', u0: 0, u1: 1, v0: 0, v1: 1, fill: FRENTE }, { cara: 'd', u0: 0, u1: 1, v0: 0, v1: 1, fill: LADO }]));
  let casillas = ''; const cajas = [];
  for (let i = 0; i < n * n; i += 1) {
    const x = i % n; const y = Math.floor(i / n);
    casillas += e.poligono([e.P(x, y, 0), e.P(x + 1, y, 0), e.P(x + 1, y + 1, 0), e.P(x, y + 1, 0)], (x + y) % 2 ? '#EFE6D6' : '#E6DAC6');
    if (arbol[i]) cajas.push(caja(x + 0.4, y + 0.4, 0, 0.2, 0.2, 0.3, '#7A5B42'), caja(x + 0.2, y + 0.2, 0.3, 0.6, 0.6, 0.55, '#6BA053'));
    for (let z = 0; z < (alturas[i] || 0); z += 1) cajas.push(cubo(x + 0.04, y + 0.04, z, 0.96, COLORES_ALTURA[z]));
  }
  const m = n * A * 1.42; const y0 = (n * A) / 2 + 0 - m / 2 - alto * A;
  return `<svg class="edificio" viewBox="${(-m - 4).toFixed(0)} ${y0.toFixed(0)} ${(2 * m + 8).toFixed(0)} ${(m + alto * A + 14).toFixed(0)}" ${tam ? `width="${tam}"` : ''} role="img" aria-label="${t('El edificio, con {n} cubitos', { n: cubitos(alturas) })}"><g stroke="rgba(40,20,25,.18)" stroke-width=".7" stroke-linejoin="round">${suelo}${casillas}${e.ordenar(cajas).map(e.pintar).join('')}</g></svg>`;
}

// Una silueta: pilas de cuadritos. Las que ya están bien llevan ✓; lo que sobra, un aviso.
function pilas(objetivo, hay, alto, clase, nombre) {
  return objetivo.map((x, i) => {
    const estado = hay[i] === x ? 'bien' : hay[i] > x ? 'mas' : '';
    const texto = `${nombre} ${i + 1}: ${x}. ${estado === 'bien' ? t('Bien') : t('Ahora hay {n}', { n: hay[i] })}`;
    return `<span class="pila pila--${clase} ${estado ? `pila--${estado}` : ''}" role="img" aria-label="${esc(texto)}">
      <span class="pila__cubos" style="--alto: ${alto}">${Array.from({ length: x }, (_, k) => `<i class="${k < hay[i] ? 'lleno' : ''}"></i>`).join('')}</span>
      <b>${estado === 'bien' ? '✓' : estado === 'mas' ? '!' : x}</b></span>`;
  }).join('');
}

const linea3D = (i, reto, alturas) => {
  const p = puntosEdificio(reto, alturas, PUNTOS_VISTAS[i]); const de = cubitos(alturas);
  const bien = comparar(reto, alturas).bien;
  return `<p class="${p === PUNTOS_VISTAS[i] ? 'reto__ok' : 'reto__mal'}">${bien
    ? de === reto.justos ? t('¡Con los cubitos justos: {n}!', { n: de }) : t('Bien, con {n} cubitos. Se podía con {m}.', { n: de, m: reto.justos })
    : t('Las vistas no estaban bien del todo.')} · +${p}</p>`;
};

function htmlVistas(iso, p) {
  const retos = edificiosDelDia(iso);
  const partes = p?.vistas || [{}, {}, {}];
  const i = partes.findIndex((x) => !x.entregado);
  const reto = retos[i];
  const alturas = partes[i].alturas || [];
  const c = comparar(reto, alturas);
  const usados = cubitos(alturas);
  const { n } = reto;
  const celdas = reto.arbol.map((arbol, k) => {
    const sitio = t('fila {f}, columna {c}', { f: Math.floor(k / n) + 1, c: (k % n) + 1 }); const a = alturas[k] || 0;
    return arbol ? `<span class="solar__celda solar__celda--arbol" role="img" aria-label="${esc(`${t('árbol')}, ${sitio}`)}">🌳</span>`
      : `<button type="button" class="solar__celda" data-solar="${k}" ${a ? `style="background:${COLORES_ALTURA[a - 1]}"` : ''} aria-label="${esc(`${sitio}: ${a}`)}">${a || ''}</button>`;
  }).join('');
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-vistas">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-vistas" tabindex="-1">${t('Edificio {n} de 3', { n: i + 1 })}</h2>
        <span class="reto__puntos">${t('Se puede con {n} cubitos', { n: reto.justos })}</span>
      </div>
      ${i ? `<div class="solar__antes">${linea3D(i - 1, retos[i - 1], partes[i - 1].alturas || [])}</div>` : ''}
      <details class="como-se-juega" ${i || usados ? '' : 'open'}>
        <summary>${t('Cómo se juega')}</summary>
        <p>${t('Levanta un edificio que se vea como piden las dos siluetas: la rosa, mirándolo desde delante; la azul, desde la derecha.')}</p>
        <p>${t('Toca una casilla para poner un cubito encima; al llegar a {n}, se vacía. Cada número es lo más alto que se ve en esa columna o en esa fila. En los árboles no se construye.', { n: reto.alto })}</p>
        <p>${t('Una torre puede servir para las dos vistas a la vez: usa los menos cubitos que puedas. Cada uno de más quita un 10 % de los puntos.')}</p>
      </details>
      <div class="solar" style="--n: ${n}">
        <div class="solar__pilas solar__pilas--delante">${pilas(reto.delante, c.hay.delante, reto.alto, 'delante', t('Columna'))}</div>
        <div class="solar__casillas">${celdas}</div>
        <div class="solar__pilas solar__pilas--lado">${pilas(reto.lado, c.hay.lado, reto.alto, 'lado', t('Fila'))}</div>
      </div>
      <p class="corral__cuenta" role="status"><strong>${tn(usados, '{n} cubito', '{n} cubitos')}</strong> · ${c.bien ? `<span class="reto__ok">${usados <= reto.justos ? t('¡Perfecto!') : t('Las dos vistas están bien. ¿Se puede con menos?')}</span>` : t('Te faltan vistas por cuadrar.')}</p>
      <div class="girar girar--edificio" data-girar="vistas">${edificioSVG(reto, alturas, giros.vistas)}</div>
      ${botonesGirar('vistas')}
      <div class="ajuste-botones">
        <button class="boton" type="button" data-entregar-vista ${c.bien ? '' : 'disabled'}>${t('Ya está')}</button>
        <button class="boton boton--suave" type="button" data-vaciar-solar ${usados ? '' : 'disabled'}>${t('Empezar de nuevo')}</button>
        ${c.bien ? '' : `<button class="boton boton--suave" type="button" data-dejar-vista>${t('Dejarlo así')}</button>`}
      </div>
    </section>`;
}

function resumenVistas(iso, p) {
  return `<ol class="resumen-edificios">${edificiosDelDia(iso).map((reto, i) => {
    const alturas = p.vistas[i].alturas || [];
    const lleno = puntosEdificio(reto, alturas, PUNTOS_VISTAS[i]) === PUNTOS_VISTAS[i];
    return `<li>${edificioSVG(reto, alturas)}${linea3D(i, reto, alturas)}${lleno ? '' : `<details><summary>${t('Ver una solución')}</summary>${edificioSVG(reto, reto.solucion)}</details>`}</li>`;
  }).join('')}</ol>`;
}

// ---------- Ponlo en orden ----------

// Lo colocado: lo fijo del primer intento y el borrador.
function huecosOrden(ronda) {
  const f = fijas(ronda);
  return [0, 1, 2, 3, 4].map((i) => (f.includes(i) ? i : borradorOrden[i] ?? null));
}
function solucionOrden(r, ronda) {
  const [a, b] = ronda.intentos;
  return `<ol class="orden__solucion">${r.cosas.map((c, i) => {
    const ok = a?.[i] === i ? 5 : b?.[i] === i ? 3 : 0;
    return `<li class="${ok ? 'orden__bien' : 'orden__mal'}"><span>${esc(c.texto)}</span><small>${c.valor}</small><b>${ok ? `+${ok}` : '·'}</b></li>`;
  }).join('')}</ol>`;
}
function htmlOrden(iso, p) {
  const retos = ordenDe(iso);
  const partes = p?.orden || [{}, {}, {}, {}];
  const i = partes.findIndex((x) => !rondaAcabada(x));
  const r = retos[i]; const ronda = partes[i];
  const f = fijas(ronda); const puestos = huecosOrden(ronda);
  const segunda = (ronda.intentos?.length || 0) > 0;
  const primeraVez = !i && !segunda && !puestos.some((x) => x !== null);
  return `
    <section class="tarjeta reto" aria-labelledby="titulo-orden">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-orden" tabindex="-1">${t('Ponlo en orden')}</h2>
        <span class="reto__puntos">${t('Ronda {n} de 4', { n: i + 1 })}</span>
      </div>
      <details class="como-se-juega" ${primeraVez ? 'open' : ''}>
        <summary>${t('Cómo se juega')}</summary>
        <p>${t('Toca las cosas en orden y se van colocando en los huecos. Toca una ya colocada para devolverla.')}</p>
        <p>${t('Tienes dos intentos: cada una en su sitio vale 5 puntos a la primera y 3 a la segunda.')}</p>
      </details>
      <p class="orden__pregunta">${esc(r.pregunta)}</p>
      <ol class="orden__huecos">${puestos.map((x, k) => (x === null
    ? `<li><span class="orden__hueco"><b>${k + 1}</b></span></li>`
    : `<li>${f.includes(k) ? `<span class="orden__hueco orden__hueco--fijo"><b>✓</b>${esc(r.cosas[x].texto)}</span>` : `<button type="button" class="orden__hueco orden__hueco--lleno" data-orden-quitar="${k}" aria-label="${esc(t('Quitar {x} del puesto {n}', { x: r.cosas[x].texto, n: k + 1 }))}"><b>${k + 1}</b>${esc(r.cosas[x].texto)}</button>`}</li>`)).join('')}</ol>
      <div class="orden__fichas">${r.mezcla.filter((x) => !puestos.includes(x)).map((x) => `<button type="button" class="orden__ficha" data-orden-poner="${x}">${esc(r.cosas[x].texto)}</button>`).join('')}</div>
      ${segunda ? `<p class="numero__aviso" role="status">${tn(f.length, '{n} está en su sitio y se queda. Recoloca las demás.', '{n} están en su sitio y se quedan. Recoloca las demás.')}</p>` : ''}
      <button class="boton" type="button" data-comprobar-orden ${puestos.includes(null) ? 'disabled' : ''}>${segunda ? t('Comprobar') : t('Comprobar (queda otro intento)')}</button>
      ${i ? `<div class="orden__antes"><p class="lista-sub">${t('La ronda anterior')} · +${puntosRonda(partes[i - 1])}</p><p class="texto-suave">${esc(retos[i - 1].pregunta)}</p>${solucionOrden(retos[i - 1], partes[i - 1])}</div>` : ''}
    </section>`;
}
const resumenOrden = (iso, p) => ordenDe(iso).map((r, i) => `
  <div class="orden__antes"><p class="lista-sub">${esc(r.pregunta)} · ${puntosRonda(p.orden[i])}/25</p>${solucionOrden(r, p.orden[i])}</div>`).join('');

// ---------- La escalera de hoy ----------

function figurasDeHoy(iso) {
  const hoy = puntosDelDia(iso);
  const enlazados = hayNosotros();
  const mios = hoy.yo?.puntos || 0;
  const suyos = hoy.pareja?.puntos || 0;
  const lider = enlazados && mios !== suyos ? (mios > suyos ? 'yo' : 'pareja') : null;
  const figuras = [{ id: 'yo', m: miMonigote(), escalon: escalonDe(mios), bx: enlazados ? -0.8 : 0, corona: lider === 'yo' }];
  if (enlazados) figuras.push({ id: 'pareja', m: suMonigote(), escalon: escalonDe(suyos), bx: 0.8, corona: lider === 'pareja' });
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
          <h2 class="tarjeta__titulo" id="titulo-escalera">${t('El río de hoy')}</h2>
        </div>
        <div class="escalera__chips">
          ${chip(miMonigote(), yoNombre(), `<span data-mis-puntos>${mios}</span>/100`)}
          ${enlazados ? chip(suMonigote(), suNombre(), hoy.pareja ? `${hoy.pareja.puntos}/100` : t('aún no ha jugado')) : ''}
        </div>
      </div>
      <div class="girar ${decorando ? 'girar--decorando' : ''} ${rioCerca ? 'girar--cerca' : ''}" data-girar="rio" ${rioCerca ? 'data-cerca tabindex="0"' : ''}>${dibujoRio(iso, { etiqueta })}</div>
      ${botonesGirar('rio')}
      <button type="button" class="boton-mini rio-cerca" data-rio-cerca aria-pressed="${rioCerca}">🔍 ${rioCerca ? t('Verlo entero') : t('Acercar')}</button>
      <p class="nota-pie">${t('Cada 10 puntos, una piedra más. Al otro lado del río, 100 puntos.')} ${decorando ? '' : t('Toca lo que quieras: casi todo hace algo.')}</p>
      <button class="boton boton--suave boton--mini" type="button" data-decorar aria-expanded="${decorando}">🏡 ${t('Decorar el río')}</button>
      <a class="boton boton--suave boton--mini" href="#/ciudad">🏙 ${enlazados ? t('Nuestra ciudad') : t('Mi ciudad')}</a>
      ${decorando ? htmlDecorar() : ''}
    </section>`;
}

const dibujoRio = (iso, opciones = {}) => escaleraSVG(
  figurasDeHoy(iso).map((f) => ({ ...f, escalon: vistos[f.id] ?? f.escalon })), { giro: giros.rio, elegida: decorando && grupoRio === 'cosas' ? cosaElegida : -1, ...opciones },
);

const botonesGirar = (que) => `
  <div class="girar__botones">
    <button type="button" class="boton-icono" data-dar-vuelta="${que}" data-lado="-1" aria-label="${t('Girar a la izquierda')}">↺</button>
    <span>${que === 'rio' && rioCerca ? t('Arrastra para pasear') : t('Arrastra para girarlo')}</span>
    <button type="button" class="boton-icono" data-dar-vuelta="${que}" data-lado="1" aria-label="${t('Girar a la derecha')}">↻</button>
  </div>`;

const ETIQUETAS_RIO = { puente: 'Puente', barca: 'Barca', casa: 'En la orilla', agua: 'En el agua', jardin: 'Entre la hierba', arboles: 'Árboles del paisaje', momento: 'Momento del día', estacion: 'Estación' };
const NOMBRES_RIO = {
  puente: { nada: 'Sin puente', madera: 'De madera', piedra: 'De piedra' },
  barca: { nada: 'Sin barca', remos: 'Con remos', velero: 'Velero' },
  casa: { nada: 'Nada', casita: 'Casita', molino: 'Molino', faro: 'Faro' },
  agua: { nada: 'Nada', patos: 'Patos', nenufares: 'Nenúfares', 'los-dos': 'Patos y nenúfares' },
  jardin: { nada: 'Nada', flores: 'Flores', setas: 'Setas', farolillos: 'Farolillos' },
  arboles: { si: 'Con árboles', no: 'Sin árboles' },
  momento: { auto: 'Según la hora', dia: 'De día', noche: 'De noche' },
  estacion: { auto: 'La de ahora', invierno: 'Invierno', primavera: 'Primavera', verano: 'Verano', otono: 'Otoño' },
};

// Catálogo de cosas: se elige una y se toca el río donde va. Tocar una ya puesta la elige para moverla.
function htmlCosas() {
  const lista = cosasRio();
  const elegida = lista[cosaElegida];
  const nombre = (tipo) => t(COSAS[tipo].nombre);
  const guia = elegida ? t('{x}: toca otro sitio para moverla.', { x: nombre(elegida.t) })
    : enMano ? t(COSAS[enMano].donde === 'agua' ? '{x}: toca el agua donde la quieras.' : '{x}: toca la orilla donde la quieras.', { x: nombre(enMano) })
      : t('Elige algo y toca el río donde lo quieras. Toca una cosa ya puesta para moverla, girarla o quitarla.');
  const grupo = (donde, titulo) => `
    <div class="monigote-opcion" role="group" aria-label="${titulo}">
      <span class="monigote-opcion__nombre">${titulo}</span>
      <div class="cosas">${Object.keys(COSAS).filter((k) => COSAS[k].donde === donde).map((k) => `
        <button type="button" class="cosa" data-cosa-mano="${k}" aria-pressed="${enMano === k}">${iconoDeCosa(k)}<span>${nombre(k)}</span></button>`).join('')}</div>
    </div>`;
  return `
    <div class="cosas-guia" role="status">
      <p>${guia}</p>
      ${elegida ? `<div class="cosas-guia__botones">
        <button type="button" class="boton-mini" data-cosa-girar>↻ ${t('Girar')}</button>
        <button type="button" class="boton-mini" data-cosa-quitar>🗑 ${t('Quitar')}</button>
        <button type="button" class="boton-mini" data-cosa-soltar>✓ ${t('Listo')}</button></div>` : ''}
      ${enMano ? `<div class="cosas-guia__botones"><button type="button" class="boton-mini" data-cosa-sola>🎲 ${t('Ponla donde quepa')}</button><button type="button" class="boton-mini" data-cosa-soltar>✓ ${t('Listo')}</button></div>` : ''}
    </div>
    ${grupo('tierra', t('Para la orilla'))}
    ${grupo('agua', t('Para el agua'))}
    ${lista.length ? `<p class="nota-pie">${t('{n} de {m} cosas puestas.', { n: lista.length, m: MAX_COSAS })} <button type="button" class="enlace-boton" data-cosas-vaciar>${t('Quitarlas todas')}</button></p>` : ''}`;
}

function htmlDecorar() {
  const rio = miRio();
  return `
    <div class="decorar">
      ${hayNosotros() ? `<p class="texto-suave">${t('El río es de los dos: {nombre} lo verá igual que tú.', { nombre: suNombre() })}</p>` : ''}
      ${avisoRio ? `<p class="aviso aviso--error" role="alert">${avisoRio}</p>` : ''}
      <div class="filtros monigote-grupos" role="group" aria-label="${t('Qué quieres cambiar')}">
        ${[['cosas', t('Colocar cosas')], ['paisaje', t('El paisaje')]].map(([id, nombre]) => `<button type="button" class="filtro" data-grupo-rio="${id}" aria-pressed="${grupoRio === id}">${nombre}</button>`).join('')}
      </div>
      ${grupoRio === 'cosas' ? htmlCosas() : Object.entries(OPCIONES_RIO).map(([clave, valores]) => `
        <div class="monigote-opcion" role="group" aria-label="${t(ETIQUETAS_RIO[clave])}">
          <span class="monigote-opcion__nombre">${t(ETIQUETAS_RIO[clave])}</span>
          <div class="monigote-opcion__valores">${valores.map((v) => `<button type="button" class="filtro" data-rio="${clave}" data-valor="${v}" aria-pressed="${rio[clave] === v}">${t(NOMBRES_RIO[clave][v])}</button>`).join('')}</div>
        </div>`).join('')}
    </div>`;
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
  if (!pasos || sinMovimiento()) { g.innerHTML = figurasSVG(figuras, giros.rio); return; }
  const duracion = pasos * 480;
  const inicio = performance.now();
  const cuadro = (ahora) => {
    const f = Math.min(1, (ahora - inicio) / duracion);
    g.innerHTML = figurasSVG(desde.map((x) => ({ ...x, escalon: x.desde + (x.escalon - x.desde) * f })), giros.rio);
    if (f < 1 && g.isConnected) animacion = requestAnimationFrame(cuadro);
  };
  g.innerHTML = figurasSVG(desde.map((x) => ({ ...x, escalon: x.desde })), giros.rio);
  animacion = requestAnimationFrame(cuadro);
}

// Las partes del reto, en orden: se ve solo la que toca.
function htmlFases(p, juego) {
  if (['cuenta', 'cerca', 'examen'].includes(juego)) return '';
  if (juego !== 'logica') {
    let hechas; let maximos;
    if (juego === 'acertijos') { hechas = (p?.acertijos || [{}, {}, {}]).map(acertijoAcabado); maximos = PUNTOS_ACERTIJO; }
    if (juego === 'rara') { hechas = (p?.rara || [{}, {}, {}, {}]).map((r) => !!r.nivel); maximos = hechas.map(() => PUNTOS_RARA[3]); }
    if (juego === 'porcentajes') { hechas = (p?.porcentajes || [{}, {}, {}, {}, {}]).map((r) => r.valor !== undefined); maximos = hechas.map(() => 20); }
    if (juego === 'vistas') { hechas = (p?.vistas || [{}, {}, {}]).map((x) => !!x.entregado); maximos = PUNTOS_VISTAS; }
    if (juego === 'orden') { hechas = (p?.orden || [{}, {}, {}, {}]).map(rondaAcabada); maximos = hechas.map(() => 25); }
    const partes = puntosDe(p).partes || [];
    const actual = hechas.indexOf(false);
    const nombre = (i) => (juego === 'acertijos' ? NIVELES()[i] : String(i + 1));
    return `<ol class="fases" style="--n: ${hechas.length}">${hechas.map((h, i) => `
      <li class="fase ${h ? 'fase--hecha' : ''} ${i === actual ? 'fase--ahora' : ''}" ${i === actual ? 'aria-current="step"' : ''}>
        <span class="fase__num">${h ? '✓' : i + 1}</span>${juego === 'acertijos' ? `<span>${nombre(i)}</span>` : ''}<span class="fase__pts">${partes[i] || 0}/${maximos[i]}</span>
      </li>`).join('')}</ol>`;
  }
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

function htmlRetoActual(iso, p, juego) {
  if (juego !== 'logica') {
    const pts = puntosDe(p);
    if (!pts.terminado) {
      if (juego === 'acertijos') return htmlAcertijo(iso, p);
      if (juego === 'rara') return htmlRara(iso, p);
      if (juego === 'cuenta') return htmlCuenta(iso, p);
      if (juego === 'cerca') return htmlCorral(iso, p);
      if (juego === 'vistas') return htmlVistas(iso, p);
      if (juego === 'orden') return htmlOrden(iso, p);
      return htmlPorcentaje(iso, p);
    }
    let resumen = '';
    if (juego === 'acertijos') resumen = htmlFinAcertijos(iso, p);
    if (juego === 'rara') resumen = `<ul class="resumen-reto">${raraDe(iso).map((r, k) => lineaRara(p, k, r)).join('')}</ul>`;
    if (juego === 'porcentajes') resumen = resumenPorcentajes(iso, p);
    if (juego === 'cuenta') resumen = resumenCuenta(iso, p);
    if (juego === 'cerca') resumen = resumenCorral(iso, p);
    if (juego === 'vistas') resumen = resumenVistas(iso, p);
    if (juego === 'orden') resumen = resumenOrden(iso, p);
    return `
      <section class="tarjeta reto reto--fin" aria-labelledby="titulo-fin">
        <h2 class="tarjeta__titulo" id="titulo-fin">${t('¡Reto de hoy terminado! Mañana, otro.')}</h2>
        <p class="reto__total"><strong>${pts.total}</strong>/100</p>
        ${resumen}
      </section>`;
  }
  const reto = retoLogica(iso);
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

// ---------- Historial ----------

function htmlHistorial(iso) {
  const enlazados = hayNosotros();
  const otro = datos().pareja?.uid;
  const filas = [];
  for (let i = 1; i <= 30 && filas.length < 14; i += 1) {
    const dia = aISO(sumarDias(desdeISO(iso), -i));
    const { yo, pareja } = puntosDelDia(dia);
    if (!yo && !pareja) continue;
    const juego = partida(dia)?.juego || (otro && marcador()[`${otro}_${dia}`]?.juego) || juegoDelDia(dia);
    const info = JUEGOS[juego] || JUEGOS.logica;
    const g = enlazados ? ganadorDelDia(dia) : null;
    const celda = (x, quien) => `<td${g === quien ? ' class="historial__gana"' : ''}>${x ? x.puntos : '–'}${g === quien ? ' 👑' : ''}</td>`;
    filas.push(`<tr><th>${fechaCorta(desdeISO(dia))}</th><td class="historial__juego">${info.emoji} ${info.nombre}</td>${celda(yo, 'yo')}${enlazados ? celda(pareja, 'pareja') : ''}</tr>`);
  }
  if (!filas.length) return '';
  return `
    <section class="tarjeta" aria-labelledby="titulo-historial">
      <details class="historial">
        <summary><h2 class="tarjeta__titulo" id="titulo-historial">${t('Días anteriores')}</h2></summary>
        <table class="marcador historial__tabla">
          <thead><tr><th></th><th>${t('Juego')}</th><th>${yoNombre()}</th>${enlazados ? `<th>${suNombre()}</th>` : ''}</tr></thead>
          <tbody>${filas.join('')}</tbody>
        </table>
      </details>
    </section>`;
}

// ---------- Monigote ----------

const ETIQUETAS_OPCION = {
  piel: 'Piel', color: 'Color de la ropa', pelo: 'Peinado', colorPelo: 'Color de pelo', cara: 'Expresión', ojos: 'Ojos',
  cejas: 'Cejas', mejillas: 'Mejillas', barba: 'Bigote o barba', prenda: 'Prenda', estampado: 'Estampado',
  abajo: 'Pantalón o falda', zapatos: 'Zapatos', mascota: 'Mascota', temporada: 'Ropa de temporada',
  pose: 'Pose', colorOjos: 'Color de ojos', colorDibujo: 'Color del dibujo', cabeza: 'En la cabeza', colorCabeza: 'Color de lo de la cabeza', gafas: 'Gafas',
  pendientes: 'En las orejas', cuello: 'En el cuello', colorCuello: 'Color de lo del cuello', espalda: 'En la espalda', colorEspalda: 'Color de lo de la espalda',
  colorAbajo: 'Color de abajo', calzado: 'Tipo de calzado', altura: 'Altura', mano: 'En la mano',
};
const NOMBRES_OPCION = {
  pelo: { corto: 'Corto', largo: 'Largo', mono: 'Moño', rizos: 'Rizos', coleta: 'Coleta', flequillo: 'Flequillo', trenzas: 'Trenzas', cresta: 'Cresta', media: 'Media melena', coletas: 'Dos coletas', monitos: 'Dos moñitos', tupe: 'Tupé', afro: 'Afro', puntas: 'De punta', bob: 'Melena corta', ninguno: 'Sin pelo' },
  cara: { sonrisa: 'Sonrisa', guino: 'Guiño', sorpresa: 'Sorpresa', tranquila: 'Tranquila', risa: 'Risa', enamorada: 'Enamorada', pensando: 'Pensando', lengua: 'Sacando la lengua', timida: 'Timidez', dormida: 'Con sueño', triste: 'Tristeza', enfadada: 'Enfado' },
  pose: { normal: 'De pie', saluda: 'Saludando', arriba: 'Brazos arriba', jarras: 'Manos en la cintura', sentada: 'En el suelo', baila: 'Bailando', corazon: 'Con un corazón', mano: 'Dando la mano' },
  colorOjos: {}, colorDibujo: { claro: 'Blanco' }, colorCabeza: { suyo: 'El suyo' }, colorCuello: { suyo: 'El suyo' }, colorEspalda: { suyo: 'El suyo' },
  temporada: { si: 'Según la estación', no: 'No, gracias' },
  ojos: { redondos: 'Redondos', grandes: 'Grandes', puntitos: 'Puntitos', pestanas: 'Con pestañas' },
  cejas: { nada: 'Sin cejas', finas: 'Finas', gruesas: 'Gruesas' },
  mejillas: { nada: 'Nada', coloretes: 'Coloretes', pecas: 'Pecas', 'las-dos': 'Coloretes y pecas' },
  barba: { nada: 'Nada', bigote: 'Bigote', perilla: 'Perilla', barba: 'Barba' },
  prenda: { camiseta: 'Camiseta', jersey: 'Jersey', vestido: 'Vestido', tirantes: 'De tirantes', chaqueta: 'Chaqueta', peto: 'Peto', sudadera: 'Sudadera', camisa: 'Camisa', abrigo: 'Abrigo' },
  estampado: { liso: 'Liso', rayas: 'Rayas', lunares: 'Lunares', cuadros: 'Cuadros', corazon: 'Corazón', estrella: 'Estrella' },
  abajo: { pantalon: 'Pantalón', corto: 'Pantalón corto', falda: 'Falda', 'falda-larga': 'Falda larga', campana: 'De campana' },
  colorAbajo: { igual: 'A juego' },
  calzado: { zapatos: 'Zapatos', botas: 'Botas', zapatillas: 'Zapatillas' },
  altura: { bajo: 'Bajito', medio: 'Normal', alto: 'Alto' },
  mano: { nada: 'Nada', globo: 'Globo', helado: 'Helado', cafe: 'Café', ramo: 'Ramo de flores', libro: 'Libro', paraguas: 'Paraguas', varita: 'Varita', camara: 'Cámara de fotos', guitarra: 'Guitarra' },
  zapatos: { ninguno: 'Sin zapatos' },
  cabeza: { nada: 'Nada', gorro: 'Gorro', gorra: 'Gorra', boina: 'Boina', sombrero: 'Sombrero', chistera: 'Chistera', corona: 'Corona', 'corona-flores': 'Corona de flores', flor: 'Flor', lazo: 'Lazo', orejas: 'Orejas de gato', auriculares: 'Auriculares' },
  gafas: { nada: 'Sin gafas', gafas: 'Gafas', sol: 'Gafas de sol', corazones: 'De corazones', parche: 'Parche pirata' },
  pendientes: { nada: 'Nada', oro: 'Pendientes de oro', plata: 'De plata', perlas: 'Perlas', corazones: 'Corazones' },
  cuello: { nada: 'Nada', bufanda: 'Bufanda', panuelo: 'Pañuelo', pajarita: 'Pajarita', corbata: 'Corbata', collar: 'Collar' },
  espalda: { nada: 'Nada', mochila: 'Mochila', capa: 'Capa', alas: 'Alas de ángel', mariposa: 'Alas de mariposa' },
  mascota: { nada: 'Ninguna', gato: 'Gato', perro: 'Perro', pollito: 'Pollito', conejo: 'Conejo', zorro: 'Zorro', tortuga: 'Tortuga', pinguino: 'Pingüino', panda: 'Panda', rana: 'Rana', unicornio: 'Unicornio', dragon: 'Dragón' },
};
// Las opciones van en pestañas, para que el editor no sea eterno en el móvil.
const GRUPOS_MONIGOTE = [
  { id: 'pose', nombre: 'Pose', claves: ['pose', 'mano', 'mascota'] },
  { id: 'cara', nombre: 'Cara', claves: ['cara', 'ojos', 'colorOjos', 'cejas', 'mejillas', 'barba', 'piel', 'altura'] },
  { id: 'pelo', nombre: 'Pelo', claves: ['pelo', 'colorPelo'] },
  { id: 'ropa', nombre: 'Ropa', claves: ['prenda', 'color', 'estampado', 'colorDibujo', 'abajo', 'colorAbajo', 'calzado', 'zapatos'] },
  { id: 'extras', nombre: 'Complementos', claves: ['cabeza', 'colorCabeza', 'gafas', 'pendientes', 'cuello', 'colorCuello', 'espalda', 'colorEspalda', 'temporada'] },
  { id: 'conjuntos', nombre: 'Conjuntos', claves: [] },
];
// Los colores que no pintan nada con lo que llevas puesto no se enseñan.
const SIN_USO = {
  colorDibujo: (m) => m.estampado === 'liso', colorCabeza: (m) => m.cabeza === 'nada' && !['coleta', 'coletas', 'trenzas'].includes(m.pelo),
  colorCuello: (m) => m.cuello === 'nada', colorEspalda: (m) => m.espalda === 'nada', calzado: (m) => m.zapatos === 'ninguno',
};
// Las opciones de color se pintan como círculos.
const complemento = (v) => (v.startsWith('#') ? v : null);
const COLOR_OPCION = {
  piel: (v) => v,
  color: (v) => `var(--${v}-fuerte)`,
  colorPelo: (v) => v, colorOjos: (v) => v, colorDibujo: complemento, colorCabeza: complemento, colorCuello: complemento, colorEspalda: complemento,
  colorAbajo: (v) => (v === 'igual' ? null : v),
  zapatos: (v) => (v === 'ninguno' ? null : v),
};

const dibujoMonigote = (m, opciones = {}) => monigoteSVG(m, {
  tam: 210, fijo: true, titulo: t('Mi monigote'), giro: giros.monigote, ...opciones,
});

function htmlConjuntos(conBorrar) {
  return `<ul class="conjuntos">${conjuntos().map((x, i) => `
    <li>
      <button type="button" class="conjunto" data-conjunto="${esc(x.id)}" aria-label="${t('Ponerme el conjunto {n}', { n: i + 1 })}">${monigoteSVG(x.m, { tam: 62, mascota: false })}</button>
      ${conBorrar ? `<button type="button" class="conjunto__borrar" data-borrar-conjunto="${esc(x.id)}" aria-label="${t('Borrar el conjunto {n}', { n: i + 1 })}">×</button>` : ''}
    </li>`).join('')}</ul>`;
}

function htmlMonigote() {
  const m = editandoMonigote ? borradorMonigote : miMonigote();
  if (!editandoMonigote) {
    return `
      <section class="tarjeta tarjeta--monigote" aria-labelledby="titulo-monigote">
        <h2 class="tarjeta__titulo" id="titulo-monigote">${t('Mi monigote')}</h2>
        <div class="monigote-vista girar" data-girar="monigote">${dibujoMonigote(m)}</div>
        ${botonesGirar('monigote')}
        ${conjuntos().length ? `<p class="monigote-opcion__nombre">${t('Mis conjuntos: toca uno para ponértelo')}</p>${htmlConjuntos(false)}` : ''}
        <button class="boton boton--suave" type="button" data-editar-monigote>${icono('lapiz')} ${t('Diseñar mi monigote')}</button>
      </section>`;
  }
  const valorActual = (clave) => m[clave] ?? MONIGOTE_POR_DEFECTO[clave];
  const muestras = (clave) => `
    <div class="monigote-opcion" role="group" aria-label="${t(ETIQUETAS_OPCION[clave])}">
      <span class="monigote-opcion__nombre">${t(ETIQUETAS_OPCION[clave])}</span>
      <div class="monigote-opcion__valores">${OPCIONES_MONIGOTE[clave].map((v) => {
        const fondo = COLOR_OPCION[clave]?.(v);
        const pulsado = `aria-pressed="${valorActual(clave) === v}"`;
        return fondo
          ? `<button type="button" class="color-muestra" data-monigote="${clave}" data-valor="${v}" ${pulsado} style="background:${fondo}" aria-label="${t(ETIQUETAS_OPCION[clave])} ${OPCIONES_MONIGOTE[clave].indexOf(v) + 1}"></button>`
          : `<button type="button" class="filtro" data-monigote="${clave}" data-valor="${v}" ${pulsado}>${t(NOMBRES_OPCION[clave][v])}</button>`;
      }).join('')}${COLOR_LIBRE.includes(clave) ? colorLibre(clave) : ''}</div>
    </div>`;
  // Un círculo más, de arcoíris, para elegir cualquier color.
  const colorLibre = (clave) => {
    const v = valorActual(clave);
    const propio = !OPCIONES_MONIGOTE[clave].includes(v);
    const valor = propio ? v : ROPA[v] || (v.startsWith('#') ? v : '#7A2638');
    return `<label class="color-libre ${propio ? 'color-libre--puesto' : ''}" ${propio ? `style="background:${v}"` : ''} title="${t('Otro color')}"><input type="color" data-color-libre="${clave}" value="${valor}" aria-label="${t(ETIQUETAS_OPCION[clave])}: ${t('Otro color')}"></label>`;
  };
  const panelConjuntos = () => `
    <p class="texto-suave">${conjuntos().length ? t('Toca uno para ponértelo.') : t('Guarda aquí los looks que más te gusten y cámbiate con un toque.')}</p>
    ${conjuntos().length ? htmlConjuntos(true) : ''}
    ${conjuntos().length < MAX_CONJUNTOS ? `<button type="button" class="boton boton--suave" data-guardar-conjunto>+ ${t('Guardar el look de ahora')}</button>` : `<p class="nota-pie">${t('Tienes {n} conjuntos, el máximo. Borra uno para guardar otro.', { n: MAX_CONJUNTOS })}</p>`}`;
  const grupo = GRUPOS_MONIGOTE.find((g) => g.id === grupoMonigote) || GRUPOS_MONIGOTE[0];
  return `
    <section class="tarjeta tarjeta--monigote" aria-labelledby="titulo-monigote">
      <h2 class="tarjeta__titulo" id="titulo-monigote">${t('Mi monigote')}</h2>
      <div class="monigote-editor">
      <div class="monigote-editor__vista">
        <div class="monigote-vista girar" data-girar="monigote">${dibujoMonigote(m)}</div>
        ${botonesGirar('monigote')}
      </div>
      <div>
      <div class="filtros monigote-grupos" role="group" aria-label="${t('Qué quieres cambiar')}">
        ${GRUPOS_MONIGOTE.map((g) => `<button type="button" class="filtro" data-grupo-monigote="${g.id}" aria-pressed="${g.id === grupo.id}">${t(g.nombre)}</button>`).join('')}
      </div>
      ${grupo.id === 'conjuntos' ? panelConjuntos() : grupo.claves.filter((c) => !SIN_USO[c]?.(m)).map(muestras).join('')}
      ${grupo.id === 'pose' && hayNosotros() ? `<p class="nota-pie">${t('«Dando la mano»: en Inicio salís cogidos de la mano, basta con que lo elija uno de los dos.')}</p>` : ''}
      <div class="ajuste-botones">
        <button class="boton" type="button" data-guardar-monigote>${t('Guardar')}</button>
        <button class="boton boton--suave" type="button" data-cancelar-monigote>${t('Cancelar')}</button>
        <button class="boton boton--suave" type="button" data-monigote-azar>🎲 ${t('Al azar')}</button>
      </div>
      </div>
      </div>
    </section>`;
}

// ---------- Página ----------

function html() {
  const iso = hoyISO();
  const p = partida(iso);
  const juego = juegoDelDia(iso);
  const info = JUEGOS[juego];
  return `
    ${cabecera({ etiqueta: 'Juegos', titulo: 'Jugamos, *cada día*' })}
    <div class="juegos">
      <div class="juegos__reto">
        ${htmlFases(p, juego)}
        ${htmlRetoActual(iso, p, juego)}
      </div>
      ${htmlEscalera(iso, info)}
      <div class="juegos__lado">
        ${htmlMarcador(iso)}
        ${htmlHistorial(iso)}
      </div>
      ${htmlMonigote()}
    </div>`;
}

export default {
  render(lienzo) {
    seleccion = { a: null, op: null };
    aviso = '';
    editandoMonigote = false;
    vistos = {};
    giros = { rio: 0, monigote: DE_CARA, vistas: 0 };
    borradorOrden = [];
    decorando = false;
    avisoRio = '';
    enMano = '';
    cosaElegida = -1;
    borradorCuenta = '';
    avisoCuenta = '';
    avisoCorral = '';
    ponerAlDia();

    let reloj = null;
    const marcoRio = () => lienzo.querySelector('[data-girar="rio"][data-cerca]');
    const pintar = (enfocar) => {
      const sitio = marcoRio();
      const [izquierda, arriba] = [sitio?.scrollLeft, sitio?.scrollTop];
      lienzo.innerHTML = html();
      if (sitio && marcoRio()) { marcoRio().scrollLeft = izquierda; marcoRio().scrollTop = arriba; }
      if (enfocar) lienzo.querySelector(enfocar)?.focus({ preventScroll: Boolean(sitio) });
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

    // Girar el río y el monigote: con el dedo, con el ratón o con los botones.
    let pendiente = 0;
    const redibujar = (que, girando) => {
      const zona = lienzo.querySelector(`[data-girar="${que}"]`);
      if (!zona) return;
      if (que === 'rio') {
        cancelAnimationFrame(animacion); // si estaban saltando, se quedan ya en su piedra
        zona.innerHTML = dibujoRio(hoyISO(), { girando, etiqueta: esc(zona.querySelector('svg')?.getAttribute('aria-label') || '') });
      } else if (que === 'vistas') {
        const partes = partida(hoyISO())?.vistas || [{}]; const i = Math.max(0, partes.findIndex((x) => !x.entregado));
        zona.innerHTML = edificioSVG(edificiosDelDia(hoyISO())[i], partes[i].alturas || [], giros.vistas);
      } else zona.innerHTML = dibujoMonigote(editandoMonigote ? borradorMonigote : miMonigote());
    };
    conectarGiro(lienzo, (que, cambio, fin) => {
      cancelAnimationFrame(vuelta);
      giros[que] = (giros[que] + cambio) % VUELTA;
      cancelAnimationFrame(pendiente);
      if (fin) redibujar(que, false); else pendiente = requestAnimationFrame(() => redibujar(que, true));
    }, (que, x, y) => {
      if (que !== 'rio') return;
      const svg = lienzo.querySelector('[data-girar="rio"] svg');
      if (decorando && grupoRio === 'cosas') ponerEn(svg, x, y);
      else if (tocarRio(svg, x, y)) redibujar('rio', false);
    });

    // Decorar con el dedo: colocar, elegir y mover cosas.
    const AVISOS_SITIO = () => ({ tierra: t('Eso va en la orilla: toca la hierba.'), agua: t('Eso va en el agua: toca el río.'), ocupado: t('Ahí ya hay algo: prueba en otro sitio.') });
    function guardarCosas(lista, enfocar) {
      const intento = guardarCosasRio(lista);
      intento.then((error) => {
        avisoRio = error ? t('No se ha podido guardar: el río es de los dos y hace falta conexión.') : '';
        if (error) { cosaElegida = -1; if (lienzo.isConnected && decorando) pintar(); }
      });
      avisoRio = '';
      pintar(enfocar);
    }
    function ponerEn(svg, x, y) {
      const lista = cosasRio();
      const puesta = (clave) => { const [tipo, k] = clave.split(':'); return lista[Number(k)]?.t === tipo; };
      // Si va a colocar o mover algo, solo cuenta lo que toque de lleno; si no, vale con tocar cerca.
      const exacto = enMano || lista[cosaElegida];
      const tocada = (exacto ? document.elementFromPoint(x, y)?.closest?.('[data-cosa]') : cosaCerca(svg, x, y, puesta))?.dataset.cosa.split(':');
      const i = tocada && lista[Number(tocada[1])]?.t === tocada[0] ? Number(tocada[1]) : -1;
      if (i >= 0 && i !== cosaElegida) { cosaElegida = i; enMano = ''; avisoRio = ''; pintar(); return; }
      const punto = puntoEnRio(svg, x, y);
      const moviendo = lista[cosaElegida];
      if (!punto || (!moviendo && !enMano)) return;
      if (!moviendo && lista.length >= MAX_COSAS) { avisoRio = t('Ya hay {n} cosas, el máximo. Quita alguna para poner otra.', { n: MAX_COSAS }); pintar(); return; }
      const r = colocar(moviendo || { t: enMano }, punto, lista.filter((_, k) => k !== cosaElegida));
      if (typeof r === 'string') { avisoRio = AVISOS_SITIO()[r]; pintar(); return; }
      guardarCosas(moviendo ? lista.map((c, k) => (k === cosaElegida ? r : c)) : [...lista, r]);
    }
    const darVuelta = (que, lado) => {
      cancelAnimationFrame(vuelta);
      const desde = giros[que];
      // Se para siempre en un cuarto de vuelta exacto.
      const hasta = (Math.round(desde / (VUELTA / 4)) + lado) * (VUELTA / 4);
      if (sinMovimiento()) { giros[que] = hasta % VUELTA; redibujar(que, false); return; }
      const inicio = performance.now();
      const cuadro = (ahora) => {
        const f = Math.max(0, Math.min(1, (ahora - inicio) / 420));
        giros[que] = f < 1 ? desde + (hasta - desde) * (1 - (1 - f) ** 3) : hasta % VUELTA;
        redibujar(que, f < 1);
        if (f < 1 && lienzo.isConnected) vuelta = requestAnimationFrame(cuadro);
      };
      vuelta = requestAnimationFrame(cuadro);
    };

    // La cuenta escondida también se escribe con el teclado del ordenador.
    const teclado = (e) => {
      if (!lienzo.isConnected) { document.removeEventListener('keydown', teclado); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select')) return;
      if (juegoDelDia(hoyISO()) !== 'cuenta' || cuentaTerminada(partida(hoyISO())?.cuenta)) return;
      if (e.key === 'Enter') { e.preventDefault(); comprobarCuenta(); return; }
      if (e.key === 'Backspace') { e.preventDefault(); teclaCuenta(null); return; }
      const x = deTecla(e.key);
      if (x) { e.preventDefault(); teclaCuenta(x); }
    };
    document.addEventListener('keydown', teclado);

    function teclaCuenta(x) {
      avisoCuenta = '';
      if (x === null) borradorCuenta = borradorCuenta.slice(0, -1);
      else if (borradorCuenta.length < LARGO_CUENTA) borradorCuenta += x;
      pintar();
    }
    function comprobarCuenta() {
      const iso = hoyISO();
      const fallo = revisarCuenta(borradorCuenta);
      if (fallo) { avisoCuenta = MENSAJES_CUENTA()[fallo]; pintar('[data-comprobar-cuenta]'); return; }
      const intento = borradorCuenta;
      cambiarPartida(iso, (p) => {
        if (cuentaTerminada(p.cuenta)) return;
        p.cuenta.intentos.push(intento);
        if (intento === cuentaDelDia(iso)) p.cuenta.acertado = true;
      });
      borradorCuenta = '';
      avisoCuenta = '';
      pintar(cuentaTerminada(partida(iso).cuenta) ? '#titulo-fin' : '[data-tecla="1"]');
    }

    // El deslizador de porcentaje: se ve el número mientras se mueve.
    lienzo.addEventListener('change', (e) => {
      if (e.target.matches('[data-color-libre]')) pintar(`[data-color-libre="${e.target.dataset.colorLibre}"]`);
    });
    lienzo.addEventListener('input', (e) => {
      if (e.target.matches('[data-color-libre]')) {
        borradorMonigote = { ...borradorMonigote, [e.target.dataset.colorLibre]: e.target.value };
        redibujar('monigote', false);
        return;
      }
      if (e.target.matches('.porcentaje__barra')) {
        lienzo.querySelector('[data-valor-porcentaje]').textContent = `${e.target.value} %`;
      }
    });

    lienzo.addEventListener('submit', (e) => {
      const f = e.target;
      const iso = hoyISO();
      const reto = retoLogica(iso);
      if (f.dataset.accion === 'acertijo') {
        e.preventDefault();
        const i = Number(f.dataset.i);
        const texto = f.valor.value.trim();
        if (!texto) return;
        const a = acertijosDe(iso)[i];
        cambiarPartida(iso, (p) => {
          const x = p.acertijos[i];
          if (acertijoAcabado(x)) return;
          if (aciertaAcertijo(a, texto)) x.acertado = true; else x.intentos.push(texto);
        });
        const x = partida(iso).acertijos[i];
        pintar(acertijoAcabado(x) ? (i < 2 ? `#acertijo-${i + 1}` : '#titulo-fin') : `#acertijo-${i}`);
        return;
      }
      if (f.dataset.accion === 'rara') {
        e.preventDefault();
        const i = Number(f.dataset.i);
        const texto = f.valor.value.trim();
        if (!texto) return;
        const nivel = nivelRara(raraDe(iso)[i], texto);
        const ya = partida(iso)?.rara[i]?.intentos || [];
        const repetida = nivel === 'fuera' && ya.some((x) => normalizar(x) === normalizar(texto));
        avisoRara = repetida ? t('«{x}» ya la has probado: esta no cuenta.', { x: esc(texto) }) : '';
        if (!repetida) {
          cambiarPartida(iso, (p) => {
            const x = p.rara[i];
            if (x.nivel) return;
            if (nivel !== 'fuera') { p.rara[i] = { ...x, texto, nivel, v: 2 }; return; }
            const intentos = [...(x.intentos || []), texto];
            p.rara[i] = { ...x, intentos, v: 2, ...(intentos.length >= INTENTOS_RARA ? { nivel: 'fallo', texto: '' } : {}) };
          });
        }
        pintar(partida(iso).rara[i].nivel ? `#rara-${i + 1}` : `#rara-${i}`);
        return;
      }
      if (f.dataset.accion === 'porcentaje') {
        e.preventDefault();
        const i = Number(f.dataset.i);
        const valor = Number(f.valor.value);
        cambiarPartida(iso, (p) => { if (p.porcentajes[i].valor === undefined) p.porcentajes[i].valor = valor; });
        pintar(`#porcentaje-${i + 1}`);
        return;
      }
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

      if (b('[data-pista]') || b('[data-rendirse]')) {
        const i = partida(iso)?.acertijos?.findIndex((a) => !acertijoAcabado(a)) ?? 0;
        const rendirse = !!b('[data-rendirse]');
        cambiarPartida(iso, (p) => {
          const x = p.acertijos[Math.max(0, i)];
          if (rendirse) x.rendido = true; else x.pistas = Math.min(2, (x.pistas || 0) + 1);
        });
        pintar(rendirse ? `#acertijo-${Math.max(0, i) + 1}` : `#acertijo-${Math.max(0, i)}`);
        return;
      }
      if (b('[data-pasar-rara]')) {
        const i = Number(b('[data-pasar-rara]').dataset.pasarRara);
        cambiarPartida(iso, (p) => { if (!p.rara[i].nivel) p.rara[i] = { ...p.rara[i], texto: '', nivel: 'fallo', v: 2 }; });
        pintar(`#rara-${i + 1}`);
        return;
      }
      if (b('[data-tecla]')) { teclaCuenta(b('[data-tecla]').dataset.tecla); lienzo.querySelector(`[data-tecla="${b('[data-tecla]')?.dataset.tecla}"]`)?.focus(); return; }
      if (b('[data-borrar-tecla]')) { teclaCuenta(null); lienzo.querySelector('[data-borrar-tecla]')?.focus(); return; }
      if (b('[data-comprobar-cuenta]')) { comprobarCuenta(); return; }
      if (b('[data-celda]')) {
        const i = Number(b('[data-celda]').dataset.celda);
        const prado = pradoDelDia(iso);
        const vallas = partida(iso)?.cerca?.vallas || [];
        avisoCorral = '';
        if (!vallas.includes(i) && vallas.length >= prado.vallas) {
          avisoCorral = t('No te quedan vallas: quita una para ponerla en otro sitio.');
        } else {
          cambiarPartida(iso, (p) => {
            if (p.cerca.entregado) return;
            const k = p.cerca.vallas.indexOf(i);
            if (k >= 0) p.cerca.vallas.splice(k, 1); else p.cerca.vallas.push(i);
          });
        }
        pintar(`[data-celda="${i}"]`);
        return;
      }
      if (b('[data-quitar-vallas]')) {
        avisoCorral = '';
        cambiarPartida(iso, (p) => { if (!p.cerca.entregado) p.cerca.vallas = []; });
        pintar('[data-celda]');
        return;
      }
      if (b('[data-cerrar-corral]')) {
        const prado = pradoDelDia(iso);
        const r = recorrido(prado, partida(iso)?.cerca?.vallas || []);
        if (!r.cerrado) return;
        cambiarPartida(iso, (p) => { if (!p.cerca.entregado) { p.cerca.entregado = true; p.cerca.area = r.zona.length; } });
        pintar('#titulo-fin');
        return;
      }
      if (b('[data-solar]') || b('[data-vaciar-solar]')) {
        const k = b('[data-solar]') ? Number(b('[data-solar]').dataset.solar) : -1;
        cambiarPartida(iso, (p) => {
          const i = p.vistas.findIndex((x) => !x.entregado); if (i < 0) return;
          const reto = edificiosDelDia(iso)[i];
          const alturas = Array.from({ length: reto.n ** 2 }, (_, j) => p.vistas[i].alturas?.[j] || 0);
          if (k >= 0) alturas[k] = (alturas[k] + 1) % (reto.alto + 1);
          p.vistas[i].alturas = k >= 0 ? alturas : [];
        });
        pintar(k >= 0 ? `[data-solar="${k}"]` : '[data-solar]');
        return;
      }
      if (b('[data-entregar-vista]') || b('[data-dejar-vista]')) {
        if (b('[data-dejar-vista]') && !confirm(t('Las vistas aún no están bien. ¿Pasar al siguiente de todas formas?'))) return;
        cambiarPartida(iso, (p) => { const x = p.vistas.find((y) => !y.entregado); if (x) x.entregado = true; });
        giros.vistas = 0;
        pintar(puntosDe(partida(iso)).terminado ? '#titulo-fin' : '#titulo-vistas');
        return;
      }
      if (b('[data-orden-poner]') || b('[data-orden-quitar]')) {
        const ronda = (partida(iso)?.orden || [{}]).find((x) => !rondaAcabada(x));
        const puestos = huecosOrden(ronda);
        if (b('[data-orden-quitar]')) puestos[Number(b('[data-orden-quitar]').dataset.ordenQuitar)] = null;
        else { const k = puestos.indexOf(null); if (k >= 0) puestos[k] = Number(b('[data-orden-poner]').dataset.ordenPoner); }
        borradorOrden = puestos;
        pintar(puestos.includes(null) ? '[data-orden-poner]' : '[data-comprobar-orden]');
        return;
      }
      if (b('[data-comprobar-orden]')) {
        cambiarPartida(iso, (p) => {
          const ronda = p.orden.find((x) => !rondaAcabada(x)); if (!ronda) return;
          const puestos = huecosOrden(ronda);
          if (puestos.includes(null) || ronda.intentos.length >= INTENTOS_ORDEN) return;
          // Una lista dentro de otra vale: la partida se guarda como texto.
          ronda.intentos.push(puestos);
        });
        borradorOrden = [];
        pintar(puntosDe(partida(iso)).terminado ? '#titulo-fin' : '#titulo-orden');
        return;
      }
      if (b('[data-ajustar]')) {
        const barra = lienzo.querySelector('.porcentaje__barra');
        barra.value = Math.max(0, Math.min(100, Number(barra.value) + Number(b('[data-ajustar]').dataset.ajustar)));
        lienzo.querySelector('[data-valor-porcentaje]').textContent = `${barra.value} %`;
        return;
      }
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
      } else if (b('[data-grupo-monigote]')) {
        grupoMonigote = b('[data-grupo-monigote]').dataset.grupoMonigote;
        pintar(`[data-grupo-monigote="${grupoMonigote}"]`);
      } else if (b('[data-monigote]')) {
        const x = b('[data-monigote]');
        borradorMonigote = { ...borradorMonigote, [x.dataset.monigote]: x.dataset.valor };
        pintar(`[data-monigote="${x.dataset.monigote}"][data-valor="${x.dataset.valor}"]`);
      } else if (b('[data-dar-vuelta]')) {
        const x = b('[data-dar-vuelta]').dataset;
        darVuelta(x.darVuelta, Number(x.lado));
      } else if (b('[data-rio-cerca]')) {
        rioCerca = !rioCerca;
        pintar('[data-rio-cerca]');
        const marco = marcoRio();
        const yo = marco?.querySelector('[data-cosa^="yo:"]')?.getBoundingClientRect();
        if (yo) { // se empieza mirando a su monigote
          const m = marco.getBoundingClientRect();
          marco.scrollLeft += yo.left + yo.width / 2 - m.left - m.width / 2;
          marco.scrollTop += yo.top + yo.height / 2 - m.top - m.height / 2;
        }
      } else if (b('[data-decorar]')) {
        decorando = !decorando;
        avisoRio = '';
        enMano = '';
        cosaElegida = -1;
        pintar('[data-decorar]');
      } else if (b('[data-grupo-rio]')) {
        grupoRio = b('[data-grupo-rio]').dataset.grupoRio;
        avisoRio = '';
        pintar(`[data-grupo-rio="${grupoRio}"]`);
      } else if (b('[data-cosa-mano]')) {
        const k = b('[data-cosa-mano]').dataset.cosaMano;
        enMano = enMano === k ? '' : k;
        cosaElegida = -1;
        avisoRio = '';
        pintar(`[data-cosa-mano="${k}"]`);
      } else if (b('[data-cosa-soltar]')) {
        enMano = '';
        cosaElegida = -1;
        avisoRio = '';
        pintar('[data-grupo-rio="cosas"]');
      } else if (b('[data-cosa-sola]')) {
        const lista = cosasRio();
        const r = lista.length < MAX_COSAS ? colocarSola({ t: enMano }, lista) : 'ocupado';
        if (typeof r === 'string') { avisoRio = t('No queda sitio libre para eso.'); pintar('[data-cosa-sola]'); } else guardarCosas([...lista, r], '[data-cosa-sola]');
      } else if (b('[data-cosa-girar]')) {
        const lista = cosasRio();
        const c = lista[cosaElegida];
        if (!c) return;
        const demas = lista.filter((_, k) => k !== cosaElegida);
        // Alrededor de su centro: si así choca con algo, se prueba con el siguiente cuarto de vuelta.
        const de = medidas(c);
        const punto = { x: c.x + de[0] / 2, y: c.y + de[1] / 2, donde: COSAS[c.t].donde };
        const r = [1, 2, 3].map((n) => colocar({ ...c, g: (c.g + n) % 4 }, punto, demas)).find((x) => typeof x === 'object');
        if (r) guardarCosas(lista.map((x, k) => (k === cosaElegida ? r : x)), '[data-cosa-girar]');
      } else if (b('[data-cosa-quitar]')) {
        const lista = cosasRio().filter((_, k) => k !== cosaElegida);
        cosaElegida = -1;
        guardarCosas(lista, '[data-grupo-rio="cosas"]');
      } else if (b('[data-cosas-vaciar]')) {
        if (!confirm(t('¿Quitar todas las cosas colocadas en el río?'))) return;
        cosaElegida = -1;
        guardarCosas([], '[data-grupo-rio="cosas"]');
      } else if (b('[data-rio]')) {
        const { rio, valor } = b('[data-rio]').dataset;
        const enfocar = `[data-rio="${rio}"][data-valor="${valor}"]`;
        guardarRio(rio, valor).then((error) => {
          avisoRio = error ? t('No se ha podido guardar: el río es de los dos y hace falta conexión.') : '';
          if (lienzo.isConnected && decorando) pintar(enfocar);
        });
      } else if (b('[data-conjunto]')) {
        const id = b('[data-conjunto]').dataset.conjunto;
        const elegido = conjuntos().find((x) => x.id === id);
        if (!elegido) return;
        if (editandoMonigote) borradorMonigote = { ...elegido.m }; else guardarMonigote(elegido.m);
        pintar(`[data-conjunto="${id}"]`);
      } else if (b('[data-guardar-conjunto]')) {
        guardarConjunto(borradorMonigote);
        pintar('[data-guardar-conjunto]');
      } else if (b('[data-borrar-conjunto]')) {
        borrarConjunto(b('[data-borrar-conjunto]').dataset.borrarConjunto);
        pintar('[data-grupo-monigote="conjuntos"]');
      } else if (b('[data-monigote-azar]')) {
        // La piel y la altura son suyas: no cambian al azar.
        const uno = (lista) => lista[Math.floor(Math.random() * lista.length)];
        borradorMonigote = Object.fromEntries(Object.entries(OPCIONES_MONIGOTE).map(([k, lista]) => [k, ['piel', 'altura', 'barba', 'temporada', 'pose'].includes(k) || (['gafas', 'cuello', 'espalda', 'cabeza', 'pendientes', 'mano'].includes(k) && Math.random() < 0.5)
          ? (['piel', 'altura', 'barba', 'temporada', 'pose'].includes(k) ? borradorMonigote[k] : 'nada') : uno(lista)]));
        pintar('[data-monigote-azar]');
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

