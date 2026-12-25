/** Lo que recuerda este dispositivo: la clave y la última lista, para abrir rápido y sin conexión. */
const LUGAR = 'recetario';

const leer = () => {
  try {
    return JSON.parse(localStorage.getItem(LUGAR)) ?? {};
  } catch {
    return {};
  }
};

const guardado = leer();

export const estado = {
  clave: typeof guardado.clave === 'string' ? guardado.clave : '',
  recetas: Array.isArray(guardado.recetas) ? guardado.recetas : [],
  portada: typeof guardado.portada === 'string' ? guardado.portada : '',
  comentarios: guardado.comentarios === true, // el servicio de Google ya sabe guardarlos
  maxFotos: Number(guardado.maxFotos) || 0, // 0: el servicio no lo dice
  favoritas: Array.isArray(guardado.favoritas) ? guardado.favoritas : [], // solo en este dispositivo
  yo: typeof guardado.yo === 'string' ? guardado.yo : '', // nombre con el que comenta
};

export function recordar() {
  try {
    localStorage.setItem(LUGAR, JSON.stringify(estado));
  } catch {
    // Sin almacenamiento (modo privado): la página funciona igual, solo no recuerda.
  }
}

export async function olvidar() {
  Object.assign(estado, { clave: '', recetas: [], portada: '' });
  try {
    localStorage.removeItem(LUGAR);
    for (const x of ['borradores', 'marcas', 'avisos']) localStorage.removeItem(`recetario-${x}`);
    await caches.delete('recetario-fotos');
  } catch {
    // Nada que borrar.
  }
}
