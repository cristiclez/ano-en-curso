// PREGUNTA DEL DÍA · una pregunta igual para los dos. La respuesta del otro no se enseña
// hasta que has contestado tú. Se guarda en el documento común parejas/{id}, mapa `respuestas`:
//   'uid_AAAA-MM-DD' = { uid, fecha, pregunta: índice de PREGUNTAS, texto, creado }

import { PREGUNTAS } from './preguntas-datos.js';
import { azar } from './azar.js';
import { idioma } from './i18n.js';
import { desdeISO, hoyISO, diasEntre } from './fechas.js';
import { hayNosotros, yoSoy, otroEs, respuestasGuardadas, guardarRespuestaComun } from './nosotros.js';

const INICIO = '2026-12-21'; // desde aquí se cuentan los días
export const LARGO_RESPUESTA = 300; // el documento común tiene un tamaño máximo (1 MiB)

const COLUMNA = { es: 0, en: 1, el: 2 };
export const textoPregunta = (id) => PREGUNTAS[id]?.[COLUMNA[idioma()] ?? 0] || '';

const respuesta = (uid, iso) => respuestasGuardadas()[`${uid}_${iso}`] || null;

// La que ya haya contestado alguien ese día; si no, la que toca: el banco entero barajado
// con una semilla de los dos, sin repetir hasta acabarlo.
export function preguntaDe(iso) {
  const ya = respuesta(yoSoy(), iso) || respuesta(otroEs(), iso);
  if (ya && PREGUNTAS[ya.pregunta]) return ya.pregunta;
  const n = Math.max(0, diasEntre(desdeISO(INICIO), desdeISO(iso)));
  const vuelta = Math.floor(n / PREGUNTAS.length);
  const r = azar(`preguntas-${[yoSoy(), otroEs()].sort().join('_')}-${vuelta}`);
  const orden = PREGUNTAS.map((_, i) => i);
  for (let i = orden.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  return orden[n % orden.length];
}

// { id, texto, mia, suya, suyaLista } del día. `suya` solo viene si yo ya he contestado.
export function preguntaDelDia(iso = hoyISO()) {
  if (!hayNosotros()) return null;
  const id = preguntaDe(iso);
  const mia = respuesta(yoSoy(), iso);
  const suya = respuesta(otroEs(), iso);
  return { id, texto: textoPregunta(id), mia, suya: mia ? suya : null, suyaLista: !!suya };
}

// Mientras el otro no haya contestado, se puede cambiar la mía.
export function responder(texto) {
  const iso = hoyISO();
  return guardarRespuestaComun(`${yoSoy()}_${iso}`, {
    uid: yoSoy(), fecha: iso, pregunta: preguntaDe(iso), texto: texto.slice(0, LARGO_RESPUESTA), creado: Date.now(),
  });
}

// Las de otros días que contesté yo, de la más nueva a la más vieja.
export function preguntasPasadas() {
  const hoy = hoyISO();
  return Object.values(respuestasGuardadas())
    .filter((x) => x.uid === yoSoy() && x.fecha < hoy && PREGUNTAS[x.pregunta])
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((x) => ({ fecha: x.fecha, texto: textoPregunta(x.pregunta), mia: x, suya: respuesta(otroEs(), x.fecha) }));
}
