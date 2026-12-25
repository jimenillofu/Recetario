export const $ = (id) => document.getElementById(id);

/** Crea un elemento. El texto entra siempre como texto, nunca como HTML. */
export function crear(etiqueta, propiedades = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(propiedades)) {
    if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...hijos.filter((h) => h !== null && h !== undefined));
  return e;
}

export function icono(nombre) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'ico');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(NS, 'use');
  use.setAttribute('href', `img/iconos.svg#${nombre}`);
  svg.append(use);
  return svg;
}

/** El grabado de un tipo de receta sobre su color, como un azulejo. */
export const azulejo = (tipo, clase = '') => crear('span', { className: `azulejo ${tipo} ${clase}`.trim() }, icono(tipo));

let reloj;
/** Mensaje breve en la parte de abajo. */
export function nota(texto) {
  const n = $('nota');
  // Una ventana modal tapa el resto de la página: la nota va dentro de la que esté abierta.
  (document.querySelector('dialog[open]') ?? document.body).append(n);
  n.textContent = texto;
  n.hidden = false;
  clearTimeout(reloj);
  reloj = setTimeout(() => { n.hidden = true; }, 5000);
}

export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

export function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = crear('a', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
