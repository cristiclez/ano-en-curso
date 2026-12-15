// ÁREAS DE VIDA · una carpeta de color por área. Al abrirla:
// cómo quiero que sea, cómo me siento (1-10), sus objetivos y próximos pasos.

import { cabecera, esc } from '../ui.js';
import { datos, cambiar } from '../store.js';
import { AREAS, area as buscarArea } from '../areas.js';
import { progresoObjetivo } from '../calculos.js';
import { icono } from '../iconos.js';
import { t, tn } from '../i18n.js';

let abierta = null; // id del área abierta

function objetivosDe(idArea) {
  return datos().objetivos.filter((o) => o.area === idArea);
}

function progresoArea(objetivos) {
  if (!objetivos.length) return 0;
  return Math.round(objetivos.reduce((s, o) => s + progresoObjetivo(o), 0) / objetivos.length);
}

const objetivosTexto = (n) => tn(n, '{n} objetivo', '{n} objetivos');

// ---------- Carpetas ----------

function carpeta(a) {
  const objs = objetivosDe(a.id);
  const pct = progresoArea(objs);
  const activa = abierta === a.id;
  return `
    <button class="carpeta ${activa ? 'carpeta--abierta' : ''}" type="button" data-area="${a.id}"
      aria-expanded="${activa}" aria-label="${a.nombre}: ${objetivosTexto(objs.length)}, ${pct}%"
      style="--tono: var(--${a.color}); --tono-fuerte: var(--${a.color}-fuerte)">
      <span class="carpeta__fila">
        <span class="carpeta__icono">${icono(a.icono)}</span>
        <span class="carpeta__cuenta">${objetivosTexto(objs.length)}</span>
      </span>
      <span class="carpeta__nombre">${a.nombre}</span>
      <span class="carpeta__progreso">
        <span class="barra barra--clara"><span style="width: ${pct}%; background: var(--${a.color}-fuerte)"></span></span>
        <span class="carpeta__pct">${pct}%</span>
      </span>
    </button>`;
}

// ---------- Panel de la carpeta abierta ----------

function detalle(idArea) {
  const a = buscarArea(idArea);
  const d = datos();
  const info = d.areas[idArea] || {};
  const objs = objetivosDe(idArea);
  const pasos = objs.flatMap((o) => (o.pasos || [])
    .filter((p) => !p.hecho)
    .map((p) => ({ ...p, objetivo: o.titulo })));

  const notas = Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `
    <button class="nota ${info.puntuacion === n ? 'nota--elegida' : ''}" type="button"
      data-puntuacion="${n}" aria-pressed="${info.puntuacion === n}">${n}</button>`).join('');

  return `
    <section class="tarjeta detalle-area" id="detalle-area" style="--tono: var(--${a.color})" aria-label="${t('Carpeta')} ${a.nombre}">
      <header class="detalle-area__banda">
        <span class="carpeta__icono">${icono(a.icono)}</span>
        <div class="detalle-area__titulo">
          <p class="tarjeta__sub">${t('Carpeta')}</p>
          <h2 class="tarjeta__titulo">${a.nombre}</h2>
        </div>
        <span class="detalle-area__resumen">${objetivosTexto(objs.length)} · ${progresoArea(objs)}%</span>
        <button class="boton-icono boton-icono--visible" type="button" data-cerrar aria-label="${t('Cerrar carpeta')}">${icono('cerrar')}</button>
      </header>

      <div class="detalle-area__cuerpo">
        <div class="detalle-area__bloque">
          <label class="etiqueta" for="vision-area">${t('Cómo quiero que sea esta área este año')}</label>
          <textarea class="campo campo--intencion" id="vision-area" data-campo="vision" maxlength="600"
            placeholder="${t('Escríbelo como si ya hubiera pasado…')}">${esc(info.vision || '')}</textarea>
        </div>

        <div class="detalle-area__bloque">
          <p class="etiqueta" id="etiqueta-nota">${t('Cómo me siento hoy en esta área')}</p>
          <div class="notas" role="group" aria-labelledby="etiqueta-nota">${notas}</div>
          <p class="nota-pie">${t('1 = muy lejos de donde quiero estar · 10 = justo donde quiero estar')}</p>
        </div>

        <div class="detalle-area__bloque">
          <p class="etiqueta">${t('Objetivos en esta carpeta')}</p>
          ${objs.length
            ? `<ul class="lista-objetivos">${objs.map((o) => {
                const pct = progresoObjetivo(o);
                return `
                  <li class="objetivo-mini">
                    <div class="objetivo-mini__fila">
                      <span class="objetivo-mini__titulo">${esc(o.titulo)}</span>
                      <span class="objetivo-mini__pct">${pct}%</span>
                    </div>
                    <div class="barra"><span style="width: ${pct}%; background: var(--${a.color}-fuerte)"></span></div>
                  </li>`;
              }).join('')}</ul>`
            : `<p class="vacio">${t('Aún no hay objetivos en esta carpeta. Podrás crearlos en <a href="#/objetivos">Mis objetivos</a>.')}</p>`}
        </div>

        <div class="detalle-area__bloque">
          <p class="etiqueta">${t('Próximos pasos')}</p>
          ${pasos.length
            ? `<ul class="pasos">${pasos.slice(0, 5).map((p) => `
                <li class="paso"><span class="paso__texto">${esc(p.texto)}</span><span class="paso__objetivo">${esc(p.objetivo)}</span></li>`).join('')}</ul>`
            : `<p class="vacio">${t('Los pasos pendientes de tus objetivos aparecerán aquí.')}</p>`}
        </div>
      </div>
    </section>`;
}

// ---------- Página completa ----------

function html() {
  return `
    ${cabecera({ etiqueta: 'Áreas de vida', titulo: 'Tu vida, *por capítulos*' })}
    <div class="carpetas">${AREAS.map(carpeta).join('')}</div>
    ${abierta
      ? detalle(abierta)
      : `<p class="pista">${t('Toca una carpeta para abrirla y escribir cómo quieres que sea esa parte de tu vida.')}</p>`}`;
}

export default {
  render(lienzo) {
    const pintar = (enfocar) => {
      lienzo.innerHTML = html();
      if (enfocar) lienzo.querySelector(enfocar)?.focus({ preventScroll: true });
    };

    // La visión se guarda mientras escribes (400 ms después de parar),
    // sin redibujar. Si se pulsa algo antes, se guarda al momento.
    let pendiente = null;
    let espera;
    const guardarVision = () => {
      clearTimeout(espera);
      if (pendiente) pendiente();
      pendiente = null;
    };
    lienzo.addEventListener('input', (e) => {
      if (e.target.dataset.campo !== 'vision') return;
      const texto = e.target.value;
      const id = abierta;
      pendiente = () => cambiar((d) => {
        const info = (d.areas[id] ||= {});
        if (texto.trim()) info.vision = texto;
        else delete info.vision;
      });
      clearTimeout(espera);
      espera = setTimeout(guardarVision, 400);
    });

    lienzo.addEventListener('click', (e) => {
      if (e.target.closest('button')) guardarVision();
      const carpetaPulsada = e.target.closest('[data-area]');
      if (carpetaPulsada) {
        const id = carpetaPulsada.dataset.area;
        abierta = abierta === id ? null : id;
        pintar(`[data-area="${id}"]`);
        // En el móvil el panel queda abajo: lo acercamos a la vista.
        const panel = lienzo.querySelector('#detalle-area');
        if (panel && panel.getBoundingClientRect().top > window.innerHeight * 0.6) {
          panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }
      if (e.target.closest('[data-cerrar]')) {
        const id = abierta;
        abierta = null;
        pintar(`[data-area="${id}"]`);
        return;
      }
      const nota = e.target.closest('[data-puntuacion]');
      if (nota) {
        const n = Number(nota.dataset.puntuacion);
        cambiar((d) => {
          const info = (d.areas[abierta] ||= {});
          info.puntuacion = info.puntuacion === n ? null : n;
        });
        pintar(`[data-puntuacion="${n}"]`);
      }
    });

    pintar();
  },
};
