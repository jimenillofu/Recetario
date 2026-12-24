/** Botones para hacer o elegir fotos, con sus miniaturas. Lo usan las recetas y los comentarios. */
import { crear, icono } from './dom.js';
import { imagen, preparar, subir } from './fotos.js';

const A_LA_VEZ = 3; // subidas simultáneas

/**
 * caja: elemento donde se pinta. max(): fotos que caben.
 * alSubir(hechas, total): avisa mientras se suben; total 0 cuando no queda ninguna.
 * alCambiar(): la lista de fotos ya subidas ha cambiado.
 */
export function crearSelector(caja, { max, alSubir = () => {}, alCambiar = () => {} }) {
  let piezas = []; // { foto, archivo, estado: 'espera' | 'subiendo' | 'lista' | 'fallo', nodo… }
  let bloqueado = false;
  let activos = 0;
  let tanda = 0; // fotos de la subida en marcha

  const entrada = (texto, ico, propiedades, clase = '') => {
    const input = crear('input', { type: 'file', accept: 'image/*', ...propiedades });
    input.addEventListener('change', anadir);
    return crear('label', { className: `boton archivo ${clase}` }, icono(ico), texto, input);
  };
  // En Android la galería no ofrece la cámara: "capture" la abre directamente.
  const botones = crear('div', { className: 'fila botones-foto' },
    entrada('Hacer foto', 'foto', { capture: 'environment' }, 'camara'),
    entrada('Elegir fotos', 'galeria', { multiple: true }));
  const aviso = crear('p', { role: 'status' });
  const miniaturas = crear('div', { className: 'miniaturas' });
  caja.replaceChildren(botones, aviso, miniaturas);

  const TEXTOS = { espera: 'En espera…', subiendo: 'Subiendo…', lista: '', fallo: 'No se ha subido' };

  function estadoDe(p, estado) {
    p.estado = estado;
    p.texto.textContent = TEXTOS[estado];
    p.reintentar.hidden = estado !== 'fallo' || p.ilegible;
    p.nodo.classList.toggle('pendiente', estado === 'espera' || estado === 'subiendo');
    p.nodo.classList.toggle('fallo', estado === 'fallo');
  }

  function pieza(datos) {
    const p = { ...datos };
    p.img = p.foto ? imagen(p.foto, { mini: true }) : crear('img');
    p.texto = crear('span', { className: 'estado-foto' });
    p.quitar = crear('button', { type: 'button', textContent: 'Quitar' });
    p.reintentar = crear('button', { type: 'button', textContent: 'Reintentar' });
    p.nodo = crear('div', {}, crear('div', { className: 'hueco' }, p.img, p.texto), p.reintentar, p.quitar);
    p.quitar.addEventListener('click', () => {
      if (bloqueado) return;
      piezas = piezas.filter((x) => x !== p);
      pintar();
      avisar();
      alCambiar();
    });
    p.reintentar.addEventListener('click', () => { estadoDe(p, 'espera'); tanda++; trabajar(); });
    estadoDe(p, p.foto ? 'lista' : 'espera');
    return p;
  }

  function pintar() {
    piezas.forEach((p, i) => {
      p.img.alt = `Foto ${i + 1}`;
      p.quitar.ariaLabel = `Quitar foto ${i + 1}`;
      p.reintentar.ariaLabel = `Reintentar foto ${i + 1}`;
    });
    miniaturas.replaceChildren(...piezas.map((p) => p.nodo));
    botones.hidden = piezas.length >= max();
  }

  function avisar() {
    const faltan = piezas.filter((p) => p.estado === 'espera' || p.estado === 'subiendo').length;
    if (!faltan) tanda = 0;
    alSubir(Math.max(0, tanda - faltan), tanda);
  }

  async function subirUna(p) {
    estadoDe(p, 'subiendo');
    try {
      if (!p.lista) {
        try {
          p.lista = await preparar(p.archivo);
        } catch (e) {
          p.ilegible = true;
          throw e;
        }
        p.archivo = null;
        p.img.src = URL.createObjectURL(p.lista.mini);
      }
      p.foto = await subir(p.lista);
      p.lista = null;
      estadoDe(p, 'lista');
      if (piezas.includes(p)) alCambiar();
    } catch {
      estadoDe(p, 'fallo');
      aviso.textContent = p.ilegible
        ? 'Alguna foto no se pudo leer. Quítala y prueba con otra en formato JPG o PNG.'
        : 'Alguna foto no se ha subido. Revisa la conexión y pulsa Reintentar.';
    }
  }

  function trabajar() {
    avisar();
    while (activos < A_LA_VEZ) {
      const p = piezas.find((x) => x.estado === 'espera');
      if (!p) return;
      activos++;
      subirUna(p).then(() => { activos--; trabajar(); });
    }
  }

  function anadir({ target }) {
    const elegidas = [...target.files];
    target.value = '';
    if (!elegidas.length || bloqueado) return;
    const caben = elegidas.slice(0, max() - piezas.length);
    aviso.textContent = elegidas.length > caben.length ? `Caben ${max()} fotos como mucho: las demás no se han añadido.` : '';
    piezas.push(...caben.map((archivo) => pieza({ archivo })));
    tanda += caben.length;
    pintar();
    miniaturas.lastElementChild?.scrollIntoView({ block: 'nearest' });
    trabajar();
  }

  function bloquear(si) {
    bloqueado = si;
    for (const i of botones.querySelectorAll('input')) i.disabled = si;
  }

  return {
    get fotos() { return piezas.filter((p) => p.foto).map((p) => p.foto); },
    get sinSubir() { return piezas.some((p) => !p.foto); },
    poner(lista) {
      piezas = lista.map((foto) => pieza({ foto }));
      aviso.textContent = '';
      bloquear(false);
      pintar();
      avisar();
    },
    bloquear,
  };
}
