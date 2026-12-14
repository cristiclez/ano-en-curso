// Las 10 áreas de vida, con su color de carpeta y su icono.
// El color es el nombre de una variable de css/estilos.css;
// el icono, un nombre de js/iconos.js.

export const AREAS = [
  { id: 'carrera',     nombre: 'Carrera',              color: 'amarillo',  icono: 'maletin' },
  { id: 'negocio',     nombre: 'Negocio',              color: 'rosa',      icono: 'tienda' },
  { id: 'dinero',      nombre: 'Dinero',               color: 'azul',      icono: 'cartera' },
  { id: 'salud',       nombre: 'Salud',                color: 'verde',     icono: 'corazon' },
  { id: 'crecimiento', nombre: 'Crecimiento personal', color: 'lila',      icono: 'brote' },
  { id: 'relaciones',  nombre: 'Relaciones',           color: 'melocoton', icono: 'personas' },
  { id: 'autocuidado', nombre: 'Autocuidado',          color: 'amarillo',  icono: 'luna' },
  { id: 'viajes',      nombre: 'Viajes',               color: 'rosa',      icono: 'avion' },
  { id: 'hogar',       nombre: 'Hogar',                color: 'azul',      icono: 'casa' },
  { id: 'felicidad',   nombre: 'Felicidad',            color: 'verde',     icono: 'sonrisa' },
];

export function area(id) {
  return AREAS.find((a) => a.id === id) || { id: '', nombre: 'Sin área', color: 'lila', icono: 'carpeta' };
}
