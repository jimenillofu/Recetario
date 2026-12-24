import test from 'node:test';
import assert from 'node:assert/strict';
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
