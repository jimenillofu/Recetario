/** Antes de pintar nada: si la última vez había foto de portada, se le guarda el sitio y la página no salta al llegar. */
try {
  document.documentElement.classList.toggle('con-foto', Boolean(JSON.parse(localStorage.getItem('recetario'))?.portada));
} catch {
  // Sin nada guardado: portada de tela.
}
