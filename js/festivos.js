// =========================================================
//  FESTIVOS · los del sitio donde vive cada uno, calculados aquí (sin consultar ninguna web).
//  perfil.vivo:      { pais: 'ES' | … | 'otro' | '', region: 'MD' | …, ciudad: 'texto' }
//  perfil.festivos:  { trabajo: { iso: true } (festivos en los que sí trabaja),
//                      locales: [{ id, fecha, nombre, anual }] (los de su ciudad, a mano) }
//  - En España, los de cada año salen en el BOE en octubre: OFICIALES tiene los años ya publicados.
//    Para añadir un año, copiar la tabla del BOE. Los demás años se calculan (solo los seguros).
//  - En los demás países, con reglas fijas y las dos Pascuas (la católica y la ortodoxa).
//  Un festivo funciona como una excepción «día libre» de Mi horario: quita trabajo y estudios (js/horario.js).
// =========================================================

import { datos } from './store.js';
import { t, locale } from './i18n.js';
import { MUNICIPIOS_PT, ACORES, MADEIRA, CIUDADES_DE, CIUDADES_ES, SIN_ASUNCION, EXTRA_DE } from './ciudades-datos.js';

// ---------- Fechas que se mueven ----------

const DIA = 86400000;
const utc = (a, m, d) => new Date(Date.UTC(a, m - 1, d));
const aTexto = (f) => f.toISOString().slice(0, 10);

function pascua(a) { // católica (gregoriana)
  const c = Math.floor(a / 100); const n = a % 19;
  const h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * n + 15) % 30;
  const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - n) / 11));
  const j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7;
  const l = i - j; const m = 3 + Math.floor((l + 40) / 44);
  return utc(a, m, l + 28 - 31 * Math.floor(m / 4));
}
function pascuaOrtodoxa(a) { // juliana, 13 días después en nuestro calendario (hasta 2099)
  const d = (19 * (a % 19) + 15) % 30;
  const e = (2 * (a % 4) + 4 * (a % 7) - d + 34) % 7;
  const m = Math.floor((d + e + 114) / 31);
  return new Date(utc(a, m, ((d + e + 114) % 31) + 1).getTime() + 13 * DIA);
}

// Reglas: '12-25' fijo · 'P-2' / 'O50' días desde la Pascua católica / ortodoxa ·
// 'L1-05' primer lunes de mayo · 'U-08' último lunes de agosto · 'X' miércoles antes del 23-11 · 'B' santa Brígida
function fechaDe(regla, a) {
  if (/^\d/.test(regla)) return utc(a, Number(regla.slice(0, 2)), Number(regla.slice(3)));
  const mas = (f, n) => new Date(f.getTime() + n * DIA);
  const lunes = (f) => mas(f, (8 - f.getUTCDay()) % 7); // ese lunes o el siguiente
  if (regla[0] === 'P') return mas(pascua(a), Number(regla.slice(1)));
  if (regla[0] === 'O') return mas(pascuaOrtodoxa(a), Number(regla.slice(1)));
  if (regla[0] === 'L') return mas(lunes(utc(a, Number(regla.slice(3)), 1)), (Number(regla[1]) - 1) * 7);
  if (regla[0] === 'U') return mas(lunes(utc(a, Number(regla.slice(2)) + 1, 1)), -7);
  if (regla[0] === 'N') { // 'N02-07+1': el día siguiente al segundo domingo de julio
    const [dia, cual, mes] = [Number(regla[1]), Number(regla[2]), Number(regla.slice(4, 6))];
    const primero = utc(a, cual ? mes : mes + 1, 1);
    return mas(primero, ((dia - primero.getUTCDay() + 7) % 7) + (cual ? cual - 1 : -1) * 7 + Number(regla.slice(7)));
  }
  if (regla === 'X') { const f = utc(a, 11, 22); return mas(f, -((f.getUTCDay() + 4) % 7)); }
  const b = utc(a, 2, 1);
  return b.getUTCDay() === 5 ? b : lunes(b);
}

// ---------- Países ----------
// [regla, nombre, regiones?] (sin regiones: en todo el país). Los nombres se traducen al leerlos.

const PAISES = {
  ES: {
    regiones: {
      AN: 'Andalucía', AR: 'Aragón', AS: 'Asturias', IB: 'Illes Balears',
      'CN-HI': 'Canarias · El Hierro', 'CN-FU': 'Canarias · Fuerteventura', 'CN-GC': 'Canarias · Gran Canaria', 'CN-GO': 'Canarias · La Gomera',
      'CN-PA': 'Canarias · La Palma', 'CN-LZ': 'Canarias · Lanzarote', 'CN-TF': 'Canarias · Tenerife',
      CB: 'Cantabria', CM: 'Castilla-La Mancha', CL: 'Castilla y León', CT: 'Catalunya', CE: 'Ceuta', VC: 'Comunitat Valenciana',
      EX: 'Extremadura', GA: 'Galicia', RI: 'La Rioja', MD: 'Madrid', ML: 'Melilla', MC: 'Murcia', NC: 'Navarra', PV: 'País Vasco / Euskadi',
    },
    // Años sin publicar: lo que se repite siempre. Lo que cae en domingo lo decide cada comunidad: no se pone.
    sinDomingos: true,
    dias: [
      ['01-01', 'Año Nuevo'], ['01-06', 'Reyes'], ['P-3', 'Jueves Santo', 'AN AR AS IB CN CB CM CL EX GA MD MC NC PV RI CE ML'], ['P-2', 'Viernes Santo'],
      ['P1', 'Lunes de Pascua', 'IB CT NC PV RI VC'], ['05-01', 'Día del Trabajo'], ['08-15', 'La Asunción'], ['10-12', 'Fiesta Nacional'],
      ['11-01', 'Todos los Santos'], ['12-06', 'Día de la Constitución'], ['12-08', 'La Inmaculada'], ['12-25', 'Navidad'],
      ['02-28', 'Día de Andalucía', 'AN'], ['03-01', 'Día de las Illes Balears', 'IB'], ['04-23', 'San Jorge, Día de Aragón', 'AR'], ['04-23', 'Día de Castilla y León', 'CL'],
      ['05-02', 'Día de la Comunidad de Madrid', 'MD'], ['05-17', 'Día de las Letras Gallegas', 'GA'], ['05-30', 'Día de Canarias', 'CN'], ['05-31', 'Día de Castilla-La Mancha', 'CM'],
      ['06-09', 'Día de la Región de Murcia', 'MC'], ['06-09', 'Día de La Rioja', 'RI'], ['06-24', 'San Juan', 'CT'], ['07-28', 'Día de las Instituciones de Cantabria', 'CB'],
      ['08-05', 'Nuestra Señora de África', 'CE'], ['09-08', 'Día de Asturias', 'AS'], ['09-08', 'Día de Extremadura', 'EX'], ['09-11', 'Diada de Catalunya', 'CT'],
      ['09-15', 'La Bien Aparecida', 'CB'], ['10-09', 'Día de la Comunitat Valenciana', 'VC'], ['12-26', 'San Esteban', 'CT'],
    ],
  },
  GR: {
    dias: [
      ['01-01', 'Año Nuevo'], ['01-06', 'Epifanía'], ['O-48', 'Lunes Limpio'], ['03-25', 'Día de la Independencia griega'], ['O-2', 'Viernes Santo'], ['O0', 'Domingo de Pascua'],
      ['O1', 'Lunes de Pascua'], ['05-01', 'Día del Trabajo'], ['O50', 'Lunes del Espíritu Santo'], ['08-15', 'La Asunción'], ['10-28', 'Día del No'], ['12-25', 'Navidad'], ['12-26', 'Segundo día de Navidad'],
    ],
  },
  CY: {
    dias: [
      ['01-01', 'Año Nuevo'], ['01-06', 'Epifanía'], ['O-48', 'Lunes Limpio'], ['03-25', 'Día de la Independencia griega'], ['04-01', 'Día Nacional de Chipre'], ['O-2', 'Viernes Santo'], ['O0', 'Domingo de Pascua'],
      ['O1', 'Lunes de Pascua'], ['05-01', 'Día del Trabajo'], ['O50', 'Lunes del Espíritu Santo'], ['08-15', 'La Asunción'], ['10-01', 'Día de la Independencia de Chipre'], ['10-28', 'Día del No'], ['12-25', 'Navidad'], ['12-26', 'Segundo día de Navidad'],
    ],
  },
  PT: {
    regiones: { CO: 'Continente', 20: 'Açores', 30: 'Madeira' },
    dias: [
      ['01-01', 'Año Nuevo'], ['P-2', 'Viernes Santo'], ['P0', 'Domingo de Pascua'], ['04-25', 'Día de la Libertad'], ['05-01', 'Día del Trabajo'], ['P60', 'Corpus Christi'],
      ['06-10', 'Día de Portugal'], ['08-15', 'La Asunción'], ['10-05', 'Día de la República'], ['11-01', 'Todos los Santos'], ['12-01', 'Restauración de la Independencia'], ['12-08', 'La Inmaculada'], ['12-25', 'Navidad'],
      ['P50', 'Día de las Azores', '20'], ['07-01', 'Día de Madeira', '30'], ['12-26', 'Segundo día de Navidad', '30'],
    ],
  },
  FR: {
    regiones: { FR: 'France', AM: 'Alsace-Moselle' },
    dias: [
      ['01-01', 'Año Nuevo'], ['P-2', 'Viernes Santo', 'AM'], ['P1', 'Lunes de Pascua'], ['05-01', 'Día del Trabajo'], ['05-08', 'Victoria de 1945'], ['P39', 'La Ascensión'], ['P50', 'Lunes de Pentecostés'],
      ['07-14', 'Fiesta Nacional'], ['08-15', 'La Asunción'], ['11-01', 'Todos los Santos'], ['11-11', 'Armisticio de 1918'], ['12-25', 'Navidad'], ['12-26', 'Segundo día de Navidad', 'AM'],
    ],
  },
  IT: {
    dias: [
      ['01-01', 'Año Nuevo'], ['01-06', 'Epifanía'], ['P0', 'Domingo de Pascua'], ['P1', 'Lunes de Pascua'], ['04-25', 'Día de la Liberación'], ['05-01', 'Día del Trabajo'], ['06-02', 'Día de la República'],
      ['08-15', 'La Asunción'], ['10-04', 'San Francisco de Asís'], ['11-01', 'Todos los Santos'], ['12-08', 'La Inmaculada'], ['12-25', 'Navidad'], ['12-26', 'San Esteban'],
    ],
  },
  DE: {
    regiones: {
      BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen',
      NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen',
    },
    dias: [
      ['01-01', 'Año Nuevo'], ['01-06', 'Reyes', 'BW BY ST'], ['03-08', 'Día de la Mujer', 'BE MV'], ['P-2', 'Viernes Santo'], ['P0', 'Domingo de Pascua', 'BB'], ['P1', 'Lunes de Pascua'], ['05-01', 'Día del Trabajo'],
      ['P39', 'La Ascensión'], ['P49', 'Domingo de Pentecostés', 'BB'], ['P50', 'Lunes de Pentecostés'], ['P60', 'Corpus Christi', 'BW BY HE NW RP SL'], ['08-15', 'La Asunción', 'BY SL'], ['09-20', 'Día de la Infancia', 'TH'],
      ['10-03', 'Día de la Unidad Alemana'], ['10-31', 'Día de la Reforma', 'BB MV SN ST TH HB HH NI SH'], ['11-01', 'Todos los Santos', 'BW BY NW RP SL'], ['X', 'Día de Penitencia', 'SN'], ['12-25', 'Navidad'], ['12-26', 'Segundo día de Navidad'],
    ],
  },
  GB: {
    regiones: { ENG: 'England', SCT: 'Scotland', WLS: 'Wales', NIR: 'Northern Ireland' },
    mover: true, // lo que cae en fin de semana pasa al siguiente día laborable
    dias: [
      ['01-01', 'Año Nuevo'], ['01-02', '2 de enero', 'SCT'], ['03-17', 'San Patricio', 'NIR'], ['P-2', 'Viernes Santo'], ['P1', 'Lunes de Pascua', 'ENG WLS NIR'], ['L1-05', 'Festivo de principios de mayo'],
      ['U-05', 'Festivo de primavera'], ['07-12', 'Batalla del Boyne', 'NIR'], ['L1-08', 'Festivo de verano', 'SCT'], ['U-08', 'Festivo de verano', 'ENG WLS NIR'], ['11-30', 'San Andrés', 'SCT'], ['12-25', 'Navidad'], ['12-26', 'Segundo día de Navidad'],
    ],
  },
  IE: {
    dias: [
      ['01-01', 'Año Nuevo'], ['B', 'Santa Brígida'], ['03-17', 'San Patricio'], ['P1', 'Lunes de Pascua'], ['L1-05', 'Festivo de mayo'], ['L1-06', 'Festivo de junio'],
      ['L1-08', 'Festivo de agosto'], ['U-10', 'Festivo de octubre'], ['12-25', 'Navidad'], ['12-26', 'San Esteban'],
    ],
  },
  NL: {
    dias: [
      ['01-01', 'Año Nuevo'], ['P0', 'Domingo de Pascua'], ['P1', 'Lunes de Pascua'], ['04-27', 'Día del Rey'], ['P39', 'La Ascensión'], ['P49', 'Domingo de Pentecostés'], ['P50', 'Lunes de Pentecostés'],
      ['12-25', 'Navidad'], ['12-26', 'Segundo día de Navidad'],
    ],
  },
  BE: {
    dias: [
      ['01-01', 'Año Nuevo'], ['P1', 'Lunes de Pascua'], ['05-01', 'Día del Trabajo'], ['P39', 'La Ascensión'], ['P50', 'Lunes de Pentecostés'], ['07-21', 'Fiesta Nacional'],
      ['08-15', 'La Asunción'], ['11-01', 'Todos los Santos'], ['11-11', 'Armisticio de 1918'], ['12-25', 'Navidad'],
    ],
  },
  AT: {
    dias: [
      ['01-01', 'Año Nuevo'], ['01-06', 'Reyes'], ['P1', 'Lunes de Pascua'], ['05-01', 'Día del Trabajo'], ['P39', 'La Ascensión'], ['P50', 'Lunes de Pentecostés'], ['P60', 'Corpus Christi'],
      ['08-15', 'La Asunción'], ['10-26', 'Fiesta Nacional'], ['11-01', 'Todos los Santos'], ['12-08', 'La Inmaculada'], ['12-25', 'Navidad'], ['12-26', 'San Esteban'],
    ],
  },
};

// España, año a año. 2027: BOE-A-2026-21254 (13-10-2026).
const OFICIALES = {
  2027: [
    ['01-01', 'Año Nuevo'], ['01-06', 'Reyes'], ['03-01', 'Día de Andalucía', 'AN'], ['03-01', 'Día de las Illes Balears', 'IB'], ['03-10', 'Fin del Ramadán (Eid al-Fitr)', 'ML'],
    ['03-19', 'San José', 'GA MD MC NC VC'], ['03-25', 'Jueves Santo', 'AN AR AS IB CN CB CM CL EX GA MD MC NC PV RI CE ML'], ['03-26', 'Viernes Santo'], ['03-29', 'Lunes de Pascua', 'IB CT NC PV RI VC'],
    ['04-23', 'San Jorge, Día de Aragón', 'AR'], ['04-23', 'Día de Castilla y León', 'CL'], ['05-01', 'Día del Trabajo'], ['05-17', 'Día de las Letras Gallegas', 'GA'], ['05-17', 'Fiesta del Sacrificio (Eid al-Adha)', 'CE ML'],
    ['05-27', 'Corpus Christi', 'CM'], ['05-31', 'Día de Castilla-La Mancha', 'CM'], ['06-09', 'Día de la Región de Murcia', 'MC'], ['06-09', 'Día de La Rioja', 'RI'], ['06-24', 'San Juan', 'CT'],
    ['07-28', 'Día de las Instituciones de Cantabria', 'CB'], ['08-05', 'Nuestra Señora de África', 'CE'], ['08-16', 'Lunes después de la Asunción', 'AN AR AS CN CL MD'], ['09-08', 'Día de Asturias', 'AS'], ['09-08', 'Día de Extremadura', 'EX'],
    ['09-11', 'Diada de Catalunya', 'CT'], ['09-15', 'La Bien Aparecida', 'CB'], ['10-07', 'Aniversario del primer Gobierno Vasco', 'PV'], ['10-09', 'Día de la Comunitat Valenciana', 'VC'], ['10-11', 'En lugar del 15 de agosto', 'EX'],
    ['10-12', 'Fiesta Nacional'], ['11-01', 'Todos los Santos'], ['12-06', 'Día de la Constitución'], ['12-08', 'La Inmaculada'], ['12-25', 'Navidad'],
    ['09-24', 'Virgen de los Reyes', 'CN-HI'], ['09-17', 'Virgen de la Peña', 'CN-FU'], ['09-08', 'Virgen del Pino', 'CN-GC'], ['10-04', 'Virgen de Guadalupe', 'CN-GO'],
    ['08-05', 'Virgen de las Nieves', 'CN-PA'], ['09-15', 'Virgen de los Volcanes', 'CN-LZ'], ['02-02', 'Virgen de la Candelaria', 'CN-TF'],
  ],
};

export const PAISES_CON_FESTIVOS = Object.keys(PAISES);
export const regionesDe = (pais) => Object.entries(PAISES[pais]?.regiones || {}).map(([id, nombre]) => ({ id, nombre }))
  .sort((a, b) => a.nombre.localeCompare(b.nombre));
export const nombrePais = (pais) => {
  if (pais === 'otro') return t('Otro país');
  try { return new Intl.DisplayNames([locale()], { type: 'region' }).of(pais); } catch { return pais; }
};
// «Valencia, Comunitat Valenciana, España»
export const textoSitio = (v) => (v?.pais ? [v.ciudad, PAISES[v.pais]?.regiones?.[v.region], v.pais === 'otro' ? '' : nombrePais(v.pais)].filter((x, i, l) => x && l.indexOf(x) === i).join(', ') : '');

// ¿Es todavía un cálculo, a falta del calendario oficial? (solo España)
export const esProvisional = (pais, anio) => pais === 'ES' && !OFICIALES[anio];

// ---------- Ciudades ----------

const CIUDADES = {
  PT: MUNICIPIOS_PT.flatMap(([regla, nombre, lista]) => lista.split('; ').map((ciudad) => ({
    ciudad, region: ACORES.includes(ciudad) ? '20' : MADEIRA.includes(ciudad) ? '30' : 'CO', dias: [[regla, nombre]],
  }))),
  DE: Object.entries(CIUDADES_DE).flatMap(([region, lista]) => lista.split('; ').map((ciudad) => ({
    ciudad, region, dias: EXTRA_DE[ciudad] || [],
  }))),
  ES: Object.entries(CIUDADES_ES).flatMap(([region, lista]) => Object.entries(lista).map(([ciudad, dias]) => ({ ciudad, region, dias }))),
};
Object.values(CIUDADES).forEach((l) => l.sort((a, b) => a.ciudad.localeCompare(b.ciudad)));
// Las de ese país (y región, si se dice). Vacío: de ese país la ciudad se escribe a mano.
export const ciudadesDe = (pais, region = '') => (CIUDADES[pais] || []).filter((c) => !region || c.region === region);
const llana = (x) => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const porNombre = new Map(Object.entries(CIUDADES).flatMap(([pais, l]) => l.map((c) => [`${pais}|${llana(c.ciudad)}`, c])));
export const buscarCiudad = (v) => (v?.ciudad && porNombre.get(`${v.pais}|${llana(v.ciudad)}`)) || null;

// ---------- Los festivos de un año ----------

const hechos = new Map();
function delAnio(pais, region, anio) {
  const clave = `${pais}|${region}|${anio}`;
  if (hechos.has(clave)) return hechos.get(clave);
  const p = PAISES[pais];
  const r = {};
  if (p) {
    const toca = (reg) => !reg || reg.split(' ').some((x) => x === region || region.startsWith(`${x}-`));
    const oficial = pais === 'ES' ? OFICIALES[anio] : null;
    const lista = (oficial || p.dias).filter(([, , reg]) => toca(reg)).map(([regla, nombre]) => ({ f: fechaDe(regla, anio), nombre }));
    const finde = (f) => f.getUTCDay() % 6 === 0;
    const poner = (f, nombre) => { r[aTexto(f)] ||= nombre; };
    if (p.mover) {
      lista.filter((x) => !finde(x.f)).forEach((x) => poner(x.f, x.nombre));
      lista.filter((x) => finde(x.f)).forEach((x) => {
        let { f } = x;
        while (finde(f) || r[aTexto(f)]) f = new Date(f.getTime() + DIA);
        poner(f, x.nombre);
      });
    } else {
      lista.forEach((x) => {
        if (!oficial && p.sinDomingos && x.f.getUTCDay() === 0) return;
        // El Día del Rey, si cae en domingo, se celebra el sábado.
        if (pais === 'NL' && x.nombre === 'Día del Rey' && x.f.getUTCDay() === 0) poner(new Date(x.f.getTime() - DIA), x.nombre);
        else poner(x.f, x.nombre);
      });
    }
  }
  hechos.set(clave, r);
  return r;
}

const localDe = (l, iso) => l.fecha === iso || (l.anual && iso > l.fecha && l.fecha.slice(5) === iso.slice(5));

// El festivo de ese día para alguien ({ vivo, locales }), o null.
export function festivoDe(ficha, iso) {
  const v = ficha?.vivo;
  const anio = Number(iso.slice(0, 4));
  const c = v?.pais ? buscarCiudad(v) : null;
  let oficial = v?.pais ? delAnio(v.pais, v.region || c?.region || '', anio)[iso] : '';
  if (oficial === 'La Asunción' && v.pais === 'DE' && SIN_ASUNCION.includes(c?.ciudad)) oficial = '';
  const suyo = !oficial && c?.dias.find(([regla]) => aTexto(fechaDe(regla, anio)) === iso);
  const municipal = suyo ? t('Festivo de {x}', { x: `${c.ciudad} (${suyo[1]})` }) : '';
  const local = (Array.isArray(ficha?.locales) ? ficha.locales : []).find((l) => localDe(l, iso));
  if (!oficial && !municipal && !local) return null;
  return { fecha: iso, nombre: [oficial ? t(oficial) : municipal, local?.nombre || ''].filter(Boolean).join(' · '), local: oficial || municipal ? '' : local.id };
}

// Lo mío, tal como lo ve la pareja (va dentro de la ficha).
export function sitioPropio(d = datos()) {
  const v = d.perfil?.vivo || {};
  return {
    vivo: { pais: v.pais || '', region: v.region || '', ciudad: (v.ciudad || '').trim() },
    locales: (d.perfil?.festivos?.locales || []).map((l) => ({ id: l.id, fecha: l.fecha, nombre: l.nombre, anual: !!l.anual })),
  };
}
export const miFestivo = (iso, d = datos()) => festivoDe({ vivo: d.perfil?.vivo, locales: d.perfil?.festivos?.locales }, iso);
export const trabajoEseFestivo = (iso, d = datos()) => !!d.perfil?.festivos?.trabajo?.[iso];

// Trabajo y estudios: por su tipo o, en las ocupaciones antiguas sin tipo, por el nombre.
const NOMBRES = /^((trabajo|trabajar|curro|oficina|work|office|δουλει[άα]|εργασία)(\s.*)?|clases?|uni|universidad|colegio|instituto|job|class(es)?|school|μαθήματα|σχολή|σχολείο)$/i;
const seLibra = (b) => (b.tipo ? b.tipo === 'trabajo' || b.tipo === 'estudio' : NOMBRES.test(b.nombre.trim()));

// La excepción que pone sola un festivo (o undefined si no lo es, o ese día sí trabaja).
export function excepcionFestivo(h, iso) {
  if (trabajoEseFestivo(iso)) return undefined;
  const f = miFestivo(iso);
  return f ? { id: `festivo:${iso}`, nombre: f.nombre, desde: iso, hasta: iso, modo: 'libre', quitar: h.bloques.filter(seLibra).map((b) => b.id), auto: true } : undefined;
}

// Los de alguien entre dos fechas, en orden.
export function festivosEntre(ficha, desde, hasta) {
  const r = [];
  for (let f = new Date(`${desde}T00:00:00Z`); aTexto(f) <= hasta; f = new Date(f.getTime() + DIA)) {
    const x = festivoDe(ficha, aTexto(f));
    if (x) r.push(x);
  }
  return r;
}
