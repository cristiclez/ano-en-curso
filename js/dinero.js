// =========================================================
//  DINERO · gastos apuntados al momento y huchas de ahorro.
//
//  datos().dinero = {
//    gastos: [ { id, fecha: 'AAAA-MM-DD', importe (céntimos), categoria, nota } ],
//    huchas: [ { id, nombre, meta (céntimos, 0 = sin meta), color, aportes: [ { id, fecha, importe (céntimos, negativo = sacar) } ] } ],
//    sueldos: [ { desde: 'AAAA-MM', importe (céntimos) } ]   el sueldo fijo de cada mes: vale el último con desde ≤ mes
//                                                          (cambiarlo no toca los meses anteriores; 0 = sin sueldo),
//    ingresos: [ { id, fecha, importe (céntimos), nota } ]   ingresos sueltos (extras, regalos, ventas…)
//  }
//  Se guarda en céntimos (números enteros) para que las sumas no fallen.
// =========================================================

import { datos } from './store.js';
import { t, locale } from './i18n.js';

// Categorías de gasto, en el orden en que salen los botones.
export const CATEGORIAS = [
  { id: 'comida', emoji: '🍽️', color: 'melocoton', get nombre() { return t('Comer fuera'); } },
  { id: 'super', emoji: '🛒', color: 'verde', get nombre() { return t('Súper'); } },
  { id: 'casa', emoji: '🏠', color: 'azul', get nombre() { return t('Casa'); } },
  { id: 'transporte', emoji: '🚌', color: 'amarillo', get nombre() { return t('Transporte'); } },
  { id: 'ocio', emoji: '🎟️', color: 'rosa', get nombre() { return t('Ocio'); } },
  { id: 'ropa', emoji: '👗', color: 'lila', get nombre() { return t('Ropa'); } },
  { id: 'salud', emoji: '💊', color: 'verde', get nombre() { return t('Salud'); } },
  { id: 'regalos', emoji: '🎁', color: 'rosa', get nombre() { return t('Regalos'); } },
  { id: 'viajes', emoji: '✈️', color: 'azul', get nombre() { return t('Viajes'); } },
  { id: 'otros', emoji: '✳️', color: 'amarillo', get nombre() { return t('Otros'); } },
];
export const categoria = (id) => CATEGORIAS.find((c) => c.id === id) || CATEGORIAS[CATEGORIAS.length - 1];

export const dineroDe = (d = datos()) => d.dinero || { gastos: [], huchas: [] };

// «12,50», «12.5», «1.234,56» o «1,234.56» → 1250 céntimos. null si no es un número válido.
export function aCentimos(texto) {
  let s = String(texto || '').trim().replace(/\s|€/g, '');
  if (!s) return null;
  const coma = s.lastIndexOf(','); const punto = s.lastIndexOf('.');
  const decimal = Math.max(coma, punto);
  // El separador de decimales es el último, si tiene 1 o 2 cifras detrás.
  if (decimal >= 0 && s.length - decimal - 1 <= 2) s = `${s.slice(0, decimal).replace(/[.,]/g, '')}.${s.slice(decimal + 1)}`;
  else s = s.replace(/[.,]/g, '');
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

export const euros = (centimos, { sinDecimales = false } = {}) => new Intl.NumberFormat(locale(), {
  style: 'currency', currency: 'EUR', minimumFractionDigits: sinDecimales ? 0 : 2, maximumFractionDigits: sinDecimales ? 0 : 2,
}).format((centimos || 0) / 100);

// 'AAAA-MM' de una fecha.
export const mesDe = (iso) => iso.slice(0, 7);

export function gastosDelMes(mes, d = datos()) {
  return dineroDe(d).gastos.filter((g) => mesDe(g.fecha) === mes);
}

export const suma = (lista) => lista.reduce((s, x) => s + x.importe, 0);

// Por categoría, de más a menos: [{ categoria, total }]
export function porCategoria(gastos) {
  const tot = {};
  gastos.forEach((g) => { tot[g.categoria] = (tot[g.categoria] || 0) + g.importe; });
  return Object.entries(tot).map(([id, total]) => ({ categoria: categoria(id), total })).sort((a, b) => b.total - a.total);
}

// ---------- Lo que entra ----------

// El sueldo fijo de un mes 'AAAA-MM' (0 si no hay).
export function sueldoDe(mes, d = datos()) {
  const lista = (dineroDe(d).sueldos || []).filter((s) => s.desde <= mes).sort((a, b) => a.desde.localeCompare(b.desde));
  return lista.at(-1)?.importe || 0;
}
export const ingresosSueltos = (mes, d = datos()) => (dineroDe(d).ingresos || []).filter((x) => mesDe(x.fecha) === mes);
// Sueldo + ingresos sueltos de ese mes.
export const ganadoEn = (mes, d = datos()) => sueldoDe(mes, d) + suma(ingresosSueltos(mes, d));

export const ahorradoEn = (hucha) => suma(hucha.aportes || []);
export const totalAhorrado = (d = datos()) => dineroDe(d).huchas.reduce((s, h) => s + ahorradoEn(h), 0);
