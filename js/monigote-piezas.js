// LAS PIEZAS DEL MONIGOTE · las cajas (js/cubos.js) que lo dibujan. Lo que se puede elegir está en js/monigote.js.
// Medidas: x de 0 a 3 (los brazos, por fuera), y de 0 (espalda) a 2 (frente).
//   Piernas z 0-1,4 · caderas 1,4-1,9 · tronco 1,9-3,6 · cabeza 3,6-6,6 (más grande que el cuerpo) · pelo hasta 7,3.
// La cara se pinta en una cuadrícula de 20 × 13 puntitos: [columna, fila (0 = barbilla), ancho, alto, color].

import { sombra } from './cubos.js';

export const ROPA = { rosa: '#E59AAE', azul: '#6FA9C6', verde: '#9DBF5E', amarillo: '#E9C46A', lila: '#B88FC4', melocoton: '#EDA57B' };
const TINTA = '#2A2124';
const ORO = '#E9C46A';
const BLANCO = '#F7F3EE';
const ROJO = '#D9466A';
const LADOS = ['f', 't', 'd', 'i'];

// Cabeza: [x0, x1], [y0, y1], [z0, z1]
const X0 = -0.6; const X1 = 3.6; const Y0 = -0.5; const Y1 = 2.5; const Z0 = 3.9; const Z1 = 6.6;
const CADERA = 1.4;

// x: un monigote ya válido (monigoteValido). temporada: '' o la estación, para la ropa de temporada.
// brazos: { i, d } postura de cada brazo; manda sobre la pose. quieta: de pie, sin su pose.
export function piezasMonigote(x, { corona = false, soloCabeza = false, mascota = true, expresion = '', parpadea = false, temporada = '', brazos = null, quieta = false } = {}) {
  const L = [];
  const B = (bx, by, bz, w, d, h, c, marcas = [], extra = {}) => { const v = { x: bx, y: by, z: bz, w, d, h, c, marcas, ...extra }; L.push(v); return v; };
  const { piel } = x; const pelo = x.colorPelo; const peinado = x.pelo;
  const ropa = ROPA[x.color] || x.color;
  const propio = (clave, suyo) => (x[clave] === 'suyo' ? suyo : x[clave]);

  // Ropa de temporada: solo en los sitios donde no lleva nada.
  let { cabeza, gafas, cuello } = x;
  let lana = false;
  let colorBufanda = '#B5404F';
  if (temporada === 'invierno') {
    if (cabeza === 'nada') { cabeza = 'gorro'; lana = true; }
    if (cuello === 'nada') { cuello = 'bufanda'; colorBufanda = '#C2414F'; }
  }
  if (temporada === 'primavera' && cabeza === 'nada') cabeza = 'flor';
  if (temporada === 'verano' && gafas === 'nada') gafas = 'sol';
  if (temporada === 'otono' && cuello === 'nada') { cuello = 'bufanda'; colorBufanda = '#C9822B'; }
  const cubre = ['gorro', 'gorra', 'sombrero', 'chistera', 'boina'].includes(cabeza);

  const pose = quieta || brazos ? 'normal' : x.pose;
  if (!soloCabeza) cuerpo();
  cara();
  melena();
  enLaCabeza();

  // Sentarse: todo baja hasta el suelo. De pie, la altura alarga o encoge las piernas.
  const k = soloCabeza ? 1 : { bajo: 0.55, medio: 1, alto: 1.5 }[x.altura];
  if (pose === 'sentada' && !soloCabeza) L.forEach((v) => { v.z -= CADERA; });
  else if (k !== 1) {
    const zeta = (z) => (z <= CADERA ? z * k : z - CADERA + CADERA * k);
    L.forEach((v) => { const z = zeta(v.z); v.h = zeta(v.z + v.h) - z; v.z = z; });
  }
  if (mascota && !soloCabeza && x.mascota !== 'nada') mascotaCubitos(x.mascota, L);
  return L;

  // ---------- Cuerpo ----------

  function cuerpo() {
    const abajo = x.colorAbajo === 'igual' ? sombra(ropa, 0.72) : x.colorAbajo;
    const vestido = x.prenda === 'vestido';
    const tipo = vestido ? 'falda' : x.abajo;
    const falda = tipo === 'falda' || tipo === 'falda-larga';
    const telaFalda = vestido ? ropa : abajo;
    const calza = x.zapatos !== 'ninguno';
    const zapato = calza ? x.zapatos : piel;
    const suela = x.calzado === 'zapatillas' && calza ? LADOS.map((cara) => ({ cara, u0: 0, u1: 1, v0: 0, v1: 0.35, fill: '#FFFFFF' })) : [];
    const pierna = tipo === 'corto' || falda ? piel : abajo;

    if (pose === 'sentada') {
      // Las piernas, estiradas hacia delante (z 1,4 será el suelo).
      const largo = { bajo: 0.7, medio: 1.1, alto: 1.6 }[x.altura];
      for (const px of [0.3, 1.65]) {
        B(px, 1.7, CADERA, 1.05, 0.6, 0.6, falda ? telaFalda : abajo);
        B(px + 0.05, 2.3, CADERA, 0.95, largo, 0.55, tipo === 'falda-larga' ? telaFalda : pierna);
        if (calza && x.calzado === 'botas') B(px, 2.3 + largo, CADERA, 1.05, 0.4, 0.62, zapato);
        B(px, 2.3 + largo + (calza && x.calzado === 'botas' ? 0.4 : 0), CADERA, 1.05, 0.45, 1, zapato, suela.length ? [{ cara: 'f', u0: 0, u1: 1, v0: 0, v1: 1, fill: '#FFFFFF' }] : []);
      }
      B(0.15, 0.3, CADERA, 2.7, 1.4, 0.5, falda ? telaFalda : abajo);
    } else {
      for (const px of [0.3, 1.65]) {
        const alaire = pose === 'baila' && px > 1; // bailando, una pierna al aire
        if (alaire) {
          B(px, 0.45, 0.85, 1.35, 1.05, 0.55, falda ? piel : abajo);
          B(px + 1.35, 0.5, 0.85, 0.5, 0.95, 0.55, pierna);
          B(px + 1.85, 0.45, 0.75, 0.45, 1.05, 0.95, zapato);
          continue;
        }
        B(px, 0.4, 0, 1.05, 1.6, 0.38, zapato, suela);
        const bota = calza && x.calzado === 'botas' && tipo !== 'falda-larga'; // con falda larga no se ve la caña
        const cana = falda ? 0.42 : 0.5;
        if (bota) B(px, 0.42, 0.38, 1.05, 1.16, cana, zapato);
        const z = bota ? 0.38 + cana : 0.38;
        if (tipo === 'campana') { B(px - 0.12, 0.3, z, 1.2, 1.4, Math.max(0.2, 0.75 - z), abajo); B(px, 0.45, Math.max(0.75, z + 0.2), 1.05, 1.1, CADERA - Math.max(0.75, z + 0.2), abajo); }
        else if (tipo === 'corto') { B(px + 0.08, 0.5, z, 0.9, 1, 0.9 - z, piel); B(px - 0.02, 0.4, 0.9, 1.09, 1.2, CADERA - 0.9, abajo); }
        else if (!falda) B(px, 0.45, z, 1.05, 1.1, CADERA - z, pierna);
        else if (!bota && tipo === 'falda') B(px + 0.08, 0.5, z, 0.9, 1, 0.8 - z, pierna);
      }
      if (falda) {
        const largo = tipo === 'falda-larga';
        if (pose !== 'baila' || largo) {
          if (largo) B(-0.3, -0.1, 0.4, 3.6, 2.2, 0.5, sombra(telaFalda, 0.94));
          B(-0.1, 0.05, largo ? 0.9 : 0.8, 3.2, 1.9, CADERA - (largo ? 0.9 : 0.8), telaFalda);
        }
      }
      B(0.15, 0.3, CADERA, 2.7, 1.4, 0.5, falda ? telaFalda : abajo, x.prenda !== 'peto' && !falda ? LADOS.map((cara) => ({ cara, u0: 0, u1: 1, v0: 0.72, v1: 1, fill: sombra(abajo, 0.8) })) : []);
    }

    // Tronco: abajo del todo, el borde de la prenda; encima, el dibujo.
    const m = [];
    const todos = (u0, u1, v0, v1, fill) => LADOS.forEach((cara) => m.push({ cara, u0, u1, v0, v1, fill }));
    const frente = (u0, u1, v0, v1, fill) => m.push({ cara: 'f', u0, u1, v0, v1, fill });
    const claro = x.colorDibujo === 'claro' ? 'rgba(255,255,255,.6)' : x.colorDibujo;
    if (x.estampado === 'rayas') for (const v of [0.1, 0.36, 0.62]) todos(0, 1, v, v + 0.13, claro);
    if (x.estampado === 'lunares') for (let f = 0; f < 3; f += 1) for (let c = 0; c < 4; c += 1) todos(0.06 + c * 0.25 + (f % 2) * 0.1, 0.16 + c * 0.25 + (f % 2) * 0.1, 0.1 + f * 0.28, 0.24 + f * 0.28, claro);
    if (x.estampado === 'cuadros') { for (const u of [0.12, 0.45, 0.78]) todos(u, u + 0.1, 0, 1, claro); for (const v of [0.18, 0.6]) todos(0, 1, v, v + 0.16, claro); }
    const dibujo = (filas, color) => filas.forEach(([c, f, w]) => frente(0.29 + c * 0.06, 0.29 + (c + w) * 0.06, 0.22 + f * 0.1, 0.32 + f * 0.1, color));
    if (x.estampado === 'corazon') dibujo([[3, 0, 1], [2, 1, 3], [1, 2, 5], [1, 3, 2], [4, 3, 2]], x.colorDibujo === 'claro' ? '#FFFFFF' : x.colorDibujo);
    if (x.estampado === 'estrella') dibujo([[1, 0, 1], [5, 0, 1], [2, 1, 3], [0, 2, 7], [3, 3, 1]], x.colorDibujo === 'claro' ? '#FFFFFF' : x.colorDibujo);
    if (x.prenda === 'jersey') { todos(0, 1, 0, 0.13, sombra(ropa, 0.82)); todos(0.25, 0.75, 0.88, 1, sombra(ropa, 0.82)); }
    if (x.prenda === 'chaqueta' || x.prenda === 'abrigo') frente(0.38, 0.62, 0, 1, x.prenda === 'abrigo' ? sombra(ropa, 0.85) : BLANCO);
    if (x.prenda === 'abrigo') for (const v of [0.2, 0.5, 0.8]) frente(0.46, 0.54, v, v + 0.1, ORO);
    if (x.prenda === 'camisa') { frente(0.48, 0.52, 0, 1, sombra(ropa, 0.8)); frente(0.3, 0.48, 0.84, 1, '#FFFFFF'); frente(0.52, 0.7, 0.84, 1, '#FFFFFF'); for (const v of [0.2, 0.45, 0.7]) frente(0.55, 0.6, v, v + 0.07, '#FFFFFF'); }
    if (x.prenda === 'peto') {
      todos(0, 1, 0, 0.3, abajo); frente(0.22, 0.78, 0.3, 0.72, abajo);
      for (const u of [0.22, 0.66]) { m.push({ cara: 't', u0: u, u1: u + 0.12, v0: 0.3, v1: 1, fill: abajo }); frente(u, u + 0.12, 0.72, 1, abajo); frente(u + 0.02, u + 0.1, 0.64, 0.74, ORO); }
    }
    if (x.prenda === 'tirantes') { frente(0.3, 0.7, 0.86, 1, piel); m.push({ cara: 't', u0: 0.25, u1: 0.75, v0: 0.7, v1: 1, fill: piel }); }
    if (x.prenda === 'sudadera') { frente(0.2, 0.8, 0.06, 0.38, sombra(ropa, 0.85)); frente(0.36, 0.41, 0.5, 1, BLANCO); frente(0.59, 0.64, 0.5, 1, BLANCO); }
    B(0.15, 0.3, 1.9, 2.7, 1.4, 1.7, ropa, m);
    if (x.prenda === 'abrigo' && pose !== 'sentada' && !falda) B(-0.02, 1.7, 0.95, 3.04, 0.12, 0.95, ropa, [{ u0: 0.4, u1: 0.6, v0: 0, v1: 1, fill: sombra(ropa, 0.85) }]);
    if (x.prenda === 'abrigo' && pose !== 'sentada' && !falda) B(-0.02, 0.18, 0.95, 3.04, 0.12, 0.95, ropa);

    // Lo del cuello
    const pecho = 1.7;
    const colorCuello = propio('colorCuello', { bufanda: colorBufanda, pajarita: '#7A2638', corbata: '#7A2638', collar: ORO, panuelo: '#C2414F' }[cuello]);
    if (cuello === 'bufanda') {
      B(-0.05, pecho, 3.1, 3.1, 0.3, 0.5, colorCuello); B(-0.05, 0, 3.1, 3.1, 0.3, 0.5, colorCuello);
      B(0.25, pecho, 2, 0.6, 0.28, 1.1, sombra(colorCuello, 0.92), [{ u0: 0, u1: 1, v0: 0, v1: 0.18, fill: 'rgba(255,255,255,.55)' }]);
    }
    if (cuello === 'pajarita') { B(0.85, pecho, 3.05, 0.5, 0.2, 0.45, colorCuello); B(1.35, pecho, 3.14, 0.3, 0.2, 0.27, sombra(colorCuello, 0.75)); B(1.65, pecho, 3.05, 0.5, 0.2, 0.45, colorCuello); }
    if (cuello === 'corbata') { B(1.3, pecho, 3.2, 0.4, 0.16, 0.3, sombra(colorCuello, 0.8)); B(1.22, pecho, 2.1, 0.56, 0.12, 1.1, colorCuello); }
    if (cuello === 'collar') { for (let i = 0; i < 6; i += 1) B(0.72 + i * 0.26, pecho, [3.2, 3.05, 2.95, 2.95, 3.05, 3.2][i], 0.24, 0.14, 0.2, colorCuello); }
    if (cuello === 'panuelo') { B(0.15, pecho, 3.25, 2.7, 0.18, 0.35, colorCuello); B(0.8, pecho, 2.95, 1.4, 0.18, 0.3, colorCuello); B(1.2, pecho, 2.7, 0.6, 0.18, 0.25, colorCuello); }

    // La espalda
    const { espalda } = x;
    if (x.prenda === 'sudadera' && espalda === 'nada') B(0.3, -0.25, 2.9, 2.4, 0.55, 0.7, sombra(ropa, 0.9));
    const suelo = pose === 'sentada' ? CADERA : 0.35;
    const colorEspalda = propio('colorEspalda', { capa: '#8E2F45', mochila: '#4A6A8F', alas: '#FFFFFF', mariposa: '#B88FC4' }[espalda]);
    if (espalda === 'capa') { B(0, -0.05, 1.6, 3, 0.3, 1.95, colorEspalda); B(-0.25, -0.2, suelo, 3.5, 0.3, 1.6 - suelo, sombra(colorEspalda, 0.93)); }
    if (espalda === 'mochila') {
      B(0.4, -0.7, 1.75, 2.2, 0.98, 1.6, colorEspalda, [{ cara: 't', u0: 0.2, u1: 0.8, v0: 0.1, v1: 0.5, fill: sombra(colorEspalda, 0.78) }]);
      for (const px of [0.4, 2.2]) B(px, pecho, 2, 0.4, 0.1, 1.6, sombra(colorEspalda, 0.78));
    }
    if (espalda === 'alas' || espalda === 'mariposa') {
      const c2 = espalda === 'alas' ? sombra(colorEspalda, 0.93) : sombra(colorEspalda, 1.2);
      for (const s of [-1, 1]) {
        const a = (d0, z, w, h, c) => B(s > 0 ? 1.7 + d0 : 1.3 - d0 - w, -0.25, z, w, 0.22, h, c);
        a(0, 2.2, 1, 1, colorEspalda); a(1, 2.5, 0.9, 1.05, c2); a(1.9, 2.9, 0.6, 1.1, colorEspalda);
        if (espalda === 'mariposa') { a(1, 1.6, 0.9, 0.85, colorEspalda); }
      }
    }

    // ---------- Brazos ----------
    const larga = ['jersey', 'chaqueta', 'sudadera', 'camisa', 'abrigo'].includes(x.prenda);
    const cU = x.prenda === 'tirantes' ? piel : ropa; const cF = larga ? ropa : piel;
    const lleva = x.mano !== 'nada' && pose !== 'corazon';
    const postura = brazos || {
      normal: { i: 'abajo', d: 'abajo' }, sentada: { i: 'abajo', d: 'abajo' }, saluda: { i: 'arriba', d: 'abajo' }, arriba: { i: 'arriba', d: 'arriba' },
      jarras: { i: 'cintura', d: 'cintura' }, baila: { i: 'arriba', d: 'lado' }, corazon: { i: 'delante', d: 'delante' }, mano: { i: 'dada', d: 'abajo' },
    }[pose];
    const der = lleva && ['abajo', 'cintura'].includes(postura.d) ? 'medio' : postura.d;
    // a = hacia fuera desde el hombro; así los dos brazos se escriben una vez.
    [[-1, postura.i], [1, der]].forEach(([s, p]) => {
      const A = (a, by, z, w, d, h, c) => B(s > 0 ? 2.85 + a : 0.15 - a - w, by, z, w, d, h, c);
      const manga = p === 'abajo' || p === 'medio' || p === 'dada';
      if (manga) A(0, 0.6, 2.6, 0.65, 0.8, 0.85, cU);
      if (p === 'abajo') { A(0.05, 0.65, 1.85, 0.55, 0.7, 0.75, cF); A(0.05, 0.65, 1.5, 0.55, 0.7, 0.35, piel); }
      if (p === 'medio') { A(0.65, 0.68, 2.3, 0.65, 0.6, 0.55, cF); A(1.3, 0.68, 2.3, 0.4, 0.6, 0.55, piel); }
      if (p === 'dada') { A(0.65, 0.68, 2.3, 0.35, 0.6, 0.55, cF); A(1, 0.68, 2.3, 0.3, 0.6, 0.55, piel); }
      if (p === 'lado') { A(0, 0.65, 2.8, 0.95, 0.7, 0.65, cU); A(0.95, 0.7, 2.85, 0.6, 0.6, 0.55, cF); A(1.55, 0.7, 2.85, 0.4, 0.6, 0.55, piel); }
      if (p === 'arriba') { A(0, 0.65, 2.8, 1.3, 0.7, 0.65, cU); A(1.3, 0.7, 2.8, 0.6, 0.6, 1.8, cF); A(1.3, 0.7, 4.6, 0.6, 0.6, 0.5, piel); }
      if (p === 'cintura') { A(0, 0.65, 2.85, 0.95, 0.7, 0.6, cU); A(0.45, 0.65, 2.1, 0.5, 0.7, 0.75, cF); A(0, 0.65, 2.1, 0.45, 0.7, 0.45, piel); }
      if (p === 'delante') { A(0, 0.6, 2.75, 0.65, 0.8, 0.7, cU); A(-0.05, 1.4, 2.75, 0.6, 1.1, 0.6, cF); A(-0.5, 2.5, 2.75, 0.55, 0.35, 0.6, piel); }
    });
    if (pose === 'corazon') for (const [hx, hz, w, h] of [[1.3, 2.1, 0.4, 0.3], [1, 2.4, 1, 0.3], [0.7, 2.7, 1.6, 0.4], [0.7, 3.1, 0.65, 0.3], [1.65, 3.1, 0.65, 0.3]]) B(hx, 2.5, hz, w, 0.35, h, ROJO);
    if (lleva) enLaMano(x.mano, B, { medio: [4.35, 0.98, 2.85], arriba: [4.45, 1, 5.1], lado: [4.6, 1, 3.4], dada: [4, 1, 2.85] }[der] || [4.35, 0.98, 2.85]);
  }

  // ---------- Cara ----------

  function cara() {
    const gesto = expresion || x.cara;
    const m = [];
    const px = (c, f, w, h, fill = TINTA, extra = {}) => m.push({ u0: c / 20, u1: (c + w) / 20, v0: f / 13, v1: (f + h) / 13, fill, ...extra });
    const lado = (c, u0, u1, v0, v1, fill) => m.push({ cara: c, u0, u1, v0, v1, fill });
    const IZQ = 5; const DER = 15;

    // Barba, por debajo de la boca y por los lados
    if (x.barba === 'barba') {
      px(0, 0, 20, 1.6, pelo); px(0, 1.6, 6, 2.2, pelo); px(14, 1.6, 6, 2.2, pelo); px(6, 3.4, 8, 0.7, pelo);
      lado('d', 0, 0.45, 0, 0.42, pelo); lado('i', 0.55, 1, 0, 0.42, pelo);
    }
    if (x.barba === 'perilla') px(8.2, 0, 3.6, 1.3, pelo);

    // Mejillas y nariz
    const rosado = 'rgba(229,110,135,.5)';
    if (['coloretes', 'las-dos'].includes(x.mejillas) || gesto === 'timida' || gesto === 'enamorada') { px(1.4, 2.7, 3, 1.4, rosado); px(15.6, 2.7, 3, 1.4, rosado); }
    if (['pecas', 'las-dos'].includes(x.mejillas)) for (const [c, f] of [[2.2, 3.6], [3.4, 3], [4.4, 3.7], [15, 3.7], [16.1, 3], [17.2, 3.6]]) px(c, f, 0.55, 0.5, '#9A5A3C');
    px(9.4, 4, 1.2, 0.8, sombra(piel, 0.86));

    // Ojos
    const iris = x.colorOjos;
    const abierto = (c, mira = 0) => {
      const [w, h, f] = { redondos: [3.4, 4.6, 3.9], grandes: [4.4, 5.4, 3.7], puntitos: [2, 2.4, 4.8], pestanas: [3.4, 4.6, 3.9] }[x.ojos];
      if (x.ojos === 'grandes') { px(c - w / 2 - 0.5, f, w + 1, h, '#FFFFFF'); }
      px(c - w / 2, f, w, h);
      if (iris !== TINTA) px(c - w / 2 + 0.35, f + 0.3, w - 0.7, h * 0.55, iris);
      if (x.ojos === 'puntitos') { if (iris === TINTA) px(c - 0.5, f + 1.1, 0.6, 0.6, '#FFFFFF'); return; }
      px(c - w / 2 + 0.4 + mira, f + h - 1.9, 1.3, 1.5, '#FFFFFF');
      px(c + w / 2 - 1, f + 0.5, 0.6, 0.6, 'rgba(255,255,255,.8)');
      if (x.ojos === 'pestanas') { const s = c < 10 ? -1 : 1; px(c + s * 1.7 - (s < 0 ? 1.1 : 0), f + h - 0.9, 1.1, 0.7); px(c + s * 1.7 - (s < 0 ? 0.8 : 0), f + h - 2.2, 0.8, 0.6); }
      // Parpadeo: los ojos abiertos se tapan un instante con la piel.
      if (parpadea) px(c - 3, f - 0.1, 6, h + 0.3, piel, { parpado: 4.2 });
    };
    const cerrado = (c) => { px(c - 1.8, 5.4, 0.8, 0.8); px(c - 1, 4.8, 2, 0.8); px(c + 1, 5.4, 0.8, 0.8); };  // ‿
    const alegre = (c) => { px(c - 1.8, 5, 0.8, 1); px(c - 1, 5.9, 2, 0.8); px(c + 1, 5, 0.8, 1); };           // ︵
    const corazon = (c) => { px(c - 2, 6.4, 1.6, 1.1, ROJO); px(c + 0.4, 6.4, 1.6, 1.1, ROJO); px(c - 2, 5.4, 4, 1.1, ROJO); px(c - 1.2, 4.5, 2.4, 1, ROJO); px(c - 0.5, 3.8, 1, 0.8, ROJO); };
    const ojos = {
      guino: () => { cerrado(IZQ); abierto(DER); }, tranquila: () => { cerrado(IZQ); cerrado(DER); }, dormida: () => { cerrado(IZQ); cerrado(DER); },
      risa: () => { alegre(IZQ); alegre(DER); }, enamorada: () => { corazon(IZQ); corazon(DER); }, lengua: () => { alegre(IZQ); abierto(DER); },
      timida: () => { abierto(IZQ, 1); abierto(DER, 1); },
    }[gesto] || (() => { abierto(IZQ); abierto(DER); });

    // Las gafas van detrás del brillo de los ojos, para que se vean; las de sol los tapan.
    const montura = (c, w, f, h, fill, cristal) => { px(c - w / 2, f, w, h, cristal); px(c - w / 2, f + h - 0.5, w, 0.5, fill); px(c - w / 2, f, w, 0.5, fill); px(c - w / 2, f, 0.5, h, fill); px(c + w / 2 - 0.5, f, 0.5, h, fill); };
    const patillas = (color) => { px(8.4, 6.4, 3.2, 0.6, color); lado('d', 0, 0.55, 0.48, 0.53, color); lado('i', 0.45, 1, 0.48, 0.53, color); };
    if (gafas === 'gafas') { montura(IZQ, 6.8, 3.4, 5.8, TINTA, 'rgba(255,255,255,.4)'); montura(DER, 6.8, 3.4, 5.8, TINTA, 'rgba(255,255,255,.4)'); patillas(TINTA); }
    if (gafas !== 'sol' && gafas !== 'corazones') ojos();
    if (gafas === 'sol') { for (const c of [IZQ, DER]) { px(c - 3.4, 4, 6.8, 4.6, '#2B2529'); px(c - 2.6, 6.8, 1.8, 0.9, 'rgba(255,255,255,.35)'); } patillas('#2B2529'); }
    if (gafas === 'corazones') {
      for (const c of [IZQ, DER]) { px(c - 3.4, 6.4, 6.8, 1.4, ROJO); px(c - 3, 7.8, 2.4, 0.9, ROJO); px(c + 0.6, 7.8, 2.4, 0.9, ROJO); px(c - 2.4, 5.2, 4.8, 1.2, ROJO); px(c - 1.2, 4.1, 2.4, 1.1, ROJO); px(c - 2.4, 6.9, 1.2, 0.9, 'rgba(255,255,255,.6)'); }
      patillas(ROJO);
    }
    if (gafas === 'parche') { px(DER - 2.8, 3.6, 5.6, 5, '#2B2529'); px(0, 8.4, 20, 0.6, '#2B2529'); lado('d', 0, 1, 0.65, 0.69, '#2B2529'); lado('i', 0, 1, 0.65, 0.69, '#2B2529'); }

    // Cejas: con algunas caras se ven siempre, porque dicen mucho.
    const [ch, cc] = x.cejas === 'gruesas' ? [1, pelo] : [0.55, x.cejas === 'nada' ? sombra(piel, 0.62) : TINTA];
    const ceja = (c, dentro, fuera, medio) => { const s = c < 10 ? 1 : -1; px(c + s * 1 - 0.65, dentro, 1.3, ch, cc); px(c - 0.65, medio, 1.3, ch, cc); px(c - s * 1 - 0.65, fuera, 1.3, ch, cc); };
    const altas = { triste: [10.1, 9.2, 9.7], enfadada: [8.7, 9.9, 9.3], sorpresa: [10.5, 10.2, 10.5] }[gesto];
    if (altas) { ceja(IZQ, altas[0], altas[1], altas[2]); ceja(DER, altas[0], altas[1], altas[2]); }
    else if (gesto === 'pensando') { ceja(IZQ, 9.3, 9.3, 9.3); ceja(DER, 10.2, 10, 10.4); }
    else if (x.cejas !== 'nada') { ceja(IZQ, 9.4, 9.2, 9.5); ceja(DER, 9.4, 9.2, 9.5); }

    // Boca
    if (x.barba === 'bigote') { px(6.6, 3, 3.2, 0.9, pelo); px(10.2, 3, 3.2, 0.9, pelo); px(5.9, 2.6, 1.2, 0.8, pelo); px(12.9, 2.6, 1.2, 0.8, pelo); }
    const sube = x.barba === 'bigote' ? -0.5 : 0;
    const b = (c, f, w, h, fill) => px(c, f + sube, w, h, fill);
    const sonrisa = () => { b(7.2, 2.6, 0.9, 0.8); b(8, 1.9, 4, 0.8); b(11.9, 2.6, 0.9, 0.8); };
    ({
      sorpresa: () => { b(8.8, 1.2, 2.4, 2.3); b(9.3, 1.4, 1.4, 0.9, '#C2566B'); },
      tranquila: () => { b(8.4, 2.1, 3.2, 0.7); },
      dormida: () => { b(9.2, 1.7, 1.6, 1.4); },
      risa: () => { b(6.8, 2.5, 6.4, 1.1); b(7.5, 1.3, 5, 1.2); b(8.2, 0.8, 3.6, 0.5); b(7.4, 2.9, 5.2, 0.6, '#FFFFFF'); b(8.6, 1, 2.8, 0.9, '#E06F86'); },
      pensando: () => { b(10, 2.1, 3, 0.7); b(9.3, 1.6, 0.9, 0.7); },
      triste: () => { b(8.2, 2.4, 3.6, 0.7); b(7.4, 1.7, 0.9, 0.8); b(11.7, 1.7, 0.9, 0.8); px(3.2, 2.5, 1, 1.6, '#6FB6DE'); },
      enfadada: () => { b(8, 2.3, 4, 0.7); b(7.2, 1.7, 0.9, 0.7); b(11.9, 1.7, 0.9, 0.7); },
      lengua: () => { sonrisa(); b(9.4, 0.7, 2.2, 1.3, '#E06F86'); b(10.35, 0.9, 0.3, 1, '#C2566B'); },
      timida: () => { b(8.4, 1.9, 1.1, 0.7); b(9.4, 2.3, 1.2, 0.7); b(10.5, 1.9, 1.1, 0.7); },
    }[gesto] || sonrisa)();

    const barbilla = x.barba === 'barba' ? pelo : piel;
    B(X0 + 0.3, Y0 + 0.3, 3.6, X1 - X0 - 0.6, Y1 - Y0 - 0.6, 0.3, barbilla);
    B(X0, Y0, Z0, X1 - X0, Y1 - Y0, Z1 - Z0, piel, m);
    // Orejas, si el pelo no las tapa
    if (!['largo', 'media', 'bob', 'trenzas', 'afro'].includes(peinado) && cabeza !== 'auriculares') for (const ex of [X0 - 0.2, X1]) B(ex, 0.85, 4.75, 0.2, 0.6, 0.75, sombra(piel, 0.95));
    if (x.pendientes !== 'nada') {
      const color = { oro: ORO, plata: '#C9CED6', perlas: '#FFFFFF', corazones: ROJO }[x.pendientes];
      const fuera = ['largo', 'media', 'bob'].includes(peinado) ? 0.35 : peinado === 'trenzas' ? 0.5 : 0.02;
      for (const s of [-1, 1]) { const g = 0.26; B(s < 0 ? X0 - fuera - g : X1 + fuera, 1, 4.1, g, 0.3, x.pendientes === 'perlas' ? 0.3 : 0.55, color); }
    }
  }

  // ---------- Pelo ----------

  function melena() {
    const p2 = sombra(pelo, 0.9);
    const tono = (i) => (i % 2 ? p2 : pelo);
    if (peinado === 'ninguno') { if (!cubre) B(X0 + 0.35, Y0 + 0.35, Z1, X1 - X0 - 0.7, Y1 - Y0 - 0.7, 0.25, piel); return; }
    if (peinado === 'cresta') {
      if (!cubre) for (let i = 0; i < 5; i += 1) B(1.05, Y0 + i * 0.62, Z1, 0.9, 0.62, [0.8, 1.15, 1.35, 1.3, 0.95][i], tono(i));
      B(X0, Y0 - 0.12, 5.4, X1 - X0, 0.12, 1.2, p2);
      return;
    }
    // Lo de atrás y los lados bajan más o menos según el peinado: [hasta dónde atrás, hasta dónde los lados, fondo de los lados]
    const abajoDel = x.espalda !== 'nada' || x.prenda === 'sudadera' ? 3.6 : 2.1;
    const [zb, zs, fs] = {
      largo: [abajoDel, 3.6, 1.7], media: [3.7, 3.9, 1.6], bob: [4, 4.1, 2.2], flequillo: [4.3, 4.7, 1.3], trenzas: [4.6, 5.3, 1.6], afro: [4.6, 4.8, 1.9],
      coletas: [4.8, 5.6, 1.3], coleta: [5, 5.6, 1.2], mono: [5, 5.6, 1.2], monitos: [4.8, 5.6, 1.2],
    }[peinado] || [4.9, 5.4, 1.25];
    const n = 4; const w = (X1 - X0) / n;
    for (let i = 0; i < n; i += 1) { const z = zb + (i % 2 ? 0.18 : 0); B(X0 + i * w, Y0 - 0.32, z, w, 0.32, Z1 - z, tono(i)); }
    for (const s of [-1, 1]) {
      const lx = s < 0 ? X0 - 0.28 : X1;
      B(lx, Y0 - 0.32, zs, 0.28, fs / 2 + 0.32, Z1 - zs, tono(1)); B(lx, Y0 + fs / 2, zs + 0.15, 0.28, fs / 2, Z1 - zs - 0.15, tono(0));
      if (peinado === 'largo') B(lx, Y0 + fs, 5, 0.28, 0.7, Z1 - 5, tono(1));
    }
    // El flequillo: mechones que caen por la frente [desde x, ancho, cuánto baja]
    const mechones = {
      flequillo: [[0, 0.7, 0.75], [0.7, 0.7, 0.85], [1.4, 0.7, 0.78], [2.1, 0.7, 0.85], [2.8, 0.7, 0.78], [3.5, 0.7, 0.75]],
      bob: [[0, 0.7, 1.3], [0.7, 0.7, 0.78], [1.4, 0.7, 0.85], [2.1, 0.7, 0.78], [2.8, 0.7, 0.85], [3.5, 0.7, 1.3]],
      largo: [[0, 0.5, 1.15], [0.5, 0.7, 0.7], [1.2, 0.6, 0.4], [2.4, 0.7, 0.35], [3.1, 0.6, 0.65], [3.7, 0.5, 1.1]],
      media: [[0, 0.5, 1], [0.5, 0.8, 0.6], [1.3, 0.8, 0.45], [2.1, 0.8, 0.35], [2.9, 0.8, 0.55], [3.7, 0.5, 0.95]],
      tupe: [[0, 0.4, 0.4], [3.8, 0.4, 0.4]], afro: [[0, 0.6, 0.7], [0.6, 1.5, 0.35], [2.1, 1.5, 0.35], [3.6, 0.6, 0.7]],
      puntas: [[0, 0.6, 0.7], [0.6, 0.6, 0.35], [1.2, 0.6, 0.65], [1.8, 0.6, 0.35], [2.4, 0.6, 0.65], [3, 0.6, 0.35], [3.6, 0.6, 0.7]],
      rizos: [[0, 0.7, 0.75], [0.7, 0.7, 0.4], [1.4, 0.7, 0.6], [2.1, 0.7, 0.4], [2.8, 0.7, 0.6], [3.5, 0.7, 0.75]],
      corto: [[0, 0.6, 0.65], [0.6, 0.8, 0.45], [1.4, 0.8, 0.6], [2.2, 0.8, 0.75], [3, 0.7, 0.55], [3.7, 0.5, 0.75]],
    }[peinado] || [[0, 0.5, 0.8], [0.5, 1, 0.4], [1.5, 1.2, 0.3], [2.7, 1, 0.4], [3.7, 0.5, 0.8]];
    mechones.forEach(([mx, mw, h], i) => B(X0 + mx, Y1, Z1 - h, mw, 0.24, h, tono(i)));
    if (!cubre) {
      // La parte de arriba, en dos capas para que quede redondeada
      for (let i = 0; i < 2; i += 1) B(X0 - 0.28 + i * 2.38, Y0 - 0.32, Z1, 2.38, Y1 - Y0 + 0.56, 0.4, tono(i));
      if (!['tupe', 'puntas', 'afro', 'rizos'].includes(peinado)) B(X0 + 0.25, Y0 + 0.15, 7, X1 - X0 - 0.5, Y1 - Y0 - 0.35, 0.3, pelo);
    }
    const cubo = (cx, cy, cz, s, i = 0) => B(cx - s / 2, cy - s / 2, cz, s, s, s, tono(i));
    if (peinado === 'coleta') { B(1.05, -1.25, 5.7, 0.9, 0.43, 0.6, propio('colorCabeza', '#C2414F')); B(0.8, -2, 5.2, 1.4, 0.75, 1.2, pelo); B(0.95, -1.9, 4, 1.1, 0.7, 1.2, p2); B(1.1, -1.8, 3.1, 0.8, 0.55, 0.9, pelo); }
    if (peinado === 'coletas') for (const s of [-1, 1]) { const c = s < 0 ? X0 - 0.95 : X1 + 0.95; B(s < 0 ? X0 - 0.5 : X1 + 0.28, 0.25, 5.75, 0.22, 0.6, 0.6, propio('colorCabeza', '#C2414F')); cubo(c, 0.55, 5.4, 0.9); cubo(c + s * 0.05, 0.55, 4.6, 0.8, 1); cubo(c + s * 0.05, 0.55, 4, 0.6); }
    if (peinado === 'trenzas') for (const s of [-1, 1]) { const c = s < 0 ? X0 - 0.28 : X1 + 0.28; for (let i = 0; i < 4; i += 1) cubo(c, 1.55, 4.75 - i * 0.55, 0.55, i); B(c - 0.2, 1.35, 2.92, 0.4, 0.4, 0.18, propio('colorCabeza', '#C2414F')); cubo(c, 1.55, 2.5, 0.42, 1); }
    if (peinado === 'rizos') {
      const z = cubre ? null : 7;
      if (z) [[-0.4, 0], [0.7, -0.2], [1.8, 0], [2.9, -0.2], [3.4, 0.9], [-0.4, 1.1], [0.6, 1.1], [1.7, 1.2], [2.6, 1.3], [0, 2.1], [1.1, 2.2], [2.2, 2.2], [3.2, 2.1]].forEach(([cx, cy], i) => B(cx - 0.42, cy - 0.42, z, 0.84, 0.84, 0.35 + (i % 3) * 0.16, tono(i)));
      for (const s of [-1, 1]) [[0, 5.6], [0.8, 5.2], [-0.1, 4.8]].forEach(([cy, cz], i) => B(s < 0 ? X0 - 0.68 : X1 + 0.28, cy - 0.2, cz, 0.4, 0.75, 0.75, tono(i)));
    }
    if (peinado === 'afro') {
      for (const s of [-1, 1]) { B(s < 0 ? X0 - 0.95 : X1 + 0.28, -0.7, 5, 0.67, 2.3, 1.6, tono(s < 0 ? 0 : 1)); }
      B(X0, Y0 - 1.05, 4.9, X1 - X0, 0.73, 1.7, p2);
      if (!cubre) { B(X0 - 0.8, Y0 - 0.9, 7, X1 - X0 + 1.6, Y1 - Y0 + 1.1, 0.75, pelo); B(X0 - 0.2, Y0 - 0.4, 7.75, X1 - X0 + 0.4, Y1 - Y0 + 0.3, 0.5, p2); }
    }
    if (cubre) return;
    if (peinado === 'mono') { B(0.75, -0.45, 7.3, 1.5, 1.5, 0.95, pelo); B(1, -0.2, 8.25, 1, 1, 0.25, p2); }
    if (peinado === 'monitos') for (const cx of [0, 3]) { cubo(cx, 0.8, 7.3, 1.1, cx); }
    if (peinado === 'tupe') { B(X0, 1.1, 7, X1 - X0, 1.64, 0.55, pelo); B(X0 + 0.4, 1.5, 7.55, X1 - X0 - 0.8, 1.3, 0.4, p2); B(X0, Y0, 7, X1 - X0, 1.6, 0.22, p2); }
    if (peinado === 'puntas') for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) { const cx = X0 + 0.5 + i * 1.07; const cy = Y0 + 0.45 + j; B(cx - 0.4, cy - 0.4, 7, 0.8, 0.8, 0.4, tono(i + j)); B(cx - 0.18, cy - 0.18, 7.4, 0.36, 0.36, 0.42, tono(i + j)); }
  }

  // ---------- Encima de la cabeza ----------

  function enLaCabeza() {
    const [ax, ay] = [X0 - 0.38, Y0 - 0.42]; const aw = X1 - X0 + 0.76; const ad = Y1 - Y0 + 0.84; // por fuera del pelo
    const calvo = ['ninguno', 'cresta'].includes(peinado);
    // Altura a la que se apoya lo que va sobre el pelo, en el centro y en el borde
    const alto = cubre ? 8 : { mono: 7.3, monitos: 7.3, afro: 8.25, tupe: 7.95, puntas: 7.8, rizos: 7.6, ninguno: 6.85, cresta: 6.6 }[peinado] ?? 7.3;
    const color = propio('colorCabeza', { gorro: lana ? sombra(ropa, 0.85) : '#7A2638', gorra: '#4A6A8F', sombrero: '#E6C98A', chistera: '#2B2529', boina: '#B5404F', lazo: '#C2414F', orejas: '#3A3236', auriculares: '#3A3236', flor: '#E59AAE', diadema: '#C2414F' }[cabeza] || ORO);
    const osc = sombra(color, 0.85);
    if (cabeza === 'gorro') {
      B(ax, ay, Z1, aw, ad, 0.55, lana ? BLANCO : osc);
      B(ax + 0.12, ay + 0.12, 7.15, aw - 0.24, ad - 0.24, 0.6, color); B(ax + 0.6, ay + 0.55, 7.75, aw - 1.2, ad - 1.1, 0.4, color);
      B(1.05, 0.55, 8.15, 0.9, 0.9, 0.8, lana ? BLANCO : osc);
    }
    if (cabeza === 'gorra') { B(ax, ay, Z1, aw, ad, 0.75, color); B(ax + 0.5, ay + 0.45, 7.35, aw - 1, ad - 0.9, 0.4, color); B(ax + 0.3, ay + ad, Z1, aw - 0.6, 1.25, 0.2, osc); B(1.3, 0.8, 7.75, 0.4, 0.4, 0.15, osc); }
    if (cabeza === 'sombrero') { B(ax - 0.8, ay - 0.8, Z1, aw + 1.6, ad + 1.6, 0.25, color); B(ax + 0.35, ay + 0.35, 6.85, aw - 0.7, ad - 0.7, 0.35, '#B5404F'); B(ax + 0.35, ay + 0.35, 7.2, aw - 0.7, ad - 0.7, 0.85, color); }
    if (cabeza === 'chistera') { B(ax - 0.35, ay - 0.35, Z1, aw + 0.7, ad + 0.7, 0.22, color); B(ax + 0.7, ay + 0.45, 6.82, aw - 1.4, ad - 0.9, 0.4, '#B5404F'); B(ax + 0.7, ay + 0.45, 7.22, aw - 1.4, ad - 0.9, 1.5, color); }
    if (cabeza === 'boina') { B(ax + 0.1, ay + 0.1, Z1, aw - 0.2, ad - 0.2, 0.3, osc); B(ax - 0.5, ay - 0.3, 6.9, aw + 0.3, ad + 0.5, 0.6, color); B(1.1, 0.7, 7.5, 0.35, 0.35, 0.35, osc); }
    const fuera = peinado === 'afro' ? 0.95 : 0.28;
    if (cabeza === 'flor') { const fx = X1 + fuera; const fy = peinado === 'afro' ? 0.9 : 1.15; const s = 0.36; B(fx, fy, 6, 0.28, s, s, ORO); for (const [a, b] of [[-s, 0], [s, 0], [0, -s], [0, s]]) B(fx, fy + a, 6 + b, 0.24, s, s, color); }
    if (cabeza === 'lazo') { const z = calvo ? alto : Math.min(alto, 7.9); B(0.2, 1.5, z, 1, 0.55, 0.85, color); B(1.2, 1.55, z + 0.15, 0.6, 0.5, 0.55, osc); B(1.8, 1.5, z, 1, 0.55, 0.85, color); }
    if (cabeza === 'orejas') for (const ox of [-0.35, 2.25]) { B(ox, 1, alto, 1.1, 0.4, 0.5, color, [{ u0: 0.25, u1: 0.75, v0: 0, v1: 1, fill: '#E59AAE' }]); B(ox + 0.25, 1, alto + 0.5, 0.6, 0.4, 0.4, color); }
    if (cabeza === 'corona-flores') {
      const flores = [color === ORO ? '#E59AAE' : color, '#F7F3EE', '#B88FC4', ORO];
      const z = calvo ? 6.6 : 7; const [cx0, cy0] = calvo ? [X0 - 0.1, Y0 - 0.1] : [ax, ay]; const [cw, cd] = calvo ? [X1 - X0 - 0.35, Y1 - Y0 - 0.35] : [aw - 0.55, ad - 0.55];
      if (z >= 7 && !['afro', 'tupe', 'puntas', 'rizos'].includes(peinado)) L.filter((v) => v.z === 7 && v.c === pelo).forEach((v) => { v.x += 0.1; v.w -= 0.2; });
      const zz = ['afro', 'tupe', 'puntas', 'rizos'].includes(peinado) ? alto : z;
      for (let i = 0; i <= 5; i += 1) for (const fy of [0, 1]) B(cx0 + (cw * i) / 5, cy0 + fy * cd, zz, 0.55, 0.55, 0.5, flores[(i + fy) % 4]);
      for (let i = 1; i <= 3; i += 1) for (const fx of [0, 1]) B(cx0 + fx * cw, cy0 + (cd * i) / 4, zz, 0.55, 0.55, 0.5, flores[(i + fx + 1) % 4]);
    }
    if (cabeza === 'auriculares') {
      const z = calvo ? 6.6 : alto; const f = peinado === 'afro' ? 0.95 : 0.28;
      for (const s of [-1, 1]) { const bx = s < 0 ? X0 - f - 0.3 : X1 + f; B(bx, 0.85, 5.6, 0.3, 0.5, z - 5.6, color); B(s < 0 ? bx - 0.3 : bx, 0.5, 4.5, 0.6, 1.2, 1.1, osc); }
      if (peinado !== 'cresta') B(X0 - f - 0.3, 0.85, z, X1 - X0 + 2 * f + 0.6, 0.5, 0.3, color);
    }
    if (corona || cabeza === 'corona') {
      const z = cubre ? (cabeza === 'gorro' ? 8.95 : cabeza === 'chistera' ? 8.72 : 8.05) : peinado === 'cresta' ? 7.95 : peinado === 'mono' ? 8.5 : alto;
      const oro = corona || x.colorCabeza === 'suyo' ? ORO : color;
      const [kx, ky, kw, kd] = [0.3, 0, 2.4, 2];
      B(kx, ky, z, kw, 0.3, 0.45, oro); B(kx, ky + 0.3, z, 0.3, kd - 0.6, 0.45, oro); B(kx + kw - 0.3, ky + 0.3, z, 0.3, kd - 0.6, 0.45, oro);
      B(kx, ky + kd - 0.3, z, kw, 0.3, 0.45, oro, [{ u0: 0.42, u1: 0.58, v0: 0.2, v1: 0.8, fill: ROJO }]);
      for (const px of [0, 1.05, 2.1]) for (const py of [0, kd - 0.3]) B(kx + px, ky + py, z + 0.45, 0.3, 0.3, 0.4, oro);
    }
  }
}

// Lo que lleva en la mano derecha. [mx, my, mz]: encima de la mano.
function enLaMano(que, B, [mx, my, mz]) {
  const caja = (dx, dy, dz, w, d, h, c, marcas) => B(mx + dx - w / 2, my + dy - d / 2, mz + dz, w, d, h, c, marcas);
  if (que === 'globo') { caja(0, 0, 0, 0.1, 0.1, 3.6, '#8B7B6E'); caja(0, 0, 3.6, 0.3, 0.3, 0.2, '#B5324F'); caja(0, 0, 3.8, 1.1, 1.1, 0.3, ROJO); caja(0, 0, 4.1, 1.5, 1.5, 1.1, ROJO, [{ u0: 0.15, u1: 0.3, v0: 0.5, v1: 0.85, fill: 'rgba(255,255,255,.6)' }]); caja(0, 0, 5.2, 1.1, 1.1, 0.3, ROJO); }
  if (que === 'helado') { caja(0, 0, 0, 0.35, 0.35, 0.4, '#D9A35B'); caja(0, 0, 0.4, 0.55, 0.55, 0.3, '#D9A35B'); caja(0, 0, 0.7, 0.75, 0.75, 0.5, '#F3A6BC'); caja(0, 0, 1.2, 0.5, 0.5, 0.35, '#FFF6E6'); }
  if (que === 'cafe') { caja(0, 0, 0, 0.7, 0.7, 0.75, '#F7F3EE', LADOS.map((cara) => ({ cara, u0: 0, u1: 1, v0: 0.3, v1: 0.7, fill: '#8A6B4F' }))); caja(0, 0, 0.75, 0.78, 0.78, 0.14, '#5C4636'); }
  if (que === 'ramo') { caja(0, 0, 0, 0.35, 0.35, 0.5, '#6E9A4A'); caja(0, 0, 0.5, 0.95, 0.95, 0.25, '#7FAE57'); [[-0.28, 0.25, '#E59AAE'], [0.28, 0.25, ORO], [-0.28, -0.28, '#B88FC4'], [0.28, -0.28, ROJO]].forEach(([a, b, c]) => caja(a, b, 0.75, 0.5, 0.5, 0.5, c)); }
  if (que === 'libro') caja(0, 0.1, -0.2, 0.9, 0.32, 1.25, '#4A6A8F', [{ u0: 0.2, u1: 0.8, v0: 0.55, v1: 0.75, fill: ORO }, { cara: 'd', u0: 0.15, u1: 0.85, v0: 0.05, v1: 0.95, fill: '#F7F3EE' }]);
  if (que === 'paraguas') { caja(0, 0, 0, 0.15, 0.15, 5, '#8B7B6E'); caja(-0.6, 0, 5, 4.4, 4, 0.35, ROJO); caja(-0.6, 0, 5.35, 3.2, 2.8, 0.35, '#E9879C'); caja(-0.6, 0, 5.7, 1.4, 1.2, 0.3, ROJO); }
  if (que === 'varita') { caja(0, 0, 0, 0.14, 0.14, 1.5, '#8A6B4F'); caja(0, 0, 1.5, 0.3, 0.2, 0.2, ORO); caja(0, 0, 1.7, 0.8, 0.2, 0.3, ORO); caja(0, 0, 2, 0.3, 0.2, 0.25, ORO); }
  if (que === 'camara') caja(0, 0.1, 0, 0.95, 0.5, 0.65, '#3A3236', [{ u0: 0.3, u1: 0.7, v0: 0.15, v1: 0.8, fill: '#BFE0EC' }, { u0: 0.05, u1: 0.2, v0: 0.7, v1: 0.9, fill: ROJO }]);
  if (que === 'guitarra') { caja(0, 0, 0.9, 0.22, 0.2, 1.9, '#6F4C33'); caja(0, 0, 2.8, 0.36, 0.22, 0.4, '#4A3325'); caja(0, 0, 0, 0.8, 0.36, 0.9, '#C97F45', [{ u0: 0.35, u1: 0.65, v0: 0.4, v1: 0.75, fill: '#4A3325' }]); caja(0, 0, -0.75, 1.15, 0.36, 0.75, '#C97F45'); }
}

// La mascota se sienta a la derecha del monigote, mirando al frente.
function mascotaCubitos(tipo, L) {
  const color = { gato: '#E8A15C', perro: '#A9774F', pollito: '#F2D55C', conejo: '#EFEAE2', zorro: '#DB7437', tortuga: '#8DBB6A', pinguino: '#39424E', dragon: '#7DB58A', panda: '#F7F3EE', unicornio: '#F7F3EE', rana: '#7FBF5A' }[tipo];
  const ox = 5.1; const oy = 0.9; const u = 0.95;
  const ojo = (u0, u1, v0 = 0.45, v1 = 0.7) => ({ u0, u1, v0, v1, fill: TINTA });
  const brillo = (u0, v0 = 0.58) => ({ u0, u1: u0 + 0.08, v0, v1: v0 + 0.1, fill: '#FFFFFF' });
  const ojos = [ojo(0.16, 0.36), ojo(0.64, 0.84), brillo(0.18), brillo(0.66)];
  const B = (x, y, z, w, d, h, c, marcas = []) => L.push({ x, y, z, w, d, h, c, marcas });
  const C = (x, y, z, s, c, marcas) => B(x, y, z, s, s, s, c, marcas);
  if (tipo === 'pollito') {
    C(ox, oy, 0, u, color);
    C(ox + 0.1, oy + 0.1, u, 0.75, color, ojos);
    B(ox + 0.37, oy + 0.85, u + 0.15, 0.22, 0.15, 0.14, '#E58A3A');
    return;
  }
  if (tipo === 'pinguino') {
    B(ox, oy, 0, 1, 0.9, 1.7, color, [{ u0: 0.18, u1: 0.82, v0: 0, v1: 0.55, fill: '#FFFFFF' }, { u0: 0.12, u1: 0.88, v0: 0.62, v1: 0.9, fill: '#FFFFFF' }, ojo(0.22, 0.36, 0.7, 0.84), ojo(0.64, 0.78, 0.7, 0.84)]);
    B(ox + 0.4, oy + 0.9, 1, 0.2, 0.18, 0.12, '#E58A3A');
    B(ox - 0.14, oy + 0.2, 0.4, 0.14, 0.5, 0.7, color); B(ox + 1, oy + 0.2, 0.4, 0.14, 0.5, 0.7, color);
    return;
  }
  if (tipo === 'tortuga') {
    B(ox - 0.1, oy - 0.8, 0.2, 1.1, 1.3, 0.55, '#6B8F4E'); B(ox + 0.1, oy - 0.6, 0.75, 0.7, 0.9, 0.25, '#5C7D42');
    C(ox + 0.15, oy + 0.5, 0.3, 0.6, color, ojos);
    for (const a of [-0.05, 0.7]) for (const b of [-0.75, 0.15]) B(ox + a, oy + b, 0, 0.25, 0.3, 0.2, color);
    return;
  }
  if (tipo === 'rana') {
    B(ox - 0.05, oy - 0.4, 0, 1.15, 1.2, 0.75, color, [{ u0: 0.15, u1: 0.85, v0: 0.3, v1: 0.4, fill: '#3F6B2E' }, { u0: 0.08, u1: 0.2, v0: 0.42, v1: 0.58, fill: '#E59AAE' }, { u0: 0.8, u1: 0.92, v0: 0.42, v1: 0.58, fill: '#E59AAE' }]);
    for (const a of [0, 0.68]) C(ox + a, oy + 0.35, 0.75, 0.37, color, [{ u0: 0.2, u1: 0.8, v0: 0.2, v1: 0.85, fill: TINTA }]);
    return;
  }
  const claro = { zorro: '#F7F3EE', dragon: '#E9DFA6' }[tipo];
  const cuerpo = tipo === 'panda' ? '#3A3236' : color;
  const nariz = ['perro', 'zorro', 'panda'].includes(tipo) ? { u0: 0.4, u1: 0.6, v0: 0.2, v1: 0.36, fill: TINTA } : { u0: 0.42, u1: 0.58, v0: 0.22, v1: 0.34, fill: '#E59AAE' };
  const antifaz = tipo === 'panda' ? [{ u0: 0.08, u1: 0.42, v0: 0.36, v1: 0.8, fill: '#3A3236' }, { u0: 0.58, u1: 0.92, v0: 0.36, v1: 0.8, fill: '#3A3236' }] : [];
  C(ox, oy - u, 0, u, cuerpo);                      // cuerpo, detrás
  C(ox, oy, 0, u, cuerpo, claro ? [{ u0: 0.2, u1: 0.8, v0: 0, v1: 1, fill: claro }] : []); // pecho
  C(ox, oy, u, u, color, [...(tipo === 'zorro' ? [{ u0: 0, u1: 1, v0: 0, v1: 0.4, fill: claro }] : []), ...antifaz, ...ojos, nariz]); // cabeza
  if (tipo === 'panda') for (const a of [-0.05, u - 0.27]) C(ox + a, oy + 0.35, 2 * u, 0.32, '#3A3236');
  if (tipo === 'unicornio') {
    B(ox + u / 2 - 0.1, oy + 0.55, 2 * u, 0.2, 0.2, 0.35, ORO); B(ox + u / 2 - 0.06, oy + 0.59, 2 * u + 0.35, 0.12, 0.12, 0.25, ORO);
    ['#E59AAE', '#B88FC4', '#6FA9C6'].forEach((c, i) => B(ox + u / 2 - 0.15, oy - 0.2, 2 * u - 0.35 - i * 0.3, 0.3, 0.2, 0.3, c));
    B(ox + u / 2 - 0.15, oy - u - 0.25, 0.25, 0.3, 0.25, 0.6, '#E59AAE');
  }
  if (tipo === 'gato' || tipo === 'zorro') { C(ox, oy + 0.45, 2 * u, 0.3, color); C(ox + u - 0.3, oy + 0.45, 2 * u, 0.3, color); }
  if (tipo === 'gato') { C(ox + 0.3, oy - u - 0.3, 0.2, 0.3, color); C(ox + 0.3, oy - u - 0.3, 0.5, 0.3, color); }
  if (tipo === 'zorro') { B(ox + 0.2, oy - u - 0.6, 0.15, 0.5, 0.6, 0.5, color); B(ox + 0.2, oy - u - 0.9, 0.15, 0.5, 0.3, 0.5, claro); }
  if (tipo === 'perro') { B(ox - 0.2, oy + 0.25, u + 0.25, 0.2, 0.4, 0.55, sombra(color, 0.7)); B(ox + u, oy + 0.25, u + 0.25, 0.2, 0.4, 0.55, sombra(color, 0.7)); C(ox + 0.32, oy - u - 0.25, 0.5, 0.25, color); }
  if (tipo === 'conejo') { for (const ex of [0.12, u - 0.38]) B(ox + ex, oy + 0.4, 2 * u, 0.26, 0.24, 0.8, color, [{ u0: 0.25, u1: 0.75, v0: 0, v1: 0.8, fill: '#F3C6D1' }]); C(ox + 0.32, oy - u - 0.3, 0.15, 0.3, '#FFFFFF'); }
  if (tipo === 'dragon') {
    for (const by of [-0.8, -0.4]) C(ox + 0.36, oy + by, u, 0.22, '#D9733A');
    C(ox + 0.36, oy + 0.35, 2 * u, 0.22, '#D9733A');
    B(ox - 0.5, oy - 0.6, 0.65, 0.5, 0.15, 0.55, '#A9D3B2'); B(ox + u, oy - 0.6, 0.65, 0.5, 0.15, 0.55, '#A9D3B2');
    B(ox + 0.32, oy - u - 0.5, 0, 0.3, 0.5, 0.3, color);
  }
}
