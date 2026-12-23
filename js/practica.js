// PRACTICAR · conversaciones cortas (js/conversaciones-datos.js) y juegos con mis palabras y mis frases.
// Aquí se preparan las preguntas; lo que se ve está en js/practica-vista.js. Nada cuenta para las monedas ni el marcador.
//   Conversación hecha: datos().aprender.conversaciones (js/vocabulario.js)
//   Lo que se falla y ya había visto vuelve mañana al repaso (repasarManana, js/repaso.js)

import { PALABRAS, misPalabras, vista } from './vocabulario.js';
import { TODAS, misFrases, loQueAprendo, textoDe, significadoDe } from './frases.js';

export const PREGUNTAS = 10;
export const RONDAS = 3;
export const POR_RONDA = 5;
const POCAS = 20; // con menos palabras mías, se completan con otras fáciles
const FACILES = ['expresiones', 'comida', 'casa', 'familia', 'numeros'];

export function barajar(lista) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();

// Quita las que se confundirían: mismo texto o mismo significado.
function distintas(lista) {
  const lengua = loQueAprendo(); const ya = new Set();
  return lista.filter((f) => {
    const claves = [`t:${llano(textoDe(f, lengua))}`, `s:${llano(significadoDe(f, lengua))}`];
    if (claves.some((k) => ya.has(k))) return false;
    claves.forEach((k) => ya.add(k));
    return true;
  });
}

export const faltanPalabras = () => misPalabras().length < POCAS;
// Primero las mías (las que aún no me sé, antes) y, si son pocas, algunas fáciles.
function palabras(n) {
  const mias = misPalabras();
  const orden = [...barajar(mias.filter((x) => !x.sabida)), ...barajar(mias.filter((x) => x.sabida))].map((x) => x.f);
  const otras = orden.length < POCAS ? barajar(PALABRAS.filter((p) => FACILES.includes(p.tema) && !vista(p.id))).slice(0, POCAS - orden.length) : [];
  return distintas([...orden, ...otras]).slice(0, n);
}

// ---------- Parejas ----------

export function crearParejas() {
  const todas = barajar(palabras(RONDAS * POR_RONDA));
  const rondas = [];
  for (let i = 0; i + POR_RONDA <= todas.length; i += POR_RONDA) {
    const f = todas.slice(i, i + POR_RONDA);
    rondas.push({ izq: f, der: barajar(f) });
  }
  return { tipo: 'parejas', rondas, n: 0, hechas: new Set(), elegida: null, mal: null, falladas: [], bien: 0, total: rondas.length * POR_RONDA };
}

// ---------- Escucha y elige ----------

export function crearEscucha() {
  const preguntas = barajar(palabras(PREGUNTAS)).map((f) => {
    // Las otras opciones, del mismo tema si se puede: así hay que fijarse.
    const cerca = barajar(PALABRAS.filter((p) => p.tema === f.tema && p.id !== f.id));
    const otras = distintas([f, ...cerca, ...barajar(PALABRAS).slice(0, 12)]).filter((p) => p.id !== f.id).slice(0, 3);
    return { f, opciones: barajar([f, ...otras]) };
  });
  return { tipo: 'escucha', preguntas, n: 0, tocada: null, falladas: [], bien: 0, total: preguntas.length };
}

// ---------- Completa la frase ----------

// ['¿Me', 'pasas', …] → las palabras de una frase que se pueden quitar: [{ i, palabra }]
const LETRAS = /[\p{L}’']+/u;
const quitables = (texto) => texto.split(' ').map((x, i) => ({ i, palabra: x.match(LETRAS)?.[0] || '' }))
  .filter(({ i, palabra }) => i > 0 && palabra.length >= 4 && palabra === palabra.toLowerCase()
    && (palabra.normalize('NFD').match(/\u0301/g) || []).length < 2); // «όνομά» solo va así delante de «σου»

export function crearHuecos() {
  const lengua = loQueAprendo();
  const mias = misFrases().map((x) => x.f);
  const lista = distintas([...barajar(mias).slice(0, 7), ...barajar(TODAS)]).filter((f) => quitables(textoDe(f, lengua)).length).slice(0, PREGUNTAS);
  const banco = [...new Set(TODAS.flatMap((f) => quitables(textoDe(f, lengua)).map((x) => x.palabra)))];
  const preguntas = barajar(lista).map((f) => {
    const texto = textoDe(f, lengua);
    const { i, palabra } = barajar(quitables(texto))[0];
    const enFrase = new Set(texto.split(' ').map((x) => llano(x.match(LETRAS)?.[0] || '')));
    // Ni las que ya están en la frase ni otra forma de la misma palabra.
    const otras = barajar(banco).filter((p) => !enFrase.has(llano(p)) && llano(p).slice(0, 4) !== llano(palabra).slice(0, 4))
      .sort((a, b) => Math.abs(a.length - palabra.length) - Math.abs(b.length - palabra.length)).slice(0, 12);
    const trozos = texto.split(' ');
    return { f, antes: trozos.slice(0, i).join(' '), hueco: trozos[i], palabra, despues: trozos.slice(i + 1).join(' '), opciones: barajar([palabra, ...barajar(otras).slice(0, 3)]) };
  });
  return { tipo: 'huecos', preguntas, n: 0, tocada: null, falladas: [], bien: 0, total: preguntas.length };
}
