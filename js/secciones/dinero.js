// Sección «Dinero»: apuntar un gasto en dos toques (importe + categoría),
// lo gastado en el mes por categorías, y las huchas de ahorro.
// Los cálculos están en js/dinero.js.

import { cabecera, esc, TONOS } from '../ui.js';
import { datos, cambiar, nuevoId } from '../store.js';
import { t, tn, locale } from '../i18n.js';
import { hoyISO, desdeISO, fechaCorta } from '../fechas.js';
import { icono } from '../iconos.js';
import {
  CATEGORIAS, categoria, dineroDe, aCentimos, euros, mesDe, gastosDelMes, suma, porCategoria, ahorradoEn, totalAhorrado,
} from '../dinero.js';

// Se recuerdan mientras la app siga abierta.
let mesVisto = null;     // 'AAAA-MM'
let aviso = null;        // { texto, tipo: 'ok' | 'error', deshacer?: idGasto }
let colorHucha = 'verde';

const asegurar = (d) => { d.dinero ||= { gastos: [], huchas: [] }; return d.dinero; };

function moverMes(mes, paso) {
  const [a, m] = mes.split('-').map(Number);
  const f = new Date(a, m - 1 + paso, 1);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
}

function tituloMes(mes) {
  const [a, m] = mes.split('-').map(Number);
  return new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).formatToParts(new Date(a, m - 1, 1))
    .filter((p) => p.type === 'month' || p.type === 'year').map((p) => p.value).join(' ');
}

// ---------- Apuntar un gasto ----------

function htmlApuntar() {
  return `
    <section class="tarjeta tarjeta--apuntar" aria-labelledby="titulo-apuntar">
      <h2 class="tarjeta__titulo" id="titulo-apuntar">${t('Apuntar un gasto')}</h2>
      <form class="apuntar" data-accion="gasto" novalidate>
        <div class="apuntar__importe">
          <input class="campo campo--importe" id="gasto-importe" name="importe" inputmode="decimal" autocomplete="off"
            placeholder="0,00" aria-label="${t('Importe en euros')}" aria-describedby="gasto-aviso">
          <span aria-hidden="true">€</span>
        </div>
        <div class="apuntar__extra">
          <input class="campo" name="nota" maxlength="80" autocomplete="off" placeholder="${t('¿En qué? (opcional)')}" aria-label="${t('Nota del gasto')}">
          <input class="campo campo--fecha" name="fecha" type="date" value="${hoyISO()}" aria-label="${t('Fecha')}">
        </div>
        <p class="lista-sub">${t('Toca la categoría para apuntarlo')}</p>
        <div class="categorias">
          ${CATEGORIAS.map((c) => `
            <button class="categoria" type="submit" name="categoria" value="${c.id}" style="--tono: var(--${c.color})">
              <span class="categoria__emoji" aria-hidden="true">${c.emoji}</span><span>${c.nombre}</span>
            </button>`).join('')}
        </div>
        <p class="aviso-gasto ${aviso?.tipo === 'error' ? 'aviso-gasto--error' : ''}" id="gasto-aviso" role="status">${aviso ? `${aviso.texto}${aviso.deshacer ? ` <button class="enlace-boton" type="button" data-deshacer-gasto="${aviso.deshacer}">${t('Deshacer')}</button>` : ''}` : ''}</p>
      </form>
    </section>`;
}

// ---------- El mes ----------

function htmlMes(d) {
  const gastos = gastosDelMes(mesVisto, d).sort((a, b) => b.fecha.localeCompare(a.fecha) || 0);
  const total = suma(gastos);
  const anterior = suma(gastosDelMes(moverMes(mesVisto, -1), d));
  const enEsteMes = mesVisto === mesDe(hoyISO());

  let comparar = '';
  if (anterior > 0 && total > 0) {
    const dif = Math.round(((total - anterior) / anterior) * 100);
    comparar = dif === 0 ? t('Lo mismo que el mes anterior')
      : t(dif > 0 ? '{x} % más que el mes anterior' : '{x} % menos que el mes anterior', { x: Math.abs(dif) });
  }

  const categorias = porCategoria(gastos);
  const mayor = categorias[0]?.total || 1;
  const barras = categorias.map(({ categoria: c, total: tc }) => `
    <li class="fila-barra">
      <span class="fila-barra__nombre">${c.emoji} ${c.nombre}</span>
      <span class="barra"><span style="width:${Math.max(3, (tc / mayor) * 100)}%; background: var(--${c.color}-fuerte)"></span></span>
      <span class="fila-barra__valor">${euros(tc)}</span>
    </li>`).join('');

  // Lista por días
  const dias = {};
  gastos.forEach((g) => { (dias[g.fecha] ||= []).push(g); });
  const lista = Object.entries(dias).map(([iso, gs]) => `
    <li class="gastos__dia">
      <p class="gastos__fecha"><span>${esc(iso === hoyISO() ? t('Hoy') : fechaCorta(desdeISO(iso)))}</span><span>${euros(suma(gs))}</span></p>
      <ul class="gastos__lista">${gs.map((g) => {
    const c = categoria(g.categoria);
    return `
        <li class="gasto">
          <span class="gasto__emoji" aria-hidden="true">${c.emoji}</span>
          <span class="gasto__texto">${g.nota ? esc(g.nota) : c.nombre}${g.nota ? `<small>${c.nombre}</small>` : ''}</span>
          <span class="gasto__importe">${euros(g.importe)}</span>
          <button class="boton-icono" type="button" data-borrar-gasto="${g.id}" aria-label="${t('Borrar el gasto de {x}', { x: euros(g.importe) })}" title="${t('Borrar')}">${icono('cerrar')}</button>
        </li>`;
  }).join('')}</ul>
    </li>`).join('');

  return `
    <section class="tarjeta" aria-labelledby="titulo-mes-dinero">
      <div class="cal__cabecera">
        <button class="boton-icono boton-icono--visible" type="button" data-mes-dinero="-1" aria-label="${t('Mes anterior')}">${icono('izquierda')}</button>
        <h2 class="cal__titulo" id="titulo-mes-dinero">${esc(tituloMes(mesVisto))}</h2>
        <button class="boton-icono boton-icono--visible" type="button" data-mes-dinero="1" aria-label="${t('Mes siguiente')}">${icono('derecha')}</button>
        ${enEsteMes ? '' : `<button class="boton-mini cal__hoy" type="button" data-mes-dinero-hoy>${t('Hoy')}</button>`}
      </div>
      <div class="gastado">
        <p class="gastado__etiqueta">${t('Gastado')}</p>
        <p class="gastado__total">${euros(total)}</p>
        ${comparar ? `<p class="gastado__comparar">${comparar}</p>` : ''}
      </div>
      ${categorias.length ? `<ul class="filas-barra">${barras}</ul>` : `<p class="vacio">${t('Aún no hay gastos apuntados este mes.')}</p>`}
      ${lista ? `<p class="lista-sub">${tn(gastos.length, '{n} gasto', '{n} gastos')}</p><ul class="gastos">${lista}</ul>` : ''}
    </section>`;
}

// ---------- Huchas ----------

function htmlHuchas(d) {
  const { huchas } = dineroDe(d);
  const filas = huchas.map((h) => {
    const llevo = ahorradoEn(h);
    const pct = h.meta ? Math.min(100, Math.round((llevo / h.meta) * 100)) : null;
    return `
      <li class="hucha" style="--tono: var(--${h.color}); --tono-fuerte: var(--${h.color}-fuerte)">
        <div class="hucha__cabeza">
          <span class="hucha__nombre">${esc(h.nombre)}</span>
          <button class="boton-icono" type="button" data-borrar-hucha="${h.id}" aria-label="${t('Borrar la hucha «{x}»', { x: esc(h.nombre) })}" title="${t('Borrar')}">${icono('cerrar')}</button>
        </div>
        <p class="hucha__cifras"><strong>${euros(llevo)}</strong>${h.meta ? ` ${t('de {x}', { x: euros(h.meta, { sinDecimales: true }) })}` : ''}</p>
        ${pct !== null ? `<div class="barra" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(h.nombre)}"><span style="width:${pct}%; background: var(--${h.color}-fuerte)"></span></div>
          <p class="hucha__pie">${pct >= 100 ? t('¡Conseguido!') : t('{p} % · te faltan {x}', { p: pct, x: euros(h.meta - llevo) })}</p>` : ''}
        <form class="hucha__form" data-accion="aporte" data-id="${h.id}" novalidate>
          <input class="campo campo--mini-importe" name="importe" inputmode="decimal" autocomplete="off" placeholder="0,00 €" aria-label="${t('Importe para «{x}»', { x: esc(h.nombre) })}">
          <button class="boton boton--mini" type="submit" name="tipo" value="meter">${t('Meter')}</button>
          <button class="boton boton--mini boton--suave" type="submit" name="tipo" value="sacar">${t('Sacar')}</button>
        </form>
      </li>`;
  }).join('');

  return `
    <section class="tarjeta" aria-labelledby="titulo-huchas">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-huchas">${t('Mis huchas')}</h2>
        ${huchas.length ? `<span class="contador">${t('Ahorrado: {x}', { x: euros(totalAhorrado(d)) })}</span>` : ''}
      </div>
      ${huchas.length ? `<ul class="huchas">${filas}</ul>` : `<p class="vacio">${t('Una hucha para cada cosa: un viaje, un colchón para imprevistos, un capricho… Crea la primera aquí abajo.')}</p>`}
      <form class="nueva-hucha" data-accion="hucha" novalidate>
        <p class="lista-sub">${t('Nueva hucha')}</p>
        <div class="nueva-hucha__campos">
          <input class="campo" name="nombre" maxlength="40" autocomplete="off" placeholder="${t('Para qué ahorras')}" aria-label="${t('Nombre de la hucha')}">
          <input class="campo campo--mini-importe" name="meta" inputmode="decimal" autocomplete="off" placeholder="${t('Meta (opcional)')}" aria-label="${t('Meta en euros (opcional)')}">
        </div>
        <div class="colores" role="group" aria-label="${t('Color')}">
          ${TONOS.map((c) => `<button type="button" class="color-muestra" data-color-hucha="${c.id}" aria-pressed="${colorHucha === c.id}" aria-label="${c.nombre}" style="background: var(--${c.id}-fuerte)"></button>`).join('')}
        </div>
        <button class="boton" type="submit">${icono('mas')} ${t('Crear hucha')}</button>
      </form>
    </section>`;
}

function html() {
  const d = datos();
  mesVisto ||= mesDe(hoyISO());
  return `
    ${cabecera({ etiqueta: 'Dinero', titulo: 'Tu dinero, *a la vista*' })}
    <div class="dinero">
      <div class="columna">
        ${htmlApuntar()}
        ${htmlMes(d)}
      </div>
      <div class="columna">
        ${htmlHuchas(d)}
      </div>
    </div>`;
}

export default {
  render(lienzo) {
    aviso = null;
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
    };

    lienzo.addEventListener('submit', (e) => {
      const f = e.target;
      e.preventDefault();
      if (f.dataset.accion === 'gasto') {
        const importe = aCentimos(f.importe.value);
        const cat = e.submitter?.value;
        if (!importe) { aviso = { tipo: 'error', texto: t('Escribe primero cuánto ha sido.') }; pintar('#gasto-importe'); return; }
        if (!cat) { aviso = { tipo: 'error', texto: t('Ahora toca una categoría para apuntarlo.') }; const v = f.importe.value; pintar(); lienzo.querySelector('#gasto-importe').value = v; return; }
        const fecha = f.fecha.value || hoyISO();
        const id = nuevoId();
        cambiar((d) => { asegurar(d).gastos.push({ id, fecha, importe, categoria: cat, nota: f.nota.value.trim() }); });
        mesVisto = mesDe(fecha);
        aviso = { tipo: 'ok', texto: t('Apuntado: {x} en {c}.', { x: euros(importe), c: categoria(cat).nombre }), deshacer: id };
        pintar('#gasto-importe');
      } else if (f.dataset.accion === 'aporte') {
        const importe = aCentimos(f.importe.value);
        if (!importe) { f.importe.classList.add('campo--mal'); f.importe.focus(); return; }
        const signo = e.submitter?.value === 'sacar' ? -1 : 1;
        cambiar((d) => {
          const h = asegurar(d).huchas.find((x) => x.id === f.dataset.id);
          if (h) h.aportes.push({ id: nuevoId(), fecha: hoyISO(), importe: signo * importe });
        });
        pintar(`form[data-id="${f.dataset.id}"] input`);
      } else if (f.dataset.accion === 'hucha') {
        const nombre = f.nombre.value.trim();
        if (!nombre) { f.nombre.classList.add('campo--mal'); f.nombre.focus(); return; }
        const meta = aCentimos(f.meta.value) || 0;
        cambiar((d) => { asegurar(d).huchas.push({ id: nuevoId(), nombre, meta, color: colorHucha, aportes: [] }); });
        const i = TONOS.findIndex((c) => c.id === colorHucha);
        colorHucha = TONOS[(i + 1) % TONOS.length].id;
        pintar('.nueva-hucha input[name="nombre"]');
      }
    });

    lienzo.addEventListener('input', (e) => {
      if (e.target.classList.contains('campo--mal')) e.target.classList.remove('campo--mal');
      if (e.target.id === 'gasto-importe' && aviso?.tipo === 'error') {
        aviso = null;
        lienzo.querySelector('#gasto-aviso').textContent = '';
      }
    });

    lienzo.addEventListener('click', (e) => {
      const b = (sel) => e.target.closest(sel);
      if (b('[data-mes-dinero]')) {
        const paso = Number(b('[data-mes-dinero]').dataset.mesDinero);
        mesVisto = moverMes(mesVisto, paso);
        pintar(`[data-mes-dinero="${paso}"]`);
      } else if (b('[data-mes-dinero-hoy]')) {
        mesVisto = mesDe(hoyISO());
        pintar('[data-mes-dinero="1"]');
      } else if (b('[data-deshacer-gasto]')) {
        const id = b('[data-deshacer-gasto]').dataset.deshacerGasto;
        cambiar((d) => { asegurar(d).gastos = d.dinero.gastos.filter((g) => g.id !== id); });
        aviso = null;
        pintar('#gasto-importe');
      } else if (b('[data-borrar-gasto]')) {
        const id = b('[data-borrar-gasto]').dataset.borrarGasto;
        cambiar((d) => { asegurar(d).gastos = d.dinero.gastos.filter((g) => g.id !== id); });
        pintar();
      } else if (b('[data-borrar-hucha]')) {
        const id = b('[data-borrar-hucha]').dataset.borrarHucha;
        const h = dineroDe().huchas.find((x) => x.id === id);
        if (!h || !confirm(t('¿Borrar la hucha «{x}» y todo lo que has apuntado en ella?', { x: h.nombre }))) return;
        cambiar((d) => { asegurar(d).huchas = d.dinero.huchas.filter((x) => x.id !== id); });
        pintar();
      } else if (b('[data-color-hucha]')) {
        colorHucha = b('[data-color-hucha]').dataset.colorHucha;
        lienzo.querySelectorAll('[data-color-hucha]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.colorHucha === colorHucha));
      }
    });

    pintar();
  },
};
