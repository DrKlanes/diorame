# «Tinta viva»: la tinta camina por el trazo

Documento del encargo. **Publicada en la v3.36.0 (24 dic 2026).** Se hizo en la rama `tinta-viva`, salida de `encuadre` (7ee9420a, que ya llevaba `main` v3.33.2) el 23 dic 2026; el informe de cierre y las tareas cuentan cómo estaba la rama antes de fusionarla.

## Informe de cierre (24 dic 2026)

Para quien revise la rama por su cuenta. Rama `tinta-viva`, salida de `encuadre` (`7ee9420a`). El código no cambia desde `79e3fe66`; lo posterior son solo documentos. Sin versión, sin tags, sin nada en `main`. Árbol limpio.

**Qué funciona y cómo se comprobó**

- **El efecto:** en Cine («Plana» incluida), los gordos y finos de los trazos de Tinta caminan por la línea. Solo Tinta, no cambia el dibujo, nada sincronizado, tres controles (Fuerza, Tamaño de la mancha, Ritmo) que viajan en el `.dior`. Moisés lo vio en `localhost:3000` y dio el visto bueno: «la tinta está perfecta ahora», «Vale, ciérrala».
- **Apagado, 0 píxeles de diferencia** con la rama de partida: 32 casos con la misma huella (Dibujar, Cine con FX, texto, alta calidad y más); encendido, 8 de 8 cambian. `tools/living-ink/offcheck.mjs`.
- **Exportaciones de verdad, pedidas desde el menú Exportar** (`tools/living-ink/exports.mjs`, repetido con el código final): dos exportaciones seguidas dan los mismos fotogramas (vídeo 150 de 150, GIF 3 de 3, secuencia PNG 3 de 3); apagado, los mismos que la rama de partida en las tres; el bucle del vídeo cierra (del último fotograma al primero 0,36 de diferencia media, entre 0,34 y 0,38 de un paso normal, frente a 7,13 de dos fotogramas lejanos; a 12 por segundo, 0,88 entre 0,87 y 0,92); el PNG de «Plana» es idéntico al píxel a lo que se ve en pantalla.
- **Frente a la muestra de Moisés:** el borde queda a 0,36 px como mucho del de la muestra y sin dientes (`tools/living-ink/compare.html`).
- **Pruebas:** tipos, lint (0 avisos), 1849 tests en 101 archivos, build con sus guardias y 28 de 28 pruebas de uso. Nuevos de esta rama: `tests/livingInk.test.ts` (27), `tests/livingInkExport.test.ts` (4) y `e2e/livingInk.spec.ts` (2). Ningún test que existiera se ha tocado.

**Fluidez** (RTX 5070 Ti, Chromium desechable; fotogramas por segundo con la cámara en marcha, sin efecto / a 12 por segundo / Continua): 12 trazos gordos, 60 / 60 / 60; trama de 324 trazos, 42 / 44 / 44; 600 trazos largos, 40 / 42 / 36,5. En un dibujo normal no quita fotogramas.

**Qué no se pudo probar**

- iPad. Super Riso con el efecto encendido.
- A mano: «Grabar toma», «Redes», el PNG de «Alta calidad» de un preset 3D y la grabación en tiempo real (comparten camino con lo comprobado).
- 2000 trazos y CPU frenada con el motor definitivo. La fluidez se midió con la velocidad 1,7; la velocidad no cambia el trabajo por fotograma.

**Qué cambió Moisés sobre el encargo** (manda sobre él): un tercer control, Tamaño de la mancha; con el efecto encendido el grano del borde desaparece y el contorno se construye liso desde la línea dibujada; la tinta más lenta (1,3 en vez de 1,7); la mancha baja hasta 0,05 para acercarse al trazo rugoso de Dibujar.

**Qué decidí yo** (detalle en «Decisiones propias»)

- Los bucles cierran fundiendo la tinta consigo misma una vuelta atrás.
- El PNG que se vuelve a pintar solo recibe el reloj de la vista con el efecto encendido, para que apagado salga byte a byte como antes.
- Por debajo de 2,5 px en pantalla el trazo se queda quieto y parejo; de 2,5 a 5 px la Fuerza entra poco a poco.
- El valor 1,3 de la velocidad (Moisés pidió «un poquito más lenta») y el suelo 0,05 de la mancha.

**Avisos**

- **Hacia 0,05 de mancha el borde tiembla más de lo que camina** (las manchas son tan cortas como la separación de los puntos del eje). Moisés lo vio y lo dio por bueno.
- **Un trazo estirado en una sola dirección** se pinta con un grosor parejo mientras el efecto está encendido. Sin resolver; apuntado en `docs/ux-debt.md`.
- **Peso:** el motor va en el archivo principal, porque el pintado es síncrono. Desde la v3.36.2 ese archivo tiene ~57 KB de margen hasta su tope de 750 KB (`docs/arranque-ligero.md`).
- **Para fusionar:** la rama sale de `encuadre`, que tiene que entrar en `main` antes o a la vez. Faltan la versión, el tag y la entrada del changelog con su número (hoy está como «Sin publicar»).
- **`contexto-producto.md`** del proyecto de Claude.ai no se ha tocado: hay que añadirle Tinta viva al fusionar.

## Retomar

Si la sesión se corta, empieza por aquí.

- **Dónde:** `C:\Users\Usuario\Desktop\diorame-espacio`, rama `tinta-viva`. Nunca `main`, nunca la carpeta `Desktop\Diorame\`. No se sube nada más a `encuadre` ni a `espacio`.
- **Estado:** **cerrada el 24 dic 2026.** Las cinco fases hechas y subidas a `tinta-viva`; Moisés la vio en el PC, pidió la tinta más lenta (1,3) y la mancha hasta 0,05, y dio el visto bueno («la tinta está perfecta ahora», «Vale, ciérrala»). Queda fuera de esta rama: fusionarla en `main` con su versión y su tag (lo decide Moisés; sale de `encuadre`, que tiene que entrar antes o a la vez) y `contexto-producto.md` del proyecto de Claude.ai. Lo que quedó sin probar: `docs/ux-debt.md`.
- **Para verla:** `npm run dev -- --open false`, Cine, panel de FX, fila «Tinta viva». Sin interfaz: `node tools/living-ink/generate.mjs` y, en la consola de `localhost:3000`, el instrumento de `tools/living-ink/README.md`.
- **La muestra:** `muestra-sin-grano.html` (Moisés, 23 dic 2026), que sustituye a la `muestra.html` del encargo. El lienzo de arriba es el trazo que se quiere; el de abajo, el problema (el borde guardado con su grano). Su código está copiado tal cual en `tools/living-ink/compare.html`, que la pone al lado de la app, y sus fórmulas en `tests/livingInk.test.ts`.
- **Comprobar antes de seguir:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run e2e`.
- **Si se retoma para un ajuste:** el valor se cambia, se mira en `localhost:3000` con las escenas de `tools/living-ink/out/` y lo juzga Moisés; después, las cinco comprobaciones, `offcheck.mjs` (apagado, 0 píxeles) y, si toca exportaciones, `exports.mjs`.
- **Lo que no se toca:** el ciclo de vida del bucle RAF, el trazo en vivo, los handlers de puntero, lo que dibuja hoy `generateInkStroke` y `_inkSmoothPass`, la versión y los tags.

## El efecto

En los trazos hechos con el Brush en modo Ink, los gordos y finos avanzan a lo largo de la línea, en el sentido en que se dibujó, como si la tinta corriera por dentro. La línea no se mueve de su sitio. No es un wiggle, ni un temblor, ni un cambio de forma al azar.

Desde el 23 dic 2026 (Moisés, tras verlo en marcha dos veces): **mientras Tinta viva está encendida, el grano del borde desaparece.** El contorno se construye entero y liso a partir de la línea que dibujó la mano, y lo único que se mueve son los gordos y finos. Al encenderlo el trazo pasa de rugoso a liso: es a propósito. Al apagarlo vuelve el trazo de siempre, con su grano, sin un píxel de diferencia.

## Contrato (cerrado)

1. **Solo Ink.** Afecta a los trazos con `brushMode: 'ink'` que conservan su línea original. Uniforme, Fluido, Blob, texto, imágenes y borradores no cambian.
2. **Solo en Cine,** «Plana» incluida, y en lo que se exporta desde Cine: PNG, vídeo, «Grabar toma» y GIF. Dibujar no cambia. El modo Diorama y la mesa, de momento, tampoco.
3. **No modifica el dibujo.** Es un FX: se calcula al pintar. Nada de reescribir `points`, ni pasos de deshacer. Apagarlo devuelve exactamente lo de antes.
4. **La línea manda.** El eje, el grosor base, el color y el degradado son los del trazo. Viajan el ancho y las rebabas del borde. El grano del borde no viaja: mientras el efecto está encendido, desaparece (Moisés, 23 dic 2026; ver «Cambio de modelo»). El ruido se desplaza por la longitud del trazo, con su propia semilla.
   - **Nada va sincronizado.** Cada trazo lleva su propio dibujo de manchas y empieza en un punto distinto. Cada capa tiene su velocidad, claramente distinta de la de sus vecinas (orientativo: entre 0,7 y 1,3 veces la normal), y dentro de una capa cada trazo se aparta un poco de ella (orientativo: hasta un 12 %). Una capa se lee como una corriente, no como un desfile ni como un hormiguero.
   - Esas diferencias son fijas: salen de la semilla del trazo y de su capa, y son las mismas al volver a abrir el dibujo y al exportar. En los bucles, cada velocidad se ajusta a la vuelta entera más cercana.
   - El Ritmo (12 o 4 por segundo) es común a todo el dibujo: cambian a la vez, como fotogramas, pero avanzan distinto.
5. **Con el FX apagado, 0 píxeles de diferencia** con la rama de partida, en Dibujar, Cine y exportaciones.
6. **Mismo fotograma, mismo resultado.** El tiempo sale del reloj del fotograma y no de `Math.random` ni de la hora, para que el vídeo salga igual que la vista.
7. **Los bucles cierran sin salto.** Donde la exportación sea un bucle, el ruido es periódico y da vueltas enteras.
8. **Archivo:** los ajustes viajan en el `.dior` como los de los demás FX. Un archivo sin ellos se abre como siempre, con el efecto apagado.

### Ajustes
- Aparece en el panel de FX como una fila más, con la anatomía de las que ya hay. Nombre provisional: «Tinta viva» / «Living ink». Icono propio, dibujado como los demás.
- **Tres controles** (el encargo pedía «dos, no más»; el tercero lo pidió Moisés el 23 dic 2026): Fuerza (deslizador, de 0,5 a 3,5), Tamaño de la mancha (deslizador, de 0,05 a 1,5) y Ritmo, con tres opciones: **Continua · 12 · 4** por segundo. Por defecto, 12.
- **Tamaño de la mancha, en la escala de la muestra:** 1 es el largo de las manchas con que se dibuja un trazo de Tinta; 0,65, el valor de partida, significa lo mismo que el 0,65 de la muestra.
- Valores por defecto: los que Moisés marcó en la muestra el 23 dic 2026 (leídos de su captura): fuerza 1,9, tamaño de mancha 0,65, velocidad 1,7. **Velocidad: 1,3 desde el 24 dic 2026** (Moisés, al verla en la app: «un poco demasiado rápido, un poquito más lenta»; 1,3 lo elegí yo, un 24 % menos, y queda a su ojo). La velocidad queda fija, relativa al grosor de cada trazo. (Los primeros, del encargo, eran velocidad 2,3, fuerza 2,5 y mancha 0,6.)
- Si el dibujo no tiene ningún trazo Ink, la fila lo dice en vez de parecer rota.

### Lo fino y lo denso
- Un trazo que en pantalla queda más fino que un umbral no se anima. Entra y sale del efecto de forma gradual: **lo que baja es la Fuerza, sobre el contorno liso** (ver «Decisiones propias»). El umbral se busca y se enseña.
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
- Tests nuevos: el ruido se desplaza y no tiembla, el eje no se mueve, un fotograma congelado es un trazo de Tinta, el bucle cierra (grano incluido), y apagado no cambia nada.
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
Sin React ni lienzo: solo cuentas, para poder probarlas en `npm test`. Es el lienzo de arriba de `muestra-sin-grano.html`, con lo que la app necesita alrededor.

- **Parte fija, una vez por trazo** (se guarda aparte, colgada del propio trazo, y se tira sola cuando el trazo cambia). Sale de `originalPoints`, la línea que dibujó la mano; **del contorno guardado no se usa nada**:
  - **el eje:** la línea densificada (paso `max(grosor / 5, 1,5)`) y suavizada con 6 pasadas de peso 0,3, extremos fijos. Sin la sacudida que el generador da a su eje. Es la línea de Moisés y no se mueve;
  - la dirección a lo ancho (la perpendicular al eje), la longitud recorrida, el grosor (`brushThickness`), el límite de ancho en el lado interior de las curvas y la caja del trazo.
- **Parte que se mueve, una vez por paso:** el medio ancho de cada lado, con las fórmulas de la muestra, que son las de `generateInkStroke` leídas `avance` más atrás:
  - mancha de ancho cada `grosor × 4 × tamaño` y rebabas cada `max(grosor × 5, 35) × tamaño`;
  - ancho `1 + fuerza × (0,22 · ruido + 0,10 · ruido fino)`, con un mínimo de 0,12; rebaba de cada lado `1 + fuerza × (0,15 · ruido + 0,08 · ruido fino)`, con un mínimo de 0,3;
  - avance `velocidad × tiempo`, con velocidad normal `1,3 × 2,2 × grosor` por segundo (`INK_SPEED`; 1,3 en la escala del deslizador de velocidad de la muestra).
  - Ningún otro ruido.
- **El contorno:** cada borde es el eje más o menos el medio ancho de su lado, a lo ancho del eje. Las puntas son redondas, con el medio ancho que tenga el extremo en ese instante (12 puntos cada una).
- **Comprobado contra la muestra** (`tools/living-ink/compare.html`, mismos trazos, semilla, grosor y valores): los anchos son los de la muestra número a número (test), el borde de la app queda a 0,36 px como mucho del de la muestra con grosor 8, y los dos tienen los mismos dientes: ninguno (0,03 px de desvío medio por punto, frente a 1,13 px del trazo quieto con su grano).
- **Nada sincronizado:** la semilla es `inkSeed` (o, en un trazo antiguo, la que saldría de sus coordenadas). De ella salen el dibujo de manchas, el punto de arranque y un desvío de velocidad de hasta el 12 %. La capa pone su factor, de una lista fija por número de capa entre 0,7 y 1,3, alternando para que dos vecinas nunca se parezcan.
- **Ritmo:** el tiempo se redondea hacia abajo al paso (1/12 o 1/4 de segundo) para todos a la vez.
- **Bucles:** ver «Decisiones propias».

### Estado y archivo
- `postProcessingEnabled.livingInk` (apagado por defecto; opcional en el tipo, ver «Descubierto por el camino»), `postProcessing.livingInk` (fuerza, 0,5 a 3,5; por defecto 1,9), `postProcessing.livingInkMark` (tamaño de la mancha, 0,05 a 1,5; por defecto 0,65) y `postProcessing.livingInkRate` (0 continua, 12 o 4; por defecto 12). Sin acciones nuevas: `TOGGLE_FX` y `SET_FX_INTENSITY`.

### Render (con el permiso del encargo para el pintado de trazos en Cine)
- `renderLayerBody.ts`: con el efecto encendido, a un trazo Ink se le pasa a `renderPathShape` el contorno animado en lugar de `shape.points`. Con el efecto apagado no se ejecuta ni una línea nueva.
- El degradado de una capa en «Degradado» se sigue calculando con el contorno guardado, para que no respire con las manchas.
- Super Riso recibe el paso de la tinta entre «lo que se anima solo», para que sepa que la imagen cambia.

### Exportaciones (fase 3, hecha)
Lo que la tinta lee es el reloj del fotograma. Cada exportación le da el suyo:

- **Vídeo y «Grabar toma»** (`cinemaVideo.ts`): el reloj ya avanzaba un fotograma por fotograma. Sin cambios de código. «Desde: Ahora» arranca en el instante de la vista; «El inicio» y las tomas, en cero.
- **GIF y secuencia PNG** (`animationExportRender.ts`): cada fotograma se pintaba con el reloj a cero. Ahora el fotograma `i` lleva el segundo `i / fps`. Lo otro que lee ese reloj al pintar, el Barrido del foco, está apagado en la animación de dibujos, así que con el efecto apagado no cambia nada (comprobado).
- **PNG:** «Resolución de pantalla» en un preset 3D copia el lienzo que se ve, así que ya lo llevaba. Los que vuelven a pintar (todos los de «Plana», «Alta calidad» y «Redes») reciben el segundo que marca la vista (`seconds`): sale la tinta del instante en pantalla. Solo con el efecto encendido: ver «Decisiones propias».
- **«Grabar vídeo» en tiempo real** (donde el navegador no codifica H.264) y el vídeo de la animación en Dibujar graban el lienzo que se ve: llevan lo que haya en pantalla, sin cierre de bucle.
- **No lo llevan, por contrato o porque son de Dibujar:** timelapse, SVG, capas (ZIP), la miniatura del archivo y lo que el Lab pinta de un `.dior`.

Comprobado con las exportaciones de verdad, pedidas desde la interfaz (`tools/living-ink/exports.mjs`): ver «Fase 3: lo comprobado».

## Decisiones propias (para contar al final)

- **El eje se densifica con la curva del generador, no con rectas.** La muestra parte cada tramo largo en línea recta; el generador de Tinta, desde v3.26.4, pone los puntos intermedios sobre una curva que pasa por los puntos de la mano, para que un trazo rápido (pocos puntos, muy separados) no salga a facetas. El eje usa esa misma curva, copiada del generador (que no se toca), para coincidir con el trazo que se ve. En un trazo dibujado despacio no hay diferencia; en el perro de la muestra, 0,23 px.
- **La transición de los trazos finos: baja la Fuerza, no se mezcla con el contorno guardado** (pedido por Moisés: que el grano no asome mientras se mueve). Con el efecto encendido todo trazo de Tinta en cuadro se pinta liso. Por debajo de 2,5 px en pantalla, con Fuerza 0: ancho parejo y quieto. De 2,5 a 5 px la Fuerza sube poco a poco hasta la del control. No hay salto en ningún punto, ni al acercar o alejar la cámara. Consecuencia: los trazos demasiado finos para animarse también pierden el grano y sus gordos y finos mientras el efecto está encendido (a menos de 2,5 px no se distinguen).
- **Las puntas son un arco de 12 puntos** centrado entre los dos bordes del extremo, con el medio ancho que tenga en ese instante: el círculo que pinta la muestra.
- **Trazos volteados:** se intercambian las rebabas de los dos lados, para que el trazo volteado se mueva como la imagen en espejo del original (hay test).
- **Bucles: se cierran con un fundido, no con vueltas enteras.** El contrato pedía ruido periódico que dé vueltas enteras, ajustando cada velocidad. Eso obliga a que las manchas se repitan a lo largo del trazo cada tanto como avanzan en una vuelta: en un bucle corto (un GIF de medio segundo) se repetirían cada dos o tres manchas, como cuentas de un collar. En su lugar, durante el bucle la tinta se funde poco a poco con una copia de sí misma retrasada justo una vuelta. Resultado: el último fotograma enlaza con el primero sin salto, en cualquier duración, sin repetir manchas y sin tocar la velocidad de nadie. Es lo único del contrato que se ha resuelto de otra manera; el fin (cláusula 7) se cumple y se prueba. Si Moisés prefiere las vueltas enteras, se cambia en la ronda de ajustes.
- **El PNG que se vuelve a pintar lleva la tinta del instante en pantalla, y solo se le da ese reloj con el efecto encendido.** Hasta hoy esos PNG se pintaban siempre con el reloj a cero. Darle el reloj de la vista también movería el Barrido del foco de un PNG de «Alta calidad» (hoy sale siempre en su primera capa, no donde se ve), y eso cambiaría píxeles con el efecto apagado, que el contrato prohíbe. Por eso el reloj solo se pasa con Tinta viva encendida; con ella encendida, de paso, el Barrido del PNG sale donde se ve. Apagada, todo como estaba.
- **En un GIF o una secuencia PNG cada fotograma es otro dibujo** (una capa por fotograma), así que ahí «cerrar el bucle» no tiene nada que enseñar: no hay continuidad de un fotograma al siguiente. La tinta de cada fotograma va en su segundo y el fundido de la vuelta se aplica igual. Donde el cierre se ve, y se ha medido, es en el vídeo.
- **Trazos estirados en una sola dirección: se quedan como están** (grosor parejo con el efecto encendido). Moisés dio el visto bueno al trazo liso sin pedir otra cosa; sigue apuntado en `docs/ux-debt.md` por si lo quiere en la ronda de ajustes.
- **Todo lo que se exporta con más de un fotograma cierra sobre sí mismo** (vídeo, toma, GIF, secuencia PNG). Con la cámara quieta («Plana», Libre sin mover) el vídeo entero queda en bucle perfecto. Con una cámara que no cierra no se nota.
- **Rango del Tamaño de la mancha: de 0,05 a 1,5,** en la escala de la muestra. La muestra paraba en 0,2; Moisés pidió bajar de ahí el 24 dic 2026, «para que quien quiera tenga un aspecto parecido al original de Dibujar». Pintado junto al trazo de Dibujar antes de abrirlo: con la mancha en 0,10 y la Fuerza hacia 1 el borde queda con dientes cortos y el cuerpo parejo, parecido al original; con la Fuerza de partida (1,9) sale más rugoso que el original, con bultos. No es el mismo grano: el de Dibujar es un vaivén de la línea, este son dientes en el ancho. **Límite conocido:** hacia 0,05 las manchas son tan cortas como la separación de los puntos del eje, y entre dos poses cambian de forma más de lo que avanzan (de lo que cambia, lo que no es avance: 1 % en 0,20, 2 % en 0,12 y 5 % en 0,05 con grosor 20; 8 %, 13 % y 31 % con grosor 8). A 12 o 4 poses por segundo se lee como una línea que hierve; de continuo, como un temblor fino. Arreglarlo pediría más puntos en el eje (más coste): sin hacer.
- **Umbral de lo fino:** nada por debajo de 2,5 px de grosor en pantalla, todo a partir de 5 px, gradual entre medias (`INK_THIN` en `livingInkFrame.ts`). Por debajo de 2,5 px el cambio de ancho es de menos de un píxel y se lee como un parpadeo, no como tinta que camina. **Pendiente del ojo de Moisés en la fase 4.**
- **Un solo sitio de enganche:** una condición en `renderLayerBody.ts` y un argumento opcional en `renderPathShape.ts`. Ni el bucle RAF, ni la forma de `RenderContext`, ni el trazo en vivo, ni los handlers.
- **Mínimo para que no se rompa:** el trazo nunca baja del 7 % de su grosor, y en el lado interior de una curva cerrada el borde no pasa del radio de la curva (o de la mitad de su grosor, si es más).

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
- [x] Icono propio. Fila con Fuerza, Tamaño de la mancha y Ritmo. Aviso si no hay trazos Ink.
- [x] Español e inglés, claro y oscuro, teclado y lector de pantalla (deslizadores con nombre, Ritmo como grupo de opciones).
- [x] Botón en la píldora plegada.
- [x] Cambio de modelo pedido por Moisés (dos rondas): contorno liso construido desde la línea original, sin grano. Comparación con `muestra-sin-grano.html` en tres instantes.
- [x] Tests (`tests/livingInk.test.ts`, 27) y e2e (`e2e/livingInk.spec.ts`, 2). 0 píxeles apagado, repetido. `REFERENCE.md`.
- [x] Veredicto de Moisés sobre la comparación: «Vale, sigue» (24 dic 2026). Subida (`a1a448d9`).
- [x] Fluidez en la app viva con la cámara en marcha: ver «Fase 3: lo comprobado».
- [ ] Super Riso con el efecto: sin medir.

### Fase 3 · Exportaciones y bucles
- [x] PNG, vídeo, GIF y secuencia PNG llevan el efecto (exportaciones de verdad, desde la interfaz). «Grabar toma» usa el mismo camino que el vídeo, con el reloj desde cero: no se ha grabado una toma a mano.
- [x] El bucle cierra en un vídeo real, de continuo y a 12 por segundo (fotogramas comparados). En el GIF no hay continuidad que medir: ver «Decisiones propias».
- [x] Mismo fotograma, mismo resultado: dos exportaciones seguidas, los mismos fotogramas, en las tres rutas.
- [x] Apagado, los mismos fotogramas que la rama de partida en vídeo, GIF y secuencia PNG.
- [x] Tests (`tests/livingInkExport.test.ts`, 4). `REFERENCE.md`, `ux-debt.md`, push.

### Fase 4 · Enseñarla en el PC y parar
- [x] Dos escenas de prueba: trazo gordo y trama fina (`tools/living-ink/out/`, abren con el efecto encendido).
- [x] Una sola versión en `localhost:3000`. Ronda de ajustes de Moisés (24 dic 2026): la tinta, un poco más lenta (1,7 → 1,3), y el Tamaño de la mancha, por debajo de 0,20 (hasta 0,05). «La tinta está perfecta ahora.»

### Fase 5 · Cierre
- [x] Ajustes de la ronda. Changelog. Informe de menos de una página (en el mensaje de cierre de la sesión). «Vale, ciérrala» (Moisés, 24 dic 2026).

## En la mesa (26 dic 2026)

Publicado en la v3.53.0 como prueba, tras un parámetro en la dirección. Abierto para todos en la v3.54.0. Desde la v3.55.0 caminan todas las capas con tinta, y el visor la enseña antes de ir a la mesa. Cómo funciona por dentro: REFERENCE.md §8, «Walking ink».

- **Visto en aparato [VERIFICADO, Moisés, 26 dic 2026]:** London se ve perfecto en su iPad y en su Pixel. El visor de Apple lee cada canal de una misma imagen.
- **Decidido (Moisés, 27 dic 2026): camina toda la tinta, como en Cine, también la de varios colores o en degradado,** aunque el dibujo pierda nitidez, con un tope. Sustituye a su decisión del día anterior (esas capas, quietas), tras ver un dibujo en el que casi nada se movía.
- **De fábrica, lo que diga Cine:** si el dibujo lleva Tinta viva encendida, la mesa sale con la tinta caminando. El interruptor «Tinta viva», tras Stop Motion, está en «Efectos», en la tarjeta de antes de la cámara y sobre la cámara de Android, y solo si alguna capa visible puede caminar. Se puede encender aunque en Cine esté apagada: usa la Fuerza y el Tamaño de mancha que guarda el dibujo.
- **Lo elegido viaja al móvil** y sigue tras recargar. Un envío de una versión sin ese interruptor se abre como lo tenga el dibujo.
- **«Reducir movimiento»** la abre apagada, como los demás efectos de la mesa; se puede encender a mano.
- **El visor la enseña (v3.55.0):** las mismas cinco poses, el mismo ritmo y las mismas capas que la mesa. Las pinta después de enseñar el dibujo, que hasta entonces se ve con la tinta quieta. Mientras se mueve el encuadre, la tinta para, y vuelve al soltar. El interruptor sale con cualquier dibujo que pueda caminar, haya mesa o no.
- **En Android** se prepara lo elegido, para que quien la lleva apagada no pague nada. Apagarla sobre la cámara es instantáneo. Encenderla allí por primera vez pinta las poses en ese momento (2,6 s con London en el PC, sin tarjeta gráfica); la imagen puede pararse a ratos. [POR CONFIRMAR en aparato]
- **Saber si un dibujo puede caminar** se calcula sin pintar nada (de 0,5 a 13 ms en el PC). Coincide con lo que de verdad camina en 16 dibujos de 16.

- **Qué se ve:** la tinta de Cine en cinco poses que cambian a saltos, 3,75 por segundo; una vuelta dura 1,33 s. Fuerza y Tamaño de mancha son los del dibujo. El Ritmo no viaja: el paso de la mesa es fijo para que las vueltas quepan enteras en los 12 s del archivo.
- **El bucle:** la tinta avanza a la velocidad de Cine y va cediendo el sitio a la misma tinta una vuelta más atrás, así que la pose que sigue a la última es la primera. En London, el paso que cierra cambia entre el 5,7 y el 14,3 % de la tinta según la capa; los demás, entre el 4,3 y el 14,4 %. La cesión va a ritmo parejo y no con la curva de las exportaciones: con cinco poses, esa curva cambiaría más a mitad de vuelta que en el cierre.
- **Por qué cinco poses y no más:** cinco siluetas y la de lo que está quieto son los seis canales de dos PNG, lo mismo que hoy gastan el color y la transparencia de una capa. Con seis poses haría falta un tercero y un 18 % menos de lado.
- **Qué capas caminan:** todas las que tienen tinta. Lo que cambia es lo que cuestan, en imágenes de una capa quieta: tinta de un color, 1; de dos colores, 2 (una silueta por color y pose); el resto, 3,5, porque cada pose es una imagen entera de la capa (tinta de tres colores o más, degradado de color, otro color pintado «dentro» sobre la tinta, o una imagen importada). Media más si el relleno tiene varios colores.
- **La memoria no sube del tope de hoy:** una capa con el relleno de varios colores pide una imagen más, y entonces el dibujo se hornea algo más pequeño. London, con rellenos de dos colores en tres de sus capas, pierde un 8 % de lado.
- **El tope:** ningún dibujo baja del 65 % de su lado (`keepSharp`, `table/tablePlans.ts`). Si lo haría, las capas que más piden se quedan quietas, de mayor a menor, hasta que quepa. Un dibujo de una sola capa nunca llega. Medido con un dibujo de ocho capas, siete con tinta y dos de ellas de muchos colores: caminan las siete y el lado baja un 30 %.
- **Dos tintas, sin costura:** la de abajo sigue por debajo de la de arriba en el borde que comparten. Frente a la capa pintada entera: ningún píxel a más de 11 niveles de 255.
- **Falso camino:** una sola imagen de color para todas las poses en las capas de varios colores. En los cruces el trazo sale mordido 10–15 px, 2–3 mm en la mesa.
- **Se pierde** la mota de papel del relleno de un solo color en las capas que caminan (un 3,5 % de sombra como mucho): va como color plano, con el tono medio de esa mota.

| London (5 capas, 4 con tinta), con todos los efectos | Hoy | Con la tinta |
|---|---|---|
| Tamaño de las capas | 2015×1616 la mayor | el mismo |
| Texturas | 35,86 Mpx, 137 MB | 35,90 Mpx, 137 MB |
| Pico de lienzos al prepararla | 146 MB | 166 MB |
| Archivo (Chromium / WebKit) | 4,21 / 3,87 MB | 6,90 / 5,50 MB |
| Tiempo en el PC (Chromium / WebKit) | 1,1 / 3,1 s | 1,5 / 4,0 s |

**Comprobado** en el PC: con la tinta apagada, el archivo es idéntico byte a byte al de la v3.53.0 (cinco dibujos, con y sin Grunge, Vibración y marcas, y London en WebKit); la escena de Android, pintada con WebGL, cierra la vuelta en la misma imagen, y encendida sobre la cámara queda igual que preparada encendida. En un iPhone y un Android simulados y en el ordenador: el interruptor sale en sus tres sitios, no sale con un dibujo que no puede caminar, lo elegido viaja y aguanta una recarga, y un enlace con el parámetro de la prueba se abre sin error.

**v3.55.0, comprobado** en Chromium, sin tarjeta gráfica: los archivos de London (con y sin tinta) y del Papá Noel (sin tinta) son byte a byte los de la v3.54.2; la escena de Android con dos tintas y con capas enteras compila, cierra la vuelta y se para al apagarla; en el visor se ven las cinco poses, también tras acercar y tras cambiar de tamaño la ventana. En el visor, las poses tienen su propio tope de memoria (192 MB en móviles y tabletas, 512 MB en un ordenador): un dibujo con siete capas de tinta en un iPad grande las pinta algo más blandas que el dibujo quieto.

**[POR CONFIRMAR] en aparato:** las capas de varios colores en iPad y en Android, la previa en iPad, la fluidez en Android con dibujos pesados y el momento de encenderla ya sobre la cámara.

## Cambio de modelo (23 y 24 dic 2026)

Moisés, al ver la fase 1 en marcha: «es un fluir extraño que no se corresponde exactamente con el trazo rugoso del trazo original». Hubo dos intentos fallidos antes de dar con la causa, y los dos se dejan escritos para no repetirlos.

- **FALSO CAMINO 1 (fase 1): «el borde conserva su grano».** El motor desplazaba a lo ancho el borde guardado, así que la sacudida del eje (el grano) se quedaba clavada y por encima pasaban las manchas. Dos texturas a dos velocidades (una a cero) se leen como algo raro, no como tinta. La primera muestra no lo delataba porque su trazo no tiene grano. **Decisión anulada por Moisés.**
- **FALSO CAMINO 2 (23 dic): que el grano viaje con las manchas.** Eje quieto y grano leído `avance` más atrás, con los puntos resbalando por el eje. Fluía, pero seguía sin ser el trazo de la muestra. **Anulado por Moisés:** «Ya sé por qué no llegamos al trazo de la muestra: es el grano del borde».
- **Lo que vale:** con el efecto encendido el grano desaparece. El contorno se construye entero desde `originalPoints`, liso; nada del borde guardado, ni sumado ni mezclado. Ver «La pieza central». Lo que en la fase 1 se descartó («sustituir el ancho entero quedaba más liso que el trazo quieto») era justo lo que se buscaba.
- **Comparación con la muestra antes de enseñarlo** (pedida por Moisés): `localhost:3000/tools/living-ink/compare.html`. El perro de la muestra, con sus semillas y grosor 8, fuerza 1,9, mancha 0,65, Continua, en tres instantes (1, 2,5 y 4 s): a la izquierda el render real de la app, a la derecha el código de la muestra. Borde a 0,36 px como mucho; dientes, los mismos en los dos (0,03 px), frente a 1,13 px del trazo quieto. La muestra mueve todos sus trazos desde el mismo punto de arranque; la app da a cada trazo el suyo y su velocidad (contrato), así que a cada trazo de la muestra se le da el avance que le da la app.
- **AVISO: trazos estirados en una sola dirección.** `originalPoints` coincide con lo que se ve en todo lo probado (la diferencia entre el eje liso y el centro del trazo guardado es el propio grano: hasta un 16 a 22 % del grosor), salvo en un caso: un trazo estirado con un tirador lateral. El contorno guardado se estira con él y queda más gordo donde corre a través del estirón; el grosor que guarda el trazo es uno solo (la media de los dos factores). Medido con el reducer real, estirando ×2 a lo ancho un trazo de 20: el horizontal se ve de 22 px y el vertical de 38, y con el efecto encendido los dos miden 28. Agrandar en proporción, girar y voltear coinciden (40 frente a 39,6). **Sin resolver: lo decide Moisés.**
- **Visto bueno de Moisés al trazo liso y a la velocidad nueva** (1,3; antes 1,7), 24 dic 2026. Del umbral de lo fino y de los trazos estirados en una sola dirección no dijo nada al verla: se quedan como están.

## Fase 3: lo comprobado (24 dic 2026)

`node tools/living-ink/exports.mjs http://localhost:3000/ --base http://localhost:3001/`: las exportaciones de verdad, pedidas con clics en «Exportar», en el Chrome del equipo con un perfil desechable, sin ventana y sin GPU (para que dos cargas den los mismos píxeles). Cada fotograma se lee donde la exportación lo entrega. Escena `tinta-gorda` en «Plana», vídeo de 5 s a 30 fps y 1280 px.

| Qué | Resultado |
|---|---|
| Dos exportaciones seguidas, efecto encendido | los mismos fotogramas: vídeo 150 de 150, GIF 3 de 3, secuencia PNG 3 de 3 |
| Encendido frente a apagado | todos los fotogramas distintos en las tres rutas (la exportación lleva el efecto) |
| Apagado, contra la rama de partida | los mismos fotogramas: vídeo 150, GIF 3, secuencia PNG 3 |
| Bucle del vídeo, Continua | paso normal entre fotogramas 0,48 (de 0,46 a 0,51); del último al primero 0,47; dos fotogramas lejanos 7,10 |
| Bucle del vídeo, a 12 por segundo | 60 poses en 150 fotogramas; paso normal 1,19 (de 1,13 a 1,24); del último al primero 1,15; lejanos 7,09 |
| PNG de «Plana» frente al lienzo en pantalla en ese instante (ritmo 4) | 0 píxeles distintos; otra captura 0,7 s después queda a 6,85 |

(Los pasos son la diferencia media de color entre dos fotogramas, de 0 a 255.) El último fotograma enlaza con el primero como un paso más, no como un salto.

- **Los dos fallos, metidos a propósito:** con el reloj del GIF a cero, `tests/livingInkExport.test.ts` falla 3 de 4; con el PNG sin el segundo de la vista, el instrumento da MAL (a 6,29 del lienzo, 4,35 % de los píxeles). Los dos cazados.
- **Un fotograma exportado, mirado** (el 75 del vídeo): el dibujo entero, con los trazos lisos y el papel.
- **La tabla es de la pasada con la velocidad 1,7.** Repetida al cerrar, con la velocidad 1,3 y el código final: todo bien otra vez; bucle de continuo, paso normal 0,36 (de 0,34 a 0,38), del último al primero 0,36, lejanos 7,13; a 12 por segundo, 0,89 (de 0,87 a 0,92), 0,88 y 7,13; el PNG de «Plana», 0 píxeles distintos.
- **Sin probar:** «Grabar toma» a mano (mismo camino que el vídeo), «Redes», el PNG de «Alta calidad» de un preset 3D frente a la pantalla (mismo camino que el de «Plana», a ×2), la grabación en tiempo real, iPad.

### Fluidez con la cámara en marcha

La app viva, preset «Travelling» (`truck`), 1366 × 900, Chromium desechable con la RTX 5070 Ti, 6 s por variante, dos rondas alternadas. Fotogramas por segundo.

| Escena | Sin efecto | A 12 por segundo | Continua |
|---|---|---|---|
| 12 trazos gordos | 60 | 60 | 60 |
| Trama fina, 324 trazos | 42 | 44 | 44 |
| 600 trazos largos | 40 | 42 | 36,5 |

En un dibujo normal el efecto no quita ni un fotograma (y en la trama da dos más: el contorno liso se pinta antes). Solo la carga de laboratorio de 600 trazos largos pierde 3,5 fotogramas por segundo de continuo; a 12 por segundo, el ritmo por defecto, gana 2.

## Mediciones (motor liso, 24 dic 2026)

Misma máquina y mismo método que abajo, otro rato (solo vale comparar columnas de la misma fila). Milisegundos por fotograma, mediana de 20.

| Escena | Sin efecto | A 12 por segundo | A 4 por segundo | Continua |
|---|---|---|---|---|
| 12 trazos gordos | 5,8 | 5,9 | 6,2 | 6,3 |
| Trama fina, 324 trazos | 48,9 | 48,9 | 49,1 | 53,6 |
| 600 trazos largos (433 000 puntos de contorno) | 117,9 | 104,0 | 103,3 | 109,4 |

- **Lo que añade el efecto:** de nada a un 10 % (Continua, en la trama). En la escena de 600 trazos el fotograma sale **más barato encendido** (104 a 109 ms frente a 118): un contorno liso se pinta más deprisa que uno con grano.
- **Las cuentas solas:** 600 trazos, 10,2 ms recalculando todo y 4,3 ms entre pasos (el motor del grano que viaja: 19,6 y 8,6). Trama: 6,7 y 2,5 ms. 12 trazos gordos: 0,2 ms.
- **Sin medir con el motor liso:** 2000 trazos, CPU frenada (la pasada no acababa en diez minutos), Super Riso, iPad. La app viva con la cámara en marcha: arriba.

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
- **El contorno de un trazo Ink no se regenera al transformarlo.** Volver a generarlo desde `originalPoints` no da lo mismo en trazos estirados, en los de archivos anteriores a v3.26.4 (sin curva en el densificado), en los anteriores a v3.26.22 movidos (sin semilla) ni en los finos reescalados. Con el motor liso solo importa el primer caso: ver el aviso de «Cambio de modelo».
- **GIF y secuencia PNG pintaban cada fotograma con los relojes a cero** (`animationExportRender.ts`): solo el Wiggle recibía el número de fotograma. Desde la fase 3 el reloj que lee la tinta lleva el segundo del fotograma.
- **El PNG de «Alta calidad» en Cine vuelve a pintar con los relojes a cero**: lleva la cámara del momento, pero el Wiggle y el Barrido salen del instante cero. Sigue así con Tinta viva apagada (ver «Decisiones propias»); lo del Wiggle, también encendida.
- **El Chromium de las pruebas no codifica H.264; el Chrome instalado, sí.** `exports.mjs` abre el Chrome del equipo con un perfil desechable y sin ventana (no el de Moisés: ni su perfil ni su sesión).
- **`postProcessingEnabled.livingInk` es opcional en el tipo.** Un guion de los tests de handlers escribe ese objeto entero, campo a campo; un campo obligatorio nuevo habría obligado a tocar un test que existe. Ausente se lee como apagado.
- **Borde en sierra al hincharse.** La dirección a lo ancho que sale del centro con grano gira de un punto al siguiente: si el ancho hinchado va por ella, el borde hace sierra. Con el motor liso todo el ancho va por la perpendicular del eje suavizado y no hay sierra.
- **Suelo de grosor.** Cada lado nunca baja del 3,5 % del grosor, ni pasa, en el lado interior de una curva, del radio de la curva. Hay un test que lo recorre a fuerza máxima.
- **Los instrumentos de `tools/` que cargan módulos de la app:** el servidor de desarrollo analiza los `import()` de los `.js` que sirve y da error 500 si el módulo no existe (en la rama de partida, por ejemplo). El módulo opcional se pide con `new Function('u', 'return import(u)')`.
- **Desde esta sesión no se puede abrir una ventana de Chromium** (falla al arrancar). El navegador sin ventana sí arranca y, pidiéndosela, usa la GPU de verdad; `cost.mjs` imprime cuál le han dado.
- **Un contador dentro del motor para medir no era fiable** (el instrumento podía cargar otra copia del módulo que la app): quitado. El instrumento cuenta por su lado.
- **El archivo principal de la app está a 3 KB de su tope** (1 045 576 de 1 048 576 bytes con el motor liso, guardia de `tools/build-guards/check-build.mjs`). El motor va dentro porque el pintado es síncrono; los controles de la fila ya se cargan aparte. El siguiente cambio que añada código al arranque, de esta rama o de otra, tendrá que sacar algo fuera. Avisado a Moisés.
- **e2e:** el botón del modo de trazo solo existe con el Pincel elegido y está dos veces en la página (barra ancha y estrecha): se busca el visible. El panel de FX se queda como se dejó al reabrir un archivo.
- **Un estado sin el campo nuevo deja el trazo sin pintar.** Al añadir `livingInkMark`, la página de desarrollo que ya estaba abierta (estado en memoria, sin el campo) pintaba los trazos de Tinta con cuentas sin número. Un archivo antiguo no tiene ese problema (`LOAD_PROJECT` rellena el valor por defecto, hay test); una página abierta durante el cambio, sí: recargar.
