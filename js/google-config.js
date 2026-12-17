// =========================================================
//  CONFIGURACIÓN DE GOOGLE CALENDAR
//  Mientras esto valga null, la tarjeta de Google no sale.
//  Aquí se pega el «ID de cliente» del proyecto de Google Cloud
//  (termina en .apps.googleusercontent.com). No es secreto:
//  Google solo lo acepta desde las direcciones autorizadas en
//  el proyecto, y cada persona da su propio permiso.
// =========================================================

export const GOOGLE_CLIENT_ID = '615648637900-74v3vudfgjhtkocm2ifo0a4eakegjv2v.apps.googleusercontent.com';

// Dirección del servidor de Google (Cloudflare Worker, código en servidor-google/worker.js).
// Con él, Google no vuelve a pedir permiso cada hora. null = sin servidor (el permiso dura una hora).
export const GOOGLE_SERVIDOR = 'https://ano-en-curso-google.cris-gonzandez.workers.dev';
