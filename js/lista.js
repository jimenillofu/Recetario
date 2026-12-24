/** Portada, filtros y lista de recetas. */
import { TIPOS } from './config.js';
import { estado } from './estado.js';
import { filtrar, nombres } from './texto.js';
import { $, crear, icono } from './dom.js';
import { imagen, urlDe } from './fotos.js';

let tipo = '';
let alAbrir = () => {};
let portadaPuesta = '';

function tarjeta(r) {
  const n = r.comentarios?.length ?? 0;
  const boton = crear('button', { type: 'button' },
    crear('span', { className: 'marco' }, r.fotos[0] ? imagen(r.fotos[0], { mini: true }) : icono(TIPOS[r.cat] ?? 'tipo-otra')),
    crear('h3', { textContent: r.titulo }),
    crear('span', { className: 'suave', textContent: r.quien ? `De ${r.quien}` : r.cat }),
    n ? crear('span', { className: 'suave cuantos' }, icono('bocadillo'), n === 1 ? '1 comentario' : `${n} comentarios`) : null);
  boton.dataset.id = r.id;
  return crear('li', {}, boton);
}

export function pintar() {
  const { recetas } = estado;
  const elegido = $('quien-filtro').value;
  const quienes = nombres(recetas);
  $('quien-filtro').replaceChildren(
    crear('option', { value: '', textContent: 'De toda la familia' }),
    ...quienes.map((n) => crear('option', { value: n, textContent: n })));
  $('quien-filtro').value = quienes.includes(elegido) ? elegido : '';
  $('nombres').replaceChildren(...quienes.map((n) => crear('option', { value: n })));

  const visibles = filtrar(recetas, { texto: $('buscar').value, tipo, quien: $('quien-filtro').value });
  const foco = document.activeElement?.dataset?.id;
  $('filtros').hidden = !recetas.length;
  $('vacio').hidden = recetas.length > 0;
  $('cuenta').textContent = !recetas.length ? ''
    : !visibles.length ? 'No hay recetas con esa búsqueda. Prueba con otra palabra u otro filtro.'
      : visibles.length === 1 ? '1 receta' : `${visibles.length} recetas`;
  $('lista').replaceChildren(...visibles.map(tarjeta));
  if (foco) [...$('lista').querySelectorAll('button')].find((b) => b.dataset.id === foco)?.focus();
  ponerPortada();
}

async function ponerPortada() {
  if (estado.portada === portadaPuesta) return;
  portadaPuesta = estado.portada;
  const img = $('portada-foto');
  try {
    if (portadaPuesta) img.src = await urlDe(portadaPuesta);
    img.hidden = !portadaPuesta;
    $('portada').classList.toggle('con-foto', Boolean(portadaPuesta));
  } catch {
    portadaPuesta = '';
  }
}

export function elegirTipo(nuevo) {
  tipo = nuevo;
  for (const b of $('tipos').children) b.setAttribute('aria-pressed', String(b.dataset.tipo === tipo));
}

export function quitarFiltros() {
  $('buscar').value = '';
  $('quien-filtro').value = '';
  elegirTipo('');
}

export function iniciarLista({ abrir }) {
  alAbrir = abrir;
  $('tipos').append(...[['', 'tipo-todas'], ...Object.entries(TIPOS)].map(([nombre, ico]) => {
    const b = crear('button', { type: 'button' }, icono(ico), nombre || 'Todas');
    b.dataset.tipo = nombre;
    return b;
  }));
  elegirTipo('');
  $('tipos').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) { elegirTipo(b.dataset.tipo); pintar(); }
  });
  $('buscar').addEventListener('input', pintar);
  $('quien-filtro').addEventListener('change', pintar);
  $('lista').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) alAbrir(b.dataset.id);
  });
}
