/** Dictar en vez de escribir. Usa el reconocimiento de voz del navegador; si no lo tiene, se explica la alternativa. */
import { crear, icono } from './dom.js';
import { unirDictado } from './texto.js';

const Reconocedor = window.SpeechRecognition ?? window.webkitSpeechRecognition;

const FALLOS = {
  'not-allowed': 'El navegador no tiene permiso para usar el micrófono. Actívalo en los ajustes de la página.',
  'service-not-allowed': 'Este navegador no deja dictar. Usa el micrófono del teclado.',
  'audio-capture': 'No se encuentra el micrófono.',
  network: 'Para dictar hace falta conexión.',
};

let parar = null; // para el dictado que esté en marcha

/** Se llama al guardar o cerrar: lo dictado hasta ese momento ya está escrito en el campo. */
export function pararDictado() { parar?.(); }

/** Añade un botón de dictado bajo el campo. Con porLineas, cada pausa empieza una línea nueva. */
export function ponerDictado(campo, { texto, ayuda, porLineas = false }) {
  const etiqueta = crear('span', { textContent: texto });
  const boton = crear('button', { type: 'button', className: 'dictar' }, icono('micro'), etiqueta);
  const aviso = crear('p', { role: 'status', className: 'suave' });
  const caja = crear('div', { className: 'dictable' });
  const rotulo = campo.closest('label');
  rotulo.replaceWith(caja);
  caja.append(rotulo, boton, aviso);

  function terminar(mensaje = '') {
    parar = null;
    boton.classList.remove('escuchando');
    etiqueta.textContent = texto;
    aviso.textContent = mensaje;
  }

  function empezar() {
    pararDictado();
    let voz;
    let vivo = true;
    let fallo = '';
    const acabar = (mensaje) => {
      if (!vivo) return;
      vivo = false;
      campo.removeEventListener('input', alEscribir);
      voz.abort();
      terminar(mensaje);
    };
    const alEscribir = () => acabar(); // si corrige a mano, se deja de escuchar
    campo.addEventListener('input', alEscribir);
    parar = () => acabar();

    // Una frase por escucha: el modo continuo repite palabras en Android.
    const escuchar = () => {
      const antes = campo.value;
      let dicho = '';
      voz = new Reconocedor();
      voz.lang = 'es-ES';
      voz.interimResults = true;
      voz.onresult = (e) => {
        if (!vivo) return;
        dicho = [...e.results].map((r) => r[0].transcript).join(' ');
        campo.value = unirDictado(antes, dicho, porLineas).slice(0, campo.maxLength > 0 ? campo.maxLength : undefined);
        campo.scrollTop = campo.scrollHeight;
      };
      voz.onerror = (e) => { fallo = FALLOS[e.error] ?? ''; };
      voz.onend = () => {
        if (!vivo) return;
        if (fallo || !dicho.trim()) acabar(fallo || 'He dejado de escuchar. Pulsa otra vez para seguir.');
        else escuchar();
      };
      try {
        voz.start();
      } catch {
        acabar('No se pudo usar el micrófono. Prueba otra vez.');
      }
    };

    boton.classList.add('escuchando');
    etiqueta.textContent = 'Parar de dictar';
    aviso.textContent = ayuda;
    escuchar();
  }

  if (!Reconocedor) {
    boton.addEventListener('click', () => {
      aviso.textContent = 'Este navegador no deja dictar desde aquí. Usa el micrófono del teclado, o abre el recetario en Chrome.';
      campo.focus();
    });
    return;
  }
  boton.addEventListener('click', () => (boton.classList.contains('escuchando') ? pararDictado() : empezar()));
  campo.closest('dialog')?.addEventListener('close', pararDictado);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pararDictado(); });
}
