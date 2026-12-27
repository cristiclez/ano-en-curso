// =========================================================
//  SOBRE MÍ · los datos personales de Ajustes.
//  perfil: { nombre, idioma?, cumple: 'AAAA-MM-DD' | '', trabaja, estudia,
//            lengua: 'es' | 'el' | 'en' | 'otra' | '' (lengua materna),
//            vivo?, festivos? (dónde vive y sus festivos: js/festivos.js) }
//  - Con pareja enlazada, la ficha (sin el idioma de la app) se comparte
//    en el documento común (nosotros.js, mapa `fichas`).
//  - El cumpleaños sale solo como fecha especial (nosotros.js).
// =========================================================

import { datos } from './store.js';
import { t } from './i18n.js';
import { sitioPropio } from './festivos.js';

// Lenguas maternas que se pueden elegir; el nombre va siempre en su propia lengua.
export const LENGUAS_MATERNAS = [
  { id: 'es', nombre: 'Español' },
  { id: 'el', nombre: 'Ελληνικά' },
  { id: 'en', nombre: 'English' },
  { id: 'otra', get nombre() { return t('Otra'); } },
];
export const nombreLenguaMaterna = (id) => LENGUAS_MATERNAS.find((l) => l.id === id)?.nombre || '';

// La ficha que ve la pareja (solo esto).
export function fichaPropia(d = datos()) {
  const p = d.perfil || {};
  return {
    nombre: (p.nombre || '').trim(),
    cumple: /^\d{4}-\d{2}-\d{2}$/.test(p.cumple || '') ? p.cumple : '',
    trabaja: !!p.trabaja,
    estudia: !!p.estudia,
    lengua: LENGUAS_MATERNAS.some((l) => l.id === p.lengua) ? p.lengua : '',
    ...sitioPropio(d), // vivo y locales
  };
}

// «Trabaja y estudia», «Trabaja», «Estudia» o ''.
export function textoOcupacion(f) {
  if (f.trabaja && f.estudia) return t('Trabaja y estudia');
  if (f.trabaja) return t('Trabaja');
  if (f.estudia) return t('Estudia');
  return '';
}

// Años cumplidos a fecha de hoy (o null sin año fiable).
export function edad(cumple, hoy = new Date()) {
  if (!cumple) return null;
  const [a, m, dd] = cumple.split('-').map(Number);
  let n = hoy.getFullYear() - a;
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < dd)) n -= 1;
  return n >= 0 && n < 130 ? n : null;
}
