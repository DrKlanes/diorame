# El núcleo del lienzo: más fluido y más legible, sin cambiar un píxel

Trabajo del 24 y 25 dic 2026, publicado en la v3.42.0. Empezó sobre la v3.38.0 y se comparó con la v3.41.0 y, en la auditoría, con la
v3.41.1. Rama `nucleo`.

## Dónde va

| Fase | Estado |
|---|---|
| 1 · Red de seguridad: referencia de píxeles, gestos y tiempos | hecha |
| 2 · Partir `StrataCanvas.tsx` y quitar trabajo repetido | hecha |
| 3 · Ensayo de Cine, rama `nucleo-cine-ensayo` | hecha; Moisés la ha visto y pasa a producción en la rama `nucleo-mejoras` |
| 4 · Punto de pincel en Fluido, rama `punto-fluido` | hecha; pasa a `nucleo-mejoras` |
| 5 · La v3.41.0 dentro y las exportaciones fuera de `StrataCanvas.tsx` | hecha |
| 6 · Auditoría independiente, también en el motor de Safari | hecha («Auditoría», más abajo) |

**Estado:** publicada en la v3.42.0. Moisés pasó la ronda de iPad y Pencil el 25 dic 2026: «funciona genial». Lo que cambia algo a la vista va en la
v3.43.0 (rama `nucleo-mejoras`).

## Cómo se comprueba cada paso

`tools/core-check/README.md`. Resumen: se construye la versión de partida una vez y se guarda su referencia; tras cada paso, la
versión nueva repite el guion entero (169 vistas de Dibujar y Cine, 1 675 instantes de 12 gestos, 11 exportaciones) y tiene que
salir idéntica. Además `npm test`, `typecheck`, `lint` y `build`.

- El comparador ve los fallos: con el trazo en vivo un 1 % más gordo caen 8 de los 12 gestos, y los 4 que no pintan ese trazo
  siguen iguales.
- La versión de partida contra sí misma sale idéntica en todo, vídeo y timelapse incluidos.
- Las 75 pruebas de uso (`e2e/`) pasan con la versión de partida.

## Punto de partida (v3.38.0, f5e3c590)

Ryzen 7 9800X3D, RTX 5070 Ti, Chromium con GPU, lienzo de 1366 × 1024. Milisegundos de hilo principal por fotograma y, entre
paréntesis, fotogramas por segundo (tope 60). Mediana de 3 rondas, a solas.

| | 40 trazos | 400 | 3 000 | 400, CPU ÷4 | 3 000, CPU ÷4 |
|---|---|---|---|---|---|
| Trazo, última capa | 0,5 (60) | 1,1 (60) | 0,5 (60) | 3,2 (60) | 2,2 (60) |
| Trazo, capa de en medio | 0,5 (60) | 0,5 (60) | 0,5 (60) | 2,1 (60) | 2,7 (60) |
| Borrador | 0,5 (60) | 1,4 (60) | 0,5 (60) | 2,1 (60) | 3,8 (60) |
| Mover la vista | 0,9 (60) | 10,2 (49) | 41 (23) | 23,5 (41) | 131 (7) |
| Pellizco | 1,0 (60) | 8,2 (53) | 67 (12) | 23,7 (41) | 134 (7) |
| Cine, Arco | 0,8 (60) | 8,5 (60) | 61 (16) | 26,3 (38) | 402 (3) |
| Arco con 5 efectos | 1,1 (60) | 7,9 (60) | 53 (19) | 46,4 (22) | 201 (5) |
| Arco con Tinta viva | 1,0 (60) | 11,8 (60) | 76 (14) | 57,2 (18) | 302 (4) |
| Cine, Plana (quieta) | 0,9 (60) | 10,9 (60) | 55 (16) | 25,8 (39) | 202 (6) |
| Cine, arrastrar la cámara | 1,5 (60) | 8,5 (60) | 48 (21) | 27,1 (37) | 310 (3) |

Al levantar el lápiz, el fotograma más largo: 17 ms con 40 trazos; 50 ms con 400 y la CPU frenada; 33 ms con 3 000 y 200 ms con la
CPU frenada. Retardo del trazo, del evento a la pantalla: 14 a 16 ms en todos los casos, que es lo que tarda en llegar el
siguiente fotograma.

**Lo que dice:** dibujar un trazo ya va fino en cualquier dibujo. Lo caro es volver a pintar el dibujo entero: mover la vista, el
zoom y todo Cine. Y no lo gasta la gráfica: entre el 80 y el 95 % es JavaScript, recorriendo punto a punto cada trazo en cada
fotograma. Plana gasta lo mismo que una cámara en marcha, aunque nada se mueva.

Con ±20 % de una ronda a otra: había otras sesiones usando el equipo (un proceso de Node ajeno gasta más de un núcleo todo el
rato). Por eso cada mejora se mide alternando la versión vieja y la nueva en la misma sesión, nunca contra esta tabla.

## Hecho en la fase 2

Cada línea es un commit con todas las comprobaciones en verde. Entre paréntesis, las líneas que quedan en `StrataCanvas.tsx`
(empezó en 793).

**Partir**

- Los tres botones del gizmo de Mover a `viewport/GizmoButtons.tsx` (733). De paso dejan de volver a hacerse en cada cambio del
  dibujo: solo al cambiar el idioma o «Todas las capas».
- El índice de formas por capa y las paradas de Narrativa a `useSceneIndex` y `cameraWaypoints.ts` (679).
- Papel, grano Riso y Grunge a `useCanvasTextures` (653).
- La caja de Mover y el Escape que cancela su arrastre a `useMoveGizmo` (613).
- Las referencias de los gestos (`useGestureRefs`), las que el render guarda de un fotograma a otro (`frameRefs.ts`) y la
  limpieza de un gesto cortado (`gestureReset.ts`) (432).
- El bucle de fotogramas a `useRenderLoop` (345).
- Las exportaciones, la miniatura y la toma de Órbita a `useCanvasExports` (206), con permiso de Moisés para cambiar una ruta en
  `superRisoExportWait.test.ts`. `StrataCanvas.tsx` queda como índice: crea las referencias, monta las piezas y pinta el lienzo.

**Más rápido**

Milisegundos de hilo principal por fotograma, antes → después, alternando las dos versiones en la misma sesión.

- **Un solo pintor de trazos** (`renderPathShape.ts`, con `outline.ts`, `screenRun.ts` y `layerProjector.ts`; se van
  `renderUniformLineShape`, `renderRegularFillShape` y `renderEraserShape`). Cada punto de cada trazo creaba varios objetos en
  cada fotograma; ahora el contorno se guarda una vez en una lista de números y se proyecta de golpe. Los trazos que caen
  enteros fuera del lienzo ya no se dibujan. Con 400 trazos: mover la vista 6,0 → 2,6; pellizco 5,8 → 2,5; Arco 6,3 → 3,7; con
  5 efectos 6,7 → 3,8; con Tinta viva 7,8 → 4,6; Plana 5,8 → 2,9. Con la CPU a un cuarto: mover la vista 39,7 → 18,0 (41 → 60
  fotogramas por segundo), Arco 40,3 → 19,0 (40 → 60). Con 3 000 trazos gana menos: mover la vista 44,6 → 33,5 (21 → 27); Arco,
  dentro del ruido.
- **Una vista de Cine quieta no se repinta** (`cinemaTick.ts`, `idleGuard.ts`): Plana, Libre sin tocarla y velocidad 0, si no hay un
  efecto que se mueva solo (Grano, Grunge, Wiggle, Tinta viva, partículas, Super Riso, barrido de foco). A partir de medio segundo
  sin cambios, el lienzo se queda como está y solo avanza el reloj. Plana, con 400 trazos: 3,3 → 0,8 ms por fotograma, y con la CPU a
  un cuarto 14,2 → 3,7, casi todo en ese primer medio segundo; después, 0. Con 3 000 trazos, 71,5 → 6,0. Es batería del iPad.
- **Las paradas de Narrativa, solo en Cine** (`useSceneIndex.ts`): en Dibujar se recalculaban recorriendo todos los puntos del dibujo al
  soltar cada trazo. Con 3 000 trazos (814 000 puntos), 2,7 ms menos por trazo, medidos aparte.
- **Un trazo más ya no hace pintar otra vez la capa entera** (`utils/layerInk.ts`): para saber si quedaba tinta y dejar
  activos «Dentro» y «Detrás», cada trazo volvía a pintar y a leer la capa entera. Si ya había tinta y solo se añade un trazo, la
  respuesta no cambia. Con 3 000 trazos y la CPU a un cuarto, el fotograma más largo al levantar el lápiz baja de 150 a 17 ms desde el
  segundo trazo seguido en la misma capa; el primero sigue pagando una lectura (183 → 133).
- **La caja de la tinta de una capa se busca desde los bordes** (`utils/paintedBox.ts`), sin leer todos sus píxeles: la misma caja, número a
  número. Se nota al dibujar con el panel de capas desplegado, que la pide tras cada trazo para sus miniaturas. Parón al levantar el lápiz, con la
  CPU a un cuarto: 162 → 66 ms con 400 trazos y 319 → 195 con 3 000; sin frenar, con 3 000, de 68 a menos de 50. También al coger una capa con
  «Mover».

## Resultado final, contra la v3.38.0

`tools/core-check/speed.mjs`, a solas, 3 rondas alternadas, el mismo equipo y lienzo que arriba. Milisegundos por fotograma y, entre
paréntesis, fotogramas por segundo. En negrita, lo que se nota.

| | 400 trazos | 3 000 | 400, CPU ÷4 | 3 000, CPU ÷4 |
|---|---|---|---|---|
| Mover la vista | 5,1 → 2,0 (60) | 33 → 26 (30 → 35) | **23 → 9 (43 → 60)** | **127 → 64 (8 → 15)** |
| Pellizco | 5,1 → 2,3 (60) | 51 → 46 (15 → 17) | **23 → 11 (42 → 60)** | **137 → 60 (7 → 16)** |
| Cine, Arco | 5,0 → 2,2 (60) | 43 → 36 (23 → 28) | **25 → 12 (41 → 58)** | 203 → 151 (6 → 7) * |
| Arco con 5 efectos | 5,4 → 2,5 (60) | 39 → 34 (26 → 29) | **26 → 13 (38 → 58)** | **201 → 80 (6 → 13)** |
| Arco con Tinta viva | 6,3 → 3,8 (60) | **50 → 32 (20 → 31)** | **31 → 18 (33 → 56)** | 301 → 173 (4 → 6) |
| Cine, arrastrar la cámara | 5,8 → 2,8 (60) | 37 → 30 (28 → 32) | **26 → 14 (38 → 60)** | **177 → 76 (6 → 13)** |
| Cine, Plana quieta | 5,1 → 1,1 | **42 → 9** | **24 → 5** | **201 → 39** |

- \* En esa medida cae el autoguardado, que para el hilo 570 ms en las dos versiones.
- Plana quieta cuenta el primer medio segundo; después no gasta nada.
- **Con 40 trazos** todo iba ya a 60 y sigue: entre un 20 y un 65 % menos de trabajo por fotograma.
- **El trazo no cambia**: 0,5 ms por fotograma y el mismo retardo (14 a 16 ms) en todos los dibujos. Ya estaba en el mínimo.
- **Memoria:** los contornos guardados suman 1 MB con 400 trazos y 11 MB con 3 000.
- **Archivo principal:** 713 615 bytes, 642 menos que la v3.38.0. Con la v3.41.0 dentro, 714 232: 1 983 más que ella, por los módulos nuevos
  (tope de Moisés: 750 KB).

## Batería final

Todo sobre la versión final, con la v3.41.0 dentro y comparada con ella, servida aparte. Chromium, en perfil desechable.

- 169 vistas, 1 675 instantes de gestos y 11 exportaciones: idénticos.
- 2 151 pruebas, las 127 de uso (`e2e/`), `typecheck`, `lint` y `build`: en verde.
- `alphaleak`, `mergedrift`, `layercache`, `timelapse`, `flatcheck` (las tres), `espacio` (las dos), `markeredge`, `g1toner` y la matriz de
  gestos de escritorio: `pass: true`.
- Huellas de `pixcheck`, `pixcheck2`, `__cinemaHash`, `__diorRenderHash` y `__superRisoHash`: las mismas en las dos versiones.
- `tools/text-check` y `tools/svg-diff`: el mismo resultado línea a línea. El único aviso de texto (sección 5, la referencia es de otro
  navegador) sale igual en las dos.
- **Sin probar:** iPad, Pencil de verdad y Firefox. El motor de Safari, en la auditoría.

## Auditoría (25 dic 2026)

Otra cuenta, sin haber escrito el código, contra la v3.41.1. No encontró ningún fallo que arreglar en esta rama.

- **Motor de Safari** [VERIFICADO, WebKitGTK 2.52, sin GPU]: el guion entero de `tools/core-check` (vistas de Dibujar y Cine y los 12 gestos, con
  eventos de ratón, dedo, Pencil con presión, dos dedos y cancelación), 1 870 instantes. Lienzo, cámara, historial y cursor iguales. El dibujo guardado,
  también; solo cambia la hora de cada trazo.
- **Cine quieto se despierta** [VERIFICADO, Chromium y WebKitGTK]: unos 50 cambios en cada una de seis cámaras (efectos, colores, tema, capas, cámara,
  tamaño, volver a la pestaña). Tras cada uno, el lienzo es el de una vista recién pintada. En reposo, ni una llamada de pintado.
- **Con los arreglos de guardado de la v3.41.0** [VERIFICADO, WebKitGTK, ratón y reloj reales]: el último trazo sigue ahí al recargar, copiar y pegar una capa
  funciona, y Cine sigue en su sitio al volver con «atrás».
- **Memoria:** 240 cambios de grosor en vivo y ocho entradas y salidas de Cine dejan lo mismo que la v3.41.1 (10,4 y 10,5 MB).
- **Trampa del instrumento:** con el lienzo por GPU, WebKitGTK no repite sus propios píxeles de una vez a otra (397 instantes distintos comparando las
  dos versiones, y dos pasadas de la misma tampoco coinciden). Con `WEBKIT_SKIA_ENABLE_CPU_RENDERING=1` y `WEBKIT_SKIA_CPU_PAINTING_THREADS=0`, sí.

### La de `nucleo-mejoras`

La misma, una vez, sobre `e16ed20f` y contra la v3.41.0.

- **Vistas, gestos y exportaciones:** 1 852 de 1 858 momentos idénticos, con las 11 exportaciones, en un dibujo sin toques de Fluido y con los
  trazos pintados en Cine (`same.mjs --no-dots --strokes`). Los seis distintos son el arranque de un trazo de Fluido bajo el lápiz (dos) y un
  toque que ahora se ve (cuatro). Con las imágenes de Cine puestas, las exportaciones y el PNG con la cámara en marcha, a 0 px.
- 2 203 pruebas, las 133 de uso, `typecheck`, `lint` y `build`: en verde. Archivo principal: 722 451 bytes.
- Los arneses de arriba: `pass: true`. Huellas: las mismas, salvo un caso de `pixcheck2`, la escena de ejemplo en pixel art: aparecen los puntos
  que antes no se veían (1 832 píxeles, cada uno su celda entera).
- `text-check`, el mismo resultado. En `svg-diff`, los tres casos de toques (T8, T8b y T8c) pasan de diferir entre pantalla y SVG a coincidir.
- **Sin probar:** iPad, Pencil de verdad, Safari y Firefox.

## Descartado

Medido y sin ganancia, o con un precio que no toca pagar aquí:

- **Afinar más el código que pinta un dibujo muy cargado.** Con 3 000 trazos, el JavaScript de Diorame ya es menos del 5 % del
  fotograma (perfil de Mover la vista). El resto es el navegador rellenando tinta: solo lo baja no volver a pintar los trazos, que
  es el ensayo de la fase 3.
- **Menos renders de React.** Al mover la vista React gasta 0,1 ms por fotograma, y al dibujar menos: no hay nada que ganar. La
  separación ya estaba hecha (`useStrataLive`, v3.31.67).
- **Cine con efectos y con Tinta viva.** Tras el pintor único, el código propio es menos del 5 % en Arco, con efectos o sin ellos, y un
  10 % con Tinta viva, que recalcula el contorno de cada trazo porque la tinta se mueve.
- **Guardar cada trazo como `Path2D` y moverlo con una transformación.** Los bordes no salen iguales: no son 0 px.
- **Mover la vista en Dibujar desplazando lo ya pintado.** Solo es exacto con saltos de píxel entero y sin perspectiva por capa: cambia
  píxeles mientras se mueve. Si el ensayo de Cine te convence, el mismo truco vale aquí.
- **Lienzo `desynchronized` (menos retardo del lápiz).** Cambia cuándo sale el trazo a la pantalla y no se puede juzgar sin tu iPad.
- **Pintar a 120 Hz mientras se dibuja, y usar todos los puntos intermedios del Pencil** (`getCoalescedEvents`). Tocan el momento del
  trazo en vivo y la forma del trazo: fuera por tus límites.

- **El parón del autoguardado.** Un segundo después de un trazo, guardar un dibujo de 3 000 trazos ocupa el hilo 115 ms (570 con la CPU a un
  cuarto): es el navegador copiando el dibujo entero a su almacén. Es el parón más largo que queda al dibujar. No se toca, por tus límites; se
  quitaría guardando solo las capas que han cambiado.

## Dudas, ya decididas (Moisés, 25 dic 2026)

- **Pixel art con líneas Uniforme.** Una línea tan corta que cabe en una sola celda no deja trazo propio, y el lienzo repite
  encima el de la línea anterior con el color de esta. Es un fallo de antes; en `nucleo` sigue igual porque arreglarlo cambia
  píxeles. **Arreglado en `nucleo-mejoras`** (`renderPathShape.ts`): pinta su celda con su color o, si la línea es más ancha que
  celda y media, un punto de su grosor. Lo mismo hace el toque, que con líneas más finas que la celda tampoco se veía. Medido con
  celdas de 2, 3, 4, 5 y 8 px y líneas de 2, 6, 12 y 25 px, por la GPU y sin ella (`tools/core-check/cells.mjs`): antes, ninguna
  dejaba nada con celdas de 3 o más; ahora se ven todas y la línea larga de al lado conserva su color. En una capa con degradado
  lleva el color plano. **En dibujos ya hechos, con pixel art aparecen los puntos que no se veían:** en la escena de ejemplo, las chispas y
  las motas del humo.

  **Lo mismo pasaba con los trazos que se rellenan (Fluido, Tinta y Blob) cuando son más finos que la celda** [VERIFICADO, auditoría]: al llevar el
  contorno a la rejilla quedaba sin superficie y no se pintaba nada, tampoco un trazo recto largo. Una línea de 30 px y 1 de alto: 0 celdas con celda de
  4, 5 u 8; ahora 8, 6 y 3. Llena su celda, su fila o su columna (`ScreenRun.snapOutline`). Un trazo fino en diagonal sí se veía y sigue igual.
  Queda a medias el que solo cae a ratos en la línea de la rejilla: sale a trozos, como antes (`docs/ux-debt.md`).

  ![Pixel art en la escena de ejemplo, antes y después](media/pixel-art-uniforme/antes-y-despues.png)
- **Adelante, Espiral, Pulso y Giro no avanzan.** En cada fotograma restan un paso a la posición guardada de la cámara, no a la del
  fotograma anterior, así que se quedan donde están y solo se balancean (`cinematicCamera.ts`). Comprobado en el código; es así en la
  versión publicada. Arreglarlo cambia cómo se ven esos cuatro presets en los dibujos ya hechos. Irá aparte: `docs/ux-debt.md`.
- **El parón del autoguardado** (arriba, en «Descartado»). Hecho aparte: `docs/autoguardado-ligero.md`.

## Para probar con el iPad y el Pencil

Nada de esto llega al iPad hasta que se publique una versión.

1. **Trazo con el Pencil**, rápido y lento, en Uniforme, Fluido y Tinta: sigue la punta, la presión responde y al levantarlo no salta.
2. **La palma apoyada** mientras dibujas, y **dos dedos en mitad de un trazo de dedo**: el trazo se cancela y la vista se mueve, sin dejar restos (con el lápiz, desde la v3.58.1 manda el lápiz).
3. **Pellizco y mover la vista** en un dibujo cargado: más suelto que antes, y al dibujar justo después el trazo cae donde tocas.
4. **Borrar toda la tinta de una capa** y volver a dibujar en ella: «Dentro» y «Detrás» se apagan y se encienden cuando toca.
5. **Mover** una capa: tiradores, girar, estirar, los tres botones, y soltar fuera del lienzo.
6. **Cine quieto** (Plana, Libre sin tocar, velocidad 0): cambiar un efecto, un color o el tema se ve al momento. Salir a otra app,
   volver, y girar el iPad: el dibujo sigue ahí.
7. **Cine en marcha** con un dibujo cargado y varios efectos: Arco, Grúa, Zoom y Narrativa.
8. **Dibujar con el panel de capas desplegado**: las miniaturas se ponen al día y no hay tirón al levantar el lápiz.
9. **Deshacer y rehacer** varias veces seguidas, con dos y tres dedos si los usas.
10. **Exportar** un PNG, un SVG y un vídeo corto.
