# Cine fluido (v3.37.1)

Encargo de Moisés, 24 dic 2026: que Cine vaya más fluido al mover la cámara, ordenar lo añadido estos días y encender la focal en Plana cuando sirve de algo. Lo que se ve, se guarda y se exporta no cambia. Rama `cine-fluido`, salida de `arranque-ligero` y puesta al día con `main` (`e083a3cf`, v3.37.0: formas en la goma e Ink primero). Falta la prueba en el iPad.

## En corto

- Al mover la cámara de Cine ya no se redibuja toda la interfaz: solo los mandos de cámara y el lienzo. En un equipo frenado, la interfaz cuesta por paso **unas cuatro veces menos**.
- El total mejora bastante menos, porque la mayor parte del tiempo se va en pintar el lienzo, que quedaba fuera de este encargo. En ese mismo equipo frenado, el dibujo de ejemplo va **de un 11 a un 17 % más fluido** y uno de 500 trazos en 6 capas, **de un 8 a un 10 %**.
- **En un dibujo muy pesado (2000 trazos en 6 capas) no se nota.**
- En un equipo rápido, el dibujo de ejemplo ya iba a 60 fotogramas por segundo y sigue igual, con menos trabajo por detrás.
- La focal se enciende en Plana cuando toca y, cuando no, dice por qué.
- Dibujos y exportaciones: 0 píxeles de diferencia. El formato `.dior` y el código del autoguardado no se han tocado, ni `StrataCanvas.tsx`, ni el motor de pintado. Sin dependencias nuevas.

## Medidas

Contra la v3.36.2, antes de traer la v3.37.0, que no toca Cine. Las dos versiones alternadas en la misma sesión, medianas [VERIFICADO, Chromium con GPU, RTX 5070 Ti]. «Frenado» es el procesador a la cuarta parte de su velocidad; la gráfica no se frena. **No son medidas de iPad** [POR CONFIRMAR].

**Lo que cuesta la interfaz en cada paso, sin contar el lienzo** (dibujo de ejemplo, 2369 trazos)

| Gesto | Antes | Ahora | Frenado, antes | Frenado, ahora |
|---|---|---|---|---|
| Arrastrar | 2,0 ms | 0,4 ms | 9,6 ms | 2,1 ms |
| Pellizcar | 1,6 ms | 0,5 ms | 10,9 ms | 2,9 ms |
| Focal | 1,4 ms | 0,5 ms | 10,1 ms | 2,5 ms |
| Distancia | 1,4 ms | 0,5 ms | 9,6 ms | 2,3 ms |
| Separación entre capas | 1,3 ms | 0,4 ms | 8,3 ms | 1,9 ms |

Sin frenar, y Distancia y separación enteras: 3 rondas. El resto, 8.

**Fotogramas por segundo de verdad, con el lienzo, frenado**

| Gesto | Ejemplo (8 rondas) | 500 trazos en 6 capas (6 rondas) | 2000 trazos en 6 capas (4 rondas) |
|---|---|---|---|
| Arrastrar | 35,5 → 41,4 | 30,3 → 33,0 | 9,4 → 9,6 |
| Pellizcar | 36,2 → 40,8 | 31,4 → 34,0 | 9,4 → 9,5 |
| Focal | 33,9 → 38,5 | 28,9 → 31,9 | 9,2 → 9,4 |

El arrastre en el de 500 trazos se repitió aparte con 14 rondas: 31,8 → 34,5, con las 14 de ahora por encima de la mediana de antes. Y ya con la v3.37.0 dentro, el ejemplo dio lo mismo: arrastrar 35,5 → 41,0 y focal 33,9 → 37,6 (6 rondas).

**Un falso resultado, para no repetirlo.** La primera medida, de 3 rondas, daba un 35 % de mejora en el dibujo de 500 trazos, y otra igual de corta daba un empeoramiento. Ninguna valía: el ordenador salta a ratos a una marcha más rápida y con 3 rondas ese salto decide la mediana. Para los fotogramas por segundo hacen falta 6 rondas o más.

Archivo principal: 709.861 → 709.276 bytes (693 KB, tope 750).

## Qué cambió

| Pieza | Qué es | Commit |
|---|---|---|
| Fluidez | Los paneles ya no se enteran de cada paso de la cámara; sus mandos y el autoguardado, sí | `0b908282` |
| Gestos y «Espacio» | Una sola medida de profundidad, un solo umbral de arrastre y un solo «de qué capa es este trazo» | `76cecd39` |
| Filas de efectos | Título, deslizador y selector, que estaban copiados en cada fila, también en Tinta viva, son ahora tres piezas comunes | `f67b5243` |
| Focal en Plana | Se enciende con los FX activos y al menos uno de Distorsión, Niebla o DoF (en animación, los dos primeros). Si no, apagada y con su motivo | `f61603c1` |

Cada una se puede deshacer sin tocar las demás; en la documentación puede pedir un ajuste a mano.

**La focal en Plana.** Con el ratón, el motivo sale al ponerse encima; con el dedo o el Pencil, en un aviso al tocar. Es la misma pieza que ya usan «Espacio» y «Animación plana». Medido en el lienzo: sin efectos, o solo con Viñeta, mover la focal cambia 0 píxeles; con cualquiera de los tres, la imagen cambia. En animación el DoF no desenfoca nada en Plana, así que ahí no la enciende (salió en la auditoría).

## Comprobaciones

**Los mismos gestos en las dos versiones** [VERIFICADO, contra `main` en la v3.37.0, con el reloj del navegador parado para que las dos vivan el mismo instante]. Arrastrar, pellizcar, rueda, los cuatro deslizadores, cambiar de cámara, centrar, Espacio, deshacer, rehacer, guardar, ir a Dibujar y volver, exportar un PNG y abrir Diorama: 47 comparaciones por dibujo.

- Dibujo de 500 trazos en 6 capas: 47 de 47.
- Ejemplo: 46 de 47. La distinta es la buena: el mando de la focal en Plana, encendido porque ese dibujo lleva Niebla. El lienzo de debajo es el mismo.
- El autoguardado escribe lo mismo y tarda lo mismo desde el último movimiento.
- El lienzo se compara píxel a píxel. En las capturas de pantalla enteras se dejan pasar 2 niveles de 255 en los bordes inclinados de los paneles, que bailan también al comparar una versión consigo misma.

**Exportaciones** [VERIFICADO, pedidas desde el menú, contra la v3.37.0, con un dibujo de 84 trazos en 6 capas con Niebla, Distorsión y Viñeta].

- Archivos idénticos: de Cine, el PNG, el GIF y la secuencia PNG; el PNG de Plana; de Dibujar, el PNG de la vista, el del dibujo completo, las capas en ZIP, el SVG, el GIF y la secuencia PNG.
- Vídeo de Cine: 150 de 150 fotogramas iguales, comparados antes de codificar.
- Timelapse: 263 de 263 en una pasada y 261 en otra. La v3.37.0 comparada consigo misma también varía (252 de 263): ese vaivén ya estaba y no viene de esta rama.
- En la auditoría independiente, exportando justo después de mover la cámara [VERIFICADO, Chromium sin GPU]: idénticos el PNG en alta calidad, el JPG y el vídeo de Redes (150 de 150 fotogramas), el SVG comprimido y el PNG con las tres técnicas de Super Riso. El vídeo de Dibujar graba el lienzo en directo y no sale igual dos veces: sus fotogramas comunes coinciden.

**El motor para fuera de la app** (`dior-render.js`): byte a byte igual.

**La medida de profundidad:** 200.000 casos al azar contra la fórmula de antes, ni una distancia ni un agarre distintos.

**Panel de efectos:** idéntico píxel a píxel con los doce efectos encendidos, DoF en sus tres modos, los deslizadores movidos y los FX apagados.

**Repositorio.** Tipos y lint limpios, 1.919 pruebas en 106 archivos, build con sus guardias y 53 de 53 pruebas de uso.

Para repetirlo: `tools/cinema-perf/steps.mjs` mide y `tools/cinema-perf/same.mjs` compara.

## Qué probar en el iPad

Esta rama no está publicada, así que toca cuando se publique.

1. Un dibujo tuyo con bastantes trazos, en Arco: arrastrar con un dedo, pellizcar y mover la focal y la Distancia. Debería ir igual o más suave que antes, nunca peor.
2. Mover la cámara, soltar, esperar un par de segundos y cerrar la app. Al volver, la cámara está donde la dejaste.
3. Mover la cámara y exportar un PNG enseguida: sale el encuadre que ves.
4. En Plana, sin efectos: la focal apagada. Tócala con el dedo y con el Pencil: sale el motivo.
5. En Plana, enciende Niebla: la focal se enciende y la niebla cambia al moverla. Apaga los FX: se apaga.
6. Con Niebla puesta, cambia de Plana a otra cámara: la focal es la misma.

## Apuntado, sin tocar

- **El lienzo en dibujos pesados.** `StrataCanvas` se vuelve a ejecutar entero en cada paso de la cámara y repinta todas las capas. Es lo que manda a partir de unos cientos de trazos, y es del encargo del motor.
- **La rueda** vuelve a enganchar su escucha en cada paso (`useCanvasWheelZoom.ts`). Sin medir aparte; tiene sentido mirarlo con el lienzo.
- **«De qué capa es este trazo»** sigue escrito a mano en al menos otros 16 archivos, la mayoría del motor de pintado y de las exportaciones.
- **El vídeo de Cine** calcula por su cuenta la profundidad del centro de la escena (`cinemaVideo.ts`).
- **«Centrar vista»** lleva su propia ayuda en lugar de la pieza común de los botones apagados: la suya también se ve encendido, y juntarlas cambiaría lo que hace.
- **El pellizco en Libre** sigue con su escala propia, como ya estaba apuntado.
- **Los mandos apagados de cámara** todavía se alcanzan con el teclado, como ya pasaba.
- **Código sin uso de antes de estos días,** fuera del repaso: `pickInks`, `STYLES`, `PV_SEP0` y el tipo `ArStage` se exportan sin que nadie los pida.
