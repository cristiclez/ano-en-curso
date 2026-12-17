// =========================================================
//  TEXTO DE CORRIDO · entiende el día, la hora y la duración
//  de lo que escribes: «Dentista mañana a las 10:30»,
//  «cena con Haris el viernes 21h», «gimnasio lunes 18-19:30»,
//  «llamar a mamá hoy 20:00 media hora».
//  En español, inglés y griego (lo básico).
//
//  entender(texto, hoy = hoyISO()) →
//    { texto (sin lo entendido), fecha 'AAAA-MM-DD' | null, hora 'HH:MM' | null, duracion (min) | null }
// =========================================================

import { aISO, sumarDias, desdeISO, hoyISO } from './fechas.js';

const DIAS = [
  ['lunes', 'monday', 'mon', 'δευτερα'],
  ['martes', 'tuesday', 'tue', 'τριτη'],
  ['miercoles', 'wednesday', 'wed', 'τεταρτη'],
  ['jueves', 'thursday', 'thu', 'πεμπτη'],
  ['viernes', 'friday', 'fri', 'παρασκευη'],
  ['sabado', 'saturday', 'sat', 'σαββατο'],
  ['domingo', 'sunday', 'sun', 'κυριακη'],
];
const MESES = [
  ['enero', 'january', 'jan', 'ιανουαριου'], ['febrero', 'february', 'feb', 'φεβρουαριου'],
  ['marzo', 'march', 'mar', 'μαρτιου'], ['abril', 'april', 'apr', 'απριλιου'],
  ['mayo', 'may', 'μαιου'], ['junio', 'june', 'jun', 'ιουνιου'],
  ['julio', 'july', 'jul', 'ιουλιου'], ['agosto', 'august', 'aug', 'αυγουστου'],
  ['septiembre', 'setiembre', 'september', 'sep', 'σεπτεμβριου'], ['octubre', 'october', 'oct', 'οκτωβριου'],
  ['noviembre', 'november', 'nov', 'νοεμβριου'], ['diciembre', 'december', 'dec', 'δεκεμβριου'],
];

// Minúsculas y sin tildes, letra a letra (así las posiciones coinciden con el texto original).
function normal(texto) {
  return [...texto].map((c) => {
    const n = c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return n.length === 1 ? n : c.toLowerCase().slice(0, 1) || c;
  }).join('');
}

// Una palabra entera (sirve también para el griego, que \b no entiende).
const pal = (x) => `(?<![\\p{L}\\d])(?:${x})(?![\\p{L}\\d])`;
const dos = (n) => String(n).padStart(2, '0');

export function entender(original, hoy = hoyISO()) {
  const texto = original.slice(0, 200);
  const n = normal(texto);
  const cortes = []; // [inicio, fin] de lo entendido, para quitarlo del título
  const libre = (i, f) => !cortes.some(([a, b]) => i < b && f > a);
  // Busca el patrón en lo que aún no se ha usado; devuelve la coincidencia y la marca como usada.
  const buscar = (patron, alUsar) => {
    const re = new RegExp(patron, 'giu');
    let m;
    while ((m = re.exec(n))) {
      if (!libre(m.index, m.index + m[0].length)) continue;
      if (alUsar(m) === false) continue;
      cortes.push([m.index, m.index + m[0].length]);
      return m;
    }
    return null;
  };

  let fecha = null;
  let hora = null;
  let duracion = null;
  let tarde = false;

  // --- Parte del día (cambia la hora a la tarde/noche, no la fecha) ---
  buscar(pal('por la manana|de la manana|in the morning|το πρωι'), () => {});
  buscar(pal('por la tarde|de la tarde|por la noche|de la noche|in the (?:afternoon|evening)|at night|tonight|το απογευμα|το βραδυ'), () => { tarde = true; });

  // --- Día ---
  const base = desdeISO(hoy);
  buscar(pal('pasado manana|day after tomorrow|μεθαυριο'), () => { fecha = aISO(sumarDias(base, 2)); });
  if (!fecha) buscar(pal('manana|tomorrow|αυριο'), () => { fecha = aISO(sumarDias(base, 1)); });
  if (!fecha) buscar(pal('hoy|today|σημερα'), () => { fecha = hoy; });
  if (!fecha) {
    const nombres = DIAS.flat().join('|');
    buscar(`${pal(`(?:(?:el|este|el proximo|proximo|next|this|on|την|το)\\s+)?(${nombres})(?:\\s+que viene)?`)}`, (m) => {
      const i = DIAS.findIndex((d) => d.includes(m[1]));
      const hoyI = (base.getDay() + 6) % 7;
      let dif = (i - hoyI + 7) % 7;
      if (dif === 0 && /proximo|next|que viene/.test(m[0])) dif = 7;
      fecha = aISO(sumarDias(base, dif));
    });
  }
  const conAnio = (dia, mes, anio) => {
    let a = anio ? Number(anio) : base.getFullYear();
    if (a < 100) a += 2000;
    const f = new Date(a, mes, dia);
    if (f.getMonth() !== mes) return null;
    if (!anio && aISO(f) < hoy) f.setFullYear(a + 1); // ya pasó: el año que viene
    return aISO(f);
  };
  if (!fecha) {
    buscar(pal('(\\d{1,2})[/.](\\d{1,2})(?:[/.](\\d{2,4}))?'), (m) => { fecha = conAnio(Number(m[1]), Number(m[2]) - 1, m[3]); return !!fecha; });
  }
  if (!fecha) {
    const meses = MESES.flat().join('|');
    buscar(pal(`(\\d{1,2})\\s*(?:de\\s+)?(${meses})`), (m) => {
      fecha = conAnio(Number(m[1]), MESES.findIndex((x) => x.includes(m[2])), null); return !!fecha;
    }) || buscar(pal(`(${meses})\\s+(\\d{1,2})`), (m) => {
      fecha = conAnio(Number(m[2]), MESES.findIndex((x) => x.includes(m[1])), null); return !!fecha;
    });
  }

  // --- Hora ---
  const ponerHora = (h, min = 0) => {
    if (h > 23 || min > 59) return false;
    hora = `${dos(h)}:${dos(min)}`;
    return true;
  };
  // De 10 a 12 / 18-19:30 / from 9 to 11
  buscar(pal('(?:(de|desde|from|απο)\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:h\\s*)?(?:-|–|a|hasta|to|until|εως|μεχρι)\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:h)?'), (m) => {
    if (!m[1] && !m[3] && !m[5] && !/[-–]/.test(m[0])) return false; // «2 a 3» a secas, mejor no
    const ini = Number(m[2]) * 60 + Number(m[3] || 0);
    let fin = Number(m[4]) * 60 + Number(m[5] || 0);
    if (fin <= ini && fin + 12 * 60 > ini) fin += 12 * 60; // «de 11 a 1» → hasta las 13
    if (fin <= ini || fin > 24 * 60) return false;
    if (!ponerHora(Number(m[2]), Number(m[3] || 0))) return false;
    duracion = fin - ini;
    return true;
  });
  if (!hora) {
    buscar(pal('(?:a las|a la|at|στις)\\s+(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|h)?'), (m) => {
      let h = Number(m[1]);
      if (m[3] === 'pm' && h < 12) h += 12;
      if (m[3] === 'am' && h === 12) h = 0;
      return ponerHora(h, Number(m[2] || 0));
    });
  }
  if (!hora) buscar(pal('(\\d{1,2}):(\\d{2})'), (m) => ponerHora(Number(m[1]), Number(m[2])));
  if (!hora) {
    buscar(pal('(\\d{1,2})\\s*(am|pm)'), (m) => {
      let h = Number(m[1]);
      if (m[2] === 'pm' && h < 12) h += 12;
      if (m[2] === 'am' && h === 12) h = 0;
      return ponerHora(h);
    });
  }
  // «21h»: es hora si va de 7 a 23 y no lleva «durante/por/for» delante.
  if (!hora) {
    buscar(pal('(\\d{1,2})\\s*h'), (m) => {
      const h = Number(m[1]);
      const antes = n.slice(Math.max(0, m.index - 10), m.index);
      if (h < 7 || /(durante|por|for|για)\s*$/.test(antes)) return false;
      return ponerHora(h);
    });
  }
  if (hora && tarde) {
    const [h, min] = hora.split(':').map(Number);
    if (h < 12) hora = `${dos(h + 12)}:${dos(min)}`;
  }

  // --- Duración ---
  if (duracion === null) {
    const pre = '(?:(?:durante|por|for|για)\\s+)?';
    buscar(pal(`${pre}(?:hora y media|an hour and a half|μιαμιση ωρα)`), () => { duracion = 90; })
    || buscar(pal(`${pre}(?:media hora|half an hour|μιση ωρα)`), () => { duracion = 30; })
    || buscar(pal(`${pre}(\\d{1,2})\\s*h\\s*(\\d{2})`), (m) => { duracion = Number(m[1]) * 60 + Number(m[2]); })
    || buscar(pal(`${pre}(\\d{1,2}(?:[.,]5)?)\\s*(?:h|horas?|hours?|hrs?|ωρες|ωρα)`), (m) => {
      const v = Number(m[1].replace(',', '.'));
      if (!v || v > 12) return false;
      duracion = Math.round(v * 60);
      return true;
    })
    || buscar(pal(`${pre}(\\d{1,3})\\s*(?:min|mins|minutos?|minutes?|λεπτα)`), (m) => {
      const v = Number(m[1]);
      if (!v || v > 600) return false;
      duracion = v;
      return true;
    })
    || buscar(pal(`${pre}(?:una hora|an hour|1 hora|μια ωρα)`), () => { duracion = 60; });
  }

  // --- Lo que queda es el título ---
  let titulo = '';
  [...texto].forEach((c, i) => { titulo += cortes.some(([a, b]) => i >= a && i < b) ? ' ' : c; });
  titulo = titulo.replace(/\s+/g, ' ')
    .replace(/(?:\s+(?:el|la|a|de|para|on|at|for|the|το|την|στις|,|-))+\s*$/iu, '')
    .replace(/^\s*(?:el|on|,|-)\s+/iu, '')
    .replace(/[\s,;-]+$/u, '')
    .trim();
  return { texto: titulo, fecha, hora, duracion };
}
