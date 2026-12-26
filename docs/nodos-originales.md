# Nodos originales

Encargo de Moisés, 25 dic 2026: «pego un logo de Illustrator con muy pocos nodos, me lo llevo de vuelta y vuelve con muchísimos más». Publicado en la v3.47.0. Rama `nodos-originales`, salida de la v3.45.0.

## En corto

- Una forma que entra de un SVG, pegado o importado, guarda también **su trazado original, con nodos y tiradores**. Dibujar, Cine y los demás formatos siguen usando los puntos de siempre: ni un píxel cambia.
- **Al copiar y al exportar a SVG sale ese trazado,** colocado donde está ahora, si la forma solo se ha movido, girado, escalado, estirado, volteado o cambiado de color.
- Si algo la ha tocado de otra forma, sale como antes. **Lo decide una comprobación punto por punto, no una lista de operaciones,** así que no hay forma de que salga un trazado que no corresponda a lo que se ve.

## Ida y vuelta, en nodos

Contados con paper.js, que no tiene nada que ver con nuestro lector, sobre el archivo de entrada y el que saca Ctrl+E (`tools/svg-import/nodes.mjs`). Dos nodos en el mismo sitio cuentan como uno.

| Archivo | Entra | Salía | Sale |
|---|---:|---:|---:|
| Círculo | 4 | 118 | **4** |
| Rectángulo redondeado | 8 | 62 | **8** |
| Logo sencillo (3 formas) | 15 | 284 | **15** |
| Letras con huecos, una a una | 153 | 488 | **153** |
| Las mismas en un solo trazado | 153 | 488 | **153** |
| Letras Cinzel (contornos que se pisan) | 295 | 641 | **295** |
| Letras Inter | 177 | 434 | **177** |
| `kofi-symbol.svg` | 70 | 577 | **70** |
| `logo-lockup.svg` (869 formas) | 8.656 | 23.512 | **8.656** |
| `logo.svg` (868 formas, 2 trazos con grosor) | 8.422 | 22.251 | 8.488 |

Los huecos siguen saliendo como trazado compuesto, cada uno girando al revés que su contorno.

## Qué sigue saliendo como hoy

- **Los contornos con grosor.** Entran convertidos en una forma rellena. El relleno que rodean sí conserva sus nodos.
- **Lo que recorta una máscara de recorte o el borde de la página,** si de verdad lo corta. Si la forma cae entera dentro, los conserva.
- **Las formas con regla «par-impar» (evenodd) que se cruzan o se pisan a sí mismas.** Al entrar se resuelven en otras. Las letras normales con evenodd sí los conservan.
- **Lo que toca una goma, y lo pintado con «Pintar dentro».** Solo la forma que toca: las demás de la capa conservan los suyos. Al deshacer, vuelven.
- **Lo que hubiera en tus dibujos de antes.** El trazado no se guardaba; hay que volver a importar.
- **Lo dibujado en Diorame y los textos.** No tienen archivo del que venir.
- **Un calco con muchísimos nodos,** por el tope de abajo.

Los arcos y las curvas de un tirador (cuadráticas) salen como curvas de dos tiradores, que es lo que usan Illustrator y Figma. Los nodos repetidos en el mismo sitio, que muchos programas dejan al cerrar un trazado, salen una sola vez.

## Cómo funciona

`utils/originalNodes.ts`. Al importar, la forma guarda `nodes`: el trazado (`d`), tres de sus puntos y una suma de comprobación de todos los puntos y del trazado. **Se escribe una vez y nadie lo vuelve a tocar.** Mover, girar, duplicar, acoplar, copiar o deshacer cambian los puntos y arrastran `nodes` sin mirarlo.

Al exportar se hace la cuenta al revés: con esos tres puntos se saca qué movimiento lleva de donde entró a donde está; se deshace ese movimiento en **todos** los puntos y se redondean a la centésima, que es como entraron. Si la suma coincide, el mismo movimiento se aplica a los nodos. Si un solo punto se ha ido 0,02 de su sitio, no hay nodos.

Por qué así, y no apuntando el giro y la escala en cada operación:

- Ninguna operación de hoy ni de mañana tiene que acordarse. Una que deforme la forma la deja sin nodos ella sola.
- Una versión anterior de Diorame, que no sabe que esto existe, puede mover, girar o borrar la forma y guardar: al volver a la nueva, o cuadra o sale como hoy.
- No depende de cuántas veces se haya transformado: 200 seguidas, y mismos nodos.

**Qué curva es cada contorno.** Un relleno normal (nonzero) pasa entero por el lector y se sabe. El evenodd y los recortes pasan por `clipper2-ts`, que devuelve los contornos empezando en otro sitio y a veces al revés: `utils/svgRead/nodes.ts` recorre los dos vértice a vértice, y solo si son la misma línea de principio a fin le da su curva.

## El archivo

- **`nodes` es un campo más de la forma, opcional.** Va en el `.dior`, en la copia de seguridad, en el portapapeles y en «Enviar al móvil».
- **El `.dior` nuevo se abre en la v3.45.0 con el mismo lienzo,** en Dibujar y en Cine, y si se guarda allí conserva los nodos. **Los de antes se abren igual** y dan las mismas formas. Cinco dibujos, en las dos direcciones, por huella del lienzo.
- **Las coordenadas se redondean al guardar** (26 dic 2026, `docs/peso-dior.md`), pero las de una forma con `nodes` llevan 6 decimales y no 3: con 3, un logo encogido a una décima parte los perdía.
- **Un archivo ajeno** con `nodes` mal escrito pierde ese campo y la forma se queda. El trazado se lee número a número antes de escribirlo en un SVG: no puede colar otra cosa.

**Cuánto engorda,** sobre lo que pesa la parte importada:

| Archivo | Antes | Ahora | Los nodos |
|---|---:|---:|---:|
| Logo sencillo | 7,2 KB | 8 KB | +11 % |
| `kofi-symbol.svg` | 14,5 KB | 17,7 KB | +22 % |
| `logo-lockup.svg` | 801 KB | 1.187 KB | +48 % |
| Letras Cinzel | 17,3 KB | 28,4 KB | +64 % |
| 2.580 formas | 2.185 KB | 3.349 KB | +53 % |

Lo dibujado a mano no engorda nada.

**El tope** (`constants/svgImport.ts`): lo que entra nunca pesa más del doble que sin nodos. Hasta unos 250 KB de nodos entran siempre. Por encima, y si pasan de lo que pesan sus puntos, las formas con más nodos se quedan sin ellos hasta que cabe: suelen ser calcos automáticos, donde hay más nodos que puntos hacen falta para pintarla. Un logo o un rótulo no llegan. De los archivos probados solo lo toca un calco hecho a propósito con 25.600 nodos: 9 de sus 16 formas los conservan.

## Comprobado

[VERIFICADO, Chromium en el PC de Moisés, perfiles desechables, contra la v3.45.0]

- **Los puntos que se pintan, idénticos** en 21 archivos importados con las dos versiones. Y `tools/core-check/same.mjs`: 1.858 comparaciones en 33 partes (Dibujar, gestos, Cine, exportaciones), todas a 0 px.
- **El SVG se ve igual que el lienzo:** seis importados, tal cual, movidos y volteados, acoplados y borrados, 0 píxeles estructurales distintos. La tabla de `tools/svg-diff`, idéntica a la de `main`.
- **Coste:** importar 2.580 formas, 832 ms (antes 834); exportarlas, 984 ms (986); copiarlas para la copia de seguridad, 17,2 ms (15,7).
- **Pruebas:** `tests/originalNodes.test.ts` y `e2e/originalNodes.spec.ts` (pegar, copiar, exportar, mover, voltear, duplicar, acoplar, deshacer, otra pestaña, guardar, abrir, recuperar y borrar).

**Repetido sobre la mezcla con la v3.46.0:** 0 px en las 1 858 comparaciones, los mismos nodos que al entrar en los siete dibujos sencillos (círculo, rectángulo redondeado, logo y cuatro de letras), y dibujar, mover y Cine a la misma velocidad.

**Para la auditoría** [CAUSA SIN CONFIRMAR]: `e2e/ownPaste.spec.ts:82` falla a veces con el equipo saturado a propósito (9 navegadores a la vez): se pulsa «Pincel», se dibuja un trazo y no está en el dibujo. En dos tandas de 60: 3 y 5 en la v3.46.0; 7 y 6 en esta rama. Sin carga, pasa. Sospecha: el trazo empieza antes de que la app haya cambiado de herramienta.

**Un falso positivo de la medida:** la primera cuenta daba 847 nodos de menos en `logo-lockup.svg`. Era paper.js contando dos veces el nodo en que se cierra un trazado. Contando una vez los que están en el mismo sitio, cuadra exacto.

## Sin probar

- **Abrir en Illustrator y en Figma lo que sale.** Comprobado su contenido, no en la app [POR CONFIRMAR].
- iPad.

## Qué mirar

1. En Illustrator, copia un logo con pocos nodos y pégalo en Diorame. Muévelo, gíralo y estíralo.
2. Ctrl+C, y pégalo en Illustrator. **Con la selección directa, los nodos y tiradores son los tuyos.**
3. Vuelve a Diorame, pasa la goma por una letra y repite: esa sale con muchos nodos; las demás, con los suyos.
4. Lo mismo en Figma con «Copiar como SVG».
