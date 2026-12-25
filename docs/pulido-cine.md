# Pulido de Cine: el marco al exportar y Wiggle en SVG

Encargo de Moisés, 25 dic 2026. Rama `pulido-cine`, salida de la v3.48.0. Publicado en la v3.49.0.

## 1. Píxel art con Formato en Plana

**Qué pasaba.** Con un marco de Formato, el archivo salía con el píxel más grueso que la pantalla (o más fino, con la vista alejada).

**Causa** [VERIFICADO, medido]. La celda de Pixel art se mide en píxeles de pantalla. Al exportar, el marco se volvía a dibujar a zoom 1 (`createRectSession`): el dibujo cambiaba de tamaño y la celda no. A zoom 2 con celda de 4, un marco 4:5 tiene 130 celdas a lo ancho en pantalla y salía con 65. «Redes» y vídeo usaban la misma receta y fallaban igual.

**Ahora.** Plana con marco enseña justo el marco, así que se vuelve a dibujar ese lienzo con su propio zoom y su propia cámara (`renderPixelFrame`, `utils/pixelGrid.ts`). Cada capa se pinta al tamaño de la pantalla y solo se amplían sus celdas, cada una a un número entero de píxeles (`canvas/wholeCells.ts`). Pintarla al tamaño del archivo no basta: un trazo más fino que la celda encendía otras celdas.

| | Antes | Ahora |
|---|---|---|
| Celdas iguales a las de pantalla (5 zooms, celdas de 4 a 8, dos tamaños y «Redes») | otra rejilla | 100 % |
| Lo mismo en vídeo (primer fotograma, 4 casos) | 91 a 96 % | 100 % |

**Cuando el tamaño pedido no es múltiplo de las celdas.**

- **PNG de tamaño fijo** (1080 × 1350 y demás): se respeta el tamaño. Se dibuja algo mayor, con celdas enteras, y se reduce de una vez. Todas las celdas miden lo mismo, y en cada borde queda como mucho un píxel mezclado. La alternativa era que unas celdas fueran un píxel más anchas que otras, que se nota más.
- **«Redes» y vídeo ×1 a ×4:** celdas enteras y bordes limpios; el que cede es el tamaño, que ya no es el de antes (un 4:5 en «Redes» sale, por ejemplo, a 1430 × 1793). El vídeo recorta a lo sumo un píxel para que los lados sean pares.
- **En un iPad con un tamaño que no cabe en memoria,** se dibuja algo menor y se amplía: hasta dos píxeles mezclados por borde.

**Lo que no cambia, comprobado píxel a píxel contra la v3.48.0:** vistas de Dibujar y Cine, y exportaciones y vídeos sin Formato (`tools/core-check/same.mjs`, 21 partes, más una exportación con Pixel art sin marco). Formato y «Redes» sin Pixel art no cambiaron con este arreglo; cambian con el del apartado 3.

**Por probar** [POR CONFIRMAR]: el iPad.

## 2. Wiggle: que un SVG importado no tiemble en bloque

**Qué pasaba.** Un logo temblaba entero, como una pegatina.

**Causa** [VERIFICADO]. Eran dos, una encima de otra:

1. Todas las piezas de un mismo elemento del SVG recibían los dos primeros caracteres del id iguales, y de ahí saca el Wiggle su movimiento. Un logo de Illustrator es un solo trazado compuesto: un solo movimiento.
2. El lector solo separaba las piezas de un trazado si sus cajas no se tocaban. «AVATAR» en Arial entraba como 2 formas y no como 6, y una cursiva o una manuscrita, casi entera de una pieza. Con cambiar solo el id, esas letras habrían seguido en bloque.

**Ahora.** Es pieza aparte lo que no se toca, aunque sus cajas se crucen (`splitApart`, `svgRead/regions.ts`), con los mismos puntos y nodos del archivo. Cada una tiene su movimiento, con cuatro excepciones (`svgRead/kin.ts`):

- **Los huecos** van dentro de su forma, como siempre. En letras con contorno y sin relleno, los dos bordes de una «o» son formas distintas y también van juntos.
- **El contorno,** con el relleno que rodea. Los guiones de una línea discontinua, juntos.
- **Lo que se toca** aunque sea en un punto.
- **El punto de la «i»,** y las tildes: una pieza pequeña justo encima de otra del mismo trazado, sin nada de su tamaño al lado.

Los movimientos se reparten por turno entre los 45 que puede tener un trazo de Diorame, así que dos piezas seguidas nunca coinciden. Empiezan en uno al azar: dos SVG importados seguidos no van a la par.

**Medido con 27 tipografías** (rectas, cursivas y manuscritas; relleno normal, par-impar, relleno con contorno y solo contorno):

| | Resultado |
|---|---|
| Letras con su interior separado | 0 |
| Letras partidas | solo la «K» de tres tipografías que la dibujan en dos trozos |
| Puntos y tildes que van con su letra (25 tipografías con minúsculas) | 82 %; los que faltan, casi todos de manuscritas, de «ij» en cursiva y de Impact |
| Letra pequeña encima de un titular atada a él por error | 0,8 % |

Si la regla del punto falla, el punto va por su cuenta o, en un «ij» en cursiva, con la letra vecina.

**Lo que no cambia.**

- Lo ya importado sigue igual: el movimiento se decide al importar y va en el id. El `.dior` y el id tienen la misma forma que antes.
- El dibujo en reposo: contra Chrome, los rellenos de las 27 tipografías salen sin una sola zona distinta. Contra la v3.48.0 cambian los que ahora se separan, en píxeles del borde.
- Lo que cabía, cabe. Más piezas pesan más: si separadas no entran (una trama en un solo trazado), el archivo se lee como antes, con lo entrelazado en una forma. Rechazar un archivo demasiado pesado tarda hasta el doble.

**Por probar** [POR CONFIRMAR]: el iPad.

## 3. Los demás efectos con Formato en Plana

**Qué pasaba.** Sin Pixel art, Wiggle, Resplandor, DoF y grano salían en el archivo más fuertes que en pantalla con la vista ampliada, y más suaves con la vista alejada. El encargo pedía no tocar nada sin Pixel art; Moisés lo aprobó después, el mismo día.

**Causa** [VERIFICADO, medido]. La misma del apartado 1. Estos efectos se miden en píxeles de pantalla y el marco se volvía a dibujar a zoom 1: visto a zoom 3, un desenfoque de 10 píxeles contaba en el archivo como uno de 30.

**Ahora.** El marco se dibuja con el zoom de la vista (`drawnRect`, `utils/formatFrame.ts`), en PNG, «Redes» y vídeo. El encuadre, los tamaños y las formas son los mismos: solo cambia cuánto mide un píxel de pantalla.

Diferencia media con la pantalla, en % (con el archivo reducido a su tamaño; sin ningún efecto, el propio reducir deja entre 0,3 y 0,7):

| | Zoom 0,6 antes | ahora | Zoom 1,9 antes | ahora | Zoom 3 antes | ahora |
|---|---|---|---|---|---|---|
| DoF | 4,1 | 0,3 | 5,4 | 0,3 | 8,7 | 0,3 |
| Wiggle | 2,2 | 0,7 | 1,9 | 0,4 | 2,5 | 0,3 |
| Resplandor | 1,7 | 0,6 | 1,7 | 0,4 | 2,1 | 0,3 |
| Los tres juntos, primer fotograma del vídeo | 3,9 | 0,3 | 5,2 | 0,3 | sin medir | sin medir |

- **El grano** es azar y no se compara punto a punto. Usa la misma medida: su punto vuelve a tener el tamaño de la pantalla.
- **La textura de la tinta** también se mide en píxeles de pantalla y está siempre, así que un marco sin efectos cambia un poco con la vista ampliada o alejada: su textura es ahora la que se ve. «Tinta viva» usa el mismo zoom.
- **Super Riso y Fotocopia** apenas varían.

**Lo que no cambia, comprobado byte a byte:** a zoom 1, con siete efectos, el PNG y «Redes» son los mismos archivos. Tampoco cambian Formato, Vista y «Dibujo completo» en Dibujar; Vista en Plana; Pixel art con marco; ni Plana sin marco. Las 20 partes de vistas de Cine, exportaciones, vídeos y timelapse de `tools/core-check/same.mjs`, idénticas.

**Por probar** [POR CONFIRMAR]: el iPad.

## 4. Lectura antes de publicar (26 dic 2026)

Una lectura del código, sin repetir medidas. Nada que corregir.

- **Dibujar y la vista en vivo no pagan nada:** el camino nuevo solo se enciende si la exportación lo pide (`askWholeCells`), y el lienzo que añade se libera con los demás.
- **Ninguna forma se pierde al separar un SVG:** `splitApart` reparte los contornos del archivo y, ante cualquier duda, los deja juntos.
- **Memoria** [POR CONFIRMAR en el iPad]: un PNG con Pixel art y marco tiene un lienzo más mientras se dibuja, del tamaño del archivo (unos 35 MB en un A4 a 300 ppp).
- **Un SVG que solo cabe justo** puede entrar ahora con las curvas algo menos finas, porque cada pieza separada pesa como una forma. La desviación sigue por debajo de un píxel.
