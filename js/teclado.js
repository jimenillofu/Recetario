/** Salir cómodamente de un campo de texto en el móvil. */
import { crear, icono } from './dom.js';

const TACTIL = matchMedia('(pointer: coarse)');
const esTexto = (e) => Boolean(e?.matches?.('textarea, input:not([type="checkbox"], [type="file"])'));

const listo = crear('button', { type: 'button', id: 'listo', className: 'principal', hidden: true }, icono('ok'), 'Listo, cerrar teclado');

function actualizar() {
  const campo = document.activeElement;
  const dialogo = TACTIL.matches && esTexto(campo) ? campo.closest('dialog') : null;
  for (const d of document.querySelectorAll('dialog.escribiendo')) if (d !== dialogo) d.classList.remove('escribiendo');
  dialogo?.classList.add('escribiendo');
  if (dialogo && listo.parentNode !== dialogo) dialogo.append(listo);
  listo.hidden = !dialogo;
}

export function iniciarTeclado() {
  document.addEventListener('focusin', (e) => { if (esTexto(e.target)) actualizar(); });
  // Con un respiro: si algo se mueve en mitad de un toque, el botón que se pulsa se escapa del dedo.
  document.addEventListener('focusout', () => setTimeout(actualizar, 250));
  listo.addEventListener('mousedown', (e) => e.preventDefault()); // que no desaparezca antes de recibir el toque
  listo.addEventListener('click', () => document.activeElement.blur());

  // Al tocar fuera se cierra, también sobre el rótulo de un campo (que si no lo volvería a abrir).
  let antes = null;
  document.addEventListener('pointerdown', () => { antes = esTexto(document.activeElement) ? document.activeElement : null; }, true);
  document.addEventListener('click', (e) => {
    if (!TACTIL.matches || !antes || e.target.closest('input, textarea, select, button, a')) return;
    if (esTexto(e.target.closest('label')?.control)) e.preventDefault();
    antes.blur();
  });

  // Intro en un campo de una línea lo da por terminado, en vez de intentar guardar.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !e.target.matches('dialog input') || !esTexto(e.target)) return;
    e.preventDefault();
    e.target.blur();
  });

  // Si el teclado se esconde con el gesto de volver, el campo queda libre.
  let alto = innerHeight;
  addEventListener('resize', () => {
    if (TACTIL.matches && innerHeight - alto > 120 && esTexto(document.activeElement)) document.activeElement.blur();
    alto = innerHeight;
  });
}
