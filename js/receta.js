/** Ventana de una receta: leer, cocinar, compartir y borrar. Los comentarios van en comentarios.js. */
import * as api from './api.js';
import { abrirCapa } from './capas.js';
import { abrirComentarios } from './comentarios.js';
import { TIPOS } from './config.js';
import { estado, recordar } from './estado.js';
import { comoTexto, lineas, sinNumero } from './texto.js';
import { $, copiarTexto, crear, icono, nota } from './dom.js';
import { comoArchivo, imagen } from './fotos.js';
import { pintar } from './lista.js';
import { verFoto } from './visor.js';

const TIRA_DESDE = 4; // con menos fotos basta con pasar el dedo
const FOTOS_AL_COMPARTIR = 5;
let actual = null;
let pantalla = null; // bloqueo que mantiene la pantalla encendida
let alturas = {}; // por dónde iba cada lista al cocinar
let alEditar = () => {};

const ruta = (id) => `${location.pathname}#receta=${id}`;

/** La dirección se limpia ya mismo; el evento "close" llega un poco más tarde. */
function cerrar() {
  history.replaceState(history.state, '', location.pathname);
  $('ver').close();
}

const tarea = (texto) => crear('li', {}, crear('label', {}, crear('input', { type: 'checkbox' }), crear('span', { textContent: texto })));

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
  const ico = TIPOS[r.cat] ?? 'tipo-otra';
  $('ver-icono').replaceChildren(icono(ico));
  $('ver-tipo').replaceChildren(icono(ico), r.cat || 'Otras');
  $('ver-titulo').textContent = r.titulo;
  $('ver-quien').textContent = r.quien ? `Receta de ${r.quien}` : '';
  ponerFotos(r);
  $('ver-historia').hidden = !r.hist;
  $('ver-historia').querySelector('p').textContent = r.hist;

  const ing = lineas(r.ing);
  $('ver-ing').hidden = $('ir-ing').hidden = !ing.length;
  $('ver-ing').querySelector('ul').replaceChildren(...ing.map(tarea));
  const pasos = lineas(r.pas);
  $('ver-pas').hidden = $('ir-pas').hidden = !pasos.length;
  $('ver-pas').querySelector('ol').replaceChildren(...pasos.map((x) => tarea(sinNumero(x))));
  $('a-pasos').hidden = !pasos.length;
  $('ver-columnas').classList.toggle('doble', Boolean(ing.length && pasos.length));
  $('cocinar').hidden = !ing.length && !pasos.length;
  pintarFavorita();

  abrirComentarios(r);
  $('seguro').hidden = true;
  $('ver-mensaje').textContent = mensaje;
  abrirCapa($('ver'), ruta(id));
  $('ver').scrollTop = 0;
  contarFotos();
  return true;
}

async function encender(si) {
  try {
    if (si) pantalla = await navigator.wakeLock.request('screen');
    else await pantalla?.release();
  } catch {
    // El navegador no lo permite: queda la letra grande.
  }
  if (!si) pantalla = null;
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
  if ($('ver').classList.contains('cocinando') === si) return;
  $('ver').classList.toggle('cocinando', si);
  $('cocina-barra').hidden = !si;
  delete $('ver').dataset.lista;
  alturas = {};
  if (si) verLista($('ver-ing').hidden ? 'pas' : 'ing');
  else $('ver').scrollTop = 0;
  encender(si);
  if (si) $('cocina-fin').focus({ preventScroll: true });
}

const espera = (ms) => new Promise((si) => { setTimeout(si, ms, []); });

async function compartir() {
  const r = actual;
  const texto = `${comoTexto(r)}\n\nEn el recetario: ${location.origin}${ruta(r.id)}`;
  if (navigator.share) {
    const datos = { title: r.titulo, text: texto };
    try {
      // El permiso para compartir caduca a los pocos segundos: si las fotos tardan, van solo las letras.
      const archivos = await Promise.race([
        Promise.all(r.fotos.slice(0, FOTOS_AL_COMPARTIR).map((f, i) => comoArchivo(f, `${r.titulo} ${i + 1}.jpg`))).catch(() => []),
        espera(3000),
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
    if (location.hash) history.replaceState(history.state, '', location.pathname);
  });
  $('ver-cerrar').addEventListener('click', cerrar);
  $('cocinar').addEventListener('click', () => cocinar(true));
  $('cocina-fin').addEventListener('click', () => { cocinar(false); $('cocinar').focus(); });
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
  document.addEventListener('visibilitychange', () => {
    // El sistema suelta el bloqueo al salir de la página: se vuelve a pedir al regresar.
    if (!document.hidden && $('ver').classList.contains('cocinando')) encender(true);
  });
}
