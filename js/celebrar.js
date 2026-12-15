// =========================================================
//  CELEBRAR · el monigote salta con los brazos arriba cuando consigues algo.
//
//  Vigila los cambios que haces tú (no los que llegan de la nube) y, si aparece
//  un logro nuevo, saca un aviso abajo con el monigote celebrando:
//    - todas las tareas de hoy hechas (si hay al menos 2),
//    - la meta semanal de un hábito cumplida esta semana,
//    - un objetivo del año al 100 %,
//    - una hucha que llega a su meta.
//  celebrar(texto) también se puede llamar desde cualquier sitio.
// =========================================================

import { datos, alCambiar } from './store.js';
import { t } from './i18n.js';
import { hoyISO, aISO, inicioSemana, sumarDias } from './fechas.js';
import { progresoSegunTipo } from './metas.js';
import { objetivosDelPlan } from './anio.js';
import { ahorradoEn } from './dinero.js';
import { monigoteSVG, miMonigote } from './juegos.js';
import { esc } from './ui.js';

// Lo conseguido ahora mismo: clave → texto del aviso.
function logros(d) {
  const lista = new Map();
  const hoy = hoyISO();
  const tareas = d.tareas?.[hoy] || [];
  if (tareas.length >= 2 && tareas.every((x) => x.hecha)) lista.set(`tareas:${hoy}`, t('¡Todas las tareas de hoy hechas!'));
  const lunes = inicioSemana(new Date());
  (d.habitos || []).forEach((h) => {
    const registro = d.registrosHabitos?.[h.id] || {};
    let marcas = 0;
    for (let i = 0; i < 7; i += 1) if (registro[aISO(sumarDias(lunes, i))]) marcas += 1;
    if (marcas >= (h.metaSemanal || 7)) lista.set(`habito:${h.id}:${aISO(lunes)}`, t('¡Meta de la semana cumplida: {x}!', { x: h.nombre }));
  });
  objetivosDelPlan(d).forEach((o) => {
    if (progresoSegunTipo(o, d) >= 100) lista.set(`objetivo:${o.id}`, t('¡Objetivo conseguido: {x}!', { x: o.titulo }));
  });
  (d.dinero?.huchas || []).forEach((h) => {
    if (h.meta && ahorradoEn(h) >= h.meta) lista.set(`hucha:${h.id}`, t('¡Hucha llena: {x}!', { x: h.nombre }));
  });
  return lista;
}

let quitar = null;

export function celebrar(texto) {
  document.querySelector('.celebracion')?.remove();
  clearTimeout(quitar);
  const aviso = document.createElement('div');
  aviso.className = 'celebracion';
  aviso.setAttribute('role', 'status');
  aviso.innerHTML = `
    <span class="celebracion__monigote">${monigoteSVG(miMonigote(), { tam: 74, anim: 'celebra', mascota: false })}</span>
    <span class="celebracion__texto">${esc(texto)}</span>
    <button class="boton-icono celebracion__cerrar" type="button" aria-label="${t('Cerrar')}">×</button>`;
  aviso.addEventListener('click', () => aviso.remove());
  document.body.append(aviso);
  quitar = setTimeout(() => {
    aviso.classList.add('celebracion--fuera');
    setTimeout(() => aviso.remove(), 400);
  }, 4200);
}

export function iniciarCelebraciones() {
  let antes = logros(datos());
  alCambiar((resultado) => {
    const ahora = logros(datos());
    if (resultado === 'guardado') {
      const nuevo = [...ahora.keys()].find((k) => !antes.has(k));
      if (nuevo) celebrar(ahora.get(nuevo));
    }
    antes = ahora;
  });
}
