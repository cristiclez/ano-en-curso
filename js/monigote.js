// EL MONIGOTE · un muñeco de cubitos que cada uno diseña a su gusto. Se puede girar.
//   datos().juegos.monigote  = { piel, color, pelo… } (OPCIONES_MONIGOTE); con pareja, también en parejas/{id}.monigotes
//   datos().juegos.conjuntos = [ { id, m } ]  looks guardados (privados)
// Cuerpo, en cubitos: x de 0 a 3, y de 0 (espalda) a 2 (frente); piernas z 0-2, tronco 2-4, cabeza 4-6, pelo 6-7.

import { datos, cambiar, nuevoId } from './store.js';
import { hoyISO } from './fechas.js';
import { hayNosotros, monigotes, guardarMonigoteCompartido } from './nosotros.js';
import { escena, sombra, quitarTapadas } from './cubos.js';

export const OPCIONES_MONIGOTE = {
  piel: ['#F6DCC5', '#E8B993', '#C68B62', '#8D5A3B'],
  color: ['rosa', 'azul', 'verde', 'amarillo', 'lila', 'melocoton'],
  pelo: ['corto', 'largo', 'mono', 'rizos', 'coleta', 'flequillo', 'trenzas', 'cresta', 'media', 'coletas', 'monitos', 'tupe', 'afro', 'ninguno'],
  colorPelo: ['#5A3B2B', '#2A2124', '#D9B45A', '#B5562F', '#9C9C9C', '#EDE8E0', '#E58FB0', '#6FA0D8', '#9B7FCB'],
  cara: ['sonrisa', 'guino', 'sorpresa', 'tranquila', 'risa', 'enamorada', 'pensando'],
  ojos: ['redondos', 'grandes', 'puntitos', 'pestanas'],
  cejas: ['nada', 'finas', 'gruesas'],
  mejillas: ['nada', 'coloretes', 'pecas', 'las-dos'],
  barba: ['nada', 'bigote', 'perilla', 'barba'],
  prenda: ['camiseta', 'jersey', 'vestido', 'tirantes', 'chaqueta', 'peto', 'sudadera'],
  estampado: ['liso', 'rayas', 'lunares'],
  abajo: ['pantalon', 'corto', 'falda', 'falda-larga', 'campana'],
  colorAbajo: ['igual', '#4A6A8F', '#2A2124', '#F4F0EA', '#8A6B4F', '#7A2638', '#9DBF5E'],
  zapatos: ['ninguno', '#2A2124', '#F4F0EA', '#7A2638', '#6FA9C6', '#E9C46A'],
  calzado: ['zapatos', 'botas', 'zapatillas'],
  altura: ['bajo', 'medio', 'alto'],
  accesorio: ['nada', 'gafas', 'gorro', 'pajarita', 'flor', 'pendientes', 'bufanda', 'corona-flores', 'auriculares', 'gafas-sol', 'lazo', 'sombrero', 'mochila', 'capa'],
  mano: ['nada', 'globo', 'helado', 'cafe', 'ramo', 'libro', 'paraguas'],
  mascota: ['nada', 'gato', 'perro', 'pollito', 'conejo', 'zorro', 'tortuga', 'pinguino', 'dragon'],
  temporada: ['si', 'no'],
};
// Lo nuevo tiene valores por defecto que dejan igual los monigotes ya guardados.
export const MONIGOTE_POR_DEFECTO = {
  piel: '#F6DCC5', color: 'rosa', pelo: 'largo', colorPelo: '#5A3B2B', cara: 'sonrisa', accesorio: 'nada',
  ojos: 'redondos', cejas: 'nada', mejillas: 'nada', barba: 'nada', prenda: 'camiseta', estampado: 'liso',
  abajo: 'pantalon', zapatos: 'ninguno', mascota: 'nada', temporada: 'si',
  colorAbajo: 'igual', calzado: 'zapatos', altura: 'medio', mano: 'nada',
};
// En estas también vale cualquier color ('#rrggbb').
export const COLOR_LIBRE = ['color', 'colorPelo', 'colorAbajo', 'zapatos'];
const ES_COLOR = /^#[0-9a-f]{6}$/i;
// Solo valores de las listas cerradas (o un color, donde se puede elegir libre); lo demás, por defecto.
export function monigoteValido(m) {
  const x = {};
  for (const [k, lista] of Object.entries(OPCIONES_MONIGOTE)) x[k] = lista.includes(m?.[k]) || (COLOR_LIBRE.includes(k) && ES_COLOR.test(m?.[k])) ? m[k] : MONIGOTE_POR_DEFECTO[k];
  return x;
}

export const miMonigote = () => ({ ...MONIGOTE_POR_DEFECTO, ...(datos().juegos?.monigote || {}) });
export const suMonigote = () => {
  const otro = datos().pareja?.uid;
  return { ...MONIGOTE_POR_DEFECTO, color: 'azul', pelo: 'corto', ...(otro ? monigotes()[otro] || {} : {}) };
};

export function guardarMonigote(sinRevisar) {
  const m = monigoteValido(sinRevisar);
  cambiar((d) => { d.juegos ||= {}; d.juegos.monigote = m; });
  if (hayNosotros()) guardarMonigoteCompartido(m);
}

// ---------- Conjuntos guardados: [{ id, m }] en datos().juegos.conjuntos ----------
export const MAX_CONJUNTOS = 8;
export const conjuntos = () => datos().juegos?.conjuntos || [];
export const guardarConjunto = (m) => cambiar((d) => {
  d.juegos ||= {};
  d.juegos.conjuntos = [...(d.juegos.conjuntos || []), { id: nuevoId(), m: monigoteValido(m) }].slice(-MAX_CONJUNTOS);
});
export const borrarConjunto = (id) => cambiar((d) => { d.juegos.conjuntos = (d.juegos.conjuntos || []).filter((x) => x.id !== id); });

// ---------- Dibujo con cubitos (js/cubos.js) ----------

export const ROPA = { rosa: '#E59AAE', azul: '#6FA9C6', verde: '#9DBF5E', amarillo: '#E9C46A', lila: '#B88FC4', melocoton: '#EDA57B' };
const TINTA = '#2A2124';
const ORO = '#E9C46A';

// Los cubitos del monigote, en unidades de cubito. Solo valores de listas cerradas.
// Cuerpo: x de 0 a 2, y de 0 (atrás) a 1 (frente); piernas z 0-1, tronco 2-3, cabeza 4-5, pelo 6.
export function cubitosMonigote(m, { corona = false, soloCabeza = false, mascota = true, expresion = '', parpadea = false, fecha = hoyISO() } = {}) {
  const x = monigoteValido(m);
  if (expresion) x.cara = expresion;
  // Ropa de temporada: se pone sola si no lleva ya algo en ese sitio.
  let acc = x.accesorio;
  let colorBufanda = acc === 'bufanda' ? '#B5404F' : null;
  let colorGorro = '#7A2638';
  let pompon = false;
  let gafasSol = false;
  if (acc === 'gafas-sol') { acc = 'gafas'; gafasSol = true; }
  const temporada = x.temporada === 'si' ? temporadaDe(fecha) : '';
  if (temporada === 'invierno') {
    if (acc === 'nada') { acc = 'gorro'; colorGorro = sombra(ROPA[x.color] || x.color, 0.85); pompon = true; }
    colorBufanda ||= '#C2414F';
  }
  if (temporada === 'primavera' && acc === 'nada') acc = 'flor';
  if (temporada === 'verano' && acc === 'nada') { acc = 'gafas'; gafasSol = true; }
  if (temporada === 'otono') colorBufanda ||= '#C9822B';
  const piel = x.piel; const pelo = x.colorPelo;
  const ropa = ROPA[x.color] || x.color;
  const tipoPelo = x.pelo;
  const L = [];
  const B = (bx, by, bz, w, d, h, c, extra = {}) => { const v = { x: bx, y: by, z: bz, w, d, h, c, marcas: [], ...extra }; L.push(v); return v; };
  const V = (bx, by, bz, c, extra) => B(bx, by, bz, 1, 1, 1, c, extra);
  const C = (bx, by, bz, s, c, extra) => B(bx, by, bz, s, s, s, c, extra); // cubito de otro tamaño
  const en = (dx, dy, dz) => L.find((k) => k.x === dx && k.y === dy && k.z === dz && k.w === 1);
  const marcar = (dx, dy, dz, ...ms) => { const c = en(dx, dy, dz); if (c) c.marcas.push(...ms); };
  // La misma marca en todas las caras de fuera del cuerpo o de la cabeza (para que se vea al girarlo).
  const alrededor = (dx, dy, dz, m) => {
    marcar(dx, dy, dz, { ...m, cara: dy === 1 ? 'f' : 't' });
    if (dx !== 1) marcar(dx, dy, dz, { ...m, cara: dx === 0 ? 'i' : 'd' });
  };
  const cubreCabeza = ['gorro', 'sombrero'].includes(acc);

  if (!soloCabeza) {
    const pierna = x.colorAbajo === 'igual' ? sombra(ropa, 0.72) : x.colorAbajo;
    const vestido = x.prenda === 'vestido';
    const larga = !vestido && x.abajo === 'falda-larga';
    const falda = vestido || larga || x.abajo === 'falda';
    const corto = !vestido && x.abajo === 'corto';
    const manga = ['jersey', 'chaqueta', 'sudadera'].includes(x.prenda); // manga larga
    const blanco = '#F7F3EE';
    const calza = x.zapatos !== 'ninguno';
    const campana = !vestido && x.abajo === 'campana';
    // Campana: el bajo del pantalón, más ancho, y el zapato asomando.
    if (campana) for (const dx of [0, 2]) { B(dx - 0.15, -0.15, 0.3, 1.3, 2.3, 0.7, pierna); B(dx, 0, 0, 1, 2.3, 0.3, calza ? x.zapatos : piel); }
    for (const dy of [0, 1]) {
      // Piernas (z 0) y caderas (z 1). Con falda o vestido, la fila z 1 va entera.
      if (larga) for (let dx = 0; dx < 3; dx += 1) V(dx, dy, 0, pierna);
      else if (!campana) for (const dx of [0, 2]) V(dx, dy, 0, calza ? x.zapatos : (falda || corto ? piel : pierna));
      if (falda) for (let dx = 0; dx < 3; dx += 1) V(dx, dy, 1, vestido ? ropa : pierna);
      else for (const dx of [0, 2]) V(dx, dy, 1, pierna);
      for (let dx = 0; dx < 3; dx += 1) for (const dz of [2, 3]) V(dx, dy, dz, x.prenda === 'chaqueta' && dx === 1 && dy === 1 ? blanco : ropa);
      for (const dx of [0, 2]) {
        const caras = (m) => { marcar(dx, dy, m.z, { ...m, cara: dy === 1 ? 'f' : 't' }, { ...m, cara: 'd' }, { ...m, cara: 'i' }); };
        const todo = { u0: 0, u1: 1 };
        if (calza && !larga) {
          if (x.calzado === 'botas') caras({ ...todo, z: 1, v0: 0, v1: 0.45, fill: x.zapatos });
          if (x.calzado === 'zapatillas') caras({ ...todo, z: 0, v0: 0, v1: 0.3, fill: '#FFFFFF' });
          if (x.calzado !== 'botas') caras({ ...todo, z: 0, v0: 0.62, v1: 1, fill: falda || corto ? piel : pierna });
        }
        if (larga && calza) marcar(dx, dy, 0, { ...todo, cara: dy === 1 ? 'f' : 't', v0: 0, v1: 0.25, fill: x.zapatos });
      }
    }
    // Brazos: con manga larga, la mano pequeña asoma debajo; con tirantes, el brazo entero al aire.
    for (const dx of [-1, 3]) {
      const parte = dx < 0 ? 'brazo-i' : 'brazo-d';
      V(dx, 1, 3, x.prenda === 'tirantes' ? piel : ropa, { parte });
      if (manga) { V(dx, 1, 2, ropa, { parte }); C(dx + 0.2, 1.2, 1.4, 0.6, piel, { parte }); } else V(dx, 1, 2, piel, { parte });
    }
    // Estampado, por los cuatro lados
    const claro = 'rgba(255,255,255,.55)';
    for (const dy of [0, 1]) {
      for (let dx = 0; dx < 3; dx += 1) {
        for (const dz of vestido ? [1, 2, 3] : [2, 3]) {
          if (x.estampado === 'rayas') alrededor(dx, dy, dz, { u0: 0, u1: 1, v0: 0.3, v1: 0.55, fill: claro });
          if (x.estampado === 'lunares') alrededor(dx, dy, dz, { u0: (dx + dz) % 2 ? 0.15 : 0.55, u1: (dx + dz) % 2 ? 0.4 : 0.8, v0: 0.3, v1: 0.6, fill: claro });
        }
        if (x.prenda === 'jersey') alrededor(dx, dy, 3, { u0: 0, u1: 1, v0: 0.82, v1: 1, fill: sombra(ropa, 0.8) });
        if (x.prenda === 'peto') {
          alrededor(dx, dy, 2, { u0: 0, u1: 1, v0: 0, v1: 0.5, fill: pierna });
          const lado = dy === 1 ? 'f' : 't';
          if (dx === 1) marcar(dx, dy, 2, { cara: lado, u0: 0, u1: 1, v0: 0.5, v1: 1, fill: pierna });
          if (dx === 1) marcar(dx, dy, 3, { cara: lado, u0: 0, u1: 1, v0: 0, v1: 0.3, fill: pierna });
          else { const p = (dx === 0) === (dy === 1) ? [0.7, 1] : [0, 0.3]; for (const dz of [2, 3]) marcar(dx, dy, dz, { cara: lado, u0: p[0], u1: p[1], v0: dz === 2 ? 0.5 : 0, v1: 1, fill: pierna }); }
        }
      }
    }
    if (x.prenda === 'sudadera') {
      marcar(1, 1, 2, { u0: 0, u1: 1, v0: 0.05, v1: 0.6, fill: sombra(ropa, 0.8) });
      marcar(1, 1, 3, { u0: 0.2, u1: 0.3, v0: 0.4, v1: 1, fill: blanco }, { u0: 0.7, u1: 0.8, v0: 0.4, v1: 1, fill: blanco });
      if (!['mochila', 'capa'].includes(acc)) B(0.2, -0.5, 3.2, 2.6, 0.5, 0.8, sombra(ropa, 0.9));
    }
    if (acc === 'pajarita') marcar(1, 1, 3, { u0: 0.05, u1: 0.95, v0: 0.55, v1: 0.95, fill: '#7A2638' });
    if (colorBufanda) {
      const m = { u0: 0, u1: 1, v0: 0.62, v1: 1, fill: colorBufanda };
      for (const dy of [0, 1]) for (let dx = 0; dx < 3; dx += 1) alrededor(dx, dy, 3, m);
      for (const dx of [-1, 3]) marcar(dx, 1, 3, m, { ...m, cara: 't' }, { ...m, cara: dx < 0 ? 'i' : 'd' });
      C(0.15, 2, 2.1, 0.45, colorBufanda); C(0.15, 2, 2.55, 0.45, colorBufanda);
    }
    const melena = tipoPelo === 'largo';
    if (acc === 'capa') B(-0.2, -0.35, 0.6, 3.4, 0.35, melena ? 2.4 : 3.4, '#8E2F45');
    if (acc === 'mochila') {
      B(0.4, -0.9, 2, 2.2, 0.9, 1.7, '#4A6A8F', { marcas: [{ cara: 't', u0: 0.2, u1: 0.8, v0: 0.1, v1: 0.5, fill: '#38536F' }] });
      for (const dx of [0, 2]) for (const dz of [2, 3]) marcar(dx, 1, dz, { u0: 0.35, u1: 0.6, v0: 0, v1: 1, fill: '#38536F' });
    }
    // La melena cae por la espalda
    const cae = acc === 'mochila' || x.prenda === 'sudadera' ? 4 : acc === 'capa' ? 3 : 2.6;
    if (melena) B(0, -0.4, cae, 3, 0.4, 7 - cae - (cubreCabeza ? 1 : 0), pelo);
    if (tipoPelo === 'media') B(0, -0.4, 4, 3, 0.4, cubreCabeza ? 2 : 3, pelo);
    enLaMano(x.mano, B, C);
  }

  // Cara (en la cara de frente de los cubitos de la cabeza)
  const formaOjo = {
    redondos: { u0: 0.32, u1: 0.68, v0: 0.25, v1: 0.75 },
    grandes: { u0: 0.22, u1: 0.78, v0: 0.18, v1: 0.82 },
    puntitos: { u0: 0.4, u1: 0.6, v0: 0.38, v1: 0.6 },
    pestanas: { u0: 0.32, u1: 0.68, v0: 0.25, v1: 0.7 },
  }[x.ojos];
  const cerrado = { u0: 0.2, u1: 0.8, v0: 0.42, v1: 0.56 };
  const cara = x.cara;
  const feliz = { u0: 0.2, u1: 0.8, v0: 0.5, v1: 0.62 }; // ojo cerrado de risa, un poco más alto
  const arriba = { u0: 0.4, u1: 0.68, v0: 0.55, v1: 0.85 }; // mirando hacia arriba (pensando)
  const ojoIzq = { guino: cerrado, tranquila: cerrado, risa: feliz, pensando: arriba }[cara] || formaOjo;
  const ojoDer = { tranquila: cerrado, risa: feliz, pensando: arriba }[cara] || formaOjo;
  const enamorada = cara === 'enamorada';
  const boca = { sonrisa: { u0: 0.1, u1: 0.9, v0: 0.5, v1: 0.72 }, guino: { u0: 0.1, u1: 0.9, v0: 0.5, v1: 0.72 },
    sorpresa: { u0: 0.3, u1: 0.7, v0: 0.3, v1: 0.8 }, tranquila: { u0: 0.3, u1: 0.7, v0: 0.58, v1: 0.7 },
    risa: { u0: 0.12, u1: 0.88, v0: 0.22, v1: 0.74 }, enamorada: { u0: 0.15, u1: 0.85, v0: 0.5, v1: 0.72 },
    pensando: { u0: 0.45, u1: 0.85, v0: 0.5, v1: 0.6 } }[cara];
  const gafas = acc === 'gafas';
  const marcasOjo = (o, lado) => {
    const ms = [];
    if (gafas) ms.push({ u0: 0.08, u1: 0.92, v0: 0.12, v1: 0.85, fill: gafasSol ? 'rgba(30,24,28,.88)' : 'rgba(255,255,255,.45)', borde: TINTA });
    if (gafasSol) return ms;
    if (enamorada) {
      // Corazones de cubitos en lugar de ojos.
      const rojo = '#D9466A';
      ms.push({ u0: 0.14, u1: 0.5, v0: 0.48, v1: 0.82, fill: rojo }, { u0: 0.5, u1: 0.86, v0: 0.48, v1: 0.82, fill: rojo }, { u0: 0.28, u1: 0.72, v0: 0.2, v1: 0.55, fill: rojo });
    } else ms.push(gafas ? { ...o, u0: Math.max(o.u0, 0.36), u1: Math.min(o.u1, 0.64) } : o);
    // Parpadeo: los ojos abiertos se tapan un instante con la piel.
    if (parpadea && !enamorada && o !== cerrado && o !== feliz) ms.push({ u0: 0.1, u1: 0.9, v0: 0.12, v1: 0.88, fill: piel, parpado: lado === 'izq' ? 4.2 : 4.2 });
    if (x.ojos === 'pestanas' && o !== cerrado) ms.push(lado === 'izq' ? { u0: 0.12, u1: 0.32, v0: 0.62, v1: 0.74 } : { u0: 0.68, u1: 0.88, v0: 0.62, v1: 0.74 });
    if (x.ojos === 'grandes' && o !== cerrado) ms.push({ u0: 0.5, u1: 0.66, v0: 0.55, v1: 0.72, fill: '#FFFFFF' });
    if (x.cejas !== 'nada') ms.push({ u0: 0.22, u1: 0.78, v0: 0.86, v1: x.cejas === 'gruesas' ? 1 : 0.94, fill: x.cejas === 'gruesas' ? pelo : TINTA });
    return ms;
  };
  const rosado = 'rgba(229,120,140,.55)';
  const marcasMejilla = () => {
    const ms = [];
    if (x.mejillas === 'coloretes' || x.mejillas === 'las-dos') ms.push({ u0: 0.25, u1: 0.8, v0: 0.6, v1: 0.85, fill: rosado });
    if (x.mejillas === 'pecas' || x.mejillas === 'las-dos') {
      ms.push({ u0: 0.3, u1: 0.4, v0: 0.72, v1: 0.8, fill: '#9A5A3C' }, { u0: 0.5, u1: 0.6, v0: 0.78, v1: 0.86, fill: '#9A5A3C' }, { u0: 0.62, u1: 0.72, v0: 0.66, v1: 0.74, fill: '#9A5A3C' });
    }
    return ms;
  };

  const conPeloAtras = !['ninguno', 'cresta'].includes(tipoPelo);
  const peloLargoAtras = ['largo', 'trenzas', 'media', 'afro'].includes(tipoPelo);
  for (const dy of [0, 1]) {
    for (let dx = 0; dx < 3; dx += 1) {
      for (const dz of [4, 5]) {
        const atras = dy === 0 && conPeloAtras && (dz === 5 || peloLargoAtras);
        let marcas = [];
        if (dy === 1 && dz === 5 && dx === 0) marcas = marcasOjo(ojoIzq, 'izq');
        if (dy === 1 && dz === 5 && dx === 2) marcas = marcasOjo(ojoDer, 'der');
        if (dy === 1 && dz === 5 && dx === 1 && gafas) marcas = [{ u0: 0, u1: 1, v0: 0.48, v1: 0.58 }];
        if (dy === 1 && dz === 5 && tipoPelo === 'flequillo') marcas = [{ u0: 0, u1: 1, v0: dx === 1 ? 0.7 : 0.84, v1: 1, fill: pelo }, ...marcas];
        if (dy === 1 && dz === 4 && dx !== 1) {
          marcas = marcasMejilla();
          if (x.barba === 'barba') marcas.push({ cara: dx === 0 ? 'i' : 'd', u0: dx === 0 ? 0.3 : 0, u1: dx === 0 ? 1 : 0.7, v0: 0, v1: 0.55, fill: pelo });
          if (x.barba === 'barba') marcas.unshift({ u0: dx === 0 ? 0 : 0.35, u1: dx === 0 ? 0.65 : 1, v0: 0, v1: 0.55, fill: pelo });
        }
        if (dy === 1 && dz === 4 && dx === 1) {
          marcas = [];
          if (x.barba === 'barba') marcas.push({ u0: 0, u1: 1, v0: 0, v1: 0.5, fill: pelo });
          if (x.barba === 'perilla') marcas.push({ u0: 0.32, u1: 0.68, v0: 0.05, v1: 0.42, fill: pelo });
          marcas.push(boca);
          if (cara === 'risa') marcas.push({ u0: 0.3, u1: 0.7, v0: 0.22, v1: 0.4, fill: '#E06F86' });
          if (x.barba === 'bigote') marcas.push({ u0: 0.12, u1: 0.88, v0: 0.76, v1: 0.92, fill: pelo });
        }
        V(dx, dy, dz, atras ? pelo : piel, { marcas });
      }
      // Lo de arriba de la cabeza: gorro, pelo o la propia cabeza
      if (acc === 'gorro') V(dx, dy, 6, colorGorro);
      else if (acc === 'sombrero') { /* el sombrero va aparte */ }
      else if (tipoPelo === 'cresta') { if (dx === 1) V(dx, dy, 6, pelo); }
      else if (tipoPelo !== 'ninguno') V(dx, dy, 6, pelo);
    }
  }
  if (tipoPelo === 'largo') for (const dx of [-1, 3]) for (const dz of [3, 4, 5]) V(dx, 0, dz, pelo);
  if (tipoPelo === 'media') for (const dx of [-1, 3]) for (const dz of [4, 5]) B(dx < 0 ? -0.6 : 3, 0, dz, 0.6, 1.4, 1, pelo);
  if (tipoPelo === 'rizos') for (const dx of [-1, 3]) V(dx, 0, 5, pelo);
  if (tipoPelo === 'coleta') { V(3, 0, 5, pelo); C(3.15, 0.15, 4.3, 0.7, pelo); C(3.25, 0.25, 3.8, 0.5, pelo); C(3.3, 0.3, 3.4, 0.4, pelo); }
  if (tipoPelo === 'coletas') for (const lado of [-1, 1]) [[5, 0.75], [4.35, 0.65], [3.8, 0.55]].forEach(([z, s]) => C(lado < 0 ? -s : 3, 0.2, z, s, pelo));
  if (tipoPelo === 'trenzas') for (const bx of [-0.55, 3.05]) for (const bz of [4.1, 3.6, 3.1]) C(bx, 0.45, bz, 0.5, pelo);
  if (tipoPelo === 'afro') {
    for (const dy of [0, 1]) for (const dx of [-1, 3]) { V(dx, dy, 5, pelo); if (!cubreCabeza) V(dx, dy, 6, pelo); }
    for (let dx = 0; dx < 3; dx += 1) { V(dx, -1, 5, pelo); if (!cubreCabeza) V(dx, -1, 6, pelo); }
  }
  // Lo que sobresale por arriba, si no lo tapa un gorro
  if (!cubreCabeza) {
    if (tipoPelo === 'rizos') for (const [dx, dy] of [[0, 0], [2, 0], [1, 1]]) V(dx, dy, 7, pelo);
    if (tipoPelo === 'mono') V(1, 0, 7, pelo);
    if (tipoPelo === 'monitos') { C(-0.2, 0.5, 7, 0.9, pelo); C(2.3, 0.5, 7, 0.9, pelo); }
    if (tipoPelo === 'cresta') { V(1, 0, 7, pelo); V(1, 1, 7, pelo); }
    if (tipoPelo === 'tupe') B(0, 0.9, 7, 3, 1.1, 0.7, pelo);
    if (tipoPelo === 'afro') for (const dy of [0, 1]) for (let dx = 0; dx < 3; dx += 1) V(dx, dy, 7, pelo);
  }
  if (acc === 'gorro' && pompon) {
    // Gorro de lana: vuelta más clara y pompón blanco.
    for (const dy of [0, 1]) for (let dx = 0; dx < 3; dx += 1) alrededor(dx, dy, 6, { u0: 0, u1: 1, v0: 0, v1: 0.35, fill: 'rgba(255,255,255,.55)' });
    C(1.1, 0.6, 7, 0.8, '#F7F3EE');
  } else if (acc === 'gorro') { for (let dx = 0; dx < 3; dx += 1) V(dx, 2, 6, '#5E1B2A'); C(1.2, 0.7, 7, 0.6, '#5E1B2A'); }
  if (acc === 'sombrero') {
    const cinta = ['f', 't', 'd', 'i'].map((lado) => ({ cara: lado, u0: 0, u1: 1, v0: 0, v1: 0.35, fill: '#B5404F' }));
    B(-0.8, -0.8, 6, 4.6, 3.6, 0.3, '#E6C98A'); B(0.2, 0.2, 6.3, 2.6, 1.6, 1, '#E6C98A', { marcas: cinta });
  }

  // Altura de lo de arriba de la cabeza, para coronas, lazos y auriculares
  const alto = ['rizos', 'mono', 'cresta', 'monitos', 'tupe', 'afro'].includes(tipoPelo);
  const tope = cubreCabeza || alto ? 8 : 7;
  const lisa = tipoPelo === 'ninguno' ? 6 : 7;
  const borde = tipoPelo === 'afro' ? 4 : 3; // el afro sobresale por los lados
  if (acc === 'flor') { C(borde, 1.1, 5.5, 0.7, '#E59AAE'); C(borde + 0.7, 1.28, 5.68, 0.34, ORO); }
  if (acc === 'lazo') { const z = alto ? 8 : lisa; C(0, 0.8, z, 0.7, '#C2414F'); C(0.7, 0.97, z + 0.15, 0.36, '#8E2F45'); C(1.06, 0.8, z, 0.7, '#C2414F'); }
  if (acc === 'pendientes') { C(3, 1.35, 4.1, 0.3, ORO); C(-0.3, 1.35, 4.1, 0.3, ORO); }
  if (acc === 'corona-flores') {
    const flores = ['#E59AAE', ORO, '#B88FC4'];
    const vuelta = [];
    for (let i = 0; i < 6; i += 1) vuelta.push([i * 0.5, 1.5], [i * 0.5, 0]);
    for (const by of [0.5, 1]) vuelta.push([0, by], [2.5, by]);
    vuelta.forEach(([bx, by], i) => C(bx, by, alto ? 8 : lisa, 0.5, flores[(i + (i >> 1)) % 3]));
  }
  if (acc === 'auriculares') {
    // La diadema va pegada a la cabeza (con cresta, por los lados de la cresta)
    const z = tipoPelo === 'cresta' ? 6 : alto && !['mono', 'monitos'].includes(tipoPelo) ? 8 : lisa;
    const negro = '#3A3236';
    const fuera = borde - 3;
    for (let i = -fuera * 2; i < 6 + fuera * 2; i += 1) if (tipoPelo !== 'cresta' || i < 2 || i > 3) B(i * 0.5, 1.45, z, 0.5, 0.4, 0.4, negro);
    for (const bx of [-0.4 - fuera, 3 + fuera]) B(bx, 1.45, 5.2, 0.4, 0.4, z + 0.4 - 5.2, negro);
    B(-0.7 - fuera, 1.2, 4.4, 0.7, 0.8, 0.8, negro); B(3 + fuera, 1.2, 4.4, 0.7, 0.8, 0.8, negro);
  }
  if (corona) for (const [dx, dy] of [[0, 0], [2, 0], [0, 1], [2, 1]]) V(dx, dy, tope, ORO);

  const visibles = quitarTapadas(L);
  // La altura: se estiran o encogen las piernas (z de 0 a 2) y sube o baja lo demás.
  const k = soloCabeza ? 1 : { bajo: 0.55, medio: 1, alto: 1.5 }[x.altura];
  const zeta = (z) => (z <= 2 ? z * k : z - 2 + 2 * k);
  visibles.forEach((v) => { const z = zeta(v.z); v.h = zeta(v.z + v.h) - z; v.z = z; });

  if (mascota && !soloCabeza && x.mascota !== 'nada') mascotaCubitos(x.mascota, visibles);

  return visibles;
}

// Lo que lleva en la mano derecha (delante del brazo, que está en x 3-4, y 1-2, z 2-4).
function enLaMano(que, B, C) {
  if (que === 'globo') { B(3.45, 2, 2.3, 0.1, 0.1, 4.6, '#8B7B6E'); C(2.95, 1.5, 6.9, 1.15, '#D9466A'); C(3.4, 1.95, 6.7, 0.2, '#B5324F'); }
  if (que === 'helado') { B(3.3, 2, 2.3, 0.35, 0.35, 0.55, '#D9A35B'); C(3.2, 2, 2.85, 0.55, '#F3A6BC'); C(3.28, 2.08, 3.4, 0.38, '#FFF6E6'); }
  if (que === 'cafe') { C(3.2, 2, 2.3, 0.6, '#F7F3EE'); B(3.26, 2.06, 2.9, 0.48, 0.48, 0.06, '#7A5B42'); B(3.8, 2.2, 2.45, 0.18, 0.2, 0.3, '#F7F3EE'); }
  if (que === 'ramo') { B(3.35, 2, 2, 0.25, 0.25, 0.8, '#6E9A4A'); [[3.05, 2, 2.8, '#E59AAE'], [3.45, 2, 2.8, ORO], [3.25, 2.4, 2.8, '#B88FC4'], [3.25, 2.1, 3.2, '#D9466A']].forEach(([a, b, z, c]) => C(a, b, z, 0.4, c)); }
  if (que === 'libro') B(3.05, 2, 2, 0.9, 0.28, 1.2, '#4A6A8F', { marcas: [{ u0: 0.2, u1: 0.8, v0: 0.55, v1: 0.75, fill: ORO }, { cara: 'd', u0: 0.15, u1: 0.85, v0: 0.05, v1: 0.95, fill: '#F7F3EE' }] });
  if (que === 'paraguas') { B(3.4, 2, 2, 0.15, 0.15, 6.2, '#8B7B6E'); B(1.9, 0.5, 8.2, 3.2, 3.2, 0.4, '#D9466A'); B(2.4, 1, 8.6, 2.2, 2.2, 0.4, '#E9879C'); B(3.1, 1.7, 9, 0.8, 0.8, 0.35, '#D9466A'); }
}

// La mascota se sienta a la derecha del monigote, mirando al frente.
function mascotaCubitos(tipo, L) {
  const color = { gato: '#E8A15C', perro: '#A9774F', pollito: '#F2D55C', conejo: '#EFEAE2', zorro: '#DB7437', tortuga: '#8DBB6A', pinguino: '#39424E', dragon: '#7DB58A' }[tipo];
  const ox = 4.7; const oy = 0.9; const u = 0.8;
  const ojo = (u0, u1, v0 = 0.45, v1 = 0.68) => ({ u0, u1, v0, v1, fill: TINTA });
  const ojos = [ojo(0.18, 0.36), ojo(0.64, 0.82)];
  const B = (x, y, z, w, d, h, c, marcas = []) => L.push({ x, y, z, w, d, h, c, marcas });
  const C = (x, y, z, s, c, marcas) => B(x, y, z, s, s, s, c, marcas);
  if (tipo === 'pollito') {
    C(ox, oy, 0, u, color);
    C(ox + 0.1, oy + 0.1, u, 0.6, color, ojos);
    B(ox + 0.3, oy + 0.7, u + 0.12, 0.2, 0.15, 0.12, '#E58A3A');
    return;
  }
  if (tipo === 'pinguino') {
    B(ox, oy, 0, 0.9, 0.8, 1.5, color, [{ u0: 0.18, u1: 0.82, v0: 0, v1: 0.55, fill: '#FFFFFF' }, { u0: 0.12, u1: 0.88, v0: 0.62, v1: 0.9, fill: '#FFFFFF' }, ojo(0.22, 0.36, 0.7, 0.84), ojo(0.64, 0.78, 0.7, 0.84)]);
    B(ox + 0.35, oy + 0.8, 0.9, 0.2, 0.18, 0.12, '#E58A3A');
    B(ox - 0.14, oy + 0.2, 0.4, 0.14, 0.4, 0.6, color); B(ox + 0.9, oy + 0.2, 0.4, 0.14, 0.4, 0.6, color);
    return;
  }
  if (tipo === 'tortuga') {
    B(ox - 0.1, oy - 0.8, 0.2, 1.1, 1.3, 0.55, '#6B8F4E'); B(ox + 0.1, oy - 0.6, 0.75, 0.7, 0.9, 0.25, '#5C7D42');
    C(ox + 0.2, oy + 0.5, 0.3, 0.5, color, ojos);
    for (const a of [-0.05, 0.7]) for (const b of [-0.75, 0.15]) B(ox + a, oy + b, 0, 0.25, 0.3, 0.2, color);
    return;
  }
  const claro = { zorro: '#F7F3EE', dragon: '#E9DFA6' }[tipo];
  const nariz = tipo === 'perro' || tipo === 'zorro' ? { u0: 0.4, u1: 0.6, v0: 0.18, v1: 0.36, fill: TINTA } : { u0: 0.42, u1: 0.58, v0: 0.22, v1: 0.34, fill: '#E59AAE' };
  C(ox, oy - u, 0, u, color);                       // cuerpo, detrás
  C(ox, oy, 0, u, color, claro ? [{ u0: 0.2, u1: 0.8, v0: 0, v1: 1, fill: claro }] : []);                           // pecho
  C(ox, oy, u, u, color, [...(tipo === 'zorro' ? [{ u0: 0, u1: 1, v0: 0, v1: 0.4, fill: claro }] : []), ...ojos, nariz]);         // cabeza
  if (tipo === 'gato' || tipo === 'zorro') { C(ox, oy + 0.4, 2 * u, 0.25, color); C(ox + u - 0.25, oy + 0.4, 2 * u, 0.25, color); }
  if (tipo === 'gato') { C(ox + 0.25, oy - u - 0.3, 0.2, 0.3, color); C(ox + 0.25, oy - u - 0.3, 0.5, 0.3, color); }
  if (tipo === 'zorro') { B(ox + 0.15, oy - u - 0.6, 0.15, 0.5, 0.6, 0.5, color); B(ox + 0.15, oy - u - 0.9, 0.15, 0.5, 0.3, 0.5, claro); }
  if (tipo === 'perro') { B(ox - 0.2, oy + 0.25, u + 0.2, 0.2, 0.35, 0.5, sombra(color, 0.7)); B(ox + u, oy + 0.25, u + 0.2, 0.2, 0.35, 0.5, sombra(color, 0.7)); C(ox + 0.27, oy - u - 0.25, 0.45, 0.25, color); }
  if (tipo === 'conejo') { for (const ex of [0.1, u - 0.32]) B(ox + ex, oy + 0.35, 2 * u, 0.22, 0.22, 0.66, color); C(ox + 0.25, oy - u - 0.3, 0.15, 0.3, '#FFFFFF'); }
  if (tipo === 'dragon') {
    for (const by of [-0.7, -0.35]) C(ox + 0.3, oy + by, u, 0.22, '#D9733A');
    C(ox + 0.3, oy + 0.3, 2 * u, 0.22, '#D9733A');
    B(ox - 0.5, oy - 0.55, 0.6, 0.5, 0.15, 0.5, '#A9D3B2'); B(ox + u, oy - 0.55, 0.6, 0.5, 0.15, 0.5, '#A9D3B2');
    B(ox + 0.25, oy - u - 0.5, 0, 0.3, 0.5, 0.3, color);
  }
}

// La estación del año (hemisferio norte) de un día 'AAAA-MM-DD'.
export function temporadaDe(iso = hoyISO()) {
  const mes = Number(iso.slice(5, 7));
  if (mes === 12 || mes <= 2) return 'invierno';
  if (mes <= 5) return 'primavera';
  if (mes <= 8) return 'verano';
  return 'otono';
}

export const sinMovimiento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// SVG del monigote suelto. tam = alto en px.
// anim: 'nada' | 'parpadea' | 'saluda' (y parpadea) | 'salta' | 'celebra' (salta con los brazos arriba y se ríe).
// giro: en radianes (0 = de frente; Math.PI = de espaldas).
// fijo: el mismo encuadre para cualquier giro (para que no cambie de tamaño al girarlo) y para que se note la altura.
// brazos: { izq, der } grados que levanta el brazo que se ve a cada lado, quieto (para los gestos, js/gestos.js).
// expresion: cambia la cara solo esta vez ('risa', 'sorpresa'…).
export function monigoteSVG(m, {
  tam = 60, corona = false, soloCabeza = false, titulo = '', anim = 'nada', expresion = '', mascota = true, giro = 0, fijo = false, brazos = null,
} = {}) {
  const quieto = sinMovimiento();
  const movimiento = quieto ? 'nada' : anim;
  const { P, caja, pintar, ordenar } = escena({ A: 10, giro, centro: [1.5, 1] });
  const cubitos = cubitosMonigote(m, {
    corona, soloCabeza, mascota, expresion: expresion || (anim === 'celebra' ? 'risa' : ''), parpadea: movimiento !== 'nada',
  });
  if (soloCabeza) cubitos.forEach((v) => { v.z -= 4; });
  // Brazos: giran desde el hombro, hacia fuera de la pantalla. Si lleva algo en la mano derecha, solo mueve la izquierda.
  const lleva = monigoteValido(m).mano !== 'nada';
  const animado = lleva ? ['brazo-i'] : movimiento === 'saluda' ? ['brazo-d'] : ['brazo-i', 'brazo-d'];
  const centroX = P(1.5, 1, 2)[0];
  const rotar = (parte) => {
    if (soloCabeza || (!brazos && !animado.includes(parte))) return '';
    const brazo = cubitos.filter((v) => v.parte === parte);
    const alto = Math.max(...brazo.map((v) => v.z + v.h));
    const hombro = P(parte === 'brazo-d' ? 3.5 : -0.5, 1.5, alto);
    const c = `${hombro[0].toFixed(1)} ${hombro[1].toFixed(1)}`;
    const s = hombro[0] >= centroX ? -1 : 1;
    if (brazos) return ` transform="rotate(${s * (s < 0 ? brazos.der : brazos.izq)} ${c})"`;
    if (movimiento === 'saluda') {
      return `<animateTransform attributeName="transform" type="rotate" values="0 ${c};${s * 150} ${c};${s * 120} ${c};${s * 150} ${c};${s * 120} ${c};0 ${c};0 ${c}" keyTimes="0;.1;.18;.26;.34;.45;1" dur="5s" begin=".3s" repeatCount="indefinite"/>`;
    }
    if (movimiento === 'celebra') {
      return `<animateTransform attributeName="transform" type="rotate" values="0 ${c};${s * 160} ${c};${s * 140} ${c};${s * 160} ${c}" keyTimes="0;.25;.6;1" dur=".6s" fill="freeze" repeatCount="5"/>`;
    }
    return '';
  };
  const dentro = ordenar(cubitos).map((v) => {
    const anima = v.parte ? rotar(v.parte) : '';
    if (brazos && anima) return `<g${anima}>${pintar(v)}</g>`;
    return anima ? `<g>${pintar(v)}${anima}</g>` : pintar(v);
  }).join('');
  // Sombra en el suelo, para que no flote.
  let suelo = '';
  if (!soloCabeza) {
    const [cx, cy] = P(1.5, 1, 0);
    suelo = `<ellipse cx="${cx.toFixed(1)}" cy="${(cy + 1).toFixed(1)}" rx="24" ry="10" fill="rgba(40,20,25,.13)"/>`;
    P(1.5 - 2.2, 1 + 2.2, 0); P(1.5 + 2.2, 1 - 2.2, 0);
  }
  const salto = movimiento === 'salta' || movimiento === 'celebra'
    ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -14;0 0" keyTimes="0;.45;1" dur=".6s" repeatCount="${movimiento === 'salta' ? 3 : 5}"/>` : '';
  if (fijo) {
    const radio = Math.max(4, ...cubitos.flatMap((v) => [v.x, v.x + v.w].flatMap((a) => [v.y, v.y + v.d].map((b) => Math.hypot(a - 1.5, b - 1))))) * 10 * Math.SQRT2;
    const cima = Math.max(9, ...cubitos.map((v) => v.z + v.h)) * 10;
    Object.assign(caja, { x0: 5 - radio, x1: 5 + radio, y0: 12.5 - cima - 22, y1: 12.5 + Math.min(radio / 2, 34) });
  }
  const w = caja.x1 - caja.x0 + 2; const h = caja.y1 - caja.y0 + 2 + (salto ? 14 : 0);
  const y0 = caja.y0 - 1 - (salto ? 14 : 0);
  const etiqueta = titulo ? `role="img" aria-label="${titulo}"` : 'aria-hidden="true"';
  return `<svg class="monigote" viewBox="${(caja.x0 - 1).toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${(h + 4).toFixed(1)}" width="${Math.round((tam * w) / (h + 4))}" height="${tam}" ${etiqueta}>${suelo}<g stroke="rgba(40,20,25,.18)" stroke-width=".4" stroke-linejoin="round">${dentro}${salto}</g></svg>`;
}
