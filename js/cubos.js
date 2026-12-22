// CUBITOS EN 3D · dibuja cajas en perspectiva isométrica desde cualquier ángulo.
// x va hacia abajo a la derecha, y hacia abajo a la izquierda, z hacia arriba (con giro 0).
// Una caja: { x, y, z, w, d, h, c: '#color', marcas?: [], oculta?: Set de caras que no se pintan }
// Caras: 'f' (frente, y+), 't' (atrás, y−), 'd' (derecha, x+), 'i' (izquierda, x−), 'a' (arriba).
// Una marca es un rectángulo pintado sobre una cara: { cara = 'f', u0, u1, v0, v1, fill, borde?, parpado? } (de 0 a 1).

const TINTA = '#2A2124';

export function sombra(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.min(255, Math.round(c * f)).toString(16).padStart(2, '0')).join('')}`;
}

// A = píxeles por unidad; giro en radianes alrededor de `centro`.
export function escena({ A, giro = 0, centro = [0, 0] }) {
  const cos = Math.cos(giro); const sin = Math.sin(giro);
  const caja = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  // Hacia dónde está quien mira, visto desde el mundo sin girar.
  const redondo = (n) => (Math.abs(n) < 1e-6 ? 0 : n);
  const mira = [redondo(cos + sin), redondo(cos - sin), 1];
  const proyecta = (x, y, z) => {
    const a = x - centro[0]; const b = y - centro[1];
    const X = centro[0] + cos * a - sin * b; const Y = centro[1] + sin * a + cos * b;
    return [(X - Y) * A, ((X + Y) * A) / 2 - z * A];
  };
  const P = (x, y, z) => {
    const p = proyecta(x, y, z);
    caja.x0 = Math.min(caja.x0, p[0]); caja.x1 = Math.max(caja.x1, p[0]);
    caja.y0 = Math.min(caja.y0, p[1]); caja.y1 = Math.max(caja.y1, p[1]);
    return p;
  };
  const puntos = (pts) => pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
  const poligono = (pts, fill, extra = '') => `<polygon points="${puntos(pts)}" fill="${fill}"${extra}/>`;

  // Las dos caras de los lados que se ven, y cuánta luz les da.
  const vistas = [mira[0] > 0 ? 'd' : mira[0] < 0 ? 'i' : '', mira[1] > 0 ? 'f' : mira[1] < 0 ? 't' : ''].filter(Boolean);
  const NORMAL = { f: [0, 1], t: [0, -1], d: [1, 0], i: [-1, 0] };
  const luz = Object.fromEntries(vistas.map((k) => {
    const [a, b] = NORMAL[k];
    return [k, 0.84 + 0.06 * ((sin * a + cos * b) - (cos * a - sin * b))];
  }));
  const EN = {
    f: (b, u, v) => P(b.x + u * b.w, b.y + b.d, b.z + v * b.h),
    t: (b, u, v) => P(b.x + b.w - u * b.w, b.y, b.z + v * b.h),
    d: (b, u, v) => P(b.x + b.w, b.y + b.d - u * b.d, b.z + v * b.h),
    i: (b, u, v) => P(b.x, b.y + u * b.d, b.z + v * b.h),
    a: (b, u, v) => P(b.x + u * b.w, b.y + b.d - v * b.d, b.z + b.h),
  };
  const rect = (b, k, u0, u1, v0, v1) => [EN[k](b, u0, v0), EN[k](b, u1, v0), EN[k](b, u1, v1), EN[k](b, u0, v1)];

  function pintar(b) {
    let o = '';
    for (const k of ['a', ...vistas]) {
      if (b.oculta?.has(k)) continue;
      o += poligono(rect(b, k, 0, 1, 0, 1), k === 'a' ? b.c : sombra(b.c, luz[k]));
      for (const m of b.marcas || []) {
        if ((m.cara || 'f') !== k) continue;
        const pts = rect(b, k, m.u0, m.u1, m.v0, m.v1);
        const fill = m.fill || TINTA;
        // Un párpado del color de la piel que tapa el ojo un momento cada pocos segundos.
        if (m.parpado) o += `<polygon points="${puntos(pts)}" fill="${fill}" opacity="0"><animate attributeName="opacity" values="0;0;1;0" keyTimes="0;0.93;0.965;1" dur="${m.parpado}s" repeatCount="indefinite"/></polygon>`;
        else o += poligono(pts, fill, m.borde ? ` stroke="${m.borde}" stroke-width="${(A * b.w * 0.08).toFixed(2)}"` : '');
      }
    }
    return o;
  }

  // De atrás adelante. Dos cajas se comparan por el plano que las separa; si no se tapan
  // en pantalla, da igual cuál va antes. Si se cruzan, manda la distancia a quien mira.
  function ordenar(lista) {
    const v = lista.map((b) => {
      const esq = [proyecta(b.x, b.y, 0), proyecta(b.x + b.w, b.y, 0), proyecta(b.x, b.y + b.d, 0), proyecta(b.x + b.w, b.y + b.d, 0)];
      const xs = esq.map((e) => e[0]); const ys = esq.map((e) => e[1]);
      return {
        b, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) - (b.z + b.h) * A, y1: Math.max(...ys) - b.z * A,
        min: [b.x, b.y, b.z], max: [b.x + b.w, b.y + b.d, b.z + b.h],
        fondo: (b.x + b.w / 2) * mira[0] + (b.y + b.d / 2) * mira[1] + b.z + b.h / 2, delante: [], espera: 0, puesta: false,
      };
    });
    const cmp = (p, q) => { // 1: q va delante; −1: p va delante; 0: da igual
      if (p.x1 <= q.x0 + 0.01 || q.x1 <= p.x0 + 0.01 || p.y1 <= q.y0 + 0.01 || q.y1 <= p.y0 + 0.01) return 0;
      let r = 0; let separadas = false;
      for (let e = 0; e < 3; e += 1) {
        const s = p.max[e] <= q.min[e] + 1e-3 ? 1 : q.max[e] <= p.min[e] + 1e-3 ? -1 : 0;
        if (!s) continue;
        separadas = true;
        const lado = s * Math.sign(mira[e]);
        if (lado && r && lado !== r) return 0;
        r = lado || r;
      }
      return separadas ? r : Math.sign(q.fondo - p.fondo);
    };
    for (let i = 0; i < v.length; i += 1) {
      for (let j = i + 1; j < v.length; j += 1) {
        const r = cmp(v[i], v[j]);
        if (r > 0) { v[i].delante.push(v[j]); v[j].espera += 1; } else if (r < 0) { v[j].delante.push(v[i]); v[i].espera += 1; }
      }
    }
    const salida = [];
    while (salida.length < v.length) {
      let mejor = null; let atasco = null;
      for (const n of v) {
        if (n.puesta) continue;
        if (!n.espera && (!mejor || n.fondo < mejor.fondo)) mejor = n;
        if (!atasco || n.fondo < atasco.fondo) atasco = n;
      }
      mejor ||= atasco;
      mejor.puesta = true;
      mejor.delante.forEach((n) => { n.espera -= 1; });
      salida.push(mejor.b);
    }
    return salida;
  }
  // Al revés: qué punto del suelo (a la altura z) hay en un punto del dibujo.
  const enSuelo = (px, py, z) => {
    const resta = px / A; const suma = ((py + z * A) * 2) / A;
    const X = (suma + resta) / 2 - centro[0]; const Y = (suma - resta) / 2 - centro[1];
    return [centro[0] + cos * X + sin * Y, centro[1] - sin * X + cos * Y];
  };
  return { P, caja, mira, poligono, pintar, ordenar, enSuelo };
}

// La caja que envuelve a varias.
export function envolver(cajas) {
  const x = Math.min(...cajas.map((b) => b.x)); const y = Math.min(...cajas.map((b) => b.y)); const z = Math.min(...cajas.map((b) => b.z));
  return {
    x, y, z,
    w: Math.max(...cajas.map((b) => b.x + b.w)) - x, d: Math.max(...cajas.map((b) => b.y + b.d)) - y, h: Math.max(...cajas.map((b) => b.z + b.h)) - z,
  };
}

// Las caras pegadas a otro cubo de tamaño 1 no se ven: se quitan, y también los cubos tapados del todo.
export function quitarTapadas(cajas) {
  const clave = (x, y, z) => `${x},${y},${z}`;
  const uno = (b) => b.w === 1 && b.d === 1 && b.h === 1 && !b.parte;
  const hay = new Set(cajas.filter(uno).map((b) => clave(b.x, b.y, b.z)));
  const VECINO = { f: [0, 1, 0], t: [0, -1, 0], d: [1, 0, 0], i: [-1, 0, 0], a: [0, 0, 1] };
  return cajas.filter((b) => {
    if (!uno(b)) return true;
    b.oculta = new Set(Object.keys(VECINO).filter((k) => hay.has(clave(b.x + VECINO[k][0], b.y + VECINO[k][1], b.z + VECINO[k][2]))));
    return b.oculta.size < 5;
  });
}

// ---------- Girar arrastrando ----------

export const VUELTA = Math.PI * 2;

// Cualquier elemento con data-girar="algo" gira al arrastrar de lado (con el dedo o el ratón).
// alGirar(algo, cambio en radianes, true al soltar) · alTocar(algo, x, y): si no se ha arrastrado
export function conectarGiro(lienzo, alGirar, alTocar = () => {}) {
  let g = null;
  lienzo.addEventListener('pointerdown', (e) => {
    const zona = e.target.closest?.('[data-girar]');
    if (!zona || e.button) return;
    // Con data-cerca no se gira: el dedo pasea por el dibujo, que es más grande que su marco.
    g = { id: e.pointerId, que: zona.dataset.girar, x: e.clientX, movido: false, cerca: 'cerca' in zona.dataset };
    if (!g.cerca) try { zona.setPointerCapture(e.pointerId); } catch { /* el dedo ya no está */ }
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x;
    if (!g.movido && Math.abs(dx) < (e.pointerType === 'touch' ? 9 : 4)) return;
    if (g.cerca) { g = null; return; }
    g.movido = true; g.x = e.clientX;
    alGirar(g.que, -dx * 0.012, false);
  });
  const fin = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const { que, movido } = g; g = null;
    if (movido) alGirar(que, 0, true); else if (e.type === 'pointerup') alTocar(que, e.clientX, e.clientY);
  };
  lienzo.addEventListener('pointerup', fin);
  lienzo.addEventListener('pointercancel', fin);
}
