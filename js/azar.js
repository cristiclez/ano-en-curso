// Azar «con semilla»: con el mismo texto sale siempre la misma serie de números,
// en cualquier navegador. Así los dos jugáis al mismo reto el mismo día.
// (Es el mismo de js/juegos.js; está aparte para que los juegos nuevos no se importen en círculo.)

export function azar(texto) {
  let h = 1779033703 ^ texto.length;
  for (let i = 0; i < texto.length; i += 1) {
    h = Math.imul(h ^ texto.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => { // mulberry32
    a = (a + 0x6D2B79F5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export const entre = (r, min, max) => min + Math.floor(r() * (max - min + 1));
export const uno = (r, lista) => lista[Math.floor(r() * lista.length)];
