# Copiar y pegar (v3.39.0 y v3.40.0)

Encargo de Moisés, 24 dic 2026: Ctrl+C y Ctrl+V entre Diorame y las apps de diseño. Rama `copiar-pegar`, salida de `importar-svg` y al día con `main` (`7c7ff14f`, v3.38.0). Auditada y en `main` (`20b70ab5`).

Segundo encargo, el mismo día: copiar todas las capas (v3.40.0). Rama `copiar-todo`, salida de `copiar-pegar` y al día con `main` (`20b70ab5`, v3.39.0 auditada). Auditada el 25 dic 2026, más abajo.

**Nodos** (v3.47.0): lo que se pegó o importó de un SVG vuelve a salir con los nodos y tiradores de su archivo, no con uno por punto. Qué formas sí y cuáles no: `docs/nodos-originales.md`.

## Copiar todas las capas (v3.40.0)

**La regla: se copia lo que abarca el marco.** Con Mover y «Todas las capas», Ctrl+C copia el dibujo entero. En cualquier otro caso, la capa activa. El aviso dice cuántas capas se han copiado y, si hay alguna oculta, que esa no va.

### Hacia Illustrator y Figma

- Un solo SVG, con un grupo por capa, en orden. **Las capas de Diorame no tienen nombre,** así que cada grupo lleva su número: `layer-1`, `layer-2`…
- **Las capas salen cuadradas como en Dibujar.** Antes no: Dibujar encoge un 1,5 % cada capa que queda detrás de la activa y el SVG no lo sabía. Está resuelto en la pieza común (`buildSvg`). Medido contra lo que pinta Dibujar, en porcentaje de la tinta que no coincide:

| Dibujo | Sin cuadrar | Cuadrado |
|---|---|---|
| Paisaje de ejemplo, 7 capas | 37,5 % | 0,04 % |
| Una cara repartida en 7 capas | 36 % | 0,3 % |

- **Exportar a SVG usa la misma pieza y sale igual de cuadrado** (visto bueno de Moisés, 25 dic 2026, con el antes y el después delante). Cambia los SVG de varias capas; los de una sola, activa, salen igual que antes.

### Si alguna capa lleva imágenes

Hoy sale todo junto en una imagen con transparencia, y el aviso lo dice. Lo ideal sería el vector con las imágenes dentro, pero **no se sabe si Illustrator y Figma lo aceptan al pegar:** no lo aclara su documentación. Hay una prueba lista, «Copia 5», en `tools/clipboard-check/todas-las-capas.html`, junto al antes y después de Exportar a SVG y un dibujo de siete capas para copiar entero [POR CONFIRMAR con Moisés, antes de decidir].

### Dentro de Diorame

- Capas nuevas encima, en su orden, con sus trazos, su acabado y su separación en Espacio. Un paso de deshacer.
- **Entre ellas se ven como se veían.** Si al copiar quedó fuera una capa del medio, oculta o vacía, las de detrás se ajustan un 1,5 % por cada una que falta, trazo incluido. Si no falta ninguna, los trazos son exactamente los mismos.
- **Si no caben, no se pega nada** y el aviso ofrece «En una capa», como al importar un SVG: todo junto, en su orden, como lo deja Acoplar.
- **Espacio tiene tope:** si la separación no cabe delante, el bloque retrocede y, si aun así no cabe, se junta.
- **En un dibujo en blanco quedan listas para moverse como un bloque:** se enciende «Todas las capas».
- **Encima de un dibujo que ya tiene algo, no se puede sin inventar una selección nueva.** Queda activa la capa de arriba de lo pegado y cada una se mueve por separado; «Todas las capas» movería también lo que ya había. El aviso lo dice. El rodeo es «En una capa» o pegar en un dibujo nuevo.
- Un dibujo entero sobre otro tiene el mismo tope de peso que un SVG. En un dibujo en blanco siempre entra.
- El anclaje de una capa en 3D no viaja con la copia, igual que con una sola.

### Lo que arregló la auditoría, también con varias capas

Al juntar `main` mandan sus arreglos, y con todas las capas se cumple lo mismo. Cada caso tiene su prueba de uso, que falla si se quita el arreglo:

- **Pegar justo después de copiar:** entra el dibujo recién copiado, aunque aún no haya llegado al portapapeles.
- **Dos pegados seguidos:** entran los dos, cada uno en su paso de deshacer. «En una capa» también espera su turno.
- **Dos pestañas con el mismo SVG** (por ejemplo, otro ángulo guardado en una capa de color plano): vuelve la última copia, se pegue donde se pegue.
- **Poco disco:** no se guarda nada si a Diorame le fueran a quedar menos de 200 MB, y en esa pestaña se pega igual. Un dibujo entero puede llevar muchas imágenes, así que ahora se cuenta también lo que pesan.

### Comprobado en la v3.40.0

[VERIFICADO, Chromium en el PC de Moisés, en perfiles desechables, contra `main` (`20b70ab5`)]

- **Los dibujos de ahora, a 0 px:** 26 huellas iguales de 26. El SVG de cada capa suelta, byte a byte (13 casos).
- **Pruebas de uso nuevas:** siete. El dibujo entero copiado, pegado encima, pegado en blanco y arrastrado como un bloque, sin sitio, con una foto, y los casos de la auditoría.
- **Repositorio:** tipos y lint limpios, 1.999 pruebas, guardias del build y 93 de 93 pruebas de uso, en una pasada a solas. Archivo principal, 709,8 KB (`main`, 710,7).
- **Con Exportar a SVG cuadrado:** una prueba más, que el archivo exportado sea el mismo que se copia. La pasada final, con todo junto: 94 de 94. En la anterior, 93 de 94: «in a text field, in the text tool and in CINEMA, Ctrl+C is the usual one» no llegó a abrir la app, porque el servidor de pruebas rechazó la conexión de un archivo (`ERR_CONNECTION_REFUSED`, en su traza) con otra sesión pasando pruebas a la vez. Repetidas las 23 de copiar, pegar y exportar, 69 de 69.
- **El rojo sin nombre de una pasada anterior** (28 pruebas, un fallo de comparación exacta): lo más probable es que probara la versión de la otra copia del repositorio, abierta en el mismo puerto (4173). Reproducido en la auditoría: con la versión sin el cambio de Exportar a SVG en ese puerto falla justo una prueba, la que compara el archivo exportado con el copiado. Con la versión buena y el equipo cargado, 132 de 132.

### Auditoría (25 dic 2026)

Hecha en la nube, en Chromium, sobre `1a37c859`. Arreglado, con su prueba:

- **Con la animación encendida, pegar varias capas descuadraba los fotogramas:** Dibujar enseña ahí cada uno a su tamaño, y se movían y agrandaban un 1,5 % por capa. Pasaba también al importar un SVG con varios grupos, desde la v3.38.0.
- **En el SVG, dos trozos que comparten contorno** (un Pintar dentro cuyo recorte falla dos veces) se habrían encogido dos veces. No se ha visto en un dibujo real.

Mirado sin encontrar fallos: turnos de pegado, deshacer y rehacer, topes de capas, imágenes y peso, copia guardada por la v3.39.0, disco lleno y separación en Espacio.

### Sin probar en la v3.40.0

- **Un dibujo de varias capas pegado en Illustrator y en Figma.** El de una capa sí lo probó Moisés, y es el mismo formato.
- Affinity, Mac, Safari, Firefox y el iPad con teclado, igual que antes.

### De paso, sin tocar

- **Un toque suelto con el pincel en modo Fluido se guarda y no se ve,** en Chrome y en Edge. Ya pasaba. Es pintado, vetado en este encargo.
- **Exportar a SVG saca también las capas ocultas.** Ya pasaba. Copiar, no.

Los dos, en `docs/ux-debt.md`.

---

Lo que sigue es el informe de la v3.39.0.

## En corto

- **Ctrl+C** en Dibujar copia la capa activa (o todas, desde la v3.40.0). En Illustrator y en Figma entra como vector editable, con sus colores y sus huecos.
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

Diorame guarda aparte lo último copiado, entero, y la reconoce al pegar porque lo que vuelve es exactamente lo que dejó: el mismo SVG o la misma imagen. A las otras apps no les llega nada de más. Si la editas en Illustrator y la copias allí, entra como editada.

Esa copia vive en la memoria de la pestaña y en un almacén del navegador que solo usa esto (`diorame-clipboard`, un hueco). No toca el autoguardado ni el `.dior`. Guarda la última copia y, si al navegador le fueran a quedar menos de 200 MB para Diorame, ninguna: ese sitio es del autoguardado. Pero con el sitio lleno a propósito, Chrome seguía diciendo que quedaban 10 GB. Por eso, si a la copia de seguridad de un dibujo le falta sitio, lo copiado es lo primero que se va; en la pestaña donde lo copiaste se sigue pegando.

Si pegas antes de que termine de copiarse una capa con mucho detalle, espera y pega esa capa, no lo que hubiera antes en el portapapeles.

## Cuándo no actúa

En Cine, en una caja de texto, con un diálogo o el visor abiertos, durante un trazo, una exportación o una animación en marcha. Ahí copiar y pegar son los de siempre.

Un SVG pegado es ajeno: pasa por el mismo lector que uno importado, que no ejecuta nada ni descarga nada, con sus mismos topes.

## De paso: tres fallos al importar imágenes y PSD

Resueltos igual que en el SVG, en un commit aparte. Valen para el botón, para soltar archivos y para pegar:

- Un trazo empezado mientras se lee el archivo ya no se pierde: se espera a que termine.
- Lo que entra en una capa vacía y oculta se ve: la capa se muestra.
- Si sueltas archivos de tipos distintos entran todos, y lo que no puede entrar se dice por su nombre.

## Tableta sin teclado: los botones de Mover (v3.44.0)

Encargo de Moisés, 25 dic 2026, rama `capas-a-mano`. Sustituye a la propuesta de ponerlos en el panel de capas.

- **Copiar y Pegar, juntos, en la barra de Mover:** «Todas las capas», Copiar, Pegar y, cuando toca, «Encajar». También en el ordenador. La barra mide lo mismo que con las otras herramientas.
- **El mismo código que Ctrl+C y Ctrl+V.** Copiar lleva lo que abarca el marco: la capa elegida o, con «Todas las capas», el dibujo entero. Se apaga si no hay nada que copiar.
- **Pegar con un botón pide permiso:** sin teclado, el navegador no da el contenido por las buenas. Chrome lo pregunta la primera vez y Safari enseña su burbuja «Pegar» [POR CONFIRMAR en el iPad]. La lectura empieza dentro del toque, como exige Safari. Si se niega o se cierra, no pasa nada y no sale aviso.
- **Si la copia aún no ha terminado,** se pega esa copia sin preguntar.
- **Los mismos avisos que los atajos,** cortos desde la v3.41.1.
- **En una tableta en vertical** la barra se aparta de la paleta, que tapaba Pegar (`DRAW_BAR_LEFT`).

### Comprobado

[VERIFICADO, Chromium y WebKit de Playwright en el PC de Moisés, en perfiles desechables] `e2e/clipboardButtons.spec.ts`: una capa y el dibujo entero, sin nada elegido, en un dibujo en blanco, un vector y una imagen de fuera, y la negativa. **WebKit sin ventana niega toda lectura:** ahí se comprobó que la negativa no hace nada y, devolviéndole lo que se había copiado, el resto.

### Sin probar

- La burbuja «Pegar» en el iPad: aceptarla, cerrarla y que lo copiado en Diorame no la pida.
- Una foto copiada en Fotos y un dibujo copiado en otra app del iPad.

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

- Lo que va a otras apps lleva el degradado de la capa desde la v3.89.0, como degradado editable, igual que al exportar el SVG. Lo pintado Dentro sobre un Fade sale igual sobre blanco, no sobre cualquier fondo (`docs/ux-debt.md`).
- Una captura de pantalla pegada también dice «Si era un vector…»: el navegador no distingue una captura de un dibujo.
- Varios archivos `.svg` copiados de una carpeta se pegan como al soltarlos: un paso de deshacer cada uno.
- Una capa oculta también se copia, si es la activa y se copia sola.
