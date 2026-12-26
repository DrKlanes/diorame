# Vídeo de Narrativa en bucle: «Recorrido»

Encargo de Moisés, 25 dic 2026. Rama `viaje-narrativa`, salida de `pulido-cine` (0e552e42). Publicado en la v3.50.0.

## 1. Qué hace

Con la cámara Narrativa, «Duración» ofrece primero **«Recorrido»** («Full tour»), elegido de fábrica: el viaje entero, en bucle, desde el inicio y sin la espera de la primera capa. 5, 15 y 30 s siguen ahí. La elección se guarda aparte (`tour` en `diorame-video-prefs`), así que la duración que recuerdan las demás cámaras no cambia.

No se ofrece en otra cámara, en modo animación (mandan las vueltas), con menos de dos paradas, con la cámara parada ni sin codificador H.264 (la grabación en directo no puede cerrar un bucle). Con «Recorrido» no sale «Desde».

## 2. Cuánto dura

`storyTourSeconds` (`cinematicCamera.ts`), con las constantes de la propia cámara: paradas ÷ velocidad media (0,15 paradas/s) ÷ velocidad elegida. Son 6,67 s por parada a velocidad 1.

| Capas | Velocidad 3 | Velocidad 1 | Velocidad 0,5 | Velocidad 0,1 |
|---|---|---|---|---|
| 2 | 4,4 s | 13,3 s | 26,7 s | 133 s |
| 3 | 6,7 s | 20 s | 40 s | 200 s |
| 10 (máximo de la app) | 22,2 s | 66,7 s | 133 s | 667 s |

La velocidad llega a 3 desde el 26 dic 2026: `docs/velocidad-camaras.md`.

Paradas = `cameraWaypoints`: capas con dibujo, visibles y sin fijar. Una capa que solo tiene goma no cuenta.

**Las capas ocultas ya no son paradas** (26 dic 2026, decisión de Moisés, con su GO para el núcleo). Antes la cámara visitaba un sitio vacío, en pantalla y en el vídeo. El filtro está en `cameraWaypoints.ts`; en `useSceneIndex.ts` solo se añadió `hiddenLayers` a lo que hace recalcular las paradas. Cambia a propósito: un dibujo guardado con capas ocultas hace un viaje más corto, y al ocultar o mostrar una capa con Narrativa en marcha la cámara salta, como ya pasaba al fijar una capa.

## 3. La costura

El fotograma `i` de `n` está en `i / n` del viaje: el último es el anterior al primero.

- **Cámara** (`StoryLoop`, último parámetro de `computeCinematicTick`; sin él, la cámara de siempre). La respiración y cada frecuencia de la cámara en mano se ajustan al número entero de vueltas más cercano.
- **Con dos paradas** el camino es ida y vuelta en línea recta y en pantalla la cámara cambia de sentido de golpe. En el bucle ese giro se suaviza.
- **Efectos con reloj propio** (`cinemaTour.ts`):

| Efecto | En el bucle |
|---|---|
| Barrido del DoF | tiempo por capa ajustado para dar idas y vueltas enteras (entre 1,5 y 8 s; a velocidad 3 puede bajar a 1,2) |
| Partículas | cada una da la vuelta a un círculo, saliendo con su rumbo y su velocidad, y se balancea en vez de girar |
| Wiggle | número entero de pasos |
| Tinta viva | ya cerraba (`livingInkFrame.ts`) |
| Grano | al azar en cada fotograma: no hay nada que cerrar |
| **Grunge y reimpresión de Super Riso** | **no cierran**: su último paso puede durar menos que los demás. Son saltos al azar, así que no debería notarse. Cerrarlos obliga a tocar `framePost.ts` y el contrato de `exportFrame` |

## 4. El codificador también tenía una costura

**Qué pasaba** [VERIFICADO, Chrome de escritorio con GPU]. Los fotogramas cerraban y el MP4 no. Con bitrate fijado (Estándar y Redes) el codificador empieza corto y emborrona los primeros ~15 fotogramas: el papel sale liso y la textura aparece hacia el medio segundo. En un vídeo suelto casi no se ve; en un bucle parpadea en cada vuelta. Máxima, a calidad constante, no lo hace.

**Ahora** (`createMp4Writer(…, warm)`). El codificador recibe antes dos segundos del primer fotograma en una salida que no guarda nada (`NullTarget`), y al MP4 solo pasan los paquetes desde el fotograma 0, que es clave. Solo en «Recorrido»: **los vídeos de 5, 15 y 30 s siguen con ese arranque borroso.**

| 2 capas, 1280, Estándar | Antes | Ahora |
|---|---|---|
| Textura del papel, primer fotograma → último | 0,02 → 3,38 | 3,38 → 3,38 |
| Último → primero en el MP4 (vecinos: hasta 0,28) | 1,65 | 0,30 |

## 5. Medidas de la costura

Diferencia media entre fotogramas (0 a 255), del último al primero y entre los 30 vecinos, antes de codificar:

| Vídeo real | Último → primero | Vecinos |
|---|---|---|
| 2 capas, sin efectos, 13,3 s | 0,186 | 0,176 a 0,299 |
| 3 capas, mano Alta, Barrido, partículas, Wiggle, Tinta viva y niebla, 20 s | 0,661 | 0,149 a 0,781 |
| 5 capas, 1920 a 60 fps, Máxima, 33,3 s | 0,111 | hasta 0,123 |

En el MP4 la unión queda algo por encima de los vecinos (0,30 frente a 0,28; 0,80 frente a 0,63; 0,49 frente a 0,35), porque cae en un fotograma clave, que se codifica entero. Queda por debajo del paso mayor del propio vídeo (0,85, 0,92 y 4,96).

**FALSO DIAGNÓSTICO que evitar:** comparar solo el primer y el último fotograma del MP4 dice «la cámara no cierra». Se miran los fotogramas que entran en el codificador y, aparte, la textura de una zona lisa.

## 6. Cuánto pesa

El MP4 se monta en memoria, con unas tres copias por un momento al acabar. Peso máximo, a velocidad 1 (bitrate pedido × segundos; en las pruebas el archivo real pesó entre el 35 y el 87 %):

| | 10 capas, 67 s | 20 capas, 133 s |
|---|---|---|
| iPad 1920 × 1440, 30 fps, Estándar | 207 MB | 415 MB |
| iPad 1920 × 1440, 60 fps, Estándar | 415 MB | 830 MB |
| iPad, Máxima | 333 MB | 667 MB |
| Redes, cualquier equipo | 167 MB | 333 MB |
| Ordenador 1920 × 1080, 30 fps, Estándar | 156 MB | 311 MB |
| Ordenador 4K, 60 fps, Estándar | 667 MB | 1,3 GB |
| Ordenador, Máxima (tope) | 1 GB | 2 GB |

La app no pasa de 10 capas, así que 20 no puede darse hoy; pero 10 a velocidad 0,5 duran y pesan lo mismo. A velocidad 0,1, diez veces lo de la columna de 10. Por encima de 200 MB en táctil y 500 en ordenador el menú avisa: «Vídeo pesado (hasta N MB): puede faltar memoria.» No se corta nada ni se impide exportar.

## 7. Comprobado

- `tests/cinemaTour.test.ts`: duración contra la cámara de pantalla (2, 3 y 10 capas, velocidades 3, 1, 0,5 y 0,1) y costura con y sin mano a 30 y 60 fps. Falla si se quita el ajuste de las frecuencias o el giro suave.
- `e2e/cinemaTour.spec.ts`: el menú, con el codificador simulado (el Chromium de las pruebas no trae H.264).
- La cámara de pantalla, contra el código anterior: idéntica en los 12 presets.
- Capas ocultas, en pantalla: ocultar una capa da la misma imagen que si no existiera, en 12 de 12 instantes de un viaje, abriendo el dibujo así y ocultándola en marcha (antes, 4 de 12). Lo demás, contra la versión anterior: 33 partes de `same.mjs --strokes` a 0 píxeles.
- Vídeos de 5 s (Arco, Grúa con efectos, Narrativa con Tinta viva y Wiggle), contra `pulido-cine`: idénticos fotograma a fotograma (`tools/core-check/same.mjs`).

## 8. Por probar [POR CONFIRMAR]

- iPad: que el calentamiento del codificador haga lo mismo en Safari, y un viaje de más de 200 MB.
- El ojo de Moisés: la unión en bucle, el giro con dos capas, y las partículas en círculo.

## 9. Lectura antes de publicar (26 dic 2026)

Una lectura del código, sin repetir medidas. Nada que corregir.

- **Los vídeos de 5, 15 y 30 s y el timelapse** siguen el camino de antes: sin `tour`, ni la cámara, ni los efectos, ni el codificador reciben nada nuevo.
- **Memoria:** los dos segundos de calentamiento no se guardan (`NullTarget`); al MP4 solo llegan los paquetes del vídeo.
- **Cierre del codificador:** al acabar, al cancelar y si algo falla se cierran las dos salidas. Cancelar durante el calentamiento espera a que termine.
- **Partículas:** el bucle las mueve a su manera sobre una copia; las de la pantalla no se tocan.
- **`useSceneIndex.ts`:** las paradas se recalculan además al ocultar o mostrar una capa, solo en Cine. Con todas ocultas, la cámara se queda quieta, como ya pasaba con todas fijadas.
- **Hasta velocidad 1** las fórmulas de las cámaras dan los mismos números.
