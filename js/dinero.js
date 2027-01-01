// =========================================================
//  DINERO · gastos apuntados al momento y huchas de ahorro.
//
//  datos().dinero = {
//    gastos: [ { id, fecha: 'AAAA-MM-DD', importe (céntimos), categoria, nota } ],
//    huchas: [ { id, nombre, meta (céntimos, 0 = sin meta), color, aportes: [ { id, fecha, importe (céntimos, negativo = sacar) } ] } ],
//    sueldos: [ { desde: 'AAAA-MM', importe (céntimos) } ]   el sueldo fijo de cada mes: vale el último con desde ≤ mes
//                                                          (cambiarlo no toca los meses anteriores; 0 = sin sueldo),
//    ingresos: [ { id, fecha, importe (céntimos), nota } ]   ingresos sueltos (extras, regalos, ventas…)
//    fijos: [ { id, nombre, importe, categoria, dia (1-31), desde: 'AAAA-MM', hasta?: 'AAAA-MM' } ]
//           gastos que se repiten cada mes: no se copian, se cuentan solos el día que tocan (los futuros, «próximos»)
//    limites: { categoria: céntimos }   lo que quiere gastar como mucho al mes en esa categoría
//  }
//  Gastos a medias con la pareja: mapa `gastos` del documento común (js/nosotros.js). A cada uno le cuenta su mitad
//  en sus gastos del mes; si el importe es impar, el céntimo de más es de quien paga.
//  Se guarda en céntimos (números enteros) para que las sumas no fallen.
// =========================================================

import { datos, cambiar, nuevoId } from './store.js';
import { t, locale } from './i18n.js';
import { hoyISO } from './fechas.js';
import { gastosCompartidos, yoSoy, hayNosotros, guardarGastoCompartido } from './nosotros.js';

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

// Rellena lo que falte (dentro de cambiar()).
export const asegurar = (d) => {
  d.dinero ||= { gastos: [], huchas: [] };
  d.dinero.sueldos ||= [];
  d.dinero.ingresos ||= [];
  d.dinero.fijos ||= [];
  d.dinero.limites ||= {};
  return d.dinero;
};

// Apunta un gasto: suelto, «fijo» (cada mes) o «medias» (con la pareja).
// Devuelve { deshacer: clave para borrarlo, g (si es a medias), promesa → null o el error de la nube }.
export function apuntarGasto({ importe, cat, fecha = hoyISO(), nota = '', fijo = false, medias = false }) {
  const id = nuevoId();
  if (fijo) {
    cambiar((d) => { asegurar(d).fijos.push({ id, nombre: nota || categoria(cat).nombre, importe, categoria: cat, dia: Number(fecha.slice(8)), desde: mesDe(fecha) }); });
    return { deshacer: `f:${id}`, promesa: Promise.resolve(null) };
  }
  if (medias) {
    const g = { id, tipo: 'gasto', fecha, importe, categoria: cat, nota, por: yoSoy(), creado: Date.now() };
    return { deshacer: `m:${id}`, g, promesa: guardarGastoCompartido(g) };
  }
  cambiar((d) => { asegurar(d).gastos.push({ id, fecha, importe, categoria: cat, nota }); });
  return { deshacer: id, promesa: Promise.resolve(null) };
}

// 'AAAA-MM' de una fecha.
export const mesDe = (iso) => iso.slice(0, 7);

// Los gastos de un mes: los apuntados, los fijos que ya han tocado y mi mitad de los de a medias.
export function gastosDelMes(mes, d = datos()) {
  return [
    ...dineroDe(d).gastos.filter((g) => mesDe(g.fecha) === mes),
    ...fijosDelMes(mes, d).filter((g) => g.fecha <= hoyISO()),
    ...mitadesDelMes(mes),
  ];
}

// ---------- Gastos fijos de cada mes ----------

const diasDelMes = (mes) => { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0).getDate(); };
export const fijoActivo = (f, mes) => f.desde <= mes && (!f.hasta || mes <= f.hasta);

// Cada fijo de ese mes como un gasto (el día 31 cae el último día en los meses cortos).
export function fijosDelMes(mes, d = datos()) {
  return (dineroDe(d).fijos || []).filter((f) => fijoActivo(f, mes)).map((f) => ({
    id: `f:${f.id}`, fijoId: f.id, fecha: `${mes}-${String(Math.min(f.dia, diasDelMes(mes))).padStart(2, '0')}`,
    importe: f.importe, categoria: f.categoria, nota: f.nombre, fijo: true,
  }));
}
// Los fijos de este mes que aún no han llegado.
export const proximosFijos = (d = datos()) => fijosDelMes(mesDe(hoyISO()), d).filter((g) => g.fecha > hoyISO()).sort((a, b) => a.fecha.localeCompare(b.fecha));

// ---------- Límites ----------

export const limiteDe = (cat, d = datos()) => dineroDe(d).limites?.[cat] || 0;
export const gastadoEnCategoria = (cat, mes, d = datos()) => suma(gastosDelMes(mes, d).filter((g) => g.categoria === cat));

// ---------- A medias con la pareja ----------

const mitadDeQuienNoPaga = (importe) => Math.floor(importe / 2);
export const miMitad = (g) => (g.por === yoSoy() ? g.importe - mitadDeQuienNoPaga(g.importe) : mitadDeQuienNoPaga(g.importe));

export function aMedias() {
  if (!hayNosotros()) return [];
  return Object.values(gastosCompartidos()).filter((g) => g && g.importe > 0).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.creado || 0) - (a.creado || 0));
}
function mitadesDelMes(mes) {
  return aMedias().filter((g) => g.tipo === 'gasto' && mesDe(g.fecha) === mes).map((g) => ({
    id: `m:${g.id}`, compartidoId: g.id, fecha: g.fecha, importe: miMitad(g), total: g.importe,
    categoria: g.categoria, nota: g.nota, compartido: true, pagoYo: g.por === yoSoy(),
  }));
}
// > 0: la pareja me debe; < 0: le debo yo.
export function saldoConPareja() {
  const yo = yoSoy();
  return aMedias().reduce((s, g) => {
    if (g.tipo === 'saldo') return s + (g.por === yo ? g.importe : -g.importe);
    const suya = mitadDeQuienNoPaga(g.importe);
    return s + (g.por === yo ? suya : -suya);
  }, 0);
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
