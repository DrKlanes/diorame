# «Espacio»: colocar las capas en profundidad

Documento vivo del encargo. **Publicado en v3.33.0 (23 dic 2026)**, tras una auditoría independiente; sus arreglos, en REFERENCE.md, Apéndice C, 3.33.0. Las animaciones entran en la v3.35.0: «Los fotogramas de una animación», al final. Lo de abajo cuenta cómo se hizo, en la rama `espacio`, desde `main` en v3.32.16.

## Retomar

Si la sesión se corta, empieza por aquí.

- **Dónde:** `C:\Users\Usuario\Desktop\diorame-espacio`, rama `espacio`. Nunca `main`, nunca la carpeta `Desktop\Diorame\`.
- **Estado:** terminado y publicado en v3.33.0. Lo que queda abierto: `docs/ux-debt.md`, «Espacio».
- **Cómo repetir la prueba reina y los 0 píxeles:** apartado «Cómo se comprobó la fase 1», más abajo. La ventana: «Cómo se comprobó la fase 2». Diorama y mesa: «Cómo se comprobó la fase 3».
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
- En Dibujar el lienzo no cambia. Tampoco en «Plana».
- En una animación (ampliado en v3.35.0, petición de Moisés): cada fotograma se ve en su posición, en Cine y en lo que se exporta, y las capas con chincheta en la suya. Con la animación plana, no cambia nada.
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
- `depthPositions(state)`: las posiciones que ve Cine. `null` con la animación plana (`isAnimationFlat`; hasta v3.35.0, en todo el modo animación).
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
- Componente `Espacio`, el mismo en Dibujar y en Cine. Cerrada por defecto. Dónde se abre y con qué botón: «Dónde vive la ventana», abajo (la colocación de la fase 2, a la izquierda y con un botón propio en cada modo, quedó sustituida).
- Vista en ángulo fijo con miniaturas reales (cacheadas: no se rehacen en cada fotograma), carril con diez marcas e imán suave, teclado y lectores de pantalla.
- **Piezas:** `components/strata/espacio/EspacioPanel.tsx` (ventana y botón), `EspacioStage.tsx` (lo que se ve y los gestos), `utils/espacioGeometry.ts` (geometría pura), `hooks/useLayerThumbs.ts` (miniaturas), `hooks/useEspacioOpen.ts` (abierta o cerrada). La ventana no guarda posiciones: lee `state.layerPositions` y despacha las cuatro acciones de la fase 1.
- Cómo funciona, entera: `src/REFERENCE.md` §6 «Depth positions», «The window».

### Dónde vive la ventana (decisión final de Moisés, 23 dic 2026)
Sustituye a la colocación de la fase 2 y a las opciones del informe que se le dio.
- **Dibujar:** «Espacio» es el panel de capas desplegado. La flecha de la píldora de capas abre la ventana, pegada a la izquierda de la píldora (6 px, el hueco de los paneles). La píldora sigue visible y sus botones actúan sobre la capa elegida en la ventana. Sin botón propio.
- **Modo animación:** en Dibujar, la flecha despliega la lista de fotogramas, con el aspecto de la ventana desde v3.35.0. En Cine, la ventana.
- **Cine:** la píldora de encuadre va abajo a la izquierda, hermana de la de Dibujar: Formato, «Centrar vista» y «Espacio». La ventana se abre justo encima, alineada a la izquierda, sin acciones de capa.
- **La chincheta** (fijar capa) va dentro de la ventana, abajo a la derecha, para la capa elegida, en los dos modos.
- **Arrastrar solo cambia la distancia.** El orden se cambia con las flechas de subir y bajar de la píldora, y la ventana lo enseña: las dos hojas se cruzan (280 ms), cada una con su dibujo.
- **Un solo «abierto»** para los dos modos: cambiar de modo con la ventana abierta la deja abierta, en el sitio de ese modo.
- **Deshacer y rehacer en Cine:** las flechas salen también ahí y solo cruzan pasos de colocar capas o del marco de Formato de Cine.
- **Piezas:** `layers/LayersPanel.tsx` (la flecha), `espacio/EspacioPanel.tsx` (la banda de cada modo), `viewport/POIPill.tsx` (la píldora de Cine y sus avisos), `ControlsV2.tsx` (dónde va la píldora), `utils/panelLayout.ts` (`VIEW_PILL`, `LAYER_PILL`), `hooks/useIsCameraBarCompact.ts` (`useIsCameraBarNarrow`), `state/history.ts` (`canUndo`, `canRedo`), `topbar/DocumentPill.tsx` y `hooks/useKeyboardShortcuts.ts` (quién pregunta).

## Decisiones propias (para contar al final)

- **Cómo se ve un cambio de orden.** Los números son puestos y no se mueven; lo que cambia de puesto es el dibujo. Cada hoja sale de donde estaba su dibujo y llega a su puesto nuevo, y su miniatura viaja con ella al momento (si no, durante un instante se vería el dibujo equivocado). Se reconoce un dibujo por su primera forma. Solo cuando el número de capas no cambia: al borrar, añadir o acoplar no hay cruce que enseñar.
- **La chincheta, del tamaño de los demás botones** (30 px, icono de 18), encendida y clavada cuando la capa elegida está fijada; apagada, la chincheta sin clavar. Son los dos iconos que ya usaba la lista. En el boceto salía enorme; aquí pesa lo mismo que «Repartir».
- **Los puntos de capas se esconden con la ventana abierta** (propuesta de Moisés «a valorar»): la ventana ya enseña cuántas capas hay y deja elegir una, y así la píldora queda pegada al borde. Plegada, los puntos vuelven.
- **La ventana comparte el centro de la píldora de capas y, si la paleta crece, cede hacia arriba.** Con «Degradado» la paleta gana 40 px: la ventana sube lo justo en vez de encogerse o pisarla. Solo se encoge (hasta el 60 %) si no cabe entre la barra superior y la paleta.
- **Abierto o cerrado ya no se recuerda entre visitas en el panel de capas.** Antes la lista desplegada se recordaba (`localStorage`); ahora el panel desplegado es la ventana, que siempre arranca cerrada. En modo animación, la lista sigue el mismo «abierto».
- **La regla de deshacer en Cine vive en quien pulsa, no en el reducer.** Las flechas y el teclado preguntan `canUndo` / `canRedo` antes de despachar. Puesta en el reducer rompía una prueba que ya existía: el toque de dos dedos en «Plana» deshace cualquier paso (`flat/touch2/tap/undo`). Esa prueba no se tocó, y el toque en «Plana» sigue como estaba. En Cine 3D los toques de dos y tres dedos son de la cámara, como antes.
- **El marco de Formato de Dibujar no se cruza desde Cine.** Cada modo tiene su marco; desde Cine solo se deshace el suyo. Un paso de Formato sin modo anotado (archivos de antes) se toma por uno de Cine.
- **Qué cuenta como «colocar capas»:** un paso con las mismas formas y el mismo número de capas que el anterior y otras posiciones. Añadir o duplicar una capa con posiciones movidas cambia las dos cosas y no se cruza desde Cine.
- **«Centrar vista» apagada también enseña su ayuda.** Un botón apagado de Diorame no recibe el puntero, así que la ayuda va en un envoltorio: es justo cuando hace falta leer «Doble toque para encuadrar».
- **Los avisos de Cine son un toast, tres veces por clase** (doble toque, Narrativa, Plana), contadas en `localStorage`. Es la regla de comunicación de Diorame para lo que no bloquea, y vale en táctil, donde no hay ayuda al pasar el ratón.
- **Por debajo de 1010 px de ancho la píldora de Cine sube una fila**, junto a los deslizadores: la fila de presets (741 px, centrada) no le deja sitio. La barra de Cine sigue en dos filas por debajo de 1340 px.
- **Sin subir versión.** «Una sola versión al final» se entiende como la subida única al fusionar; el encargo original prohíbe subirla y poner tags en esta rama.

- **«Plana» y la prueba reina.** El contrato dice que en «Plana» nada se mueve ni se escala, y también que la prueba reina vale «en todos los presets». Las dos cosas no caben a la vez en la geometría de «Plana», que proyecta como Dibujar por número de capa. Se respeta la cláusula 2: en «Plana» el dibujo no cambia; la prueba reina se comprueba en los 11 presets con cámara 3D. La niebla y el DoF de «Plana» sí leen la posición, porque ya leían la profundidad de Cine.
- **Capas fijadas en 3D.** Usan su posición para su propio plano (su tamaño cambia un poco al moverlas), como hoy usan su número de orden.
- **Al añadir sin sitio:** «lo justo» se lee como el hueco mínimo (0,1). La nueva va al frente (9) y las de detrás retroceden solo lo necesario para guardar ese hueco. Entre dos capas pegadas (a 0,1) también se abre el hueco, empujando hacia delante. Nunca quedan dos capas a menos de 0,1.
- **El punto de interés** se sigue guardando en unidades de capa (número de orden × −150, con decimales) y cada lector lo pasa a profundidad. Así acompaña a su capa sin tocar el formato del archivo.
- **«Sin guardar» desde el primer movimiento.** El arrastre marca el dibujo como sin guardar en cuanto mueve algo, no al soltar. Si la capa vuelve a donde estaba, no queda paso de deshacer pero el dibujo sigue marcado. Se hizo así para no añadir una excepción a la lista de `tests/isDirty.test.ts` (los tests que existen no se tocan para que pasen).
- **Archivo desordenado:** se corrige empujando hacia delante (la segunda queda 0,1 por delante de la primera), no reordenando. Las posiciones que faltan son el número de orden de su capa.
- **Tres decimales** por posición.
- **Foco de Narrativa:** entre dos capas, el foco pasa por la posición que hay entre las dos (interpolado), igual que la cámara.
- **Abierta o cerrada es cosa de la sesión, no del dibujo.** Vive en un almacén propio (`useEspacioOpen`), no en el estado: ni archivo, ni deshacer, ni «sin guardar», y siempre cerrada al arrancar. Así no hizo falta una acción nueva.
- **El ángulo.** Carril en diagonal, del fondo (arriba a la izquierda) al frente (abajo a la derecha), 12 × 20 px por posición; hojas inclinadas 13°. Como el boceto.
- **El imán.** A menos de 0,14 de una marca la capa cae en la marca; fuera, se mueve de 0,05 en 0,05. Se puede dejar una capa entre dos marcas sin pelearse con él.
- **Un toque va a esa capa** (como los puntos del panel de capas); doble toque la devuelve a su sitio.
- **Hojas de cristal.** Casi transparentes, para que se vea el dibujo de las de detrás. Al coger una capa, las de delante se aclaran: así se ve una capa tapada.
- **Capas juntas.** Sus números se separan a lo largo del carril, lo justo para verse todos, cada uno con una línea fina a su hoja. Un primer intento (apartarlos hacia un lado) tapaba números con cuatro capas juntas y se descartó.
- **Oculta, fijada, vacía.** Oculta: hoja tenue, ojo tachado y número con borde discontinuo. Fijada en 3D: chincheta en la hoja; se arrastra igual (su posición cuenta para su propio plano). Vacía: contorno discontinuo.
- **Un ojo por capa y una letra para Degradado y Fade, los dos en el número (decisión de Moisés, 23 dic 2026).** Los pidió tras probar la ventana. El ojo va a la izquierda de cada número: gris suave, y tachado y oscuro en la capa apagada. Zona de toque de 28 × 20 px: el alto lo limita el paso del carril (20 px por posición). La letra es la inicial del nombre que la paleta da al modo (D o F; en inglés G o F), solo para Degradado y Fade, porque plano es lo normal y la vacía ya se ve. Va en una píldora de 11 × 10 px fijos sobre el borde del número, arriba a la derecha, con el estilo de la etiqueta de la lista de capas (`LayerRow`): violeta de marca sobre lavado violeta, contorno fino, papel debajo. Mitad de tamaño que el número, que es lo que manda. **Por qué en el número y no en la hoja:** los números son lo único de la ventana que nunca se amontona (se separan a lo largo del carril), así que lo que cuelga de ellos se lee igual con las capas separadas que juntas. **Camino hasta aquí, para no repetirlo** (todo montado en el componente real y juzgado por Moisés sobre tableros): pestaña por fuera de la esquina de la hoja (elegida primero; se apilaba con capas juntas), dos alturas para D y F (la hoja de delante tapa la de más abajo: solo hay 20 px libres), D rellena y F hueca (no se pidió), píldora dentro de la esquina (más clara, pero se apila igual y pisa el dibujo), pestañas de carpeta a lo largo del borde de arriba (con capas juntas se leen todas, pero no se sabe cuál es de cuál y separadas caen sobre los dibujos), una muestra de color en vez de letra (a ese tamaño no se distingue degradado de fade) y la letra suelta entre dos números (no se sabía de cuál era; montada sobre el borde del círculo sí). Piezas: `espacio/EspacioMarks.tsx`.
- **Qué enseña cada hoja.** Toda la tinta de todas las capas, o el marco de Formato si lo hay. Hasta la primera revisión era la vista de Dibujar a zoom 1; Moisés vio que así no salía lo dibujado fuera de la vista inicial, que es parte del lenguaje de Diorame. A cambio, en un dibujo muy extendido cada capa se ve más pequeña. **Validado por Moisés el 23 dic 2026** sobre el tablero antes/después.
- **Pulsable frente a informativo (ajuste tras la revisión de Moisés).** Lo que se pulsa lleva icono; lo que informa es texto gris sin icono. «Repartir» es un `DiActionButton` con icono; «Fondo» y «Frente» se quitan (decisión de Moisés: se descubre con el uso; el boceto del encargo los llevaba); el carril es una regla con marcas, no puntos; abajo solo la pista. El icono de «Repartir» es el de separación de la mesa (`spread-1`). **Validado por Moisés el 23 dic 2026**, con «Fondo» y «Frente» fuera.
- **Teclado.** Abajo y Derecha llevan la capa hacia el frente, que es hacia donde corre el carril; Arriba e Izquierda, hacia el fondo. Un paso de deshacer por tanda de teclas.
- **Modo animación:** hasta v3.35.0 el botón se apagaba y la ventana se escondía; ahora solo con la animación plana. En «Plana», sin animación, sigue disponible, porque la niebla y el DoF sí las leen.
- **La barra de Cine en dos filas por debajo de 1340 px** (antes 1300). Con el botón nuevo la fila única mide 1289 px y a 1301 quedaban 6 px a cada lado.
- **En el panel de capas desplegado el botón va en una fila propia, con su nombre.** En la fila de las cinco acciones no cabía, y la lista de capas cede 44 px para hacerle sitio.
- **El Diorama y la mesa leen las posiciones siempre que el archivo las traiga**, también en un dibujo dejado en modo animación: los dos enseñan las capas como una pila (ya lo hacían), así que ahí las posiciones sí significan algo.
- **La prueba reina en el Diorama no es de 0 píxeles, y se dice.** El reparto sale idéntico número a número; los píxeles quedan a 8 niveles de 255 como mucho porque el visor pinta cada capa con la lupa de Dibujar de su número de orden. Para igualarlos habría que cambiar cómo pinta el visor, y eso movería los dibujos de siempre: no se tocó.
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
- [x] Vista, carril, imán, teclado, accesibilidad.
- [x] Botones en Dibujar y en Cine.
- [x] iPad 1180 × 820 y 820 × 1180; trazos que no se escapan.
- [x] Prueba de uso real (e2e).
- [x] Fluidez en Cine con 10 capas; miniaturas que no se rehacen.
- [x] Documentación y push.

#### Cómo se comprobó la fase 2
Chromium desechable (el de Playwright) contra el servidor local. Guiones de un solo uso, fuera del repo; lo que queda en el repo son `tests/espacioGeometry.test.ts` y `e2e/espacio.spec.ts`.
- **A la vista:** capturas en 1366 × 900, 1180 × 820 (Cine, barra en dos filas) y 820 × 1180 (Dibujar), claro y oscuro, con 1, 7 y 10 capas, con capas juntas, una oculta y una en mano. La ventana no pisa ninguna barra.
- **Uso real (`e2e/espacio.spec.ts`, en cada `npm run e2e`):** abrir, arrastrar una capa hasta el final, la vecina se para a 0,1, deshacer y rehacer (un arrastre, un paso), guardar, reabrir, doble toque, flechas, «Repartir», cerrar. Dibujar con la ventana abierta. En Cine la imagen sigue cambiando con una capa cogida.
- **Dedo y lápiz** (eventos táctiles y de lápiz simulados): arrastrar un número y una hoja, doble toque. Trazos medidos en el archivo guardado, no en capturas: el que empieza sobre la ventana no deja nada; el que la cruza tiene sus 15 puntos y 539 px de 539.
- **Fluidez** (10 capas, Cine, 1180 × 820, tres rondas de 3 s): con GPU 60 fps quieto, arrastrando una capa y arrastrando «Separación entre capas». Sin GPU: 26 quieto, 24 a 27 arrastrando una capa, 24 arrastrando «Separación». Arrastrar en la ventana cuesta lo mismo que el control que ya había.
- **Miniaturas:** contando los lienzos que crea la página: 69 al abrir la ventana con 7 capas, 0 durante un arrastre de 41 movimientos, 10 tras un trazo en una capa (solo se rehace esa).

### Fase 3 · Diorama y mesa
- [x] Visor y mesa respetan las posiciones.
- [x] 0 píxeles contra `main` en dibujos sin capas movidas.
- [x] Tests, documentación y push.

#### Cómo se comprobó la fase 3
- **En números, en cada `npm test`:** `tests/espacioViewer.test.ts`.
- **En píxeles:** `await __espacioViewer()` (`tools/draw-stress/harness/espacio.js`, Chromium sin GPU): tres capas en 0, 2 y 9 contra esas tres con siete vacías en medio, con y sin punto de interés. Visor: mismo reparto, la capa que conserva su número idéntica (0 valores distintos), las otras dos a 13 y 16 niveles como mucho en su mapa y 8 en el fotograma. Mesa: mismos planos (−0,1 / −0,0556 / 0,1 m). Autocomprobaciones: sin posiciones y con la de delante en 8,9, reparto distinto y más de 200 niveles.
- **Dibujos de siempre contra `main`** (el mismo montaje de la fase 1, puertos 3001 y 3000): `__espacioViewerLegacy()`, 90 huellas idénticas.
- **A la vista:** el Diorama de la escena de ejemplo sin mover y con las tres capas de delante llevadas a 5,5, 7 y 9; y la misma escena con capas vacías en medio abierta en `main` y en la rama (captura idéntica).
- **Sin probar:** la mesa con cámara de verdad.

### Fase 4 · Enseñarla en el PC y parar
- [x] Una sola versión, en el servidor local (`npm run dev -- --open false`, `localhost:3000`).
- [x] Lista corta de qué probar, en el mensaje a Moisés.
- [x] Saber si se puede abrir en el iPad por la red de casa sin publicar: sí, pero solo por `https` (ver abajo).
- [ ] Esperar su veredicto. **No se sigue sin él.**

#### El iPad por la red de casa
- **Por `http` y la IP del PC no funciona** (probado con un navegador de pruebas y un nombre que no es `localhost`): fuera de `localhost` el navegador no da `crypto.randomUUID` sin conexión segura, y la app ni empieza a dibujar («crypto.randomUUID is not a function»). Vale igual para `npm run dev -- --host`.
- **Por `https` con un certificado hecho en el PC sí** (misma prueba: empezar, un trazo, abrir Espacio, mover una capa, Cine y Diorama, sin errores de la app). Se sirve la carpeta `build` tal cual, sin el trabajador de servicio, para que cada recarga traiga lo último. El servidor y el certificado son temporales y viven fuera del repo.
- **Sin probar en un iPad de verdad.** Safari avisará de que el certificado no es de confianza y habrá que aceptarlo una vez; Windows preguntará si deja pasar a Node por el cortafuegos.

### Fase 5 · Cierre, después de los ajustes
- [x] Doble toque con dedo y Pencil; miniatura tras «Nuevo».
- [x] Las hojas enseñan toda la tinta (validado).
- [x] Pulsable frente a informativo; sin «Fondo» ni «Frente» (validado).
- [x] Decisión final de ubicación: deshacer y rehacer en Cine; píldora de Cine abajo a la izquierda y ventana encima; en Dibujar, la ventana junto a la píldora de capas; chincheta en la ventana; el cambio de orden se ve.
- [x] Ojo por capa junto al número y letra D / F sobre el borde del número, con el estilo de la etiqueta de la lista (validado por Moisés sobre el tablero).
- [x] Probado por Moisés en el PC y en el iPad (23 dic 2026). Sin probar en un aparato: la mesa con cámara y la rueda con trackpad.
- [x] Al fusionar: versión, tag y la nota para `contexto-producto.md` (v3.33.0).

#### Qué ofrecía la lista desplegada y dónde queda (fuera del modo animación)
- **Elegir capa:** en la ventana, un toque en la hoja o en el número. Sigue.
- **Subir y bajar, duplicar, acoplar, borrar, añadir, importar imagen, ojo:** en la píldora, sobre la capa elegida. Siguen.
- **Reordenar arrastrando una fila a cualquier puesto, de un gesto:** se pierde. Ahora son las flechas, de puesto en puesto.
- **Ojo de una capa sin elegirla, de un toque:** vuelve. Cada número de la ventana lleva su ojo.
- **Chincheta de una capa sin elegirla, de un toque:** se pierde. Hay que elegirla antes (dos toques): la chincheta está en la ventana, para la capa elegida.
- **Etiqueta del modo de color de cada capa** (Plano, Degradado, Fade, Vacía): vuelve en corto. Degradado y Fade llevan su inicial sobre el número; plano no lleva nada y la vacía se ve por su contorno.
- **Nombre «Capa n» y recuento «n/10»:** queda el número en la ventana y el «n/total» de la píldora; los lectores de pantalla siguen oyendo «Capa n».
- **Teclado:** en la lista, las flechas iban de fila en fila y Enter elegía. En la ventana se llega a cada capa con Tab, Enter o Espacio la elige, y las flechas mueven su profundidad. No hay flechas para saltar de capa en capa.
- **Lectores de pantalla:** la lista era una lista de opciones con la elegida marcada; la ventana es un grupo de controles deslizantes, uno por capa, con su posición.

### Añadido de cierre · Pellizcar en Cine cambia la distancia de la cámara (23 dic 2026)

- [x] Pellizco de dos dedos en los presets con cámara propia: mueve el valor del deslizador de Distancia, con sus topes; separar acerca. Proporcional: lo que el preset mira se ve tantas veces más grande como se separan los dedos.
- [x] Centro quieto, dos dedos que viajan juntos, levantar un dedo y doble toque: comprobados con toques reales del navegador.
- [x] Rueda y trackpad, igual, en los mismos presets.
- [x] Narrativa: la Distancia, atenuada y sin tocar (decisión de Moisés al probarlo: ahí el valor se movía y la imagen no).
- [x] Pruebas nuevas (`tests/cinemaDistance.test.ts`, dos en `e2e/cinema.spec.ts`); ninguna anterior tocada.
- [x] Probado por Moisés (23 dic 2026): «testado, pasa perfecto». Con un trackpad de verdad, sin confirmar.

**Decisiones propias de este añadido:**

- **El pellizco va en una pieza nueva al lado de los gestos del lienzo, no dentro.** Había permiso para tocar los manejadores táctiles, pero una prueba ya fijada (`cinema/forward/touch-is-ignored`) dice que esos manejadores no hacen nada con un toque en un preset, y ningún commit de comportamiento anterior había cambiado nunca la referencia de un gesto ya fijado. Con la pieza aparte esa prueba sigue siendo verdad de lo que mide (esos manejadores), los 194 gestos salen idénticos, y Dibujar, Libre y Plana no se han podido mover ni por error. Lo que hay que saber: el nombre de esa prueba ya no describe la app entera, solo esos manejadores.
- **Proporcional al tamaño en pantalla, no a las unidades del deslizador.** Dedos al doble, escena al doble (medido sobre el plano que el preset mira). La escala de Libre (toda la gama con un tercio de gesto) no se copió.
- **Un margen de 10 px antes de empezar**, para que dos dedos que arrastran sin querer separarse no muevan nada; el pellizco se ancla al salir de ese margen, así que no hay salto al empezar.
- **La rueda cuenta por tamaño de paso**: un punto de ratón, un 10 % (como en Dibujar); un trackpad, que manda muchos pasos pequeños, no se dispara. Sin probar con un trackpad de verdad.
- **Los topes de la Distancia, en un solo sitio** (`VIEW_ZOOM_RANGE`), que leen el deslizador y los gestos nuevos.
- **No se cambió el aviso «Doble toque para encuadrar»** para nombrar el pellizco: es el gesto que la gente prueba sola.

### Después de «Espacio» · Arrastrar el encuadre en los presets (rama `encuadre`, publicada en la v3.34.0, 23 dic 2026)

Tarea aparte, en su rama, salida de `eef5f225`. Probada por Moisés el 23 dic 2026 en PC y en tableta: «se siente genial», el desplazamiento y el zoom.

- [x] Un dedo, Pencil o ratón (izquierdo o central, cursor de mano) desplazan la cámara en paralelo a la pantalla; el preset sigue.
- [x] Dos dedos desplazan y acercan a la vez (sustituye a «dos dedos que viajan juntos no hacen nada»).
- [x] La capa agarrada sigue al dedo; sin tinta debajo, el plano que mira el preset. Capas fijadas en 3D, quietas.
- [x] El arrastre no enseña la cruz. «Centrar vista» se enciende con solo arrastrar.
- [x] Sin dato nuevo: es el punto de interés en X e Y. Se guarda y sale en vídeo y Diorama.
- [x] Tope, mínimo de distancia, cámara rotada, de uno a dos dedos sin salto, pixel art sin temblor.
- [x] Narrativa no hace nada; Plana igual; Libre igual salvo el sentido de su pellizco y su rueda (commit aparte).
- [x] Ayuda de «Centrar vista» y aviso de las primeras veces, en los dos idiomas.
- [x] Probado por Moisés con la mano, en PC y en tableta (23 dic 2026).
- [x] **El doble toque, fuera de los presets** (decisión de Moisés al probarlo, 23 dic 2026). Se queda en Libre; en Narrativa tampoco actúa ya. Lo que se pierde, en `docs/ux-debt.md`.
- [x] Probado por Moisés sin el doble toque (23 dic 2026): aprobado.

**Decisiones propias de esta tarea:**

- **Paso a paso, no posición absoluta.** Cada evento calcula cuánto mover el punto para que lo que estaba bajo el dedo siga bajo el dedo, sobre el fotograma que hay en pantalla. El movimiento propio del preset no se descuenta: sigue encima.
- **Un solo gesto para uno y dos dedos** (`useCinemaGesture` sustituye a `useCinemaPinch`): pasar de uno a dos sin salto exige una sola cuenta. El pellizco aprobado no cambia de escala ni de topes.
- **Con dos dedos el zoom queda bajo los dedos**, como en Dibujar. Por eso un pellizco fuera del centro mueve también el encuadre.
- **La capa agarrada se fija al posar el dedo** y vale para todo el gesto.
- **Márgenes:** 10 px para dedo y lápiz, 4 px para ratón. **Tope:** se puede sacar el dibujo hasta dejar un décimo de pantalla. **Distancia mínima:** 250, el punto donde el render empieza a desvanecer una capa.
- **Pixel art por píxeles enteros.** No estaba pedido así; salió de medir el temblor.
- **Botón central en un preset:** se le quita al manejador viejo, que movía la vista de Dibujar sin que se viera (medido: 100 px de arrastre, 100 px de vista desplazada al volver a Dibujar). La v3.33.1 lo cortó también por su lado, en el reducer; las dos cosas conviven.
- **Textos:** en los presets, el mismo aviso que en Plana, «Arrastra · pellizca para zoom», porque son los mismos gestos; en Libre, «Doble toque para encuadrar», como antes.
- **Narrativa también pierde el doble toque.** No estaba pedido con esas palabras: allí dejaba un punto que la vista no usa, con «Centrar vista» apagado, y el punto aparecía al cambiar de preset.
- **El doble toque de Libre se fijó antes de tocar nada:** los mismos 13 gestos que estaban fijados en Adelante y Arco, pasados a Libre con el código anterior; tras el cambio salen idénticos.

## Descubierto por el camino

- **Una regla de deshacer puesta en el reducer cambia también los gestos que despachan `UNDO`.** El toque de dos dedos en «Plana» deshace cualquier paso y lo fija `tests/handlers.characterization.test.ts` (`flat/touch2/tap/undo`): la regla de Cine tuvo que ir en quien pulsa (flechas y teclado), no en el reducer.
- **`travelTo` reescribía `state.camera` (z y giro) en cada deshacer.** En Dibujar es lo correcto; en Cine `state.camera` es la reserva del encuadre y no debe moverse. Ahora en Cine se deja como está.
- **La prueba de textos toma por texto visible una palabra suelta en una variable** (`'doubleTapHint'`): las claves se citan enteras (`'viewport.cinema.doubleTapHint'`).
- **Un botón apagado de Diorame no recibe el puntero**, así que tampoco enseña su ayuda: si la ayuda importa justo cuando está apagado, va en un envoltorio.
- **Al medir la ventana en una prueba, `role=group` es el contenido, no el panel:** el panel mide 26 px más (relleno y borde).
- **El panel de capas desplegado guardaba su estado en `localStorage` (`diorame-layers-expanded`).** Ya no se lee; la clave vieja se queda en el navegador de quien la tuviera, sin efecto.

- **El Chromium de Playwright no venía instalado** en esta máquina: `npm run e2e` fallaba con «Executable doesn't exist». Se arregla con `npx playwright install chromium` (una vez por máquina; no toca el repo).
- **Los puntos de Narrativa no se recalculaban** si cambiaba algo que no fuera el dibujo o las capas fijadas. Ahora dependen también de las posiciones.
- **Una captura no sirve para ver un trazo fino.** A tamaño real el trazo por defecto es casi invisible en una captura, y según la velocidad no se ve nada: parecía que un trazo que cruzaba la ventana se cortaba. No se cortaba (pasaba igual con la ventana cerrada). Los trazos se comprueban en el archivo guardado: número de puntos y recorrido.
- **Sin las marcas de «ya visto» en `localStorage`, el recorrido de bienvenida tapa el lienzo** y ningún gesto simulado llega: un guion propio tiene que ponerlas, como hace `e2e/app.ts`.
- **Un panel hijo con `pointer-events: auto` no hereda el «no tocar» de `ControlsV2` durante un trazo.** La ventana lo apaga ella misma mientras `state.isDrawing`.
- **El visor pinta cada capa con la lupa de Dibujar de su número de orden** (`viewer/layerCanvas.ts`): la misma capa en otro número sale unos niveles distinta. Ya era así; por eso la prueba reina del Diorama compara el reparto y acota los píxeles.
- **En el Diorama, una escena muy separada enseña una línea del fondo en el borde inferior.** Pasa igual en `main` con capas vacías en medio. Anotado en `docs/ux-debt.md`.
- **Los guiones propios que abren un archivo tienen que quitar el selector de archivos moderno** (`showOpenFilePicker`), como hace `e2e/app.ts`: si no, no hay diálogo que rellenar.
- **[POR CONFIRMAR] Pincel que «vuelve a un preset» en cada capa nueva con la ventana abierta** (Moisés, iPad, 23 dic 2026, lienzo nuevo). Medido: tras «Nuevo» el pincel conserva el grosor y el modo de la capa en la que se estaba (en la escena de ejemplo, capa 7: Uniforme, 2); pasa igual sin la ventana y `clearCanvas` no lo toca en esta rama. Lo de volver a ese par en cada capa nueva **no se ha reproducido**: cuatro guiones, el último de 22 pasos (trazos, «+», arrastres y toques en la ventana, deshacer, capa siguiente, cerrar), con el par estable en todos. **Lo que no es la causa:** `ADD_LAYER` (copia el par vigente), `clearCanvas` (vacía `layerBrushSettings`), las acciones de posición (no tocan el pincel) ni las miniaturas (no despachan). Siguiente paso: el `.dior` guardado justo cuando ocurra, que lleva el par de cada capa.
- **Un toque simulado no se mueve; uno de verdad sí.** Las pruebas con dedo simulado bajaban y subían en el mismo píxel, y el doble toque pasaba. En el iPad no funcionaba: cada toque real se mueve unos píxeles. Una prueba de toque se hace con un toque que se mueve (`e2e/espacio.spec.ts`, «with a finger or a Pencil»).
- **«Nuevo» pregunta «¿Borrar lienzo?» siempre**, también con la escena de ejemplo sin tocar: una prueba que lo pulse tiene que aceptar el diálogo.
- **La escena de ejemplo se sale mucho de la pantalla.** Por eso las miniaturas empezaron enseñando solo la vista de Dibujar; resultó peor (cortaba lo dibujado fuera) y ahora enseñan toda la tinta.
- **El panel de capas desplegado ya recortaba la lista con 10 capas en 1180 × 820** antes de este trabajo (9 filas de 10, con desplazamiento). Ahora enseña 7 y media.
- **El punto de interés no se reajusta al añadir o borrar capas por debajo de él** (ya pasaba en `main`: guarda una profundidad, no un número de capa). No se ha tocado: está fuera del encargo. Con «Espacio» sí acompaña a su capa cuando esta se mueve.
- **Adelante, Espiral, Pulso y Giro** solo leen la profundidad de la escena para saber dónde dar la vuelta (1000 por detrás del fondo). Los otros siete giran alrededor del centro o pasan por las capas.
- **El servidor de desarrollo resuelve todos los `import()` que ve en un archivo**, también en los arneses: un arnés que quiera correr en `main` y en la rama no puede importar a la vista un módulo que en `main` no existe (`espacio.js` lo hace con `new Function`).
- **Capa 0 es −0** en unidades de capa (0 × −150). No afecta al dibujo; solo a un test que compare con `Object.is`.

- **En Libre, el pellizco y la rueda van al revés que en Dibujar y que en los presets** (ya pasaba; medido el 23 dic 2026): separar los dedos y girar la rueda hacia arriba ALEJAN la cámara, y con muy poco gesto se recorre toda la gama. Corregido el sentido en la v3.34.0 (la escala no).
- **En Narrativa el deslizador de Distancia se dejaba tocar y no hacía nada visible**: esa cámara se coloca descontando la distancia (`poseZAt`). Ahora queda atenuado.
- **Un doble toque simulado que tarda más de 300 ms no es un doble toque.** Enviar cada toque y esperar la respuesta antes del siguiente daba 330 a 370 ms entre dedos, y la prueba «no encuadra» pasaba sin demostrar nada. Hay que mandarlos seguidos, sin esperar, y comprobar antes que con UN dedo sí encuadra.
- **En la entrada táctil del navegador de pruebas, «soltar» con una lista de puntos suelta ESOS puntos**, no los que faltan: una prueba que quería levantar un dedo levantaba el otro y luego «aparecía» un dedo nuevo.
- **Varios movimientos de dedo enviados en el mismo fotograma llegan como uno solo.** Una prueba de pellizco necesita una pausa entre pasos.
- **Un arrastre a velocidad constante esconde el temblor del pixel art.** La rejilla redondea el retraso de un fotograma entre el punto y la cámara: a velocidad fija redondea siempre igual y no se ve nada; con una mano de verdad, que cambia de velocidad, salta un píxel adelante y atrás. Una prueba de arrastre que busque temblores mueve el dedo a velocidad variable, un paso por fotograma, desde dentro de la página.
- **En el navegador de pruebas sin pantalla, `requestAnimationFrame` corre mucho más deprisa que los toques enviados desde fuera** (unos 250 por segundo): una medida «fotograma a fotograma» con toques externos ve escalones que no existen. El dedo se mueve desde dentro de la página.
- **El botón central en un preset movía la vista de Dibujar a escondidas** (ya pasaba): al volver a Dibujar, el lienzo aparecía desplazado.
- **El nombre accesible de «Exportar vídeo» no es exactamente ese texto:** un guion propio lo encuentra por su texto, no por su nombre exacto.
- **El Chromium de Playwright no codifica vídeo; el Chrome instalado sí.** Para ver un vídeo exportado: `chromium.launch({ channel: 'chrome' })`, que arranca con un perfil vacío propio, y leer el primer fotograma que llega al codificador.

## Los fotogramas de una animación (v3.35.0, 23 dic 2026)

Petición de Moisés, tras descubrir que en Cine la animación apagaba Espacio y que en Dibujar salía la lista antigua: que cada fotograma pueda estar a otra profundidad. Alcance: Cine y sus exportaciones. El modo Diorama y la mesa siguen enseñando las capas como una pila; reproducir animaciones ahí es una idea aparte, sin empezar.

**Qué hace:** REFERENCE.md §6 «Depth positions». En una línea: las posiciones valen siempre en Cine salvo con la animación plana.

**Decisiones propias:**
- **«Plana» con animación apaga Espacio; sin animación, no.** En «Plana» las posiciones solo mueven la niebla y el desenfoque de cada capa. Con animación, esos dos tratan todos los fotogramas por igual para que la imagen no parpadee al reproducir, así que colocar no haría nada. Un botón encendido que no hace nada es peor que uno apagado que dice por qué.
- **En pausa, coger un fotograma va a él.** En una animación solo se ve uno: sin esto, arrastrar otro no cambiaba nada en pantalla.
- **Reproduciendo se puede arrastrar y la animación no se para.** La chincheta sí se apaga: actúa sobre el fotograma elegido, que cambia en cada paso.
- **Un botón apagado explica por qué también con el dedo:** ayuda con el ratón, aviso al tocarlo (`OffReason`).
- **La lista de Dibujar se queda en lista.** En Dibujar la profundidad no se ve y ahí hace falta reordenar de un gesto, que en la ventana no se puede. Coge de la ventana el sitio, la cabecera, las miniaturas y las marcas. La píldora sigue visible: sus botones son las acciones que la lista llevaba abajo.
- **«Fotograma 1» no es la capa 1** si hay un fondo con chincheta o una capa vacía: el número redondo dice la capa y el texto, el fotograma.
- **Los fotogramas tampoco se cruzan** (regla 3): el primer fotograma es siempre el más lejano, así que en una vuelta el dibujo solo se acerca; con «ida y vuelta», se acerca y se aleja. Anotado en `docs/ux-debt.md`.

**Cómo se comprobó:** REFERENCE.md, Apéndice C, 3.35.0. En navegador de pruebas; en iPad, sin probar.

## Con la interfaz nueva (v3.70.0, 29 dic 2026)

«Espacio» no es una ventana aparte: es la vista ampliada de la tira de capas (`newui/layers/`), la misma pieza en Dibujar y en Cine. La abre el botón de la tira, «Espacio», en los dos modos (v3.85.0; antes había otro en la columna de vista de Cine); un solo «abierto» para los dos modos (`hooks/useEspacioOpen.ts`). La ventana de arriba (`espacio/`) queda para la interfaz de siempre.

- **Orden:** al tirar de una capa se para en la vecina y, si se sigue, la adelanta. Una acción de profundidad y otra de orden, un solo paso de deshacer. En Cine la escena enseña la profundidad en vivo; el orden nuevo, al soltar.
- **Deshacer en Cine** cruza lo que solo coloca u ordena capas: la forma es la misma salvo su capa (`sameButLayer`, `state/history.ts`). Cualquier paso que cambie el dibujo sigue siendo de Dibujar.
- **Animación:** los fotogramas no se cruzan, elegir uno en pausa va a él y con «Animación plana» no hay nada que colocar: el botón lo dice.
- **Teclado:** cada marca es un `slider`; las flechas mueven una décima, con Mayús una marca entera, y Retroceso devuelve la capa a su sitio.

### Coger una hoja (v4.1.2, 2 ene 2027)

- **Tocar y tirar no preguntan lo mismo** (`newui/layers/grab.ts`). Tocar elige lo que se ve bajo la mano. Tirar mueve la capa elegida desde cualquier punto de su hoja, aunque otra la tape; fuera de ella, lo que se ve. En una pila en perspectiva las hojas se pisan casi enteras: si siempre ganara la de delante, las de detrás apenas se podrían arrastrar.
- **Orden al tocar:** la marca del carril; lo pintado más cerca, con margen alrededor si es fino; lo pintado de una capa oculta; el papel más cerca; y, fuera de todas, la hoja que esté a unos píxeles. Los márgenes de cada mano están en `HAND`.
- **Aviso antes de mover:** con la mano quieta 70 ms se enciende la hoja que se va a coger y las de encima se transparentan.
- **Con varias elegidas** manda la de delante de ellas; con la animación en marcha, ninguna.
- **Después del lápiz,** los dedos siguen sin contar 600 ms: es lo que para la palma.
- **Sin sombras entre hojas** (v4.1.4): con la silueta de un dibujo se leen como dibujo de la hoja donde caen, también claras y solo al arrastrar. La altura la dicen la perspectiva, el carril y el número.
- **Lección:** en la app instalada en el iPad la barra del sistema baja todo lo que usa `env(safe-area-inset-top)`, y en el navegador esa medida es cero. Una posición que fija el CSS se le pregunta a la página, no se repite en JS. Para probarlo sin iPad: `Emulation.setSafeAreaInsetsOverride` (`e2e/newInterfaceGrab.spec.ts`).

### Varias capas a la vez (v3.89.0; con asa desde la v3.90.0, 1 ene 2027)

- **Elegir:** Mayús y clic en el ordenador; «Varias» donde hay pantalla táctil (`any-pointer: coarse`), a la izquierda del nombre, donde nada la mueve. En la vista ampliada, tocando la hoja, su marca o su miniatura de la tira. La capa en la que se dibuja entra la primera (v3.90.0): con la lista vacía, el primer Mayús y clic la elige junto a la que se toca, y «Varias» se enciende con ella ya marcada. Si no se quiere, se toca y sale, como cualquier otra; con «Varias» encendida no vuelve sola al vaciar la lista. Elegir no cambia la capa en la que se dibuja.
- **Soltar:** tocar fuera, Escape o un toque normal en una capa. Los botones de deshacer no cuentan como fuera: al deshacer vuelven a estar elegidas las de ese paso. También las sueltan crear, duplicar, acoplar, eliminar, subir y bajar, y cerrar «Espacio» o cambiar de modo.
- **Mover:** `pushSeveral` (`newui/layers/group.ts`). Mismo enganche y mismo salto que con una. Lo que para a una para a todas; cada una adelanta a la que tiene delante cuando le toca, así que en un grupo la de delante puede haber pasado y la de detrás no. Solo se adelanta a la que se puede alcanzar antes del tope. Entre dos elegidas muy juntas puede no caber la que se adelanta: entonces la cruzan las dos a la vez.
- **Volver:** a menos de un pelo de donde empezó el gesto, orden y sitios son los de antes, también con capas a una décima. Con una sola capa se mantiene lo de siempre: volver pide el mismo tirón que ir.
- **Asa** (v3.90.0): una cápsula de tinta en el centro del corchete que mueve el grupo entero. Es el mismo arrastre que tirar de una hoja elegida, que sigue valiendo. Mide 20 × 44 px y encoge con el corchete hasta 24, con dos puntos en vez de seis por debajo de 30 (`claspOf`, `gripPath`, `GRIP` en `newui/layers/geometry.ts`); si ni así cabe, las bolitas se apartan lo justo. Se coge en 33 × 60 px: 17 a la derecha, donde empiezan los ojos, y 16 a la izquierda, donde están las marcas. Las bolitas ganan en su sitio.
- **Corchete:** `spreadOf`. Un tirador en cada extremo, con el otro quieto. No cruza a nadie ni aparta a nadie: se para.
- **Deshacer** devuelve dibujo, orden, sitios, degradados y grosores, y lo oculto y lo fijado siguen a su capa. También la capa en la que se dibuja, al deshacer y al rehacer, con una y con varias (v3.90.0): el paso que cambia el orden lo lleva apuntado (`order` en `HistorySnapshot`). Los demás pasos no cambian.
- **Fotogramas:** se mueven juntos y no se cruzan.
- **Teclado:** Mayús e Intro en una marca la elige; las flechas en una elegida mueven el grupo sin cruzar a nadie, en el asa hacen lo mismo, y en un tirador abren o cierran.
