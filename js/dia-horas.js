// =========================================================
//  EL DÍA POR HORAS · una columna con las horas y cada cosa
//  como un bloque de su tamaño. Si dos cosas coinciden, se
//  ponen una al lado de la otra: se pueden solapar, ella decide.
//
//  htmlDiaPorHoras(bloques, { ahora, iso, desde })  desde: minutos en los que empieza (hoy: una hora antes de ahora)
//  htmlSemanaPorHoras(dias)  dias: [{ iso, cabecera (html), bloques, ahora }]
//    bloques: [{ inicio, fin (minutos), texto, tipo, mover?, hecha? }]
//      tipo: 'tarea' | 'propuesta' | 'bloque' | 'cita' | 'plan' | 'pareja' | 'google'
//      mover: 't:<id>' (tarea) o 'c:<id>' (evento): se puede tocar para cambiarlo,
//             arrastrar para moverlo y estirar su borde de abajo (js/agenda.js)
//      Al tocarlo se abre su ficha (js/ficha.js); lo que no se mueve, también (data-ficha o data-info).
//    iso: con él, la columna es «tocable»: tocar una hora vacía abre «Apuntar algo»
//    ahora: minutos de ahora (solo hoy) para la rayita roja
// =========================================================

import { esc } from './ui.js';
import { aMin, deMin, duracionDe, planDelDia, horasTexto } from './horario.js';
import { tr } from './i18n.js';
import { datosInfo } from './ficha.js';
import { emojiDe } from './emoji.js';

export const ALTO_HORA = 52; // px por hora

// Reparte en columnas lo que se solapa: cada grupo de cosas que se tocan comparte el ancho.
function enColumnas(bloques) {
  const orden = [...bloques].sort((a, b) => a.inicio - b.inicio || b.fin - a.fin);
  const grupos = [];
  let grupo = null;
  orden.forEach((b) => {
    if (!grupo || b.inicio >= grupo.fin) { grupo = { fin: b.fin, columnas: [] }; grupos.push(grupo); }
    grupo.fin = Math.max(grupo.fin, b.fin);
    let col = grupo.columnas.findIndex((finCol) => finCol <= b.inicio);
    if (col < 0) { col = grupo.columnas.length; grupo.columnas.push(b.fin); } else grupo.columnas[col] = b.fin;
    b.col = col;
    b.grupo = grupo;
  });
  return orden.map((b) => ({ ...b, cols: b.grupo.columnas.length }));
}

// Mis cosas con hora de un día, como bloques.
export function bloquesDelDia(d, iso, plan = planDelDia(d, iso)) {
  return [
    ...plan.ocupados.map((o) => ({
      inicio: o.inicio, fin: o.fin, texto: o.nombre, tipo: o.tipo, clase: o.clase || '', mover: o.tipo === 'cita' && o.id && !o.cuando && !o.serie ? `c:${o.id}` : null, cuando: o.cuando,
      ficha: o.tipo === 'cita' && o.id && (o.cuando || o.serie) ? `c:${o.id}` : null, // de varios días o que se repite: se toca, pero no se arrastra
    })),
    ...plan.google.map((o) => ({ inicio: o.inicio, fin: o.fin, texto: o.nombre, tipo: 'google' })),
    ...(d.tareas[iso] || []).filter((x) => x.hora).map((x) => ({
      inicio: aMin(x.hora), fin: Math.min(24 * 60, aMin(x.hora) + duracionDe(x)), texto: x.texto, tipo: 'tarea', mover: `t:${x.id}`, hecha: x.hecha,
    })),
  ];
}

// Los planes de varios días: el que ocupa el día entero va como una tira arriba (así debajo se puede apuntar);
// y lo que viene del día anterior o sigue al siguiente no obliga a enseñar la madrugada.
const esEntero = (b) => !!b.cuando && b.inicio <= 0 && b.fin >= 24 * 60;

// De 7:00 a 22:00, o más si hay algo antes o después. Con «empieza», desde esa hora
// (lo que acaba antes no se ve; lo que empieza antes se corta arriba).
function rango(todos, empieza = null) {
  const bloques = todos.filter((b) => !esEntero(b)).map((b) => (b.cuando || String(b.tipo).startsWith('pareja')
    ? { inicio: b.inicio <= 0 ? Math.min(7 * 60, b.fin - 60) : b.inicio, fin: b.fin >= 24 * 60 ? Math.max(22 * 60, b.inicio + 60) : b.fin } : b));
  const tira = todos.some(esEntero) ? 60 : 0; // sitio para la tira
  if (empieza !== null) {
    return { desde: empieza, hasta: Math.max(22 * 60, empieza + 4 * 60, ...bloques.map((b) => Math.ceil(b.fin / 60) * 60)) };
  }
  return {
    desde: Math.max(0, Math.min(7 * 60, ...bloques.map((b) => Math.floor(b.inicio / 60) * 60)) - tira),
    hasta: Math.max(22 * 60, ...bloques.map((b) => Math.ceil(b.fin / 60) * 60)),
  };
}

const icono = (b) => {
  const e = b.tipo === 'pareja' ? '' : emojiDe(b.texto, b);
  return e ? `<span class="horas__emoji" aria-hidden="true">${e}</span> ` : '';
};

function columna(bloques, { desde, hasta, ahora = null, iso = null, etiquetas = true, clase = '', libres = [], dia = iso }) {
  const y = (min) => ((min - desde) / 60) * ALTO_HORA;
  let lineas = '';
  for (let h = desde; h <= hasta; h += 60) {
    lineas += `<div class="horas__linea" style="top:${y(h)}px">${etiquetas ? `<span>${deMin(h)}</span>` : ''}</div>`;
  }
  const huecos = libres.map((l) => `<div class="horas__libre" style="top:${y(l.inicio)}px;height:${y(l.fin) - y(l.inicio)}px"></div>`).join('');
  const enteros = bloques.filter(esEntero);
  const tiras = enteros.map((b, i) => `<button type="button" class="horas__bloque horas__bloque--${b.tipo} horas__bloque--bajo" style="top:1px;height:24px;left:calc(${(i * 100) / enteros.length}% + 2px);width:calc(${100 / enteros.length}% - 4px)" title="${esc(b.texto)} · ${tr('todo el día')}" ${b.ficha ? `data-ficha="${b.ficha}"` : `data-info="${datosInfo(b, dia)}"`}><strong>${icono(b)}${esc(b.texto)}</strong></button>`).join('');
  const piezas = enColumnas(bloques.filter((b) => !esEntero(b))).map((b) => {
    const arriba = Math.max(b.inicio, desde);
    const alto = Math.max(20, y(Math.min(b.fin, hasta)) - y(arriba) - 2);
    const ancho = 100 / b.cols;
    const etiqueta = `${deMin(b.inicio)}–${deMin(b.fin)} · ${esc(b.texto)}`;
    const dentro = `<strong>${b.hecha ? '✓ ' : ''}${icono(b)}${esc(b.texto)}</strong><small data-horas-rango>${deMin(b.inicio)}–${deMin(b.fin)}${b.tipo === 'propuesta' ? ` · ${tr('propuesta')}` : ''}</small>`;
    const estilo = `top:${y(arriba) + 1}px;height:${alto}px;left:calc(${b.col * ancho}% + 2px);width:calc(${ancho}% - 4px)`;
    const clases = `horas__bloque horas__bloque--${b.tipo} ${b.clase ? `horas__bloque--${b.clase}` : ''} ${b.hecha ? 'horas__bloque--hecha' : ''} ${alto < 42 ? 'horas__bloque--bajo' : ''}`;
    return b.mover
      ? `<button type="button" class="${clases} horas__bloque--movible" style="${estilo}" data-agenda-mover="${b.mover}" data-inicio="${b.inicio}" data-fin="${b.fin}" title="${etiqueta}">${dentro}<span class="horas__estirar" aria-hidden="true"></span></button>`
      : `<button type="button" class="${clases}" style="${estilo}" title="${etiqueta}" ${b.ficha ? `data-ficha="${b.ficha}"` : `data-info="${datosInfo(b, dia)}"`}>${dentro}</button>`;
  }).join('');
  const marcaAhora = ahora !== null && ahora >= desde && ahora <= hasta
    ? `<div class="horas__ahora" style="top:${y(ahora)}px" aria-hidden="true"></div>` : '';
  return `
    <div class="horas ${iso ? 'horas--tocable' : ''} ${clase}" style="height:${y(hasta) + 8}px" ${iso ? `data-agenda-dia="${iso}" data-desde="${desde}"` : ''}
      role="group" aria-label="${tr('El día por horas')}">
      ${lineas}
      ${ahora !== null && ahora > desde ? `<div class="horas__pasado" style="height:${y(Math.min(ahora, hasta))}px"></div>` : ''}
      <div class="horas__bloques">${huecos}${enteros.length ? `<div class="horas__entero"></div>` : ''}${piezas}${tiras}${marcaAhora}</div>
    </div>`;
}

export function htmlDiaPorHoras(bloques, { ahora = null, iso = null, desde = null } = {}) {
  const validos = bloques.filter((b) => b.fin > b.inicio && (desde === null || b.fin > desde))
    .map((b) => (desde !== null && b.inicio < desde && !esEntero(b) ? { ...b, inicio: desde, mover: null, ficha: b.mover || b.ficha } : b)); // cortado: no se arrastra
  return columna(validos, { ...rango(validos, desde), ahora, iso });
}

// El mismo día de dos personas, una columna para cada una, con lo libre para los dos en verde.
// columnas: [{ cabecera (html), bloques, iso? (la mía: se puede tocar), dia (para las fichas) }]
export function htmlDiaDeDos(columnas, { ahora = null, libres = [] } = {}) {
  const limpias = columnas.map((x) => ({ ...x, bloques: x.bloques.filter((b) => b.fin > b.inicio) }));
  const { desde, hasta } = rango([...limpias.flatMap((x) => x.bloques), ...libres]);
  const y = (min) => ((min - desde) / 60) * ALTO_HORA;
  let eje = '';
  for (let h = desde; h <= hasta; h += 60) eje += `<span style="top:${y(h)}px">${deMin(h)}</span>`;
  return `
    <div class="semana-horas dia-de-dos" role="group" aria-label="${tr('El día de los dos por horas')}">
      <div class="semana-horas__rejilla">
        <span></span>
        ${limpias.map((x) => `<div class="dia-de-dos__quien">${x.cabecera}</div>`).join('')}
        <div class="semana-horas__eje" style="height:${y(hasta) + 8}px">${eje}</div>
        ${limpias.map((x) => columna(x.bloques, { desde, hasta, ahora, iso: x.iso || null, dia: x.dia || x.iso, etiquetas: false, clase: 'horas--columna', libres })).join('')}
      </div>
    </div>`;
}

// La semana entera: una columna por día, con las horas a la izquierda.
export function htmlSemanaPorHoras(dias) {
  const todos = dias.flatMap((x) => x.bloques.filter((b) => b.fin > b.inicio));
  const { desde, hasta } = rango(todos);
  const y = (min) => ((min - desde) / 60) * ALTO_HORA;
  let eje = '';
  for (let h = desde; h <= hasta; h += 60) eje += `<span style="top:${y(h)}px">${deMin(h)}</span>`;
  return `
    <div class="semana-horas" role="group" aria-label="${tr('La semana por horas')}">
      <div class="semana-horas__rejilla">
        <span class="semana-horas__esquina"></span>
        ${dias.map((x) => `<div class="semana-horas__dia">${x.cabecera}</div>`).join('')}
        <div class="semana-horas__eje" style="height:${y(hasta) + 8}px">${eje}</div>
        ${dias.map((x) => columna(x.bloques.filter((b) => b.fin > b.inicio), {
          desde, hasta, ahora: x.ahora ?? null, iso: x.iso, etiquetas: false, clase: 'horas--columna',
        })).join('')}
      </div>
    </div>`;
}
