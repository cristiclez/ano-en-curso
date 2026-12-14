// PROGRESO · cifras del año, mapa de 365 días (tareas hechas + hábitos
// marcados), actividad por mes, hábitos de los últimos 30 días y cómo
// me siento en cada área.

import { cabecera, esc } from '../ui.js';
import { datos } from '../store.js';
import { AREAS } from '../areas.js';
import { aISO, hoyISO, sumarDias, diasEntre, fechaLarga } from '../fechas.js';
import { actividadPorDia, nivelActividad, rachaActiva, progresoObjetivo } from '../calculos.js';

const ANIO_PLAN = 2027;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

let anio = null; // año que se está viendo

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function detalleDia(a) {
  if (!a) return 'sin actividad';
  const partes = [];
  if (a.tareas) partes.push(plural(a.tareas, 'tarea hecha', 'tareas hechas'));
  if (a.habitos) partes.push(plural(a.habitos, 'hábito', 'hábitos'));
  return partes.join(' · ');
}

// ---------- Mapa de 365 días ----------

function mapa(actividad, hoy) {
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
      etiquetasMes.push(`<span class="mapa__mes" style="grid-column: ${col} / span 3; grid-row: 1">${MESES[f.getMonth()]}</span>`);
    }
    const a = actividad[iso];
    const futuro = iso > hoy;
    const clases = ['mapa__dia', `mapa__dia--n${nivelActividad(a?.total)}`];
    if (futuro) clases.push('mapa__dia--futuro');
    if (iso === hoy) clases.push('mapa__dia--hoy');
    const tip = `${fechaLarga(f)}: ${futuro ? 'aún no ha llegado' : detalleDia(a)}`;
    celdas.push(`<span class="${clases.join(' ')}" style="grid-column: ${col}; grid-row: ${fila}" data-tip="${esc(tip)}"></span>`);
  }

  const diasSemana = ['L', '', 'X', '', 'V', '', ''].map((d, i) =>
    `<span class="mapa__semana" style="grid-column: 1; grid-row: ${i + 2}">${d}</span>`).join('');

  return `
    <div class="mapa-scroll" tabindex="0" aria-label="Mapa de actividad de ${anio}; desliza para ver todo el año">
      <div class="mapa" style="--semanas: ${semanas}" role="img"
        aria-label="Mapa de ${anio}: ${Object.keys(actividad).filter((k) => k.startsWith(`${anio}-`)).length} días con actividad">
        ${etiquetasMes.join('')}${diasSemana}${celdas.join('')}
      </div>
    </div>
    <div class="mapa-leyenda" aria-hidden="true">
      <span>Menos</span>
      ${[0, 1, 2, 3, 4].map((n) => `<span class="mapa__dia mapa__dia--n${n}"></span>`).join('')}
      <span>Más</span>
    </div>`;
}

// ---------- Actividad por mes ----------

function porMes(actividad) {
  const totales = MESES.map(() => 0);
  Object.entries(actividad).forEach(([iso, a]) => {
    if (iso.startsWith(`${anio}-`)) totales[Number(iso.slice(5, 7)) - 1] += a.total;
  });
  const maximo = Math.max(...totales);
  const mejor = maximo ? totales.indexOf(maximo) : -1;

  const barras = totales.map((t, i) => `
    <div class="mes" data-tip="${MESES_LARGOS[i]}: ${plural(t, 'acción', 'acciones')}">
      <span class="mes__valor">${i === mejor ? t : ''}</span>
      <span class="mes__barra" style="height: ${maximo ? Math.max((t / maximo) * 100, t ? 4 : 0) : 0}%"></span>
      <span class="mes__nombre" aria-hidden="true">${MESES[i][0].toUpperCase()}</span>
    </div>`).join('');

  return `
    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">Mes a mes</h2>
        <span class="contador">${mejor >= 0 ? `Mejor: ${MESES_LARGOS[mejor]}` : 'Aún sin datos'}</span>
      </div>
      <div class="meses" role="img" aria-label="Acciones por mes en ${anio}: ${totales.map((t, i) => `${MESES_LARGOS[i]} ${t}`).join(', ')}">${barras}</div>
      <p class="nota-pie">Acciones = tareas hechas + hábitos marcados.</p>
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
      <li class="fila-barra" data-tip="${esc(h.nombre)}: ${hechos} de ${esperados} días previstos">
        <span class="fila-barra__nombre">${esc(h.nombre)}</span>
        <span class="barra"><span style="width: ${pct}%; background: var(--${h.color}-fuerte)"></span></span>
        <span class="fila-barra__valor">${pct}%</span>
      </li>`;
  }).join('');

  return `
    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">Hábitos</h2>
        <span class="contador">últimos 30 días</span>
      </div>
      ${d.habitos.length
        ? `<ul class="filas-barra">${filas}</ul><p class="nota-pie">El % compara los días marcados con tu meta semanal.</p>`
        : '<p class="vacio">Cuando tengas hábitos, aquí verás cómo los cumples.</p>'}
    </section>`;
}

// ---------- Cómo me siento en cada área ----------

function ruedaAreas(d) {
  const conNota = AREAS.filter((a) => d.areas[a.id]?.puntuacion);
  const filas = AREAS.map((a) => {
    const nota = d.areas[a.id]?.puntuacion;
    return `
      <li class="fila-barra" data-tip="${a.nombre}: ${nota ? `${nota} de 10` : 'sin nota'}">
        <span class="fila-barra__nombre">${a.nombre}</span>
        <span class="barra"><span style="width: ${(nota || 0) * 10}%; background: var(--${a.color}-fuerte)"></span></span>
        <span class="fila-barra__valor">${nota ? `${nota}/10` : '—'}</span>
      </li>`;
  }).join('');

  return `
    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">Cómo me siento</h2>
        <a class="enlace-suave" href="#/areas">Poner notas</a>
      </div>
      ${conNota.length
        ? `<ul class="filas-barra">${filas}</ul>`
        : '<p class="vacio">Puntúa del 1 al 10 cada carpeta de <a href="#/areas">Áreas de vida</a> y aquí verás tu equilibrio.</p>'}
    </section>`;
}

// ---------- Página completa ----------

function html() {
  const d = datos();
  const hoy = hoyISO();
  const actividad = actividadPorDia(d);

  // Años para elegir: siempre 2027, y cualquier otro con actividad.
  const anios = [...new Set([ANIO_PLAN, ...Object.keys(actividad).map((iso) => Number(iso.slice(0, 4)))])].sort();
  if (!anios.includes(anio)) {
    // Por defecto 2027; pero si 2027 aún no tiene nada y este año sí, se ve este año.
    const anioActual = new Date().getFullYear();
    const hay2027 = Object.keys(actividad).some((iso) => iso.startsWith(`${ANIO_PLAN}-`));
    anio = !hay2027 && anios.includes(anioActual) ? anioActual : ANIO_PLAN;
  }

  const objs = d.objetivos;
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

    <section class="cifras" aria-label="Resumen del año">
      ${cifra('amarillo', 'Avance general', `${media}<small>%</small>`)}
      ${cifra('rosa', 'Objetivos conseguidos', `${conseguidos}<small>/${objs.length}</small>`)}
      ${cifra('azul', `Días activos ${anio}`, `${diasActivos}`)}
      ${cifra('verde', 'Racha activa', `${racha}<small> ${racha === 1 ? 'día' : 'días'}</small>`)}
    </section>

    <section class="tarjeta mapa-tarjeta">
      <div class="tarjeta__cabecera">
        <h2 class="tarjeta__titulo">${anio === ANIO_PLAN ? `365 días de <em>${ANIO_PLAN}</em>` : `Tu <em>${anio}</em>`}</h2>
        ${anios.length > 1
          ? `<div class="filtros" role="group" aria-label="Elegir año">${anios.map((a) => `<button class="filtro" type="button" data-anio="${a}" aria-pressed="${a === anio}">${a}</button>`).join('')}</div>`
          : '<span class="contador">un cuadrito por día</span>'}
      </div>
      ${mapa(actividad, hoy)}
      ${anio === ANIO_PLAN && hoy < `${ANIO_PLAN}-01-01`
        ? `<p class="nota-pie">Tu mapa empieza a llenarse el 1 de enero. Cada tarea hecha y cada hábito marcado oscurecen su día.</p>`
        : '<p class="nota-pie">Cada tarea hecha y cada hábito marcado oscurecen su día. Pasa el dedo o el ratón por un día para ver el detalle.</p>'}
    </section>

    <div class="progreso-rejilla">
      ${porMes(actividad)}
      ${habitos30(d)}
      ${ruedaAreas(d)}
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
