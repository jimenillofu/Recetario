# Recetario de la familia

Página para que toda la familia suba, busque y cocine las recetas de casa.

**Página:** https://jimenillofu.github.io/Recetario/ (pide la clave familiar)

## Cómo funciona

| Parte | Dónde está | Qué hace |
|---|---|---|
| Página | Este repositorio, publicada con GitHub Pages | Lo que se ve. No contiene recetas, fotos ni claves |
| Servicio | `google/Code.js`, en Google Apps Script | Comprueba la clave y lee o guarda los datos |
| Datos | Hoja de cálculo y carpeta de Drive del dueño | Recetas, comentarios, fotos y clave |

> **Este repositorio es público.** No subas nunca la clave, recetas privadas ni fotos familiares.

## Cambiar la página

Cada cambio en `main` pasa las pruebas y se publica solo en unos minutos (pestaña **Actions**). Si las pruebas fallan, no se publica. Para volver atrás, revierte el commit.

- Textos y estructura: `index.html`
- Colores, letra y tamaños: `css/estilos.css` (los colores están arriba, en `:root`)
- Tipos de receta: `js/config.js`
- Iconos: `img/iconos.svg`. Los de los tipos de receta son grabados a una tinta; el color de su azulejo está en `css/estilos.css` (`.tipo-…`)
- Papel, tela, parra, adornos y manchas: los demás archivos de `img/`. Las manchas aparecen con las notas de la familia: 1, un cerco de vino; 3, gotas; 6, bordes tostados (`js/comentarios.js`)

No hay compilación: son HTML, CSS y módulos de JavaScript tal cual.

## Cambiar el servicio de Google

Hace falta pocas veces, y no se publica solo:

1. Copia `google/Code.js` en el proyecto de https://script.google.com y guarda.
2. **Implementar > Gestionar implementaciones > Editar > Nueva versión > Implementar**. Así la dirección no cambia.

La clave se cambia en la hoja, pestaña **Clave**, casilla B1.

## Dictado

Usa el reconocimiento de voz del navegador (`js/dictado.js`): el audio lo procesa el fabricante del navegador (Google en Chrome), no este proyecto. Donde no existe, el botón explica cómo dictar con el teclado.

## Avisos de tiempo

Al cocinar, un paso que dice "35 minutos" ofrece avisar (`js/avisos.js`). El aviso solo suena con la página abierta: por eso la pantalla se queda encendida mientras haya alguno.

## Desarrollo

Con Node 22 o posterior:

```sh
npm ci
npx playwright install chromium
npm run dev      # abre http://localhost:8080
npm run check    # estilo del código, pruebas unitarias y de navegador
```

Las pruebas ejecutan `google/Code.js` sobre un Google simulado en memoria (`tests/google-falso.js`), así que no tocan los datos reales. `npm run dev`, en cambio, habla con el servicio real.

## Créditos

Letra de cuaderno: [Playwrite España](https://github.com/TypeTogether/Playwrite), la cursiva de la escuela. Letras [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) y, en los títulos, [Alegreya](https://github.com/huertatipografica/Alegreya), con licencia OFL (`fonts/LICENSE.txt`).
