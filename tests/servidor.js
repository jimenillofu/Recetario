/** Servidor de archivos mínimo para desarrollar y probar: node tests/servidor.js [puerto] */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const puerto = Number(process.argv[2] ?? 8080);

createServer(async (peticion, respuesta) => {
  const ruta = normalize(decodeURIComponent(new URL(peticion.url, 'http://x').pathname));
  try {
    const archivo = join(RAIZ, ruta.endsWith('/') ? `${ruta}index.html` : ruta);
    respuesta.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(await readFile(archivo));
  } catch {
    respuesta.writeHead(404).end('No existe');
  }
}).listen(puerto, '127.0.0.1', () => console.log(`http://localhost:${puerto}`));
