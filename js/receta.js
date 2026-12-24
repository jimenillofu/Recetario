/** Ventana de una receta: leer, cocinar, compartir y borrar. Los comentarios van en comentarios.js. */
import * as api from './api.js';
import { estado, recordar } from './estado.js';
import { comoTexto, lineas, sinNumero } from './texto.js';
import { $, copiarTexto, crear, nota } from './dom.js';
import { imagen } from './fotos.js';
import { pintar } from './lista.js';
import { abrirComentarios } from './comentarios.js';

let actual = null;
let pantalla = null; // bloqueo que mantiene la pantalla encendida
let alEditar = () => {};

const ruta = (id) => `#receta=${id}`;

/** La dirección se limpia ya mismo; el evento "close" llega un poco más tarde. */
function cerrar() {
  history.replaceState(null, '', location.pathname);
  $('ver').close();
}

export function abrirReceta(id, mensaje = '') {
  const r = estado.recetas.find((x) => x.id === id);
  if (!r) return false;
  actual = r;
  $('ver-tipo').textContent = r.cat;
  $('ver-titulo').textContent = r.titulo;
  $('ver-quien').textContent = r.quien ? `Receta de ${r.quien}` : '';
  $('ver-fotos').hidden = !r.fotos.length;
  $('ver-fotos').classList.toggle('varias', r.fotos.length > 1);
  $('ver-fotos').replaceChildren(...r.fotos.map((f, i) => imagen(f, { alt: `Foto ${i + 1} de ${r.titulo}` })));
  $('ver-historia').hidden = !r.hist;
  $('ver-historia').textContent = r.hist;

  const ing = lineas(r.ing);
  $('ver-ing').hidden = !ing.length;
  $('ver-ing').querySelector('ul').replaceChildren(...ing.map((x) =>
    crear('li', {}, crear('label', {}, crear('input', { type: 'checkbox' }), crear('span', { textContent: x })))));
  const pasos = lineas(r.pas);
  $('ver-pas').hidden = !pasos.length;
  $('ver-pas').querySelector('ol').replaceChildren(...pasos.map((x) => crear('li', { textContent: sinNumero(x) })));
  $('cocinar').hidden = !ing.length && !pasos.length;

  abrirComentarios(r);
  $('seguro').hidden = true;
  $('ver-mensaje').textContent = mensaje;
  if (!$('ver').open) $('ver').showModal();
  $('ver').scrollTop = 0;
  history.replaceState(null, '', ruta(id));
  return true;
}

async function encender(si) {
  $('ver').classList.toggle('cocinando', si);
  $('cocinar').setAttribute('aria-pressed', String(si));
  try {
    if (si) pantalla = await navigator.wakeLock.request('screen');
    else await pantalla?.release();
  } catch {
    // El navegador no lo permite: queda la letra grande.
  }
  if (!si) pantalla = null;
}

async function compartir() {
  const texto = comoTexto(actual);
  if (navigator.share) {
    try {
      await navigator.share({ title: actual.titulo, text: texto });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  nota(await copiarTexto(texto) ? 'Receta copiada. Pégala en WhatsApp o en un correo.' : 'Este navegador no deja copiar.');
}

async function borrar() {
  const { id } = actual;
  $('borrar-si').disabled = true;
  try {
    await api.borrar(id);
    estado.recetas = estado.recetas.filter((r) => r.id !== id);
    recordar();
    cerrar();
    pintar();
    nota('Receta borrada.');
  } catch {
    $('ver-mensaje').textContent = 'No se pudo borrar. Revisa la conexión y prueba otra vez.';
  } finally {
    $('borrar-si').disabled = false;
  }
}

export function iniciarReceta({ editar }) {
  alEditar = editar;
  $('ver').addEventListener('close', () => {
    if ($('ver').open) return; // se ha vuelto a abrir mientras tanto
    actual = null;
    encender(false);
    history.replaceState(null, '', location.pathname);
  });
  $('ver-cerrar').addEventListener('click', cerrar);
  $('cocinar').addEventListener('click', () => encender($('cocinar').getAttribute('aria-pressed') !== 'true'));
  $('compartir').addEventListener('click', compartir);
  $('editar').addEventListener('click', () => {
    const { id } = actual;
    cerrar();
    alEditar(id);
  });
  $('borrar').addEventListener('click', () => { $('seguro').hidden = false; $('borrar-no').focus(); });
  $('borrar-no').addEventListener('click', () => { $('seguro').hidden = true; $('borrar').focus(); });
  $('borrar-si').addEventListener('click', borrar);
  $('ver-fotos').addEventListener('keydown', (e) => {
    const hacia = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!hacia) return;
    e.preventDefault();
    $('ver-fotos').scrollBy({ left: hacia * $('ver-fotos').clientWidth * 0.9 });
  });
  document.addEventListener('visibilitychange', () => {
    // El sistema suelta el bloqueo al salir de la página: se vuelve a pedir al regresar.
    if (!document.hidden && $('ver').classList.contains('cocinando')) encender(true);
  });
}
