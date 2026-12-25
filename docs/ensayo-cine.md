# Ensayo: Cine con las capas ya pintadas (rama `nucleo-cine-ensayo`)

Noche del 24 al 25 de diciembre de 2026, encima de `nucleo`. **Es un ensayo: no está en `nucleo` ni se fusiona sin que Moisés lo vea.**

## La idea

Mientras se mueve la cámara, cada capa es una imagen de sus trazos, pintada una vez y movida entera. Al parar, y en toda
exportación, se pintan los trazos reales. Código: `canvas/movingPictures.ts`, y su sitio en `renderLayerBody.ts` y `useRenderLoop.ts`.

## Verlo

```powershell
node tools/core-check/generate.mjs
```

```powershell
npm run dev -- --port 3130 --open /tools/cine-ensayo/
```

La página abre la app con un dibujo de prueba. El botón verde cambia entre «Con imágenes» y «Sin imágenes (como hoy)»; al lado,
el dibujo, la cámara, parar y moverse, y la lectura en vivo: fotogramas por segundo, milisegundos por fotograma y memoria. «El que haya
en la app» deja abrir un dibujo propio desde la misma app. En la app normal, `?pictures=0` en la dirección lo apaga.

**Qué mirar:** el borde de los trazos mientras se mueve, y el instante en que se para la cámara.

## Lo medido

Ryzen 7 9800X3D, RTX 5070 Ti, Chromium con GPU, lienzo de 1366 × 1024. Milisegundos de hilo principal por fotograma (y fotogramas
por segundo), alternando con y sin en la misma página: `tools/cine-ensayo/measure.mjs`. «Hoy» es `nucleo`, ya con el pintor nuevo.

| | Hoy | Con imágenes | Memoria |
|---|---|---|---|
| 400 trazos, Arco | 2,4 (59) | 0,3 (58) | 43 MB |
| 400 trazos, CPU ÷4, Arco | 10,0 (60) | 1,5 (58) | 41 MB |
| 3 000 trazos, Arco | 30,6 (30) | 0,3 (59) | 61 MB |
| 3 000 trazos, Zoom | 32,5 (30) | 0,3 (59) | 70 MB |
| 3 000 trazos, Arco con 5 efectos | 32,3 (30) | 0,5 (60) | 61 MB |
| 3 000 trazos, CPU ÷4, Arco | 71 (14) | 1,6 (58) | 61 MB |
| 3 000 trazos, CPU ÷4, Zoom | 148 (15) | 1,6 (59) | 68 MB |

- **El arranque.** Se pinta una imagen por fotograma, así que los primeros van como hoy o algo mejor y enseguida se suelta. Con 3 000
  trazos y la CPU ÷4: primer segundo a 49 fotogramas por segundo en Arco y a 20 en Zoom (hoy, 13 y 11), después a 60. El fotograma
  más largo, 90 ms en Arco (hoy 84).
- **Memoria.** Tope de 24 lienzos entre todas las imágenes (unos 130 MB a 1366 × 1024) y de 3 por capa; la que no se usa en segundo y medio se
  suelta, y al salir de Cine se sueltan todas. Si no caben, esa capa sigue con sus trazos.
- **La nitidez al parar.** Entre el último fotograma con imagen y los trazos, el 0,4 a 1,5 % de los píxeles cambia más de 24 niveles
  de 255, todos en los bordes. Ampliado al doble (izquierda, imagen; derecha, trazos) yo no lo distingo; en movimiento lo juzgas tú.

![Imagen movida y trazos reales, ampliados al doble](media/ensayo-cine/imagen-y-trazos-x2.png)

- **0 px donde tiene que ser 0.** Las 11 exportaciones (PNG, SVG, GIF, secuencia, vídeo, timelapse), todo Dibujar y Plana salen
  idénticos a la versión de partida. Al parar, el lienzo es el de los trazos píxel a píxel en Arco, Grúa, Travelling, Yoyo, Zoom, Giro y
  Narrativa.

## Dónde no actúa (como hoy)

Wiggle, Tinta viva y Distorsión, que mueven trazo a trazo; pixel art; capas a medio desvanecer cerca de la cámara; y capas con
partículas debajo que además tienen borrador o trazos «Dentro» o «Detrás».

## Lo que falta para que deje de ser un ensayo

- **Verlo en el iPad**, que es donde más falta hace y donde la memoria y la nitidez pueden decir otra cosa. Sin probar.
- La captura «Resolución de pantalla» en Cine copia el lienzo en vivo. Aquí pide antes un fotograma con los trazos, así que sale el
  instante siguiente al que se veía, un sesentavo de segundo después.
- El archivo principal crece 5 KB respecto a `nucleo` (718 KB, 4 más que la v3.38.0). Se puede descargar aparte.
- Pruebas propias de `movingPictures.ts`.

## Falso diagnóstico

Al principio cada imagen costaba un tirón de 200 ms con la CPU ÷4, y parecía el precio de pintarla. No: el 85 % era medir la caja de la
capa leyendo sus píxeles (`getLayerBoundingBox`, por los borradores). Con la caja de la geometría, 18 a 90 ms.
