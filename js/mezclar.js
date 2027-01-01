// =========================================================
//  JUNTAR LO DE DOS DISPOSITIVOS (sin tocar nada de fuera)
//
//  mezclar(base, mio, nube) → los datos de los dos juntos.
//    base: lo último que este dispositivo compartió con la nube
//    mio:  lo que hay ahora en este dispositivo
//    nube: lo que hay ahora en la cuenta
//  Comparando cada copia con la base se sabe quién ha cambiado qué:
//    - si solo ha cambiado uno, vale lo suyo (también si lo ha borrado);
//    - si uno borra algo y el otro lo cambia, se queda (mejor de más que de menos);
//    - si los dos cambian lo mismo, vale el último que guardó.
//
//  Las listas de cosas con id se juntan cosa a cosa. Las tareas, por su
//  id aunque hayan cambiado de día: así no salen dobles.
// =========================================================

const esObjeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const copia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const claves = (...objetos) => [...new Set(objetos.flatMap((o) => Object.keys(o || {})))];
const tiene = (o, k) => !!o && Object.hasOwn(o, k) && o[k] !== undefined;

// ¿Son iguales? (da igual el orden de los campos)
export function igual(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => igual(x, b[i]));
  if (!esObjeto(a) || !esObjeto(b)) return false;
  return claves(a, b).every((k) => igual(a[k], b[k]));
}

const sin = (o, k) => { const { [k]: _, ...resto } = o; return resto; };
// La marca de tiempo no cuenta: cambia siempre.
export const mismosDatos = (a, b) => igual(sin(a || {}, 'modificado'), sin(b || {}, 'modificado'));

// Campos que solo tienen sentido juntos: se cogen todos del mismo lado.
const GRUPOS = [
  ['fecha', 'fechaFin', 'inicio', 'fin', 'desde', 'hasta', 'repite'],
  ['tipo', 'dias', 'cada', 'diaMes'],
];
// Lo que no se puede mezclar por dentro: la partida de un día, el enlace con la pareja, los eventos de Google.
const ENTERO = [/^juegos\.partidas\.[^.]+$/, /^pareja$/, /^google\.(eventos|todoDia)$/];

const conId = (l) => l.every((x) => esObjeto(x) && typeof x.id === 'string') && new Set(l.map((x) => x.id)).size === l.length;

// El orden de una lista: el de quien la haya reordenado, con lo nuevo del otro en su sitio.
function ordenar(quedan, base, mio, nube) {
  const comun = (l) => l.filter((id) => base.includes(id) && mio.includes(id) && nube.includes(id));
  const guia = igual(comun(mio), comun(base)) ? nube : mio;
  const otra = guia === nube ? mio : nube;
  const orden = guia.filter((id) => quedan.has(id));
  otra.forEach((id, i) => {
    if (!quedan.has(id) || orden.includes(id)) return;
    const anterior = otra.slice(0, i).reverse().find((x) => orden.includes(x));
    orden.splice(anterior === undefined ? (i ? orden.length : 0) : orden.indexOf(anterior) + 1, 0, id);
  });
  return orden;
}

function juntar(b, m, n, gana, ruta) {
  if (igual(m, n)) return m;
  if (igual(m, b)) return n;
  if (igual(n, b)) return m;
  // Los dos lo han cambiado. Si uno lo ha borrado, se queda lo del otro…
  if (m === undefined || n === undefined) return m === undefined ? n : m;
  const ultimo = gana === 'mio' ? m : n;
  if (ENTERO.some((r) => r.test(ruta))) return ultimo;
  if (ruta.endsWith('.generadoHasta')) return [m, n].sort().at(-1);
  if (Array.isArray(m) && Array.isArray(n)) return juntarListas(Array.isArray(b) ? b : [], m, n, gana, ruta);
  if (!esObjeto(m) || !esObjeto(n)) return ultimo;
  // Un bingo de otro tamaño es otro cartón; una franja horaria va entera.
  if (m.casillas && n.casillas && (m.tamano !== n.tamano || m.anio !== n.anio)) return ultimo;
  if (!m.id && m.inicio && m.fin) return ultimo;
  return juntarObjetos(esObjeto(b) ? b : {}, m, n, gana, ruta);
}

function juntarObjetos(b, m, n, gana, ruta) {
  const r = {};
  const grupos = GRUPOS.filter((g) => m.id && [b, m, n].some((o) => g.some((k) => tiene(o, k))));
  const agrupadas = new Set(grupos.flat());
  grupos.forEach((g) => {
    const trozo = (o) => Object.fromEntries(g.filter((k) => tiene(o, k)).map((k) => [k, o[k]]));
    const [tb, tm, tn] = [b, m, n].map(trozo);
    Object.assign(r, igual(tm, tb) ? tn : igual(tn, tb) || gana === 'mio' ? tm : tn);
  });
  claves(n, m).forEach((k) => {
    if (agrupadas.has(k)) return;
    const v = juntar(b[k], m[k], n[k], gana, ruta ? `${ruta}.${k}` : k);
    if (v !== undefined) r[k] = v;
  });
  return r;
}

// Borrar una tarea que se repite gana a que el otro solo haya creado más días.
const soloGenerada = (b, x) => b && x && igual(sin(b, 'generadoHasta'), sin(x, 'generadoHasta'));

function juntarListas(b, m, n, gana, ruta) {
  if (conId(m) && conId(n) && conId(b)) {
    const por = (l) => Object.fromEntries(l.map((x) => [x.id, x]));
    const [pb, pm, pn] = [b, m, n].map(por);
    const quedan = new Map();
    claves(pn, pm).forEach((id) => {
      if (pb[id] && ((!pm[id] && soloGenerada(pb[id], pn[id])) || (!pn[id] && soloGenerada(pb[id], pm[id])))) return;
      const v = juntar(pb[id], pm[id], pn[id], gana, `${ruta}.${id}`);
      if (v !== undefined) quedan.set(id, v);
    });
    return ordenar(quedan, b.map((x) => x.id), m.map((x) => x.id), n.map((x) => x.id)).map((id) => quedan.get(id));
  }
  // Casillas fijas (bingo, los siete días de Mi horario): sitio a sitio.
  if (m.length === n.length && [...m, ...n].some((x) => esObjeto(x) || x === null)) {
    return m.map((x, i) => juntar(b[i], x, n[i], gana, `${ruta}.${i}`));
  }
  // Listas de palabras o números: lo de la nube, menos lo que he quitado, más lo que he puesto.
  const esta = (l, x) => l.some((y) => igual(x, y));
  const todo = [...n.filter((x) => !(esta(b, x) && !esta(m, x))), ...m.filter((x) => !esta(b, x) && !esta(n, x))];
  if (ruta !== 'dinero.sueldos') return todo;
  const ganador = gana === 'mio' ? m : n; // un solo sueldo por mes
  return todo.filter((x) => esta(ganador, x) || !ganador.some((y) => y.desde === x.desde));
}

// ---------- Tareas: por su id, estén en el día que estén ----------

const SIN_DIA = 'sin-dia';

function fichas(d) {
  const r = {};
  const lugares = { ...d.tareas, [SIN_DIA]: d.sinDia || [] };
  Object.entries(lugares).forEach(([lugar, lista]) => (lista || []).forEach((t, i) => {
    let id = String(t.id ?? `?${lugar}${i}`);
    while (r[id]) id += '#'; // dos con el mismo id: se guardan las dos
    r[id] = { lugar, t };
  }));
  return r;
}

function juntarTareas(base, mio, nube, gana) {
  const [fb, fm, fn] = [base, mio, nube].map(fichas);
  const regla = (d, id) => (d.repetidas || []).find((r) => r.id === id);
  const lugares = {};
  claves(fn, fm).forEach((id) => {
    const [b, m, n] = [fb[id], fm[id], fn[id]];
    // Una repetida que este dispositivo acaba de crear, pero la nube ya pasó por ese día: allí se borró.
    if (!b && m && !n && m.t.repetidaId && !m.t.hecha && m.lugar !== SIN_DIA) {
      const [rb, rm, rn] = [base, mio, nube].map((d) => regla(d, m.t.repetidaId));
      if (soloGenerada(rb, rm) && rn && (rb.generadoHasta || '') < m.lugar && (rn.generadoHasta || '') >= m.lugar) return;
    }
    // Si los dos la han creado a la vez (una repetida), vale la de la nube salvo que aquí ya esté hecha.
    const quien = !b && m && n ? (m.t.hecha && !n.t.hecha ? 'mio' : 'nube') : gana;
    const v = juntar(b, m, n, quien, `tarea.${id}`);
    if (v) (lugares[v.lugar] ||= new Map()).set(id, v.t);
  });
  const ids = (f, lugar) => Object.keys(f).filter((id) => f[id].lugar === lugar);
  const r = { tareas: {}, sinDia: [] };
  Object.keys(lugares).sort().forEach((lugar) => {
    const quedan = lugares[lugar];
    const lista = ordenar(quedan, ids(fb, lugar), ids(fm, lugar), ids(fn, lugar)).map((id) => quedan.get(id));
    if (lugar === SIN_DIA) r.sinDia = lista; else r.tareas[lugar] = lista;
  });
  return r;
}

export function mezclar(base, mio, nube) {
  const [b, m, n] = [base || {}, mio || {}, nube || {}].map(copia);
  const gana = (m.modificado || 0) > (n.modificado || 0) ? 'mio' : 'nube';
  const modificado = Math.max(m.modificado || 0, n.modificado || 0);
  if (mismosDatos(m, b)) return { ...n, modificado };
  if (mismosDatos(n, b) || mismosDatos(m, n)) return { ...m, modificado };

  const resto = ({ tareas, sinDia, modificado: _, ...x }) => x;
  const r = { ...juntarObjetos(resto(b), resto(m), resto(n), gana, ''), ...juntarTareas(b, m, n, gana), modificado };

  // Si uno ha dejado de repetir una tarea, los días de más que creó el otro se van con ella.
  const ids = (d) => (d.repetidas || []).map((x) => x.id);
  const quitadas = ids(b).filter((id) => !ids(r).includes(id));
  if (quitadas.length) {
    const antes = fichas(b);
    Object.keys(r.tareas).forEach((dia) => {
      r.tareas[dia] = r.tareas[dia].filter((t) => antes[t.id] || t.hecha || !quitadas.includes(t.repetidaId));
      if (!r.tareas[dia].length) delete r.tareas[dia];
    });
  }
  return copia(r);
}
