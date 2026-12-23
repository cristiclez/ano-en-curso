// IDIOMAS · aprender el idioma del otro (ella griego, él español). Cuatro vistas:
//   Hoy          la frase del día (con pareja), 5 palabras nuevas, el repaso y la siguiente lección
//   Vocabulario  el archivo de palabras por temas, con buscador, las mías y las frases que he tenido
//   Teoría       lecciones cortas en orden, con ejemplos y un ejercicio
//   Practicar    conversaciones y juegos con mis palabras (js/practica-vista.js)
// Datos y lógica: js/frases.js, js/vocabulario.js y js/repaso.js.

import { cabecera, esc } from '../ui.js';
import { icono } from '../iconos.js';
import { t, tn, idioma } from '../i18n.js';
import { hoyISO } from '../fechas.js';
import { azar } from '../azar.js';
import { nombrePareja } from '../pareja.js';
import { hayNosotros, yoSoy, alCambiarNosotros } from '../nosotros.js';
import {
  miFraseDeHoy, suFraseDeHoy, fijarFrasesDeHoy, recomendar, marcarSabida, misFrases, frasesDeLaSemana, lunesDeHoy,
  paraRecomendar, loQueAprendo, loQueAprendeElOtro, cambiarLoQueAprendo, textoDe, significadoDe,
  puedeHablar, hablar, alLlegarVoces, LENGUAS, notaDe, aprendoPorLenguaMaterna,
} from '../frases.js';
import { TEMAS_FRASES } from '../frases-datos.js';
import { paraRepasar, apuntarRepaso, diasSiguiente, POR_TANDA } from '../repaso.js';
import {
  TEMAS, PALABRAS, elemento, vista, misPalabras, palabrasPropias, palabrasDeHoy, sacarPalabrasDeHoy, quedanPalabras,
  aprenderPalabra, marcarPalabra, anadirPalabra, borrarPalabra, buscarPalabras, lecciones, leccionHecha, siguienteLeccion, marcarLeccion,
} from '../vocabulario.js';
import { htmlPracticar, tocarPracticar, cerrarPractica, abrirConversacion, siguienteConversacion, tituloConversacion } from '../practica-vista.js';

const NOMBRE_LENGUA = { el: 'griego', es: 'español' };
const NOMBRE_TEMA = { dia: 'Día a día', carino: 'Cariñosas', familia: 'Familia y comidas', viajes: 'Viajes y salir' };
const TEMA_PALABRAS = {
  casa: ['🏠', () => t('La casa')], comida: ['🍅', () => t('La comida')], familia: ['👪', () => t('La familia')],
  cuerpo: ['🫀', () => t('Cuerpo y salud')], ciudad: ['🏙️', () => t('La ciudad')], viajes: ['✈️', () => t('De viaje')],
  tiempo: ['🕰️', () => t('El tiempo')], trabajo: ['💼', () => t('Trabajo y estudios')], sentimientos: ['💛', () => t('Sentimientos')],
  verbos: ['🏃', () => t('Verbos')], describir: ['🎨', () => t('Para describir')], naturaleza: ['🌿', () => t('Naturaleza')],
  ropa: ['👗', () => t('Ropa y compras')], numeros: ['🔢', () => t('Números y colores')], ocio: ['🎸', () => t('Ocio y fiestas')],
  expresiones: ['💬', () => t('Saludos y preguntas')],
  propias: ['✍️', () => t('Las mías')],
};
const VISTAS = { hoy: () => t('Hoy'), vocabulario: () => t('Vocabulario'), teoria: () => t('Teoría'), practicar: () => t('Practicar') };

// Se recuerdan mientras la app siga abierta.
let ver = 'hoy';
let tema = 'casa';
let busqueda = '';
let leccion = null;         // id de la lección abierta
let respuestas = {};        // { nº de pregunta: Set de opciones tocadas } de la lección abierta
let mensaje = null;         // { tipo, texto }
let eligiendoFrase = false; // abierta la lista para recomendarle una frase
let temaFrase = 'dia';
let repaso = null;          // { cola: [{ id, f, nivel }], vista, falladas: Set } mientras repasas

// Para el buscador de la app.
export function abrirPalabra(texto) { ver = 'vocabulario'; busqueda = texto.replace(/, -.*$/, ''); }
export function abrirLeccion(id) { ver = 'teoria'; leccion = id; respuestas = {}; }

const otro = () => esc(nombrePareja() || t('tu pareja'));

const botonEscuchar = (f, lengua, mini = false) => (puedeHablar(lengua)
  ? `<button class="${mini ? 'boton-icono boton-icono--visible' : 'boton boton--suave boton--mini'}" type="button" data-escuchar="${f.id}" data-lengua="${lengua}" aria-label="${t('Escuchar «{x}»', { x: esc(textoDe(f, lengua)) })}">🔊${mini ? '' : ` ${t('Escuchar')}`}</button>`
  : '');

// ---------- La frase del día ----------

// La frase en el idioma en que uso yo la app (para entender lo que aprende el otro).
function enMiIdioma(f) {
  const yo = idioma();
  return yo === 'en' ? f.en : yo === 'el' ? f.el : f.es;
}

function htmlMiFrase() {
  const lengua = loQueAprendo();
  const d = miFraseDeHoy();
  const titulo = t('Tu {lengua} de hoy', { lengua: t(NOMBRE_LENGUA[lengua]) });
  if (!d) {
    const semana = frasesDeLaSemana(yoSoy(), lunesDeHoy());
    return `
      <div class="frase-hoy">
        <p class="etiqueta-dia">${titulo}</p>
        <p class="frase-hoy__quien">${t('Hoy es domingo: no hay frase nueva. Repasa las de la semana y haz el examen en Juegos.')}</p>
        ${semana.length ? `<ul class="frases-lista">${semana.map((x) => filaFrase(x, lengua)).join('')}</ul>` : `<p class="vacio">${t('Esta semana aún no has tenido frases.')}</p>`}
      </div>`;
  }
  const quien = d.por === 'app' ? t('Te la propone la app:') : t('{nombre} te recomienda:', { nombre: otro() });
  return `
    <div class="frase-hoy">
      <p class="etiqueta-dia">${titulo}</p>
      <p class="frase-hoy__quien">${quien}</p>
      <p class="frase-hoy__texto" lang="${lengua}">${esc(textoDe(d.f, lengua))}</p>
      ${lengua === 'el' ? `<p class="frase-hoy__pron">${esc(d.f.pron)}</p>` : ''}
      <p class="frase-hoy__sentido">${esc(significadoDe(d.f, lengua))}</p>
      ${notaDe(d.f, lengua) ? `<p class="frase-hoy__nota">💡 ${esc(notaDe(d.f, lengua))}</p>` : ''}
      <div class="frase-hoy__botones">
        ${botonEscuchar(d.f, lengua)}
        <button class="boton ${d.sabida ? '' : 'boton--suave'} boton--mini" type="button" data-sabida="${hoyISO()}" aria-pressed="${!!d.sabida}">${d.sabida ? `✓ ${t('Ya me la sé')}` : t('Ya me la sé')}</button>
      </div>
    </div>`;
}

function htmlSuFrase() {
  const lengua = loQueAprendeElOtro();
  const d = suFraseDeHoy();
  const titulo = t('Lo que aprende {nombre} hoy', { nombre: otro() });
  if (!d) {
    return `
      <div class="frase-otro">
        <p class="etiqueta-dia">${titulo}</p>
        <p class="frase-hoy__quien">${t('El domingo descansa: repasa lo de la semana.')}</p>
      </div>`;
  }
  const traduccion = enMiIdioma(d.f) !== textoDe(d.f, lengua) ? `<p class="frase-hoy__sentido">${esc(enMiIdioma(d.f))}</p>` : '';
  const quien = d.por === yoSoy() ? t('Se la has recomendado tú.') : t('Se la propone la app. ¿Le recomiendas otra?');
  return `
    <div class="frase-otro">
      <p class="etiqueta-dia">${titulo}</p>
      <p class="frase-otro__texto" lang="${lengua}">${esc(textoDe(d.f, lengua))}</p>
      ${traduccion}
      <p class="frase-hoy__quien">${quien}${d.sabida ? ` · ✓ ${t('Ya se la sabe')}` : ''}</p>
      <button class="boton boton--suave boton--mini" type="button" data-elegir-frase aria-expanded="${eligiendoFrase}">${eligiendoFrase ? t('Cerrar la lista') : t('Elegir otra frase para {nombre}', { nombre: otro() })}</button>
    </div>`;
}

function htmlElegirFrase() {
  if (!eligiendoFrase || !suFraseDeHoy()) return '';
  const lengua = loQueAprendeElOtro();
  const actual = suFraseDeHoy()?.frase;
  const opciones = paraRecomendar(temaFrase).map((f) => `
    <li>
      <button class="frase-opcion" type="button" data-recomendar="${f.id}" aria-pressed="${f.id === actual}">
        <span lang="${lengua}">${esc(textoDe(f, lengua))}</span>
        ${enMiIdioma(f) !== textoDe(f, lengua) ? `<small>${esc(enMiIdioma(f))}</small>` : ''}
      </button>
    </li>`).join('');
  return `
    <div class="frases-elegir">
      <p class="frase-hoy__quien">${t('Elige la frase que quieres que aprenda hoy:')}</p>
      <div class="filtros" role="group" aria-label="${t('Temas')}">
        ${TEMAS_FRASES.map((tm) => `<button class="filtro" type="button" data-tema-frase="${tm}" aria-pressed="${tm === temaFrase}">${t(NOMBRE_TEMA[tm])}</button>`).join('')}
      </div>
      ${opciones ? `<ul class="frases-opciones">${opciones}</ul>` : `<p class="vacio">${t('Ya ha tenido todas las frases de este tema.')}</p>`}
    </div>`;
}

function filaFrase(x, lengua) {
  const nota = notaDe(x.f, lengua);
  return `
    <li class="frase-fila">
      <span class="frase-fila__texto"><strong lang="${lengua}">${esc(textoDe(x.f, lengua))}</strong>
        <small>${lengua === 'el' ? `${esc(x.f.pron)} · ` : ''}${esc(significadoDe(x.f, lengua))}</small>
        ${nota ? `<details class="frase-fila__nota"><summary>💡 ${t('Por qué se dice así')}</summary><p>${esc(nota)}</p></details>` : ''}</span>
      ${x.sabida ? `<span class="frase-fila__ok" title="${t('Ya me la sé')}">✓</span>` : ''}
      ${botonEscuchar(x.f, lengua, true)}
    </li>`;
}

function htmlFrases() {
  if (!hayNosotros()) return '';
  return `
    <section class="tarjeta tarjeta--frases" aria-labelledby="titulo-frases">
      <h2 class="tarjeta__titulo" id="titulo-frases">${t('Una frase al día')}</h2>
      <div class="frases">
        ${htmlMiFrase()}
        ${htmlSuFrase()}
      </div>
      ${htmlElegirFrase()}
    </section>`;
}

// ---------- Palabras ----------

function filaPalabra(f) {
  const lengua = loQueAprendo();
  const v = vista(f.id);
  const boton = !v
    ? `<button class="boton boton--suave boton--mini" type="button" data-aprender="${f.id}">${t('Aprender')}</button>`
    : `<button class="boton ${v.sabida ? '' : 'boton--suave'} boton--mini" type="button" data-palabra-sabida="${f.id}" aria-pressed="${!!v.sabida}" aria-label="${t('Ya me la sé')}: ${esc(textoDe(f, lengua))}">${v.sabida ? `✓ ${t('Sabida')}` : t('Ya me la sé')}</button>`;
  const pron = lengua === 'el' && f.pron ? `<i>${esc(f.pron)}</i> · ` : '';
  return `
    <li class="frase-fila">
      <span class="frase-fila__texto"><strong lang="${lengua}">${esc(textoDe(f, lengua))}</strong>
        <small>${pron}${esc(significadoDe(f, lengua))}</small></span>
      ${botonEscuchar(f, lengua, true)}
      ${boton}
      ${f.propia ? `<button class="boton-icono boton-icono--visible" type="button" data-borrar-palabra="${f.id}" aria-label="${t('Borrar «{x}»', { x: esc(textoDe(f, lengua)) })}">${icono('cerrar')}</button>` : ''}
    </li>`;
}

function htmlPalabrasHoy() {
  const hoy = palabrasDeHoy();
  let cuerpo;
  if (hoy) {
    cuerpo = `<ul class="frases-lista">${hoy.map(filaPalabra).join('')}</ul>
      <p class="nota-pie">${t('Mañana te las preguntaré en el repaso.')}</p>`;
  } else if (quedanPalabras()) {
    cuerpo = `<p class="texto-suave">${t('5 palabras nuevas al día. Mañana te las preguntaré en el repaso.')}</p>
      <button class="boton" type="button" data-sacar-palabras>${t('Ver mis 5 palabras')}</button>`;
  } else {
    cuerpo = `<p class="texto-suave">${t('¡Ya has visto todas las palabras! Puedes apuntar las tuyas en Vocabulario.')}</p>`;
  }
  return `
    <section class="tarjeta" aria-labelledby="titulo-palabras">
      <h2 class="tarjeta__titulo" id="titulo-palabras">${t('Palabras de hoy')}</h2>
      ${cuerpo}
    </section>`;
}

// ---------- Repaso ----------

function cuerpoRepaso() {
  const lengua = loQueAprendo();
  if (!repaso) {
    const n = paraRepasar().length;
    if (!n) return `<p class="texto-suave">${misPalabras().length + misFrases().length ? `✓ ${t('Hoy no te toca repasar nada.')}` : t('Aquí volverán tus frases y palabras justo antes de que se te olviden.')}</p>`;
    return `
      <p class="texto-suave">${tn(n, 'Te toca repasar {n} antes de que se te olvide.', 'Te toca repasar {n} antes de que se te olviden.')}</p>
      <button class="boton" type="button" data-repasar>${t('Repasar')}</button>`;
  }
  const x = repaso.cola[0];
  if (!x) {
    const quedan = paraRepasar().length;
    return `
      <div class="repaso" role="status">
        <p class="repaso__fin">🎉 ${t('¡Repaso hecho!')}</p>
        <p class="nota-pie">${repaso.falladas.size
          ? tn(repaso.falladas.size, '{n} vuelve mañana; lo demás, más adelante.', '{n} vuelven mañana; lo demás, más adelante.')
          : t('Te acordabas de todo. Volverá más adelante.')}</p>
        <div class="frase-hoy__botones">
          ${quedan ? `<button class="boton boton--mini" type="button" data-repasar>${tn(quedan, 'Seguir con {n} más', 'Seguir con {n} más')}</button>` : ''}
          <button class="boton boton--suave boton--mini" type="button" data-repaso-cerrar>${t('Cerrar')}</button>
        </div>
      </div>`;
  }
  const vuelve = (como) => tn(diasSiguiente(x.nivel, como), 'en {n} día', 'en {n} días');
  const boton = (como, texto) => `<button class="boton boton--suave repaso__boton" type="button" data-repaso="${como}">${texto}${repaso.falladas.has(x.id) ? '' : `<small>${vuelve(como)}</small>`}</button>`;
  return `
    <div class="repaso">
      <div class="repaso__cabeza">
        <span class="etiqueta-dia">${t('Quedan {n}', { n: repaso.cola.length })}</span>
        <button class="boton-icono boton-icono--visible" type="button" data-repaso-cerrar aria-label="${t('Dejar el repaso')}">✕</button>
      </div>
      <p class="frase-hoy__texto" lang="${lengua}">${esc(textoDe(x.f, lengua))}</p>
      ${lengua === 'el' && x.f.pron ? `<p class="frase-hoy__pron">${esc(x.f.pron)}</p>` : ''}
      ${repaso.vista ? `
        <p class="frase-hoy__sentido repaso__sentido" tabindex="-1">${esc(significadoDe(x.f, lengua))}</p>
        ${notaDe(x.f, lengua) ? `<p class="frase-hoy__nota">💡 ${esc(notaDe(x.f, lengua))}</p>` : ''}
        <p class="nota-pie">${t('¿Te acordabas?')}</p>
        <div class="repaso__botones">${boton('no', t('No'))}${boton('casi', t('Me ha costado'))}${boton('si', t('Sí'))}</div>`
      : `<p class="nota-pie">${t('¿Qué significa? Piénsalo y luego míralo.')}</p>
        <div class="frase-hoy__botones">
          <button class="boton" type="button" data-repaso-ver>${t('Ver el significado')}</button>
          ${botonEscuchar(x.f, lengua)}
        </div>`}
    </div>`;
}

const htmlRepaso = () => `
  <section class="tarjeta" aria-labelledby="titulo-repaso">
    <h2 class="tarjeta__titulo" id="titulo-repaso">${t('Repaso')}</h2>
    ${cuerpoRepaso()}
  </section>`;

// ---------- Hoy ----------

// Los textos de las lecciones vienen en uno o dos idiomas: el de la app o, si no está, otro.
const enMio = (x) => x[idioma()] || x.en || x.es;

function htmlAjuste() {
  const lengua = loQueAprendo();
  const elegir = aprendoPorLenguaMaterna()
    ? `<span>${t('Aprendes {lengua}, la lengua materna de {nombre}.', { lengua: t(NOMBRE_LENGUA[lengua]), nombre: otro() })}</span>`
    : `<span>${t('Estoy aprendiendo:')}</span>
      ${LENGUAS.map((l) => `<button class="filtro" type="button" data-aprendo="${l}" aria-pressed="${l === lengua}">${t(NOMBRE_LENGUA[l])}</button>`).join('')}`;
  return `
    <div class="frases-ajuste">
      ${elegir}
      ${lengua === 'el' ? `<small>${t('Cómo leer la pronunciación: th suena como la z de «zapato», d como la d suave de «cada», j como una j suave, z como una s zumbona y la tilde marca el acento.')}</small>` : ''}
    </div>`;
}

function htmlHoy() {
  const l = siguienteLeccion();
  const c = siguienteConversacion();
  return `
    ${htmlFrases()}
    <div class="idiomas-hoy">
      ${htmlPalabrasHoy()}
      <div class="idiomas-hoy__lado">
        ${htmlRepaso()}
        ${l ? `
        <button class="toca toca--boton" type="button" data-leccion="${l.id}">
          <span class="toca__emoji" aria-hidden="true">📖</span>
          <span class="toca__textos"><span class="toca__que">${t('Siguiente lección')}</span><strong>${esc(enMio(l.titulo))}</strong></span>
          <span class="toca__estado">${icono('flecha')}</span>
        </button>` : ''}
        ${c ? `
        <button class="toca toca--boton" type="button" data-charla-de-hoy="${c.id}">
          <span class="toca__emoji" aria-hidden="true">${c.emoji}</span>
          <span class="toca__textos"><span class="toca__que">${t('Una conversación')}</span><strong>${esc(tituloConversacion(c))}</strong></span>
          <span class="toca__estado">${icono('flecha')}</span>
        </button>` : ''}
      </div>
    </div>
    ${htmlAjuste()}`;
}

// ---------- Vocabulario ----------

function htmlListaPalabras() {
  const lista = busqueda.trim() ? buscarPalabras(busqueda) : tema === 'propias' ? palabrasPropias() : PALABRAS.filter((p) => p.tema === tema);
  if (lista.length) return `<ul class="frases-lista palabras">${lista.map(filaPalabra).join('')}</ul>`;
  return `<p class="vacio">${busqueda.trim() ? t('No está en el archivo. Puedes apuntarla abajo.') : t('Aún no has apuntado ninguna palabra tuya.')}</p>`;
}

function htmlVocabulario() {
  const lengua = loQueAprendo();
  const mias = misPalabras();
  const delArchivo = mias.filter((x) => !x.f.propia).length;
  const sabidas = mias.filter((x) => x.sabida).length;
  const frases = misFrases();
  const pastilla = (id) => {
    const lista = id === 'propias' ? palabrasPropias() : PALABRAS.filter((p) => p.tema === id);
    const [emoji, nombre] = TEMA_PALABRAS[id];
    const n = lista.filter((p) => vista(p.id)).length;
    return `<button class="filtro" type="button" data-tema-palabra="${id}" aria-pressed="${!busqueda.trim() && id === tema}">${emoji} ${nombre()} <small>${id === 'propias' ? n : `${n}/${lista.length}`}</small></button>`;
  };
  return `
    <section class="tarjeta" aria-labelledby="titulo-vocabulario">
      <h2 class="tarjeta__titulo" id="titulo-vocabulario">${t('Mi vocabulario')}</h2>
      <p class="texto-suave">${t('Has visto {n} de {m} palabras', { n: delArchivo, m: PALABRAS.length })}${sabidas ? ` · ✓ ${tn(sabidas, 'te sabes {n}', 'te sabes {n}')}` : ''}</p>
      <div class="barra" aria-hidden="true"><span class="barra__relleno" style="width: ${(delArchivo / PALABRAS.length) * 100}%; background: var(--granate)"></span></div>
      <input class="campo palabras__buscar" type="search" data-buscar-palabra value="${esc(busqueda)}" placeholder="${t('Buscar en español, griego o inglés')}" aria-label="${t('Buscar una palabra')}">
      <div class="filtros" role="group" aria-label="${t('Temas')}">${[...TEMAS, 'propias'].map(pastilla).join('')}</div>
      <div data-lista-palabras>${htmlListaPalabras()}</div>
    </section>
    <section class="tarjeta" aria-labelledby="titulo-apuntar-palabra">
      <h2 class="tarjeta__titulo" id="titulo-apuntar-palabra">${t('Apuntar una palabra mía')}</h2>
      <form class="palabra-form" data-accion="palabra">
        <input class="campo" name="texto" maxlength="80" required autocomplete="off" lang="${lengua}" placeholder="${t('En {lengua}', { lengua: t(NOMBRE_LENGUA[lengua]) })}" aria-label="${t('En {lengua}', { lengua: t(NOMBRE_LENGUA[lengua]) })}">
        <input class="campo" name="sentido" maxlength="80" required autocomplete="off" placeholder="${t('Qué significa')}" aria-label="${t('Qué significa')}">
        ${lengua === 'el' ? `<input class="campo" name="pron" maxlength="80" autocomplete="off" placeholder="${t('Cómo suena (opcional)')}" aria-label="${t('Cómo suena (opcional)')}">` : ''}
        <button class="boton" type="submit">${icono('mas')} ${t('Apuntar')}</button>
      </form>
    </section>
    ${frases.length ? `
    <details class="tarjeta plegable">
      <summary><h2 class="tarjeta__titulo">${t('Mis frases')} <small>${frases.length}</small></h2></summary>
      <ul class="frases-lista">${frases.map((x) => filaFrase(x, lengua)).join('')}</ul>
    </details>` : ''}`;
}

// ---------- Teoría ----------

// Texto de una lección: escapado y con **negrita**.
const rico = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const esGriego = (s) => /[\u0370-\u03ff\u1f00-\u1fff]/.test(s);

// Las opciones de una pregunta, siempre en el mismo orden barajado: [{ texto, buena }]
function opciones(l, k) {
  const r = azar(`leccion-${l.id}-${k}`);
  return l.preguntas[k].slice(1).map((texto, i) => ({ texto, buena: i === 0, x: r() })).sort((a, b) => a.x - b.x);
}
const acertada = (l, k) => opciones(l, k).some((o, i) => o.buena && respuestas[k]?.has(i));

function htmlLeccion(l) {
  const lengua = loQueAprendo();
  const lista = lecciones();
  const n = lista.indexOf(l);
  const siguiente = lista[n + 1];
  const hecha = leccionHecha(l.id);
  const parrafos = l.texto[idioma()] || l.texto.en || l.texto.es;
  const sinTraducir = !l.texto[idioma()] && !l.texto.en;
  const tabla = l.tabla.length ? `
    <div class="leccion__tabla"><table>${l.tabla.map((fila) => `<tr>${fila.map((c) => `<td${esGriego(c) ? ' lang="el"' : ''}>${rico(c)}</td>`).join('')}</tr>`).join('')}</table></div>` : '';
  const ejemplos = l.ejemplos.map((e) => {
    const [texto, segundo, tercero] = e;
    const sentido = lengua === 'el' ? tercero : (idioma() === 'en' ? tercero : segundo);
    return `
      <li class="frase-fila">
        <span class="frase-fila__texto"><strong lang="${lengua}">${esc(texto)}</strong>
          <small>${lengua === 'el' ? `<i>${esc(segundo)}</i> · ` : ''}${esc(sentido)}</small></span>
        ${puedeHablar(lengua) ? `<button class="boton-icono boton-icono--visible" type="button" data-leer="${esc(texto)}" aria-label="${t('Escuchar «{x}»', { x: esc(texto) })}">🔊</button>` : ''}
      </li>`;
  }).join('');
  const preguntas = l.preguntas.map((p, k) => {
    const lista2 = opciones(l, k);
    const bien = acertada(l, k);
    return `
      <li class="leccion__pregunta">
        <p>${rico(p[0])}</p>
        <div class="leccion__opciones">
          ${lista2.map((o, i) => {
            const tocada = respuestas[k]?.has(i);
            const clase = tocada ? (o.buena ? ' leccion__opcion--bien' : ' leccion__opcion--mal') : '';
            return `<button class="leccion__opcion${clase}" type="button" data-pregunta="${k}" data-opcion="${i}" ${bien || tocada ? 'disabled' : ''}>${tocada ? (o.buena ? '✓ ' : '✕ ') : ''}${esc(o.texto)}</button>`;
          }).join('')}
        </div>
      </li>`;
  }).join('');
  return `
    <button class="boton boton--suave boton--mini enlace-volver" type="button" data-lecciones>← ${t('Todas las lecciones')}</button>
    <section class="tarjeta leccion" aria-labelledby="titulo-leccion">
      <p class="etiqueta-dia">${t('Lección {n} de {m}', { n: n + 1, m: lista.length })}${hecha ? ` · ✓ ${t('Hecha')}` : ''}</p>
      <h2 class="leccion__titulo" id="titulo-leccion" tabindex="-1">${esc(enMio(l.titulo))}</h2>
      ${sinTraducir ? `<p class="nota-pie">${t('Esta lección solo está explicada en español.')}</p>` : ''}
      ${parrafos.map((x) => `<p>${rico(x)}</p>`).join('')}
      ${tabla}
      <h3 class="leccion__sub">${t('Ejemplos')}</h3>
      <ul class="frases-lista">${ejemplos}</ul>
      <h3 class="leccion__sub">${t('Pruébalo')}</h3>
      <ol class="leccion__preguntas">${preguntas}</ol>
      ${hecha ? `
      <div class="leccion__fin" role="status">
        <p>✓ ${t('Lección hecha. Puedes volver a ella cuando quieras.')}</p>
        ${siguiente ? `<button class="boton" type="button" data-leccion="${siguiente.id}">${t('Siguiente')}: ${esc(enMio(siguiente.titulo))}</button>` : ''}
      </div>` : ''}
    </section>`;
}

function htmlTeoria() {
  const lista = lecciones();
  const abierta = lista.find((l) => l.id === leccion);
  if (abierta) return htmlLeccion(abierta);
  const hechas = lista.filter((l) => leccionHecha(l.id)).length;
  const toca = siguienteLeccion()?.id;
  return `
    <section class="tarjeta" aria-labelledby="titulo-teoria">
      <h2 class="tarjeta__titulo" id="titulo-teoria">${t('Teoría, paso a paso')}</h2>
      <p class="texto-suave">${t('Lecciones cortas, de lo más fácil a lo más difícil. Llevas {n} de {m}.', { n: hechas, m: lista.length })}</p>
      <div class="barra" aria-hidden="true"><span class="barra__relleno" style="width: ${(hechas / lista.length) * 100}%; background: var(--granate)"></span></div>
      <ol class="lecciones">
        ${lista.map((l, i) => `
        <li><button class="leccion-fila${l.id === toca ? ' leccion-fila--toca' : ''}" type="button" data-leccion="${l.id}">
          <span class="leccion-fila__n${leccionHecha(l.id) ? ' leccion-fila__n--hecha' : ''}">${leccionHecha(l.id) ? '✓' : i + 1}</span>
          <span class="leccion-fila__titulo">${esc(enMio(l.titulo))}</span>
          ${l.id === toca ? `<span class="leccion-fila__toca">${t('Te toca')}</span>` : ''}
        </button></li>`).join('')}
      </ol>
    </section>`;
}

// ---------- La sección ----------

function html() {
  const cuerpo = ver === 'vocabulario' ? htmlVocabulario() : ver === 'teoria' ? htmlTeoria() : ver === 'practicar' ? htmlPracticar() : htmlHoy();
  return `
    ${cabecera({ etiqueta: 'Idiomas', titulo: 'Un poco más, *cada día*' })}
    <div class="agenda-vistas idiomas-vistas" role="group" aria-label="${t('Idiomas')}">
      ${Object.entries(VISTAS).map(([id, nombre]) => `<button class="agenda-vista" type="button" data-ver="${id}" aria-pressed="${ver === id}">${nombre()}</button>`).join('')}
    </div>
    ${mensaje ? `<p class="aviso aviso--${mensaje.tipo}" role="status">${esc(mensaje.texto)}</p>` : ''}
    ${cuerpo}`;
}

const ERRORES = {
  'sin-nube': 'Para guardar esto hace falta estar conectada a tu cuenta y a internet.',
  error: 'No se ha podido guardar. Revisa tu internet e inténtalo de nuevo.',
};

export default {
  render(lienzo) {
    mensaje = null;
    repaso = null;
    cerrarPractica();

    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };
    const resultado = (error, ok, enfocar) => {
      mensaje = error ? { tipo: 'error', texto: t(ERRORES[error] || ERRORES.error) } : (ok ? { tipo: 'ok', texto: ok } : null);
      pintar(enfocar);
    };
    const arriba = () => window.scrollTo({ top: 0 });

    // Lo que llega de la nube se pinta al momento, salvo si estás escribiendo.
    const repintar = () => {
      if (!lienzo.isConnected) { dejar1(); dejar2(); return; }
      fijarFrasesDeHoy();
      if (lienzo.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return;
      pintar();
    };
    const dejar1 = alCambiarNosotros(repintar);
    const dejar2 = alLlegarVoces(repintar);
    fijarFrasesDeHoy();

    lienzo.addEventListener('click', async (e) => {
      const b = (sel) => e.target.closest(sel);
      if (ver === 'practicar' && tocarPracticar(e, (foco) => { if (lienzo.isConnected) pintar(foco); })) return;
      if (b('[data-charla-de-hoy]')) {
        ver = 'practicar';
        abrirConversacion(b('[data-charla-de-hoy]').dataset.charlaDeHoy);
        pintar('#titulo-charla'); arriba();
      } else if (b('[data-ver]')) {
        ver = b('[data-ver]').dataset.ver;
        cerrarPractica();
        leccion = null; mensaje = null; repaso = null; busqueda = '';
        pintar(`[data-ver="${ver}"]`);
      } else if (b('[data-escuchar]')) {
        const x = b('[data-escuchar]').dataset;
        const f = elemento(x.escuchar);
        if (f) hablar(textoDe(f, x.lengua), x.lengua);
      } else if (b('[data-leer]')) {
        hablar(b('[data-leer]').dataset.leer, loQueAprendo());

      // Palabras
      } else if (b('[data-sacar-palabras]')) {
        sacarPalabrasDeHoy();
        pintar('[data-palabra-sabida]');
      } else if (b('[data-aprender]')) {
        const id = b('[data-aprender]').dataset.aprender;
        aprenderPalabra(id);
        pintar(`[data-palabra-sabida="${id}"]`);
      } else if (b('[data-palabra-sabida]')) {
        const x = b('[data-palabra-sabida]');
        const id = x.dataset.palabraSabida;
        marcarPalabra(id, x.getAttribute('aria-pressed') !== 'true');
        pintar(`[data-palabra-sabida="${id}"]`);
      } else if (b('[data-borrar-palabra]')) {
        const id = b('[data-borrar-palabra]').dataset.borrarPalabra;
        if (!confirm(t('¿Borrar «{x}» de tu vocabulario?', { x: textoDe(elemento(id), loQueAprendo()) }))) return;
        borrarPalabra(id);
        pintar('[data-tema-palabra="propias"]');
      } else if (b('[data-tema-palabra]')) {
        tema = b('[data-tema-palabra]').dataset.temaPalabra;
        busqueda = '';
        pintar(`[data-tema-palabra="${tema}"]`);

      // Repaso
      } else if (b('[data-repasar]')) {
        repaso = { cola: paraRepasar().slice(0, POR_TANDA), vista: false, falladas: new Set() };
        pintar('[data-repaso-ver]');
      } else if (b('[data-repaso-ver]')) {
        repaso.vista = true;
        pintar('.repaso__sentido');
      } else if (b('[data-repaso]')) {
        const como = b('[data-repaso]').dataset.repaso;
        const x = repaso.cola.shift();
        // Lo que falla vuelve al final de la tanda; ya está apuntado para mañana y no cambia.
        if (!repaso.falladas.has(x.id)) {
          apuntarRepaso(x.id, x.nivel, como);
          if (como === 'no') repaso.falladas.add(x.id);
        }
        if (como === 'no') repaso.cola.push(x);
        repaso.vista = false;
        pintar(repaso.cola.length ? '[data-repaso-ver]' : '[data-repasar], [data-repaso-cerrar]');
      } else if (b('[data-repaso-cerrar]')) {
        repaso = null;
        pintar('[data-repasar]');

      // Teoría
      } else if (b('[data-lecciones]')) {
        const antes = leccion;
        leccion = null;
        pintar(`[data-leccion="${antes}"]`);
      } else if (b('[data-leccion]')) {
        abrirLeccion(b('[data-leccion]').dataset.leccion);
        pintar('#titulo-leccion');
        arriba();
      } else if (b('[data-opcion]')) {
        const k = Number(b('[data-opcion]').dataset.pregunta);
        (respuestas[k] ||= new Set()).add(Number(b('[data-opcion]').dataset.opcion));
        const l = lecciones().find((x) => x.id === leccion);
        if (l.preguntas.every((_, i) => acertada(l, i)) && !leccionHecha(l.id)) marcarLeccion(l.id);
        pintar(`[data-pregunta="${acertada(l, k) ? k + 1 : k}"]:not([disabled]), .leccion__fin .boton`);

      // Frases
      } else if (b('[data-sabida]')) {
        const ya = b('[data-sabida]').getAttribute('aria-pressed') === 'true';
        const error = await marcarSabida(b('[data-sabida]').dataset.sabida, !ya);
        if (error) resultado(error); else pintar('[data-sabida]');
      } else if (b('[data-elegir-frase]')) {
        eligiendoFrase = !eligiendoFrase;
        pintar('[data-elegir-frase]');
      } else if (b('[data-tema-frase]')) {
        temaFrase = b('[data-tema-frase]').dataset.temaFrase;
        pintar(`[data-tema-frase="${temaFrase}"]`);
      } else if (b('[data-recomendar]')) {
        const error = await recomendar(b('[data-recomendar]').dataset.recomendar);
        if (!error) eligiendoFrase = false;
        resultado(error, t('¡Hecho! {nombre} verá tu frase en su app.', { nombre: nombrePareja() || t('tu pareja') }), '[data-elegir-frase]');
      } else if (b('[data-aprendo]')) {
        const error = await cambiarLoQueAprendo(b('[data-aprendo]').dataset.aprendo);
        if (!error) { repaso = null; await fijarFrasesDeHoy(); }
        resultado(error, null, `[data-aprendo="${loQueAprendo()}"]`);
      }
    });

    // El buscador solo redibuja la lista, para no perder el cursor.
    lienzo.addEventListener('input', (e) => {
      if (!e.target.matches('[data-buscar-palabra]')) return;
      busqueda = e.target.value;
      lienzo.querySelector('[data-lista-palabras]').innerHTML = htmlListaPalabras();
      lienzo.querySelectorAll('[data-tema-palabra]').forEach((x) => x.setAttribute('aria-pressed', !busqueda.trim() && x.dataset.temaPalabra === tema));
    });

    lienzo.addEventListener('submit', (e) => {
      if (e.target.dataset.accion !== 'palabra') return;
      e.preventDefault();
      const f = e.target;
      const texto = f.texto.value.trim();
      const sentido = f.sentido.value.trim();
      if (!texto || !sentido) return;
      anadirPalabra({ texto, sentido, pron: f.pron?.value.trim() || '' });
      tema = 'propias'; busqueda = '';
      resultado(null, t('«{x}» apuntada. Mañana sale en tu repaso.', { x: texto }), '.palabra-form [name="texto"]');
    });

    pintar();
  },
};
