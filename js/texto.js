/** Funciones de texto sin dependencias del navegador (se prueban en tests/unidad.test.js). */

export const lineas = (texto) => String(texto ?? '').split('\n').map((x) => x.trim()).filter(Boolean);

/** Quita la numeración que la gente escribe a mano: "1. Cocer" → "Cocer". */
export const sinNumero = (paso) => paso.replace(/^\d+\s*[.)-]+\s+/, '');

/** Minúsculas y sin acentos, para buscar. */
export const llano = (texto) => String(texto ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const fechaLocal = (d = new Date()) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

export const escapar = (texto) =>
  String(texto ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function filtrar(recetas, { texto = '', tipo = '', quien = '' }) {
  const palabras = llano(texto).split(/\s+/).filter(Boolean);
  return recetas.filter((r) => {
    if (tipo && r.cat !== tipo) return false;
    if (quien && r.quien !== quien) return false;
    const todo = llano([r.titulo, r.quien, r.ing, r.hist].join(' '));
    return palabras.every((p) => todo.includes(p));
  });
}

export const nombres = (recetas) =>
  [...new Set(recetas.map((r) => r.quien).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

export const porTitulo = (recetas) => [...recetas].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));

export function comoTexto(r) {
  const ing = lineas(r.ing);
  const pasos = lineas(r.pas).map(sinNumero);
  return [
    r.titulo + (r.quien ? ` (de ${r.quien})` : ''),
    r.hist,
    ing.length && `Ingredientes:\n${ing.map((x) => `- ${x}`).join('\n')}`,
    pasos.length && `Cómo se hace:\n${pasos.map((x, i) => `${i + 1}. ${x}`).join('\n')}`,
  ].filter(Boolean).join('\n\n');
}

/** Tabla con punto y coma, que es lo que espera Excel en español. */
export function comoTabla(recetas) {
  const celda = (x) => {
    let t = String(x ?? '');
    if (/^[=+@\-\t]/.test(t)) t = `'${t}`; // que ninguna celda se lea como fórmula
    return `"${t.replaceAll('"', '""')}"`;
  };
  const filas = [
    ['Receta', 'De quién', 'Tipo', 'Ingredientes', 'Cómo se hace', 'Historia o truco', 'Número de fotos', 'Fecha'],
    ...porTitulo(recetas).map((r) => [r.titulo, r.quien, r.cat, r.ing, r.pas, r.hist, r.fotos.length, r.creada]),
  ];
  return `\ufeff${filas.map((f) => f.map(celda).join(';')).join('\r\n')}`;
}
