/** Portada, filtros y lista de recetas. */
import { BREVES, TIPOS } from './config.js';
import { estado } from './estado.js';
import { filtrar, nombres } from './texto.js';
import { $, azulejo, crear, icono } from './dom.js';
import { imagen, mostrar, urlDe } from './fotos.js';

const FAVORITAS = 'favoritas';
const AZAR_DESDE = 3; // con menos recetas no tiene gracia
let tipo = '';
let visibles = [];
let alAbrir = () => {};
let portadaPuesta = '';
let tarjetas = new Map(); // id → { li, aspecto, foto, img }: las que no cambian no se rehacen, y sus fotos no parpadean

function tarjeta(r) {
  const n = r.comentarios?.length ?? 0;
  const favorita = estado.favoritas.includes(r.id);
  const [foto] = r.fotos;
  const aspecto = JSON.stringify([r.titulo, r.quien, r.cat, foto, n, favorita]);
  let anterior = tarjetas.get(r.id);
  if (anterior?.img?.classList.contains('fallida')) anterior = null; // se vuelve a pedir
  if (anterior?.aspecto === aspecto) return anterior;
  const img = !foto ? null : anterior?.foto === foto ? anterior.img : imagen(foto, { mini: true });
  const marco = img
    ? crear('span', { className: 'marco' }, img)
    : azulejo(TIPOS[r.cat] ?? 'tipo-otra', 'marco');
  const boton = crear('button', { type: 'button' }, marco,
    crear('h3', { textContent: r.titulo }),
    crear('span', { className: r.quien ? 'de' : 'suave' }, r.quien ? `De ${r.quien}` : r.cat),
    n ? crear('span', { className: 'suave cuantos' }, icono('bocadillo'), n === 1 ? '1 comentario' : `${n} comentarios`) : null);
  if (favorita) marco.append(crear('span', { className: 'corazon', role: 'img', ariaLabel: 'Favorita' }, icono('corazon')));
  boton.dataset.id = r.id;
  return { li: crear('li', {}, boton), aspecto, foto, img };
}

/** Solo se ofrecen los tipos que tienen alguna receta. */
function pintarTipos(favoritas) {
  const hay = new Set(estado.recetas.map((r) => r.cat));
  const vale = (t) => t === '' || (t === FAVORITAS ? favoritas.length > 0 : hay.has(t));
  if (!vale(tipo)) tipo = '';
  for (const b of $('tipos').children) {
    b.hidden = !vale(b.dataset.tipo);
    b.setAttribute('aria-pressed', String(b.dataset.tipo === tipo));
  }
}

export function pintar() {
  const { recetas } = estado;
  const favoritas = recetas.filter((r) => estado.favoritas.includes(r.id));
  pintarTipos(favoritas);
  const elegido = $('quien-filtro').value;
  const quienes = nombres(recetas);
  $('quien-filtro').replaceChildren(
    crear('option', { value: '', textContent: 'De toda la familia' }),
    ...quienes.map((n) => crear('option', { value: n, textContent: `De ${n}` })));
  $('quien-filtro').value = quienes.includes(elegido) ? elegido : '';
  $('quien-filtro').hidden = quienes.length < 2;
  $('nombres').replaceChildren(...quienes.map((n) => crear('option', { value: n })));

  visibles = filtrar(tipo === FAVORITAS ? favoritas : recetas,
    { texto: $('buscar').value, tipo: tipo === FAVORITAS ? '' : tipo, quien: $('quien-filtro').value });
  const foco = document.activeElement?.dataset?.id;
  $('filtros').hidden = !recetas.length;
  $('vacio').hidden = recetas.length > 0;
  $('sin-resultados').hidden = !recetas.length || visibles.length > 0;
  // Sin filtrar no hace falta contarlas: la lista está a la vista.
  const filtrada = $('buscar').value.trim() || tipo || $('quien-filtro').value;
  $('cuenta').textContent = !visibles.length || !filtrada ? '' : visibles.length === 1 ? '1 receta' : `${visibles.length} recetas`;
  $('azar').hidden = visibles.length < AZAR_DESDE;
  tarjetas = new Map(recetas.map((r) => [r.id, tarjeta(r)]));
  const nuevas = visibles.map((r) => tarjetas.get(r.id).li);
  const puestas = $('lista').children;
  if (nuevas.length !== puestas.length || nuevas.some((li, i) => li !== puestas[i])) $('lista').replaceChildren(...nuevas);
  if (foco && document.activeElement?.dataset?.id !== foco) [...$('lista').querySelectorAll('button')].find((b) => b.dataset.id === foco)?.focus();
  ponerPortada();
}

async function ponerPortada() {
  const { portada } = estado;
  if (portada === portadaPuesta) return;
  portadaPuesta = portada;
  const img = $('portada-foto');
  // El sitio se guarda ya; la foto llega después sobre la tela, sin mover nada.
  document.documentElement.classList.toggle('con-foto', Boolean(portada));
  if (!portada) {
    img.hidden = true;
    return;
  }
  try {
    await mostrar(img, await urlDe(portada), () => portadaPuesta === portada);
  } catch {
    if (portadaPuesta === portada) portadaPuesta = ''; // se volverá a intentar
  }
}

export function quitarFiltros() {
  $('buscar').value = '';
  $('quien-filtro').value = '';
  tipo = '';
}

export function iniciarLista({ abrir }) {
  alAbrir = abrir;
  $('tipos').append(...[['', 'tipo-todas', 'Todas'], [FAVORITAS, 'corazon', 'Favoritas'], ...Object.entries(TIPOS).map(([t, i]) => [t, i, t])].map(([valor, ico, texto]) => {
    const b = crear('button', { type: 'button', ariaLabel: texto }, azulejo(ico), crear('span', { textContent: BREVES[texto] ?? texto }));
    b.dataset.tipo = valor;
    return b;
  }));
  $('tipos').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    tipo = b.dataset.tipo;
    pintar();
  });
  $('buscar').addEventListener('input', pintar);
  $('quien-filtro').addEventListener('change', pintar);
  $('ver-todas').addEventListener('click', () => { quitarFiltros(); pintar(); $('buscar').focus({ preventScroll: true }); });
  $('azar').addEventListener('click', () => alAbrir(visibles[Math.floor(Math.random() * visibles.length)].id, '¿Y si hoy hacemos esta?'));
  $('lista').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) alAbrir(b.dataset.id);
  });
}
