// Utilidades de fechas, en hora local y en el idioma elegido.

import { t, locale } from './i18n.js';

// Date → 'AAAA-MM-DD' (la clave que usamos para guardar cada día)
export function aISO(fecha) {
  const a = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

// 'AAAA-MM-DD' → Date (a medianoche, hora local)
export function desdeISO(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

// Iniciales de los días, de lunes a domingo: L M X J V S D (en el idioma elegido).
// Se usa como DIAS_CORTOS[i]: es un objeto que se lee cada vez.
const INICIALES = {
  es: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  el: ['Δ', 'Τ', 'Τ', 'Π', 'Π', 'Σ', 'Κ'],
};
export const DIAS_CORTOS = new Proxy([], {
  get(_, clave) {
    const lista = INICIALES[locale().slice(0, 2)] || INICIALES.es;
    const valor = lista[clave];
    return typeof valor === 'function' ? valor.bind(lista) : valor;
  },
});

// 'lunes', 'martes'… (0 = lunes)
export const nombreDiaSemana = (i) => new Intl.DateTimeFormat(locale(), { weekday: 'long' })
  .format(new Date(2024, 0, 1 + i)); // el 1-1-2024 fue lunes

export function sumarDias(fecha, dias) {
  const r = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  r.setDate(r.getDate() + dias);
  return r;
}

// Lunes de la semana de esa fecha (las semanas empiezan en lunes).
export function inicioSemana(fecha) {
  return sumarDias(fecha, -((fecha.getDay() + 6) % 7));
}

// Número de semana según la norma ISO (la que se usa en España).
export function numeroSemana(fecha) {
  const d = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()));
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7)); // jueves de esa semana
  const primerJueves = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - primerJueves) / 86400000 - 3 + ((primerJueves.getUTCDay() + 6) % 7)) / 7);
}

// '14 dic – 20 dic 2026'
export function rangoSemana(lunes) {
  const domingo = sumarDias(lunes, 6);
  const corto = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' });
  return `${corto.format(lunes)} – ${corto.format(domingo)} ${domingo.getFullYear()}`;
}

export function hoyISO() {
  return aISO(new Date());
}

const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// 'Domingo, 13 de diciembre'
export function fechaLarga(fecha = new Date()) {
  return mayuscula(new Intl.DateTimeFormat(locale(), {
    weekday: 'long', day: 'numeric', month: 'long',
  }).format(fecha));
}

// 'lun 14' / 'Mon 14' / 'Δευ 14'
export const fechaCorta = (fecha) => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric' }).format(fecha);

// 'lunes' / 'Monday' / 'Δευτέρα'
export const nombreDia = (fecha) => new Intl.DateTimeFormat(locale(), { weekday: 'long' }).format(fecha);

// 'diciembre', 'dic.'… (mes 0-11)
export const nombreMes = (mes, estilo = 'long') => new Intl.DateTimeFormat(locale(), { month: estilo })
  .format(new Date(2024, mes, 1));

export function saludo(fecha = new Date()) {
  const hora = fecha.getHours();
  if (hora >= 6 && hora < 14) return t('Buenos días');
  if (hora >= 14 && hora < 21) return t('Buenas tardes');
  return t('Buenas noches');
}

// Días de diferencia entre dos fechas, sin líos de cambio de hora.
export function diasEntre(desde, hasta) {
  const a = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const b = Date.UTC(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
  return Math.round((b - a) / 86400000);
}
