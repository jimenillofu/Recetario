/** Ventanas y botón "atrás" del móvil: atrás cierra la ventana de encima en vez de salir de la página. */
const pila = []; // ventanas abiertas { dialogo, direccion }, la última es la de encima
let volviendo = false; // history.back() pedido por nosotros

const marca = { capa: true };
const antes = new Map(); // ventana → función que atiende "atrás" y devuelve si ya ha hecho algo

/** Para que "atrás" salga primero de lo que hay dentro de una ventana, sin cerrarla. */
export function alVolver(dialogo, atender) {
  antes.set(dialogo, atender);
  // En Android, "atrás" llega como "cancel", igual que la tecla Escape.
  dialogo.addEventListener('cancel', (e) => { if (e.target === dialogo && atender()) e.preventDefault(); });
}

/** Abre una ventana. direccion: la que se ve mientras está abierta. */
export function abrirCapa(dialogo, direccion = location.pathname) {
  if (!history.state?.capa) {
    history.replaceState(null, '', location.pathname);
    history.pushState(marca, '', direccion);
  } else {
    history.replaceState(marca, '', direccion);
  }
  const abierta = pila.find((c) => c.dialogo === dialogo);
  if (abierta) abierta.direccion = direccion;
  if (dialogo.open) return;
  if (!abierta) pila.push({ dialogo, direccion });
  dialogo.showModal();
}

export function iniciarCapas() {
  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('close', () => {
      const i = pila.findIndex((c) => c.dialogo === d);
      if (i >= 0 && !d.open) pila.splice(i, 1);
      // Se espera un instante: a menudo se cierra una para abrir otra.
      setTimeout(() => {
        if (pila.length || !history.state?.capa || volviendo) return;
        volviendo = true;
        history.back();
      });
    });
  }
  addEventListener('popstate', () => {
    const encima = pila.at(-1);
    if (volviendo) {
      volviendo = false;
      if (encima) history.pushState(marca, '', encima.direccion); // se abrió otra mientras tanto
      return;
    }
    if (!encima || history.state?.capa) return;
    if (encima.dialogo.dataset.ocupada || antes.get(encima.dialogo)?.()) {
      history.pushState(marca, '', encima.direccion);
      return;
    }
    pila.pop();
    encima.dialogo.close();
    if (pila.length) history.pushState(marca, '', pila.at(-1).direccion);
  });
}
