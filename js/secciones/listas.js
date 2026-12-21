// LISTAS · la compra, pelis y series (con «¿Qué vemos?»), sitios a los que ir e ideas de regalo.
// Con pareja, todas menos los regalos las veis y las tacháis los dos.

import { cabecera, esc } from '../ui.js';
import { icono } from '../iconos.js';
import { alCambiar } from '../store.js';
import { t, tn } from '../i18n.js';
import { hayNosotros, alCambiarNosotros } from '../nosotros.js';
import { nombrePareja } from '../pareja.js';
import {
  LISTAS, lista, vaCompartida, elementos, crearElemento, cambiarElemento, borrarElemento, borrarHechos,
  TONOS, peli, tituloPeli, deQueVa, recomendadas,
} from '../listas.js';

// Se recuerdan mientras la app siga abierta.
let elegida = 'compra';
let filtros = { tipo: '', tono: '', lengua: '' };
let salto = 0;
let error = '';

// Para el buscador: abre esa lista.
export function abrirLista(id) { elegida = id; }

const errorDe = (e) => (e === 'sin-nube' ? t('Para las listas compartidas hace falta conexión.') : e ? t('No se ha podido guardar. Prueba otra vez.') : '');

const BANDERA = { es: '🇪🇸', el: '🇬🇷' };

// Textos de «hecho» según la lista.
const HECHO = {
  compra: { get marcar() { return t('En el carro'); }, get grupo() { return t('Ya en el carro'); }, get borrar() { return t('Quitar lo del carro'); } },
  pelis: { get marcar() { return t('Vista'); }, get grupo() { return t('Ya vistas'); }, get borrar() { return t('Borrar las vistas'); } },
  sitios: { get marcar() { return t('Ido'); }, get grupo() { return t('Ya fuimos'); }, get borrar() { return t('Borrar los visitados'); } },
  regalos: { get marcar() { return t('Regalado'); }, get grupo() { return t('Ya regalados'); }, get borrar() { return t('Borrar los regalados'); } },
};

function pastillas() {
  return `
    <div class="filtros listas__pastillas" role="group" aria-label="${t('Elige una lista')}">
      ${LISTAS.map((l) => {
        const n = elementos(l.id).filter((e) => !e.hecho).length;
        return `<button class="filtro" type="button" data-lista="${l.id}" aria-pressed="${elegida === l.id}">${l.emoji} ${l.nombre}${n ? ` <span class="listas__n">${n}</span>` : ''}</button>`;
      }).join('')}
    </div>`;
}

function fila(e) {
  const p = e.ref ? peli(e.ref) : null;
  const quien = e.deLaPareja ? `♥ ${t('de {nombre}', { nombre: esc(nombrePareja()) })}` : '';
  return `
    <li class="elemento ${e.hecho ? 'elemento--hecho' : ''}">
      <label class="casilla">
        <input type="checkbox" data-hecho="${e.id}" ${e.hecho ? 'checked' : ''} aria-label="${esc(e.texto)}: ${HECHO[e.lista].marcar}">
        <span class="casilla__marca">${icono('check')}</span>
        <span class="elemento__textos">
          <span class="elemento__texto">${esc(e.texto)}</span>
          ${e.nota || p || quien ? `<span class="elemento__nota">${[
            p ? `${p.tipo === 'serie' ? t('Serie') : t('Peli')} · ${p.anio}` : '',
            e.nota ? esc(e.nota) : '',
            quien,
          ].filter(Boolean).join(' · ')}</span>` : ''}
        </span>
      </label>
      <button class="boton-icono" type="button" data-borrar-elemento="${e.id}" aria-label="${t('Borrar «{x}»', { x: esc(e.texto) })}" title="${t('Borrar')}">${icono('cerrar')}</button>
    </li>`;
}

function htmlLista() {
  const l = lista(elegida);
  const todos = elementos(l.id);
  const pendientes = todos.filter((e) => !e.hecho);
  const hechos = todos.filter((e) => e.hecho);
  const quien = !l.compartible
    ? `🔒 ${hayNosotros() ? t('Solo la ves tú: {nombre} no la ve.', { nombre: esc(nombrePareja()) }) : t('Solo la ves tú.')}`
    : vaCompartida(l.id) ? `♥ ${t('La veis los dos: lo que tacha uno, lo ve tachado el otro.')}` : '';
  return `
    <section class="tarjeta" aria-labelledby="titulo-lista">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-lista">${l.emoji} ${l.nombre}</h2>
        ${todos.length ? `<span class="contador">${tn(pendientes.length, '{n} pendiente', '{n} pendientes')}</span>` : ''}
      </div>
      ${quien ? `<p class="lista__quien">${quien}</p>` : ''}
      <form class="lista__nuevo" data-accion="elemento">
        <input class="campo" name="texto" maxlength="120" placeholder="${esc(l.pista)}" aria-label="${t('Añadir a {x}', { x: l.nombre })}" autocomplete="off" required>
        ${l.id === 'compra' ? '' : `<input class="campo lista__nota" name="nota" maxlength="80" placeholder="${l.id === 'regalos' ? t('Para quién') : l.id === 'pelis' ? t('Dónde verla (opcional)') : t('Dónde está (opcional)')}" aria-label="${t('Nota')}" autocomplete="off">`}
        <button class="boton" type="submit" aria-label="${t('Añadir')}">${icono('mas')}<span class="solo-ancho"> ${t('Añadir')}</span></button>
      </form>
      ${error ? `<p class="aviso-gasto aviso-gasto--error" role="alert">${error}</p>` : ''}
      ${pendientes.length ? `<ul class="elementos">${pendientes.map(fila).join('')}</ul>`
        : `<p class="vacio">${l.id === 'compra' ? t('No falta nada. ¡Qué bien!') : t('Aún no hay nada apuntado.')}</p>`}
      ${hechos.length ? `
        <details class="lista__hechos">
          <summary>${HECHO[l.id].grupo} <span class="contador">${hechos.length}</span></summary>
          <ul class="elementos">${hechos.map(fila).join('')}</ul>
          <button class="boton boton--suave boton--mini" type="button" data-borrar-hechos>${HECHO[l.id].borrar}</button>
        </details>` : ''}
    </section>`;
}

// «¿Qué vemos?»: ideas de la lista propia, con filtros.
function htmlQueVemos() {
  const { lista: ideas, total } = recomendadas(filtros, salto);
  const pastilla = (grupo, valor, texto) => `<button class="filtro" type="button" data-filtro="${grupo}" data-valor="${valor}" aria-pressed="${filtros[grupo] === valor}">${texto}</button>`;
  const dos = hayNosotros();
  return `
    <section class="tarjeta que-vemos" aria-labelledby="titulo-que-vemos">
      <h2 class="tarjeta__titulo" id="titulo-que-vemos">${t('¿Qué vemos?')}</h2>
      <p class="texto-suave">${t('Ideas elegidas a mano. Dime qué os apetece:')}</p>
      <div class="filtros" role="group" aria-label="${t('Peli o serie')}">
        ${pastilla('tipo', '', t('Todo'))}${pastilla('tipo', 'peli', t('Pelis'))}${pastilla('tipo', 'serie', t('Series'))}
      </div>
      <div class="filtros" role="group" aria-label="${t('Qué os apetece')}">
        ${pastilla('tono', '', t('Cualquier cosa'))}${TONOS.map((x) => pastilla('tono', x.id, `${x.emoji} ${x.nombre}`)).join('')}
      </div>
      <div class="filtros" role="group" aria-label="${t('Idioma')}">
        ${pastilla('lengua', '', t('Cualquier idioma'))}${pastilla('lengua', 'es', `${BANDERA.es} ${t('En español')}`)}${pastilla('lengua', 'el', `${BANDERA.el} ${t('En griego')}`)}
      </div>
      ${ideas.length ? `
        <ul class="ideas">
          ${ideas.map((p) => `
            <li class="idea">
              <p class="idea__titulo">${esc(tituloPeli(p))}${tituloPeli(p) !== p.original ? ` <small>(${esc(p.original)})</small>` : ''}</p>
              <p class="idea__datos">${p.tipo === 'serie' ? t('Serie') : t('Peli')} · ${p.anio}${BANDERA[p.lengua] ? ` · ${BANDERA[p.lengua]} ${p.lengua === 'es' ? t('en español') : t('en griego')}` : ''}
                · ${p.tonos.map((x) => TONOS.find((y) => y.id === x)?.emoji || '').join('')}</p>
              <p class="idea__texto">${esc(deQueVa(p))}</p>
              <div class="idea__botones">
                <button class="boton boton--mini" type="button" data-a-la-lista="${p.id}">${icono('mas')} ${t(dos ? 'A nuestra lista' : 'A mi lista')}</button>
                <button class="boton boton--suave boton--mini" type="button" data-ya-vista="${p.id}">${t(dos ? 'Ya la hemos visto' : 'Ya la he visto')}</button>
              </div>
            </li>`).join('')}
        </ul>
        ${total > ideas.length ? `<button class="enlace-boton" type="button" data-otras-ideas>${t('Otras ideas')} ↻</button>` : ''}`
        : `<p class="vacio">${t('Con estos filtros ya no me quedan ideas. Prueba con otros.')}</p>`}
    </section>`;
}

function html() {
  return `
    ${cabecera({ etiqueta: 'Listas', titulo: 'Lo que *no se olvida*' })}
    ${pastillas()}
    <div class="listas-rejilla ${elegida === 'pelis' ? 'listas-rejilla--dos' : ''}">
      ${htmlLista()}
      ${elegida === 'pelis' ? htmlQueVemos() : ''}
    </div>`;
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };
    const tras = async (promesa, enfocar) => {
      error = errorDe(await promesa);
      pintar(enfocar);
    };

    // Lo que llega de la pareja se pinta al momento, salvo si estás escribiendo.
    const repintar = () => {
      if (!lienzo.isConnected) { dejarA(); dejarB(); return; }
      if (lienzo.contains(document.activeElement) && document.activeElement.matches('input:not([type="checkbox"]), textarea')) return;
      pintar();
    };
    const dejarA = alCambiarNosotros(repintar);
    const dejarB = alCambiar((tipo) => { if (tipo === 'remoto') repintar(); });

    lienzo.addEventListener('submit', async (e) => {
      if (e.target.dataset.accion !== 'elemento') return;
      e.preventDefault();
      const f = e.target;
      const texto = f.texto.value.trim();
      if (!texto) return;
      await tras(crearElemento({ lista: elegida, texto, nota: f.nota?.value.trim() || '' }), '.lista__nuevo [name="texto"]');
    });

    lienzo.addEventListener('change', async (e) => {
      const c = e.target.closest('[data-hecho]');
      if (c) await tras(cambiarElemento(c.dataset.hecho, { hecho: c.checked }));
    });

    lienzo.addEventListener('click', async (e) => {
      const b = (sel) => e.target.closest(sel);
      if (b('[data-lista]')) {
        elegida = b('[data-lista]').dataset.lista;
        error = '';
        pintar(`[data-lista="${elegida}"]`);
      } else if (b('[data-borrar-elemento]')) {
        await tras(borrarElemento(b('[data-borrar-elemento]').dataset.borrarElemento));
      } else if (b('[data-borrar-hechos]')) {
        await tras(borrarHechos(elegida));
      } else if (b('[data-filtro]')) {
        const x = b('[data-filtro]');
        filtros = { ...filtros, [x.dataset.filtro]: x.dataset.valor };
        salto = 0;
        pintar(`[data-filtro="${x.dataset.filtro}"][data-valor="${x.dataset.valor}"]`);
      } else if (b('[data-otras-ideas]')) {
        salto += 1;
        pintar('[data-otras-ideas]');
      } else if (b('[data-a-la-lista]') || b('[data-ya-vista]')) {
        const vista = !!b('[data-ya-vista]');
        const p = peli((b('[data-a-la-lista]') || b('[data-ya-vista]')).dataset[vista ? 'yaVista' : 'aLaLista']);
        if (!p) return;
        await tras(crearElemento({ lista: 'pelis', texto: tituloPeli(p), ref: p.id, hecho: vista }), '[data-otras-ideas]');
      }
    });

    pintar();
  },
};
