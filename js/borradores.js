/** Lo que se está escribiendo y aún no se ha guardado, por receta ("nueva" para una nueva). */
const LUGAR = 'recetario-borradores';

const leer = () => {
  try {
    return JSON.parse(localStorage.getItem(LUGAR)) ?? {};
  } catch {
    return {};
  }
};

const escribir = (todo) => {
  try {
    localStorage.setItem(LUGAR, JSON.stringify(todo));
  } catch {
    // Sin almacenamiento no hay borradores, pero todo lo demás funciona.
  }
};

export const borradorDe = (cual) => leer()[cual] ?? null;
export const guardarBorrador = (cual, datos) => escribir({ ...leer(), [cual]: datos });
export function quitarBorrador(cual) {
  const todo = leer();
  delete todo[cual];
  escribir(todo);
}
