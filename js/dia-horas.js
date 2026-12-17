// =========================================================
//  EL DÍA POR HORAS · una columna con las horas y cada cosa
//  como un bloque de su tamaño. Si dos cosas coinciden, se
//  ponen una al lado de la otra: se pueden solapar, ella decide.
//
//  htmlDiaPorHoras(bloques, { ahora, sinHora })
//    bloques: [{ inicio, fin (minutos), texto, tipo, id?, hecha? }]
//      tipo: 'tarea' | 'propuesta' | 'bloque' | 'cita' | 'plan' | 'pareja' | 'google'
//      id: si es una tarea, al tocar el bloque se abre su editor ([data-bloque-tarea])
//    ahora: minutos de ahora (solo hoy) para la rayita roja
// =========================================================

import { esc } from './ui.js';
import { deMin } from './horario.js';
import { tr } from './i18n.js';

const ALTO_HORA = 52; // px por hora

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

export function htmlDiaPorHoras(bloques, { ahora = null } = {}) {
  const validos = bloques.filter((b) => b.fin > b.inicio);
  // De 7:00 a 22:00, o más si hay algo antes o después.
  const desde = Math.min(7 * 60, ...validos.map((b) => Math.floor(b.inicio / 60) * 60));
  const hasta = Math.max(22 * 60, ...validos.map((b) => Math.ceil(b.fin / 60) * 60));
  const y = (min) => ((min - desde) / 60) * ALTO_HORA;

  let lineas = '';
  for (let h = desde; h <= hasta; h += 60) {
    lineas += `<div class="horas__linea" style="top:${y(h)}px"><span>${deMin(h)}</span></div>`;
  }
  const piezas = enColumnas(validos).map((b) => {
    const alto = Math.max(20, y(b.fin) - y(b.inicio) - 2);
    const ancho = 100 / b.cols;
    const etiqueta = `${deMin(b.inicio)}–${deMin(b.fin)} · ${esc(b.texto)}`;
    const dentro = `<strong>${b.hecha ? '✓ ' : ''}${b.tipo === 'plan' ? '♥ ' : ''}${esc(b.texto)}</strong>${alto >= 34 ? `<small>${deMin(b.inicio)}–${deMin(b.fin)}${b.tipo === 'propuesta' ? ` · ${tr('propuesta')}` : ''}</small>` : ''}`;
    const estilo = `top:${y(b.inicio) + 1}px;height:${alto}px;left:calc(${b.col * ancho}% + 2px);width:calc(${ancho}% - 4px)`;
    const clase = `horas__bloque horas__bloque--${b.tipo} ${b.hecha ? 'horas__bloque--hecha' : ''} ${alto < 34 ? 'horas__bloque--bajo' : ''}`;
    return b.id && (b.tipo === 'tarea' || b.tipo === 'propuesta')
      ? `<button type="button" class="${clase}" style="${estilo}" data-bloque-tarea="${b.id}" title="${etiqueta}">${dentro}</button>`
      : `<div class="${clase}" style="${estilo}" title="${etiqueta}">${dentro}</div>`;
  }).join('');
  const marcaAhora = ahora !== null && ahora >= desde && ahora <= hasta
    ? `<div class="horas__ahora" style="top:${y(ahora)}px" aria-hidden="true"></div>` : '';

  return `
    <div class="horas" style="height:${y(hasta) + 8}px" role="group" aria-label="${tr('El día por horas')}">
      ${lineas}
      <div class="horas__bloques">${piezas}${marcaAhora}</div>
    </div>`;
}
