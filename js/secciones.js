// =========================================================
//  LISTA DE SECCIONES DE LA BARRA LATERAL
//
//  Para añadir una sección nueva:
//    1. Crea su archivo en js/secciones/<id>.js
//       (copia uno de los que ya hay como plantilla).
//    2. Añade una línea a SECCIONES con ese mismo id.
//  El orden de esta lista es el orden del menú.
// =========================================================

// Grupos de la barra lateral, en orden.
export const GRUPOS = ['Cada día', 'Mi 2027', 'Mi avance', 'Cuenta'];

export const SECCIONES = [
  { id: 'inicio',    nombre: 'Inicio',          icono: 'casa',       grupo: 'Cada día' },
  { id: 'planner',   nombre: 'Planner diario',  icono: 'calendario', grupo: 'Cada día' },
  { id: 'horario',   nombre: 'Mi horario',      icono: 'reloj',      grupo: 'Cada día' },
  { id: 'habitos',   nombre: 'Hábitos',         icono: 'chispa',     grupo: 'Cada día' },
  { id: 'areas',     nombre: 'Áreas de vida',   icono: 'carpeta',    grupo: 'Mi 2027' },
  { id: 'objetivos', nombre: 'Mis objetivos',   icono: 'diana',      grupo: 'Mi 2027' },
  { id: 'bingo',     nombre: 'Bingo de metas',  icono: 'cuadricula', grupo: 'Mi 2027' },
  { id: 'progreso',  nombre: 'Progreso',        icono: 'grafica',    grupo: 'Mi avance' },
  { id: 'revision',  nombre: 'Revisión semanal', icono: 'cuaderno',  grupo: 'Mi avance' },
  { id: 'ajustes',   nombre: 'Ajustes',         icono: 'ajustes',    grupo: 'Cuenta' },
];
