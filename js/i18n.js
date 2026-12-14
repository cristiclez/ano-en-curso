// =========================================================
//  IDIOMAS · español (el original), inglés y griego
//
//  En el código, cada texto de la interfaz va en español dentro
//  de t():   t('Organizar mi semana')
//  con huecos entre llaves si lleva datos:
//            t('Libre {libre} · tareas {tareas}', { libre, tareas })
//  y en plural con tn():
//            tn(n, '{n} tarea', '{n} tareas')
//
//  Las traducciones están en js/idiomas/en.js y js/idiomas/el.js,
//  con el texto español como clave. Si falta alguna, se ve en
//  español (y se apunta en window.__faltan para encontrarla).
//
//  Los textos que escribe ella (tareas, objetivos…) no se traducen.
//  El idioma se guarda en datos().perfil.idioma (se sincroniza con
//  su cuenta). Si no hay ninguno, se usa el del dispositivo.
// =========================================================

import { datos } from './store.js';
import EN from './idiomas/en.js';
import EL from './idiomas/el.js';

export const IDIOMAS = [
  { id: 'es', nombre: 'Español', locale: 'es-ES' },
  { id: 'en', nombre: 'English', locale: 'en-GB' },
  { id: 'el', nombre: 'Ελληνικά', locale: 'el-GR' },
];
const DICCIONARIOS = { en: EN, el: EL };

export function idioma() {
  const elegido = datos().perfil?.idioma;
  if (IDIOMAS.some((i) => i.id === elegido)) return elegido;
  const delDispositivo = (navigator.language || 'es').slice(0, 2).toLowerCase();
  return IDIOMAS.some((i) => i.id === delDispositivo) ? delDispositivo : 'es';
}

// 'es-ES', 'en-GB' o 'el-GR', para Intl (fechas y números)
export const locale = () => IDIOMAS.find((i) => i.id === idioma()).locale;

export function t(texto, datosTexto) {
  const dic = DICCIONARIOS[idioma()];
  let resultado = texto;
  if (dic) {
    if (texto in dic) resultado = dic[texto];
    else (window.__faltan ||= new Set()).add(texto);
  }
  if (datosTexto) resultado = resultado.replace(/\{(\w+)\}/g, (_, k) => datosTexto[k] ?? '');
  return resultado;
}

// Lo mismo con otro nombre, para los archivos donde «t» ya es una tarea.
export const tr = t;

// Plural sencillo: tn(3, '{n} tarea', '{n} tareas') → '3 tareas'
export const tn = (n, uno, varios, datosTexto = {}) => t(n === 1 ? uno : varios, { n, ...datosTexto });
