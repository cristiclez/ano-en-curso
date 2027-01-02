// =========================================================
//  TEMA · claro, oscuro o automático (como el dispositivo)
//  Se recuerda en cada dispositivo por separado (no se
//  sincroniza): en el móvil puede ir oscuro y en el portátil claro.
//  index.html aplica el tema antes de pintar, para que no
//  haya un destello claro al abrir la app de noche.
// =========================================================

const CLAVE = 'ano-en-curso:tema';
const oscuroDelSistema = window.matchMedia('(prefers-color-scheme: dark)');

export const TEMAS = [
  { id: 'auto', nombre: 'Automático' },
  { id: 'claro', nombre: 'Claro' },
  { id: 'oscuro', nombre: 'Oscuro' },
];

export function temaElegido() {
  const t = localStorage.getItem(CLAVE);
  return TEMAS.some((x) => x.id === t) ? t : 'auto';
}

export function aplicarTema(t = temaElegido()) {
  const oscuro = t === 'oscuro' || (t === 'auto' && oscuroDelSistema.matches);
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
  pintarArriba();
}

// La franja del móvil donde salen la hora y la batería: granate en Inicio, como su portada; en lo demás, el fondo.
let conPortada = false;
function pintarArriba() {
  const oscuro = document.documentElement.dataset.tema === 'oscuro';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', conPortada ? (oscuro ? '#4A1823' : '#7A2638') : oscuro ? '#1B1618' : '#FBF7F0');
}
export function colorDeArriba(portada) {
  conPortada = portada;
  pintarArriba();
}

export function elegirTema(t) {
  if (t === 'auto') localStorage.removeItem(CLAVE);
  else localStorage.setItem(CLAVE, t);
  aplicarTema(t);
}

// Si está en Automático y el móvil cambia de modo (por ejemplo, al anochecer), se sigue.
oscuroDelSistema.addEventListener('change', () => aplicarTema());
