/** Ventana de una receta: leer, cocinar, compartir y borrar. Los comentarios van en comentarios.js. */
import * as api from './api.js';
import { botonesDe, colocarAvisos } from './avisos.js';
import { multiplicar } from './cantidades.js';
import { abrirCapa, alVolver } from './capas.js';
import { abrirComentarios } from './comentarios.js';
import { A_MANO, TIPOS } from './config.js';
import { estado, recordar } from './estado.js';
import { guardarMarcas, marcasDe } from './marcas.js';
import { encendida } from './pantalla.js';
import { paraPapel } from './papel.js';
import { comoTexto, espera, lineas, sinNumero } from './texto.js';
import { $, copiarTexto, crear, icono, nota } from './dom.js';
import { comoArchivo, imagen } from './fotos.js';
import { pintar } from './lista.js';
import { verFoto } from './visor.js';

const TIRA_DESDE = 4; // con menos fotos basta con pasar el dedo
const FOTOS_AL_COMPARTIR = 5;
let actual = null;
let marcas = { hechas: [], veces: 1 };
let alturas = {}; // por dónde iba cada lista al cocinar
let alEditar = () => {};

const ruta = (id) => `${location.pathname}#receta=${id}`;

/** La dirección se limpia ya mismo; el evento "close" llega un poco más tarde. */
function cerrar() {
  history.replaceState(history.state, '', location.pathname);
  $('ver').close();
}

/** marca: lo que identifica el renglón, aunque cambie la cantidad que se ve. */
function tarea(marca, ...contenido) {
  const casilla = crear('input', { type: 'checkbox', checked: marcas.hechas.includes(marca) });
  casilla.dataset.marca = marca;
  return crear('li', {}, crear('label', {}, casilla, crear('span', {}, ...contenido)));
}

const cocinando = () => $('ver').classList.contains('cocinando');
const casillas = (donde) => [...$(donde).querySelectorAll('input')];

/** Los ingredientes con la cantidad elegida, y si queda alguna duda. */
const ingredientes = () => lineas(actual.ing).map((x) => multiplicar(x, marcas.veces));
const conDuda = (x) => (x.duda ? `${x.texto} (revisa la cantidad)` : x.texto);

function pintarIngredientes() {
  const lista = ingredientes();
  const originales = lineas(actual.ing);
  $('ver-ing').querySelector('ul').replaceChildren(...lista.map((x, i) =>
    tarea(`ing${i}:${originales[i]}`, x.texto, x.duda ? crear('small', { textContent: 'Revisa la cantidad' }) : null)));
  $('cantidades').hidden = !originales.some((x) => multiplicar(x, 2).cambia);
  for (const b of $('cantidades').children) b.setAttribute('aria-pressed', String(Number(b.dataset.veces) === marcas.veces));
  $('ing-veces').textContent = { 2: 'Cantidades para el doble', 0.5: 'Cantidades para la mitad' }[marcas.veces] ?? '';
  $('pas-veces').textContent = marcas.veces === 1 ? '' : 'Las cantidades y los tiempos que digan los pasos son los de la receta normal.';
  pintarCompra();
}

/** Lo que falta por tachar, listo para WhatsApp. */
function pintarCompra() {
  const lista = ingredientes();
  const falta = casillas('ver-ing').flatMap((c, i) => (c.checked ? [] : [conDuda(lista[i])]));
  $('compra').hidden = !falta.length;
  const cuanto = { 2: ' (el doble)', 0.5: ' (la mitad)' }[marcas.veces] ?? '';
  $('compra-enviar').href = `https://wa.me/?text=${encodeURIComponent(`Lista de la compra para ${actual.titulo}${cuanto}:\n${falta.map((x) => `- ${x}`).join('\n')}`)}`;
}

function guardarHechas() {
  marcas.hechas = casillas('ver-columnas').filter((c) => c.checked).map((c) => c.dataset.marca);
  guardarMarcas(actual.id, marcas);
}

/** Lo que se ve de la receta, para el papel. */
const enPapel = () => ({
  receta: actual,
  ingredientes: ingredientes().map(conDuda),
  pasos: lineas(actual.pas).map(sinNumero),
  veces: marcas.veces,
});

function contarFotos() {
  const caja = $('ver-fotos');
  const n = actual?.fotos.length ?? 0;
  const i = Math.min(n, Math.round(caja.scrollLeft / Math.max(1, caja.clientWidth)) + 1);
  $('ver-cuenta').textContent = n > 1 ? `${i} de ${n}` : '';
  [...$('ver-tira').children].forEach((b, j) => b.setAttribute('aria-current', String(j === i - 1)));
}

function ponerFotos(r) {
  const boton = (f, i, propiedades, al) => {
    const b = crear('button', { type: 'button' }, imagen(f, propiedades));
    b.addEventListener('click', () => al(i));
    return b;
  };
  $('ver-galeria').hidden = !r.fotos.length;
  $('ver-lamina').hidden = Boolean(r.fotos.length);
  $('ver-fotos').replaceChildren(...r.fotos.map((f, i) =>
    boton(f, i, { alt: `Foto ${i + 1} de ${r.titulo}` }, () => verFoto(r.fotos, i, r.titulo))));
  const tira = r.fotos.length >= TIRA_DESDE ? r.fotos : [];
  $('ver-tira').hidden = !tira.length;
  $('ver-tira').replaceChildren(...tira.map((f, i) =>
    boton(f, i, { mini: true, alt: `Ir a la foto ${i + 1}` }, () => $('ver-fotos').scrollTo({ left: i * $('ver-fotos').clientWidth }))));
  $('ver-fotos').scrollLeft = 0;
}

function pintarFavorita() {
  const si = estado.favoritas.includes(actual.id);
  $('favorita').setAttribute('aria-pressed', String(si));
}

export function abrirReceta(id, mensaje = '') {
  const r = estado.recetas.find((x) => x.id === id);
  if (!r) return false;
  actual = r;
  cocinar(false);
  marcas = marcasDe(id);
  const ico = TIPOS[r.cat] ?? 'tipo-otra';
  for (const [donde, clase] of [['ver-icono', 'sello '], ['ver-lamina', 'lamina marco ']]) {
    $(donde).className = `${clase}azulejo ${ico}`;
    $(donde).replaceChildren(icono(ico));
  }
  // Como en un libro: arriba, el capítulo; el nombre, en la página. Al cocinar, el nombre pasa a la barra.
  $('ver-capitulo').textContent = r.cat && r.cat !== 'Otras' ? r.cat : 'Otras recetas';
  $('ver-titulo').textContent = $('ver-nombre').textContent = r.titulo;
  $('ver-quien').textContent = r.quien ? `De ${r.quien}` : '';
  ponerFotos(r);
  $('ver-historia').hidden = !r.hist;
  $('ver-historia').querySelector('p').textContent = r.hist;
  $('ver-historia').classList.toggle('a-mano', r.hist.length <= A_MANO);

  const ing = lineas(r.ing);
  $('ver-ing').hidden = $('ir-ing').hidden = !ing.length;
  pintarIngredientes();
  const pasos = lineas(r.pas);
  $('ver-pas').hidden = $('ir-pas').hidden = !pasos.length;
  $('ver-pas').querySelector('ol').replaceChildren(...pasos.map((x, i) => {
    const li = tarea(`pas${i}:${x}`, sinNumero(x));
    const botones = botonesDe(r, i + 1, x);
    if (botones.length) li.append(crear('div', { className: 'fila avisar-fila' }, ...botones));
    return li;
  }));
  $('a-pasos').hidden = !pasos.length;
  $('ver-columnas').classList.toggle('doble', Boolean(ing.length && pasos.length));
  $('cocinar').hidden = !ing.length && !pasos.length;
  pintarFavorita();

  abrirComentarios(r);
  $('seguro').hidden = true;
  $('ver-mensaje').textContent = mensaje;
  abrirCapa($('ver'), ruta(id));
  colocarAvisos();
  paraPapel(enPapel);
  $('ver').scrollTop = 0;
  contarFotos();
  return true;
}

/** Cocinando se ve una sola lista: ingredientes o pasos. Cada una recuerda por dónde iba. */
function verLista(cual) {
  const ver = $('ver');
  if (ver.dataset.lista) alturas[ver.dataset.lista] = ver.scrollTop;
  ver.dataset.lista = cual;
  $('ir-ing').setAttribute('aria-pressed', String(cual === 'ing'));
  $('ir-pas').setAttribute('aria-pressed', String(cual === 'pas'));
  ver.scrollTop = alturas[cual] ?? 0;
}

/** Solo ingredientes y pasos, en grande, para tocar con las manos sucias. */
function cocinar(si) {
  if (cocinando() === si) return;
  $('ver').classList.toggle('cocinando', si);
  $('cocina-barra').hidden = !si;
  delete $('ver').dataset.lista;
  alturas = {};
  if (si) verLista($('ver-ing').hidden ? 'pas' : 'ing');
  else $('ver').scrollTop = 0;
  encendida('cocina', si);
  if (si) $('cocina-fin').focus({ preventScroll: true });
}

/** Al terminar todos los pasos se quitan las marcas: la próxima vez se empieza de nuevo. */
function dejarDeCocinar() {
  if (!cocinando()) return false;
  const pasos = casillas('ver-pas');
  if (pasos.length && pasos.every((c) => c.checked)) {
    for (const c of casillas('ver-columnas')) c.checked = false;
    guardarHechas();
    pintarCompra();
  }
  cocinar(false);
  $('cocinar').focus({ preventScroll: true });
  return true;
}

async function compartir() {
  const r = actual;
  const texto = `${comoTexto(r)}\n\nEn el recetario: ${location.origin}${ruta(r.id)}`;
  if (navigator.share) {
    const datos = { title: r.titulo, text: texto };
    try {
      // El permiso para compartir caduca a los pocos segundos: si las fotos tardan, van solo las letras.
      const archivos = await Promise.race([
        Promise.all(r.fotos.slice(0, FOTOS_AL_COMPARTIR).map((f, i) => comoArchivo(f, `${r.titulo} ${i + 1}.jpg`))).catch(() => []),
        espera(3000, []),
      ]);
      if (archivos.length && navigator.canShare?.({ files: archivos })) datos.files = archivos;
      await navigator.share(datos);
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
    cocinar(false);
    paraPapel(null);
    colocarAvisos();
    if (location.hash) history.replaceState(history.state, '', location.pathname);
  });
  $('ver-cerrar').addEventListener('click', cerrar);
  $('cocinar').addEventListener('click', () => cocinar(true));
  $('cocina-fin').addEventListener('click', dejarDeCocinar);
  alVolver($('ver'), dejarDeCocinar);
  $('ver-columnas').addEventListener('change', () => { guardarHechas(); pintarCompra(); });
  $('cantidades').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    marcas.veces = Number(b.dataset.veces);
    guardarMarcas(actual.id, marcas);
    pintarIngredientes();
    paraPapel(enPapel);
  });
  $('ir-ing').addEventListener('click', () => verLista('ing'));
  $('ir-pas').addEventListener('click', () => verLista('pas'));
  $('a-pasos').addEventListener('click', () => { verLista('pas'); $('ir-pas').focus({ preventScroll: true }); });
  $('favorita').addEventListener('click', () => {
    const { id } = actual;
    estado.favoritas = estado.favoritas.includes(id) ? estado.favoritas.filter((x) => x !== id) : [...estado.favoritas, id];
    recordar();
    pintarFavorita();
    pintar();
  });
  $('compartir').addEventListener('click', compartir);
  $('editar').addEventListener('click', () => {
    const { id } = actual;
    cerrar();
    alEditar(id);
  });
  $('borrar').addEventListener('click', () => { $('seguro').hidden = false; $('borrar-no').focus(); });
  $('borrar-no').addEventListener('click', () => { $('seguro').hidden = true; $('borrar').focus(); });
  $('borrar-si').addEventListener('click', borrar);
  $('ver-fotos').addEventListener('scroll', contarFotos, { passive: true });
}
