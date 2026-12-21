// PROGRESO · cifras del año, mapa de 365 días (tareas hechas + hábitos
// marcados), actividad por mes, hábitos de los últimos 30 días y cómo
// me siento en cada área.

import { cabecera, esc } from '../ui.js';
import { datos } from '../store.js';
import {
  aISO, hoyISO, sumarDias, diasEntre, fechaLarga, nombreMes, DIAS_CORTOS,
} from '../fechas.js';
import { actividadPorDia, nivelActividad, rachaActiva, progresoObjetivo } from '../calculos.js';
import { tr, tn } from '../i18n.js';
import { gastosDelMes, mesDe, porCategoria, euros, suma, dineroDe, totalAhorrado } from '../dinero.js';

import { anioPlan, objetivosDe } from '../anio.js';
import { monigoteSVG, miMonigote } from '../juegos.js';
import { ANIMOS } from './revision.js';

const DOCE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const mesCorto = (i) => nombreMes(i, 'short').replace('.', '');
const mesLargo = (i) => nombreMes(i, 'long');

let anio = null; // año que se está viendo
let vistaMapa = 'actividad'; // 'actividad' | 'animo'

function detalleDia(a) {
  if (!a) return tr('sin actividad');
  const partes = [];
  if (a.tareas) partes.push(tn(a.tareas, '{n} tarea hecha', '{n} tareas hechas'));
  if (a.habitos) partes.push(tn(a.habitos, '{n} hábito', '{n} hábitos'));
  return partes.join(' · ');
}

// ---------- Mapa de 365 días ----------

function mapa(actividad, hoy, animos = {}) {
  const conAnimo = vistaMapa === 'animo';
  const primero = new Date(anio, 0, 1);
  const desfase = (primero.getDay() + 6) % 7; // 0 = lunes
  const totalDias = diasEntre(primero, new Date(anio + 1, 0, 1));
  const semanas = Math.ceil((totalDias + desfase) / 7);

  const celdas = [];
  const etiquetasMes = [];
  for (let n = 0; n < totalDias; n += 1) {
    const f = sumarDias(primero, n);
    const iso = aISO(f);
    const col = Math.floor((n + desfase) / 7) + 2; // la columna 1 es la de L/X/V
    const fila = ((n + desfase) % 7) + 2;          // la fila 1 es la de los meses
    if (f.getDate() === 1) {
      etiquetasMes.push(`<span class="mapa__mes" style="grid-column: ${col} / span 3; grid-row: 1">${mesCorto(f.getMonth())}</span>`);
    }
    const a = actividad[iso];
    const futuro = iso > hoy;
    const an = ANIMOS.find((x) => x.n === animos[iso]);
    const clases = ['mapa__dia', conAnimo ? `mapa__dia--a${an ? an.n : 0}` : `mapa__dia--n${nivelActividad(a?.total)}`];
    if (futuro) clases.push('mapa__dia--futuro');
    if (iso === hoy) clases.push('mapa__dia--hoy');
    const tip = `${fechaLarga(f)}: ${futuro ? tr('aún no ha llegado') : conAnimo ? (an ? `${an.cara} ${an.nombre}` : tr('sin apuntar')) : detalleDia(a)}`;
    celdas.push(`<span class="${clases.join(' ')}" style="grid-column: ${col}; grid-row: ${fila}" data-tip="${esc(tip)}"></span>`);
  }

  const diasSemana = [DIAS_CORTOS[0], '', DIAS_CORTOS[2], '', DIAS_CORTOS[4], '', ''].map((d, i) =>
    `<span class="mapa__semana" style="grid-column: 1; grid-row: ${i + 2}">${d}</span>`).join('');

  return `
    <div class="mapa-scroll" tabindex="0" aria-label="${tr('Mapa de actividad de {anio}; desliza para ver todo el año', { anio })}">
      <div class="mapa" style="--semanas: ${semanas}" role="img"
        aria-label="${tr('Mapa de {anio}: {n} días con actividad', { anio, n: Object.keys(actividad).filter((k) => k.startsWith(`${anio}-`)).length })}">
        ${etiquetasMes.join('')}${diasSemana}${celdas.join('')}
      </div>
    </div>
    ${conAnimo ? `
    <div class="mapa-leyenda mapa-leyenda--animo" aria-hidden="true">
      ${ANIMOS.map((x) => `<span class="mapa-leyenda__animo"><span class="mapa__dia mapa__dia--a${x.n}"></span>${x.cara}</span>`).join('')}
    </div>` : `
    <div class="mapa-leyenda" aria-hidden="true">
      <span>${tr('Menos')}</span>
      ${[0, 1, 2, 3, 4].map((n) => `<span class="mapa__dia mapa__dia--n${n}"></span>`).join('')}
      <span>${tr('Más')}</span>
    </div>`}`;
}

// ---------- Actividad por mes ----------

function mejorMesDe(actividad) {
  const totales = DOCE.map(() => 0);
  Object.entries(actividad).forEach(([iso, a]) => { if (iso.startsWith(`${anio}-`)) totales[Number(iso.slice(5, 7)) - 1] += a.total; });
  const maximo = Math.max(...totales);
  return maximo >= 10 ? mesLargo(totales.indexOf(maximo)) : '';
}

function porMes(actividad) {
  const totales = DOCE.map(() => 0);
  Object.entries(actividad).forEach(([iso, a]) => {
    if (iso.startsWith(`${anio}-`)) totales[Number(iso.slice(5, 7)) - 1] += a.total;
  });
  const maximo = Math.max(...totales);
  const mejor = maximo ? totales.indexOf(maximo) : -1;

  const barras = totales.map((t, i) => `
    <div class="mes ${i === mejor ? 'mes--mejor' : ''}" data-tip="${mesLargo(i)}: ${tn(t, '{n} acción', '{n} acciones')}">
      ${i === mejor ? `<span class="mes__monigote">${monigoteSVG(miMonigote(), { tam: 30, anim: 'parpadea', mascota: false, corona: true })}</span>` : ''}
      <span class="mes__valor">${i === mejor ? t : ''}</span>
      <span class="mes__barra" style="height: ${maximo ? Math.max((t / maximo) * 100, t ? 4 : 0) : 0}%"></span>
      <span class="mes__nombre" aria-hidden="true">${mesCorto(i)[0].toUpperCase()}</span>
    </div>`).join('');

  return `
    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${tr('Mes a mes')}</h2>
        <span class="contador">${mejor >= 0 ? tr('Mejor: {mes}', { mes: mesLargo(mejor) }) : tr('Aún sin datos')}</span>
      </div>
      <div class="meses" role="img" aria-label="${tr('Acciones por mes en {anio}:', { anio })} ${totales.map((t, i) => `${mesLargo(i)} ${t}`).join(', ')}">${barras}</div>
      <p class="nota-pie">${tr('Acciones = tareas hechas + hábitos marcados.')}</p>
    </section>`;
}

// El monigote comenta tus números en un bocadillo.
function bocadillo({ racha, diasActivos, media, conseguidos, mejorMes }) {
  let texto;
  if (racha >= 3) texto = tr('¡Llevas {n} días seguidos haciendo cosas! No sueltes la racha.', { n: racha });
  else if (conseguidos) texto = tn(conseguidos, '¡Ya has conseguido {n} objetivo este año! Mira cuánto has avanzado.', '¡Ya has conseguido {n} objetivos este año! Mira cuánto has avanzado.');
  else if (mejorMes) texto = tr('Tu mejor mes hasta ahora: {mes}. ¿Lo superamos?', { mes: mejorMes });
  else if (media) texto = tr('Tus objetivos van por el {p} % de media. ¡Paso a paso!', { p: media });
  else if (diasActivos) texto = tn(diasActivos, 'Ya tienes {n} día activo en el mapa. ¡A por más!', 'Ya tienes {n} días activos en el mapa. ¡A por más!');
  else texto = tr('Cada tarea hecha y cada hábito marcado pintan un cuadrito del mapa. ¿Empezamos?');
  return `
    <section class="monigote-dice" aria-label="${tr('Tu monigote dice')}">
      <span class="monigote-dice__figura">${monigoteSVG(miMonigote(), { tam: 92, anim: racha >= 3 || conseguidos ? 'celebra' : 'saluda', mascota: true })}</span>
      <p class="monigote-dice__bocadillo">${texto}</p>
    </section>`;
}

// ---------- Hábitos: últimos 30 días ----------

function habitos30(d) {
  const hoy = new Date();
  const ultimos = Array.from({ length: 30 }, (_, i) => aISO(sumarDias(hoy, -i)));
  const filas = d.habitos.map((h) => {
    const hechos = ultimos.filter((iso) => d.registrosHabitos[h.id]?.[iso]).length;
    const esperados = Math.max(1, Math.round(((h.metaSemanal || 7) / 7) * 30));
    const pct = Math.min(100, Math.round((hechos / esperados) * 100));
    return `
      <li class="fila-barra" data-tip="${esc(h.nombre)}: ${tr('{x} de {y} días previstos', { x: hechos, y: esperados })}">
        <span class="fila-barra__nombre">${esc(h.nombre)}</span>
        <span class="barra"><span style="width: ${pct}%; background: var(--${h.color}-fuerte)"></span></span>
        <span class="fila-barra__valor">${pct}%</span>
      </li>`;
  }).join('');

  return `
    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${tr('Hábitos')}</h2>
        <span class="contador">${tr('últimos 30 días')}</span>
      </div>
      ${d.habitos.length
        ? `<ul class="filas-barra">${filas}</ul><p class="nota-pie">${tr('El % compara los días marcados con tu meta semanal.')}</p>`
        : `<p class="vacio">${tr('Cuando tengas hábitos, aquí verás cómo los cumples.')}</p>`}
    </section>`;
}

// ---------- Tu dinero: gastado este mes y ahorrado en las huchas ----------

function tarjetaDinero(d) {
  const hoy = hoyISO();
  const gastos = gastosDelMes(mesDe(hoy), d);
  const categorias = porCategoria(gastos);
  const mayor = categorias[0]?.total || 1;
  const { huchas } = dineroDe(d);
  const filas = categorias.slice(0, 5).map(({ categoria: c, total }) => `
    <li class="fila-barra">
      <span class="fila-barra__nombre">${c.emoji} ${c.nombre}</span>
      <span class="barra"><span style="width: ${Math.max(3, (total / mayor) * 100)}%; background: var(--${c.color}-fuerte)"></span></span>
      <span class="fila-barra__valor">${euros(total, { sinDecimales: true })}</span>
    </li>`).join('');
  return `
    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${tr('Tu dinero')}</h2>
        <a class="enlace-suave" href="#/dinero">${tr('Ver dinero')}</a>
      </div>
      ${gastos.length || huchas.length ? `
        <p class="dinero-resumen"><span>${tr('Gastado este mes')} <strong>${euros(suma(gastos))}</strong></span>${huchas.length ? `<span>${tr('Ahorrado')} <strong>${euros(totalAhorrado(d))}</strong></span>` : ''}</p>
        ${filas ? `<ul class="filas-barra">${filas}</ul>` : ''}`
        : `<p class="vacio">${tr('Apunta tus gastos y crea tus huchas en <a href="#/dinero">Dinero</a> y aquí verás el resumen.')}</p>`}
    </section>`;
}

// ---------- Página completa ----------

function html() {
  const d = datos();
  const hoy = hoyISO();
  const actividad = actividadPorDia(d);

  // Años para elegir: siempre el del plan, y cualquier otro con actividad.
  const ANIO_PLAN = anioPlan(d);
  const anios = [...new Set([ANIO_PLAN, ...Object.keys(actividad).map((iso) => Number(iso.slice(0, 4)))])].sort();
  if (!anios.includes(anio)) {
    // Por defecto el del plan; pero si aún no tiene nada y este año sí, se ve este año.
    const anioActual = new Date().getFullYear();
    const hayPlan = Object.keys(actividad).some((iso) => iso.startsWith(`${ANIO_PLAN}-`));
    anio = !hayPlan && anios.includes(anioActual) ? anioActual : ANIO_PLAN;
  }

  // Los objetivos del año que se ve (en un año sin objetivos propios, los del plan).
  const objs = objetivosDe(anio, d).length || anio !== new Date().getFullYear() ? objetivosDe(anio, d) : objetivosDe(ANIO_PLAN, d);
  const media = objs.length ? Math.round(objs.reduce((s, o) => s + progresoObjetivo(o), 0) / objs.length) : 0;
  const conseguidos = objs.filter((o) => progresoObjetivo(o) === 100).length;
  const diasActivos = Object.keys(actividad).filter((iso) => iso.startsWith(`${anio}-`)).length;
  const racha = rachaActiva(actividad);

  const cifra = (color, etiqueta, valor) => `
    <div class="cifra" style="background: var(--${color})">
      <p class="cifra__etiqueta">${etiqueta}</p>
      <p class="cifra__valor">${valor}</p>
    </div>`;

  return `
    ${cabecera({ etiqueta: 'Progreso', titulo: 'Cada día *cuenta*' })}

    ${bocadillo({ racha, diasActivos, media, conseguidos, mejorMes: mejorMesDe(actividad) })}

    <section class="cifras" aria-label="${tr('Resumen del año')}">
      ${cifra('amarillo', tr('Avance general'), `${media}<small>%</small>`)}
      ${cifra('rosa', tr('Objetivos conseguidos'), `${conseguidos}<small>/${objs.length}</small>`)}
      ${cifra('azul', tr('Días activos {anio}', { anio }), `${diasActivos}`)}
      ${cifra('verde', tr('Racha activa'), `${racha}<small> ${tn(racha, 'día', 'días')}</small>`)}
    </section>

    <section class="tarjeta mapa-tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${anio === ANIO_PLAN ? tr('{n} días de <em>{anio}</em>', { n: diasEntre(new Date(anio, 0, 1), new Date(anio + 1, 0, 1)), anio }) : tr('Tu <em>{anio}</em>', { anio })}</h2>
        ${anios.length > 1
          ? `<div class="filtros" role="group" aria-label="${tr('Elegir año')}">${anios.map((a) => `<button class="filtro" type="button" data-anio="${a}" aria-pressed="${a === anio}">${a}</button>`).join('')}</div>`
          : `<span class="contador">${tr('un cuadrito por día')}</span>`}
      </div>
      <div class="filtros mapa-vista" role="group" aria-label="${tr('Qué ver en el mapa')}">
        <button class="filtro" type="button" data-vista-mapa="actividad" aria-pressed="${vistaMapa === 'actividad'}">✓ ${tr('Lo que hago')}</button>
        <button class="filtro" type="button" data-vista-mapa="animo" aria-pressed="${vistaMapa === 'animo'}">🙂 ${tr('Cómo me siento')}</button>
      </div>
      ${mapa(actividad, hoy, d.animos || {})}
      ${vistaMapa === 'animo' ? `<p class="nota-pie">${Object.keys(d.animos || {}).length
        ? tr('Cada día con la carita que elegiste en Inicio. Pasa el dedo o el ratón por un día para verla.')
        : tr('Elige cada día una carita en Inicio («¿Cómo estás hoy?») y aquí verás tus semanas buenas y las difíciles.')}</p>`
      : anio === ANIO_PLAN && hoy < `${ANIO_PLAN}-01-01`
        ? `<p class="nota-pie">${tr('Tu mapa empieza a llenarse el 1 de enero. Cada tarea hecha y cada hábito marcado oscurecen su día.')}</p>`
        : `<p class="nota-pie">${tr('Cada tarea hecha y cada hábito marcado oscurecen su día. Pasa el dedo o el ratón por un día para ver el detalle.')}</p>`}
    </section>

    <div class="progreso-rejilla">
      ${porMes(actividad)}
      ${habitos30(d)}
      ${tarjetaDinero(d)}
    </div>

    <div class="tooltip" role="tooltip" hidden></div>`;
}

// ---------- Interacción ----------

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus();
      // En el móvil el mapa se desliza: lo colocamos en el mes actual.
      const scroll = lienzo.querySelector('.mapa-scroll');
      const hoyCelda = lienzo.querySelector('.mapa__dia--hoy');
      if (scroll && hoyCelda && scroll.scrollWidth > scroll.clientWidth) {
        scroll.scrollLeft = hoyCelda.offsetLeft - scroll.clientWidth / 2;
      }
    };

    // Etiqueta flotante con el detalle (ratón y toque).
    const mostrarTip = (e) => {
      const tooltip = lienzo.querySelector('.tooltip');
      const objetivo = e.target.closest('[data-tip]');
      if (!tooltip) return;
      if (!objetivo) { tooltip.hidden = true; return; }
      tooltip.textContent = objetivo.dataset.tip;
      tooltip.hidden = false;
      const r = objetivo.getBoundingClientRect();
      const ancho = tooltip.offsetWidth;
      const x = Math.min(Math.max(8, r.left + r.width / 2 - ancho / 2), window.innerWidth - ancho - 8);
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${Math.max(8, r.top - tooltip.offsetHeight - 8)}px`;
    };
    const ocultarTip = () => {
      // Si ya se cambió de sección, deja de escuchar.
      if (!lienzo.isConnected) { window.removeEventListener('scroll', ocultarTip); return; }
      const t = lienzo.querySelector('.tooltip');
      if (t) t.hidden = true;
    };
    lienzo.addEventListener('mouseover', mostrarTip);
    lienzo.addEventListener('mouseleave', ocultarTip);
    window.addEventListener('scroll', ocultarTip, { passive: true });

    lienzo.addEventListener('click', (e) => {
      const v = e.target.closest('[data-vista-mapa]');
      if (v) {
        vistaMapa = v.dataset.vistaMapa;
        pintar(`[data-vista-mapa="${vistaMapa}"]`);
        return;
      }
      const b = e.target.closest('[data-anio]');
      if (b) {
        anio = Number(b.dataset.anio);
        pintar(`[data-anio="${anio}"]`);
        return;
      }
      mostrarTip(e); // en pantallas táctiles, tocar muestra el detalle
    });

    pintar();
  },
};
