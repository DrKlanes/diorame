# «Espacio»: colocar las capas en profundidad

Documento vivo del encargo. Rama `espacio`, desde `main` en v3.32.16. No se fusiona ni se publica desde aquí.

## Retomar

Si la sesión se corta, empieza por aquí.

- **Dónde:** `C:\Users\Usuario\Desktop\diorame-espacio`, rama `espacio`. Nunca `main`, nunca la carpeta `Desktop\Diorame\`.
- **Fase en curso:** 2 (la ventana). La fase 1 (motor) está cerrada y subida. Ver «Tareas» para lo hecho y lo pendiente.
- **Cómo repetir la prueba reina y los 0 píxeles:** apartado «Cómo se comprobó la fase 1», más abajo.
- **Comprobar antes de seguir:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run e2e`.
- **Regla de parada:** no se pasa a la fase 2 sin la prueba reina y los 0 píxeles contra `main`.
- **Lo que no se toca:** el ciclo de vida del bucle RAF, el trazo en vivo, los tiempos de los handlers de puntero, el tope de 10 capas, la versión y los tags.

## El problema y la idea

Todas las capas están a la misma distancia. Para dejar aire entre dos hay que meter capas vacías, y solo hay 10. «Espacio» es una ventana que enseña las capas en 3D, en ángulo fijo, y deja arrastrar cada una a su sitio.

## Contrato (cerrado)

### 1. Qué es la posición de una capa
- Un número de 0 (fondo) a 9 (frente), con decimales. Por defecto, su número de orden.
- `zIndex` sigue siendo la identidad y el orden de la capa. La posición no se guarda ahí.
- Una sola función pura traduce orden a posición, también con índices fraccionarios (interpolando). Todo el que necesita distancia la usa.

### 2. Dónde se nota
- En Cine, en el modo Diorama, en la mesa (AR) y en lo que se exporta desde Cine.
- En Dibujar el lienzo no cambia. Tampoco en «Plana» ni en el modo animación.
- El gesto de profundidad de Dibujar al cambiar de capa se conserva igual en todas.
- «Separación entre capas» sigue igual y multiplica por encima.

### 3. Reglas
- Las capas no se cruzan: al arrastrar chocan con la vecina (hueco mínimo 0,1). El orden se cambia en el panel de capas.
- Doble toque: vuelve a su sitio de siempre, o lo más cerca que dejen las vecinas. Un botón las devuelve todas.
- Un arrastre es un paso de deshacer. Colocar marca «sin guardar».
- Sin ninguna capa movida, añadir, borrar, duplicar, reordenar y acoplar hacen lo de hoy. Con alguna movida:
  - Reordenar: el contenido cambia de puesto, las posiciones se quedan.
  - Acoplar abajo: el resultado queda en la posición de la de abajo.
  - Borrar: las demás no se mueven.
  - Añadir o duplicar: la nueva va entre la activa y la siguiente, o un paso por delante si es la última. Si no cabe delante, las de detrás se apartan lo justo.

### 4. Archivos
- Campo nuevo y opcional en el `.dior`, solo con alguna capa movida. Un archivo sin él se abre como siempre. Viaja en el autoguardado, al enviar al móvil y en el enlace.
- Al cargar, los valores raros se corrigen (fuera de rango, desordenados, no numéricos, de capas que no existen), siguiendo `utils/safeFields.ts`.

### 5. Cómo se sabe que está bien
- Dibujos de siempre: 0 píxeles de diferencia con `main` en Dibujar, Cine, Diorama y exportaciones.
- Prueba reina: dos capas en las posiciones 0 y 9 se ven en Cine idénticas, píxel a píxel, a esas dos capas con ocho vacías en medio. En todos los presets, con DoF y con niebla.
- Guardar, cerrar y abrir conserva las posiciones. Deshacer y rehacer también.

## Plan técnico

### La pieza central: `src/utils/layerDepth.ts`
- `positionOf(positions, index)`: la función única. Sin posiciones devuelve el índice. Con ellas interpola entre capas vecinas y extrapola fuera de los extremos con paso 1.
- `depthZ(positions, z)`: la misma traducción para una profundidad en unidades (`índice × −150`). Sin posiciones devuelve `z` sin tocarlo, para que los dibujos de siempre den los mismos bits.
- `indexAtPosition`: la inversa, para guardar el punto de interés en el espacio de capas.
- `depthSpan(positions, totalLayers)`: «cuántas capas de fondo tiene la escena» para las cámaras: última posición más uno, o `totalLayers` si no hay ninguna movida. El centro es `(depthSpan − 1) / 2`, es decir, la mitad de la última posición.
- `depthPositions(state)`: las posiciones que ve Cine. `null` en modo animación (el contrato las deja fuera).
- Reglas de colocación, puras y con tests: chocar con la vecina, volver al sitio, hacer hueco al añadir, quitar una entrada al borrar o acoplar, y limpiar lo que llega de un archivo.

### Estado
- `AppState.layerPositions: number[] | null`. `null` = ninguna movida (el estado de siempre). Si tras una operación todas vuelven a su número de orden, pasa a `null`.
- Entra en `HistorySnapshot` (solo cuando no es `null`) y viaja con deshacer y rehacer.
- Acciones: `SET_LAYER_POSITION` (arrastre en vivo, sin paso), `COMMIT_LAYER_POSITIONS` (cierra el arrastre: un paso), `RESET_LAYER_POSITION` (doble toque), `RESET_LAYER_POSITIONS` (botón).
- Las operaciones de capas (añadir, duplicar, borrar, acoplar, importar imágenes) solo tocan las posiciones cuando no son `null`.

### Archivo
- `buildDiorFields` escribe `layerPositions` solo cuando hay alguna movida. `LOAD_PROJECT` lo lee con `readLayerPositions` (`utils/layerDepth.ts`, a la manera de `utils/safeFields.ts`).
- El punto de interés sigue guardando su profundidad en el espacio de capas (índice × −150, con decimales): así acompaña a su capa cuando se mueve, sin tocar el formato.

### Render (núcleo, con el permiso del encargo)
Regla única: `zIndex` identifica; la distancia sale de `depthZ` justo al proyectar. Sitios:
- `renderLayerBody.ts`: profundidad de la capa en Cine, niebla y DoF en «Plana», franja de partículas.
- `renderPipeline.ts`, `cinematicCamera.ts`, `cinemaVideo.ts`: fondo del recorrido y centro de la escena.
- `frameFocus.ts`: foco del DoF, bloqueo a capa, Barrido y foco de Narrativa.
- `cinemaFraming.ts`, `unprojectPoint.ts`, `frameOverlays.ts`, `quantizePixelArtCamera`: encuadre, plano de referencia, marca del punto de interés y ancla del pixel art.
- `StrataCanvas.tsx`: el efecto de los puntos de Narrativa pasa a depender de las posiciones.
- Fase 3: `parallaxFrame.ts`, `viewer/bakeLayers.ts`, `viewer/viewerFxDraw.ts`, `table/`.

No se toca: el bucle RAF, `buildRenderContext`, el trazo en vivo ni los handlers de puntero.

### Ventana (fase 2)
- Componente `Espacio` a la izquierda, centrado en vertical, el mismo en Dibujar y en Cine. Cerrada por defecto.
- Botón en el panel de capas (plegado y desplegado) y otro en Cine junto a «Separación entre capas».
- Vista en ángulo fijo con miniaturas reales (cacheadas: no se rehacen en cada fotograma), carril con diez marcas e imán suave, teclado y lectores de pantalla.

## Decisiones propias (para contar al final)

- **«Plana» y la prueba reina.** El contrato dice que en «Plana» nada se mueve ni se escala, y también que la prueba reina vale «en todos los presets». Las dos cosas no caben a la vez en la geometría de «Plana», que proyecta como Dibujar por número de capa. Se respeta la cláusula 2: en «Plana» el dibujo no cambia; la prueba reina se comprueba en los 11 presets con cámara 3D. La niebla y el DoF de «Plana» sí leen la posición, porque ya leían la profundidad de Cine.
- **Capas fijadas en 3D.** Usan su posición para su propio plano (su tamaño cambia un poco al moverlas), como hoy usan su número de orden.
- **Al añadir sin sitio:** «lo justo» se lee como el hueco mínimo (0,1). La nueva va al frente (9) y las de detrás retroceden solo lo necesario para guardar ese hueco. Entre dos capas pegadas (a 0,1) también se abre el hueco, empujando hacia delante. Nunca quedan dos capas a menos de 0,1.
- **El punto de interés** se sigue guardando en unidades de capa (número de orden × −150, con decimales) y cada lector lo pasa a profundidad. Así acompaña a su capa sin tocar el formato del archivo.
- **«Sin guardar» desde el primer movimiento.** El arrastre marca el dibujo como sin guardar en cuanto mueve algo, no al soltar. Si la capa vuelve a donde estaba, no queda paso de deshacer pero el dibujo sigue marcado. Se hizo así para no añadir una excepción a la lista de `tests/isDirty.test.ts` (los tests que existen no se tocan para que pasen).
- **Archivo desordenado:** se corrige empujando hacia delante (la segunda queda 0,1 por delante de la primera), no reordenando. Las posiciones que faltan son el número de orden de su capa.
- **Tres decimales** por posición.
- **Foco de Narrativa:** entre dos capas, el foco pasa por la posición que hay entre las dos (interpolado), igual que la cámara.
- **Un test existente cambiado, y por qué.** `tests/reducer.smoke.test.ts` cuenta las acciones del reducer (105) y `tests/helpers/actions.ts` las lista: cuatro acciones nuevas obligan a añadir cuatro entradas y a subir la cuenta a 109. Es lo que `CLAUDE.md` pide para toda acción nueva; no se tocó ninguna expectativa de comportamiento.

## Tareas

### Fase 1 · Motor
- [x] `utils/layerDepth.ts` con sus tests.
- [x] Estado, acciones, historial, `isDirty`.
- [x] Operaciones de capas con posiciones.
- [x] Archivo: escribir, leer y sanear.
- [x] Render de Cine y cámaras.
- [x] Prueba reina (números en Vitest, píxeles en navegador).
- [x] 0 píxeles contra `main`.
- [x] Documentación y push.

#### Cómo se comprobó la fase 1
Todo en un Chromium desechable sin GPU (el de Playwright, `--disable-gpu`), contra el servidor de desarrollo local. Nunca en el navegador de Moisés.
- **Prueba reina:** `await __espacioQueen()` (`tools/draw-stress/harness/espacio.js`). 132 fotogramas: 11 presets con cámara 3D × 3 aspectos (niebla + DoF fijado a la capa de delante; niebla + DoF «Barrido» con punto de interés; partículas + pixel art) × 4 momentos. 0 píxeles y misma cámara en todos. Dos autocomprobaciones que fallan como deben: sin posiciones (1 016 282 px distintos) y con la capa de delante en 8,9 (935 946 px). Se miró un fotograma (`shot`) para confirmar que había dibujo: el fondo sale lejos, con niebla y desenfocado.
- **Dibujos de siempre contra `main`:** `main` servido aparte (`git archive main | tar -x` al scratchpad, unión a `node_modules`, `cacheDir` propio, puerto 3001) y la rama en el 3000. Mismas llamadas en los dos, huellas comparadas: `__espacioLegacy()` (156 fotogramas de Cine, cada uno con la cámara que el tick real deja para el siguiente), `__pixcheck` (7 casos de Dibujar), `__pixcheck2` (7), `__cinemaHash` (10: exportación, HQ ×2, animación, Plana) y `__diorRenderHash` (2). Todas idénticas.
- **En números, en cada `npm test`:** `tests/layerDepth.queen.test.ts`.

### Fase 2 · Ventana
- [ ] Vista, carril, imán, teclado, accesibilidad.
- [ ] Botones en Dibujar y en Cine.
- [ ] iPad 1180 × 820 y 820 × 1180; trazos que no se escapan.
- [ ] Prueba de uso real (e2e).

### Fase 3 · Diorama y mesa
- [ ] Visor y mesa respetan las posiciones.

### Fase 4 · Enseñarla en el PC y parar

### Fase 5 · Cierre, después de los ajustes

## Descubierto por el camino

- **El Chromium de Playwright no venía instalado** en esta máquina: `npm run e2e` fallaba con «Executable doesn't exist». Se arregla con `npx playwright install chromium` (una vez por máquina; no toca el repo).
- **Los puntos de Narrativa no se recalculaban** si cambiaba algo que no fuera el dibujo o las capas fijadas. Ahora dependen también de las posiciones.
- **El punto de interés no se reajusta al añadir o borrar capas por debajo de él** (ya pasaba en `main`: guarda una profundidad, no un número de capa). No se ha tocado: está fuera del encargo. Con «Espacio» sí acompaña a su capa cuando esta se mueve.
- **Adelante, Espiral, Pulso y Giro** solo leen la profundidad de la escena para saber dónde dar la vuelta (1000 por detrás del fondo). Los otros siete giran alrededor del centro o pasan por las capas.
- **El servidor de desarrollo resuelve todos los `import()` que ve en un archivo**, también en los arneses: un arnés que quiera correr en `main` y en la rama no puede importar a la vista un módulo que en `main` no existe (`espacio.js` lo hace con `new Function`).
- **Capa 0 es −0** en unidades de capa (0 × −150). No afecta al dibujo; solo a un test que compare con `Object.is`.
