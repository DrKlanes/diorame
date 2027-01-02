# Pictogramas y piezas de la interfaz nueva

Lo que cumple todo lo que se ve con la interfaz nueva. Las herramientas ilustradas quedan fuera. Los valores viven en el código: colores en
`styles/globals.css` (`--nu-*`), medidas y letra en `design-system/tokens.ts`, piezas en `newui/newui.css`, cajas en `newui/boxes.css` y su grano
en `newui/grain.ts`. Aquí, la regla y su porqué.

## Pictogramas

1. **Línea y punto.** La línea dice qué es; el punto, dónde está o cuánto hay. Sin punto solo lo que ya es un signo: flechas, más, cruz, volver, alinear.
2. **Lo macizo es tinta.** Los cuatro trazos del Pincel son manchas enteras. Nada más va relleno, salvo la hoja de `solo` (v4.1.0).
3. **Cuadrícula de 24**, dibujo entre 2 y 22, línea de 1,7 con extremos y uniones redondos. Punto de radio 1,9; entre 2,3 y 4,5 si manda; nunca menos de 1,2. 1,4 de aire entre dos partes que no se tocan.
4. **Irregularidad, una para todos.** Lo recto, recto; lo redondo, un pelo desigual y siempre hacia el mismo lado. No se hace a mano: la da `tools/pictogramas/pulso.mjs`.
5. **Un dibujo, un significado.** Ni dos dibujos para lo mismo ni dos cosas con el mismo. Y dos vecinos no se parecen: el menú de Archivo (`file`) son tres líneas con su punto, y Guardar es un disquete, que con el tic (`saved`) conserva su pestaña. Hasta la v3.83.0 el menú era una hoja con punto, y se confundían.
6. **Lo que abre otra página** lleva `export` a 14, arriba a la derecha de su pictograma, o detrás de su palabra.
7. **Tamaño:** 22 px en todas partes; 20 en el centro de la paleta; 16 el ojo de cada capa y dentro de un mando con arco, con la línea a 2,3 para que en pantalla mida lo mismo; 18 cerrar y volver.

### Añadir uno

1. El dibujo perfecto, en `tools/pictogramas/fuentes.json`: `línea•x y r` (con puntos) o `línea|mancha`.
2. `node tools/pictogramas/cocer.mjs lamina.svg`: escribe `newui/pictograms.json` y una lámina con la familia entera. Los que usa el visor van además en `newui/viewer/pictograms.json` (lista `VIEWER` de `cocer.mjs`): un móvil no descarga los demás.
3. Se mira en la lámina, a 22 px, en claro y en oscuro. Si se nota cuál es el nuevo, se rehace.

`tests/pictograms.test.ts` falla si un pictograma no ha salido de ahí. Un panel de los de hoy pide sus iconos por nombre (`Ico`): los que tienen
pictograma están en `newui/pictures.tsx`, y los que no están conservan el suyo.

**Nuevos en la v4.1.0:** uno, `solo`, «Solo esta capa»: una hoja en tinta y, por encima y por debajo, el canto de las otras dos. Va maciza porque es la única que se ve. Sin punto: no se parece al ojo ni al alfiler, que tiene al lado. Elegido a 22 px junto a sus vecinos, frente a las hojas apiladas, en rombo y de puntos.

**Nuevos en la v3.89.0:** uno, `several`, «Varias»: tres capas de canto y el corchete que coge la primera y la tercera, seguidas o no. Sin el asa de la v3.90.0: a 20 px no se leería.

**Nuevos en la v3.87.0:** uno, `dropper`, el cuentagotas: la pera y el tubo en línea, y la gota es el punto. Va en el centro de su aro, en el cursor con Alt (el mismo trazado, sin la gota, que taparía lo que se señala) y en la ayuda. Todo lo demás de esta versión usa los que ya había. Los signos de Plano, Degradado y Fade no son pictogramas: más abajo.

## Piezas flotantes

Cuerpo `--nu-body`, filo exterior de 0,75 `--nu-edge`, sin sombra.

| Forma | Para qué | Medidas |
|---|---|---|
| Losa | varios botones juntos | radio 16; 40 de alto en fila, 42 de ancho en columna; botón de 38; disco encendido de 32 |
| Círculo | un botón suelto | 34; disco de 28; 40 si lleva arco de nivel; 26 en reposo |
| Cápsula | palabras | 34 de alto, radio 17; filo exterior si va suelta |

- La paleta y la esquina de cámaras son la cuarta pieza.
- **Encendido:** disco de tinta con el dibujo en papel; las palabras, cápsula de tinta. **Panel abierto sin nada puesto:** disco de tinta al 10 %. Un botón que abre un panel y además tiene un estado solo va en negro por su estado.
- **Lo que es de tinta** y va suelto (nombre, disco del degradado, mover el eje) lleva 1 px de papel alrededor.
- **Apagado:** opacidad 0,34 siempre. **Separación:** 10 entre piezas y con los bordes; abajo, la zona de gestos del iPad.
- **Nombre (tooltip):** nombre y atajo. Nunca tapa otra pieza ni lo siguiente que va a buscar la mano. Con su panel abierto no sale, tampoco en los demás botones de esa pieza.
- **Lo que se pulsa varias veces seguidas no se mueve:** `docs/teclas-fijas.md`.
- **Contornos que crecen** (la fila de los efectos, `newui/cinema/bandBody.ts`): solo trozos de círculo que entran unos en otros sin esquina, también a mitad de la animación.

## Cajas

Panel, ventana, galería, avisos y espera son la misma losa: relleno 16, radio 16, filo 0,75, sin sombra ni desenfoque detrás.

- **Cabecera** de 42: título a la izquierda, 15 px y peso 600; a la derecha, cerrar (`close` a 18 en un botón de 38, con el centro a 25 del borde, sin círculo). Volver, `back` a 18, en el mismo sitio a la izquierda.
- **Botones con palabras:** cápsula de 34 con 44 para tocar. El principal, de tinta, uno por caja; los demás, con línea interior de 1 px `--nu-soft`. La opción elegida entre varias, cápsula de tinta.
- **Una ventana que hace decidir** lleva un solo botón de tinta, a la derecha: el que protege el dibujo. El que borra o descarta, de línea. Escape o tocar fuera nunca borra nada.
- **Filas** de 38, sin flecha ni raya; una raya suave solo entre dos grupos.
- **Avisos:** la losa de 42, que crece con la segunda línea o con un botón. A la izquierda, a 22: `done` si salió bien, `alert` si advierte, `alert` en papel sobre un disco de tinta de 26 si falló, `waiting` girando si espera, `info` si informa. `close` dentro, a la derecha, con 44 para tocar.
- **Grano de tinta:** nace en la esquina inferior derecha, la misma en todas las cajas y barras, y se pierde en diagonal hacia dentro (`newui/grain.ts`). Es una sola capa al fondo, continua: todo lo demás va encima, sin fondos del color de la caja en textos, filas ni cabeceras. Solo lo tapan los rellenos de verdad: el botón principal, la opción elegida y las imágenes. Con scroll, se queda quieto. Una imagen por tamaño, hecha cuando la caja está quieta: nada de esto corre al dibujar. Una caja nueva lo lleva con `data-box`; una barra, con `data-bar`.
- **Grano en una columna de fuerza** (la fila de los efectos): en el color contrario, puntos de 0,84 al 62 % en claro y al 66 % en oscuro (`newui/cinema/columnGrain.ts`). Crece con la fuerza: más puntos, más arriba y también entre los que ya había, siempre más juntos al pie. Cada punto tiene un sitio y una fuerza desde la que está, así que nada baila al arrastrar. Arriba, 37 px limpios para el icono. Distorsión en negativo los junta en los 29 px del pie. Unas pocas imágenes para todas, que solo cambian con el papel.

## Imágenes dentro de una caja

El vídeo del inicio, los recientes, la galería y el tour llevan el mismo contorno (`newui/home/frame.ts`). Las esquinas, el radio por 0,8, 1,25, 0,95 y 1,45: 18 en un vídeo, 12 en la galería, 9 en los recientes. Los lados ceden un 1,1 %. El vídeo, tan alto como la columna de al lado, recortado y nunca deformado, con línea de tinta de 1,7: se ve al menos dos tercios y no corta ningún texto (`newui/home/videos.ts`); las miniaturas, sin línea; la hoja abierta, un aro de tinta de 2 con 2 de papel.

## Los signos del acabado (v3.87.0)

Plano, Degradado y Fade no son iconos ni muestras: papel macizo, y los grises de la tinta con grano fino y un filo de papel de 0,9 (`newui/finishSign.tsx`). No cambian con el color ni con los ajustes. El disco va en los mismos grises (`newui/dialFace.ts`): el color, solo en la muestra grande.

## Lo que va sobre el dibujo

Tinta con papel alrededor, para verse sobre cualquier color y en los dos papeles (`newui/drawn.ts`). Cambia el aspecto, no el comportamiento.

- **Una capa:** línea de tinta de 1,5 sobre 3,6 de papel al 55 %. **Todas las capas:** la misma caja en puntos, 3,4 de tinta, uno cada 11, sobre 6,4 de papel al 90 %, y una cápsula de tinta en la esquina con «Todas las capas» y cuántas son.
- **Tiradores:** puntos de tinta con 2,2 de papel alrededor. Esquinas 5,5; giro 5; lados 3,5; hasta el giro, dos puntitos de 1,1.
- **Formato:** los mismos tiradores y la misma línea; fuera del marco, velo del color del papel. Centro: un punto con cuatro alrededor.
- **Simetría:** la misma línea; el centro, un punto.
- **La guía de puntos no va en tinta con papel** (v3.86.0): estorbaba al dibujar. Puntos de 1 px a cualquier zoom, sin halo, blancos al 25 % en `exclusion`; el centro, uno de 2 al 45 %. Sobre tonos medios casi no se ve: es lo que hace esa composición. En papel claro (v3.87.0), una segunda pasada en `lighten` y `#737373`, para la tinta oscura.
- **El aro del cuentagotas** (v3.87.0): 77 de ancho, a 82 por encima de la punta (108 con el dedo), al lado si arriba no cabe. Media corona con la tinta nueva y media con la de ahora, un filo de papel entre las dos, y el pictograma en el centro; sin nada que coger, media vacía y el pictograma al 34 %.
- **El Borrador** (v3.86.0): `erasePatch`, una mancha; `eraseStroke`, un trazo de lado a lado; `eraseElement` (v3.88.0), una línea que se queda y otra, de puntos, que se va. Es la primera opción de su arco y dice cómo borra ahora.
- **Bajo la línea** (v3.88.0): `under`, una línea horizontal y, debajo, un punto. Va después de `inside` y `behind`, con el mismo punto.

## El visor, la mesa y enviar

Las mismas piezas, en `newui/viewer/` y con clases `nv-`, para que un móvil no baje la interfaz de dibujo. Lo suyo:

- **El tema sale del dibujo que enseña,** no de la página: cada raíz lleva su `data-nu`. Sin dibujo (la pantalla de móvil, la ventana que envía), el del sistema.
- **El dibujo no se recorta:** papel alrededor y línea de tinta de 1,7 por encima, con el contorno de las imágenes.
- **Botones:** con icono, su nombre y nada más; con texto, sin icono. Con el dedo, 44 px.
- **Sobre el dibujo todo es macizo,** sin desenfoque. Un error, caja en el centro; si tapa algo que sigue vivo, velo de papel. La espera que tapa el lienzo no lleva caja: la lechuza, sobre el papel.
- **Una cantidad:** regla de puntos con un disco de tinta de 18.
- **Un código QR:** negro sobre placa clara, siempre.
- **Lo impreso en la mesa** (marcas y puntos): tinta con un filete de papel alrededor, porque la mesa puede ser clara u oscura. El sello es la pieza de marca, con su mancha de papel en todas las mesas.

## La lechuza: norma de marca (v3.87.1)

- **Siempre el logo de grano original,** sin tocar su forma ni redibujarlo.
- **Nunca en negativo, ni con una versión propia para fondo oscuro.** Ni contorno claro, ni silueta rellena de papel, ni recorte. La cara queda abierta por la derecha a propósito: cerrarla con una silueta deja una muesca y rompe la cabeza.
- **Sobre fondo oscuro,** la misma lechuza en positivo, con su sombra, dentro de una mancha de papel (#f7f5f0): casi un círculo, con la irregularidad suave de las muestras de la paleta (`swatchPath` de `newui/fan.ts`), y con aire alrededor. Sin borde ni sombra de caja. La frase, debajo y fuera, en color papel.
- **Sobre papel claro,** suelta, sin mancha.
- **Siempre entera.** Flota y nada más: no se llena, no se dibuja por partes y no aparece a medias.
- **Una sola pieza de marca:** la mancha, la lechuza y la sombra, y dónde va cada una, están en `newui/waiting/brandPiece.ts`. De ahí salen la espera en oscuro, el sello de la mesa y, desde la v3.87.1, la mancha de la que va sola (`newui/LogoOwl.tsx`): «Más», la ayuda cuando se ofrece y cuando termina, la carta de la interfaz nueva, el final del tour y el progreso de un vídeo. Su sitio está reservado también en claro: al cambiar de tema nada se mueve. En la mesa va siempre con la mancha, también si es clara: no se sabe qué hay debajo.
- **Dos imágenes y nada más,** cortadas del logo grande ya en su verde (#233b3d): `assets/owl-wait.webp` y `owl-wait-shadow.webp`. No se amplían: si hace falta más grande, se cortan otra vez del original.
- **Dos excepciones, que se quedan como están:** los iconos de la app (el de la pestaña, los de la app instalada y el de los `.dior`) y el logo de la bienvenida.
- **La lechucita de la galería vacía no es el logo:** es un pictograma de línea y se porta como los demás, también en oscuro.

## La lechucita

La silueta es un icono, `owl`: solo a tamaño muy pequeño. Va en la galería vacía (v3.85.0), a 22 px, quieta, encima de su frase y en el mismo eje. A partir de ahí va la lechuza del logo con su sombra (`newui/LogoOwl.tsx`), que no es un pictograma y no pasa por el generador. En oscuro, en la mancha de papel de la pieza de marca. La grande, solo donde no hay nada que decidir ni que perder: «Más» (48), la pantalla de móvil, el final del tour (72), la ayuda cuando se ofrece y cuando termina (114), la carta de la interfaz nueva (84, v3.91.0) y el progreso de un vídeo o de un timelapse (56). Ninguna de las dos en guardar, borrar, recuperar, errores, permisos ni avisos, ni dos a la vez.

Flota como en el logo. Mientras se crea un vídeo está quieta: una animación haría esperar al render. Con «reducir movimiento», quieta siempre.

**La espera** (v3.87.0, `newui/waiting/`): mientras no hay nada que mirar (se abre un dibujo, se preparan las tintas, llega el diorama al visor), la lechuza grande en el centro, sobre el papel, sin caja, y una frase debajo. Está siempre entera y solo flota. Tiene que moverse con el navegador ocupado, así que no es la de `LogoOwl`: son dos recortes del logo oficial, la lechuza y su sombra, que solo mueve el CSS, con `transform` y `opacity`. Si falla lo que se esperaba, quieta. En un sitio pequeño, o con un dibujo ya a la vista, la misma en pequeño junto a la frase: la carpeta de la galería, la mesa, la ventana que prepara el dibujo y el cambio de tema en el visor.
