import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { enTiempo, minutosDe, multiplicar } from '../js/cantidades.js';
import { comoTabla, comoTexto, escapar, filtrar, lineas, nombres, sinNumero, unirDictado } from '../js/texto.js';
import { crearGoogle } from './google-falso.js';

const receta = (x = {}) => ({ id: 'r1234567', titulo: 'Patatas a la riojana', quien: 'Abuela', cat: 'Platos de cuchara', ing: 'Patatas\nChorizo', pas: '1. Cascar\n2) Cocer', hist: '', fotos: [], creada: '2026-12-24', ...x });
const FOTO = '/9j/AAAA';

test('texto: líneas, numeración y escapado', () => {
  assert.deepEqual(lineas(' a \n\n b'), ['a', 'b']);
  assert.equal(sinNumero('1. Cocer'), 'Cocer');
  assert.equal(sinNumero('2 huevos'), '2 huevos');
  assert.equal(escapar('<b>"'), '&#60;b&#62;&#34;');
});

test('buscar no distingue acentos ni mayúsculas y admite varias palabras', () => {
  const l = [receta({ titulo: 'Melocotón con vino' }), receta({ titulo: 'Caparrones', quien: 'Tía Ana' })];
  assert.equal(filtrar(l, { texto: 'MELOCOTON vino' }).length, 1);
  assert.equal(filtrar(l, { quien: 'Tía Ana' })[0].titulo, 'Caparrones');
  assert.equal(filtrar(l, { tipo: 'Bebidas' }).length, 0);
  assert.deepEqual(nombres(l), ['Abuela', 'Tía Ana']);
});

test('copias: texto numerado y tabla sin fórmulas', () => {
  assert.match(comoTexto(receta()), /1\. Cascar\n2\. Cocer/);
  assert.match(comoTabla([receta({ titulo: '=SUMA("a")' })]), /"'=SUMA\(""a""\)"/);
});

test('sin la clave no se puede hacer nada', () => {
  const g = crearGoogle();
  for (const accion of ['listar', 'guardar', 'borrar', 'comentar', 'borrarComentario', 'subirFoto', 'verFotos', 'cambiarPortada']) {
    assert.deepEqual(g.pedir(accion, {}, 'mala'), { ok: false, error: 'CLAVE' });
    assert.deepEqual(g.pedir(accion, {}, ''), { ok: false, error: 'CLAVE' });
  }
  assert.equal(g.pedir('constructor', {}).error, 'DATOS');
  assert.equal(JSON.parse(g.atender('no es json')).ok, false);
});

test('la clave generada es larga y la antigua se renueva', () => {
  const g = crearGoogle();
  assert.match(g.clave, /^[a-z]+-[a-z]+-[0-9a-f]{10}$/);
  g.pestana('Clave')[0][1] = 'pan-vino-1234';
  g.contexto.instalar();
  assert.notEqual(g.clave, 'pan-vino-1234');
  const nueva = g.clave;
  g.contexto.instalar();
  assert.equal(g.clave, nueva);
});

test('guardar, cambiar y borrar', () => {
  const g = crearGoogle();
  assert.equal(g.pedir('guardar', receta({ titulo: '=1+1', ing: '1/2 kg' })).ok, true);
  const [r] = g.pedir('listar').datos.recetas;
  assert.equal(r.titulo, '=1+1');
  assert.equal(r.ing, '1/2 kg');
  g.pedir('guardar', receta({ titulo: 'Otra' }));
  assert.equal(g.pedir('listar').datos.recetas.length, 1);
  g.pedir('borrar', { id: r.id });
  assert.equal(g.pedir('listar').datos.recetas.length, 0);
  assert.equal(g.pestana('Papelera').length, 2);
  assert.equal(g.pedir('guardar', receta({ titulo: ' ' })).error, 'DATOS');
  assert.equal(g.pedir('guardar', receta({ id: '../x' })).error, 'DATOS');
});

test('una receta escrita a mano en la hoja recibe código', () => {
  const g = crearGoogle();
  g.pestana('Recetas').push(['Fardelejos', 'Tía']);
  const [r] = g.pedir('listar').datos.recetas;
  assert.match(r.id, /^r[a-z0-9]{32}$/);
  assert.equal(g.pedir('listar').datos.recetas[0].id, r.id);
});

test('fotos: solo las del recetario o las enlazadas en la hoja', () => {
  const g = crearGoogle();
  const foto = g.pedir('subirFoto', { grande: FOTO, mini: FOTO }).datos;
  assert.deepEqual(g.pedir('verFotos', { fotos: [{ foto, mini: true }] }).datos, [{ tipo: 'image/jpeg', base64: FOTO }]);
  assert.equal(g.pedir('subirFoto', { grande: 'PGh0bWw+', mini: FOTO }).error, 'DATOS');

  const ajena = g.archivo({ base64: 'x', carpeta: { getId: () => 'otra' } }).getId();
  const token = `${ajena}.${ajena}`;
  assert.deepEqual(g.pedir('verFotos', { fotos: [{ foto: token }] }).datos, [null]);
  assert.equal(g.pedir('cambiarPortada', { foto: token }).error, 'DATOS');
  assert.equal(g.pedir('guardar', receta({ fotos: [token] })).error, 'DATOS');

  g.pestana('Recetas').push(['Con enlace', '', '', '', '', '', '', `https://drive.google.com/file/d/${ajena}/view?usp=sharing`]);
  assert.deepEqual(g.pedir('listar').datos.recetas[0].fotos, [token]);
  assert.equal(g.pedir('verFotos', { fotos: [{ foto: token }] }).datos[0].base64, 'x');
});

test('comentarios: enviar, reintentar, borrar y separar por receta', () => {
  const g = crearGoogle();
  g.pedir('guardar', receta());
  g.pedir('guardar', receta({ id: 'r7654321', titulo: 'Otra' }));
  assert.equal(g.pedir('listar').datos.comentarios, true);
  assert.deepEqual(g.pedir('listar').datos.recetas[0].comentarios, []);
  const foto = g.pedir('subirFoto', { grande: FOTO, mini: FOTO }).datos;
  const c = { id: 'c1234567', receta: 'r1234567', quien: 'Tía Ana', texto: '=buenísimas', fotos: [foto] };
  assert.equal(g.pedir('comentar', c).ok, true);
  assert.equal(g.pedir('comentar', c).ok, true); // reintento
  const de = (id) => g.pedir('listar').datos.recetas.find((r) => r.id === id).comentarios;
  const [uno, ...mas] = de('r1234567');
  assert.equal(mas.length, 0);
  assert.equal(uno.texto, '=buenísimas');
  assert.deepEqual(uno.fotos, [foto]);
  assert.match(uno.fecha, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(de('r7654321'), []);
  g.pedir('guardar', receta({ titulo: 'Con otro nombre' })); // editar la receta no los pierde
  assert.equal(de('r1234567').length, 1);

  for (const mal of [{ texto: ' ', fotos: [] }, { receta: 'r0000000' }, { receta: '' }, { id: 'x' }, { fotos: ['inventada'] }]) {
    assert.equal(g.pedir('comentar', { ...c, id: 'c7777777', ...mal }).error, 'DATOS');
  }
  g.pedir('borrarComentario', { id: c.id });
  assert.deepEqual(de('r1234567'), []);
  assert.equal(g.pestana('Comentarios').length, 2); // sigue en la hoja
});

test('dictado: una línea por pausa o todo seguido', () => {
  assert.equal(unirDictado('', ' cuatro patatas', true), 'Cuatro patatas');
  assert.equal(unirDictado('Cuatro patatas\n', 'un chorizo', true), 'Cuatro patatas\nUn chorizo');
  assert.equal(unirDictado('La hacía', 'mi abuela', false), 'La hacía mi abuela');
  assert.equal(unirDictado('Muy rica.', 'repetimos', false), 'Muy rica. Repetimos');
  assert.equal(unirDictado('Sal', '  ', true), 'Sal');
});

test('muchas fotos: caben, conservan el orden y solo se comprueban las nuevas', () => {
  const g = crearGoogle();
  const fotos = Array.from({ length: 25 }, () => g.pedir('subirFoto', { grande: FOTO, mini: FOTO }).datos);
  assert.equal(g.pedir('guardar', receta({ fotos })).ok, true);
  assert.deepEqual(g.pedir('listar').datos.recetas[0].fotos, fotos);
  assert.ok(g.pedir('listar').datos.maxFotos >= 25);
  assert.equal(g.pedir('guardar', receta({ fotos: [...fotos].reverse() })).ok, true);
  assert.deepEqual(g.pedir('listar').datos.recetas[0].fotos, [...fotos].reverse());
  assert.equal(g.pedir('guardar', receta({ fotos: [...fotos, 'inventada_123.inventada_123'] })).error, 'DATOS');
  const pide = () => g.pedir('verFotos', { fotos: [{ foto: fotos[0], mini: true }] }).datos;
  assert.deepEqual(pide(), pide()); // la segunda sale de la memoria de Google
  assert.equal(g.pedir('verFotos', { fotos: [{ foto: fotos[0], mini: true }] }, 'mala').error, 'CLAVE');
});

test('cantidades: el doble y la mitad', () => {
  const casos = [
    ['1 kg de patatas', '2 kg de patatas', '½ kg de patatas'],
    ['1 cebolla grande', '2 cebollas grandes', '½ cebolla grande'],
    ['2 chorizos riojanos', '4 chorizos riojanos', '1 chorizo riojano'],
    ['2 limones', '4 limones', '1 limón'],
    ['2 nueces', '4 nueces', '1 nuez'],
    ['2 dientes de ajo', '4 dientes de ajo', '1 diente de ajo'],
    ['2 calabacines', '4 calabacines', '1 calabacín'],
    ['2 tomates maduros', '4 tomates maduros', '1 tomate maduro'],
    ['Media cebolla', '1 cebolla', '¼ cebolla'],
    ['un limón', '2 limones', '½ limón'],
    ['300 g de carne', '600 g de carne', '150 g de carne'],
    ['125g de azúcar', '250g de azúcar', '63g de azúcar'],
    ['1.000 g de harina', '2000 g de harina', '500 g de harina'],
    ['1,5 l de caldo', '3 l de caldo', '¾ l de caldo'],
    ['1 1/2 vasos de leche', '3 vasos de leche', '¾ vaso de leche'],
    ['1 vaso y medio de leche', '3 vasos de leche', '¾ vaso de leche'],
    ['1 kilo y medio', '3 kilos', '¾ kilo'],
    ['1 y 1/2 cucharadas de sal', '3 cucharadas de sal', '¾ cucharada de sal'],
    ['3 huevos', '6 huevos', '1 ½ huevos'],
    ['2-3 dientes de ajo', '4-6 dientes de ajo', '1-1 ½ dientes de ajo'],
    ['2 o 3 pimientos', '4 o 6 pimientos', '1 o 1 ½ pimientos'],
    ['1 lata de 400 g', '2 latas de 400 g', '½ lata de 400 g'],
    ['Harina: 500 g', 'Harina: 1000 g', 'Harina: 250 g'],
    ['Aceite, medio litro', 'Aceite, 1 litro', 'Aceite, ¼ litro'],
    ['Huevos: 4', 'Huevos: 8', 'Huevos: 2'],
    ['unos 200 ml de vino', 'unos 400 ml de vino', 'unos 100 ml de vino'],
    ['200 g de harina y 2 huevos', '400 g de harina y 4 huevos', '100 g de harina y 1 huevo'],
    ['1 cebolla, 2 puerros y sal', '2 cebollas, 4 puerros y sal', '½ cebolla, 1 puerro y sal'],
    ['1/4 de kilo de arroz', '½ de kilo de arroz', '0,13 de kilo de arroz'],
  ];
  for (const [uno, doble, mitad] of casos) {
    assert.deepEqual(multiplicar(uno, 2), { texto: doble, cambia: true, duda: false });
    assert.equal(multiplicar(uno, 0.5).texto, mitad);
    assert.equal(multiplicar(uno, 1).texto, uno);
  }
  for (const igual of ['Sal', 'Aceite de oliva', 'una pizca de sal', 'Un chorrito de vinagre', 'Unas hojas de laurel']) {
    assert.deepEqual(multiplicar(igual, 2), { texto: igual, cambia: false, duda: false });
  }
  for (const dudoso of ['Chocolate del 70 %', '1. Patatas', 'Lomos de bacalao de 200 g', 'Harina del 00']) {
    assert.deepEqual(multiplicar(dudoso, 2), { texto: dudoso, cambia: false, duda: true });
  }
});

test('tiempos que se nombran en los pasos', () => {
  const casos = {
    'Cubrir de agua y cocer 35 minutos a fuego suave.': [35],
    'Hornear 10-15 minutos': [10],
    'Hornear de 10 a 15 min.': [10],
    'Unos 5 o 6 minutos': [5],
    'Cocer 2 horas': [120],
    'Cocer una hora y media': [90],
    'Hora y media a fuego lento': [90],
    'Cocer 1 h 30 min': [90],
    '1 hora y 15 minutos': [75],
    'Media hora': [30],
    'Tres cuartos de hora': [45],
    'Un cuarto de hora': [15],
    'Esperar treinta y cinco minutos': [35],
    'Freír 3 minutos, dar la vuelta y 2 minutos más': [3, 2],
    '1,5 horas': [90],
    'Remover cada 5 minutos': [],
    'Desalar 48 horas': [],
    'Es hora de servir': [],
    'Horno a 180 grados': [],
    'Añadir 2 huevos': [],
  };
  for (const [paso, minutos] of Object.entries(casos)) assert.deepEqual(minutosDe(paso), minutos, paso);
  assert.deepEqual([1, 35, 60, 90, 75, 120].map(enTiempo), ['1 minuto', '35 minutos', '1 hora', '1 hora y media', '1 hora y 15 minutos', '2 horas']);
});

test('todos los módulos se guardan para ver la página sin conexión y se piden desde el principio', () => {
  const leer = (x) => readFileSync(new URL(`../${x}`, import.meta.url), 'utf8');
  const modulos = readdirSync(new URL('../js', import.meta.url)).map((x) => x.replace('.js', ''));
  const guardados = /\.\.\.\[(.*?)\]\.map/.exec(leer('sw.js'))[1].match(/\w+/g);
  const pedidos = [...leer('index.html').matchAll(/(?:src|href)="js\/(\w+)\.js"/g)].map((m) => m[1]);
  assert.deepEqual(guardados.sort(), modulos.sort());
  assert.deepEqual(pedidos.sort(), modulos);
});
