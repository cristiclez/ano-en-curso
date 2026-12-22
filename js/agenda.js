// =========================================================
//  LA AGENDA SE TOCA · sobre las columnas de js/dia-horas.js:
//   - Tocar una hora vacía → «Apuntar algo» a esa hora (js/apunte.js).
//     Con el ratón, arrastrar en vacío marca de qué hora a qué hora.
//   - Tocar una tarea o un evento → se abre su ficha (js/ficha.js), con todo y para cambiarlo.
//   - Arrastrarlo → cambia de hora (y de día, en la semana).
//     Con el dedo: mantener pulsado un momento y luego arrastrar
//     (si no, la página se desplaza como siempre).
//   - Estirar el borde de abajo → cambia la duración.
//  Todo va de 15 en 15 minutos.
//  conectarAgenda(lienzo): una vez por lienzo (cada sección crea uno nuevo).
// =========================================================

import { ALTO_HORA } from './dia-horas.js';
import { abrirApunte, moverAlgo } from './apunte.js';
import { abrirFicha } from './ficha.js';
import { deMin } from './horario.js';

const PASO = 15;
const ESPERA_DEDO = 350; // ms manteniendo pulsado para arrastrar con el dedo

const redondear = (min, paso = PASO) => Math.round(min / paso) * paso;
const minutoEn = (col, y) => Number(col.dataset.desde) + ((y - col.getBoundingClientRect().top) / ALTO_HORA) * 60;
const yDe = (col, min) => ((min - Number(col.dataset.desde)) / 60) * ALTO_HORA;
const columnaEn = (x, y) => document.elementsFromPoint(x, y).map((el) => el.closest?.('.horas[data-agenda-dia]')).find(Boolean) || null;

export function conectarAgenda(lienzo) {
  let g = null; // el gesto en marcha

  const terminar = () => {
    if (!g) return;
    clearTimeout(g.espera);
    g.fantasma?.remove();
    g.bloque?.classList.remove('horas__bloque--arrastrando', 'horas__bloque--listo');
    document.body.classList.remove('arrastrando-agenda');
    g = null;
  };

  const activar = () => {
    g.activo = true;
    document.body.classList.add('arrastrando-agenda');
    if (g.bloque) {
      g.bloque.classList.add('horas__bloque--arrastrando');
      g.bloque.style.left = '2px';
      g.bloque.style.width = 'calc(100% - 4px)';
      g.bloque.style.zIndex = '5';
    }
  };

  lienzo.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || g) return;
    const col = ev.target.closest('.horas[data-agenda-dia]');
    if (!col) return;
    const bloque = ev.target.closest('[data-agenda-mover]');
    if (!bloque && ev.target.closest('.horas__bloque')) return; // lo que no se puede mover (trabajo, Google…)
    const tactil = ev.pointerType !== 'mouse';
    g = {
      id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, col, bloque, tactil, activo: false,
      estirar: !!ev.target.closest('.horas__estirar'),
    };
    if (bloque) {
      g.inicio = Number(bloque.dataset.inicio);
      g.fin = Number(bloque.dataset.fin);
      g.agarre = minutoEn(col, ev.clientY) - g.inicio; // dónde lo has cogido
      g.nuevo = { iso: col.dataset.agendaDia, inicio: g.inicio, fin: g.fin };
      if (g.estirar) { ev.preventDefault(); activar(); bloque.setPointerCapture?.(ev.pointerId); }
      else if (tactil) {
        g.espera = setTimeout(() => {
          if (!g || g.activo) return;
          g.bloque.classList.add('horas__bloque--listo');
          navigator.vibrate?.(12);
          activar();
        }, ESPERA_DEDO);
      }
    } else {
      g.inicioVacio = Math.floor(minutoEn(col, ev.clientY) / 30) * 30; // como un calendario: a la media hora
    }
  });

  // Con el dedo, una vez que se está arrastrando, que la página no se desplace.
  lienzo.addEventListener('touchmove', (ev) => { if (g?.activo) ev.preventDefault(); }, { passive: false });

  lienzo.addEventListener('pointermove', (ev) => {
    if (!g || ev.pointerId !== g.id) return;
    const lejos = Math.hypot(ev.clientX - g.x0, ev.clientY - g.y0);
    if (!g.activo) {
      if (g.tactil) { if (lejos > 8) terminar(); return; } // el dedo se ha movido antes de tiempo: es desplazar
      if (lejos < 5) return;
      activar();
    }
    ev.preventDefault();
    if (g.bloque) {
      const dur = g.fin - g.inicio;
      if (g.estirar) {
        const fin = Math.min(24 * 60, Math.max(g.inicio + PASO, redondear(minutoEn(g.col, ev.clientY))));
        g.nuevo = { iso: g.col.dataset.agendaDia, inicio: g.inicio, fin };
        g.bloque.style.height = `${Math.max(20, yDe(g.col, fin) - yDe(g.col, g.inicio) - 2)}px`;
      } else {
        const col = columnaEn(ev.clientX, ev.clientY) || g.col;
        if (col !== g.bloque.parentElement.parentElement) col.querySelector('.horas__bloques').append(g.bloque);
        let inicio = redondear(minutoEn(col, ev.clientY) - g.agarre);
        inicio = Math.max(0, Math.min(24 * 60 - dur, inicio));
        g.nuevo = { iso: col.dataset.agendaDia, inicio, fin: inicio + dur };
        g.bloque.style.top = `${yDe(col, inicio) + 1}px`;
      }
      const rango = g.bloque.querySelector('[data-horas-rango]');
      if (rango) rango.textContent = `${deMin(g.nuevo.inicio)}–${deMin(g.nuevo.fin)}`;
    } else {
      // Ratón en vacío: marcar de qué hora a qué hora
      const ahora = minutoEn(g.col, ev.clientY);
      const a = Math.min(g.inicioVacio, Math.floor(ahora / PASO) * PASO);
      const b = Math.max(g.inicioVacio + PASO, Math.ceil(ahora / PASO) * PASO);
      g.rango = { inicio: Math.max(0, a), fin: Math.min(24 * 60, b) };
      if (!g.fantasma) {
        g.fantasma = document.createElement('div');
        g.fantasma.className = 'horas__nuevo';
        g.col.querySelector('.horas__bloques').append(g.fantasma);
      }
      g.fantasma.style.top = `${yDe(g.col, g.rango.inicio)}px`;
      g.fantasma.style.height = `${yDe(g.col, g.rango.fin) - yDe(g.col, g.rango.inicio)}px`;
      g.fantasma.textContent = `${deMin(g.rango.inicio)}–${deMin(g.rango.fin)}`;
    }
  });

  lienzo.addEventListener('pointerup', (ev) => {
    if (!g || ev.pointerId !== g.id) return;
    const x = g;
    const lejos = Math.hypot(ev.clientX - x.x0, ev.clientY - x.y0);
    terminar();
    if (x.activo && x.bloque) {
      const n = x.nuevo;
      if (n.iso !== x.col.dataset.agendaDia || n.inicio !== x.inicio || n.fin !== x.fin) moverAlgo(x.bloque.dataset.agendaMover, n.iso, n.inicio, n.fin);
      else window.dispatchEvent(new CustomEvent('agenda-cambiada')); // vuelve a su sitio
      x.bloque.dataset.ignorarClic = '1';
      return;
    }
    if (x.activo && x.rango) {
      abrirApunte({ iso: x.col.dataset.agendaDia, hora: deMin(x.rango.inicio), duracion: x.rango.fin - x.rango.inicio });
      return;
    }
    if (lejos > 8) return;
    if (x.bloque) {
      x.bloque.dataset.ignorarClic = '1';
      abrirFicha(x.bloque.dataset.agendaMover, { propuesta: x.bloque.classList.contains('horas__bloque--propuesta') ? deMin(x.inicio) : null });
    } else {
      abrirApunte({ iso: x.col.dataset.agendaDia, hora: deMin(Math.max(0, Math.min(23 * 60 + 30, x.inicioVacio))) });
    }
  });
  lienzo.addEventListener('pointercancel', () => {
    if (g?.activo && g.bloque) window.dispatchEvent(new CustomEvent('agenda-cambiada'));
    terminar();
  });

  // Con el teclado (Intro sobre un bloque): abrirlo. Los toques ya se han atendido arriba.
  lienzo.addEventListener('click', (ev) => {
    const bloque = ev.target.closest('[data-agenda-mover]');
    if (!bloque) return;
    if (bloque.dataset.ignorarClic) { delete bloque.dataset.ignorarClic; return; }
    if (ev.detail === 0) abrirFicha(bloque.dataset.agendaMover);
  });
  // El menú del clic derecho / mantener pulsado no debe salir sobre la agenda.
  lienzo.addEventListener('contextmenu', (ev) => { if (ev.target.closest('.horas[data-agenda-dia]')) ev.preventDefault(); });
}
