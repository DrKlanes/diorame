# Resplandor y DoF fluidos en el iPad

v3.45.0 (25 dic 2026). Hecho en la rama `efectos-ipad`, desde la v3.43.0 (`875ad100`), y unido a la v3.44.0 para publicar. Encargo y GO de
Moisés para tocar el render de Cine en lo que hiciera falta. Código: `canvas/softLayer.ts` y `canvas/settleFade.ts`, dentro de las imágenes de capa
que ya había (`canvas/movingPictures.ts`, `docs/cine-imagenes.md`).

## Qué cambia

Solo donde el navegador no sabe desenfocar un lienzo, que es Safari. En Chrome no se activa nada.

- **En movimiento,** cada capa lleva guardado su Resplandor y su DoF ya desenfocados, y en cada fotograma solo se colocan.
- **Al parar,** el cálculo exacto de siempre, que entra con un fundido de 160 ms.
- **Si el desenfoque cambia** (Travelling, Grúa, foco, Barrido), la imagen se mezcla otra vez cuando la diferencia pasa del 1,5 % del
  desenfoque o de un nivel de color de 255. Mezclar no repite el desenfoque.
- **Mover el foco con la cámara quieta** también cuenta como movimiento.

## Dónde se iba el tiempo

[VERIFICADO] Cuentas de lo que un fotograma pide a los lienzos, Plana arrastrada, 10 capas (`blur.mjs --ops`), antes del cambio:

| | Copias entre lienzos | Veces que se lee un lienzo recién pintado | Megapíxeles |
|---|---|---|---|
| Sin efectos | 18 | 11 | 41 |
| Resplandor | 87 | 71 | 59 |
| DoF | 197 | 106 | 74 |
| Los dos | 306 | 205 | 94 |

No era la cantidad de píxeles, que apenas se dobla, sino las pasadas: Safari imita el desenfoque reduciendo y ampliando la capa varias veces,
por efecto, por capa y por fotograma, y cada lectura de un lienzo recién pintado obliga a terminar lo pendiente.

**¿Había un camino mejor que guardar imágenes?** No lo he encontrado. Un desenfoque con WebGL seguiría rehaciéndose en cada fotograma, añadiría
otro contexto a la memoria del iPad y no daría los mismos píxeles que las exportaciones.

## Cifras

[VERIFICADO] `blur.mjs`, WebKit 26.6 de Playwright en Windows (Ryzen 7 9800X3D, sin GPU), lienzo de 1366 × 1024, 40 trazos por capa, alternando las dos
versiones. El tiempo es hasta el último píxel.

**6 capas**, milisegundos por fotograma, antes → después:

| | Sin efectos | Resplandor | DoF | Los dos |
|---|---|---|---|---|
| Plana | 124 → 126 | 303 → 167 | 408 → 66 | 665 → 115 |
| Arco | 116 → 117 | 286 → 163 | 386 → 62 | 647 → 112 |
| Grúa | 114 → 107 | 278 → 164 | 386 → 61 | 636 → 113 |
| Travelling | 111 → 114 | 280 → 157 | 381 → 64 | 636 → 101 |

**10 capas**, milisegundos por fotograma, antes → después:

| | Sin efectos | Resplandor | DoF | Los dos |
|---|---|---|---|---|
| Plana | 200 → 197 | 467 → 255 | 640 → 95 | 1 140 → 179 |
| Arco | 187 → 191 | 462 → 268 | 641 → 91 | 1 091 → 181 |
| Grúa | 160 → 159 | 447 → 239 | 634 → 83 | 1 045 → 202 |
| Travelling | 161 → 170 | 443 → 229 | 619 → 87 | 1 052 → 153 |

- **Con DoF, de 6 a 8 veces más rápido; con los dos efectos, de 5 a 7.** DoF sale incluso más barato que no llevar efectos: la imagen desenfocada
  es pequeña y sustituye a la nítida.
- **Con Resplandor solo, de 1,7 a 1,9 veces.** Debajo sigue la capa nítida, que es la columna «Sin efectos», y eso ya no lo toca este encargo.
- **Una mano que se mueve a ratos** (Plana, 10 capas, un fotograma de cada tres): los dos efectos, de 1 048 a 194 ms.
- **Con el tope de memoria del iPad** (10 capas): los dos, de 1 031 a 187 ms en Plana y de 1 039 a 168 en Travelling, con 42 y 46 MB. El máximo visto,
  95,4 MB de 96, con Resplandor solo.
- **Chrome:** igual que antes, entre 1,2 y 4,6 ms y a 60 fotogramas por segundo en las cuatro cámaras. Con el
  desenfoque de Safari puesto a la fuerza, los dos efectos bajan de 4,5 a 1 ms con 10 capas.

## Al parar: por qué hay un fundido

[VERIFICADO, WebKit y Chromium] El desenfoque de siempre no se mueve con el dibujo. Sus reducciones redondean el tamaño, y un borde sale
desplazado según dónde caiga en la pantalla: cerca de 1 px con desenfoques de 3 a 6, hasta 5 con 15, y hasta 20 con 40. Al arrastrar, las capas
desenfocadas temblaban. La imagen guardada no tiembla (0,2 px como mucho), así que al parar los dos fotogramas no coinciden del todo, y el
fundido tapa ese paso. El último paso es el fotograma exacto. Si algo se mueve o cambia durante el fundido, se corta ahí. Ese
fotograma exacto cuesta lo mismo que antes: es una espera al parar, no una por fotograma.

Diferencia media entre el último fotograma en marcha y el de reposo, de 255: en el dibujo de ejemplo, 1,9 con los dos efectos y 0,5 sin
efectos. En los dibujos de prueba, peores que uno real, 7,0 y 1,3.

## Memoria y fallos

- **El mismo tope que ya tenían las imágenes:** 96 MB en iPad y 384 en ordenador, con los desenfoques dentro. El sitio se reserva antes de pintar.
- **Cuando aprieta,** las capas muy desenfocadas se guardan a menos resolución: el desenfoque lo tapa. La que aun así no cabe sigue como hoy.
- **Si el navegador niega un lienzo o algo falla,** se sueltan todas y Cine sigue como hoy, sin aviso.

## Dónde no actúa

Estas siguen con el desenfoque de antes: Wiggle, Tinta viva, Distorsión, pixel art, capas a medio desvanecer cerca de la cámara, capas con
degradado mientras la cámara gira, capas con partículas a su altura, DoF encima de Super Riso y desenfoques de menos de 1,4 px.

**Mover los mandos de Resplandor o DoF con la cámara quieta** va como antes: cada paso es el cálculo exacto.

## Comprobado

[VERIFICADO] Contra la v3.43.0 (`875ad100`), construida aparte:

- **0 píxeles de diferencia** en 1 844 vistas y gestos de Dibujar y Cine y en 14 exportaciones (PNG, SVG, GIF, secuencia, vídeo y timelapse), y en
  otras 163 con Chromium desenfocando como Safari. Cine en marcha se compara con las imágenes apagadas (`?pictures=0`).
- **Parada, la vista es la exacta** en WebKit y en Chromium, en las cuatro cámaras, en claro y en oscuro.
- **Ninguna imagen vieja:** con la vista en marcha, el fotograma siguiente a cada cambio ya lo lleva. Probado con la fuerza de los dos efectos, el
  foco, Niebla, modo oscuro, un trazo nuevo, deshacer, rehacer, ocultar una capa, la focal, y apagar y encender efectos.
- **Sin memoria para lienzos,** Cine sigue moviéndose como antes, sin aviso ni error (`e2e/cinemaBlurs.spec.ts`).
- **El `.dior` no cambia:** no se ha tocado nada de lo que se guarda.
- **El fundido no salta** (Chromium desenfocando como Safari, dibujo de ejemplo): la distancia al fotograma exacto baja de 1,00 a 0 en once pasos,
  ninguno mayor de 0,22 niveles de 255.
- **Batería:** 2 225 pruebas de unidad, tipos, lint y construcción, en verde. Navegador: 136 de 137. La que falló una vez, copiar una capa entre
  pestañas (`tabs.spec.ts`), pasó después 8 de 8 veces, y también pasa en la versión de antes; no se ha encontrado la causa de ese fallo suelto.

**Revisión antes de publicar** (lectura del código y batería sobre la mezcla con la v3.44.0; las cifras y las comparaciones de píxeles de arriba no se
han repetido). Dos fallos raros, arreglados con su prueba en `tests/softLayer.test.ts`, que falla sin el arreglo:

- **Memoria:** los dos lienzos de paso crecían a lo ancho y a lo alto por separado. Una línea de horizonte muy larga y un poste muy alto en otra capa los
  dejaban en unos 75 MB hasta salir de Cine, y las demás capas, sin sitio, volvían al desenfoque de antes. Ahora toman el tamaño de la capa: unos 4 MB.
- **Al parar:** si la pantalla cambiaba de tamaño en el mismo instante en que la vista paraba y el fotograma exacto tardaba más de medio segundo, el lienzo
  se quedaba con el fotograma y el tamaño de antes. Ahí ya no hay fundido: se pinta el exacto directamente.

## Lo que no era

- **«La diferencia al parar es un error de la imagen guardada.»** Parecía faltarle desenfoque o tinte. Midiendo un solo borde en distintas
  posiciones, el que se movía era el cálculo de siempre.
- **«Con los dos efectos y 10 capas, a ratos seguía en un segundo por fotograma.»** Los fotogramas tardaban más que el plazo para dar la mano por
  parada, y se colaba el cálculo exacto en mitad del arrastre. Ahora hacen falta 120 ms y además dos fotogramas quietos.

## Compararlo en el ordenador

```powershell
node tools/core-check/compare.mjs
```

Desde `taller\efectos-ipad`. Abre una ventana del motor de Safari con las dos versiones. Con el botón Mover la pieza da vueltas; con Parar se
queda quieta. En reposo, cambiar entre Antes y Después no mueve ni un píxel. Las dos versiones están en `tools/core-check/out/` (fuera de git).

## En el iPad

[VERIFICADO por Moisés, 25 dic 2026, con la página de comparar en su iPad]: «Va fluido». Sin cifras apuntadas: las de arriba son del motor de Safari en
Windows, sin GPU, y sirven para comparar antes y después, no para saber a cuántos fotogramas va el iPad.

Queda por mirar [POR CONFIRMAR]:

1. **Un dibujo tuyo de muchas capas,** en la app entera: la página usa el de ejemplo y los de prueba.
2. **Al parar,** si el fundido se nota o si algo salta.
3. **Travelling y Grúa** con DoF: si se ve algún escalón cuando cambia el desenfoque.
4. **Los bordes del lienzo,** con una capa muy desenfocada que se sale.
5. **Memoria:** diez minutos entrando y saliendo de Cine con un dibujo pesado, a ver si Safari recarga la página.

Para abrir la misma página en el iPad, con la misma wifi (el cortafuegos de Windows puede pedir permiso):

```powershell
node tools/core-check/compare.mjs --wifi
```

Por la wifi la página no es https, y ahí Safari no ofrece `crypto.randomUUID`: la app no arranca. `compare/child.js` lo suple solo en esa página; la web
publicada va por https y no le afecta. Vale para cualquier prueba en el iPad contra un servidor local.
