// =========================================================
//  ALMACÉN DE DATOS
//  Todas las secciones leen y guardan aquí. De momento los
//  datos viven en este navegador (localStorage). En la fase
//  final este archivo se conectará con Firebase para
//  sincronizar el portátil y el móvil, sin tocar las secciones.
//
//  Forma de los datos:
//    perfil:            { nombre, idioma?, cumple?, trabaja?, estudia?, lengua?, vivo?, festivos? (js/festivos.js) }   idioma: 'es' | 'en' | 'el' (si falta, el del dispositivo);
//                       el resto es la ficha «Sobre ti» (ver js/perfil.js)
//    tareas:            { 'AAAA-MM-DD': [ { id, texto, hecha,
//                         duracion (min, 30 si no hay), importancia ('alta'|'media'|'baja'),
//                         limite ('AAAA-MM-DD' | ''), hora ('HH:MM', opcional),
//                         fija (true si ella puso la hora a mano: el organizador no la mueve),
//                         objetivoId?, pasoId?, repetidaId? (viene de una regla de repetidas),
//                         pasos?: [{ id, texto, hecho }], nota? (texto libre, en la ficha) } ] }
//    revisiones:        { 'AAAA-MM-DD' (lunes): { animo: 1-5, mejor, aprendi, siguiente } }
//    repetidas:         [ reglas de las tareas que se repiten ] (forma en js/repetidas.js)
//    horario:           { jornadas: [7 × { inicio, fin } | null] (0 = lunes; null = no hago tareas),
//                         bloques: [ { id, nombre, tipo?: 'trabajo'|'estudio'|'', dias: [0-6], inicio, fin } ]   ocupaciones fijas,
//                         puntuales: [ { id, nombre, fecha, fechaFin?, inicio, fin, nota?, repite?, saltar? } ]  citas sueltas (repite: js/varios-dias.js),
//                         excepciones: [ { id, nombre, desde, hasta, modo: 'nada'|'libre',
//                                          horas?: { inicio, fin } (viaje en el que sí hace tareas),
//                                          quitar?: [idBloque] (festivo: qué ocupaciones fijas no cuentan; sin lista, ninguna) } ],
//                         descanso: minutos entre tareas }
//    habitos:           [ { id, nombre, color, metaSemanal } ]
//    registrosHabitos:  { idHabito: { 'AAAA-MM-DD': true } }   (hábito con cantidad: true solo al llegar a la meta)
//    cantidadesHabitos: { idHabito: { 'AAAA-MM-DD': n } }      cuántas lleva ese día (hábitos con h.cantidad = { meta, unidad })
//    descansosHabitos:  { idHabito: { 'AAAA-MM-DD': true } }   días de descanso (☾): no rompen la racha (js/habitos.js)
//    animos:            { 'AAAA-MM-DD': 1-5 }                  cómo estoy hoy (Inicio; mapa en Progreso)
//    rutinas:           [ { id, nombre, emoji, pasos: [{ id, texto }] } ]   (js/rutinas.js)
//    rutinasHechas:     { 'AAAA-MM-DD': { idRutina: [idPaso] } }
//    focos:             { 'AAAA-MM-DD': minutos }   minutos de concentración terminados (js/foco.js)
//    repasos:           { 'el:dia-3': { nivel, toca } }   sin usar desde el 25-12-2026 (sección Idiomas, quitada); se conserva
//    aprender:          { lengua?, hoy?, vistas, propias, lecciones, conversaciones? }   ídem
//    avisos:            { activos, antes, manana, noche, pareja }   avisos en el móvil (js/avisos.js)
//    objetivos:         [ { id, titulo, area, tipo, …, hitos: [ { id, texto, hecho } ], pasos: [ { id, texto, hecho } ] } ] (ver js/metas.js)
//    intenciones:       { 'AAAA-MM-DD': 'texto' }
//    areas:             { idArea: { vision: 'texto', puntuacion: 1-10 } }
//    bingo:             { version: 3, tamano: 3|4|5, casillas: [ null | { clave, texto, desde?, tachada? } | { propia, texto, hecha } ] } (ver js/metas.js)
//    pareja:            null | { codigo, creado } | { uid, nombre, visto? }  (ver js/pareja.js)
//    juegos:            { casa?: { muebles, estilo } (js/casa.js), ciudad?: { cosas, terreno } (js/ciudad.js), monigote, partidas: { 'AAAA-MM-DD': {…} } }       (ver js/juegos.js)
//    dinero:            { gastos, huchas, sueldos, ingresos }              (ver js/dinero.js)
//    notas:             [ { id, texto, color, fijada, creado, editado } ]  pósits privados (los compartidos, en js/nosotros.js)
//    sinDia:            [ tarea sin día, con algunDia?: true ]  «cuando haya hueco» y «algún día» (Mi agenda)
//    listas:            [ { id, lista, texto, nota, hecho, ref?, creado } ]  listas privadas (las compartidas, en js/nosotros.js; ver js/listas.js)
//    google:            copia de los eventos de Google Calendar (ver js/google.js); sin ella, no está conectada
//    modificado:        marca de tiempo (ms) del último cambio; la usa
//                       js/sync.js para saber qué copia es más nueva.
//
//  Los oyentes de alCambiar reciben 'guardado', 'error' o 'remoto'
//  (cuando llegan datos del otro dispositivo).
// =========================================================

const CLAVE = 'ano-en-curso:v1';

export const vacio = () => ({
  perfil: { nombre: '' },
  tareas: {},
  sinDia: [],
  repetidas: [],
  revisiones: {},
  habitos: [],
  registrosHabitos: {},
  cantidadesHabitos: {},
  descansosHabitos: {},
  animos: {},
  rutinas: [],
  rutinasHechas: {},
  focos: {},
  repasos: {},
  aprender: { vistas: {}, propias: [], lecciones: {} },
  avisos: {},
  objetivos: [],
  intenciones: {},
  areas: {},
  pareja: null,
  juegos: { partidas: {} },
  dinero: { gastos: [], huchas: [] },
  notas: [],
  listas: [],
  bingo: { version: 3, tamano: 3, casillas: Array(9).fill(null) },
  horario: {
    jornadas: [0, 1, 2, 3, 4, 5, 6].map((i) => (i < 5 ? { inicio: '08:00', fin: '21:00' } : { inicio: '10:00', fin: '20:00' })),
    bloques: [],
    puntuales: [],
    excepciones: [],
    descanso: 10,
  },
});

// Lo que había guardado al abrir la app, antes de tocar nada (texto o null).
export const copiaAlArrancar = localStorage.getItem(CLAVE);

function leer(texto) {
  try {
    return { ...vacio(), ...JSON.parse(texto) };
  } catch {
    return vacio();
  }
}

let guardado = copiaAlArrancar; // el texto que esta pestaña leyó o escribió por última vez
let estado = leer(guardado);
const oyentes = new Set();
let sinPintar = false; // ha llegado algo de otra pestaña y aún no se ha dibujado

// Si la app está abierta en otra pestaña y ha guardado algo, se coge lo suyo
// (cada pestaña guarda al momento, así que aquí no hay nada pendiente).
export function refrescar() {
  const ahora = localStorage.getItem(CLAVE);
  if (ahora === null || ahora === guardado) return false;
  guardado = ahora;
  estado = leer(ahora);
  sinPintar = true;
  return true;
}
window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE) return;
  refrescar();
  if (sinPintar) { sinPintar = false; avisar('remoto'); }
});

// Devuelve los datos actuales (solo para leer).
export function datos() {
  return estado;
}

// Cambia los datos y los guarda: cambiar((d) => { d.perfil.nombre = 'Ana'; })
export function cambiar(modificar) {
  refrescar();
  modificar(estado);
  estado.modificado = Date.now();
  avisar(guardarLocal());
}

function guardarLocal() {
  try {
    const texto = JSON.stringify(estado);
    localStorage.setItem(CLAVE, texto);
    guardado = texto;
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
