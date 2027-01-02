# Trazo vivo: Suavizado y Orgánico después de dibujar

Encargo de Moisés, 30 dic 2026. Rama `trazo-vivo`, v3.78.0, desde la v3.77.0. Solo con la interfaz nueva.

**En corto:** tocar Suavizado con el Pincel, o Suavizado y Orgánico con el Blob, cambia los trazos de esa herramienta en la capa activa, en
un paso de deshacer. Para eso cada trazo guarda la mano que lo dibujó, en un campo opcional: `hand`. El formato no cambia.

## Qué se guarda

`types/strokeHand.ts` lo dice campo a campo.

| Campo | Qué es |
|---|---|
| `on` | Lo que lleva puesto: `smooth`, `organic` o nada |
| `xy` | Las muestras de la mano. No está cuando la línea del trazo ya es la mano: Tinta y Tinta limpia sin suavizar, y Blob liso |
| `px` | Píxeles de pantalla por unidad de la capa al dibujar: de ahí sale la fuerza del suavizado |
| `reach`, `mode`, `thick` | Pincel: el alcance del suavizado, y la línea y el grosor para los que se hizo |
| `phase` | Blob: la fase del Orgánico en cada muestra; si nunca ha temblado, solo la primera |
| `made`, `moved`, `wide` | Las transformaciones acumuladas y el grosor con que se hizo el contorno |

En la app abierta, `xy` y `phase` son listas de números. En el archivo van en un texto compacto (`utils/packedNumbers.ts`): diferencias entre
muestras, cinco bits por carácter. La mano del Pincel, con seis decimales; la del Blob, con cuatro.

**La fase del Orgánico** avanza con cada evento del puntero, también con los que no dejan punto, y no se puede sacar de las muestras. Los
manejadores la apuntan al tomar cada una (`canvas/drawnHand.ts`, `noteSample`), en una tabla aparte: ni el orden ni el momento de nada cambia.

## Por qué la mano no se mueve

La mano se queda donde se dibujó y el trazo se rehace siempre ahí. Solo después se lleva a su sitio. El suavizado busca esquinas y mide en
píxeles de pantalla, y la fase del Orgánico mide distancias: sobre una mano estirada o volteada, los dos darían otra cosa.

Son dos transformaciones y no una porque el contorno del Pincel se hace de dos maneras: al mover o estirar una capa el contorno se
transforma tal cual (`moved`), y al cambiar la línea o el grosor se vuelve a hacer desde la línea donde está (`made`).

## Antes de usar una mano: ¿es la suya?

Una versión anterior conserva el campo sin entenderlo. Si mueve la capa, la mano queda atrás. Por eso `handThatHolds` rehace el trazo con
lo que la mano dice que lleva y lo compara con la línea que hay, a una centésima (por el estirón, si lo hay). Si no coincide, el trazo no se
puede cambiar: se queda como está, sin aviso. Lo mismo con una mano dañada o de otro archivo. `LOAD_PROJECT` solo mira que esté bien escrita.

Una mano hecha o comprobada en esta sesión no se vuelve a comprobar. Al abrir o elegir herramienta no se rehace
nada: se comprueba la del último trazo de la capa, para que el botón diga la verdad (si no vale, la del anterior), y al tocarlo, las demás.

**Un caso que parece una excepción y no lo es:** un trazo de Tinta sin suavizar movido en una versión anterior sí se puede cambiar después.
Su mano es su propia línea, así que se movió con él.

## El botón

El estado guarda lo que se eligió; lo que se ve sale del último trazo de la capa que se pueda cambiar (`utils/layerSwitches.ts`), y con eso
se dibuja el siguiente. En una capa sin ninguno, manda lo elegido. El contrato es el de Línea y Grosor (CLAUDE.md, «Undo híbrido»): si
cambia algún trazo, un paso; si no, solo una elección.

El Borrador, los vectores, los textos, las imágenes y lo dibujado antes no llevan mano y no cambian. Tampoco las formas reconocidas de antes de la
v3.88.0.

## Las formas reconocidas (v3.88.0)

La mano de un rectángulo, una elipse o una recta de «Formas al mantener» es su contorno limpio (`canvas/drawnHand.ts`, `noteForm`), no el gesto
que la dibujó: ese vuelve al deshacer.

- **Pincel:** la línea no depende del tipo de trazo, y la mano no lleva `mode`. Eso la distingue. Suavizado hace un arco en cada esquina
  (`utils/roundCorners.ts`): el alcance de siempre más medio grosor, para que el borde de dentro se redondee igual con cualquier grosor; como mucho,
  el 40 % del lado corto. Una elipse y una recta no tienen esquinas y salen iguales. La misma regla al dibujar, también en Borrador con Trazo.
- **Blob:** el contorno va con cada esquina dos veces, que es lo que la deja viva al pintar. Para suavizar o temblar cuenta una. Dibujada con
  Orgánico, `phase` lleva un -1 donde el temblor no dejó punto.
- **En una versión anterior** el dibujo se ve igual. Las del Pincel no se pueden cambiar allí. Las de Blob sí, pero Suavizado redondea unas
  esquinas más que otras.

Con la interfaz de antes (`?interfaz=actual`) no se guarda ninguna mano y los botones no cambian lo dibujado. Una que venga en el archivo se mueve con su trazo
y se vuelve a guardar.

## Hasta dónde es exacto

- **Sin cerrar el dibujo:** poner y quitar devuelve los mismos números, también tras deshacer, rehacer, acoplar, copiar y pegar.
- **Movido, girado o estirado:** los mismos, salvo el redondeo del ordenador (una millonésima).
- **Guardado y abierto:** el archivo redondea, así que el contorno rehecho puede separarse una milésima del que se guardó. No se ve.
- **Tinta:** su irregularidad sale de una semilla. Un trazo hecho con otra línea y pasado a Tinta la saca de la línea que tenga ese día, como
  siempre. Puesto y quitado el suavizado, vuelve la misma.

## Lo que pesa [VERIFICADO]

Los trazos de dos dibujos de verdad, vueltos a hacer con el código de la app, y mil trazos simulados de 40 y de 100 muestras. El mismo
`.dior` sin manos y con ellas:

| Dibujo | Como se dibujó | Todo suavizado | Blobs en Orgánico |
|---|---:|---:|---:|
| Escena de ejemplo: 1 085 trazos, 903 blobs | 5,81 → 6,06 MB, +4,3 % | +6,3 % | +9,9 % |
| Escena de presentación: 152 trazos, 199 blobs | 0,98 → 1,03 MB, +5,1 % | +7,4 % | +14,4 % |
| Simulado: 500 y 500, de 40 muestras | +3,6 % | +4,2 % | +6,2 % |
| Simulado: 500 y 500, de 100 muestras | +3,2 % | +3,9 % | +5,7 % |

Solo Pincel: de +0,2 a +4,9 %, según la línea. Solo Blob: liso +6 %, suavizado +7 a +10 %, **orgánico +28 %**: la fase de cada muestra no se puede
rehacer. Un dibujo hecho entero con blobs orgánicos pasa del 15 %, y pesa poco: 1,46 → 1,88 MB con 903.

Va en el `.dior` y en la copia de seguridad. «Enviar al móvil» no la lleva (`diorText(data, false)`). La cuentan `copyBlocks.ts` y `diorLoadCore.ts`.

## Lo que tarda el toque [VERIFICADO, Chromium en un PC, sin GPU]

500 trazos en la capa. Del toque a verlo, en milisegundos; el primero de cada fila es con el archivo recién abierto, que además se comprueba:

| Trazos | Suavizado del Pincel | Suavizado del Blob | Cambiar la línea, para comparar |
|---|---:|---:|---:|
| De un dibujo real, cortos | 33 a 66 | 35 a 56 | 23 a 47 |
| Simulados, 40 muestras | 94 a 154 | 37 a 82 | |
| Simulados, 100 muestras, casi toda la pantalla cada uno | 221 a 397 | 65 a 147 | 98 a 285 |

Más de la mitad del tiempo de los largos es pintar la capa, que cuesta lo mismo al cambiar la línea.

## Los dos grupos del arco

`Option.later` (`newui/useOptions.tsx`): lo que se puede cambiar después va primero, y `ring.ts` deja 11 px más (`SPLIT`) y pone una línea en
medio. Pincel y Blob. El Borrador, Mover y Texto no la llevan. En reposo no se ve.

## Pruebas

`tests/strokeHand.test.ts`: la ida y vuelta en las cuatro líneas y en Blob, tras cada cambio; la mano que ya no es la suya; la dañada; dos
capas con deshacer y rehacer. `e2e/newInterfaceStrokes.spec.ts`: por la interfaz.
