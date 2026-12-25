# Copiar y pegar con otras apps (v3.39.0)

Encargo de Moisés, 24 dic 2026: Ctrl+C y Ctrl+V entre Diorame y las apps de diseño. Rama `copiar-pegar`, salida de `importar-svg` y al día con `main` (`7c7ff14f`, v3.38.0). Sin publicar.

## En corto

- **Ctrl+C** en Dibujar copia la capa activa. En Illustrator y en Figma entra como vector editable, con sus colores y sus huecos.
- **Ctrl+V** en Dibujar pega lo que venga de fuera: un vector entra como formas editables y una imagen, con su transparencia.
- **Dentro de Diorame no se pierde nada:** modo de línea, grosor, grano de Tinta, goma, texto, degradado e imágenes vuelven como estaban, también en otra pestaña o después de recargar.
- Lo pegado cae centrado en lo que ves, con Mover en la mano y en un solo paso de deshacer. En Mac, con Cmd.
- El `.dior`, el autoguardado, guardar y abrir, el pintado y `StrataCanvas.tsx`, sin tocar.

## Dónde cae lo pegado

Decisión de Moisés: si la capa activa está vacía, entra en ella; si tiene dibujo, en una capa nueva encima, para poder moverlo sin arrastrar lo que ya había. Con las 10 capas llenas avisa y no pega.

Un SVG pegado entra siempre entero en una capa, aunque tenga varios grupos. Al importarlo desde un archivo, en cambio, cada grupo es una capa.

## Qué llega a Diorame

Medido con `tools/clipboard-check/index.html` en el PC de Moisés (Windows, Chrome 159), el 24 dic 2026.

| App | Qué se copió | Qué llegó | Qué hace Diorame |
|---|---|---|---|
| Illustrator | Un dibujo, copia normal | El SVG completo como texto y una imagen con transparencia | Pega el vector |
| Figma | Copia normal | Solo los textos de las capas y datos que solo lee Figma. Ni vector ni imagen | Avisa: hay que usar «Copiar como SVG» |
| Figma | Copiar como SVG | El SVG completo como texto | Pega el vector |
| Figma | Copiar como PNG | Una imagen con transparencia | Pega la imagen y dice cómo conseguir el vector |
| Photoshop | Una capa con transparencia | Nada [POR CONFIRMAR: pudo fallar la copia] | Avisa de que no ha llegado nada |
| Photoshop | Una capa de forma | Una imagen con fondo blanco | Pega la imagen y ofrece «Quitar fondo» |
| Carpeta de Windows | Un archivo `.svg` | El archivo | Lo importa |
| Affinity | Sin probar | | |

## Qué llega a las otras apps

Con los cuatro botones de prueba de la misma página:

| App | SVG como texto | SVG como imagen | Los dos | PNG con transparencia |
|---|---|---|---|---|
| Illustrator | Vector editable | Vector editable | Vector editable | Imagen con fondo |
| Figma | Vector editable | No pega nada | Vector editable | Imagen con transparencia |
| Photoshop | Nada | Nada | Nada | Imagen con transparencia |
| Affinity | Sin probar | | | |

Por eso Ctrl+C deja el SVG de las dos maneras.

**El texto sale como contornos, no como texto editable, a propósito.** Es lo mismo que hace Exportar SVG: así se ve igual aunque la otra app no tenga la tipografía.

## Capas con imágenes

Una capa que lleve imágenes importadas se copia como imagen con transparencia, y el aviso lo dice. En Figma y en Photoshop conserva la transparencia; **Illustrator le pone fondo**, y eso lo hace él. Para llevarla a Illustrator con transparencia, exporta el PNG y colócalo.

## Copiar y pegar dentro de Diorame

Diorame guarda aparte la última capa copiada, entera, y la reconoce al pegar porque lo que vuelve es exactamente lo que dejó: el mismo SVG o la misma imagen. A las otras apps no les llega nada de más. Si la editas en Illustrator y la copias allí, entra como editada.

Esa copia vive en la memoria de la pestaña y en un almacén del navegador que solo usa esto (`diorame-clipboard`, un hueco). No toca el autoguardado ni el `.dior`. Guarda una capa como mucho y, si al navegador le quedan menos de 200 MB para Diorame, ninguna: ese sitio es del autoguardado. Pero con el sitio lleno a propósito, Chrome seguía diciendo que quedaban 10 GB. Por eso, si a la copia de seguridad de un dibujo le falta sitio, la capa copiada es lo primero que se va; en la pestaña donde la copiaste se sigue pegando.

Si pegas antes de que termine de copiarse una capa con mucho detalle, espera y pega esa capa, no lo que hubiera antes en el portapapeles.

## Cuándo no actúa

En Cine, en una caja de texto, con un diálogo o el visor abiertos, durante un trazo, una exportación o una animación en marcha. Ahí copiar y pegar son los de siempre.

Un SVG pegado es ajeno: pasa por el mismo lector que uno importado, que no ejecuta nada ni descarga nada, con sus mismos topes.

## De paso: tres fallos al importar imágenes y PSD

Resueltos igual que en el SVG, en un commit aparte. Valen para el botón, para soltar archivos y para pegar:

- Un trazo empezado mientras se lee el archivo ya no se pierde: se espera a que termine.
- Lo que entra en una capa vacía y oculta se ve: la capa se muestra.
- Si sueltas archivos de tipos distintos entran todos, y lo que no puede entrar se dice por su nombre.

## Tableta sin teclado: propuesta, sin construir

- **Copiar**, junto a «Duplicar capa»: las dos hacen algo con la capa activa.
- **Pegar**, junto a «Importar imagen o SVG»: las dos traen algo de fuera.
- Los dos en la cabecera del panel de capas abierto, o en un menú «Más» si el rediseño lo trae. En la píldora estrecha ya hay nueve botones y no caben más sin apretarlos.
- No recomiendo dejarlo en una pulsación larga sobre el lienzo: ahí ya viven las formas al mantener, y nadie la descubriría.
- **Pegar con un botón pide permiso:** sin teclado, el navegador no da el contenido por las buenas. En el iPad debería salir la burbuja «Pegar» del sistema y en Chrome, un permiso la primera vez [POR CONFIRMAR en el iPad].

## Comprobado

[VERIFICADO, Chromium en el PC de Moisés, en perfiles desechables]

- **Los dibujos de ahora, a 0 px:** 26 huellas iguales entre la v3.38.0 y esta, en Dibujar, Cine, pixel art, texto y el archivo que usa el Super Riso Lab. El SVG exportado, byte a byte.
- **Un dibujo de Moisés, copiado en Diorame y pegado en Illustrator y en Figma, entra bien** [VERIFICADO por Moisés en su PC, 24 dic 2026].
- **Ctrl+C deja el mismo SVG que Exportar.**
- **Pegado propio:** trazos, goma, texto, degradado e imágenes iguales punto por punto, salvo el sitio donde caen; tras recargar y en otra pestaña, también.
- **Un SVG malicioso pegado** no ejecuta nada ni hace una petición a la red.
- **Los tres fallos de imágenes y PSD:** sus ocho pruebas de uso fallan sin el arreglo y pasan con él.
- **Repositorio:** tipos y lint limpios, 1.987 pruebas, guardias del build y 84 de 84 pruebas de uso. Archivo principal, 711 KB de 750 tras la auditoría. En la última pasada, una de la goma falló y al repetirla pasó: con el equipo saturado falla igual en la versión anterior (`docs/ux-debt.md`).

## Auditoría (24 dic 2026)

Hecha en la nube, en Chromium, sobre `2c1de92c`. Arreglado:

- **Ctrl+C y Ctrl+V muy seguidos** metían en el dibujo lo que hubiera antes en el portapapeles, porque la copia aún no había llegado.
- **Dos pegados seguidos** de algo de fuera: el segundo se perdía sin aviso.
- **La misma capa copiada en dos pestañas,** una plana y otra con degradado: podía volver la antigua, porque el SVG de las dos es igual.
- **Un vídeo u otro archivo pesado soltado junto a una imagen** se leía entero antes de descartarlo. Y con muchos archivos descartados, el aviso los listaba todos; ahora dice seis y cuántos más.
- **Un navegador que no sabe escribir imágenes en el portapapeles** (Firefox anterior a la 127) dejaba puesta la espera del lienzo.
- **Importar y pegar** pasan a su propio archivo, que se carga nada más arrancar. Lo pegado se lee en el momento de pegar, antes de esperar a nada.

138 escenas de Dibujar y Cine, a 0 px contra la v3.38.0.

## Sin probar

- **Affinity,** en los dos sentidos. **Mac** con Cmd. **Safari, Firefox y el iPad con teclado.** En WebKitGTK 2.52 (el motor de Safari, en Linux) copiar y pegar una capa funciona con el teclado y sin nada seleccionado; Safari puede ser distinto.
- **Photoshop con una capa transparente:** en la medida no llegó nada.

## Límites

- Lo que va a otras apps no lleva el degradado de la capa, igual que al exportar el SVG.
- Una captura de pantalla pegada también dice «Si era un vector…»: el navegador no distingue una captura de un dibujo.
- Varios archivos `.svg` copiados de una carpeta se pegan como al soltarlos: un paso de deshacer cada uno.
- Una capa oculta también se copia.
