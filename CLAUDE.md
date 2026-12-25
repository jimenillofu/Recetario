# Recetario de la familia

Página estática (HTML, CSS y módulos ES, sin compilación) publicada en GitHub Pages. Los datos viven en Google (hoja y Drive) y se leen y guardan mediante `google/Code.js`. Lee `README.md` para la estructura.

## Reglas

- El repositorio es **público**: nunca subas la clave familiar, recetas ni fotos de la familia.
- La usan abuelas y tíos desde el móvil: letra grande, botones con texto, pocas opciones por pantalla. Siempre en claro.
- Estética de libro de cocina riojano y rústico: tapa de tela con etiqueta, papel, fotos con borde blanco, grabados sobre azulejo (`azulejo` en `js/dom.js`). La letra de cuaderno (`--a-mano`), solo para nombres y para historias y notas cortas (`A_MANO` en `js/config.js`). La página de una receta se gasta con las notas que recibe (`desgaste` en `js/comentarios.js`): las manchas, nunca sobre el texto. Los comentarios se llaman "notas" en pantalla. Adornos sí, pero sin más opciones en pantalla. Los colores están en `:root` de `css/estilos.css`. Un solo botón rojo por pantalla; vino para barras y nombres; ocre para lo elegido; verde hoja para lo hecho y los avisos.
- Las ventanas se abren con `abrirCapa` (`js/capas.js`), para que "atrás" las cierre.
- Todo en español: textos, nombres en el código y mensajes de commit.
- El texto de la familia entra siempre como texto (`textContent`, `crear`), nunca como HTML.
- Sin dependencias en la página. Un módulo nuevo se añade también a la lista de `sw.js` y a los `modulepreload` de `index.html`.
- Nada salta ni parpadea al cargar: lo que tarda guarda su sitio, las fotos se ponen con `imagen` o `mostrar` (`js/fotos.js`) y la lista solo rehace las tarjetas que cambian.
- Trabaja en una rama y abre un pull request. Lo que llega a `main` se publica solo.

## Comprobar

`npm ci`, `npx playwright install chromium` y `npm run check`. Las pruebas usan un Google simulado; `npm run dev` habla con los datos reales.

## Cambios en `google/Code.js`

No se publican solos: el dueño tiene que copiarlos en Apps Script y crear una versión nueva (pasos en `README.md`). Avísale siempre, y haz que la página siga funcionando con el servicio anterior mientras tanto (ejemplos: `estado.comentarios`, `estado.maxFotos`).
