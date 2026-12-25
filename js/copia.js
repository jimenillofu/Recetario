/** Copias para guardar fuera: libro con fotos y tabla. */
import { estado } from './estado.js';
import { comentariosEnTexto, comoTabla, escapar, fechaLocal, lineas, porTitulo, sinNumero } from './texto.js';
import { $, descargar, nota } from './dom.js';
import { comoDatos } from './fotos.js';

const ESTILO = 'body{font:18px/1.5 Candara,"Trebuchet MS",sans-serif;color:#33150f;max-width:720px;margin:auto;padding:24px 16px}h1{font-size:40px}h2{font-size:32px;margin:0;color:#8f2114}article{border-top:3px solid #f0c878;padding:28px 0}img{display:block;max-width:100%;max-height:560px;border-radius:10px;margin:12px 0}.h{white-space:pre-wrap;background:#fbf0dd;padding:14px;border-radius:10px}@media print{article{break-before:page;border:0}img{max-height:11cm}}';

const seccion = (titulo, etiqueta, cosas) => (cosas.length
  ? `<h3>${titulo}</h3><${etiqueta}>${cosas.map((x) => `<li>${escapar(x)}</li>`).join('')}</${etiqueta}>` : '');

/** Las de la receta y, detrás, las de sus comentarios. */
const fotosDe = (r) => [...r.fotos, ...(r.comentarios ?? []).flatMap((c) => c.fotos)];

async function libro() {
  const recetas = porTitulo(estado.recetas);
  const total = recetas.reduce((n, r) => n + fotosDe(r).length, 0);
  let hechas = 0;
  let faltan = 0;
  let cuerpo = '';
  $('copia-libro').disabled = true;
  for (const r of recetas) {
    let imagenes = '';
    for (const f of fotosDe(r)) {
      nota(`Preparando foto ${++hechas} de ${total}…`);
      try {
        imagenes += `<img alt="" src="${await comoDatos(f)}">`;
      } catch {
        faltan++;
      }
    }
    const de = [r.quien && `De ${r.quien}`, r.cat].filter(Boolean).join(', ');
    cuerpo += `<article><h2>${escapar(r.titulo)}</h2><p>${escapar(de)}</p>${imagenes}${r.hist ? `<p class="h">${escapar(r.hist)}</p>` : ''}${seccion('Ingredientes', 'ul', lineas(r.ing))}${seccion('Cómo se hace', 'ol', lineas(r.pas).map(sinNumero))}${seccion('Notas de la familia', 'ul', comentariosEnTexto(r))}</article>`;
  }
  $('copia-libro').disabled = false;
  descargar(`Recetario de la familia ${fechaLocal()}.html`,
    `<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Recetario de la familia</title><style>${ESTILO}</style><h1>Recetario de la familia</h1>${cuerpo}</html>`,
    'text/html');
  nota(faltan ? `Libro descargado, pero faltan ${faltan} de ${total} fotos.` : 'Libro descargado. Ábrelo en el navegador para leerlo o imprimirlo.');
}

export function iniciarCopia() {
  $('copia-libro').addEventListener('click', libro);
  $('copia-tabla').addEventListener('click', () => {
    descargar(`Recetas de la familia ${fechaLocal()}.csv`, comoTabla(estado.recetas), 'text/csv');
    nota('Tabla descargada. Lleva los textos, no las fotos.');
  });
}
