# tools/core-check: el núcleo del lienzo, píxel a píxel y milisegundo a milisegundo

Para tocar `StrataCanvas.tsx`, `renderPipeline.ts` o lo que cuelga de ellos. Dos preguntas, dos instrumentos: ¿ha cambiado algo de lo que se ve o de lo que hace un gesto? (`same.mjs`) ¿va más rápido? (`speed.mjs`). Los dos abren la app **construida**, en un navegador desechable; nada se descarga y ningún dibujo de nadie se abre.

```powershell
node tools/core-check/generate.mjs                    # los dibujos de prueba, a out/ (fuera de git)
npx vite build --outDir <fuera del repo>/before       # la versión de antes
npx vite build --outDir <fuera del repo>/after        # la de ahora
node tools/core-check/same.mjs before=<dir> --save ref.json        # la referencia, una vez
node tools/core-check/same.mjs after=<dir> --against ref.json      # cada paso: ~1 min
node tools/core-check/speed.mjs before=<dir> after=<dir>           # a solas, sin nada más corriendo
```

## Los dibujos (`scenes.ts`, `generate.mjs`)

Hechos con el propio código de la app (`buildStrokeShapes` y el reducer), así que un trazo es exactamente el que saldría de la mano.

| Archivo | Qué lleva |
|---|---|
| `nucleo-todo.dior` | 28 formas en 6 capas: Fluido, Uniforme y Tinta con sus puntos sueltos y su simetría, Blob liso, suavizado, dentro, detrás y sobre degradado, borrador de línea y de Blob, dos imágenes (una con agujero) y cinco textos deformados |
| `nucleo-seis` · `nucleo-diez` | 40 trazos por capa, en 6 y en 10 capas: los de `blur.mjs` |
| `nucleo-pequeno` · `nucleo-mediano` · `nucleo-cargado` | 40, 400 y 3 000 trazos mezclados en 6 capas. El cargado son 814 000 puntos de contorno |

## `same.mjs`: ni un píxel, ni un gesto

Sin GPU y con el reloj parado (`page.clock`): el mismo guion da la misma imagen. `scripts.mjs` tiene los guiones.

| Grupo | Qué mira |
|---|---|
| `draw` | 20 estados de Dibujar: zoom, giro de paleta, modo oscuro, capas ocultas, Mover, guías, marco, papel cebolla |
| `cinema` | los presets, las vistas, cada efecto solo y varios juntos, Super Riso, Wiggle, Tinta viva y Distorsión también en Plana, la animación |
| `gestures` | 12 gestos enteros, evento a evento: ratón en cada modo de línea, Blob y sus acabados, Pencil con presión, dedo y borrador, pellizco, dos dedos en mitad de un trazo, cancelación, deshacer y rehacer, Mover, rueda y barra espaciadora, texto, cámara de Cine a mano. Tras cada evento: el lienzo, el cursor y el estado (herramienta, capa, formas, historial, zoom, pan, trazo en curso) |
| `exports` | PNG de pantalla, PNG de alta calidad, SVG, PNG a oscuras y con zoom, secuencia PNG, GIF (Dibujar y Cine), tres vídeos de Cine fotograma a fotograma, el timelapse y el PNG de Cine con la cámara en marcha |

`--no-smoothing` (el Suavizado del Pincel apagado en todos los modos; un trazo nuevo del Pincel sigue siendo distinto del de v3.44.0 y anteriores: `docs/suavizado-pincel.md`) · `--only draw,gestures` · `--match "Pencil"` · `--jobs 6` · `--all` (enseña también lo que coincide). Con dos versiones en la línea las alterna; con `--against` toca solo la nueva.

**Lo que no ve:** Safari, el iPad, el Pencil de verdad, la GPU (la usa `speed.mjs`, que no compara píxeles) y lo que hay fuera del lienzo.

**Se ha comprobado que ve:** con el trazo en vivo un 1 % más gordo caen 8 de los 12 gestos, y los cuatro que no pintan ese trazo (Blob, Mover, texto, cámara) siguen iguales.

## `speed.mjs`: cuánto cuesta

Con la GPU del equipo, reloj de verdad y entrada de verdad (eventos del navegador, no despachos). Versiones alternadas ronda a ronda y una sola página viva; se queda con la mediana.

| Columna | Qué es |
|---|---|
| `work` | ms de hilo principal por fotograma, con React y lo que Chrome hace para enseñarlo |
| `js` | de ellos, los del fotograma del lienzo |
| `lag` | desde que llega el evento del puntero hasta que acaba el fotograma que lo pinta: mediana y p95. Es el retardo del trazo |
| `lift` | el fotograma más largo en el medio segundo tras levantar el lápiz: lo que cuesta guardar el trazo |
| `fps` | con tope de 60: en un dibujo ligero hay que mirar `work` |

`--scenes pequeno,mediano,cargado` · `--throttle 1,4` (frena la CPU 4 veces) · `--rounds` · `--what "stroke,pan,arc,arc, effects"` · `--json`. **A solas**: con otra prueba corriendo no vale.

## `pictures.mjs`: Cine con imágenes de las capas y sin ellas

Mientras la cámara se mueve, el lienzo en vivo son imágenes de las capas (`docs/cine-imagenes.md`), así que `same.mjs` ve distintas las vistas de Cine en marcha. Con `--strokes` compara los trazos, que tienen que salir a 0 px. Este otro mide lo demás en una misma página, alternando: milisegundos, fotogramas por segundo, memoria, y cuánto cambia la imagen en el instante de parar.

```powershell
node tools/core-check/pictures.mjs <dir> --scene cargado --cameras arc,zoom --rounds 2
```

En un dibujo con toques de Fluido, las versiones anteriores a `utils/brushTap.ts` los guardaban sin pintarlos: `same.mjs --no-dots` compara sin ellos.

`--throttle 4` · `--effects` · `--format` (con marco) · `--shots <carpeta>`. **A solas.**

## `blur.mjs`, `blur-stop.mjs`: Resplandor y DoF en el motor de Safari

Safari no sabe desenfocar un lienzo y la app lo hace a mano (`docs/efectos-ipad.md`). Con WebKit de Playwright (`npx playwright install webkit`) o con Chromium desenfocando igual (`--compat`).

```powershell
node tools/core-check/blur.mjs before=<dir> after=<dir> --scenes diez --cameras flat --rounds 2
node tools/core-check/blur-stop.mjs <dir> --scenes seis,ejemplo --shots <carpeta>
node tools/core-check/blur-stop.mjs <dir> --scenes seis --cameras flat --fx both --changes
```

El primero mide milisegundos por fotograma hasta el último píxel, **a solas**: por cámara y por número de capas tarda alrededor de un minuto. `--ipad` da la memoria del iPad; la cámara `hand` es una mano que se mueve un fotograma de cada tres; `--ops` cuenta lo que se le pide al lienzo. El segundo compara el fotograma en marcha con el de reposo, y con `--changes` el siguiente fotograma a cada ajuste, trazo o deshacer.

`same.mjs --compat --strokes` compara todo Cine parado, a 0 px, desenfocando como Safari.

## `compare.mjs`: antes y después, a ojo

Una página con las dos versiones, el mismo dibujo y la misma cámara: Antes o Después, Mover y Parar, y los fotogramas por segundo de cada una. Abre una ventana del motor de Safari; `--wifi` la sirve para un iPad de la misma red.

```powershell
npx vite build --outDir tools/core-check/out/despues   # y la de antes, desde su commit, a out/antes
node tools/core-check/compare.mjs
```

## `autosave.mjs`, `autosave-kill.mjs`: la copia de seguridad

```powershell
node tools/core-check/autosave.mjs before=<dir> after=<dir> --scenes cargado --throttle 1,4
node tools/core-check/autosave.mjs before=<dir> after=<dir> --scenes cargado --browser webkit
node tools/core-check/autosave-kill.mjs <dir> --browser chromium --times 12
```

El primero dice cuánto para la página guardar la copia tras el primer trazo, otro trazo y una capa movida, y cuánto tarda ese cambio en estar en el disco. **A solas.** El segundo mata los procesos del navegador mientras escribe y mira qué encuentra el siguiente: el dibujo entero de antes o el de después. Usa perfiles desechables y solo mata los navegadores que abre él. Para WebKit, `npx playwright install webkit`. Informe: `docs/autoguardado-ligero.md`.

## `profile.mjs`: en qué se va

El perfil de CPU de uno de esos momentos, función a función. Con una construcción sin minificar salen los nombres: `npx vite build --minify false --outDir <dir>`.

```powershell
node tools/core-check/profile.mjs <dir> --scene mediano --what "arc, effects" --top 20
```

`moments.mjs` es lo que comparten los dos: los momentos, cómo se abre un dibujo y cómo se hace cada gesto.

## `small.mjs`: un trazo pequeño, antes y después de soltar

Dibuja diez gestos cortos con el ratón del navegador, en tres grosores y con simetría, y cuenta la tinta que se ve justo antes de soltar y la que queda.
`--mode uniform` o `ink` cambia de modo; `--shot <dir>` guarda las capturas.

```
node tools/core-check/small.mjs before=<dir> after=<dir>
```

## `cells.mjs`: líneas de Uniforme que caben en una celda de pixel art, y trazos rellenos más finos que ella

Pone una línea larga, una que cabe en una celda, un toque, una de dos celdas, un contorno que cabe en una y otro largo de 1 px de alto, con cinco tamaños de celda y cuatro grosores, y dice cuántas
celdas pinta cada una y de qué color. `--query pixelgl=0` mide el camino sin GPU.

```
node tools/core-check/cells.mjs before=<dir> after=<dir>
```
