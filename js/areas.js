// Las 10 áreas de vida, con su color de carpeta y su icono.
// El color es el nombre de una variable de css/estilos.css;
// el icono, un nombre de js/iconos.js. El nombre se traduce al leerlo.

import { t } from './i18n.js';

const crear = (id, nombre, color, icono) => ({
  id, color, icono, get nombre() { return t(nombre); },
});

export const AREAS = [
  crear('carrera', 'Carrera', 'amarillo', 'maletin'),
  crear('negocio', 'Negocio', 'rosa', 'tienda'),
  crear('dinero', 'Dinero', 'azul', 'cartera'),
  crear('salud', 'Salud', 'verde', 'corazon'),
  crear('crecimiento', 'Crecimiento personal', 'lila', 'brote'),
  crear('relaciones', 'Relaciones', 'melocoton', 'personas'),
  crear('autocuidado', 'Autocuidado', 'amarillo', 'luna'),
  crear('viajes', 'Viajes', 'rosa', 'avion'),
  crear('hogar', 'Hogar', 'azul', 'casa'),
  crear('felicidad', 'Felicidad', 'verde', 'sonrisa'),
];

const SIN_AREA = crear('', 'Sin área', 'lila', 'carpeta');

export function area(id) {
  return AREAS.find((a) => a.id === id) || SIN_AREA;
}
