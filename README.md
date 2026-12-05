# Operazione Lucia

Plataformas 2D de 8 bits estilo SNES ambientado en la Italia de 1943.
Los hombres del Coronel Scarpa secuestraron a tu hija Lucia: cruza el pueblo, la estación y el castillo para rescatarla.

Todo está hecho con HTML, CSS y JavaScript puro. El arte y la música se generan por código, así que no hay imágenes ni audios que subir y no necesita instalar nada.

## Cómo publicarlo en GitHub Pages

1. Creá un repositorio nuevo en GitHub (por ejemplo `operazione-lucia`).
2. Subí **todos** los archivos de esta carpeta a la raíz del repositorio (`index.html` tiene que quedar en la raíz).
3. Andá a **Settings > Pages**.
4. En **Source** elegí **Deploy from a branch**, rama `main` y carpeta `/ (root)`. Guardá.
5. Esperá un minuto y el juego queda en `https://TU-USUARIO.github.io/operazione-lucia/`.

Para probarlo en tu computadora, abrí `index.html` con el navegador (doble clic).

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Página principal |
| `style.css` | Pantalla, escalado y controles táctiles |
| `font.js` | Fuente bitmap propia (con tildes y ñ) |
| `audio.js` | Música y efectos chiptune (WebAudio) |
| `sprites.js` | Personajes, tiles y fondos en pixel art |
| `levels.js` | Los 3 niveles |
| `game.js` | Motor del juego, enemigos, jefe, presentación y final |
| `.nojekyll` | Le dice a GitHub Pages que sirva los archivos tal cual |

## Controles

| Acción | Teclado | Celular |
|---|---|---|
| Mover | Flechas o A / D | Cruceta izquierda / derecha |
| Saltar | Z, Espacio, W o flecha arriba | Botón A |
| Disparar | X | Botón B |
| Bajar de un tablón | Flecha abajo + saltar | |
| Pausa | P | |
| Sonido sí / no | M | |
| Empezar / avanzar diálogos | Enter | START |

## Cómo se juega

- 3 niveles: **Il Villaggio**, **La Stazione** y **Castello di Ferro** (con jefe final).
- Tenés 3 corazones y 3 vidas. Hay banderas de checkpoint en cada nivel.
- Podés pisar a los enemigos o dispararles (la munición es limitada: recogé cajas de balas).
- Las botellas de vino te devuelven un corazón. Cada 50 liras ganás una vida extra.
- Enemigos: soldados, fusileros, perros de ataque y cuervos.
