// UN DIBUJITO PARA CADA COSA DE LA AGENDA · según lo que pone («Dentista» → 🦷) o, si no se sabe, según lo que es.
// Español, inglés, griego, portugués y alemán, sin tildes. Para añadir: [emoji, 'comienzos de palabra separados por |'].

const PALABRAS = [
  ['🦷', 'dentist|οδοντιατρ|zahnarzt'],
  ['🩺', 'medic|doctor|hospital|analisis|psicolog|fisio|consulta|γιατρ|νοσοκομ|arzt'],
  ['🎂', 'cumple|birthday|γενεθλι|aniversario|geburtstag'],
  ['🏋️', 'gimnasi|gym|pesas|entren|workout|γυμναστ|ginasio|fitness'],
  ['🧘', 'yoga|pilates|medita|γιογκα'],
  ['🏃', 'correr|running|carrera|τρεξιμο|laufen'],
  ['🏊', 'nadar|natacion|piscina|swim|κολυμ|πισινα|schwimm'],
  ['🚴', 'bici|bike|cycling|ποδηλατ|fahrrad'],
  ['⚽', 'futbol|football|soccer|ποδοσφαιρ|fussball|padel|tenis|tennis'],
  ['🚶', 'pasear|paseo|caminar|walk|βολτα|περπατ|spazier'],
  ['🛒', 'compra|super\\b|supermerc|mercado|shopping|groceries|ψωνια|σουπερ|compras|einkauf'],
  ['🍽️', 'comida|comer\\b|cena|cenar|almuerzo|almorzar|lunch|dinner|restaurante|φαγητο|δειπνο|jantar|abendessen'],
  ['☕', 'cafe|coffee|desayun|breakfast|καφε|πρωινο|fruhstuck'],
  ['🍳', 'cocinar|cook|μαγειρ|kochen'],
  ['✈️', 'viaje|viajar|vuelo|aeropuerto|flight|travel|trip|ταξιδ|πτηση|αεροδρομ|viagem|reise|flug'],
  ['🚆', 'tren|train\\b|τρενο|comboio|zug|autobus'],
  ['🎬', 'cine|peli|pelicula|serie|movie|film|ταινια|σινεμα|kino'],
  ['🎵', 'concierto|musica|concert|music|συναυλι|μουσικ|konzert|guitarra|piano'],
  ['🎉', 'fiesta|party|παρτι|γιορτη|festa'],
  ['📞', 'llamar|llamada|call|phone|videollamada|τηλεφων|anruf'],
  ['📧', 'correo|email|mail'],
  ['👥', 'reunion|meeting|συναντησ|reuniao|besprechung'],
  ['📚', 'estudiar|examen|deberes|leer|lectura|libro|study|exam|read|book|διαβασ|εξετασ|βιβλι|estudar|lernen|prufung'],
  ['🎓', 'clase|uni|universidad|curso\\b|class|lecture|course|μαθημα|σχολη|aula|vorlesung'],
  ['🧹', 'limpiar|limpieza|clean|ordenar|recoger|καθαρ|συμμαζ|limpar|putzen|aufraum'],
  ['🧺', 'lavadora|ropa|colada|laundry|μπουγαδ|wasche'],
  ['🐾', 'perro|gato|veterinari|dog|cat|vet|σκυλ|γατ|hund|katze'],
  ['💇', 'peluquer|pelo|hairdress|haircut|κομμωτηρ|friseur'],
  ['🚗', 'coche|itv|car|αυτοκινητ|carro|auto'],
  ['🏦', 'banco|bank|τραπεζ'],
  ['📄', 'papeles|tramite|factura|impuesto|renta|bill|tax|documento|λογαριασμ|εφορια|rechnung'],
  ['🎁', 'regalo|gift|present|δωρο|geschenk'],
  ['🏖️', 'playa|beach|παραλια|praia|strand'],
  ['⛰️', 'monte|montana|ruta|senderismo|hike|hiking|βουνο|πεζοπορ|wandern'],
  ['💼', 'trabajo|trabajar|oficina|work|office|δουλεια|εργασια|trabalho|arbeit|buro'],
  ['💧', 'agua|beber|water|νερο|wasser'],
  ['💊', 'vitamin|pastilla|medicina|medicacion|pill|φαρμακ|βιταμιν|tablette'],
  ['✍️', 'escribir|diario|journal|write|writing|γραψ|ημερολογι|schreiben|tagebuch'],
  ['🎨', 'pintar|dibuj|paint|draw|ζωγραφ|malen|zeichnen'],
  ['🪴', 'planta|regar|plants|φυτα|pflanzen'],
  ['🍎', 'fruta|verdura|fruit|vegetable|φρουτ|λαχανικ|obst'],
  ['😴', 'dormir|siesta|sleep|nap|υπνο|schlaf'],
];
const REGLAS = PALABRAS.map(([emoji, p]) => [emoji, new RegExp(`(^|[^\\p{L}])(${p.split('|').map((x) => (x.length <= 4 ? `${x}(?!\\p{L})` : x)).join('|')})`, 'u')]);
const POR_TIPO = { cita: '📍', plan: '♥', google: '📅' };

export function emojiDe(texto, { tipo = '', clase = '' } = {}) {
  const x = String(texto || '');
  if (/^\s*[♥✈☀]|^\s*\p{Extended_Pictographic}/u.test(x)) return ''; // ya lleva el suyo
  if (clase === 'trabajo') return '💼';
  if (clase === 'estudio') return '🎓';
  const llano = x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return REGLAS.find(([, r]) => r.test(llano))?.[0] || POR_TIPO[tipo] || '';
}
