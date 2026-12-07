# tools/port-lab — láminas Lab ↔ Diorame de los ports de Super Riso Lab (v23.32 en v3.26.116; v23.40 en v3.28.0; v23.41 en v3.28.1)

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

## Port del Lab v23.40 (v3.28.0, 6 dic 2026): modo Grano y «Escaneado»

Mismo montaje, con `SRV/v23.40` (y `SRV/v23.39` para el cruce) y, para `__xgenSame`, `SRV/old/shadersXerox.ts` ←
`git show <commit anterior al port>:src/components/strata/canvas/superRiso/shadersXerox.ts`.

- `await __portLab({ lab: 'v23.40', set: 'grain' })`: Grano (estilo «Foto fotocopiada», trama 0 / 15 / 100 %, 3 generaciones),
  «Escaneado» 0 / 65 / 100 % en Grano, Línea y Trama, y Línea / Trama por defecto. Lectura (RTX 5070 Ti): Grano y Línea |Δ| medio
  0,006–0,008, Trama 0,025–0,031, ≤ 0,002 % de píxeles > 16 (máximos sueltos: 205 en un punto con 3 generaciones, 43 en Línea).
  Cruce con `lab: 'v23.39'`: los casos de Grano dan 14–43 (el instrumento ve el cambio); Línea y Trama, los mismos números.
- `await __xgenSame()`: Línea y Trama con los valores por defecto no cambian. Reconstruye el texto anterior de `FS_XGEN` a partir
  del nuevo (fuera los tres uniforms y el bloque `if(uTone>0.){…}`), comprueba que es el de `SRV/old`, y lo ejecuta cambiando la
  fuente en `shaderSource()`; motor NUEVO por render (D3D11 deriva entre renders de un motor), 3 por texto, estilos Flyer punk,
  Fanzine, Acuarela, Modo foto y Copia de copia: `pass: true`, huellas idénticas. Control negativo: `__xgenSame({ tamper: true })`
  cambia una constante del umbral y debe dar `same: false` en los estilos que pasan por esa rama (Flyer, Modo foto, Copia de
  copia; Fanzine y Acuarela van por la rama de tóner seco y no la tocan).
- Editar `compare.js` con la página abierta la recarga (Vite): volver a cargar `markeredge.js` y `compare.js`.

## Port del Lab v23.41 (v3.28.1, 6 dic 2026): un programa de color por medio

No cambia ningún píxel, así que no hay láminas nuevas. Mismo montaje, con `SRV/v23.41` (y `SRV/v23.40` para el cruce):

- `await __portLab({ lab: 'v23.41' })`: rotulador 0,004 / 0,005 / 0,02 / 0,181 (Descuido 0 / 55 / 75 / 100 %), acuarela 0,013, trama
  0,008–0,055, Stencil 0,012. Con `lab: 'v23.40'`, los mismos números uno a uno: el motor del Lab tampoco cambió de imagen.
- Identidad entre versiones de la app (v3.28.0 servida aparte en `:3001`, el árbol nuevo en `:3000`): la misma fuente sembrada
  (`__markerEdgeShot` sin Super Riso), `frame.prepare` + `engineParams` como `exportEngine.ts`, **motor nuevo por render** y 3 por caso;
  16 casos (Riso, Stencil, Fotocopia B/N, rotulador y acuarela en Línea / Trama / Grano): una huella por caso, la misma en las dos.
- `__superRisoHash` no sirve para esto tal cual: reutiliza el motor de exportación de la sesión y la misma versión da 2–3 huellas
  entre cargas de página (D3D11). Compararlo como conjuntos de ≥ 3 pasadas por versión, o usar el motor nuevo por render.

## Espera de lienzo (v3.26.116)

Evidencia guardada: `docs/media/espera-vs-lab-{light,dark}.png`, la misma zona del `#dioLoad` del Lab v23.32 (`?from=diorame`,
servido en solo lectura) y de la espera de Diorame, lado a lado (las tintas solo difieren en la fase de la animación). Las
capturas sueltas de la espera (ES / EN, claro / oscuro y «reducir movimiento»; Cine, Fotocopia en frío, a los 7 s) están en la
historia de git. El ángulo del modo Foto se comparó contra el Lab con las mismas entradas a 0° y 135°.

## Port del Lab v23.43 (v3.28.6, 7 dic 2026): acuarela sin escalones a «Descuido» bajo

Mismo montaje, con `SRV/v23.43` (y `SRV/v23.42` para el cruce). `await __portLab({ lab: 'v23.43', set: 'water' })`: acuarela a
«Descuido» 0 / 15 / 60 % → |Δ| medio 0,011 / 0,010 / 0,006, 0,006 / 0 / 0,001 % de píxeles > 16 (máx. 45 / 16 / 80, puntos sueltos):
el residuo de siempre. Con `lab: 'v23.42'`: 3,96 / 2,11 / 0,006 — el instrumento ve el cambio a 0 y 15 % y nada a 60 %. Los casos de
siempre (`lab: 'v23.43'` sin `set`) dan los números de v3.28.1, salvo los sprays (0,34: los poros de la pared de `FS_SPRAY`, Lab
v23.42, no portados; `docs/ux-debt.md`).
