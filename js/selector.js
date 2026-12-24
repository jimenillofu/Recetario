/** Botones para hacer o elegir fotos, con sus miniaturas. Lo usan las recetas y los comentarios. */
import { crear, icono } from './dom.js';
import { imagen, preparar, subir } from './fotos.js';

const A_LA_VEZ = 3; // subidas simultáneas

/**
 * caja: elemento donde se pinta. max(): fotos que caben. alOcupar(si): avisa mientras se suben fotos.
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
    botones.hidden = fotos.length >= max();
  }

  function bloquear(si) {
    bloqueado = si;
    for (const i of botones.querySelectorAll('input')) i.disabled = si;
  }

  async function anadir({ target }) {
    const elegidas = [...target.files];
    target.value = '';
    if (!elegidas.length || bloqueado) return;
    const archivos = elegidas.slice(0, max() - fotos.length);
    const mio = turno;
    const antes = [...fotos];
    const nuevas = []; // cada una en su sitio, aunque otra acabe antes
    let hechas = 0;
    let siguiente = 0;
    let fallo = elegidas.length > archivos.length ? `Caben ${max()} fotos como mucho: las demás no se han añadido.` : '';
    const contar = () => {
      aviso.textContent = archivos.length > 1 ? `Subiendo fotos: ${hechas} de ${archivos.length}…` : 'Subiendo la foto…';
    };
    const trabajador = async () => {
      while (siguiente < archivos.length && mio === turno) {
        const i = siguiente++;
        let lista;
        try {
          lista = await preparar(archivos[i]);
        } catch {
          fallo = 'Alguna foto no se pudo leer. Prueba con otra en formato JPG o PNG.';
        }
        try {
          if (lista) nuevas[i] = await subir(lista);
        } catch {
          fallo = 'Alguna foto no se pudo subir. Revisa la conexión y vuelve a elegirla.';
        }
        if (mio !== turno) return;
        hechas++;
        contar();
        fotos = [...antes, ...nuevas.filter(Boolean)];
        pintar();
      }
    };
    bloquear(true);
    alOcupar(true);
    contar();
    await Promise.all(Array.from({ length: A_LA_VEZ }, trabajador));
    if (mio !== turno) return;
    miniaturas.lastElementChild?.scrollIntoView({ block: 'nearest' });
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
