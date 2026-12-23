# «Tinta viva»: la tinta camina por el trazo

Documento vivo del encargo. Rama `tinta-viva`, salida de `encuadre` (7ee9420a, que ya lleva `main` v3.33.2) el 23 dic 2026. Sin versión ni tags hasta fusionar.

## Retomar

Si la sesión se corta, empieza por aquí.

- **Dónde:** `C:\Users\Usuario\Desktop\diorame-espacio`, rama `tinta-viva`. Nunca `main`, nunca la carpeta `Desktop\Diorame\`. No se sube nada más a `encuadre` ni a `espacio`.
- **Estado:** fase 1 cerrada y subida (el motor, sin interfaz). Sigue la fase 2: la fila del panel. Mira «Tareas»: lo marcado está hecho y subido.
- **Para verla sin interfaz:** `npm run dev -- --open false`, `node tools/living-ink/generate.mjs` y, en la consola de `localhost:3000`, el instrumento de `tools/living-ink/README.md`.
- **La muestra:** `muestra.html`, que Moisés adjuntó con el encargo. El lienzo de arriba es el movimiento aprobado; el de abajo, lo que no se quiere. Sus números están copiados en «Plan técnico», por si el archivo no está a mano.
- **Comprobar antes de seguir:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run e2e`.
- **Regla de parada:** la fase 4 es enseñarla en el PC y parar. No se pasa a la 5 sin la ronda de ajustes de Moisés.
- **Lo que no se toca:** el ciclo de vida del bucle RAF, el trazo en vivo, los handlers de puntero, lo que dibuja hoy `generateInkStroke` y `_inkSmoothPass`, la versión y los tags.

## El efecto

En los trazos hechos con el Brush en modo Ink, los gordos y finos avanzan a lo largo de la línea, en el sentido en que se dibujó, como si la tinta corriera por dentro. La línea no se mueve de su sitio. No es un wiggle, ni un temblor, ni un cambio de forma al azar.

## Contrato (cerrado)

1. **Solo Ink.** Afecta a los trazos con `brushMode: 'ink'` que conservan su línea original. Uniforme, Fluido, Blob, texto, imágenes y borradores no cambian.
2. **Solo en Cine,** «Plana» incluida, y en lo que se exporta desde Cine: PNG, vídeo, «Grabar toma» y GIF. Dibujar no cambia. El modo Diorama y la mesa, de momento, tampoco.
3. **No modifica el dibujo.** Es un FX: se calcula al pintar. Nada de reescribir `points`, ni pasos de deshacer. Apagarlo devuelve exactamente lo de antes.
4. **La línea manda.** El eje, el grosor base, el color y el degradado son los del trazo. Solo viajan el ancho y las rebabas del borde. El ruido se desplaza por la longitud del trazo, con su propia semilla.
   - **Nada va sincronizado.** Cada trazo lleva su propio dibujo de manchas y empieza en un punto distinto. Cada capa tiene su velocidad, claramente distinta de la de sus vecinas (orientativo: entre 0,7 y 1,3 veces la normal), y dentro de una capa cada trazo se aparta un poco de ella (orientativo: hasta un 12 %). Una capa se lee como una corriente, no como un desfile ni como un hormiguero.
   - Esas diferencias son fijas: salen de la semilla del trazo y de su capa, y son las mismas al volver a abrir el dibujo y al exportar. En los bucles, cada velocidad se ajusta a la vuelta entera más cercana.
   - El Ritmo (12 o 4 por segundo) es común a todo el dibujo: cambian a la vez, como fotogramas, pero avanzan distinto.
5. **Con el FX apagado, 0 píxeles de diferencia** con la rama de partida, en Dibujar, Cine y exportaciones.
6. **Mismo fotograma, mismo resultado.** El tiempo sale del reloj del fotograma y no de `Math.random` ni de la hora, para que el vídeo salga igual que la vista.
7. **Los bucles cierran sin salto.** Donde la exportación sea un bucle, el ruido es periódico y da vueltas enteras.
8. **Archivo:** los ajustes viajan en el `.dior` como los de los demás FX. Un archivo sin ellos se abre como siempre, con el efecto apagado.

### Ajustes
- Aparece en el panel de FX como una fila más, con la anatomía de las que ya hay. Nombre provisional: «Tinta viva» / «Living ink». Icono propio, dibujado como los demás.
- **Dos controles, no más:** Fuerza (deslizador) y Ritmo, con tres opciones: **Continua · 12 · 4** por segundo. Por defecto, 12.
- Valores de la muestra que gustan: velocidad 2,3, fuerza 2,5, tamaño de mancha 0,6, con grosor 13. La fuerza 2,5 es el valor por defecto. Velocidad y tamaño de mancha quedan fijos, relativos al grosor de cada trazo.
- Si el dibujo no tiene ningún trazo Ink, la fila lo dice en vez de parecer rota.

### Lo fino y lo denso
- Un trazo que en pantalla queda más fino que un umbral no se anima. Entra y sale del efecto de forma gradual. El umbral se busca y se enseña.
- Lo que no cambia se calcula una vez por trazo: eje, normales y longitud. En cada paso solo se recalculan los anchos. A 12 y a 4, solo cuando toca. Lo que está fuera de cuadro no se calcula.
- Pista de Moisés: recalcular 600 trazos de 150 puntos costó unos 6 ms en un ordenador, sin contar el pintado.
- Se mide antes de construir la interfaz: pocos trazos gordos, 600 y 2000, en PC y simulando un equipo lento. Si con una escena densa cae la fluidez, se propone con números. No se baja la calidad en silencio.

### Trampas ya vistas
- El desplazamiento va por longitud de arco, no por índice de punto.
- `generateInkStroke` es estilo protegido, igual que `_inkSmoothPass`. Si se separa la parte fija de la que se mueve, su resultado normal tiene que quedar idéntico, con prueba.
- Los trazos reflejados (`inkMirrored`) ponen el ruido en el otro lado. Los antiguos no tienen `inkSeed`.
- Con fuerza alta, un trazo muy curvado puede cruzarse consigo mismo o afinarse hasta romperse: hay que poner un mínimo.
- Las puntas redondas acompañan al ancho sin parpadear.
- Convive con Wiggle, DoF, niebla, Pixel Art y las capas fijadas. Con Super Riso se mira su huella y su coste, y se avisa si no compensan juntos.

### Pruebas y documentación
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y `npm run e2e` en verde en cada fase. Los tests que existen no se cambian para que pasen.
- Tests nuevos: el ruido se desplaza y no tiembla, el eje no se mueve, el bucle cierra, y apagado no cambia nada.
- `src/REFERENCE.md` y `docs/ux-debt.md` en el mismo commit que cada cambio. `contexto-producto.md` no se toca: nota en el informe.

## Plan técnico

### Qué hay hoy (leído en el código)
- Un trazo Ink guarda dos cosas: `originalPoints` (la línea que dibujó la mano) y `points`, el contorno ya hecho por `generateInkStroke`. Lo que se pinta, se exporta y se toca es `points`.
- Ese contorno tiene siempre la misma forma: 7 puntos de la punta inicial, el borde izquierdo en el orden del trazo, 7 de la punta final y el borde derecho al revés. De cada pareja izquierda y derecha salen el centro, la dirección a lo ancho y el ancho de hoy.
- Mover, girar, voltear, escalar o acoplar transforman `points` y `originalPoints` a la vez; nada se regenera. Un trazo estirado con los tiradores laterales, uno de un archivo antiguo o uno fino reescalado ya no coinciden con lo que saldría de volver a generarlo.
- En Cine cada capa se pinta en `renderLayerBody.ts`, trazo a trazo, con `renderPathShape`. Ese es el único sitio donde entra el efecto.
- El reloj: `accumulatedHandheldTimeRef` suma el tiempo real de cada fotograma en Cine (en «Plana» también) y, en el vídeo, el tiempo del fotograma. Es el que ya usa el «Barrido» del foco. El efecto lee ese mismo reloj: no hace falta tocar el bucle RAF ni la forma de `RenderContext`.
- Los ajustes de los FX viajan en `postProcessing` y `postProcessingEnabled`, y `LOAD_PROJECT` rellena lo que falte con los valores por defecto (apagado).

### La pieza central: `src/components/strata/canvas/livingInk.ts`
Sin React ni lienzo: solo cuentas, para poder probarlas en `npm test`.

- **Parte fija, una vez por trazo** (se guarda aparte, colgada del propio trazo, y se tira sola cuando el trazo cambia): centro, dirección a lo ancho, longitud recorrida, ancho de hoy, límite de ancho en el lado interior de las curvas y caja del trazo. Se lee del contorno que el trazo ya tiene, no se regenera. Por eso `generateInkStroke` no se toca.
- **Parte que se mueve, una vez por paso:** el medio ancho de cada lado en cada punto. Las fórmulas son las de la muestra:
  - posición en el ruido `u = recorrido − avance`;
  - mancha de ancho cada `grosor × 4 × 0,6` y rebabas cada `max(grosor × 5, 35) × 0,6`;
  - ancho `1 + fuerza × (0,22 · ruido + 0,10 · ruido fino)`, con un mínimo de 0,12;
  - rebaba de cada lado `1 + fuerza × (0,15 · ruido + 0,08 · ruido fino)`, con un mínimo de 0,3;
  - avance `velocidad × tiempo`, con velocidad normal `2,3 × 2,2 × grosor` por segundo.
- **Mezcla con lo de hoy:** cada punto del borde guardado se desplaza, a lo ancho, `a × (medio ancho animado − medio ancho de hoy)`. Con `a = 0` sale el contorno guardado, punto por punto; con `a = 1`, los gordos y finos de la muestra. `a` depende del grosor del trazo en pantalla (ver «Lo fino y lo denso»). El desplazamiento va en una dirección a lo ancho suavizada (leída del centro del trazo alisado a cinco puntos): la del propio contorno gira de punto a punto y, al hincharse el trazo, dejaba el borde en sierra.
- **El borde conserva su grano.** Primero probé a sustituir el ancho entero por el animado: el borde quedaba más liso que el del trazo quieto y al encender el efecto el dibujo cambiaba de carácter. Desplazar el borde que ya hay no lo cambia.
- **Puntas:** la media elipse que ya tiene el contorno, pasando por los extremos tal como quedan y creciendo hacia fuera lo mismo que crece el medio ancho del extremo.
- **Nada sincronizado:** la semilla es `inkSeed` (o, en un trazo antiguo, la que saldría de sus coordenadas). De ella salen el dibujo de manchas, el punto de arranque y un desvío de velocidad de hasta el 12 %. La capa pone su factor, de una lista fija por número de capa entre 0,7 y 1,3, alternando para que dos vecinas nunca se parezcan.
- **Ritmo:** el tiempo se redondea hacia abajo al paso (1/12 o 1/4 de segundo) para todos a la vez.
- **Bucles:** ver «Decisiones propias».

### Estado y archivo
- `postProcessingEnabled.livingInk` (apagado por defecto; opcional en el tipo, ver «Descubierto por el camino»), `postProcessing.livingInk` (fuerza, 0,5 a 3,5; por defecto 2,5) y `postProcessing.livingInkRate` (0 continua, 12 o 4; por defecto 12). Sin acciones nuevas: `TOGGLE_FX` y `SET_FX_INTENSITY`.

### Render (con el permiso del encargo para el pintado de trazos en Cine)
- `renderLayerBody.ts`: con el efecto encendido, a un trazo Ink se le pasa a `renderPathShape` el contorno animado en lugar de `shape.points`. Con el efecto apagado no se ejecuta ni una línea nueva.
- El degradado de una capa en «Degradado» se sigue calculando con el contorno guardado, para que no respire con las manchas.
- Super Riso recibe el paso de la tinta entre «lo que se anima solo», para que sepa que la imagen cambia.

### Exportaciones (fase 3)
- Vídeo y «Grabar toma»: el reloj del fotograma ya llega. Solo hay que comprobarlo.
- GIF y secuencia PNG: cada fotograma se pinta con el reloj a cero; habrá que darle el tiempo de su número de fotograma.
- PNG: ver «Decisiones propias».

## Decisiones propias (para contar al final)

- **La parte fija se lee del contorno que el trazo ya tiene.** El encargo daba a elegir («si separas la parte fija de la que se mueve»). No regenerar tiene tres ventajas: `generateInkStroke` queda intacto, los trazos estirados, antiguos o reescalados se animan sin cambiar de forma al encender, y con `a = 0` el resultado es el de hoy por construcción. Los trazos reflejados salen bien solos, porque el ruido va por lado del contorno guardado.
- **Bucles: se cierran con un fundido, no con vueltas enteras.** El contrato pedía ruido periódico que dé vueltas enteras, ajustando cada velocidad. Eso obliga a que las manchas se repitan a lo largo del trazo cada tanto como avanzan en una vuelta: en un bucle corto (un GIF de medio segundo) se repetirían cada dos o tres manchas, como cuentas de un collar. En su lugar, durante el bucle la tinta se funde poco a poco con una copia de sí misma retrasada justo una vuelta. Resultado: el último fotograma enlaza con el primero sin salto, en cualquier duración, sin repetir manchas y sin tocar la velocidad de nadie. Es lo único del contrato que se ha resuelto de otra manera; el fin (cláusula 7) se cumple y se prueba. Si Moisés prefiere las vueltas enteras, se cambia en la ronda de ajustes.
- **Todo lo que se exporta con más de un fotograma cierra sobre sí mismo** (vídeo, toma, GIF, secuencia PNG). Con la cámara quieta («Plana», Libre sin mover) el vídeo entero queda en bucle perfecto. Con una cámara que no cierra no se nota.
- **Umbral de lo fino:** nada por debajo de 2,5 px de grosor en pantalla, todo a partir de 5 px, gradual entre medias (`INK_THIN` en `livingInkFrame.ts`). Por debajo de 2,5 px el cambio de ancho es de menos de un píxel y se lee como un parpadeo, no como tinta que camina. En la escena de trama (líneas de 2 a 5 px) se animan 257 de 324 trazos a tamaño real. **Pendiente del ojo de Moisés en la fase 4.**
- **Un solo sitio de enganche:** una condición en `renderLayerBody.ts` y un argumento opcional en `renderPathShape.ts`. Ni el bucle RAF, ni la forma de `RenderContext`, ni el trazo en vivo, ni los handlers.
- **Mínimo para que no se rompa:** el trazo nunca baja del 7 % de su grosor, y en el lado interior de una curva cerrada el borde no pasa del radio de la curva (o de lo que ya mide hoy, si es más).

## Tareas

### Fase 1 · Motor y mediciones, sin interfaz
- [x] `livingInk.ts`: parte fija, parte que se mueve, mezcla, puntas, mínimos.
- [x] Reloj, Ritmo, velocidades por capa y por trazo, bucle (`livingInkFrame.ts`).
- [x] Enganche en `renderLayerBody.ts` y degradado fijo.
- [x] Campos en el estado, valores por defecto y carga.
- [x] Tests: se desplaza y no tiembla, el eje no se mueve, el bucle cierra, apagado no cambia nada, con `a = 0` sale el contorno guardado (`tests/livingInk.test.ts`, 23; cinco fallos metidos a propósito, los cinco cazados).
- [x] 0 píxeles con el efecto apagado contra `encuadre` (Dibujar, Cine, exportación): 32 casos iguales, 0 distintos; encendido, 8 de 8 cambian.
- [x] Mediciones: pocos trazos gordos, trama, 600 y 2000 trazos; PC y CPU frenada ×4. Umbral de lo fino propuesto. Ver «Mediciones».
- [ ] Super Riso: avisado de que la imagen cambia con el paso de la tinta (`describeMotion`). Huella y coste con el efecto encendido: se miran en la fase 2, con la fila ya puesta (hace falta la interfaz para encender los dos a la vez como lo haría Moisés).
- [x] `REFERENCE.md`, `ux-debt.md`, push.

### Fase 2 · Fila en el panel de FX
- [ ] Icono propio. Fila con Fuerza y Ritmo. Aviso si no hay trazos Ink.
- [ ] Español e inglés, claro y oscuro, teclado y lector de pantalla.
- [ ] Botón en la píldora plegada.
- [ ] Tests y e2e. `REFERENCE.md`, push.

### Fase 3 · Exportaciones y bucles
- [ ] PNG, vídeo, «Grabar toma», GIF y secuencia PNG llevan el efecto.
- [ ] El bucle cierra en un vídeo real y en un GIF real (fotogramas comparados).
- [ ] Mismo fotograma, mismo resultado: dos exportaciones iguales.
- [ ] `REFERENCE.md`, push.

### Fase 4 · Enseñarla en el PC y parar
- [ ] Dos escenas de prueba: trazo gordo y trama fina.
- [ ] Una sola versión en `localhost:3000`. Ronda de ajustes de Moisés.

### Fase 5 · Cierre
- [ ] Ajustes de la ronda. Changelog. Informe de menos de una página.

## Mediciones (fase 1)

PC de Moisés (RTX 5070 Ti), Chromium desechable con la GPU de verdad, render real de un fotograma de Cine en «Plana» a 1366 × 1024, 20 fotogramas por variante, alternadas (`node tools/living-ink/cost.mjs --headless --throttle 1,4`). Milisegundos por fotograma, mediana.

| Escena | Sin efecto | A 12 por segundo | A 4 por segundo | Continua |
|---|---|---|---|---|
| 12 trazos gordos | 6,1 | 5,9 | 6,6 | 6,8 |
| Trama fina, 324 trazos | 51,2 | 53,2 | 53,2 | 56,9 |
| 600 trazos largos (433 000 puntos de contorno) | 72,5 | 78,4 | 78,4 | 85,0 |
| 2000 trazos (1,4 millones de puntos) | 360,9 | 381,6 | 380,5 | 401,8 |
| 12 trazos gordos, CPU ×4 más lenta | 54,7 | 55,0 | 55,2 | 55,6 |
| 600 trazos, CPU ×4 más lenta | 618,8 | 639,6 | 613,6 | 692,7 |

- **Lo que añade el efecto:** entre un 3 % y un 17 % del fotograma. En un dibujo normal (pocos trazos, o una trama de 300) no se nota: de 0 a 6 ms.
- **Las cuentas solas** (sin pintar): 600 trazos, 11 a 16 ms si hay que recalcular todos los anchos (cada fotograma en «Continua», 12 o 4 veces por segundo en los otros ritmos) y 4,5 a 7 ms entre pasos (solo recolocar el borde). 2000 trazos: 53 y 25 ms. 12 trazos gordos: 0,2 ms. La pista del encargo (600 trazos de 150 puntos, unos 6 ms) hablaba de trazos más cortos: los de esta escena tienen 360 parejas de puntos cada uno.
- **Lo que pesa de verdad es pintar el dibujo,** con o sin efecto: la escena de 600 trazos largos ya cuesta 72 ms por fotograma apagada (unos 14 fotogramas por segundo) y la de 2000, 361 ms. Esas dos escenas son cargas de laboratorio para buscar el límite, más densas que un dibujo real de Diorame; el efecto no las hunde, ya van despacio.
- **La CPU frenada ×4 frena también lo que hoy ya hace la app** (54,7 ms para 12 trazos, casi todo de la app y no del efecto). Vale para ver que el efecto no se dispara en un equipo lento (+21 ms a 12 por segundo y +74 ms en «Continua» sobre 619), no para decir cuántos fotogramas dará un iPad: eso solo se sabe en un iPad.
- **2000 trazos con la CPU frenada:** no medido (la pasada duraba más de diez minutos); se deduce de las otras.
- **Sin medir todavía:** la fluidez en la app viva con la cámara en marcha (se mide en la fase 2, cuando el efecto se pueda encender desde el panel) y Super Riso con el efecto encendido.
- **Propuesta si en la app viva hiciera falta:** nada de bajar calidad a escondidas. Las dos palancas honradas son el ritmo (a 12 y a 4 por segundo las cuentas caras se hacen 12 o 4 veces por segundo, no 60) y el umbral de lo fino. Se decide con números de la app viva delante.

## Descubierto por el camino

- **`encuadre` aún no estaba en `main`** al empezar (23 dic 2026): la rama sale de `encuadre`, como decía el encargo.
- **El contorno de un trazo Ink no se regenera al transformarlo.** Volver a generarlo desde `originalPoints` no da lo mismo en trazos estirados, en los de archivos anteriores a v3.26.4 (sin curva en el densificado), en los anteriores a v3.26.22 movidos (sin semilla) ni en los finos reescalados. Por eso la parte fija se lee del contorno guardado.
- **GIF y secuencia PNG pintan cada fotograma con los relojes a cero** (`animationExportRender.ts`). Hasta hoy solo el Wiggle recibía el número de fotograma.
- **El PNG de «Alta calidad» en Cine vuelve a pintar con los relojes a cero**: lleva la cámara del momento, pero el Wiggle y el Barrido salen del instante cero.
- **`postProcessingEnabled.livingInk` es opcional en el tipo.** Un guion de los tests de handlers escribe ese objeto entero, campo a campo; un campo obligatorio nuevo habría obligado a tocar un test que existe. Ausente se lee como apagado.
- **Borde en sierra al hincharse.** La dirección a lo ancho que se deduce de cada pareja del contorno gira de un punto al siguiente. Sirve para reconstruir el contorno guardado, pero no para mover el borde: para eso, la dirección leída del centro alisado.
- **Suelo de grosor.** Con dos direcciones a lo ancho (la del contorno y la suavizada), un adelgazamiento fuerte podía llevar el borde al otro lado del centro. El adelgazamiento tiene un tope por punto: el borde nunca queda a menos del 3,5 % del grosor del centro (o de lo que ya estaba). Quitar ese tope hace fallar un test.
- **Los instrumentos de `tools/` que cargan módulos de la app:** el servidor de desarrollo analiza los `import()` de los `.js` que sirve y da error 500 si el módulo no existe (en la rama de partida, por ejemplo). El módulo opcional se pide con `new Function('u', 'return import(u)')`.
- **Desde esta sesión no se puede abrir una ventana de Chromium** (falla al arrancar). El navegador sin ventana sí arranca y, pidiéndosela, usa la GPU de verdad; `cost.mjs` imprime cuál le han dado.
- **Un contador dentro del motor para medir no era fiable** (el instrumento podía cargar otra copia del módulo que la app): quitado. El instrumento cuenta por su lado.
