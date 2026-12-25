/** Mantiene la pantalla encendida mientras haya algún motivo: se está cocinando o hay un aviso en marcha. */
const motivos = new Set();
let bloqueo = null;
let pidiendo = false;

async function ajustar() {
  if (pidiendo) return;
  pidiendo = true;
  try {
    if (motivos.size && !document.hidden && (!bloqueo || bloqueo.released)) bloqueo = await navigator.wakeLock.request('screen');
    if (!motivos.size && bloqueo) {
      await bloqueo.release();
      bloqueo = null;
    }
  } catch {
    // El navegador no lo permite: queda la letra grande.
  }
  pidiendo = false;
  if (!motivos.size && bloqueo) ajustar(); // cambió mientras se pedía
}

export function encendida(motivo, si) {
  if (si === motivos.has(motivo)) return;
  if (si) motivos.add(motivo);
  else motivos.delete(motivo);
  ajustar();
}

// El sistema suelta el bloqueo al salir de la página: se vuelve a pedir al regresar.
document.addEventListener('visibilitychange', ajustar);
