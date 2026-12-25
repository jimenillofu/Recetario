/** Avisos de tiempo de los pasos: "Avisar en 35 minutos". Suenan con la página abierta. */
import { enTiempo, minutosDe } from './cantidades.js';
import { $, crear, icono, nota } from './dom.js';
import { encendida } from './pantalla.js';

const LUGAR = 'recetario-avisos';
const SUENA = 60_000; // después se calla, pero el mensaje sigue a la vista
const CADUCA = 2 * 3600_000;
let avisos = []; // { clave, titulo, paso, fin, sonado }
let reloj = 0;
let ultimoPitido = 0;
let audio = null;

function recordar() {
  try {
    localStorage.setItem(LUGAR, JSON.stringify(avisos));
  } catch {
    // Sin almacenamiento, el aviso dura lo que la página abierta.
  }
}

/** Los navegadores solo dejan sonar si antes se ha tocado la página. */
function prepararSonido() {
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  } catch {
    // Sin sonido queda el mensaje.
  }
}

function pitar() {
  ultimoPitido = Date.now();
  navigator.vibrate?.([400, 200, 400]);
  if (!audio) return;
  audio.resume().catch(() => {});
  for (const i of [0, 1, 2]) {
    const t = audio.currentTime + i * 0.35;
    const tono = audio.createOscillator();
    const volumen = audio.createGain();
    tono.frequency.value = 880;
    volumen.gain.setValueAtTime(0.0001, t);
    volumen.gain.exponentialRampToValueAtTime(0.6, t + 0.02);
    volumen.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    tono.connect(volumen).connect(audio.destination);
    tono.start(t);
    tono.stop(t + 0.3);
  }
}

function queda(a) {
  const s = Math.max(0, Math.ceil((a.fin - Date.now()) / 1000));
  const dos = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${dos(Math.floor(s / 60) % 60)}:${dos(s % 60)}` : `${Math.floor(s / 60)}:${dos(s % 60)}`;
}

function latir() {
  const ahora = Date.now();
  let suena = false;
  for (const a of avisos) {
    const fila = [...$('avisos').children].find((x) => x.dataset.clave === a.clave);
    if (ahora < a.fin) {
      fila.querySelector('b').textContent = queda(a);
      continue;
    }
    if (!a.sonado) {
      a.sonado = ahora;
      recordar();
      terminar(fila, a);
      // Con otra ventana encima, la lista de avisos no se ve.
      const encima = [...document.querySelectorAll('dialog[open]')].at(-1);
      if (encima && !encima.contains($('avisos'))) nota(`¡Tiempo! Paso ${a.paso}: ${a.titulo}.`);
    }
    if (ahora - a.sonado < SUENA) suena = true;
  }
  if (suena && ahora - ultimoPitido > 2500) pitar();
  if (avisos.every((a) => a.sonado && ahora - a.sonado >= SUENA)) {
    clearInterval(reloj);
    reloj = 0;
  }
  encendida('avisos', reloj !== 0);
}

function terminar(fila, a) {
  fila.classList.add('cumplido');
  fila.querySelector('[role="status"]').textContent = `¡Tiempo! Paso ${a.paso}: ${a.titulo}`;
  fila.querySelector('b').textContent = '';
  fila.querySelector('button').textContent = 'Vale';
}

function fila(a) {
  const quitar = crear('button', { type: 'button', textContent: 'Quitar' });
  quitar.addEventListener('click', () => {
    avisos = avisos.filter((x) => x !== a);
    cambiado();
  });
  const li = crear('li', {}, icono('reloj'),
    crear('span', { role: 'status', textContent: `Paso ${a.paso}: ${a.titulo}` }), crear('b', { textContent: queda(a) }), quitar);
  li.dataset.clave = a.clave;
  if (a.sonado) terminar(li, a);
  return li;
}

/** El botón de un paso no se ofrece mientras su aviso está en marcha. */
function pintarBotones() {
  for (const b of document.querySelectorAll('.avisar')) {
    const puesto = avisos.some((a) => a.clave === b.dataset.clave);
    b.disabled = puesto;
    b.lastChild.textContent = puesto ? 'Aviso puesto' : `Avisar en ${enTiempo(Number(b.dataset.minutos))}`;
  }
}

function cambiado() {
  recordar();
  $('avisos').replaceChildren(...avisos.map(fila));
  $('avisos').hidden = !avisos.length;
  pintarBotones();
  reloj ||= avisos.length ? setInterval(latir, 500) : 0;
  latir();
}

/** Botones para los tiempos que nombra un paso. */
export function botonesDe(receta, paso, texto) {
  return minutosDe(texto).map((minutos) => {
    const clave = `${receta.id}/${paso}/${minutos}`;
    const b = crear('button', { type: 'button', className: 'avisar' }, icono('reloj'), crear('span'));
    Object.assign(b.dataset, { clave, minutos });
    b.addEventListener('click', () => {
      prepararSonido();
      avisos.push({ clave, titulo: receta.titulo, paso, fin: Date.now() + minutos * 60_000, sonado: 0 });
      cambiado();
    });
    return b;
  });
}

/** La lista de avisos va en la receta abierta o, si no hay ninguna, encima de "Subir una receta". */
export function colocarAvisos() {
  if ($('ver').open) $('ver-pie').prepend($('avisos'));
  else $('abajo').prepend($('avisos'));
  pintarBotones();
}

export function iniciarAvisos() {
  try {
    avisos = (JSON.parse(localStorage.getItem(LUGAR)) ?? []).filter((a) => a.clave && Date.now() - a.fin < CADUCA && !a.sonado);
  } catch {
    avisos = [];
  }
  if (avisos.length) addEventListener('pointerdown', prepararSonido, { once: true });
  cambiado();
}
