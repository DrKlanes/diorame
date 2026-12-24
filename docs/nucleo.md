# El núcleo del lienzo: más fluido y más legible, sin cambiar un píxel

Trabajo de la noche del 24 al 25 dic 2026 sobre la v3.38.0. Rama `nucleo`, desde `guardado-seguro` (f5e3c590), sin publicar. Clon:
`Desktop\diorame-nucleo`. Este archivo es el diario: si el trabajo se corta, se retoma por «Paso siguiente».

## Dónde va

| Fase | Estado |
|---|---|
| 1 · Red de seguridad: referencia de píxeles, gestos y tiempos | hecha |
| 2 · Partir `StrataCanvas.tsx` y quitar trabajo repetido | en curso |
| 3 · Ensayo de Cine, rama `nucleo-cine-ensayo` | pendiente |
| 4 · Punto de pincel en Fluido, rama `punto-fluido` | pendiente |

**Paso siguiente:** fase 2, las texturas de papel y grano y el índice de formas (`useCanvasTextures`, `useSceneIndex`).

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

## Descartado

(por llenar)

## Dudas para Moisés

(por llenar)
