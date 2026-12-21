// =========================================================
//  LISTAS · la compra, pelis y series, sitios a los que ir e ideas de regalo.
//
//  Privadas:    datos().listas = [ { id, lista, texto, nota, hecho, ref?, creado } ]
//  Compartidas: con pareja, las listas «compartibles» van al documento común
//               (mapa `listas` de js/nosotros.js), con `por: uid`.
//  Las ideas de regalo nunca se comparten (serían para él).
//  ref: id de una peli recomendada (js/pelis-datos.js), para no volver a proponerla.
// =========================================================

import { datos, cambiar, nuevoId } from './store.js';
import { t, idioma } from './i18n.js';
import {
  hayNosotros, yoSoy, otroEs, listasCompartidas, guardarElementoCompartido, borrarElementoCompartido,
} from './nosotros.js';
import { PELIS } from './pelis-datos.js';
import { azar } from './azar.js';
import { hoyISO } from './fechas.js';

export const LISTAS = [
  { id: 'compra', emoji: '🛒', compartible: true, get nombre() { return t('La compra'); }, get pista() { return t('Leche, pan, tomates…'); } },
  { id: 'pelis', emoji: '🎬', compartible: true, get nombre() { return t('Pelis y series'); }, get pista() { return t('Lo que queréis ver'); } },
  { id: 'sitios', emoji: '📍', compartible: true, get nombre() { return t('Sitios a los que ir'); }, get pista() { return t('Un restaurante, una playa, un viaje…'); } },
  { id: 'regalos', emoji: '🎁', compartible: false, get nombre() { return t('Ideas de regalo'); }, get pista() { return t('Lo que le gustaría a alguien'); } },
];
export const lista = (id) => LISTAS.find((l) => l.id === id) || LISTAS[0];

// ¿Lo nuevo de esta lista va al documento común?
export const vaCompartida = (idLista) => lista(idLista).compartible && hayNosotros();

// Todos los elementos de una lista: primero los pendientes (el último arriba), luego los hechos.
export function elementos(idLista, d = datos()) {
  const mios = (d.listas || []).filter((e) => e.lista === idLista).map((e) => ({ ...e, compartida: false, deLaPareja: false }));
  const comunes = lista(idLista).compartible && hayNosotros()
    ? Object.values(listasCompartidas()).filter((e) => e.lista === idLista)
      .map((e) => ({ ...e, compartida: true, deLaPareja: !!e.por && e.por === otroEs() }))
    : [];
  return [...mios, ...comunes].sort((a, b) => (a.hecho ? 1 : 0) - (b.hecho ? 1 : 0) || (b.creado || 0) - (a.creado || 0));
}

const buscar = (id) => LISTAS.flatMap((l) => elementos(l.id)).find((e) => e.id === id);

// Devuelven null o el error de la nube ('sin-nube' | 'error').
export async function crearElemento({ lista: idLista, texto, nota = '', ref = '', hecho = false }) {
  const e = { id: nuevoId(), lista: idLista, texto, nota, ref, hecho, creado: Date.now() };
  if (vaCompartida(idLista)) return guardarElementoCompartido({ ...e, por: yoSoy() });
  cambiar((d) => { (d.listas ||= []).push(e); });
  return null;
}

export async function cambiarElemento(id, cambios) {
  const e = buscar(id);
  if (!e) return 'error';
  const { compartida, deLaPareja, ...limpio } = e;
  if (compartida) return guardarElementoCompartido({ ...limpio, ...cambios });
  cambiar((d) => {
    const x = (d.listas || []).find((y) => y.id === id);
    if (x) Object.assign(x, cambios);
  });
  return null;
}

export async function borrarElemento(id) {
  const e = buscar(id);
  if (!e) return null;
  if (e.compartida) return borrarElementoCompartido(id);
  cambiar((d) => { d.listas = (d.listas || []).filter((x) => x.id !== id); });
  return null;
}

// Borra los hechos de una lista (en la compra: lo que ya está en el carro).
export async function borrarHechos(idLista) {
  const hechos = elementos(idLista).filter((e) => e.hecho);
  let error = null;
  for (const e of hechos.filter((x) => x.compartida)) error = (await borrarElementoCompartido(e.id)) || error;
  cambiar((d) => { d.listas = (d.listas || []).filter((x) => !(x.lista === idLista && x.hecho)); });
  return error;
}

// ---------- Pelis y series recomendadas ----------

export const TONOS = [
  { id: 'reir', emoji: '😂', get nombre() { return t('Para reír'); } },
  { id: 'emocion', emoji: '🥹', get nombre() { return t('Para emocionarse'); } },
  { id: 'intriga', emoji: '🔎', get nombre() { return t('Con intriga'); } },
  { id: 'amor', emoji: '💞', get nombre() { return t('Romántica'); } },
  { id: 'aventura', emoji: '🧭', get nombre() { return t('De aventuras'); } },
  { id: 'calma', emoji: '🍵', get nombre() { return t('Tranquila'); } },
];

const aObjeto = ([id, titulo, original, anio, tipo, lengua, tonos, es, en, el]) => ({
  id, titulo, original, anio, tipo, lengua, tonos: tonos.split(' '), es, en, el,
});
export const TODAS_LAS_PELIS = PELIS.map(aObjeto);
export const peli = (id) => TODAS_LAS_PELIS.find((p) => p.id === id) || null;

// Título y de qué va en el idioma de la app (en griego e inglés, el título original).
export const tituloPeli = (p) => (idioma() === 'es' ? p.titulo : p.original);
export const deQueVa = (p) => p[idioma()] || p.es;

// Las que encajan con los filtros y aún no están en la lista (ni vistas), en un orden
// barajado que cambia cada día. salto: para «Otras ideas».
export function recomendadas({ tipo = '', tono = '', lengua = '' } = {}, salto = 0, cuantas = 3) {
  const ya = new Set(elementos('pelis').map((e) => e.ref).filter(Boolean));
  const r = azar(`pelis-${hoyISO()}`);
  const todas = TODAS_LAS_PELIS
    .filter((p) => !ya.has(p.id))
    .filter((p) => !tipo || p.tipo === tipo)
    .filter((p) => !tono || p.tonos.includes(tono))
    .filter((p) => !lengua || p.lengua === lengua)
    .map((p) => ({ p, orden: r() }))
    .sort((a, b) => a.orden - b.orden)
    .map((x) => x.p);
  if (!todas.length) return { lista: [], total: 0 };
  const inicio = (salto * cuantas) % todas.length;
  const lista = [];
  for (let i = 0; i < Math.min(cuantas, todas.length); i += 1) lista.push(todas[(inicio + i) % todas.length]);
  return { lista, total: todas.length };
}
