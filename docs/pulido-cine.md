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
