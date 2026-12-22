// BUSCADOR · busca en toda la app: tareas, objetivos (con hitos y pasos), hábitos, rutinas, notas,
// listas, gastos, eventos, planes juntos y fechas especiales. Al tocar un resultado, lleva a su sitio.
// abrirBuscar() lo abre (botón en la barra lateral y en la del móvil; Ctrl+K o «/»).

import { esc } from './ui.js';
import { datos } from './store.js';
import { t, idioma } from './i18n.js';
import { hoyISO, desdeISO, fechaCorta } from './fechas.js';
import { anioDe } from './anio.js';
import { todasLasNotas } from './notas.js';
import { LISTAS, elementos } from './listas.js';
import { hayNosotros, todosLosPlanes, todasLasFechas } from './nosotros.js';
import { categoria, euros } from './dinero.js';
import { PALABRAS, palabrasPropias, lecciones } from './vocabulario.js';
import { textoDe, significadoDe, loQueAprendo } from './frases.js';

const enIdioma = (x) => x[idioma()] || x.en || x.es;
let dialogo = null;
let texto = '';

// Sin tildes ni mayúsculas, para comparar.
const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const diaTexto = (iso) => (iso === hoyISO() ? t('Hoy') : fechaCorta(desdeISO(iso)) + (iso.slice(0, 4) !== hoyISO().slice(0, 4) ? ` ${iso.slice(0, 4)}` : ''));

// Todo lo que se puede encontrar: { grupo, texto, detalle, ir: () => hash }
function todo() {
  const d = datos();
  const r = [];
  const hoy = hoyISO();
  // Lleva a su día y, encima, abre su ficha.
  const irDia = (iso, clave) => async () => {
    (await import('./secciones/planner.js')).abrirDia(iso);
    const { abrirFicha } = await import('./ficha.js');
    setTimeout(() => abrirFicha(clave), 150);
    return '#/planner';
  };

  Object.entries(d.tareas || {}).forEach(([iso, lista]) => lista.forEach((x) => {
    r.push({ grupo: 'tareas', texto: x.texto, detalle: `${diaTexto(iso)}${x.hora ? ` · ${x.hora}` : ''}${x.hecha ? ' · ✓' : ''}`, orden: Math.abs(desdeISO(iso) - desdeISO(hoy)), ir: irDia(iso, `t:${x.id}`), extra: [x.nota, ...(x.pasos || []).map((p) => p.texto)].join(' ') });
  }));
  (d.sinDia || []).forEach((x) => r.push({ grupo: 'tareas', texto: x.texto, detalle: x.algunDia ? t('Algún día') : t('Sin día'), orden: 0, ir: irDia(hoy, `s:${x.id}`), extra: x.nota }));
  (d.horario?.puntuales || []).forEach((x) => r.push({ grupo: 'tareas', texto: x.nombre, detalle: `📅 ${diaTexto(x.fecha)} · ${x.inicio}`, orden: Math.abs(desdeISO(x.fecha) - desdeISO(hoy)), ir: irDia(x.fecha, `c:${x.id}`), extra: x.nota }));

  d.objetivos.forEach((o) => {
    const ir = async () => { (await import('./secciones/objetivos.js')).abrirObjetivo(o.id, anioDe(o)); return '#/objetivos'; };
    r.push({ grupo: 'objetivos', texto: o.titulo, detalle: String(anioDe(o)), ir, extra: [o.porque, o.vision].join(' ') });
    (o.hitos || []).forEach((h) => r.push({ grupo: 'objetivos', texto: h.texto, detalle: `◎ ${o.titulo}`, ir }));
    (o.pasos || []).forEach((p) => r.push({ grupo: 'objetivos', texto: p.texto, detalle: `◎ ${o.titulo}`, ir }));
  });

  d.habitos.forEach((h) => r.push({ grupo: 'habitos', texto: h.nombre, detalle: t('Hábito'), ir: () => '#/habitos' }));
  (d.rutinas || []).forEach((x) => r.push({ grupo: 'habitos', texto: `${x.emoji || ''} ${x.nombre}`.trim(), detalle: t('Rutina'), ir: () => '#/habitos', extra: x.pasos.map((p) => p.texto).join(' ') }));

  todasLasNotas(d).forEach((n) => r.push({ grupo: 'notas', texto: n.texto, detalle: n.compartida ? `♥ ${t('compartida')}` : t('Nota'), ir: () => '#/inicio' }));

  LISTAS.forEach((l) => elementos(l.id, d).forEach((e) => {
    const ir = async () => { (await import('./secciones/listas.js')).abrirLista(l.id); return '#/listas'; };
    r.push({ grupo: 'listas', texto: e.texto, detalle: `${l.emoji} ${l.nombre}${e.hecho ? ' · ✓' : ''}`, ir, extra: e.nota });
  }));

  const din = d.dinero || {};
  (din.gastos || []).filter((g) => g.nota).forEach((g) => r.push({ grupo: 'dinero', texto: g.nota, detalle: `${categoria(g.categoria).emoji} ${euros(g.importe)} · ${diaTexto(g.fecha)}`, orden: Math.abs(desdeISO(g.fecha) - desdeISO(hoy)), ir: () => '#/dinero' }));
  (din.fijos || []).forEach((f) => r.push({ grupo: 'dinero', texto: f.nombre, detalle: `🔁 ${euros(f.importe)}`, ir: () => '#/dinero' }));
  (din.huchas || []).forEach((h) => r.push({ grupo: 'dinero', texto: h.nombre, detalle: t('Hucha'), ir: () => '#/dinero' }));

  if (hayNosotros()) {
    todosLosPlanes().forEach((p) => r.push({ grupo: 'nosotros', texto: p.titulo, detalle: `♥ ${diaTexto(p.fecha)} · ${p.inicio}`, orden: Math.abs(desdeISO(p.fecha) - desdeISO(hoy)), ir: () => '#/nosotros', extra: p.nota }));
    todasLasFechas().forEach((f) => r.push({ grupo: 'nosotros', texto: f.titulo, detalle: `⭐ ${fechaCorta(desdeISO(f.fecha))}`, ir: () => '#/nosotros' }));
  }

  const lengua = loQueAprendo();
  [...palabrasPropias(), ...PALABRAS].forEach((p) => {
    const ir = async () => { (await import('./secciones/idiomas.js')).abrirPalabra(textoDe(p, lengua)); return '#/idiomas'; };
    r.push({ grupo: 'idiomas', texto: textoDe(p, lengua), detalle: significadoDe(p, lengua), ir, extra: `${p.es} ${p.el} ${p.pron} ${p.en}` });
  });
  lecciones().forEach((l) => {
    const ir = async () => { (await import('./secciones/idiomas.js')).abrirLeccion(l.id); return '#/idiomas'; };
    r.push({ grupo: 'idiomas', texto: enIdioma(l.titulo), detalle: t('Lección'), ir });
  });
  return r;
}

const GRUPOS = {
  get tareas() { return t('Tareas y eventos'); },
  get objetivos() { return t('Objetivos'); },
  get habitos() { return t('Hábitos y rutinas'); },
  get notas() { return t('Notas'); },
  get listas() { return t('Listas'); },
  get dinero() { return t('Dinero'); },
  get nosotros() { return t('Nosotros'); },
  get idiomas() { return t('Idiomas'); },
};
const MAX_POR_GRUPO = 8;

let encontrados = [];

function resultados() {
  const q = plano(texto).trim();
  if (q.length < 2) return `<p class="nota-pie buscar__ayuda">${t('Escribe al menos dos letras. Busca en tareas, objetivos, hábitos, notas, listas, gastos y planes.')}</p>`;
  const palabras = q.split(/\s+/);
  const vale = (x) => { const s = plano(`${x.texto} ${x.detalle} ${x.extra || ''}`); return palabras.every((p) => s.includes(p)); };
  encontrados = [];
  const porGrupo = {};
  todo().filter(vale).forEach((x) => (porGrupo[x.grupo] ||= []).push(x));
  const html = Object.keys(GRUPOS).filter((g) => porGrupo[g]).map((g) => {
    const lista = porGrupo[g].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    const mas = lista.length - MAX_POR_GRUPO;
    return `
      <li class="buscar__grupo">
        <p class="buscar__titulo">${GRUPOS[g]}</p>
        <ul>${lista.slice(0, MAX_POR_GRUPO).map((x) => {
          encontrados.push(x);
          return `<li><button class="buscar__item" type="button" data-resultado="${encontrados.length - 1}">
            <span class="buscar__texto">${resaltar(x.texto, palabras)}</span>
            <span class="buscar__detalle">${esc(x.detalle)}</span>
          </button></li>`;
        }).join('')}</ul>
        ${mas > 0 ? `<p class="nota-pie">${t('y {n} más: afina la búsqueda', { n: mas })}</p>` : ''}
      </li>`;
  }).join('');
  return html ? `<ul class="buscar__grupos">${html}</ul>` : `<p class="vacio">${t('No he encontrado nada con «{x}».', { x: esc(texto.trim()) })}</p>`;
}

// Pone en negrita lo que coincide (sin tildes), sin romper el texto escapado.
function resaltar(original, palabras) {
  const s = String(original || '');
  const p = plano(s);
  const marcas = new Array(s.length).fill(false);
  palabras.forEach((w) => { let i = p.indexOf(w); while (w && i >= 0) { for (let k = i; k < i + w.length; k += 1) marcas[k] = true; i = p.indexOf(w, i + w.length); } });
  // plano() conserva la longitud letra a letra salvo con letras compuestas raras: si no cuadra, sin resaltar.
  if (p.length !== s.length) return esc(s);
  let out = '';
  let dentro = false;
  for (let k = 0; k < s.length; k += 1) {
    if (marcas[k] !== dentro) { out += marcas[k] ? '<mark>' : '</mark>'; dentro = marcas[k]; }
    out += esc(s[k]);
  }
  return out + (dentro ? '</mark>' : '');
}

function pintarResultados() {
  dialogo.querySelector('.buscar__resultados').innerHTML = resultados();
}

function crear() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'buscar';
  document.body.append(dialogo);
  dialogo.addEventListener('input', (e) => {
    if (e.target.name !== 'q') return;
    texto = e.target.value;
    pintarResultados();
  });
  dialogo.addEventListener('keydown', (e) => {
    // Flechas para moverse por los resultados; Enter abre el primero desde la caja.
    const items = [...dialogo.querySelectorAll('.buscar__item')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0])?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (i <= 0 ? dialogo.querySelector('[name="q"]') : items[i - 1]).focus(); }
    else if (e.key === 'Enter' && e.target.name === 'q') { e.preventDefault(); items[0]?.click(); }
  });
  dialogo.addEventListener('click', async (e) => {
    if (e.target === dialogo || e.target.closest('[data-buscar-cerrar]')) { dialogo.close(); return; }
    const b = e.target.closest('[data-resultado]');
    if (!b) return;
    const x = encontrados[Number(b.dataset.resultado)];
    const hash = await x.ir();
    dialogo.close();
    if (location.hash === hash) window.dispatchEvent(new CustomEvent('agenda-cambiada'));
    else location.hash = hash;
  });
}

export function abrirBuscar() {
  if (!dialogo) crear();
  dialogo.setAttribute('aria-label', t('Buscar'));
  dialogo.innerHTML = `
    <div class="buscar__cabeza">
      <input class="campo buscar__campo" name="q" type="search" autocomplete="off" enterkeyhint="search"
        placeholder="${t('Buscar en toda la app…')}" aria-label="${t('Buscar en toda la app')}" value="${esc(texto)}">
      <button class="boton-icono boton-icono--visible" type="button" data-buscar-cerrar aria-label="${t('Cerrar')}">✕</button>
    </div>
    <div class="buscar__resultados" aria-live="polite">${resultados()}</div>`;
  if (!dialogo.open) dialogo.showModal();
  const campo = dialogo.querySelector('[name="q"]');
  campo.focus();
  campo.select();
}
