import * as api from './api.js';
import { estado, olvidar, recordar } from './estado.js';
import { $, copiarTexto, nota } from './dom.js';
import { preparar, subir } from './fotos.js';
import { iniciarLista, pintar } from './lista.js';
import { abrirReceta, iniciarReceta } from './receta.js';
import { abrirFormulario, iniciarFormulario } from './formulario.js';
import { iniciarComentarios } from './comentarios.js';
import { abrirCapa, iniciarCapas } from './capas.js';
import { iniciarVisor } from './visor.js';
import { iniciarTeclado } from './teclado.js';
import { iniciarCopia } from './copia.js';
import { iniciarAvisos } from './avisos.js';
import { iniciarPapel } from './papel.js';

const REFRESCO = 30_000;
let ultima = 0;

const enlace = () => `${location.origin}${location.pathname}#clave=${encodeURIComponent(estado.clave)}`;

function mostrar(que) {
  $('puerta').hidden = que !== 'puerta';
  $('sala').hidden = que !== 'sala';
  $('abajo').hidden = que !== 'sala';
  $('invitar').hidden = que !== 'sala';
  $('reintentar').hidden = true;
  $('cargando').hidden = que !== 'cargando';
}

function pedirClave(mensaje = '') {
  mostrar('puerta');
  $('puerta-error').textContent = mensaje;
  $('clave').focus();
}

function pintarTodo() {
  mostrar('sala');
  $('whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`Nuestro recetario de la familia: ${enlace()}`)}`;
  pintar();
}

/** Trae la lista. Si no hay conexión, se queda con la última que se vio. */
async function actualizar() {
  ultima = Date.now();
  try {
    const { recetas, portada, comentarios = false, maxFotos = 0 } = await api.listar();
    Object.assign(estado, { recetas, portada, comentarios, maxFotos });
    recordar();
    $('aviso-red').hidden = true;
    pintarTodo();
    return true;
  } catch (e) {
    if (e.codigo === 'CLAVE') {
      const habia = estado.clave;
      await olvidar();
      pedirClave(habia ? 'Esa clave no es. Revísala y prueba otra vez.' : '');
    } else if (estado.recetas.length) {
      pintarTodo();
      $('aviso-red').textContent = 'Sin conexión: ves las recetas guardadas en este dispositivo.';
      $('aviso-red').hidden = false;
    } else {
      mostrar('cargando');
      $('cargando').textContent = 'No se pudo abrir el recetario. Revisa la conexión.';
      $('reintentar').hidden = false;
    }
    return false;
  }
}

async function entrar(evento) {
  evento.preventDefault();
  const boton = evento.submitter ?? $('puerta').querySelector('button');
  estado.clave = $('clave').value.trim().toLowerCase();
  if (!estado.clave) return;
  boton.disabled = true;
  boton.textContent = 'Entrando…';
  $('puerta-error').textContent = '';
  await actualizar();
  boton.disabled = false;
  boton.textContent = 'Entrar';
}

async function cambiarPortada(evento) {
  const [archivo] = evento.target.files;
  evento.target.value = '';
  if (!archivo) return;
  nota('Subiendo la foto…');
  try {
    const foto = await subir(await preparar(archivo));
    await api.cambiarPortada(foto);
    estado.portada = foto;
    recordar();
    pintar();
    $('familia').close();
    nota('Foto de portada cambiada.');
    scrollTo({ top: 0 });
  } catch {
    nota('No se pudo cambiar la foto. Prueba con otra o revisa la conexión.');
  }
}

/** La dirección puede traer la clave (invitación) o una receta. */
function leerDireccion() {
  const datos = new URLSearchParams(location.hash.slice(1));
  const clave = datos.get('clave');
  if (clave) {
    estado.clave = clave.trim().toLowerCase();
    history.replaceState(null, '', location.pathname); // que la clave no quede a la vista
  }
  return datos.get('receta');
}

async function arrancar() {
  iniciarLista({ abrir: abrirReceta });
  iniciarReceta({ editar: abrirFormulario });
  iniciarFormulario({ guardada: (id) => abrirReceta(id, 'Receta guardada.') });
  iniciarComentarios({ cambiado: pintar });
  iniciarCapas();
  iniciarVisor();
  iniciarTeclado();
  for (const b of ['invitar', 'mas-opciones']) $(b).addEventListener('click', () => { abrirCapa($('familia')); $('familia').scrollTop = 0; });
  $('familia-cerrar').addEventListener('click', () => $('familia').close());
  $('reintentar').addEventListener('click', () => { mostrar('cargando'); $('cargando').textContent = 'Abriendo el recetario…'; actualizar(); });
  iniciarCopia();
  iniciarAvisos();
  iniciarPapel();
  $('puerta').addEventListener('submit', entrar);
  $('portada-archivo').addEventListener('change', cambiarPortada);
  $('copiar-enlace').addEventListener('click', async () => {
    nota(await copiarTexto(enlace()) ? 'Enlace copiado.' : 'Este navegador no deja copiar. Usa el botón de WhatsApp.');
  });
  document.addEventListener('visibilitychange', () => {
    const libre = !document.querySelector('dialog[open]');
    if (!document.hidden && libre && !$('sala').hidden && Date.now() - ultima > REFRESCO) actualizar();
  });
  addEventListener('hashchange', () => {
    const antes = estado.clave;
    const receta = leerDireccion();
    if (estado.clave !== antes) actualizar();
    else if (receta && !document.querySelector('dialog[open]')) abrirReceta(receta);
  });

  const receta = leerDireccion();
  if (!receta && history.state) history.replaceState(null, ''); // se recargó con una ventana abierta
  if (!estado.clave) return pedirClave();
  if (estado.recetas.length) pintarTodo(); // lo último visto, al instante
  await actualizar();
  if (receta && !$('sala').hidden) abrirReceta(receta);
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
arrancar();
