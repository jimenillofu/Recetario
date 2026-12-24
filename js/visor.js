/** Fotos a pantalla completa: tocar para ampliar, arrastrar para moverse por la foto. */
import { abrirCapa } from './capas.js';
import { $ } from './dom.js';
import { imagen } from './fotos.js';

let fotos = [];
let cual = 0;
let nombre = '';

function ampliar(si, x = 0.5, y = 0.5) {
  const marco = $('visor-marco');
  marco.classList.toggle('ampliada', si);
  $('visor-zoom').querySelector('span').textContent = si ? 'Reducir' : 'Ampliar';
  if (si) marco.scrollTo((marco.scrollWidth - marco.clientWidth) * x, (marco.scrollHeight - marco.clientHeight) * y);
}

function poner(i) {
  cual = (i + fotos.length) % fotos.length;
  ampliar(false);
  $('visor-marco').replaceChildren(imagen(fotos[cual], { alt: `Foto ${cual + 1} de ${nombre}` }));
  $('visor-cuenta').textContent = fotos.length > 1 ? `${cual + 1} de ${fotos.length}` : '';
  $('visor-antes').hidden = $('visor-despues').hidden = fotos.length < 2;
}

export function verFoto(lista, i, titulo) {
  fotos = lista;
  nombre = titulo;
  abrirCapa($('visor'), location.href);
  poner(i);
}

export function iniciarVisor() {
  const marco = $('visor-marco');
  const ampliada = () => marco.classList.contains('ampliada');
  $('visor-cerrar').addEventListener('click', () => $('visor').close());
  $('visor-antes').addEventListener('click', () => poner(cual - 1));
  $('visor-despues').addEventListener('click', () => poner(cual + 1));
  $('visor-zoom').addEventListener('click', () => ampliar(!ampliada()));
  $('visor').addEventListener('keydown', (e) => {
    const hacia = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (hacia && !ampliada() && fotos.length > 1) poner(cual + hacia);
  });
  marco.addEventListener('click', (e) => {
    const r = marco.getBoundingClientRect();
    ampliar(!ampliada(), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  let inicio = null;
  marco.addEventListener('touchstart', (e) => { inicio = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  marco.addEventListener('touchend', (e) => {
    if (!inicio || ampliada() || fotos.length < 2) return;
    const dx = e.changedTouches[0].clientX - inicio.clientX;
    const dy = e.changedTouches[0].clientY - inicio.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) poner(cual + (dx < 0 ? 1 : -1));
  }, { passive: true });
}
