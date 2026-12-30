# El peso del `.dior`: los decimales

Encargo de Moisés, 26 dic 2026. Rama `peso-dior`, desde la v3.49.0. Publicado en la v3.51.0.

**En corto:** las coordenadas se guardaban con unos 15 decimales. Ahora el archivo lleva los que hacen falta y nada más. Un dibujo
de 645 trazos pasa de 15,2 a **9,5 MB**, se ve igual y tarda lo mismo en guardarse. El formato no cambia.

## Cuántos decimales

| Qué | Decimales | Por qué |
|---|---:|---|
| Contorno (`points`), borrador (`eraserPolygon`) y presión | **3** | Se pintan tal cual |
| Línea central (`originalPoints`) | **6** | De ella se vuelve a hacer el trazo al cambiar el grosor o el modo |
| Contorno de un vector importado (con `nodes`) | **6** | De él se saca dónde van sus nodos originales |
| La mano (`hand`, v3.78.0, `docs/trazo-vivo.md`) | **6** el Pincel, **4** el Blob | De ella se rehace la línea. Va en un texto compacto, no como puntos |
| Contorno de un Blob liso con mano | **4** | Es su propia mano |
| Textos e imágenes | todos | Un punto y cuatro esquinas: no pesan |

El encargo pedía 3 para todo. **Con 3 en la línea central no basta,** y es un caso normal: abrir un dibujo y mover el grosor. La mano
deja puntos muy juntos, a veces a centésimas; media milésima en uno de ellos gira la dirección del trazo ahí, y de esa dirección
cuelga todo su ancho. Con el dibujo de prueba, al volver a hacer sus 631 trazos de Tinta con siete grosores, de 1 a 70:

| Línea central a | Lo que más se mueve un punto del contorno | Trazos que se mueven más de 0,05 (de 4 417) | Peso |
|---|---:|---:|---:|
| 3 decimales | 3,40 | 397 | 9,0 MB |
| 4 | 0,24 | 10 | 9,1 MB |
| 5 | 0,11 | 1 | 9,3 MB |
| **6** | **0,003** | **0** | **9,5 MB** |

Lo que cambia son esquirlas dentro del trazo: aparecen, desaparecen o cambian de forma. En un dibujo que se ha encogido se ve más.

En los vectores, 3 decimales pierden los nodos de un logo encogido a una décima parte: la comprobación trabaja a la centésima, y al
devolver los puntos a su tamaño la media milésima ya es media centésima.

## Cómo funciona

`utils/diorFile.ts` es **el único sitio que escribe un `.dior`:** «Guardar», «Guardar como…», «Super Riso ↗» y su descarga de reserva
le dan lo que devuelve `buildDiorData` y reciben el archivo (`diorBlob`). «Enviar al móvil» saca de ahí el texto que comprime
(`diorText`). Lo vigila `tests/diorFile.test.ts`.

- **Redondea al escribir, sobre una copia.** El dibujo abierto, deshacer y la copia de seguridad siguen con todos sus decimales. Por
  eso guardar no ensucia: `isStillAsSaved` compara con las formas que hay abiertas, no con las del archivo.
- **La semilla va antes.** Un trazo de Tinta antiguo, sin `inkSeed`, saca su irregularidad de sus propios puntos. Se le pone la suya
  (`withInkSeed`) antes de redondear, y va en el archivo.
- **Redondear lo ya redondeado no mueve nada:** de la segunda vez en adelante salen los mismos números.

Los dibujos de antes se abren igual y adelgazan al volver a guardarlos.

## Comprobado

[VERIFICADO, Chromium en el PC de Moisés, sin GPU, reloj parado, contra la v3.49.0 publicada. Control: el mismo archivo dos veces, 0 px]

| Dibujo de 645 trazos: el archivo de antes contra el nuevo | Diferencia máxima (de 255) | Píxeles que pasan de 48 (de 1,4 millones) |
|---|---:|---:|
| Dibujar, zoom 1 | 48 | 0 |
| Dibujar, zoom 3, cuatro zonas | 75 | 19 |
| Cine, cuatro momentos, con sus efectos | 60 | 1 |
| Reabierto y con otro grosor (6, 12, 20 y 45) | 24 | 0 |
| Encogido a 1/10, guardado, abierto y ampliado ×10 | 98 | 136 |
| Encogido a 1/100, guardado, abierto y ampliado ×100 | 129 | 1.495 |
| Tinta antigua sin semilla, con otro grosor | 8 | 0 |

Son píxeles sueltos en el borde de los trazos: puestas al lado y ampliadas ×4, las dos imágenes no se distinguen. Sin guardar antes
la semilla, la última fila daba 246 y 4.606 píxeles.

- **Diez veces guardar y abrir:** las formas de la 2.ª a la 10.ª, idénticas a las de la 1.ª.
- **Tiempo,** alternando versiones: de Ctrl+S al archivo, 571 ms (antes 628). El rato en que la página no responde, 164 ms (antes 168).
- **La v3.49.0 publicada** abre el archivo nuevo, dibuja encima, lo guarda y lo enseña en Cine; su visor, también. El `dior-render.js`
  publicado, que es lo que usa el Lab, da el mismo marco y la misma paleta.
- **Los nodos originales** salen intactos tras guardar y abrir dos veces: tal cual, movidos, girados, ampliados, estirados, volteados
  y encogidos a 1/10 y a 1/100.

**Para quien escriba una prueba:** lo que se lee de un `.dior` ya no es idéntico a lo que hay abierto. Dos coordenadas del archivo se
comparan con una tolerancia (0,001 cada una), y una copia de seguridad contra un archivo, pasándola antes por `diorText`
(`e2e/cutSave.spec.ts`).

## Lectura externa antes de publicar

Una sola, de código y sin repetir medidas (26 dic 2026), sin hallazgos que corregir. Mirado: que nada cambie las formas abiertas ni lo que
compara `isStillAsSaved`; todos los que escriben un `.dior`; formas sin `originalPoints`, valores raros y archivos antiguos; la semilla,
antes de redondear; los nodos; y que las pruebas ajustadas sigan protegiendo lo suyo.

## «Enviar al móvil»

Encargo de Moisés, 26 dic 2026. Rama `envio-ligero`, desde `peso-dior`. Publicado en la v3.52.0.

El envío no escribe un archivo: manda el dibujo comprimido (`packDior`, `utils/sendDior.ts`). Ahora lo que comprime es el texto de un
`.dior`, con la misma función. El paquete sigue siendo el mismo (versión 1, gzip, suma), así que no hay nada que ajustar entre versiones.

[VERIFICADO, Chromium en el PC de Moisés, sin GPU, por la interfaz; imagen y tiempos contra la v3.49.0, y los envíos contra la v3.49.0 y la
v3.50.0. Todas servidas en local, con un servidor de encuentro propio en lugar de los públicos]

| Dibujo de 645 trazos | Antes | Ahora |
|---|---:|---:|
| Lo que cruza | 5,5 MB | **2,5 MB** |
| De pulsar a tenerlo listo | 370 ms | 260 ms |
| Rato en que la página no responde | 239 ms | 155 ms |
| Los dos, con el procesador frenado ×4 | 1.839 / 1.163 ms | 1.338 / 753 ms |
| Los dos, con un dibujo que ya venía recortado de su archivo | 251 / 153 ms | 253 / 154 ms |

- **Un envío entero en los dos sentidos** (de la nueva a la publicada y de la publicada a la nueva), y de la nueva a la nueva: llega
  byte a byte lo que salió, se abre, y el ordenador dice «Enviado».
- **Lo recibido es lo que guarda un `.dior`:** el mismo texto salvo los datos del archivo (`meta`), y 0 píxeles de diferencia en el visor.
  Contra lo que se mandaba antes: máxima 16 de 255 tal como se abre, y 54 ampliado (2 píxeles pasan de 48).
- **Un punto que ya es corto no se copia:** sin eso, un dibujo reabierto tardaba 12 ms más que antes en estar listo.
- **Lectura externa antes de publicar,** una y sin repetir medidas (26 dic 2026), sin hallazgos que corregir. Mirado: que el atajo del punto
  corto dé el mismo texto que antes, también con presión a cero o ausente y con valores raros; que nadie se quede con esos puntos; y que lo
  que se manda sea siempre el dibujo abierto, el mismo que «Guardar» ya escribe.

## Lo que queda

- **Comprimir el `.dior`** queda para otro encargo. El de prueba, ya redondeado, se quedaría en unos 2,5 MB.
- **iPad, sin probar,** ni al guardar ni al enviar. En WebKit de escritorio, escribir el archivo tarda lo mismo: 207 ms, antes 205.
