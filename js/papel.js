/** Una receta en papel. Se prepara aparte (#papel) y al imprimir se ve solo eso. */
import { TIPOS } from './config.js';
import { $, crear, nota } from './dom.js';
import { urlDe } from './fotos.js';
import { espera } from './texto.js';

let datos = null; // función que da lo que se ve de la receta abierta, o null
export const paraPapel = (dar) => {
  datos = dar;
  $('papel').replaceChildren();
};

const seccion = (titulo, etiqueta, cosas) => (cosas.length
  ? [crear('h2', { textContent: titulo }), crear(etiqueta, {}, ...cosas.map((x) => crear('li', { textContent: x })))] : []);

function rellenar(fotos) {
  const { receta: r, ingredientes, pasos, veces } = datos();
  $('papel').className = ingredientes.length || pasos.length ? '' : 'solo-fotos';
  $('papel').replaceChildren(
    crear('h1', { textContent: r.titulo }),
    crear('p', { textContent: [r.quien && `Receta de ${r.quien}`, r.cat in TIPOS ? r.cat : ''].filter(Boolean).join(' · ') }),
    ...fotos.map((src) => crear('img', { src, alt: '' })),
    ...seccion(veces === 1 ? 'Ingredientes' : `Ingredientes (${veces === 2 ? 'el doble' : 'la mitad'})`, 'ul', ingredientes),
    ...seccion('Cómo se hace', 'ol', pasos),
    ...(r.hist ? [crear('h2', { textContent: 'Su historia' }), crear('p', { className: 'hist', textContent: r.hist })] : []));
}

/** Con la receta escrita basta una foto; si solo hay fotos (la receta en papel), van todas. */
const cuantasFotos = () => {
  const { receta, ingredientes, pasos } = datos();
  return ingredientes.length || pasos.length ? 1 : receta.fotos.length;
};

async function imprimir() {
  if (typeof window.print !== 'function') return nota('Este navegador no deja imprimir.');
  const { receta } = datos();
  $('imprimir').disabled = true;
  if (receta.fotos.length) nota('Preparando la receta para imprimir…');
  const fotos = await Promise.race([
    Promise.all(receta.fotos.slice(0, cuantasFotos()).map((f) => urlDe(f).catch(() => null))), espera(15_000, null)]);
  $('imprimir').disabled = false;
  if (datos?.().receta.id !== receta.id) return; // se ha cerrado mientras tanto
  rellenar((fotos ?? []).filter(Boolean));
  await Promise.all([...$('papel').querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  $('nota').hidden = true;
  window.print();
  if (!fotos || fotos.includes(null)) nota('Alguna foto no ha llegado a tiempo y no sale en el papel.');
}

export function iniciarPapel() {
  $('imprimir').addEventListener('click', imprimir);
  // Con el menú del navegador: con las fotos que ya se estén viendo.
  addEventListener('beforeprint', () => {
    if (!datos || $('papel').hasChildNodes()) return;
    rellenar([...$('ver-fotos').querySelectorAll('img[src]')].slice(0, cuantasFotos()).map((i) => i.src));
  });
}
