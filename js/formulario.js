/** Formulario para subir o cambiar una receta. */
import * as api from './api.js';
import { MAX_FOTOS, TIPOS } from './config.js';
import { estado, recordar } from './estado.js';
import { fechaLocal, idNuevo } from './texto.js';
import { pararDictado, ponerDictado } from './dictado.js';
import { $, crear } from './dom.js';
import { pintar, quitarFiltros } from './lista.js';
import { crearSelector } from './selector.js';

const CAMPOS = ['titulo', 'quien', 'cat', 'ing', 'pas', 'hist'];
let id = null; // null si es nueva
let selector;
let ocupado = false;
let borrador = null; // receta nueva a medias, por si se cierra sin querer
let nuevoId = null; // se mantiene al reintentar, para no guardar dos veces
let alGuardar = () => {};

const leer = () => Object.fromEntries(CAMPOS.map((c) => [c, $(c).value.trim()]));

export function abrirFormulario(cual = null) {
  id = cual;
  const r = id ? estado.recetas.find((x) => x.id === id) : borrador;
  for (const c of CAMPOS) $(c).value = r?.[c] ?? '';
  if (!$('cat').value) $('cat').value = id ? 'Otras' : Object.keys(TIPOS)[0];
  selector.poner(r?.fotos ?? []);
  $('form-titulo').textContent = id ? 'Editar receta' : 'Nueva receta';
  $('form-error').textContent = '';
  $('formulario').showModal();
  $('formulario').scrollTop = 0;
}

function ocupar(si) {
  ocupado = si;
  $('guardar').disabled = si;
}

async function enviar(evento) {
  evento.preventDefault();
  if (ocupado) return;
  pararDictado();
  const campos = leer();
  const { fotos } = selector;
  const falta = !campos.titulo ? 'Falta el nombre de la receta.'
    : !fotos.length && !campos.ing && !campos.pas ? 'Añade una foto, los ingredientes o los pasos.' : '';
  $('form-error').textContent = falta;
  if (falta) {
    if (!campos.titulo) $('titulo').focus();
    return;
  }
  const anterior = estado.recetas.find((x) => x.id === id);
  nuevoId ??= idNuevo('r');
  const receta = { ...campos, id: id ?? nuevoId, fotos, creada: anterior?.creada ?? fechaLocal() };
  const etiqueta = $('guardar').querySelector('span');
  ocupar(true);
  selector.bloquear(true);
  etiqueta.textContent = 'Guardando…';
  try {
    await api.guardar(receta);
    const completa = { ...receta, comentarios: anterior?.comentarios ?? [] };
    estado.recetas = anterior
      ? estado.recetas.map((x) => (x.id === receta.id ? completa : x))
      : [completa, ...estado.recetas];
    recordar();
    if (!id) {
      nuevoId = null;
      for (const c of CAMPOS) $(c).value = '';
      selector.poner([]);
      quitarFiltros();
    }
    $('formulario').close();
    pintar();
    alGuardar(receta.id);
  } catch {
    $('form-error').textContent = 'No se pudo guardar. Revisa la conexión y prueba otra vez: lo que has escrito sigue aquí.';
  } finally {
    ocupar(false);
    selector.bloquear(false);
    etiqueta.textContent = 'Guardar receta';
  }
}

export function iniciarFormulario({ guardada }) {
  alGuardar = guardada;
  $('cat').append(...Object.keys(TIPOS).map((t) => crear('option', { value: t, textContent: t })));
  ponerDictado($('ing'), { texto: 'Dictar los ingredientes', ayuda: 'Te escucho. Di un ingrediente, haz una pausa y di el siguiente.', porLineas: true });
  ponerDictado($('pas'), { texto: 'Dictar los pasos', ayuda: 'Te escucho. Di un paso, haz una pausa y di el siguiente.', porLineas: true });
  ponerDictado($('hist'), { texto: 'Dictar la historia', ayuda: 'Te escucho. Cuéntala con calma.' });
  $('nueva').addEventListener('click', () => abrirFormulario());
  selector = crearSelector($('fotos'), { max: () => estado.maxFotos || MAX_FOTOS, alOcupar: ocupar });
  $('form').addEventListener('submit', enviar);
  $('form-cerrar').addEventListener('click', () => { if (!ocupado) $('formulario').close(); });
  $('formulario').addEventListener('cancel', (e) => { if (ocupado && e.target === $('formulario')) e.preventDefault(); });
  $('formulario').addEventListener('close', () => { if (!id) borrador = { ...leer(), fotos: selector.fotos }; });
}
