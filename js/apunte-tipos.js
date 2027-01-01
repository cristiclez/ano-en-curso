// LO QUE SE APUNTA CON EL «+» Y NO VA A LA AGENDA (js/apunte.js abre la ventanita y pinta los tipos):
// lista, gasto, nota, fecha especial (con pareja) y los hábitos de hoy.
// Cada uno: { html(x), enviar(form, boton) → { error, foco } o { texto, ir, seguir? } }.
//   x = { texto }: lo que ya se ha escrito, por si se cambia de tipo.
//   ir = la sección donde se ve; seguir = la ventanita se queda abierta para apuntar otro.

import { datos, cambiar } from './store.js';
import { esc } from './ui.js';
import { t, tn } from './i18n.js';
import { hoyISO } from './fechas.js';
import { LISTAS, lista, vaCompartida, crearElemento } from './listas.js';
import { CATEGORIAS, categoria, aCentimos, euros, apuntarGasto } from './dinero.js';
import { COLORES_NOTA, crearNota } from './notas.js';
import { hayNosotros, anadirFecha } from './nosotros.js';
import { nombrePareja } from './pareja.js';
import { conCantidad, estadoDia, tocarHabito } from './habitos.js';

const pareja = () => esc(nombrePareja() || t('tu pareja'));
const deNube = (error) => (error === 'sin-nube' ? t('Hace falta conexión para guardar esto.') : t('No se ha podido guardar. Inténtalo otra vez.'));
const guardarBoton = () => `<div class="apunte__botones"><button class="boton" type="submit">${t('Guardar')}</button></div>`;

let listaElegida = 'compra';
let colorNota = 'amarillo';

export const OTROS_TIPOS = {
  lista: {
    html: (x) => `
      <div class="filtros apunte__opciones" role="group" aria-label="${t('¿En qué lista?')}">
        ${LISTAS.map((l) => `<button class="filtro" type="button" data-apunte-lista="${l.id}" aria-pressed="${l.id === listaElegida}">${l.emoji} ${l.nombre}</button>`).join('')}
      </div>
      <input class="campo apunte__texto" id="apunte-texto" name="texto" autocomplete="off" maxlength="300" value="${esc(x.texto)}" placeholder="${esc(lista(listaElegida).pista)}" aria-label="${t('¿Qué es?')}">
      <p class="nota-pie apunte__ayuda">${listaElegida === 'compra' ? t('Separa con comas para apuntar varias cosas de una vez.') : ''} ${vaCompartida(listaElegida) ? t('La veis los dos.') : t('Solo la ves tú.')}</p>
      <div class="apunte__botones"><button class="boton" type="submit">${t('Añadir')}</button><button class="boton boton--suave" type="button" data-apunte-cerrar>${t('Listo')}</button></div>`,
    async enviar(f) {
      const texto = f.texto.value.trim();
      const cosas = (listaElegida === 'compra' ? texto.split(/[,;\n]/) : [texto]).map((c) => c.trim()).filter(Boolean);
      if (!cosas.length) return { error: t('Escribe qué es.'), foco: '#apunte-texto' };
      const errores = await Promise.all(cosas.map((c) => crearElemento({ lista: listaElegida, texto: c })));
      const error = errores.find(Boolean);
      if (error) return { error: deNube(error), foco: '#apunte-texto' };
      const { emoji, nombre } = lista(listaElegida);
      return { texto: `${emoji} ${cosas.length > 1 ? tn(cosas.length, '{n} cosa más en «{l}»', '{n} cosas más en «{l}»', { l: nombre }) : t('«{x}», en «{l}»', { x: cosas[0], l: nombre })}`, ir: 'listas', seguir: true };
    },
  },

  gasto: {
    html: () => `
      <div class="apuntar__importe">
        <input class="campo campo--importe" id="apunte-importe" name="importe" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="${t('Importe en euros')}">
        <span aria-hidden="true">€</span>
      </div>
      <div class="apunte__dos">
        <input class="campo" name="nota" maxlength="80" autocomplete="off" placeholder="${t('¿En qué? (opcional)')}" aria-label="${t('Nota del gasto')}">
        <input class="campo" name="fecha" type="date" value="${hoyISO()}" aria-label="${t('Fecha')}">
      </div>
      <div class="apunte__opciones">
        <label class="campo-linea"><input type="checkbox" name="fijo"> 🔁 ${t('Se repite cada mes')}</label>
        ${hayNosotros() ? `<label class="campo-linea"><input type="checkbox" name="medias"> ♥ ${t('A medias con {nombre}', { nombre: pareja() })}</label>` : ''}
      </div>
      <p class="lista-sub">${t('Toca la categoría para apuntarlo')}</p>
      <div class="categorias apunte__categorias">${CATEGORIAS.map((c) => `
        <button class="categoria" type="submit" name="categoria" value="${c.id}" style="--tono: var(--${c.color})"><span class="categoria__emoji" aria-hidden="true">${c.emoji}</span><span>${c.nombre}</span></button>`).join('')}</div>`,
    foco: '#apunte-importe',
    async enviar(f, boton) {
      const importe = aCentimos(f.importe.value); const cat = boton?.value;
      if (!importe) return { error: t('Escribe primero cuánto ha sido.'), foco: '#apunte-importe' };
      if (!cat) return { error: t('Ahora toca una categoría para apuntarlo.'), foco: '.categoria' };
      const error = await apuntarGasto({
        importe, cat, fecha: f.fecha.value || hoyISO(), nota: f.nota.value.trim(), fijo: f.fijo.checked, medias: !!f.medias?.checked,
      }).promesa;
      if (error) return { error: deNube(error), foco: '.categoria' };
      return { texto: `${categoria(cat).emoji} ${t('Apuntado: {x} en {c}.', { x: euros(importe), c: categoria(cat).nombre })}`, ir: 'dinero' };
    },
  },

  nota: {
    html: (x) => `
      <textarea class="campo apunte__nota" id="apunte-texto" name="texto" rows="4" maxlength="1000" style="background: var(--${colorNota})" placeholder="${t('Lo que no quieras olvidar…')}" aria-label="${t('Texto de la nota')}">${esc(x.texto)}</textarea>
      <div class="apunte__opciones" role="group" aria-label="${t('Color de la nota')}">
        ${COLORES_NOTA.map((c, i) => `<button class="apunte__color" type="button" data-apunte-color="${c}" aria-pressed="${c === colorNota}" aria-label="${t('Color {n}', { n: i + 1 })}" style="background: var(--${c})"></button>`).join('')}
        ${hayNosotros() ? `<label class="campo-linea"><input type="checkbox" name="compartida"> ♥ ${t('Compartir con {nombre}', { nombre: pareja() })}</label>` : ''}
      </div>
      ${guardarBoton()}`,
    async enviar(f) {
      const texto = f.texto.value.trim();
      if (!texto) return { error: t('Escribe algo en la nota.'), foco: '#apunte-texto' };
      const error = await crearNota({ texto, color: colorNota, compartida: !!f.compartida?.checked });
      return error ? { error: deNube(error), foco: '#apunte-texto' } : { texto: `📝 ${t('Nota guardada en Inicio')}`, ir: 'inicio' };
    },
  },

  fecha: {
    html: (x) => `
      <input class="campo apunte__texto" id="apunte-texto" name="texto" autocomplete="off" maxlength="80" value="${esc(x.texto)}" placeholder="${t('Por ejemplo: Cumpleaños de mamá')}" aria-label="${t('¿Qué es?')}">
      <div class="apunte__dos">
        <label class="apunte__celda"><span class="campo-etiqueta">${t('Fecha')}</span><input class="campo" type="date" name="fecha"></label>
        <label class="apunte__celda"><span class="campo-etiqueta">${t('Tipo')}</span><select class="campo" name="tipo">
          <option value="cumple">🎂 ${t('Cumpleaños')}</option><option value="aniversario">💞 ${t('Aniversario')}</option><option value="otra">⭐ ${t('Otra fecha')}</option></select></label>
      </div>
      <label class="campo-linea"><input type="checkbox" name="anual" checked> ${t('Se repite cada año')}</label>
      <p class="nota-pie apunte__ayuda">${t('La veis los dos en el calendario.')}</p>
      ${guardarBoton()}`,
    async enviar(f) {
      const titulo = f.texto.value.trim();
      if (!titulo) return { error: t('Escribe qué es.'), foco: '#apunte-texto' };
      if (!f.fecha.value) return { error: t('Pon la fecha.'), foco: '[name="fecha"]' };
      const error = await anadirFecha({ titulo, fecha: f.fecha.value, tipo: f.tipo.value, anual: f.anual.checked });
      return error ? { error: deNube(error), foco: '#apunte-texto' } : { texto: t('Fecha guardada. La veréis los dos en el calendario.'), ir: 'nosotros' };
    },
  },

  habito: {
    html: () => {
      const d = datos(); const iso = hoyISO();
      if (!d.habitos.length) return `<p class="texto-suave">${t('Aún no tienes hábitos.')}</p><a class="boton boton--suave" href="#/habitos" data-apunte-cerrar>${t('Crear el primero')}</a>`;
      return `
        <p class="lista-sub">${t('Toca lo que hayas hecho hoy')}</p>
        <div class="apunte__habitos">${d.habitos.map((h) => {
    const { hecho, descanso, n, meta } = estadoDia(d, h, iso);
    return `<button class="apunte__habito" type="button" data-apunte-habito="${h.id}" aria-pressed="${hecho}" style="--tono: var(--${h.color}-fuerte)">
            <span class="apunte__marca" aria-hidden="true">${hecho ? '✓' : descanso ? '☾' : ''}</span><span>${esc(h.nombre)}</span>${conCantidad(h) ? `<small>${n}/${meta} ${esc(h.cantidad.unidad || '')}</small>` : descanso ? `<small>${t('descanso')}</small>` : ''}</button>`;
  }).join('')}</div>
        <div class="apunte__botones"><button class="boton" type="button" data-apunte-cerrar>${t('Listo')}</button></div>`;
    },
    foco: '.apunte__habito',
  },
};

// Lo que se toca dentro. Devuelve qué enfocar al volver a pintar, o null si no era de aquí.
export function tocarOtro(b) {
  if (b('[data-apunte-lista]')) { listaElegida = b('[data-apunte-lista]').dataset.apunteLista; return '#apunte-texto'; }
  if (b('[data-apunte-color]')) { colorNota = b('[data-apunte-color]').dataset.apunteColor; return `[data-apunte-color="${colorNota}"]`; }
  if (b('[data-apunte-habito]')) {
    const id = b('[data-apunte-habito]').dataset.apunteHabito;
    cambiar((d) => { const h = d.habitos.find((y) => y.id === id); if (h) tocarHabito(d, h, hoyISO()); });
    return `[data-apunte-habito="${id}"]`;
  }
  return null;
}
