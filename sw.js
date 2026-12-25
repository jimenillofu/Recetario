/* Permite abrir el recetario sin conexión.
   Primero la red, para que cada cambio publicado se vea enseguida; si falla, la copia guardada.
   La letra y los adornos, al revés: primero la copia, para que la página no cambie de letra ni de fondo
   al abrirse, y se renuevan por detrás para la próxima vez. */
const DEPOSITO = 'recetario-pagina';
const ADORNOS = /\/(fonts\/|img\/(?!iconos\.svg))/; // los iconos no: van con la página que los usa
const PAGINA = [
  './', 'css/estilos.css', 'manifest.webmanifest', 'img/iconos.svg', 'img/icono.svg',
  'img/papel.png', 'img/tela.png', 'img/parra.svg', 'img/adorno.svg', 'img/cerco.svg', 'img/gotas.svg',
  'fonts/alegreya-sans-latin-400-normal.woff2', 'fonts/alegreya-sans-latin-700-normal.woff2', 'fonts/alegreya-latin-800-normal.woff2', 'fonts/playwrite-es-latin-400-normal.woff2',
  ...['app', 'api', 'avisos', 'borradores', 'cantidades', 'capas', 'comentarios', 'config', 'copia', 'dictado', 'dom', 'estado', 'formulario', 'fotos', 'inicio', 'lista', 'marcas', 'pantalla', 'papel', 'receta', 'selector', 'teclado', 'texto', 'visor'].map((m) => `js/${m}.js`),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(DEPOSITO).then((c) => c.addAll(PAGINA.map((p) => new Request(p, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const deposito = await caches.open(DEPOSITO);
    const traer = async () => {
      // GitHub deja reutilizar cada archivo 10 minutos; "no-cache" pregunta siempre si hay uno nuevo.
      const r = await fetch(request.url, { cache: 'no-cache' });
      // Se guarda sin "?v=…", para tener una sola copia de cada archivo: la última.
      if (r.ok) e.waitUntil(deposito.put(request.url.split(/[?#]/)[0], r.clone()));
      return r;
    };
    const guardado = () => deposito.match(request, { ignoreSearch: true });
    if (ADORNOS.test(new URL(request.url).pathname)) {
      const copia = await guardado();
      if (copia) {
        e.waitUntil(traer().catch(() => {}));
        return copia;
      }
    }
    try {
      return await traer();
    } catch {
      return (await guardado()) ?? Response.error();
    }
  })());
});
