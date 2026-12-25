# Pulido de Cine: píxel art al exportar y Wiggle en SVG

Encargo de Moisés, 25 dic 2026. Rama `pulido-cine`, salida de la v3.48.0.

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

**Lo que no cambia, comprobado píxel a píxel contra la v3.48.0:** vistas de Dibujar y Cine, exportaciones y vídeos sin Formato, y Formato y «Redes» sin Pixel art (`tools/core-check/same.mjs`, 21 partes, más seis exportaciones con marco sin Pixel art y una con Pixel art sin marco).

**Visto de paso, sin tocar.** El zoom perdido afecta también a los efectos que se miden en píxeles de pantalla cuando se exporta un marco SIN Pixel art: Wiggle, Resplandor, DoF y grano salen algo más suaves o más fuertes que en pantalla si la vista está ampliada o alejada. El encargo pide que sin Pixel art no cambie ni un píxel.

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
