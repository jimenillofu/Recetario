/** Cuentas con las cantidades de los ingredientes y los tiempos de los pasos. Sin navegador: se prueba en tests/unidad.test.js. */
import { llano } from './texto.js';

const PALABRAS = {
  un: 1, una: 1, uno: 1, medio: 0.5, media: 0.5, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, doce: 12, quince: 15, veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50,
};
const FRACCIONES = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3 };
const palabras = Object.keys(PALABRAS).sort((a, b) => b.length - a.length).join('|');

// "1 1/2", "1/2", "1 ½", "½", "1.000", "1,5", "2" o una palabra: "media"
const NUM = `(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*\\s?[½¼¾⅓⅔]|\\d{1,3}(?:\\.\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?|(?:${palabras})(?![\\p{L}]))`;
const CANTIDAD = `(${NUM})(?:(\\s*[-–]\\s*|\\s+(?:a|o)\\s+)(${NUM})|\\s+y\\s+(medio|media|1/2|½)(?![\\p{L}]))?`;
const NO_ES = '(?!\\s*[%ºª°)]|\\.\\s|\\s*-\\s)'; // "1. Patatas" o "70 %" no son cantidades
const PEQUENAS = 'gramos?|grs?|g|ml|cl|cc|mg';
const MEDIDAS = `${PEQUENAS}|kilos?|kgs?|litros?|l|dl|cucharad(?:it)?as?|vasos?|tazas?|dientes?|docenas?|latas?|botes?|hojas?|ramas?|unidades`;

const re = (texto, banderas = 'iu') => new RegExp(texto, banderas);
const AL_PRINCIPIO = re(`^([-•*]\\s*)?${CANTIDAD}${NO_ES}(\\s*)(.*)$`);
const CON_MEDIDA = re(`^(.*?[\\s:(,])${CANTIDAD}(\\s*)((?:${MEDIDAS})(?![\\p{L}]).*)$`);
const AL_FINAL = re(`^(.*[:(]\\s*)${CANTIDAD}(\\s*)(\\)?)$`);
const Y_MEDIO = re(`^((?:[-•*]\\s*)?)(${NUM})\\s+(\\p{L}+)\\s+y\\s+medi[oa](?=\\s+de\\s|\\s*$)`);
const CORTES = re(`(\\s+(?:y|e|o|más|con)\\s+|\\s*[+;]\\s*|,\\s+)(?=${NUM}\\s)`, 'giu');
const SOLO_NUMERO = re(`^(?:[-•*]\\s*)?${NUM}$`);
const A_OJO = /^([-•*]\s*)?una?\s+(poco|poquito|pizca|pellizco|chorro|chorrito|chorretón)(?!\p{L})/iu;
const ADJETIVO = /^(grande|verde|pequeñ[oa]|median[oa]|roj[oa]|blanc[oa]|amarill[oa]|madur[oa]|dur[oa]|enter[oa]|sec[oa]|fresc[oa]|gord[oa]|choricer[oa]|riojan[oa]|\p{L}+[ai]d[oa])s?$/iu;

function valor(texto) {
  const t = texto.trim().toLowerCase();
  if (t in PALABRAS) return PALABRAS[t];
  const simbolo = /^(\d*)\s?([½¼¾⅓⅔])$/.exec(t);
  if (simbolo) return Number(simbolo[1] || 0) + FRACCIONES[simbolo[2]];
  const quebrado = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(t);
  if (quebrado) return Number(quebrado[1] || 0) + quebrado[2] / quebrado[3];
  return Number(/^\d{1,3}(\.\d{3})+$/.test(t) ? t.replaceAll('.', '') : t.replace(',', '.'));
}

function escribir(n, medida) {
  if (re(`^(?:${PEQUENAS})$`).test(medida) && n >= 10) return String(Math.round(n));
  const entero = Math.floor(n + 0.001);
  if (n - entero < 0.01) return String(entero);
  const fraccion = Object.entries(FRACCIONES).find(([, v]) => Math.abs(n - entero - v) < 0.01);
  if (fraccion) return entero ? `${entero} ${fraccion[0]}` : fraccion[0];
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

const LLANAS = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
const AGUDAS = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };

function enPlural(p) {
  if (/s$/i.test(p)) return p;
  if (/[aeiouáéó]$/i.test(p)) return `${p}s`;
  if (/z$/i.test(p)) return `${p.slice(0, -1)}ces`;
  return `${p.replace(/([áéíóú])(n)$/i, (_, v, n) => LLANAS[v.toLowerCase()] + n)}es`;
}

function enSingular(p) {
  if (/(nue|pe|arro|lombri|raí|tama)ces$/i.test(p)) return `${p.slice(0, -3)}z`;
  if (/[^aeiou][aio]nes$|[^aeiou]ines$/i.test(p) && !/^panes$/i.test(p)) return p.replace(/([aio])nes$/i, (_, v) => `${AGUDAS[v.toLowerCase()]}n`);
  if (/(^pan|[aeo]l|[aou]r)es$/i.test(p)) return p.slice(0, -2);
  return p.replace(/s$/i, '');
}

/** "cebolla grande" → "cebollas grandes". Las abreviaturas (kg, ml…) no cambian. */
function concordar(resto, plural) {
  const cambio = plural ? enPlural : enSingular;
  const trozos = resto.split(/(\s+)/);
  if (!/^\p{L}+$/u.test(trozos[0]) || /^(kgs?|grs?|g|mg|l|ml|cl|dl|cc|de|del)$/i.test(trozos[0])) return resto;
  trozos[0] = cambio(trozos[0]);
  if (ADJETIVO.test(trozos[2] ?? '')) trozos[2] = cambio(trozos[2]);
  return trozos.join('');
}

function multiplicarTrozo(trozo, veces) {
  const igual = { texto: trozo, cambia: false, duda: false };
  if (A_OJO.test(trozo)) return igual;
  const m = AL_PRINCIPIO.exec(trozo) ?? CON_MEDIDA.exec(trozo) ?? AL_FINAL.exec(trozo);
  // "lomos de 200 g": es el tamaño de cada uno, no cuántos hay
  if (!m || /\sde\s+$/i.test(m[1] ?? '')) return { ...igual, duda: /[\d½¼¾⅓⅔]/.test(trozo) };
  const [, antes = '', uno, union, otro, medio, hueco, resto] = m;
  const primero = valor(uno) + (medio ? 0.5 : 0);
  const mayor = otro ? valor(otro) : primero;
  if (!(primero > 0 && mayor > 0)) return { ...igual, duda: true };
  const medida = /^\p{L}+/u.exec(resto)?.[0] ?? '';
  const cuanto = escribir(primero * veces, medida) + (otro ? union + escribir(mayor * veces, medida) : '');
  const cruza = (mayor > 1) !== (mayor * veces > 1);
  return { texto: antes + cuanto + hueco + (cruza ? concordar(resto, mayor * veces > 1) : resto), cambia: true, duda: /\bo\s+\d/.test(resto) };
}

/**
 * Multiplica las cantidades de un ingrediente: "1 cebolla" → "2 cebollas".
 * duda: lleva algún número que no se ha sabido multiplicar.
 */
export function multiplicar(linea, veces) {
  if (veces === 1) return { texto: linea, cambia: false, duda: false };
  const seguida = linea.replace(Y_MEDIO, (_, antes, n, nombre) => {
    const v = valor(n) + 0.5;
    return `${antes}${String(v).replace('.', ',')} ${v > 1 && valor(n) <= 1 ? concordar(nombre, true) : nombre}`;
  });
  // "200 g de harina y 2 huevos" son dos cantidades; "2 o 3 dientes", una sola.
  const trozos = [''];
  let desde = 0;
  for (const c of seguida.matchAll(CORTES)) {
    const antes = seguida.slice(desde, c.index);
    if (SOLO_NUMERO.test(antes.trim())) continue;
    trozos[trozos.length - 1] = antes;
    trozos.push(c[0], '');
    desde = c.index + c[0].length;
  }
  trozos[trozos.length - 1] = seguida.slice(desde);
  const hechos = trozos.map((t, i) => (i % 2 ? { texto: t, cambia: false, duda: false } : multiplicarTrozo(t, veces)));
  const cambia = hechos.some((x) => x.cambia);
  return { texto: cambia ? hechos.map((x) => x.texto).join('') : linea, cambia, duda: hechos.some((x) => x.duda) };
}

const TIEMPO_MAXIMO = 5 * 60; // desalar dos días no es cosa de un aviso
const DECENAS = '(?:(?:treinta|cuarenta|cincuenta) y (?:cinco))';
const N = `(${DECENAS}|${NUM})(?:\\s*(?:-|–|\\sa\\s|\\so\\s)\\s*(?:${DECENAS}|${NUM}))?`;
const TIEMPOS = re(
  `(cada\\s+)?(?:(tres cuartos|(?:un )?cuarto) de hora(?!\\p{L})`
  + `|(?:${N}\\s*)?(?:horas?|h)(?![\\p{L}])(?:\\s+y\\s+(media|cuarto)(?!\\p{L})|\\s+(?:y\\s+)?${N}\\s*(?:minutos?|mins?)(?!\\p{L}))?`
  + `|${N}\\s*(?:minutos?|mins?|')(?!\\p{L}))`, 'giu');

const numero = (t) => (/ y /.test(t) ? PALABRAS[t.split(' ')[0]] + 5 : valor(t));

/** Minutos que se nombran en un paso: "cocer 35 minutos" → [35]. De "10-15 minutos", los 10. */
export function minutosDe(paso) {
  const hallados = [];
  for (const [, antes, cuartos, horas, y, masMinutos, minutos] of llano(paso).matchAll(TIEMPOS)) {
    if (antes) continue; // "remover cada 5 minutos"
    let n;
    if (cuartos) n = cuartos.startsWith('tres') ? 45 : 15;
    else if (minutos) n = numero(minutos);
    else if (horas || y) n = (horas ? numero(horas) : 1) * 60 + ({ media: 30, cuarto: 15 }[y] ?? (masMinutos ? numero(masMinutos) : 0));
    n = Math.round(n);
    if (n >= 1 && n <= TIEMPO_MAXIMO && !hallados.includes(n)) hallados.push(n);
  }
  return hallados.slice(0, 3);
}

/** 90 → "1 hora y media". */
export function enTiempo(minutos) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  const horas = h ? `${h} ${h === 1 ? 'hora' : 'horas'}` : '';
  if (h && m === 30) return `${horas} y media`;
  return [horas, m || !h ? `${m} ${m === 1 ? 'minuto' : 'minutos'}` : ''].filter(Boolean).join(' y ');
}
