// Utilidades de fechas, en hora local y en español.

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

export const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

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
  const corto = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
  return `${corto.format(lunes)} – ${corto.format(domingo)} ${domingo.getFullYear()}`;
}

export function hoyISO() {
  return aISO(new Date());
}

// 'Domingo, 13 de diciembre'
export function fechaLarga(fecha = new Date()) {
  const texto = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long', day: 'numeric', month: 'long',
  }).format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function saludo(fecha = new Date()) {
  const hora = fecha.getHours();
  if (hora >= 6 && hora < 14) return 'Buenos días';
  if (hora >= 14 && hora < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

// Días de diferencia entre dos fechas, sin líos de cambio de hora.
export function diasEntre(desde, hasta) {
  const a = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const b = Date.UTC(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
  return Math.round((b - a) / 86400000);
}
