# svg-diff — fidelidad del export SVG

Mide cuánto se parece el SVG exportado al render de Canvas, en píxeles.

1. `npm run dev`
2. Abrir `http://localhost:3000/tools/svg-diff/`
3. La tabla de casos sintéticos se calcula sola: T0 a T28 (`cases.ts`) y E1 a E11, el Borrador con trazo en sus cuatro líneas (`eraserCases.ts`: i Tinta, l Tinta limpia, f Fluido, u Uniforme). `?only=E1,T14` mide solo los que empiezan así (y `glyphs`, `nodes`, `gradients`, las tres tablas de después). Para una escena real, cargar su `.dior` con el selector.

La columna que importa es **px distintos (estructural)**: píxeles en los que Canvas y SVG
discrepan sin que haya un píxel coincidente a 2 px — el antialias de los bordes no cuenta.
La columna **máscaras** cuenta `<mask>`/`<clipPath>` en el SVG: debe ser 0 (Illustrator, con Ctrl+Y y Buscatrazos, ignora las máscaras).
Verde (≤10 px y 0 máscaras) = fiel. Rojo en las imágenes = tinta que solo está en el SVG; azul = tinta que
solo está en Canvas.

La columna **nodos** cuenta los puntos de los trazados y **fallos**, los recortes que no salieron (debe ser 0). Debajo, la tabla de
nodos compara el hueco que deja cada línea del Borrador con el mismo trazo hecho con el Pincel.

La tabla **Degradados** (`gradients.ts`) compara el color, píxel a píxel, con lo que pinta la capa en Dibujar: lineal, radial con la luz
en su sitio, de toda la capa y Fade, en formas, líneas, texto, grupos y piezas borradas. Va en niveles de 0 a 255, sobre blanco. La fila
«sin degradado» es el suelo de cada escena, lo que ya difiere el borde de una forma. Solo se aparta de él lo pintado Dentro sobre un
Fade, que sin máscaras no puede salir igual sobre cualquier fondo: se ajusta para que lo sea sobre blanco (`svgInside.ts`).

Pasar la tabla antes y después de tocar `exportAsSVG` o `buildSvg` (`src/components/strata/canvas/svgExport.ts`, `svgDocument.ts`).
Detalle técnico en `src/REFERENCE.md` §10 «Dev Tools».

`fixtures/text-legacy-v3.17.55.dior` — textos guardados antes de `textMatrix` (v3.17.56): cinco fuentes, rotados, multilínea, modo degradado y capas volteadas con el comportamiento antiguo. Debe abrirse y pintarse idéntico; cargarlo aquí con el selector para pasarlo por el export.
