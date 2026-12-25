/** Lo tachado de cada receta y si se hace el doble o la mitad, para seguir donde se estaba aunque se cierre la página. */
const LUGAR = 'recetario-marcas';
const DURAN = 12 * 3600_000; // otro día se empieza de nuevo

const leer = () => {
  try {
    const todo = JSON.parse(localStorage.getItem(LUGAR)) ?? {};
    return Object.fromEntries(Object.entries(todo).filter(([, m]) => Date.now() - m.cuando < DURAN));
  } catch {
    return {};
  }
};

export function marcasDe(id) {
  const m = leer()[id];
  return { hechas: Array.isArray(m?.hechas) ? m.hechas : [], veces: [0.5, 2].includes(m?.veces) ? m.veces : 1 };
}

export function guardarMarcas(id, { hechas, veces }) {
  const todo = leer();
  if (hechas.length || veces !== 1) todo[id] = { hechas, veces, cuando: Date.now() };
  else delete todo[id];
  try {
    localStorage.setItem(LUGAR, JSON.stringify(todo));
  } catch {
    // Sin almacenamiento solo se recuerdan mientras la receta está abierta.
  }
}
