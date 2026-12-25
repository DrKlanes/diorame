# Cine con las capas ya pintadas

Rama `nucleo-mejoras` (25 dic 2026), a partir del ensayo de `nucleo-cine-ensayo`, que Moisés vio y aprobó. Código:
`canvas/movingPictures.ts`, con su sitio en `renderLayerBody.ts` y `hooks/useRenderLoop.ts`.

## Qué hace

Mientras la cámara se mueve, cada capa del lienzo en vivo es una imagen de sus trazos, pintada una vez y movida entera. Al parar, y en
toda exportación, se pintan los trazos de siempre. No hay botón ni ajuste. `?pictures=0` en la dirección lo apaga en esa visita.

- **Se pinta una imagen por fotograma**, un cuarto más fina de lo que pide la vista, y se repite cuando la cámara se acerca y le falta
  resolución. Mientras una capa no tiene la suya, va con sus trazos.
- **Una capa mayor que el lienzo** se guarda recortada a lo que se ve y un margen.
- **Resplandor y DoF en Safari** van guardados con la imagen de cada capa, y al parar hay un fundido corto (rama `efectos-ipad`: `efectos-ipad.md`).
- **La captura «Resolución de pantalla»** copia el lienzo en vivo: antes se repinta con los trazos ese mismo fotograma.

## Si algo falla

Vuelve solo al pintado de siempre, sin avisos.

| Qué pasa | Qué hace |
|---|---|
| Una capa no cabe en la memoria reservada | esa capa sigue con sus trazos; las demás, con su imagen |
| El navegador niega un lienzo o se lo queda (`getContext` nulo, `contextlost`) | se sueltan todas y Cine sigue con trazos hasta volver a abrir la app |
| Cualquier error al pintar o mover una | lo mismo, con una línea en la consola |
| Pestaña oculta, salir de Cine, exportar | se sueltan; al volver se pintan otra vez |

**Memoria:** 384 MB como mucho entre todas, 96 en tabletas Android, iPad y equipos de 4 GB o menos, y tres lienzos por capa. La que no se usa en segundo
y medio se suelta. Con 3 000 trazos en 6 capas se quedan entre 30 y 70 MB.

## Dónde no actúa

Wiggle, Tinta viva y Distorsión, que mueven trazo a trazo; pixel art; capas a medio desvanecer cerca de la cámara; capas con partículas
debajo que además tienen borrador o trazos «Dentro» o «Detrás»; y capas con degradado mientras la cámara está girada.

## Lo medido

[VERIFICADO] Ryzen 7 9800X3D, RTX 5070 Ti, Chromium con GPU, lienzo de 1366 × 1024. Milisegundos de hilo principal por fotograma (y
fotogramas por segundo), alternando con y sin en la misma página: `tools/core-check/pictures.mjs`.

| | Con trazos | Con imágenes | Memoria |
|---|---|---|---|
| 400 trazos, Arco | 2,5 (59) | 0,5 (60) | 43 MB |
| 400 trazos, CPU ÷4, Arco | 12,4 (59) | 2,0 (59) | 43 MB |
| 3 000 trazos, Arco | 34 (28) | 0,4 (59) | 61 MB |
| 3 000 trazos, Zoom | 41 (27) | 0,5 (60) | 69 MB |
| 3 000 trazos, Grúa | 37 (26) | 0,4 (60) | 62 MB |
| 3 000 trazos, Arco con marco | 59 (17) | 1,2 (58) | 39 MB |
| 3 000 trazos, Arco con 5 efectos | 37 (26) | 0,6 (60) | 61 MB |
| 3 000 trazos, CPU ÷4, Arco | 75 (13) | 1,7 (59) | 61 MB |
| 3 000 trazos, CPU ÷4, Zoom | 79 (14) | 2,0 (59) | 64 MB |

- **Al parar:** entre el último fotograma con imagen y los trazos, del 0,9 al 1,5 % de los píxeles cambia más de 24 niveles de 255, todos en los bordes.
  Parada, la vista es la de los trazos píxel a píxel.
- **Las exportaciones salen a 0 px** de las de la v3.41.0, incluido el PNG con la cámara en marcha, y también todo Dibujar y Plana. Con
  `?pictures=0`, Cine entero (`tools/core-check/same.mjs --strokes`).

![Imagen movida y trazos reales, ampliados al doble](media/cine-imagenes/imagen-y-trazos-x2.png)

*Izquierda, la imagen en movimiento; derecha, los trazos. Al doble de tamaño.*

## Sin probar

iPad y Firefox [POR CONFIRMAR]; con Resplandor y DoF, visto en el iPad: `efectos-ipad.md`. En el iPad es donde más falta hace, y donde la memoria y la nitidez pueden decir otra cosa.

**Motor de Safari** [VERIFICADO, auditoría, WebKitGTK 2.52 sin GPU, con el tope de 96 MB del iPad]: con 3 000 trazos, Arco pasa de 2,4 a 10,5 fotogramas por
segundo (61 MB) y Zoom de 2,1 a 10,8 (85 MB), con todas las capas en imagen. Parada, la vista es la de los trazos píxel a píxel, y al parar cambia
el 1,3 % de los píxeles.

## Lo que no era

- **Pintar la imagen no era lo caro.** Cada una costaba un tirón de 200 ms con la CPU ÷4: el 85 % era medir la caja de la capa leyendo sus píxeles
  (`getLayerBoundingBox`, por los borradores). Con la caja de la geometría (`roughInkBounds`), de 18 a 90 ms.
- **En el ensayo, una capa mayor que el lienzo nunca tenía imagen.** El recorte con su margen pedía cuatro lienzos y el tope era tres, así que seguía con
  sus trazos sin decirlo. Ahora prueba recortes más justos (`AROUND`). Lo enseñó contar cuántas capas salían de cada sitio, no el tiempo.
