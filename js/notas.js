// =========================================================
//  NOTAS · pósits de colores en Inicio.
//
//  Privadas:    datos().notas = [ { id, texto, color, fijada, creado, editado } ]
//  Compartidas: en el documento común de la pareja, mapa `notas`
//               { id: { id, texto, color, fijada, por: uid, creado, editado } } (js/nosotros.js).
//  Las dos las ven juntas: primero las fijadas, luego la última que se tocó.
// =========================================================

import { datos, cambiar, nuevoId } from './store.js';
import {
  hayNosotros, yoSoy, otroEs, notasCompartidas, guardarNotaCompartida, borrarNotaCompartida,
} from './nosotros.js';

export const COLORES_NOTA = ['amarillo', 'rosa', 'azul', 'verde', 'lila', 'melocoton'];

const ordenar = (a, b) => (b.fijada ? 1 : 0) - (a.fijada ? 1 : 0) || (b.editado || b.creado || 0) - (a.editado || a.creado || 0);

// Todas, con `compartida` y `deLaPareja` para pintarlas.
export function todasLasNotas(d = datos()) {
  const mias = (d.notas || []).map((n) => ({ ...n, compartida: false, deLaPareja: false }));
  const comunes = hayNosotros()
    ? Object.values(notasCompartidas()).map((n) => ({ ...n, compartida: true, deLaPareja: !!n.por && n.por === otroEs() }))
    : [];
  return [...mias, ...comunes].sort(ordenar);
}

const buscar = (id) => todasLasNotas().find((n) => n.id === id);

// Crea una nota. Devuelve null o el error de la nube ('sin-nube' | 'error').
export async function crearNota({ texto, color, compartida }) {
  const nota = { id: nuevoId(), texto, color, fijada: false, creado: Date.now(), editado: Date.now() };
  if (compartida && hayNosotros()) return guardarNotaCompartida({ ...nota, por: yoSoy() });
  cambiar((d) => { (d.notas ||= []).push(nota); });
  return null;
}

// Cambia texto, color, fijada o compartida (si cambia, la nota se mueve de sitio).
export async function cambiarNota(id, cambios) {
  const n = buscar(id);
  if (!n) return 'error';
  const { compartida: estaba, deLaPareja, ...limpia } = n;
  const quiere = 'compartida' in cambios ? !!cambios.compartida && hayNosotros() : estaba;
  const { compartida, ...resto } = cambios;
  const nueva = { ...limpia, ...resto, editado: 'fijada' in resto && Object.keys(resto).length === 1 ? n.editado : Date.now() };
  if (quiere) {
    const error = await guardarNotaCompartida({ ...nueva, por: nueva.por || yoSoy() });
    if (!error && !estaba) cambiar((d) => { d.notas = (d.notas || []).filter((x) => x.id !== id); });
    return error;
  }
  if (estaba) {
    const error = await borrarNotaCompartida(id);
    if (error) return error;
  }
  delete nueva.por;
  cambiar((d) => {
    d.notas = (d.notas || []).filter((x) => x.id !== id);
    d.notas.push(nueva);
  });
  return null;
}

export async function borrarNota(id) {
  const n = buscar(id);
  if (!n) return null;
  if (n.compartida) return borrarNotaCompartida(id);
  cambiar((d) => { d.notas = (d.notas || []).filter((x) => x.id !== id); });
  return null;
}
