import { expect, test } from '@playwright/test';
import { crearGoogle } from './google-falso.js';

const FOTO = new URL('../img/icono-512.png', import.meta.url).pathname;
let google;
let errores;

test.beforeEach(async ({ context, page }) => {
  google = crearGoogle();
  errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) errores.push(m.text()); });
  await context.route('https://script.google.com/**', (r) => r.fulfill({
    status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: google.atender(r.request().postData()),
  }));
});
test.afterEach(() => expect(errores).toEqual([]));

const invitar = (page) => page.goto(`/#clave=${google.clave}`);

async function subir(page, nombre, conFoto = false) {
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByLabel('Nombre de la receta').fill(nombre);
  await page.getByLabel('¿De quién es?').fill('Abuela');
  await page.getByLabel('Ingredientes').fill('Patatas\nChorizo');
  await page.getByLabel('Cómo se hace').fill('1. Cascar\n2. Cocer');
  if (conFoto) {
    await page.getByLabel('Añadir fotos').setInputFiles(FOTO);
    await expect(page.getByAltText('Foto 1')).toHaveAttribute('src', /^blob:/);
  }
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByText('Receta guardada.')).toBeVisible();
}

test('la clave: mala, buena y recordada', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Clave de la familia').fill('mala');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('Esa clave no es')).toBeVisible();
  await page.getByLabel('Clave de la familia').fill(google.clave.toUpperCase());
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('La mesa está puesta')).toBeVisible();
  await page.reload();
  await expect(page.getByText('La mesa está puesta')).toBeVisible();
});

test('la invitación entra sola y esconde la clave', async ({ page }) => {
  await invitar(page);
  await expect(page.getByText('La mesa está puesta')).toBeVisible();
  expect(page.url()).not.toContain(google.clave);
  await expect(page.getByRole('link', { name: 'Enviar por WhatsApp' })).toHaveAttribute('href', new RegExp(google.clave));
});

test('subir con foto, buscar, editar, cocinar y borrar', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Patatas <b>a la riojana</b>', true);
  await expect(page.getByAltText(/^Foto 1 de/)).toHaveAttribute('src', /^blob:/);
  await page.getByRole('button', { name: /Modo cocina/ }).click();
  await expect(page.locator('#ver')).toHaveClass(/cocinando/);
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Nombre de la receta').fill('Patatas');
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByRole('heading', { name: 'Patatas', level: 2 })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar' }).click();

  await page.getByLabel('Buscar receta').fill('chorizo');
  await expect(page.getByText('1 receta', { exact: true })).toBeVisible();
  await page.getByLabel('Buscar receta').fill('bacalao');
  await expect(page.getByText('No hay recetas con esa búsqueda')).toBeVisible();
  await page.getByLabel('Buscar receta').fill('');
  await page.getByRole('button', { name: 'Bebidas' }).click();
  await expect(page.locator('#lista li')).toHaveCount(0);
  await page.getByRole('button', { name: 'Todas' }).click();

  await page.locator('#lista button').click();
  await page.getByRole('button', { name: 'Borrar' }).click();
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(page.getByText('La mesa está puesta')).toBeVisible();
});

test('una receta a medias no se pierde al cerrar', async ({ page }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByLabel('Nombre de la receta').fill('A medias');
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await expect(page.getByLabel('Nombre de la receta')).toHaveValue('A medias');
});

test('portada y copias', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones', true);
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await page.getByLabel('Cambiar foto').setInputFiles(FOTO);
  await expect(page.locator('#portada')).toHaveClass(/con-foto/);
  for (const [boton, nombre] of [['Libro con fotos', /\.html$/], ['Tabla para Excel', /\.csv$/]]) {
    const descarga = page.waitForEvent('download');
    await page.getByRole('button', { name: boton }).click();
    expect((await descarga).suggestedFilename()).toMatch(nombre);
  }
  await expect(page.getByText('faltan')).toHaveCount(0);
});

test('sin conexión se ve lo último', async ({ page, context }) => {
  await invitar(page);
  await subir(page, 'Caparrones');
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.unroute('https://script.google.com/**');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Caparrones' })).toBeVisible();
  await expect(page.getByText('Sin conexión')).toBeVisible();
});

test('nada se sale de la pantalla', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones con todos sus sacramentos');
  await page.getByRole('button', { name: 'Cerrar' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
