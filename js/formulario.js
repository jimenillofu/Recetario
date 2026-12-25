/** Formulario para subir o cambiar una receta. */
import * as api from './api.js';
import { borradorDe, guardarBorrador, quitarBorrador } from './borradores.js';
import { abrirCapa } from './capas.js';
import { MAX_FOTOS, TIPOS } from './config.js';
import { estado, recordar } from './estado.js';
import { fechaLocal, idNuevo } from './texto.js';
import { pararDictado, ponerDictado } from './dictado.js';
import { $, crear, icono } from './dom.js';
import { pintar, quitarFiltros } from './lista.js';
import { crearSelector } from './selector.js';

const CAMPOS = ['titulo', 'quien', 'cat', 'ing', 'pas', 'hist'];
let id = null; // null si es nueva
let selector;
let ocupado = false;
let original = ''; // lo que había al abrir, para saber si hay cambios
let abierto = false;
let reloj = 0;
let nuevoId = null; // se mantiene al reintentar, para no guardar dos veces
let alGuardar = () => {};

const leer = () => Object.fromEntries(CAMPOS.map((c) => [c, $(c).value.trim()]));
const todo = () => ({ ...leer(), fotos: selector.fotos });
const cual = () => id ?? 'nueva';

const pintarTipo = () => {
  const ico = TIPOS[$('cat').value] ?? 'tipo-todas';
  $('cat-icono').className = `azulejo ${ico}`;
  $('cat-icono').replaceChildren(icono(ico));
};

function poner(r) {
  for (const c of CAMPOS) $(c).value = r?.[c] ?? '';
  pintarTipo();
  selector.poner(r?.fotos ?? []);
}

function recordarBorrador() {
  clearTimeout(reloj);
  if (!abierto) return;
  const datos = todo();
  if (JSON.stringify(datos) === original) quitarBorrador(cual());
  else guardarBorrador(cual(), datos);
}

function errores({ titulo = '', contenido = '', envio = '' } = {}) {
  $('titulo-error').textContent = titulo;
  $('titulo').setAttribute('aria-invalid', String(Boolean(titulo)));
  $('fotos-error').textContent = contenido;
  $('form-error').textContent = envio;
}

export function abrirFormulario(queReceta = null) {
  abierto = false; // mientras se rellena no se guarda nada
  id = queReceta;
  poner(id ? estado.recetas.find((x) => x.id === id) : null);
  original = JSON.stringify(todo());
  const borrador = borradorDe(cual());
  if (borrador) poner(borrador);
  $('form-borrador').hidden = !borrador;
  $('descartar').textContent = id ? 'Descartar los cambios' : 'Empezar de cero';
  $('form-titulo').textContent = id ? 'Cambiar la receta' : 'Nueva receta';
  errores();
  abierto = true;
  abrirCapa($('formulario'));
  $('formulario').scrollTop = 0;
}

function ocupar(si) {
  ocupado = si;
  selector.bloquear(si);
  $('guardar').disabled = si;
  if (si) $('formulario').dataset.ocupada = '1';
  else delete $('formulario').dataset.ocupada;
}

const rotulo = (texto) => { $('guardar').querySelector('span').textContent = texto; };

function alSubir(hechas, total) {
  $('guardar').disabled = total > 0;
  rotulo(total ? (total > 1 ? `Subiendo fotos: ${hechas} de ${total}…` : 'Subiendo la foto…') : 'Guardar receta');
}

function revisar(campos, fotos) {
  const e = {};
  if (!campos.titulo) e.titulo = 'Ponle un nombre a la receta.';
  if (selector.sinSubir) e.contenido = 'Hay fotos sin subir: pulsa Reintentar o quítalas.';
  else if (!fotos.length && !campos.ing && !campos.pas) e.contenido = 'Añade una foto, o escribe los ingredientes o los pasos.';
  errores(e);
  if (e.titulo) $('titulo').focus({ preventScroll: true });
  const donde = e.contenido ? 'fotos-error' : e.titulo ? 'titulo-error' : null;
  if (donde) $(donde).scrollIntoView({ block: 'center' });
  return !donde;
}

async function enviar(evento) {
  evento.preventDefault();
  if (ocupado) return;
  pararDictado();
  const campos = leer();
  const { fotos } = selector;
  if (!revisar(campos, fotos)) return;
  campos.cat ||= 'Otras';
  const anterior = estado.recetas.find((x) => x.id === id);
  nuevoId ??= idNuevo('r');
  const receta = { ...campos, id: id ?? nuevoId, fotos, creada: anterior?.creada ?? fechaLocal() };
  ocupar(true);
  rotulo('Guardando…');
  try {
    await api.guardar(receta);
    const completa = { ...receta, comentarios: anterior?.comentarios ?? [] };
    estado.recetas = anterior
      ? estado.recetas.map((x) => (x.id === receta.id ? completa : x))
      : [completa, ...estado.recetas];
    recordar();
    if (!id) {
      nuevoId = null;
      quitarFiltros();
    }
    abierto = false;
    clearTimeout(reloj);
    quitarBorrador(cual());
    $('formulario').close();
    pintar();
    alGuardar(receta.id);
  } catch {
    errores({ envio: 'No se pudo guardar. Revisa la conexión y prueba otra vez: lo que has escrito sigue aquí.' });
  } finally {
    ocupar(false);
    rotulo('Guardar receta');
  }
}

export function iniciarFormulario({ guardada }) {
  alGuardar = guardada;
  $('cat').append(crear('option', { value: '', textContent: 'Elige un tipo' }), ...Object.keys(TIPOS).map((t) => crear('option', { value: t, textContent: t })));
  selector = crearSelector($('fotos'), { max: () => estado.maxFotos || MAX_FOTOS, alSubir, alCambiar: recordarBorrador });
  ponerDictado($('ing'), { texto: 'Dictar los ingredientes', ayuda: 'Te escucho. Di un ingrediente, haz una pausa y di el siguiente.', porLineas: true });
  ponerDictado($('pas'), { texto: 'Dictar los pasos', ayuda: 'Te escucho. Di un paso, haz una pausa y di el siguiente.', porLineas: true });
  ponerDictado($('hist'), { texto: 'Dictar la historia', ayuda: 'Te escucho. Cuéntala con calma.' });
  $('nueva').addEventListener('click', () => abrirFormulario());
  $('form').addEventListener('submit', enviar);
  $('form').addEventListener('input', () => {
    clearTimeout(reloj);
    reloj = setTimeout(recordarBorrador, 500);
  });
  $('cat').addEventListener('change', pintarTipo);
  $('titulo').addEventListener('input', () => errores());
  $('descartar').addEventListener('click', () => {
    quitarBorrador(cual());
    abrirFormulario(id);
  });
  $('form-cerrar').addEventListener('click', () => { if (!ocupado) $('formulario').close(); });
  $('formulario').addEventListener('cancel', (e) => { if (ocupado && e.target === $('formulario')) e.preventDefault(); });
  $('formulario').addEventListener('close', () => {
    if ($('formulario').open) return;
    recordarBorrador();
    abierto = false;
  });
  // Al abrir la cámara, Android puede cerrar la página: se guarda antes.
  document.addEventListener('visibilitychange', () => { if (document.hidden) recordarBorrador(); });
}
