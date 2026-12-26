**Decides tú: ¿qué hacemos con las capas cuya tinta tiene varios colores o degradado de color?** Hoy se quedan quietas y nítidas. Moverlas costaría alrededor de un 30 % de lado con dos colores, y más con cada color. Mi recomendación: mira antes London en el iPad y decídelo después.

# Tinta viva en la mesa: primera prueba

Rama `tinta-mesa` (077e557b), desde `main` v3.52.0. Sin versión, PR ni fusión. **No la he visto en ningún aparato: todo lo de abajo está comprobado en el PC.**

## Qué hay

- Con `?tintamesa=1`, un dibujo con Tinta viva encendida lleva la tinta caminando a la mesa, en iPhone, iPad y Android. Sin botones, textos ni avisos.
- **Cinco poses**, 3,75 por segundo, en una vuelta de 1,33 s. Usa las fórmulas de Cine y la Fuerza y el Tamaño de mancha del dibujo.
- **El Ritmo no viaja:** en la mesa el paso es fijo, para que las vueltas quepan enteras en el archivo.
- **La mejora sobre tu idea:** no guardo cinco dibujos por capa, solo la silueta de la tinta en cada pose, tres por imagen (una en el rojo, otra en el verde y otra en el azul). Cinco poses y el relleno quieto ocupan dos imágenes, las mismas que hoy gasta una capa.

## London, antes y después

Con Grunge, Vibración, partículas, sombra y marcas.

| | Hoy | Con la tinta |
|---|---|---|
| Tamaño de las capas | la mayor, 2015×1616 | el mismo |
| Memoria de texturas | 137 MB | 137 MB |
| Pico al prepararla (lienzos) | 146 MB | 166 MB |
| Archivo, Chromium / WebKit | 4,2 / 3,9 MB | 6,9 / 5,5 MB |
| Preparar en el PC, Chromium / WebKit | 1,1 / 3,1 s | 1,5 / 4,0 s |

**Nitidez: London no pierde tamaño.** Sí pierde la mota de papel del relleno blanco en las cuatro capas con tinta (un 3,5 % de sombra como mucho): ahora es un color liso.

**Otros dibujos:** si una capa tiene el relleno de varios colores, el dibujo se hornea algo más pequeño para no gastar más memoria. London con rellenos de dos colores pierde un 8 % de lado; el máximo posible es un 18 %.

## Pruebas

- **Apagada, idéntica byte a byte:** cinco dibujos, con y sin efectos, diez archivos de diez. También con el parámetro puesto y Tinta viva apagada.
- **Bucle:** de la última pose a la primera cambia entre el 5,7 y el 14,3 % de la tinta, según la capa; entre las demás, entre el 4,3 y el 14,4 %. No hay salto.
- **Cambio de pose en Apple:** leído en las claves del archivo, cada cuarto de fotograma. Siempre hay una pose entera en su sitio.
- **Android:** la escena, pintada con WebGL y sin cámara, vuelve a la misma imagen al cerrar la vuelta.
- **Parámetro:** pasa del ordenador a la ventana de envío y al enlace del código. En un iPhone simulado llega al archivo y aguanta una recarga. El envío real entre dos aparatos no lo he probado.
- 2750 pruebas, tipos, lint y compilación en verde. Los 20 e2e de visor, Espacio, focal y Tinta viva pasaron antes de los últimos retoques, que solo tocan la mesa. Ninguna ha bailado.

## Cómo verla en el iPad

Hay que publicarla antes. Después, una de dos:

- En el ordenador, abre Diorame con `/?tintamesa=1`, carga London y usa «Ponerlo en la mesa» o «Enviar al móvil».
- En el iPad, abre `/?ver&tintamesa=1` y carga ahí el `.dior`.

Qué mirar, y qué significaría si falla:

| Si ves | Lo más probable |
|---|---|
| El relleno blanco desaparece o toma la forma de la tinta | El visor de Apple solo lee uno de los tres canales. Es la duda principal: su documentación dice que lee varios, pero no lo he visto. Salida: una imagen por silueta, con más memoria o menos poses |
| La cámara se cierra | Carga una copia de la imagen por cada pose. Misma salida |
| El dibujo sale diminuto o lejos | Cuenta como tamaño el escondite de las poses, que cambian de escala un kilómetro por debajo de la mesa. Se arregla cambiando ese escondite |
| Parpadeo cuatro veces por segundo | El relevo entre poses. Se ajusta en las claves |

## También se quedan quietas

Las capas con algo pintado «dentro» sobre la tinta, las que llevan una imagen importada y los trazos demasiado finos, como en Cine.

La prueba no mira «Reducir movimiento». Si se enseña a todos, habrá que decidirlo, junto con su interruptor.
