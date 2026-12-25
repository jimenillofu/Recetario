/** Dirección del servicio de Google que guarda las recetas. No es secreta: sin la clave no devuelve nada. */
export const SERVICIO = 'https://script.google.com/macros/s/AKfycbxQZpd5dE_s8b2Pga9KpuYhM9Mj9mBURte-pPCQAEPGCp1yduMtYMFXhNuJeIbZ8nhz/exec';

/** Tipos de receta y el icono de cada uno (img/iconos.svg). */
export const TIPOS = {
  'Platos de cuchara': 'tipo-cuchara',
  'Carne y pescado': 'tipo-carne',
  'Verduras y huerta': 'tipo-verdura',
  'Dulces y postres': 'tipo-dulce',
  'Salsas y conservas': 'tipo-salsa',
  'Pan y masas': 'tipo-pan',
  'Bebidas': 'tipo-bebida',
  'Otras': 'tipo-otra',
};

/** Nombre breve para los botones de la portada; los que no están ya son cortos. */
export const BREVES = {
  'Platos de cuchara': 'Cuchara',
  'Verduras y huerta': 'Verduras',
  'Dulces y postres': 'Dulces',
  'Salsas y conservas': 'Salsas',
  'Pan y masas': 'Pan',
};

/** Letras que caben en letra de cuaderno: un texto más largo cansa. */
export const A_MANO = 280;

/** Fotos que admite el servicio de Google mientras no diga otra cosa (la versión antigua no lo dice). */
export const MAX_FOTOS = 6;
export const MAX_FOTOS_COMENTARIO = 4;
