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
    await page.locator('#fotos').getByLabel('Elegir fotos').setInputFiles(FOTO);
    await expect(page.locator('#fotos').getByAltText('Foto 1')).toHaveAttribute('src', /^blob:/);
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
  await page.getByRole('button', { name: 'Invitar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Enviar por WhatsApp' })).toHaveAttribute('href', new RegExp(google.clave));
});

test('subir con foto, buscar, editar, cocinar y borrar', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Patatas <b>a la riojana</b>', true);
  await expect(page.getByAltText(/^Foto 1 de/)).toHaveAttribute('src', /^blob:/);
  await page.getByRole('button', { name: 'Empezar a cocinar' }).click();
  await expect(page.locator('#ver-pas')).toBeHidden(); // una sola lista a la vez
  await page.getByRole('button', { name: 'Ya lo tengo todo' }).click();
  await expect(page.locator('#ver-ing')).toBeHidden();
  await page.locator('#ver-pas').getByText('Cocer').click();
  await page.screenshot({ path: `test-results/pasos-${page.viewportSize().width}.png` });
  await expect(page.locator('#ver-pas').getByRole('checkbox', { name: 'Cocer' })).toBeChecked();
  await expect(page.locator('#ver-com')).toBeHidden();
  await page.getByRole('button', { name: 'Ingredientes', exact: true }).click();
  await expect(page.locator('#ver-ing')).toBeVisible();
  await page.screenshot({ path: `test-results/ing-${page.viewportSize().width}.png` });
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.locator('#ver-pas')).toBeVisible();
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Nombre de la receta').fill('Patatas');
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByRole('heading', { name: 'Patatas', level: 2 })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();

  await page.getByLabel('Buscar receta').fill('chorizo');
  await expect(page.getByText('1 receta', { exact: true })).toBeVisible();
  await page.getByLabel('Buscar receta').fill('bacalao');
  await expect(page.getByText('No hay recetas con esa búsqueda')).toBeVisible();
  await page.getByLabel('Buscar receta').fill('');
  await page.getByLabel('Buscar receta').fill('bacalao');
  await page.getByRole('button', { name: 'Ver todas las recetas' }).click();
  await expect(page.getByRole('button', { name: 'Bebidas' })).toBeHidden(); // sin recetas de ese tipo

  await page.locator('#lista button').click();
  await page.getByRole('button', { name: 'Borrar' }).click();
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(page.getByText('La mesa está puesta')).toBeVisible();
});

test('una receta a medias no se pierde al cerrar', async ({ page }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByLabel('Nombre de la receta').fill('A medias');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await expect(page.getByLabel('Nombre de la receta')).toHaveValue('A medias');
});

test('portada y copias', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones', true);
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('button', { name: 'Invitar', exact: true }).click();
  await page.getByLabel('Cambiar foto').setInputFiles(FOTO);
  await expect(page.locator('html')).toHaveClass(/con-foto/);
  await page.getByRole('button', { name: 'Invitar', exact: true }).click();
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
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.unroute('https://script.google.com/**');
  await context.setOffline(true);
  await page.waitForFunction(() => !history.state); // ya ha vuelto a la lista
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Caparrones' })).toBeVisible();
  await expect(page.getByText('Sin conexión')).toBeVisible();
});

test('nada se sale de la pantalla', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones con todos sus sacramentos');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('la cámara se abre directamente en el móvil', async ({ page, isMobile }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  const camara = page.locator('#fotos').getByLabel('Hacer foto');
  if (!isMobile) return expect(camara).toBeHidden();
  await expect(camara).toHaveAttribute('capture', 'environment');
  await camara.setInputFiles(FOTO);
  await expect(page.locator('#fotos').getByAltText('Foto 1')).toHaveAttribute('src', /^blob:/);
});

test('comentar con foto, ampliarla y borrar el comentario', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones');
  await page.getByRole('button', { name: 'Escribir una nota' }).click();
  await page.getByRole('button', { name: 'Enviar nota' }).click();
  await expect(page.getByText('Escribe algo o añade una foto.')).toBeVisible();
  await page.getByLabel('Tu nota').fill('Me salieron <b>buenísimos</b>');
  await page.getByLabel('Tu nombre').fill('Tía Ana');
  await page.locator('#com-fotos').getByLabel('Elegir fotos').setInputFiles(FOTO);
  await expect(page.locator('#com-fotos').getByAltText('Foto 1')).toHaveAttribute('src', /^blob:/);
  await page.getByRole('button', { name: 'Enviar nota' }).click();
  await expect(page.getByText('Nota enviada.')).toBeVisible();
  await expect(page.getByText('Me salieron <b>buenísimos</b>')).toBeVisible();
  await page.screenshot({ path: `test-results/comentario-${page.viewportSize().width}.png` });
  const foto = page.getByRole('button', { name: /Foto 1 de.*Tía Ana/ });
  await foto.click();
  await expect(page.locator('#visor')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#visor')).toBeHidden();
  await expect(page.locator('#ver')).toBeVisible();

  await page.reload();
  await expect(page.locator('#lista')).toContainText('1 nota'); // la receta se vuelve a abrir sola
  await expect(page.locator('#com-lista li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Escribir una nota' }).click();
  await expect(page.getByLabel('Tu nombre')).toHaveValue('Tía Ana');
  await page.locator('#com-form').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/escribir-${page.viewportSize().width}.png` });
  await page.getByRole('button', { name: 'Borrar la nota de Tía Ana' }).click();
  await page.locator('#com-lista').getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(page.getByText('Nota borrada.')).toBeVisible();
  await expect(page.locator('#com-lista li')).toHaveCount(0);
});

test('con el servicio antiguo no se ofrecen comentarios', async ({ page, context }) => {
  await context.route('https://script.google.com/**', async (r) => {
    const cuerpo = JSON.parse(google.atender(r.request().postData()));
    if (cuerpo.datos?.recetas) { delete cuerpo.datos.comentarios; cuerpo.datos.recetas.forEach((x) => { delete x.comentarios; }); }
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(cuerpo) });
  });
  await invitar(page);
  await subir(page, 'Caparrones');
  await expect(page.locator('#ver-com')).toBeHidden();
});

/** Reconocedor de mentira: cada escucha oye la siguiente frase y, cuando no quedan, silencio. */
const conVoz = (page, frases, error) => page.addInitScript(([f, err]) => {
  window.escuchas = 0;
  window.SpeechRecognition = class {
    start() {
      window.escuchas++;
      this.reloj = setTimeout(() => {
        if (err) this.onerror({ error: err });
        const frase = f.shift();
        if (frase) for (const t of [frase.split(' ')[0], frase]) this.onresult({ results: [[{ transcript: t }]] });
        this.reloj = setTimeout(() => this.onend(), 60);
      }, 60);
    }
    abort() { clearTimeout(this.reloj); }
  };
}, [frases, error]);

test('dictar ingredientes, uno por línea', async ({ page }) => {
  await conVoz(page, ['cuatro patatas', 'un chorizo']);
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByLabel('Nombre de la receta').fill('Dictada');
  await page.getByRole('button', { name: 'Dictar los ingredientes' }).click();
  await expect(page.getByRole('button', { name: 'Parar de dictar' })).toBeVisible();
  await page.getByRole('button', { name: 'Parar de dictar' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/dictado-${page.viewportSize().width}.png` });
  await expect(page.getByLabel('Ingredientes')).toHaveValue('Cuatro patatas\nUn chorizo');
  await expect(page.getByText('He dejado de escuchar')).toBeVisible(); // silencio
  await expect(page.getByRole('button', { name: 'Dictar los ingredientes' })).toBeVisible();
  const n = await page.evaluate(() => window.escuchas);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.escuchas)).toBe(n); // ya no escucha
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByText('Receta guardada.')).toBeVisible();
});

test('dictar sin permiso explica qué hacer', async ({ page }) => {
  await conVoz(page, [], 'not-allowed');
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByRole('button', { name: 'Dictar los pasos' }).click();
  await expect(page.getByText('no tiene permiso para usar el micrófono')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dictar los pasos' })).toBeVisible();
});

test('sin reconocimiento de voz se explica la alternativa', async ({ page }) => {
  await page.addInitScript(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByRole('button', { name: 'Dictar los ingredientes' }).click();
  await expect(page.getByText('Usa el micrófono del teclado')).toBeVisible();
});

test('al guardar deja de escuchar y conserva lo dictado', async ({ page }) => {
  await conVoz(page, Array(200).fill('una hoja de laurel'));
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByLabel('Nombre de la receta').fill('Dictada');
  await page.getByRole('button', { name: 'Dictar los ingredientes' }).click();
  await expect(page.getByLabel('Ingredientes')).toHaveValue(/Una hoja de laurel/);
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByText('Receta guardada.')).toBeVisible();
  await expect(page.locator('#ver-ing li').first()).toContainText('laurel');
  const n = await page.evaluate(() => window.escuchas);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.escuchas)).toBe(n);
});

test('salir de un campo de texto y llegar a guardar', async ({ page, isMobile }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  const guardar = page.getByRole('button', { name: 'Guardar receta' });
  await expect(guardar).toBeInViewport({ ratio: 1 }); // sin bajar
  await page.getByLabel('Nombre de la receta').fill('Caparrones');
  await page.getByLabel('Nombre de la receta').press('Enter');
  await expect(page.getByLabel('Nombre de la receta')).not.toBeFocused();
  await expect(page.locator('#fotos-error')).toBeEmpty(); // Intro no intenta guardar
  const listo = page.getByRole('button', { name: 'Listo, cerrar teclado' });
  if (!isMobile) return expect(listo).toBeHidden();

  const ing = page.getByLabel('Ingredientes');
  await ing.tap();
  await ing.fill(Array(30).fill('Una línea').join('\n'));
  expect(await ing.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThan(3); // no atrapa el dedo
  await expect(listo).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/escribiendo.png' });
  await listo.tap();
  await expect(ing).not.toBeFocused();
  await expect(listo).toBeHidden();
  await expect(guardar).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/terminado.png' });

  await page.getByLabel('Cómo se hace').tap();
  await page.getByText('Un paso en cada línea').tap(); // el rótulo no vuelve a abrir el teclado
  await expect(page.getByLabel('Cómo se hace')).not.toBeFocused();
  await page.getByText('Un paso en cada línea').tap(); // pero sin nada abierto sí entra en el campo
  await expect(page.getByLabel('Cómo se hace')).toBeFocused();
  await guardar.tap(); // guardar a la primera, con el teclado aún abierto
  await expect(page.getByText('Receta guardada.')).toBeVisible();
});

test('la foto pequeña se ve mientras llega la grande', async ({ page, context }) => {
  await invitar(page);
  await subir(page, 'Caparrones', true);
  await page.evaluate(() => caches.delete('recetario-fotos')); // como en otro móvil
  let soltar;
  const espera = new Promise((si) => { soltar = si; });
  await context.route('https://script.google.com/**', async (r) => {
    const { accion, datos } = JSON.parse(r.request().postData());
    if (accion === 'verFotos' && datos.fotos.some((f) => !f.mini)) await espera;
    await r.fallback();
  });
  await page.reload(); // la receta se vuelve a abrir
  const foto = page.locator('#ver-fotos img');
  await expect(foto).toHaveAttribute('src', /^blob:/);
  const pequena = await foto.getAttribute('src');
  soltar();
  await expect(foto).not.toHaveAttribute('src', pequena);
});

test('diez fotos de una vez', async ({ page }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByLabel('Nombre de la receta').fill('Con muchas fotos');
  await page.locator('#fotos').getByLabel('Elegir fotos').setInputFiles(Array(10).fill(FOTO));
  await expect(page.locator('#fotos .miniaturas img')).toHaveCount(10);
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.locator('#ver-fotos img')).toHaveCount(10);
});

test('atrás cierra la ventana y no sale de la página', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones', true);
  await page.goBack();
  await expect(page.locator('#ver')).toBeHidden();
  await page.locator('#lista button').click();
  await page.locator('#ver-fotos button').click();
  await page.getByRole('button', { name: 'Ampliar' }).click();
  await expect(page.locator('#visor-marco')).toHaveClass(/ampliada/);
  expect(await page.locator('#visor-marco').evaluate((e) => e.scrollWidth > e.clientWidth * 2)).toBe(true);
  await page.goBack();
  await expect(page.locator('#visor')).toBeHidden();
  await expect(page.locator('#ver')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#ver')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Caparrones' })).toBeVisible();
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.goBack();
  await expect(page.locator('#formulario')).toBeHidden();
  expect(page.url()).toMatch(/\/$/);
});

test('lo que se deja a medias al cambiar una receta se recupera o se descarta', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones', true);
  await page.getByRole('button', { name: 'Editar' }).click();
  await expect(page.getByText('Aquí sigue lo que dejaste')).toBeHidden();
  await page.getByLabel('Nombre de la receta').fill('Caparrones de Anguiano');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.waitForFunction(() => !history.state); // ya ha vuelto a la lista
  await page.reload();
  await page.locator('#lista button').click();
  await expect(page.locator('#ver-titulo')).toHaveText('Caparrones');
  await page.getByRole('button', { name: 'Editar' }).click();
  await expect(page.getByText('Aquí sigue lo que dejaste')).toBeVisible();
  await expect(page.getByLabel('Nombre de la receta')).toHaveValue('Caparrones de Anguiano');
  await expect(page.locator('#fotos .miniaturas img')).toHaveCount(1);
  await page.getByRole('button', { name: 'Descartar los cambios' }).click();
  await expect(page.getByLabel('Nombre de la receta')).toHaveValue('Caparrones');
  await expect(page.locator('#formulario')).toBeVisible();
  await expect(page.getByText('Aquí sigue lo que dejaste')).toBeHidden();
});

test('el error se ve junto al campo', async ({ page }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByText('Ponle un nombre a la receta.')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Añade una foto, o escribe')).toBeInViewport({ ratio: 1 });
});

test('una foto que falla se puede reintentar', async ({ page, context }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  let cortada = true;
  await context.route('https://script.google.com/**', (r) => (cortada && r.request().postData().includes('subirFoto') ? r.abort() : r.fallback()));
  await page.getByLabel('Nombre de la receta').fill('Caparrones');
  await page.locator('#fotos').getByLabel('Elegir fotos').setInputFiles([FOTO, FOTO]);
  await expect(page.locator('#fotos .fallo')).toHaveCount(2);
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByText('Hay fotos sin subir')).toBeVisible();
  cortada = false;
  await page.getByRole('button', { name: 'Reintentar foto 1' }).click();
  await page.getByRole('button', { name: 'Quitar foto 2' }).click();
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.locator('#ver-fotos img')).toHaveCount(1);
});

test('favoritas y una al azar', async ({ page }) => {
  await invitar(page);
  for (const n of ['Una', 'Dos', 'Tres']) {
    await subir(page, n);
    if (n === 'Dos') await page.getByRole('button', { name: 'Favorita', exact: true }).click();
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Favoritas' }).click();
  await expect(page.locator('#lista li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Todas' }).click();
  await page.getByRole('button', { name: '¿Qué hacemos hoy?' }).click();
  await expect(page.getByText('¿Y si hoy hacemos esta?')).toBeVisible();
});

test('los ingredientes nunca tapan lo que viene detrás', async ({ page }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.getByLabel('Nombre de la receta').fill('Alubias');
  await page.getByLabel('Ingredientes').fill(Array(9).fill('Puerro').join('\n'));
  await page.getByLabel('Cómo se hace').fill(Array(12).fill('Que hiervan suave y tapaditas, sin prisa y revolviendo despacio').join('\n'));
  await page.getByRole('button', { name: 'Guardar receta' }).click();
  await expect(page.getByText('Receta guardada.')).toBeVisible();
  const solape = await page.evaluate(async () => {
    const ver = document.getElementById('ver');
    let peor = -Infinity;
    for (let y = 0; y <= ver.scrollHeight; y += 60) {
      ver.scrollTop = y;
      await new Promise(requestAnimationFrame);
      const fin = document.getElementById('ver-ing').getBoundingClientRect().bottom;
      peor = Math.max(peor, fin - document.getElementById('ver-com').getBoundingClientRect().top);
    }
    return peor;
  });
  expect(solape).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `test-results/final-${page.viewportSize().width}.png` });
});

test('con letra muy grande el nombre de la receta y Cerrar se ven enteros', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await invitar(page);
  await subir(page, 'Patatas a la riojana');
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  await expect(page.locator('#ver-titulo')).toBeInViewport({ ratio: 1 });
  expect((await page.locator('#ver-titulo').boundingBox()).width).toBeGreaterThan(150);
  await expect(page.locator('#ver-cerrar')).toBeInViewport({ ratio: 1 });
});

test('en tablet la barra de la receta va arriba y su texto junto al icono', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Alubias');
  for (const [width, height] of [[768, 1024], [820, 1180], [1024, 768], [1180, 820]]) {
    await page.setViewportSize({ width, height });
    for (const cocinando of [false, true]) {
      if (cocinando) await page.getByRole('button', { name: 'Empezar a cocinar' }).click();
      const [icono, nombre] = await Promise.all(['#ver-icono', cocinando ? '#ver-nombre' : '#ver-capitulo'].map((x) => page.locator(x).boundingBox()));
      expect(icono.y).toBeLessThan(20);
      expect(nombre.x - (icono.x + icono.width)).toBeLessThan(20);
      if (cocinando) await expect(page.locator('#ver-cerrar')).toBeHidden(); // solo "Terminar"
      else expect((await page.locator('#ver-cerrar').boundingBox()).x).toBeGreaterThan(nombre.x + 100);
      if (cocinando) await page.getByRole('button', { name: 'Terminar' }).click();
    }
  }
});

/** Una receta ya guardada, sin pasar por el formulario. */
const guardada = (x = {}) => google.pedir('guardar', {
  id: 'r1234567', titulo: 'Patatas a la riojana', quien: 'Abuela', cat: 'Platos de cuchara', hist: '', fotos: [],
  ing: '1 kg de patatas\n1 chorizo\nSal', pas: 'Cascar\nCocer 35 minutos\nReposar 10 minutos', ...x,
});

test('cocinando, atrás vuelve a la receta y lo tachado sigue ahí', async ({ page }) => {
  guardada();
  await invitar(page);
  await page.locator('#lista button').click();
  await page.getByRole('button', { name: 'Empezar a cocinar' }).click();
  await page.getByText('1 chorizo').click();
  await page.getByRole('button', { name: 'Pasos', exact: true }).click();
  await page.getByText('Cascar').click();
  await page.goBack();
  await expect(page.locator('#ver')).toBeVisible();
  await expect(page.locator('#ver')).not.toHaveClass(/cocinando/);
  await page.getByRole('button', { name: 'Empezar a cocinar' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#ver')).toBeVisible();
  await expect(page.locator('#ver')).not.toHaveClass(/cocinando/);
  await page.goBack();
  await expect(page.locator('#ver')).toBeHidden();
  await page.waitForFunction(() => !history.state);

  await page.reload(); // Android cierra la página a menudo
  await page.locator('#lista button').click();
  await expect(page.getByRole('checkbox', { name: '1 chorizo' })).toBeChecked();
  await page.getByRole('button', { name: 'Empezar a cocinar' }).click();
  await page.getByRole('button', { name: 'Pasos', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Cascar' })).toBeChecked();
  await page.getByText('Cocer 35 minutos').click();
  await page.getByText('Reposar 10 minutos').click();
  await page.getByRole('button', { name: 'Terminar' }).click(); // todo hecho: la próxima vez, de nuevo
  await expect(page.locator('#ver :checked')).toHaveCount(0);
});

test('avisos de tiempo: cuentan, avisan y siguen al recargar', async ({ page }) => {
  await page.addInitScript(() => {
    window.pitidos = 0;
    const { start } = OscillatorNode.prototype;
    OscillatorNode.prototype.start = function (...x) { window.pitidos++; return start.apply(this, x); };
  });
  await page.clock.install();
  guardada();
  await invitar(page);
  await page.locator('#lista button').click();
  await expect(page.getByRole('button', { name: /^Avisar/ })).toHaveCount(0); // solo cocinando
  await page.getByRole('button', { name: 'Empezar a cocinar' }).click();
  await page.getByRole('button', { name: 'Ya lo tengo todo' }).click();
  await page.getByRole('button', { name: 'Avisar en 35 minutos' }).click();
  await page.getByRole('button', { name: 'Avisar en 10 minutos' }).click();
  await expect(page.getByRole('button', { name: 'Aviso puesto' })).toHaveCount(2);
  await page.clock.runFor(5 * 60_000);
  await expect(page.locator('#avisos')).toContainText(/(30:00|29:59)/);
  expect(await page.evaluate(() => window.pitidos)).toBe(0);
  await page.clock.runFor(5 * 60_000 + 1000);
  await expect(page.getByText('¡Tiempo! Paso 3: Patatas a la riojana')).toBeVisible();
  expect(await page.evaluate(() => window.pitidos)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Vale' }).click();
  await expect(page.locator('#avisos li')).toHaveCount(1);

  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.locator('#abajo #avisos li')).toBeVisible();
  await page.clock.runFor(100);
  await page.waitForFunction(() => !history.state);
  await page.reload();
  await expect(page.locator('#avisos li')).toContainText('Paso 2');
  await page.getByRole('button', { name: 'Subir una receta' }).click();
  await page.clock.runFor(26 * 60_000);
  await expect(page.locator('#formulario').getByText('¡Tiempo! Paso 2')).toHaveCount(1); // también con otra ventana encima
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('button', { name: 'Vale' }).click();
  await expect(page.locator('#avisos')).toBeHidden();
});

test('doble y mitad, y la lista de la compra con lo que falta', async ({ page }) => {
  guardada();
  await invitar(page);
  await page.locator('#lista button').click();
  const compra = async () => decodeURIComponent((await page.getByRole('link', { name: 'Lista de la compra' }).getAttribute('href')).split('text=')[1]);
  expect(await compra()).toBe('Lista de la compra para Patatas a la riojana:\n- 1 kg de patatas\n- 1 chorizo\n- Sal');
  await page.getByText('Sal', { exact: true }).click();
  await page.getByRole('button', { name: 'Doble' }).click();
  await expect(page.getByRole('checkbox', { name: 'Sal' })).toBeChecked(); // lo tachado no se pierde
  expect(await compra()).toBe('Lista de la compra para Patatas a la riojana (el doble):\n- 2 kg de patatas\n- 2 chorizos');
  await page.getByRole('button', { name: 'Empezar a cocinar' }).click();
  await expect(page.getByText('Cantidades para el doble')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mitad' })).toBeHidden();
  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('button', { name: 'Mitad' }).click();
  await expect(page.locator('#ver-ing')).toContainText('½ kg de patatas');
  await page.getByRole('button', { name: 'Normal' }).click();
  await page.getByText('1 kg de patatas').click();
  await page.getByText('1 chorizo').click();
  await expect(page.getByRole('link', { name: 'Lista de la compra' })).toBeHidden();
});

test('sin cantidades no se ofrece el doble', async ({ page }) => {
  guardada({ ing: 'Patatas\nSal' });
  await invitar(page);
  await page.locator('#lista button').click();
  await expect(page.getByRole('button', { name: 'Doble' })).toBeHidden();
});

test('imprimir una receta: con su nombre y sin botones', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { window.impresa = true; }; });
  await invitar(page);
  await subir(page, 'Patatas <b>a la riojana</b>', true);
  await page.getByRole('button', { name: 'Imprimir' }).click();
  await page.waitForFunction(() => window.impresa);
  await page.emulateMedia({ media: 'print' });
  const papel = page.locator('#papel');
  await expect(papel.getByRole('heading', { name: 'Patatas <b>a la riojana</b>' })).toBeVisible();
  await expect(papel.getByText('Chorizo')).toBeVisible();
  await expect(papel.getByText('Cascar')).toBeVisible();
  expect(await papel.locator('img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('#ver')).toBeHidden();
  await expect(page.locator('#portada')).toBeHidden();
  await page.emulateMedia({ media: null });
  await expect(papel).toBeHidden();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(papel).toBeEmpty();
});

test('en el móvil se ven varios tipos de receta sin deslizar, y se filtra por persona', async ({ page }) => {
  const tipos = ['Platos de cuchara', 'Carne y pescado', 'Verduras y huerta', 'Dulces y postres'];
  tipos.forEach((cat, i) => guardada({ id: `r123456${i}`, titulo: `Receta ${i}`, cat, quien: i ? 'Abuela Carmen' : 'Papá' }));
  await invitar(page);
  for (const t of tipos.slice(0, 3)) await expect(page.getByRole('button', { name: t })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#cuenta')).toBeHidden();
  await page.getByLabel('De quién es la receta').selectOption('Papá');
  await expect(page.locator('#lista li')).toHaveCount(1);
  await expect(page.getByText('1 receta', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Todas' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('los grabados se dibujan y los archivos de imagen de los estilos existen', async ({ page }) => {
  const rotos = [];
  page.on('response', (r) => { if (r.status() >= 400) rotos.push(r.url()); });
  guardada();
  await invitar(page);
  // Un error en iconos.svg deja todos los dibujos en blanco sin avisar.
  await expect.poll(() => page.locator('#lista .azulejo .ico').evaluate((x) => x.getBBox().width)).toBeGreaterThan(0);
  await page.locator('#lista button').click();
  await expect.poll(() => page.locator('#ver-icono .ico').evaluate((x) => x.getBBox().width)).toBeGreaterThan(0);
  expect(rotos).toEqual([]);
});

test('la historia corta va en letra de cuaderno y la larga, en la normal', async ({ page }) => {
  guardada({ hist: 'La hacía los domingos.' });
  guardada({ id: 'r7654321', titulo: 'Caparrones', hist: 'Una historia muy larga. '.repeat(30) });
  await invitar(page);
  for (const [nombre, letra] of [['Patatas a la riojana', /Playwrite/], ['Caparrones', /^"Alegreya Sans"/]]) {
    await page.locator('#lista button', { hasText: nombre }).click();
    await expect(page.locator('#ver-historia p')).toHaveCSS('font-family', letra);
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await page.waitForFunction(() => !history.state);
  }
});

test('el nombre va en la página y, al cocinar, en la barra', async ({ page }) => {
  guardada();
  await invitar(page);
  await page.locator('#lista button').click();
  await expect(page.locator('#ver-titulo')).toHaveText('Patatas a la riojana');
  await expect(page.locator('.titulo')).toContainText('De Abuela');
  await expect(page.locator('#ver-capitulo')).toHaveText('Platos de cuchara');
  await expect(page.locator('#ver-nombre')).toBeHidden();
  await page.getByRole('button', { name: 'Empezar a cocinar' }).click();
  await expect(page.locator('#ver-titulo')).toBeHidden();
  await expect(page.locator('#ver-capitulo')).toBeHidden();
  await expect(page.locator('#ver-nombre')).toBeInViewport({ ratio: 1 });
});

test('la página se gasta con las notas de la familia', async ({ page }) => {
  guardada();
  const anotar = (n, texto = '¡La he hecho!') => google.pedir('comentar', { id: `c123456${n}`, receta: 'r1234567', quien: 'Lucía', texto, fotos: [] });
  await invitar(page);
  await page.locator('#lista button').click();
  const ver = page.locator('#ver');
  const mancha = () => page.locator('#ver-com').evaluate((e) => getComputedStyle(e, '::before').content !== 'none');
  await expect(ver).toHaveAttribute('data-uso', '0');
  expect(await mancha()).toBe(false);
  await page.getByRole('button', { name: 'La he hecho' }).click();
  await page.getByRole('button', { name: 'Enviar nota' }).click();
  await expect(ver).toHaveAttribute('data-uso', '1'); // al momento, sin recargar
  expect(await mancha()).toBe(true);
  [1, 2, 3, 4].forEach((n) => anotar(n));
  anotar(5, 'Una nota muy larga. '.repeat(30));
  await page.reload();
  await expect(ver).toHaveAttribute('data-uso', '3');
  const notas = page.locator('#com-lista .dicho');
  await expect(notas).toHaveCount(6);
  await expect(notas.first()).toHaveCSS('font-family', /Playwrite/);
  await expect(notas.last()).toHaveCSS('font-family', /^"Alegreya Sans"/);
  expect(await ver.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true); // ni manchas ni papeles torcidos ensanchan la página
});

test('al refrescar, filtrar o marcar favorita las fotos no parpadean', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones', true);
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.waitForFunction(() => !history.state); // ya ha vuelto a la lista
  await page.reload();
  const foto = page.locator('#lista .marco img');
  await expect(foto).toHaveAttribute('src', /^blob:/);
  await foto.evaluate((e) => { e.laMisma = true; });
  const refresco = page.waitForResponse('https://script.google.com/**');
  await page.evaluate(() => {
    const ahora = Date.now;
    Date.now = () => ahora() + 60_000;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await refresco;
  await page.getByLabel('Buscar receta').fill('bacalao');
  await expect(foto).toHaveCount(0);
  await page.getByLabel('Buscar receta').fill('');
  await page.locator('#lista button').click();
  await page.getByRole('button', { name: 'Favorita', exact: true }).click();
  await expect(page.locator('#lista .corazon')).toHaveCount(1);
  expect(await foto.evaluate((e) => e.laMisma === true && e.src.startsWith('blob:'))).toBe(true);
});

test('una foto vertical no estira su marco', async ({ page }) => {
  await invitar(page);
  await subir(page, 'Caparrones', true);
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  const forma = await page.locator('#lista .marco').evaluate(async (marco) => {
    const lienzo = Object.assign(document.createElement('canvas'), { width: 100, height: 400 });
    const img = marco.querySelector('img');
    img.src = lienzo.toDataURL();
    await img.decode();
    return marco.offsetWidth / marco.offsetHeight;
  });
  expect(forma).toBeCloseTo(1.12, 1);
});

test('al volver a entrar, la portada con foto tiene su sitio desde el principio', async ({ page, context }) => {
  await invitar(page);
  await page.getByRole('button', { name: 'Invitar', exact: true }).click();
  await page.getByLabel('Cambiar foto').setInputFiles(FOTO);
  await expect(page.locator('#portada-foto')).toBeVisible();
  const alto = () => page.locator('#portada').evaluate((e) => e.offsetHeight);
  const final = await alto();
  await page.evaluate(() => navigator.serviceWorker.ready);
  let soltar;
  const espera = new Promise((si) => { soltar = si; });
  await context.route('**/js/app.js', async (r) => { await espera; await r.fallback(); });
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('#cargando')).toBeVisible();
  await expect(page.locator('#sala')).toBeHidden();
  expect(await alto()).toBe(final);
  soltar();
  await expect(page.locator('#portada-foto')).toBeVisible();
  expect(await alto()).toBe(final);
});
