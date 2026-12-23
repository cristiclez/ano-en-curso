// =========================================================
//  LISTA DE SECCIONES DE LA BARRA LATERAL
//
//  Para añadir una sección nueva:
//    1. Crea su archivo en js/secciones/<id>.js
//       (copia uno de los que ya hay como plantilla).
//    2. Añade una línea a SECCIONES con ese mismo id.
//       (y la traducción de su nombre en js/idiomas/).
//  El orden de esta lista es el orden del menú.
// =========================================================

import { t } from './i18n.js';
import { datos } from './store.js';

// Grupos de la barra lateral, en orden. (Se traducen al mostrarlos.)
// «Mi {anio}» lleva el año del plan (js/anio.js).
export const GRUPOS = ['Cada día', 'Mi {anio}', 'Mi avance', 'Preparar'];

// mostrar: si existe, la sección solo sale en el menú cuando devuelve true.
const seccion = (id, nombre, icono, grupo, mostrar = null) => ({
  id, icono, grupo, mostrar, get nombre() { return t(nombre); },
});

// Mi horario se abre desde Mi agenda, no desde el menú.
export const SECCIONES = [
  seccion('inicio', 'Inicio', 'casa', 'Cada día'),
  seccion('planner', 'Mi agenda', 'calendario', 'Cada día'),
  seccion('nosotros', 'Nosotros', 'corazon', 'Cada día', () => !!datos().pareja?.uid),
  seccion('idiomas', 'Idiomas', 'idiomas', 'Cada día'),
  seccion('juegos', 'Juegos', 'dado', 'Cada día'),
  seccion('ciudad', 'Nuestra ciudad', 'casa', 'Cada día', () => false), // se abre desde Juegos
  seccion('casa', 'Nuestra casa', 'casa', 'Cada día', () => false), // se abre desde la ciudad
  seccion('habitos', 'Hábitos', 'chispa', 'Cada día'),
  seccion('listas', 'Listas', 'lista', 'Cada día'),
  seccion('dinero', 'Dinero', 'cartera', 'Mi {anio}'),
  seccion('objetivos', 'Mis objetivos', 'diana', 'Mi {anio}'),
  seccion('bingo', 'Bingo de metas', 'cuadricula', 'Mi {anio}'),
  seccion('progreso', 'Progreso', 'grafica', 'Mi avance'),
  seccion('revision', 'Revisión semanal', 'cuaderno', 'Mi avance'),
  seccion('horario', 'Mi horario', 'reloj', 'Preparar', () => false),
  seccion('ajustes', 'Ajustes', 'ajustes', 'Preparar'),
];
