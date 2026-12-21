// Sección «Dinero»: apuntar un gasto en dos toques (importe + categoría),
// lo gastado en el mes por categorías, y las huchas de ahorro.
// Los cálculos están en js/dinero.js.

import { cabecera, esc, TONOS } from '../ui.js';
import { datos, cambiar, nuevoId, alCambiar } from '../store.js';
import { t, tn, locale } from '../i18n.js';
import { hoyISO, desdeISO, fechaCorta } from '../fechas.js';
import { icono } from '../iconos.js';
import {
  CATEGORIAS, categoria, dineroDe, aCentimos, euros, mesDe, gastosDelMes, suma, porCategoria, ahorradoEn, totalAhorrado,
  sueldoDe, ingresosSueltos, ganadoEn, proximosFijos, fijoActivo, limiteDe, gastadoEnCategoria, aMedias, miMitad, saldoConPareja,
} from '../dinero.js';
import { hayNosotros, yoSoy, otroEs, alCambiarNosotros, guardarGastoCompartido, borrarGastoCompartido } from '../nosotros.js';
import { nombrePareja } from '../pareja.js';

// Se recuerdan mientras la app siga abierta.
let mesVisto = null;     // 'AAAA-MM'
let aviso = null;        // { texto, tipo: 'ok' | 'error', deshacer?: idGasto }
let colorHucha = 'verde';
let limitesAbiertos = false;

const asegurar = (d) => {
  d.dinero ||= { gastos: [], huchas: [] };
  d.dinero.sueldos ||= [];
  d.dinero.ingresos ||= [];
  d.dinero.fijos ||= [];
  d.dinero.limites ||= {};
  return d.dinero;
};
const pareja = () => esc(nombrePareja() || t('tu pareja'));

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
        <div class="apuntar__opciones">
          <label class="campo-linea"><input type="checkbox" name="fijo"> 🔁 ${t('Se repite cada mes')}</label>
          ${hayNosotros() ? `<label class="campo-linea"><input type="checkbox" name="medias"> ♥ ${t('A medias con {nombre}', { nombre: pareja() })}</label>` : ''}
        </div>
        <p class="lista-sub">${t('Toca la categoría para apuntarlo')}</p>
        <div class="categorias">
          ${CATEGORIAS.map((c) => `
            <button class="categoria" type="submit" name="categoria" value="${c.id}" style="--tono: var(--${c.color})">
              <span class="categoria__emoji" aria-hidden="true">${c.emoji}</span><span>${c.nombre}</span>
            </button>`).join('')}
        </div>
        <p class="aviso-gasto ${aviso?.tipo === 'error' ? 'aviso-gasto--error' : ''}" id="gasto-aviso" role="status">${aviso ? `${aviso.texto}${aviso.deshacer ? ` <button class="enlace-boton" type="button" data-deshacer-gasto="${aviso.deshacer}">${t('Deshacer')}</button>` : ''}${aviso.limite ? `<br><span class="aviso-gasto__limite ${aviso.limite.pasa ? 'aviso-gasto__limite--pasa' : ''}">${aviso.limite.texto}</span>` : ''}` : ''}</p>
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
  // Las categorías con límite salen aunque aún no tengan gastos.
  CATEGORIAS.forEach((c) => { if (limiteDe(c.id, d) && !categorias.some((x) => x.categoria.id === c.id)) categorias.push({ categoria: c, total: 0 }); });
  const mayor = categorias[0]?.total || 1;
  const barras = categorias.map(({ categoria: c, total: tc }) => {
    const lim = limiteDe(c.id, d);
    const pasa = lim && tc > lim;
    const ancho = lim ? Math.min(100, (tc / lim) * 100) : (tc / mayor) * 100;
    return `
    <li class="fila-barra ${lim ? 'fila-barra--limite' : ''} ${pasa ? 'fila-barra--pasa' : ''}">
      <span class="fila-barra__nombre">${c.emoji} ${c.nombre}</span>
      <span class="barra"><span style="width:${Math.max(tc ? 3 : 0, ancho)}%; background: var(--${pasa ? 'rosa' : c.color}-fuerte)"></span></span>
      <span class="fila-barra__valor">${euros(tc)}${lim ? `<small> / ${euros(lim, { sinDecimales: lim % 100 === 0 })}</small>` : ''}</span>
    </li>`;
  }).join('');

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
          <span class="gasto__texto">${g.nota ? esc(g.nota) : c.nombre}<small>${[g.nota ? c.nombre : '', g.fijo ? `🔁 ${t('cada mes')}` : '',
            g.compartido ? `♥ ${t('tu mitad de {x}', { x: euros(g.total) })} · ${g.pagoYo ? t('pagaste tú') : t('pagó {nombre}', { nombre: pareja() })}` : ''].filter(Boolean).join(' · ')}</small></span>
          <span class="gasto__importe">${euros(g.importe)}</span>
          ${g.fijo ? '<span class="gasto__hueco"></span>' : g.compartido
            ? `<button class="boton-icono" type="button" data-borrar-medias="${g.compartidoId}" aria-label="${t('Borrar el gasto de {x}', { x: euros(g.total) })}" title="${t('Borrar')}">${icono('cerrar')}</button>`
            : `<button class="boton-icono" type="button" data-borrar-gasto="${g.id}" aria-label="${t('Borrar el gasto de {x}', { x: euros(g.importe) })}" title="${t('Borrar')}">${icono('cerrar')}</button>`}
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
      ${htmlBalance(d, total)}
      <div class="gastado">
        <p class="gastado__etiqueta">${t('Gastado')}</p>
        <p class="gastado__total">${euros(total)}</p>
        ${comparar ? `<p class="gastado__comparar">${comparar}</p>` : ''}
      </div>
      ${categorias.length ? `<ul class="filas-barra">${barras}</ul>` : `<p class="vacio">${t('Aún no hay gastos apuntados este mes.')}</p>`}
      ${lista ? `<p class="lista-sub">${tn(gastos.length, '{n} gasto', '{n} gastos')}</p><ul class="gastos">${lista}</ul>` : ''}
      ${htmlLimites(d)}
    </section>`;
}

// «Mis límites al mes»: un campo por categoría (vacío = sin límite).
function htmlLimites(d) {
  const lims = dineroDe(d).limites || {};
  const n = Object.values(lims).filter(Boolean).length;
  return `
    <details class="plegable limites" ${limitesAbiertos ? 'open' : ''}>
      <summary><span>🎯 ${t('Mis límites al mes')}${n ? ` <span class="contador">${n}</span>` : ''}</span></summary>
      <p class="nota-pie">${t('Lo que quieres gastar como mucho en cada cosa. Al apuntar un gasto te digo cuánto llevas, y la barra se pone rosa si te pasas.')}</p>
      <form class="limites__form" data-accion="limites" novalidate>
        ${CATEGORIAS.map((c) => `
          <label class="limites__fila"><span>${c.emoji} ${c.nombre}</span>
            <input class="campo campo--mini-importe" name="${c.id}" inputmode="decimal" autocomplete="off" placeholder="${t('sin límite')}"
              value="${lims[c.id] ? (lims[c.id] / 100).toLocaleString(locale(), { minimumFractionDigits: lims[c.id] % 100 ? 2 : 0 }) : ''}">
          </label>`).join('')}
        <button class="boton boton--mini" type="submit">${t('Guardar límites')}</button>
      </form>
    </details>`;
}

// ---------- Cada mes (gastos fijos) ----------

function htmlFijos(d) {
  const mes = mesDe(hoyISO());
  const fijos = (dineroDe(d).fijos || []).filter((f) => fijoActivo(f, mes) || f.desde > mes);
  const total = suma(fijos.filter((f) => fijoActivo(f, mes)));
  const proximos = proximosFijos(d);
  return `
    <section class="tarjeta" aria-labelledby="titulo-fijos">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo" id="titulo-fijos">🔁 ${t('Gastos de cada mes')}</h2>
        ${total ? `<span class="contador">${t('{x} al mes', { x: euros(total) })}</span>` : ''}
      </div>
      ${fijos.length ? `
        <ul class="gastos__lista">${fijos.sort((a, b) => a.dia - b.dia).map((f) => `
          <li class="gasto">
            <span class="gasto__emoji" aria-hidden="true">${categoria(f.categoria).emoji}</span>
            <span class="gasto__texto">${esc(f.nombre)}<small>${t('el día {n}', { n: f.dia })}</small></span>
            <span class="gasto__importe">${euros(f.importe)}</span>
            <button class="boton-icono" type="button" data-quitar-fijo="${f.id}" aria-label="${t('Dejar de contar «{x}»', { x: esc(f.nombre) })}" title="${t('Dejar de contarlo')}">${icono('cerrar')}</button>
          </li>`).join('')}</ul>
        ${proximos.length ? `<p class="nota-pie">${t('Aún te llega este mes: {x}', { x: proximos.map((g) => `${esc(g.nota)} (${g.fecha.slice(8).replace(/^0/, '')})`).join(', ') })}</p>` : ''}`
        : `<p class="vacio">${t('El alquiler, el gimnasio, las suscripciones… Apúntalos una vez y se cuentan solos cada mes, el día que toca.')}</p>`}
      <form class="nuevo-fijo" data-accion="fijo" novalidate>
        <p class="lista-sub">${t('Nuevo gasto de cada mes')}</p>
        <div class="nueva-hucha__campos">
          <input class="campo" name="nombre" maxlength="40" autocomplete="off" placeholder="${t('Por ejemplo: alquiler')}" aria-label="${t('Qué es')}">
          <input class="campo campo--mini-importe" name="importe" inputmode="decimal" autocomplete="off" placeholder="0,00 €" aria-label="${t('Importe en euros')}">
        </div>
        <div class="nueva-hucha__campos">
          <select class="campo" name="categoria" aria-label="${t('Categoría')}">
            ${CATEGORIAS.map((c) => `<option value="${c.id}" ${c.id === 'casa' ? 'selected' : ''}>${c.emoji} ${c.nombre}</option>`).join('')}
          </select>
          <label class="nuevo-fijo__dia">${t('el día')} <input class="campo campo--mini" type="number" name="dia" min="1" max="31" value="1"></label>
        </div>
        <button class="boton boton--suave" type="submit">${icono('mas')} ${t('Añadir')}</button>
      </form>
    </section>`;
}

// ---------- A medias con la pareja ----------

function htmlMedias() {
  if (!hayNosotros()) return '';
  const saldo = saldoConPareja();
  const lista = aMedias().slice(0, 8);
  const quien = pareja();
  const frase = saldo === 0 ? t('Estáis en paz.')
    : saldo > 0 ? t('{nombre} te debe {x}', { nombre: quien, x: euros(saldo) })
      : t('Le debes {x} a {nombre}', { nombre: quien, x: euros(-saldo) });
  return `
    <section class="tarjeta medias" aria-labelledby="titulo-medias">
      <h2 class="tarjeta__titulo" id="titulo-medias">♥ ${t('Cuentas con {nombre}', { nombre: quien })}</h2>
      <p class="medias__saldo medias__saldo--${saldo === 0 ? 'paz' : saldo > 0 ? 'te-deben' : 'debes'}">${frase}</p>
      ${saldo !== 0 ? `<button class="boton boton--mini" type="button" data-saldar>${saldo < 0 ? t('Ya le he pagado') : t('Ya me ha pagado')}</button>` : ''}
      <p class="nota-pie">${t('Marca «A medias» al apuntar un gasto: a cada uno le cuenta su mitad y aquí veis quién debe a quién.')}</p>
      ${lista.length ? `
        <ul class="gastos__lista">${lista.map((g) => `
          <li class="gasto">
            <span class="gasto__emoji" aria-hidden="true">${g.tipo === 'saldo' ? '🤝' : categoria(g.categoria).emoji}</span>
            <span class="gasto__texto">${g.tipo === 'saldo' ? t('Cuentas saldadas') : (g.nota ? esc(g.nota) : categoria(g.categoria).nombre)}<small>${esc(fechaCorta(desdeISO(g.fecha)))} · ${g.por === yoSoy() ? t('pagaste tú') : t('pagó {nombre}', { nombre: quien })}</small></span>
            <span class="gasto__importe">${euros(g.importe)}</span>
            <button class="boton-icono" type="button" data-borrar-medias="${g.id}" aria-label="${t('Borrar el gasto de {x}', { x: euros(g.importe) })}" title="${t('Borrar')}">${icono('cerrar')}</button>
          </li>`).join('')}</ul>` : ''}
    </section>`;
}

// Ganado − gastado del mes: tres cifras y una barra que se llena con lo gastado.
function htmlBalance(d, gastado) {
  const ganado = ganadoEn(mesVisto, d);
  if (!ganado) {
    return `<p class="nota-pie balance-vacio">${t('Pon lo que ganas al mes en «Lo que gano» y verás aquí cuánto te queda.')}</p>`;
  }
  const queda = ganado - gastado;
  const pct = Math.min(100, Math.round((gastado / ganado) * 100));
  return `
    <div class="balance">
      <div class="balance__cifra"><p class="gastado__etiqueta">${t('Ganado')}</p><p class="balance__valor">${euros(ganado, { sinDecimales: ganado % 100 === 0 })}</p></div>
      <div class="balance__cifra"><p class="gastado__etiqueta">${t('Gastado')}</p><p class="balance__valor">${euros(gastado)}</p></div>
      <div class="balance__cifra balance__cifra--${queda >= 0 ? 'bien' : 'mal'}"><p class="gastado__etiqueta">${t(queda >= 0 ? 'Te queda' : 'Te pasas')}</p><p class="balance__valor">${euros(Math.abs(queda))}</p></div>
    </div>
    <div class="barra barra--gruesa" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${t('Gastado de lo ganado')}">
      <span style="width:${pct}%; background: var(--${queda >= 0 ? 'verde' : 'rosa'}-fuerte)"></span>
    </div>
    <p class="nota-pie balance__nota">${t('Has gastado el {p} % de lo que has ganado este mes.', { p: Math.round((gastado / ganado) * 100) })}</p>`;
}

// ---------- Lo que gano ----------

function htmlGano(d) {
  const sueldo = sueldoDe(mesVisto, d);
  const extras = ingresosSueltos(mesVisto, d).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const desde = [...(dineroDe(d).sueldos || [])].filter((s) => s.desde <= mesVisto).sort((a, b) => a.desde.localeCompare(b.desde)).at(-1)?.desde;
  return `
    <section class="tarjeta" aria-labelledby="titulo-gano">
      <h2 class="tarjeta__titulo" id="titulo-gano">${t('Lo que gano')}</h2>
      <form class="gano-sueldo" data-accion="sueldo" novalidate>
        <label class="campo-etiqueta" for="campo-sueldo">${t('Mi sueldo al mes (lo que me entra limpio)')}</label>
        <div class="ajuste-fila__control">
          <input class="campo campo--mini-importe" id="campo-sueldo" name="importe" inputmode="decimal" autocomplete="off" placeholder="0,00 €" value="${sueldo ? (sueldo / 100).toLocaleString(locale(), { minimumFractionDigits: sueldo % 100 ? 2 : 0 }) : ''}">
          <button class="boton boton--mini" type="submit">${t('Guardar')}</button>
        </div>
        <p class="nota-pie">${sueldo && desde
          ? t('Se repite cada mes desde {mes}. Si cambia, ponlo nuevo: los meses anteriores se quedan como estaban.', { mes: tituloMes(desde) })
          : t('Se repite solo cada mes. Si cambia, lo pones nuevo y los meses anteriores se quedan como estaban.')}</p>
      </form>
      <form class="gano-extra" data-accion="ingreso" novalidate>
        <p class="lista-sub">${t('Un ingreso suelto')}</p>
        <div class="nueva-hucha__campos">
          <input class="campo campo--mini-importe" name="importe" inputmode="decimal" autocomplete="off" placeholder="0,00 €" aria-label="${t('Importe del ingreso')}">
          <input class="campo" name="nota" maxlength="60" autocomplete="off" placeholder="${t('Por ejemplo: paga extra, una venta…')}" aria-label="${t('Nota del ingreso')}">
          <input class="campo campo--fecha" name="fecha" type="date" value="${hoyISO()}" aria-label="${t('Fecha')}">
        </div>
        <button class="boton boton--suave" type="submit">${icono('mas')} ${t('Añadir ingreso')}</button>
      </form>
      ${extras.length ? `
        <ul class="gastos__lista ingresos">${extras.map((x) => `
          <li class="gasto">
            <span class="gasto__emoji" aria-hidden="true">💶</span>
            <span class="gasto__texto">${x.nota ? esc(x.nota) : t('Ingreso')}<small>${esc(fechaCorta(desdeISO(x.fecha)))}</small></span>
            <span class="gasto__importe gasto__importe--entra">+${euros(x.importe)}</span>
            <button class="boton-icono" type="button" data-borrar-ingreso="${x.id}" aria-label="${t('Borrar el ingreso de {x}', { x: euros(x.importe) })}" title="${t('Borrar')}">${icono('cerrar')}</button>
          </li>`).join('')}</ul>` : ''}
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
        ${htmlMedias()}
        ${htmlGano(d)}
        ${htmlFijos(d)}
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
        const nota = f.nota.value.trim();
        const texto = t('Apuntado: {x} en {c}.', { x: euros(importe), c: categoria(cat).nombre });
        mesVisto = mesDe(fecha);
        if (f.fijo.checked) {
          cambiar((d) => {
            asegurar(d).fijos.push({ id, nombre: nota || categoria(cat).nombre, importe, categoria: cat, dia: Number(fecha.slice(8)), desde: mesDe(fecha) });
          });
          aviso = { tipo: 'ok', texto: `${texto} ${t('Se contará solo cada mes, el día {n}.', { n: Number(fecha.slice(8)) })}`, deshacer: `f:${id}` };
        } else if (f.medias?.checked) {
          const g = { id, tipo: 'gasto', fecha, importe, categoria: cat, nota, por: yoSoy(), creado: Date.now() };
          aviso = { tipo: 'ok', texto: `${texto} ${t('A medias: tu parte son {x}.', { x: euros(miMitad(g)) })}`, deshacer: `m:${id}` };
          guardarGastoCompartido(g).then((error) => {
            if (!error) return;
            aviso = { tipo: 'error', texto: error === 'sin-nube' ? t('Para apuntar gastos a medias hace falta conexión.') : t('No se ha podido guardar. Inténtalo otra vez.') };
            pintar();
          });
        } else {
          cambiar((d) => { asegurar(d).gastos.push({ id, fecha, importe, categoria: cat, nota }); });
          aviso = { tipo: 'ok', texto, deshacer: id };
        }
        // ¿Lleva límite esa categoría? Cuánto llevas este mes.
        const lim = limiteDe(cat);
        if (lim) {
          const llevo = gastadoEnCategoria(cat, mesDe(fecha)) + (f.medias?.checked && !f.fijo.checked ? Math.ceil(importe / 2) : 0);
          aviso.limite = {
            pasa: llevo > lim,
            texto: llevo > lim
              ? t('Te has pasado del límite de {c}: llevas {x} de {y}.', { c: categoria(cat).nombre, x: euros(llevo), y: euros(lim) })
              : t('Llevas {x} de {y} en {c}.', { c: categoria(cat).nombre, x: euros(llevo), y: euros(lim) }),
          };
        }
        pintar('#gasto-importe');
      } else if (f.dataset.accion === 'sueldo') {
        const texto = f.importe.value.trim();
        const importe = texto ? aCentimos(texto) : 0;
        if (importe === null) { f.importe.classList.add('campo--mal'); f.importe.focus(); return; }
        // Vale desde el mes que se ve: los anteriores no cambian.
        const desde = mesVisto;
        cambiar((d) => {
          const din = asegurar(d);
          din.sueldos = din.sueldos.filter((s) => s.desde !== desde);
          din.sueldos.push({ desde, importe });
        });
        pintar('#campo-sueldo');
      } else if (f.dataset.accion === 'ingreso') {
        const importe = aCentimos(f.importe.value);
        if (!importe) { f.importe.classList.add('campo--mal'); f.importe.focus(); return; }
        const fecha = f.fecha.value || hoyISO();
        cambiar((d) => { asegurar(d).ingresos.push({ id: nuevoId(), fecha, importe, nota: f.nota.value.trim() }); });
        mesVisto = mesDe(fecha);
        pintar('.gano-extra [name="importe"]');
      } else if (f.dataset.accion === 'aporte') {
        const importe = aCentimos(f.importe.value);
        if (!importe) { f.importe.classList.add('campo--mal'); f.importe.focus(); return; }
        const signo = e.submitter?.value === 'sacar' ? -1 : 1;
        cambiar((d) => {
          const h = asegurar(d).huchas.find((x) => x.id === f.dataset.id);
          if (h) h.aportes.push({ id: nuevoId(), fecha: hoyISO(), importe: signo * importe });
        });
        pintar(`form[data-id="${f.dataset.id}"] input`);
      } else if (f.dataset.accion === 'limites') {
        const nuevos = {};
        for (const c of CATEGORIAS) {
          const v = f[c.id].value.trim();
          if (!v) continue;
          const n = aCentimos(v);
          if (n === null) { f[c.id].classList.add('campo--mal'); f[c.id].focus(); return; }
          if (n) nuevos[c.id] = n;
        }
        cambiar((d) => { asegurar(d).limites = nuevos; });
        limitesAbiertos = false;
        pintar('#titulo-mes-dinero');
      } else if (f.dataset.accion === 'fijo') {
        const nombre = f.nombre.value.trim();
        const importe = aCentimos(f.importe.value);
        if (!nombre) { f.nombre.classList.add('campo--mal'); f.nombre.focus(); return; }
        if (!importe) { f.importe.classList.add('campo--mal'); f.importe.focus(); return; }
        const dia = Math.min(31, Math.max(1, Number(f.dia.value) || 1));
        cambiar((d) => { asegurar(d).fijos.push({ id: nuevoId(), nombre, importe, categoria: f.categoria.value, dia, desde: mesDe(hoyISO()) }); });
        pintar('.nuevo-fijo [name="nombre"]');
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
        if (id.startsWith('m:')) borrarGastoCompartido(id.slice(2));
        else if (id.startsWith('f:')) cambiar((d) => { asegurar(d).fijos = d.dinero.fijos.filter((x) => x.id !== id.slice(2)); });
        else cambiar((d) => { asegurar(d).gastos = d.dinero.gastos.filter((g) => g.id !== id); });
        aviso = null;
        pintar('#gasto-importe');
      } else if (b('[data-borrar-medias]')) {
        const id = b('[data-borrar-medias]').dataset.borrarMedias;
        if (!confirm(t('¿Borrar este gasto a medias? También desaparece para {nombre}.', { nombre: nombrePareja() || t('tu pareja') }))) return;
        borrarGastoCompartido(id);
      } else if (b('[data-saldar]')) {
        const saldo = saldoConPareja();
        if (!saldo) return;
        // Si le debo yo, pago yo; si me debe, paga la pareja.
        const por = saldo < 0 ? yoSoy() : otroEs();
        if (!confirm(saldo < 0 ? t('¿Ya le has pagado {x} a {nombre}?', { x: euros(-saldo), nombre: nombrePareja() || t('tu pareja') })
          : t('¿{nombre} ya te ha pagado {x}?', { x: euros(saldo), nombre: nombrePareja() || t('tu pareja') }))) return;
        guardarGastoCompartido({ id: nuevoId(), tipo: 'saldo', fecha: hoyISO(), importe: Math.abs(saldo), por, creado: Date.now() });
      } else if (b('[data-quitar-fijo]')) {
        const id = b('[data-quitar-fijo]').dataset.quitarFijo;
        const f = (dineroDe().fijos || []).find((x) => x.id === id);
        if (!f || !confirm(t('¿Dejar de contar «{x}» cada mes? Lo de los meses pasados se queda.', { x: f.nombre }))) return;
        const mes = mesDe(hoyISO());
        cambiar((d) => {
          const din = asegurar(d);
          const x = din.fijos.find((y) => y.id === id);
          // Si este mes ya ha tocado, este mes se queda; si no, se acaba el mes anterior. Si aún no había empezado, se borra.
          const hasta = Number(hoyISO().slice(8)) >= x.dia ? mes : moverMes(mes, -1);
          if (hasta < x.desde) din.fijos = din.fijos.filter((y) => y.id !== id);
          else x.hasta = hasta;
        });
        pintar('#titulo-fijos');
      } else if (b('[data-borrar-gasto]')) {
        const id = b('[data-borrar-gasto]').dataset.borrarGasto;
        cambiar((d) => { asegurar(d).gastos = d.dinero.gastos.filter((g) => g.id !== id); });
        pintar();
      } else if (b('[data-borrar-ingreso]')) {
        const id = b('[data-borrar-ingreso]').dataset.borrarIngreso;
        cambiar((d) => { asegurar(d).ingresos = d.dinero.ingresos.filter((x) => x.id !== id); });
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

    lienzo.addEventListener('toggle', (e) => { if (e.target.classList?.contains('limites')) limitesAbiertos = e.target.open; }, true);

    // Lo de la pareja (gastos a medias) llega por su lado.
    const repintar = () => {
      if (!lienzo.isConnected) { dejar1(); dejar2(); return; }
      const activo = document.activeElement;
      if (lienzo.contains(activo) && activo.matches('input, textarea, select')) return;
      pintar();
    };
    const dejar1 = alCambiarNosotros(repintar);
    const dejar2 = alCambiar((tipo) => { if (tipo === 'remoto') repintar(); });

    pintar();
  },
};
