# tools/port-lab — láminas Lab ↔ Diorame del port de Super Riso Lab v23.32 (v3.26.116)

Las láminas (`index.html` más un JPEG por caso, que genera `run.mjs`) **no se guardan en el repo**: se regeneran (abajo); las del
port están en la historia de git (commit `e07f5c6` y anteriores). Cada caso: **Lab | Diorame | |Δ| ×8** (blanco = igual), fotograma
entero a media escala y un recorte 1:1 debajo. Mismas entradas para los dos motores: la escena de ejemplo en CINEMA sin Super Riso (960 × 720), los
parámetros de Diorame (`xeroxParams` / `stencilParams`), sus rotuladores, sprays y mapa de orientación, la misma semilla.
Solo cambia el motor. Residuo del instrumento (el Lab pinta por bloques con margen, Diorame el fotograma entero): |Δ| medio
0,001–0,010 (`tools/draw-stress/harness/labcompare.js`).

## Cómo se regeneran

Temporales FUERA de `Diorame\` (CLAUDE.md, «LIMPIEZA»):

1. Fuentes del Lab en una carpeta temporal `SRV`: para cada tag, `git -C lab\tools show <tag>:studio/<f> > SRV/<tag>/<f>` con
   `f` = `shaders.studio.js shaders.xerox.js shaders.stencil.js engine.common.js engine.studio.js`; `SRV/lab-build/{paper.part.js,riso_lib.json}`
   (`git show <tag>:lab-build/…`) y `SRV/dist/*.png` ← `lab\lab\dist\` (las 4 texturas). Servirla en `127.0.0.1:8777` CON CORS
   (un `SimpleHTTPRequestHandler` de Python que añada `Access-Control-Allow-Origin: *`).
2. `npm run dev -- --open false` → `localhost:3000`.
3. Desde una carpeta temporal con `puppeteer-core` instalado (como `tools/load-timing`):
   `node <app>\tools\port-lab\run.mjs <perfilDesechable> v23.32` → reescribe los JPEG y `index.html` de esta carpeta.

En la consola de la app: cargar `tools/draw-stress/harness/markeredge.js` y `compare.js` y `await __portLab({ lab: 'v23.32' })`.

## Lectura (30 nov 2026, RTX 5070 Ti)

- Rotulador al 0 y 55 % de Descuido: en el residuo (0,004 / 0,005). Al 75 y 100 %: 0,02 / 0,18, en los BORDES del fotograma —
  las zonas sin colorear de v23.31 leen el campo de zona hasta ~70 mm del píxel y fuera de la imagen el Lab ve el margen de su
  bloque y Diorame el borde de su fotograma—; el interior coincide salvo puntos sueltos.
- Acuarela 0,013; trama del modo Foto 5 / 15 / 40 / 80 lpi 0,008–0,055 sin píxeles > 16; Stencil con sprays 0,012.
- Los colores de los rotuladores de la escena de ejemplo los elige Diorame (zonas por croma); el Lab, con un `.dior`, los ordena
  por importancia (v23.28): las láminas comparan motores, no esa elección.

## Espera de lienzo (v3.26.116)

Evidencia guardada: `docs/media/espera-vs-lab-{light,dark}.png`, la misma zona del `#dioLoad` del Lab v23.32 (`?from=diorame`,
servido en solo lectura) y de la espera de Diorame, lado a lado (las tintas solo difieren en la fase de la animación). Las
capturas sueltas de la espera (ES / EN, claro / oscuro y «reducir movimiento»; Cine, Fotocopia en frío, a los 7 s) están en la
historia de git. El ángulo del modo Foto se comparó contra el Lab con las mismas entradas a 0° y 135°.
