/** Formulario para subir o cambiar una receta. */
import * as api from './api.js';
import { MAX_FOTOS, TIPOS } from './config.js';
import { estado, recordar } from './estado.js';
import { fechaLocal } from './texto.js';
import { $, crear } from './dom.js';
import { imagen, preparar, subir } from './fotos.js';
import { pintar, quitarFiltros } from './lista.js';

const CAMPOS = ['titulo', 'quien', 'cat', 'ing', 'pas', 'hist'];
let id = null; // null si es nueva
let fotos = [];
let ocupado = false;
let borrador = null; // receta nueva a medias, por si se cierra sin querer
let nuevoId = null; // se mantiene al reintentar, para no guardar dos veces
let alGuardar = () => {};

const leer = () => Object.fromEntries(CAMPOS.map((c) => [c, $(c).value.trim()]));

function pintarFotos() {
  $('miniaturas').replaceChildren(...fotos.map((f, i) => {
    const quitar = crear('button', { type: 'button', textContent: 'Quitar', ariaLabel: `Quitar foto ${i + 1}` });
    quitar.addEventListener('click', () => {
      if (ocupado) return;
      fotos.splice(i, 1);
      pintarFotos();
    });
    return crear('div', {}, imagen(f, { mini: true, alt: `Foto ${i + 1}` }), quitar);
  }));
  $('soltar').hidden = fotos.length >= MAX_FOTOS;
}

export function abrirFormulario(cual = null) {
  id = cual;
  const r = id ? estado.recetas.find((x) => x.id === id) : borrador;
  for (const c of CAMPOS) $(c).value = r?.[c] ?? '';
  if (!$('cat').value) $('cat').value = id ? 'Otras' : Object.keys(TIPOS)[0];
  fotos = [...(r?.fotos ?? [])];
  $('form-titulo').textContent = id ? 'Editar receta' : 'Nueva receta';
  $('form-error').textContent = '';
  $('fotos-estado').textContent = '';
  pintarFotos();
  $('formulario').showModal();
  $('formulario').scrollTop = 0;
}

function ocupar(si) {
  ocupado = si;
  $('guardar').disabled = si;
}

async function anadirFotos(evento) {
  const archivos = [...evento.target.files].slice(0, MAX_FOTOS - fotos.length);
  evento.target.value = '';
  if (!archivos.length || ocupado) return;
  ocupar(true);
  let fallo = '';
  for (const [i, archivo] of archivos.entries()) {
    $('fotos-estado').textContent = `Subiendo foto ${i + 1} de ${archivos.length}…`;
    let lista;
    try {
      lista = await preparar(archivo);
    } catch {
      fallo = 'Una foto no se pudo leer. Prueba con otra en formato JPG o PNG.';
      continue;
    }
    try {
      fotos.push(await subir(lista));
      pintarFotos();
    } catch {
      fallo = 'No se pudo subir la foto. Revisa la conexión y prueba otra vez.';
    }
  }
  $('fotos-estado').textContent = fallo;
  ocupar(false);
}

async function enviar(evento) {
  evento.preventDefault();
  if (ocupado) return;
  const campos = leer();
  const falta = !campos.titulo ? 'Falta el nombre de la receta.'
    : !fotos.length && !campos.ing && !campos.pas ? 'Añade una foto, los ingredientes o los pasos.' : '';
  $('form-error').textContent = falta;
  if (falta) {
    if (!campos.titulo) $('titulo').focus();
    return;
  }
  const anterior = estado.recetas.find((x) => x.id === id);
  nuevoId ??= `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const receta = { ...campos, id: id ?? nuevoId, fotos: [...fotos], creada: anterior?.creada ?? fechaLocal() };
  const etiqueta = $('guardar').querySelector('span');
  ocupar(true);
  etiqueta.textContent = 'Guardando…';
  try {
    await api.guardar(receta);
    estado.recetas = anterior
      ? estado.recetas.map((x) => (x.id === receta.id ? receta : x))
      : [receta, ...estado.recetas];
    recordar();
    if (!id) {
      nuevoId = null;
      for (const c of CAMPOS) $(c).value = '';
      fotos = [];
      quitarFiltros();
    }
    $('formulario').close();
    pintar();
    alGuardar(receta.id);
  } catch {
    $('form-error').textContent = 'No se pudo guardar. Revisa la conexión y prueba otra vez: lo que has escrito sigue aquí.';
  } finally {
    ocupar(false);
    etiqueta.textContent = 'Guardar receta';
  }
}

export function iniciarFormulario({ guardada }) {
  alGuardar = guardada;
  $('cat').append(...Object.keys(TIPOS).map((t) => crear('option', { value: t, textContent: t })));
  $('nueva').addEventListener('click', () => abrirFormulario());
  $('fotos').addEventListener('change', anadirFotos);
  $('form').addEventListener('submit', enviar);
  $('form-cerrar').addEventListener('click', () => { if (!ocupado) $('formulario').close(); });
  $('formulario').addEventListener('cancel', (e) => { if (ocupado && e.target === $('formulario')) e.preventDefault(); });
  $('formulario').addEventListener('close', () => { if (!id) borrador = { ...leer(), fotos: [...fotos] }; });
}
