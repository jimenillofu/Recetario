/** Botones para hacer o elegir fotos, con sus miniaturas. Lo usan las recetas y los comentarios. */
import { crear, icono } from './dom.js';
import { imagen, preparar, subir } from './fotos.js';

/**
 * caja: elemento donde se pinta. alOcupar(si): avisa mientras se suben fotos.
 * Devuelve { fotos, poner(lista), bloquear(si) }.
 */
export function crearSelector(caja, { max, alOcupar = () => {} }) {
  let fotos = [];
  let bloqueado = false;
  let turno = 0; // cambia al poner otra lista: una subida antigua ya no se añade

  const entrada = (texto, ico, propiedades, clase = '') => {
    const input = crear('input', { type: 'file', accept: 'image/*', ...propiedades });
    input.addEventListener('change', anadir);
    return crear('label', { className: `boton archivo ${clase}` }, icono(ico), texto, input);
  };
  // En Android la galería no ofrece la cámara: "capture" la abre directamente.
  const botones = crear('div', { className: 'fila' },
    entrada('Hacer foto', 'foto', { capture: 'environment' }, 'camara'),
    entrada('Elegir fotos', 'galeria', { multiple: true }));
  const aviso = crear('p', { role: 'status' });
  const miniaturas = crear('div', { className: 'miniaturas' });
  caja.replaceChildren(botones, aviso, miniaturas);

  function pintar() {
    miniaturas.replaceChildren(...fotos.map((f, i) => {
      const quitar = crear('button', { type: 'button', textContent: 'Quitar', ariaLabel: `Quitar foto ${i + 1}` });
      quitar.addEventListener('click', () => {
        if (bloqueado) return;
        fotos.splice(i, 1);
        pintar();
      });
      return crear('div', {}, imagen(f, { mini: true, alt: `Foto ${i + 1}` }), quitar);
    }));
    botones.hidden = fotos.length >= max;
  }

  function bloquear(si) {
    bloqueado = si;
    for (const i of botones.querySelectorAll('input')) i.disabled = si;
  }

  async function anadir({ target }) {
    const elegidas = [...target.files];
    target.value = '';
    if (!elegidas.length || bloqueado) return;
    const archivos = elegidas.slice(0, max - fotos.length);
    const mio = turno;
    let fallo = elegidas.length > archivos.length ? `Caben ${max} fotos como mucho: las demás no se han añadido.` : '';
    bloquear(true);
    alOcupar(true);
    for (const [i, archivo] of archivos.entries()) {
      aviso.textContent = archivos.length > 1 ? `Subiendo foto ${i + 1} de ${archivos.length}…` : 'Subiendo la foto…';
      let lista;
      try {
        lista = await preparar(archivo);
      } catch {
        fallo = 'Una foto no se pudo leer. Prueba con otra en formato JPG o PNG.';
        continue;
      }
      try {
        const foto = await subir(lista);
        if (mio !== turno) return;
        fotos.push(foto);
        pintar();
        miniaturas.lastElementChild.scrollIntoView({ block: 'nearest' });
      } catch {
        fallo = 'No se pudo subir la foto. Revisa la conexión y prueba otra vez.';
      }
      if (mio !== turno) return;
    }
    aviso.textContent = fallo;
    bloquear(false);
    alOcupar(false);
  }

  return {
    get fotos() { return [...fotos]; },
    poner(lista) {
      turno++;
      fotos = [...lista];
      aviso.textContent = '';
      bloquear(false);
      alOcupar(false);
      pintar();
    },
    bloquear,
  };
}
