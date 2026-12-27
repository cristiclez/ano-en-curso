// DÓNDE VIVO Y MIS FESTIVOS · país, región y ciudad, y la lista de festivos que salen de ahí.
// Se usa en Nosotros («Sobre nosotros») y en Ajustes. Los datos y las cuentas, en js/festivos.js.

import { esc } from './ui.js';
import { icono } from './iconos.js';
import { datos, cambiar, nuevoId } from './store.js';
import { hoyISO, desdeISO, sumarDias, aISO } from './fechas.js';
import { t, tn, locale } from './i18n.js';
import { fichaPareja } from './nosotros.js';
import { nombrePareja } from './pareja.js';
import {
  ciudadesDe, buscarCiudad, PAISES_CON_FESTIVOS, regionesDe, nombrePais, textoSitio, esProvisional, sitioPropio, festivosEntre, trabajoEseFestivo,
} from './festivos.js';

let otraCiudad = false; // ha elegido «Otra ciudad» y la va a escribir
let abierta = false; // la lista de festivos, desplegada
const fecha = (iso) => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short', year: iso.slice(0, 4) === hoyISO().slice(0, 4) ? undefined : 'numeric' }).format(desdeISO(iso));

// «Igual que Nikos», si su pareja ya ha dicho dónde vive y no es lo mismo.
function htmlCopiar(mio) {
  const suyo = fichaPareja();
  if (!suyo?.vivo?.pais || textoSitio(suyo.vivo) === textoSitio(mio.vivo)) return '';
  return `<button class="boton-mini vivo__copiar" type="button" data-vivo-copiar>${t('Igual que {nombre}', { nombre: esc(suyo.nombre || nombrePareja() || t('Tu pareja')) })}: ${esc(textoSitio(suyo.vivo))}</button>`;
}

function htmlLista(mio) {
  const hoy = hoyISO();
  const hasta = aISO(sumarDias(desdeISO(hoy), 365));
  const lista = festivosEntre(mio, hoy, hasta);
  const provisionales = mio.vivo.pais === 'ES' && lista.some((f) => esProvisional('ES', Number(f.fecha.slice(0, 4))));
  const filas = lista.map((f) => `
    <li class="vivo__festivo">
      <label class="campo-linea"><input type="checkbox" data-vivo-libro="${f.fecha}" ${trabajoEseFestivo(f.fecha) ? '' : 'checked'}>
        <span><strong>${esc(f.nombre)}</strong><small>${fecha(f.fecha)}</small></span></label>
      ${f.local ? `<button class="boton-icono boton-icono--visible" type="button" data-vivo-quitar="${esc(f.local)}" aria-label="${t('Quitar «{x}»', { x: esc(f.nombre) })}">${icono('cerrar')}</button>` : ''}
    </li>`).join('');
  return `
    <details class="vivo__lista" data-vivo-lista ${abierta ? 'open' : ''}>
      <summary>☀ ${lista.length ? `${tn(lista.length, '{n} festivo en los próximos 12 meses', '{n} festivos en los próximos 12 meses')}` : t('Mis festivos')}</summary>
      ${filas ? `<p class="nota-pie">${t('Marcado: ese día libras, y no cuentan tu trabajo ni tus clases. Si un festivo trabajas, quítale la marca.')}</p><ul class="vivo__festivos">${filas}</ul>` : ''}
      ${provisionales ? `<p class="nota-pie">${t('Los de los años sin calendario oficial son aproximados: en España se publica cada octubre.')}</p>` : ''}
      <form class="vivo__local" data-accion="festivo-local">
        ${buscarCiudad(mio.vivo) ? `<p class="campo-etiqueta">${t('Añadir otro festivo')}</p>` : `<p class="campo-etiqueta">${t('Añadir uno de tu ciudad')}</p>
        <p class="nota-pie">${t('Las fiestas locales cambian en cada ciudad, así que esas las pones tú.')}</p>`}
        <div class="form-plan__fila">
          <input class="campo campo--fecha" type="date" name="fecha" min="${hoy}" required aria-label="${t('Día')}">
          <input class="campo" name="nombre" maxlength="40" required placeholder="${t('Por ejemplo: Fiesta del patrón')}" aria-label="${t('Nombre')}">
        </div>
        <label class="campo-linea"><input type="checkbox" name="anual"> ${t('Es el mismo día cada año')}</label>
        <button class="boton boton--suave" type="submit">${icono('mas')} ${t('Añadir festivo')}</button>
      </form>
    </details>`;
}

// conOcupacion: también «Trabajo» y «Estudio» (en Ajustes ya están en «Sobre ti»).
export function htmlVivo({ conOcupacion = false } = {}) {
  const mio = sitioPropio();
  const { pais, region, ciudad } = mio.vivo;
  const p = datos().perfil || {};
  const paises = PAISES_CON_FESTIVOS.map((id) => ({ id, nombre: nombrePais(id) })).sort((a, b) => a.nombre.localeCompare(b.nombre, locale()));
  const regiones = regionesDe(pais);
  const ciudades = ciudadesDe(pais, region);
  const conocida = buscarCiudad(mio.vivo);
  const escribir = !conocida && (otraCiudad || !!ciudad);
  return `
    <div class="vivo" data-tarjeta-vivo ${conOcupacion ? 'data-con-ocupacion' : ''}>
      ${htmlCopiar(mio)}
      <div class="vivo__campos">
        <label class="mini-etiqueta">${t('País')}
          <select class="campo" data-vivo="pais">
            <option value="">${t('Elige…')}</option>
            ${paises.map((x) => `<option value="${x.id}" ${x.id === pais ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}
            <option value="otro" ${pais === 'otro' ? 'selected' : ''}>${t('Otro país')}</option>
          </select></label>
        ${regiones.length ? `<label class="mini-etiqueta">${pais === 'ES' ? t('Comunidad') : t('Región')}
          <select class="campo" data-vivo="region">
            <option value="">${t('Elige…')}</option>
            ${regiones.map((x) => `<option value="${x.id}" ${x.id === region ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}
          </select></label>` : ''}
        ${ciudades.length ? `<label class="mini-etiqueta">${t('Ciudad')}
          <select class="campo" data-vivo="ciudad">
            <option value="">${t('Elige…')}</option>
            ${ciudades.map((x) => `<option ${x.ciudad === conocida?.ciudad ? 'selected' : ''}>${esc(x.ciudad)}</option>`).join('')}
            <option value="otra" ${escribir ? 'selected' : ''}>${t('Otra ciudad')}</option>
          </select></label>` : ''}
        ${pais && (!ciudades.length || escribir) ? `<label class="mini-etiqueta">${ciudades.length ? t('¿Cuál?') : t('Ciudad (si quieres)')}
          <input class="campo" data-vivo="ciudad" maxlength="40" autocomplete="off" value="${esc(ciudad)}"></label>` : ''}
      </div>
      ${conOcupacion ? `
      <fieldset class="ficha-form__grupo">
        <legend class="campo-etiqueta">${t('Ahora mismo…')}</legend>
        <label class="campo-linea"><input type="checkbox" data-vivo-ocupacion="trabaja" ${p.trabaja ? 'checked' : ''}> ${t('Trabajo')}</label>
        <label class="campo-linea"><input type="checkbox" data-vivo-ocupacion="estudia" ${p.estudia ? 'checked' : ''}> ${t('Estudio')}</label>
      </fieldset>` : ''}
      ${!pais ? `<p class="nota-pie">${t('Dime dónde vives y pongo yo los festivos en tu agenda.')}</p>` : ''}
      ${regiones.length && !region ? `<p class="aviso aviso--ok">${t('Elige también tu región: cada una tiene festivos propios.')}</p>` : ''}
      ${ciudades.length && !ciudad && !escribir ? `<p class="aviso aviso--ok">${t('Elige también tu ciudad: puede tener su propio festivo.')}</p>` : ''}
      ${(pais === 'PT' || pais === 'ES') && escribir ? `<p class="nota-pie">${t('Aún no sé las fiestas de esa ciudad: añádelas tú aquí abajo.')}</p>` : ''}
      ${pais === 'DE' && region === 'BY' && escribir ? `<p class="nota-pie">${t('En algunas ciudades de Baviera el 15 de agosto no es festivo. Si es tu caso, quítale la marca en la lista.')}</p>` : ''}
      ${pais === 'otro' ? `<p class="nota-pie">${t('De ese país aún no sé los festivos. Puedes añadirlos a mano aquí abajo.')}</p>` : ''}
      ${pais ? htmlLista(mio) : ''}
    </div>`;
}

// pintarTodo(selectorFoco): para redibujar la sección entera; sin él, solo se redibuja esta parte.
export function conectarVivo(lienzo, pintarTodo) {
  const pintar = (enfocar) => {
    if (pintarTodo) { pintarTodo(enfocar); return; }
    const caja = lienzo.querySelector('[data-tarjeta-vivo]');
    if (!caja) return;
    caja.outerHTML = htmlVivo({ conOcupacion: caja.hasAttribute('data-con-ocupacion') });
    if (enfocar) lienzo.querySelector(enfocar)?.focus();
  };
  const festivos = (d) => { d.perfil.festivos ||= {}; return d.perfil.festivos; };

  lienzo.addEventListener('toggle', (e) => { if (e.target.matches?.('[data-vivo-lista]')) abierta = e.target.open; }, true);

  lienzo.addEventListener('change', (e) => {
    const { vivo, vivoOcupacion, vivoLibro } = e.target.dataset;
    if (vivo) {
      const lista = e.target.tagName === 'SELECT';
      if (vivo !== 'ciudad' || lista) otraCiudad = vivo === 'ciudad' && e.target.value === 'otra';
      const valor = otraCiudad && lista ? '' : e.target.value.trim();
      cambiar((d) => {
        d.perfil.vivo = { pais: '', region: '', ciudad: '', ...d.perfil.vivo, [vivo]: valor };
        if (vivo === 'pais') { d.perfil.vivo.region = ''; d.perfil.vivo.ciudad = ''; }
        const c = buscarCiudad(d.perfil.vivo);
        if (vivo === 'ciudad' && c) { d.perfil.vivo.region = c.region; d.perfil.vivo.ciudad = c.ciudad; }
        if (vivo === 'region' && c && valor && c.region !== valor) d.perfil.vivo.ciudad = '';
      });
      if (vivo !== 'ciudad' || lista) pintar(`[data-vivo="${vivo}"]`);
    } else if (vivoOcupacion) {
      cambiar((d) => { d.perfil[vivoOcupacion] = e.target.checked; });
      pintar(`[data-vivo-ocupacion="${vivoOcupacion}"]`);
    } else if (vivoLibro) {
      cambiar((d) => {
        const f = festivos(d);
        f.trabajo ||= {};
        if (e.target.checked) delete f.trabajo[vivoLibro]; else f.trabajo[vivoLibro] = true;
      });
      pintar(`[data-vivo-libro="${vivoLibro}"]`);
    }
  });

  lienzo.addEventListener('click', (e) => {
    const quitar = e.target.closest('[data-vivo-quitar]');
    if (quitar) {
      cambiar((d) => { festivos(d).locales = (festivos(d).locales || []).filter((l) => l.id !== quitar.dataset.vivoQuitar); });
      pintar('[data-vivo-lista] summary');
    } else if (e.target.closest('[data-vivo-copiar]')) {
      const suyo = fichaPareja();
      if (!suyo?.vivo?.pais) return;
      cambiar((d) => {
        d.perfil.vivo = { pais: suyo.vivo.pais, region: suyo.vivo.region || '', ciudad: suyo.vivo.ciudad || '' };
        const f = festivos(d);
        f.locales ||= [];
        (suyo.locales || []).forEach((l) => { if (!f.locales.some((x) => x.fecha === l.fecha)) f.locales.push({ ...l, id: nuevoId() }); });
      });
      pintar('[data-vivo="pais"]');
    }
  });

  lienzo.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.dataset.accion !== 'festivo-local') return;
    e.preventDefault();
    const nombre = f.nombre.value.trim();
    if (!nombre || !f.fecha.value) return;
    cambiar((d) => { const x = festivos(d); x.locales ||= []; x.locales.push({ id: nuevoId(), fecha: f.fecha.value, nombre, anual: f.anual.checked }); });
    pintar('[data-accion="festivo-local"] [name="fecha"]');
  });
}
