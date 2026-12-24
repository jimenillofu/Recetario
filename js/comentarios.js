/** Comentarios de una receta: leer, escribir (con fotos) y borrar. */
import * as api from './api.js';
import { MAX_FOTOS_COMENTARIO } from './config.js';
import { pararDictado, ponerDictado } from './dictado.js';
import { $, crear } from './dom.js';
import { estado, recordar } from './estado.js';
import { imagen } from './fotos.js';
import { crearSelector } from './selector.js';
import { verFoto } from './visor.js';
import { fechaLarga, fechaLocal, idNuevo } from './texto.js';

let receta = null;
let selector;
let nuevoId = null; // se mantiene al reintentar, para no enviarlo dos veces
let alCambiar = () => {};

/** Cambia los comentarios de una receta en la lista, aunque ya no sea la que se ve. */
function cambiar(id, como) {
  estado.recetas = estado.recetas.map((r) => (r.id === id ? { ...r, comentarios: como(r.comentarios ?? []) } : r));
  recordar();
  alCambiar();
  if (receta?.id !== id) return;
  receta = estado.recetas.find((r) => r.id === id) ?? receta;
  pintar();
}

function foto(f, i, c) {
  const de = `el comentario de ${c.quien || 'la familia'}`;
  const boton = crear('button', { type: 'button' }, imagen(f, { mini: true, alt: `Foto ${i + 1} de ${de}` }));
  boton.addEventListener('click', () => verFoto(c.fotos, i, de));
  return boton;
}

function comentario(c) {
  const borrar = crear('button', { type: 'button', className: 'discreto', textContent: 'Borrar', ariaLabel: `Borrar el comentario de ${c.quien || 'la familia'}` });
  const si = crear('button', { type: 'button', className: 'principal', textContent: 'Sí, borrar' });
  const no = crear('button', { type: 'button', textContent: 'No, dejarlo' });
  const seguro = crear('div', { className: 'seguro', hidden: true },
    crear('b', { textContent: '¿Borrar este comentario?' }), crear('div', { className: 'fila' }, si, no));
  borrar.addEventListener('click', () => { seguro.hidden = false; no.focus(); });
  no.addEventListener('click', () => { seguro.hidden = true; borrar.focus(); });
  si.addEventListener('click', async () => {
    const { id } = receta;
    si.disabled = true;
    try {
      await api.borrarComentario(c.id);
      cambiar(id, (l) => l.filter((x) => x.id !== c.id));
      $('com-estado').textContent = 'Comentario borrado.';
    } catch {
      si.disabled = false;
      $('com-estado').textContent = 'No se pudo borrar el comentario. Revisa la conexión y prueba otra vez.';
    }
  });
  return crear('li', {},
    crear('p', { className: 'firma' }, crear('b', { textContent: c.quien || 'Alguien de la familia' }), crear('span', { className: 'suave', textContent: fechaLarga(c.fecha) }), borrar),
    c.texto ? crear('p', { className: 'dicho', textContent: c.texto }) : null,
    c.fotos.length ? crear('div', { className: 'fotos-comentario' }, ...c.fotos.map((f, i) => foto(f, i, c))) : null,
    seguro);
}

function pintar() {
  const lista = receta.comentarios ?? [];
  $('com-vacio').hidden = lista.length > 0;
  $('com-lista').replaceChildren(...lista.map(comentario));
}

function escribir(si) {
  $('com-form').hidden = !si;
  $('com-botones').hidden = si;
}

function vaciar() {
  pararDictado();
  nuevoId = null;
  $('com-texto').value = '';
  $('com-error').textContent = '';
  selector.poner([]);
  escribir(false);
}

/** Se llama al abrir una receta. Lo que se estaba escribiendo se conserva si es la misma. */
export function abrirComentarios(r) {
  const otra = receta?.id !== r.id;
  receta = r;
  $('ver-com').hidden = !estado.comentarios;
  $('com-estado').textContent = '';
  if (otra) vaciar();
  pintar();
}

async function enviar(evento) {
  evento.preventDefault();
  if ($('com-enviar').disabled) return;
  pararDictado();
  const { id } = receta;
  const texto = $('com-texto').value.trim();
  const { fotos } = selector;
  if (!texto && !fotos.length) {
    $('com-error').textContent = 'Escribe algo o añade una foto.';
    $('com-texto').focus();
    return;
  }
  if (selector.sinSubir) {
    $('com-error').textContent = 'Hay fotos sin subir: pulsa Reintentar o quítalas.';
    return;
  }
  nuevoId ??= idNuevo('c');
  const nuevo = { id: nuevoId, quien: $('com-quien').value.trim(), texto, fotos, fecha: fechaLocal() };
  $('com-error').textContent = '';
  $('com-enviar').disabled = true;
  $('com-enviar').textContent = 'Enviando…';
  selector.bloquear(true);
  try {
    await api.comentar({ ...nuevo, receta: id });
    estado.yo = nuevo.quien;
    cambiar(id, (l) => [...l.filter((x) => x.id !== nuevo.id), nuevo]);
    if (receta.id === id) {
      vaciar();
      $('com-estado').textContent = 'Comentario enviado.';
      $('com-nuevo').focus();
    }
  } catch {
    if (receta.id === id) $('com-error').textContent = 'No se pudo enviar. Revisa la conexión y prueba otra vez: lo que has escrito sigue aquí.';
  } finally {
    $('com-enviar').disabled = false;
    $('com-enviar').textContent = 'Enviar comentario';
    selector.bloquear(false);
  }
}

export function iniciarComentarios({ cambiado }) {
  alCambiar = cambiado;
  selector = crearSelector($('com-fotos'), {
    max: () => estado.maxFotos || MAX_FOTOS_COMENTARIO,
    alSubir: (hechas, total) => {
      $('com-enviar').disabled = total > 0;
      $('com-enviar').textContent = total ? `Subiendo fotos: ${hechas} de ${total}…` : 'Enviar comentario';
    },
  });
  ponerDictado($('com-texto'), { texto: 'Dictar el comentario', ayuda: 'Te escucho.' });
  $('com-nuevo').addEventListener('click', () => {
    if (!$('com-quien').value) $('com-quien').value = estado.yo;
    $('com-estado').textContent = '';
    escribir(true);
    $('com-texto').focus();
  });
  $('com-hecha').addEventListener('click', () => {
    $('com-nuevo').click();
    $('com-texto').value ||= '¡La he hecho! ';
  });
  $('com-cancelar').addEventListener('click', () => { vaciar(); $('com-nuevo').focus(); });
  $('com-form').addEventListener('submit', enviar);
}
