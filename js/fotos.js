/**
 * Fotos. Cada una se identifica como "grande.mini" (dos archivos de Drive).
 * Se piden por tandas, solo cuando van a verse, y se guardan en el dispositivo.
 */
import * as api from './api.js';

const DEPOSITO = 'recetario-fotos';
const TANDA_MINI = 3; // peticiones cortas y a la vez: Google prepara las fotos de una en una
const urls = new Map(); // clave → promesa de URL
const listas = new Map(); // clave → URL que ya se puede poner sin esperar
let cola = [];
let reloj = 0;

const clave = (foto, mini) => `${mini ? 'mini' : 'grande'}/${foto}`;
const direccion = (k) => new URL(`fotos-guardadas/${k}`, document.baseURI).href;

async function delDispositivo(k) {
  try {
    const r = await (await caches.open(DEPOSITO)).match(direccion(k));
    return r ? await r.blob() : null;
  } catch {
    return null;
  }
}

async function alDispositivo(k, blob) {
  try {
    await (await caches.open(DEPOSITO)).put(direccion(k), new Response(blob));
  } catch {
    // Sin espacio o sin permiso: se volverá a pedir la próxima vez.
  }
}

function aBlob(base64, tipo) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: /^image\/[a-z+.-]+$/.test(tipo) ? tipo : 'image/jpeg' });
}

async function vaciarCola() {
  reloj = 0;
  const pendientes = cola;
  cola = [];
  const minis = pendientes.filter((p) => p.mini);
  const grupos = pendientes.filter((p) => !p.mini).map((p) => [p]); // cada foto grande, por su cuenta
  for (let i = 0; i < minis.length; i += TANDA_MINI) grupos.push(minis.slice(i, i + TANDA_MINI));
  for (const grupo of grupos) {
    api.verFotos(grupo.map(({ foto, mini }) => ({ foto, mini }))).then(
      (datos) => grupo.forEach((p, j) => (datos[j] ? p.si(aBlob(datos[j].base64, datos[j].tipo)) : p.no(new Error('Sin foto')))),
      (e) => grupo.forEach((p) => p.no(e)),
    );
  }
}

const delServicio = (foto, mini) => new Promise((si, no) => {
  cola.push({ foto, mini, si, no });
  reloj ||= setTimeout(vaciarCola, 50);
});

/** Devuelve una URL que sirve para un <img>. */
export function urlDe(foto, mini = false) {
  const k = clave(foto, mini);
  if (!urls.has(k)) {
    const promesa = (async () => {
      let blob = await delDispositivo(k);
      if (!blob) {
        blob = await delServicio(foto, mini);
        await alDispositivo(k, blob);
      }
      const url = URL.createObjectURL(blob);
      listas.set(k, url);
      return url;
    })();
    promesa.catch(() => urls.delete(k)); // si falla, se podrá reintentar
    urls.set(k, promesa);
  }
  return urls.get(k);
}

/** Pone la foto cuando ya está lista para pintarse: ni hueco en blanco ni foto a trozos. La primera entra poco a poco. */
export async function mostrar(img, url, vale = () => true) {
  const previa = new Image();
  previa.src = url;
  await previa.decode().catch(() => {});
  if (!vale()) return;
  const primera = !img.hasAttribute('src');
  img.src = url;
  img.hidden = false;
  if (primera && !matchMedia('(prefers-reduced-motion: reduce)').matches) img.animate({ opacity: [0, 1] }, { duration: 300, easing: 'ease-out' });
}

const vigia = new IntersectionObserver((entradas) => {
  for (const { isIntersecting, target } of entradas) {
    if (!isIntersecting) continue;
    vigia.unobserve(target);
    const { foto, mini } = target.dataset;
    if (mini !== '1') {
      // Mientras llega la grande se ve la pequeña, que casi siempre está ya en el dispositivo.
      urlDe(foto, true).then((u) => mostrar(target, u, () => !target.hasAttribute('src')), () => {});
    }
    urlDe(foto, mini === '1').then(
      (u) => mostrar(target, u),
      () => { target.alt = 'No se pudo cargar la foto'; target.classList.add('fallida'); },
    );
  }
}, { rootMargin: '300px' });

/** Imagen que se carga sola al acercarse a la pantalla. Si ya se ha visto antes, sale puesta. */
export function imagen(foto, { mini = false, alt = '' } = {}) {
  const img = document.createElement('img');
  img.alt = alt;
  img.decoding = 'sync'; // con "async", al cambiar la pequeña por la grande hay un parpadeo
  img.dataset.foto = foto;
  img.dataset.mini = mini ? '1' : '0';
  const puesta = listas.get(clave(foto, mini));
  const provisional = puesta ?? listas.get(clave(foto, true));
  if (provisional) img.src = provisional;
  if (!puesta) vigia.observe(img);
  return img;
}

/** Reduce la foto antes de subirla; de paso se pierden los datos ocultos (lugar, móvil…). */
async function reducir(archivo, lado) {
  const mapa = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const k = Math.min(1, lado / Math.max(mapa.width, mapa.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(mapa.width * k));
  lienzo.height = Math.max(1, Math.round(mapa.height * k));
  const x = lienzo.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, lienzo.width, lienzo.height);
  x.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
  mapa.close();
  return new Promise((si, no) => {
    lienzo.toBlob((b) => (b ? si(b) : no(new Error('Imagen no válida'))), 'image/jpeg', 0.82);
  });
}

const aBase64 = (blob) => new Promise((si, no) => {
  const lector = new FileReader();
  lector.onload = () => si(lector.result.split(',')[1]);
  lector.onerror = no;
  lector.readAsDataURL(blob);
});

export async function preparar(archivo) {
  return { grande: await reducir(archivo, 1600), mini: await reducir(archivo, 560) };
}

export async function subir({ grande, mini }) {
  const foto = await api.subirFoto(await aBase64(grande), await aBase64(mini));
  await alDispositivo(clave(foto, false), grande);
  await alDispositivo(clave(foto, true), mini);
  return foto;
}

export async function comoArchivo(foto, nombre) {
  const blob = await (await fetch(await urlDe(foto))).blob();
  return new File([blob], nombre.replace(/[\\/:*?"<>|]/g, ' '), { type: blob.type || 'image/jpeg' });
}

export async function comoDatos(foto) {
  const blob = await (await fetch(await urlDe(foto))).blob();
  return `data:${blob.type || 'image/jpeg'};base64,${await aBase64(blob)}`;
}
