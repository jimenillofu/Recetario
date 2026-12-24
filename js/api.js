import { SERVICIO } from './config.js';
import { estado } from './estado.js';

/** codigo: CLAVE (no vale), DATOS (no válidos), RED (sin conexión o tarda) o SERVIDOR. */
export class ErrorServicio extends Error {
  constructor(codigo) {
    super(codigo);
    this.codigo = codigo;
  }
}

async function llamar(accion, datos = {}, espera = 60_000) {
  let respuesta;
  try {
    const r = await fetch(SERVICIO, {
      method: 'POST',
      // text/plain evita la consulta previa (preflight), que Apps Script no responde.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ accion, clave: estado.clave, datos }),
      credentials: 'omit',
      signal: AbortSignal.timeout(espera),
    });
    if (!r.ok) throw new Error(String(r.status));
    respuesta = await r.json();
  } catch {
    throw new ErrorServicio('RED');
  }
  if (!respuesta.ok) throw new ErrorServicio(respuesta.error ?? 'SERVIDOR');
  return respuesta.datos;
}

export const listar = () => llamar('listar');
export const guardar = (receta) => llamar('guardar', receta, 180_000);
export const borrar = (id) => llamar('borrar', { id });
export const comentar = (comentario) => llamar('comentar', comentario, 180_000);
export const borrarComentario = (id) => llamar('borrarComentario', { id });
export const verFotos = (fotos) => llamar('verFotos', { fotos });
export const subirFoto = (grande, mini) => llamar('subirFoto', { grande, mini }, 120_000);
export const cambiarPortada = (foto) => llamar('cambiarPortada', { foto });
