// =========================================================
//  ALMACÉN DE DATOS
//  Todas las secciones leen y guardan aquí. De momento los
//  datos viven en este navegador (localStorage). En la fase
//  final este archivo se conectará con Firebase para
//  sincronizar el portátil y el móvil, sin tocar las secciones.
//
//  Forma de los datos:
//    perfil:            { nombre }
//    tareas:            { 'AAAA-MM-DD': [ { id, texto, hecha } ] }
//    habitos:           [ { id, nombre, color, metaSemanal } ]
//    registrosHabitos:  { idHabito: { 'AAAA-MM-DD': true } }
//    objetivos:         [ { id, titulo, area, hitos: [ { id, texto, hecho } ], pasos: [ { id, texto, hecho } ] } ]
//    intenciones:       { 'AAAA-MM-DD': 'texto' }
//    areas:             { idArea: { vision: 'texto', puntuacion: 1-10 } }
//    bingo:             { centroLibre: true, casillas: [ 25 × { texto, hecha } ] }
//    modificado:        marca de tiempo (ms) del último cambio; la usa
//                       js/sync.js para saber qué copia es más nueva.
//
//  Los oyentes de alCambiar reciben 'guardado', 'error' o 'remoto'
//  (cuando llegan datos del otro dispositivo).
// =========================================================

const CLAVE = 'ano-en-curso:v1';

const vacio = () => ({
  perfil: { nombre: '' },
  tareas: {},
  habitos: [],
  registrosHabitos: {},
  objetivos: [],
  intenciones: {},
  areas: {},
  bingo: {
    centroLibre: true,
    casillas: Array.from({ length: 25 }, () => ({ texto: '', hecha: false })),
  },
});

function cargar() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE));
    return { ...vacio(), ...guardado };
  } catch {
    return vacio();
  }
}

let estado = cargar();
const oyentes = new Set();

// Devuelve los datos actuales (solo para leer).
export function datos() {
  return estado;
}

// Cambia los datos y los guarda: cambiar((d) => { d.perfil.nombre = 'Ana'; })
export function cambiar(modificar) {
  modificar(estado);
  estado.modificado = Date.now();
  avisar(guardarLocal());
}

function guardarLocal() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
    return 'guardado';
  } catch (error) {
    console.error(error);
    return 'error';
  }
}

function avisar(resultado) {
  oyentes.forEach((fn) => fn(resultado));
}

// Pone los datos que llegan de la nube (sin marcarlos como cambio nuevo).
export function aplicarRemoto(nuevos) {
  estado = { ...vacio(), ...nuevos };
  guardarLocal();
  avisar('remoto');
}

// ¿Hay algo escrito en este dispositivo?
export function hayDatos() {
  return !!estado.modificado;
}

// Sustituye TODOS los datos (recuperar una copia o empezar de cero).
export function reemplazar(nuevos = {}) {
  cambiar((d) => {
    Object.keys(d).forEach((k) => delete d[k]);
    Object.assign(d, vacio(), nuevos);
  });
}

// Avisa cada vez que se guarda algo. Devuelve una función para dejar de escuchar.
export function alCambiar(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

export function nuevoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
