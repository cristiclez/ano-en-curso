// Iconos de línea sencillos, dibujados a mano en SVG.
// Para añadir uno nuevo: pon aquí su nombre y su dibujo.

const DIBUJOS = {
  casa: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-5.5h4V20"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chispa: '<path d="M12 3.5c.6 4.4 2.1 5.9 6.5 6.5-4.4.6-5.9 2.1-6.5 6.5-.6-4.4-2.1-5.9-6.5-6.5 4.4-.6 5.9-2.1 6.5-6.5z"/><path d="M18.5 16v4M16.5 18h4"/>',
  carpeta: '<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2.5h8A1.5 1.5 0 0 1 20.5 9.5v9A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  diana: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  cuadricula: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17"/>',
  grafica: '<path d="M3.5 17 9 11.5l4 4 7.5-7.5"/><path d="M15 8h5.5v5.5"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  check: '<path d="M5 12.5 9.5 17 19 7.5"/>',
  cerrar: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  mas: '<path d="M12 5.5v13M5.5 12h13"/>',
  izquierda: '<path d="M14.5 6 8.5 12l6 6"/>',
  derecha: '<path d="M9.5 6l6 6-6 6"/>',
  flecha: '<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>',
  idiomas: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5v6a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3A1.5 1.5 0 0 1 4 11.5z"/><path d="M18.5 9A1.5 1.5 0 0 1 20 10.5v6a1.5 1.5 0 0 1-1.5 1.5v2.5L15 18h-3"/><path d="M7.5 10.5 10 6.5l2.5 4M8.4 9.2h3.2"/>',
  llama: '<path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.1 2.2-4.9 3.4-7.4.4 1.8 1.3 2.9 2.6 3.6-.2-3 1-5.6 3.3-7.6-.3 3 .8 4.6 1.9 6.3.9 1.3 1.8 2.7 1.8 4.9 0 3.2-3.4 5.8-7 5.8z"/>',
  mes: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01"/>',
  dado: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/>',
  cartera: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3"/><path d="M4 7.5V17a2.5 2.5 0 0 0 2.5 2.5h12A1.5 1.5 0 0 0 20 18v-8.5A1.5 1.5 0 0 0 18.5 8H6.5A2.5 2.5 0 0 1 4 7.5z"/><path d="M16 14h.01"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  varita: '<path d="M4.5 19.5 15 9"/><path d="M15 4v2.5M15 11.5V14M10.5 9H13M17 9h2.5M12 6l1.2 1.2M16.8 10.8 18 12M18 6l-1.2 1.2"/>',
  cuaderno: '<path d="M6 3.5h11.5A1.5 1.5 0 0 1 19 5v14a1.5 1.5 0 0 1-1.5 1.5H6z"/><path d="M6 3.5A1.5 1.5 0 0 0 4.5 5v14A1.5 1.5 0 0 0 6 20.5M9.5 10l1.8 1.8L15 8.2M9.5 15.5h5"/>',
  lista: '<path d="M9.5 6.5h10M9.5 12h10M9.5 17.5h10"/><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" stroke-width="2.4"/>',
  buscar: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  lapiz:'<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  // Áreas de vida
  maletin: '<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5v-2A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2M3.5 12.5h17"/>',
  tienda: '<path d="M4 9.5 5.5 4.5h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12v7.5h13V12M10 19.5v-4h4v4"/>',
  cartera: '<path d="M4 8A2.5 2.5 0 0 1 6.5 5.5H17v3"/><rect x="4" y="8.5" width="16" height="11" rx="2"/><circle cx="16" cy="14" r="1"/>',
  corazon: '<path d="M12 19.5s-7.5-4.4-7.5-9.6A4 4 0 0 1 12 7.6a4 4 0 0 1 7.5 2.3c0 5.2-7.5 9.6-7.5 9.6z"/>',
  brote: '<path d="M12 20v-8"/><path d="M12 12c0-3.5-2.5-6-6.5-6 0 3.6 2.6 6 6.5 6z"/><path d="M12 14.5c0-3.3 2.3-5.5 6.5-5.5 0 3.3-2.4 5.5-6.5 5.5z"/>',
  personas: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.9-3 3-4.5 5.5-4.5s4.6 1.5 5.5 4.5"/><circle cx="16.5" cy="9.5" r="2.3"/><path d="M15.5 14.6c2.2-.2 4.2 1.1 5 3.9"/>',
  luna: '<path d="M19.5 14.5a7.5 7.5 0 0 1-10-10 7.5 7.5 0 1 0 10 10z"/>',
  avion: '<path d="M20.5 3.5 3.5 10.5l6.5 3 3 6.5z"/><path d="M10 13.5l4-4"/>',
  sonrisa: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2"/><path d="M9.3 9.8h.01M14.7 9.8h.01"/>',
  usuario: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5"/>',
};

export function icono(nombre) {
  const dibujo = DIBUJOS[nombre] || '';
  return `<svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dibujo}</svg>`;
}
