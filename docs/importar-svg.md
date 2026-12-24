# Importar un SVG como dibujo (v3.38.0)

Encargo de Moisés, 24 dic 2026: abrir o soltar un SVG y que entre como dibujo de Diorame, no como foto. Rama `importar-svg`, salida de `cine-fluido` (`721f90d9`, v3.37.1). Falta la prueba en el iPad.

`main` ya lleva la v3.37.1 y un arreglo posterior de la focal (`879988d2`). No lo he traído a la rama; comprobado en una copia aparte que encajan sin conflictos, con los tipos y las 1.964 pruebas en verde.

## En corto

- Un SVG entra por el botón de importar o soltándolo, y **cada forma es un Blob más**: nítido a cualquier zoom, se borra, se mueve, se pinta por dentro y pasa por Cine, Espacio, Diorama y Super Riso.
- **Los huecos son huecos de verdad**, sin goma y sin grupos. No pueden borrar nada de lo que ya había en la capa.
- El formato `.dior` no cambia. `StrataCanvas.tsx`, el motor de pintado y el autoguardado, sin tocar. Lo que ya dibujaste se ve, se guarda y se exporta igual.
- **DMK.svg** entra en un cuarto de segundo: una capa, 865 formas, sin diferencias a la vista con el original.
- **Una ilustración normal puede traer más de 10 grupos principales, y entonces no entra:** sale el aviso, como con un PSD. De tus archivos les pasa a dos (36 y 66 grupos).
- **No hay forma de cambiar el color de una sola forma de un toque**, ni en lo importado ni en lo dibujado: Diorame no tiene esa herramienta. Hoy se hace con «Pintar dentro» o con el degradado de la capa.

## Cómo entra

| En el SVG | En Diorame |
|---|---|
| Grupo principal | Una capa. Un grupo que solo envuelve a otros, o que solo gira o mueve su contenido (así escribe Affinity), no cuenta |
| Sin grupos | Todo en una capa |
| Formas sueltas entre grupos | En su sitio, en una capa propia; si no caben, con el grupo de debajo |
| Relleno y trazo de una forma | Dos Blobs, el trazo encima, como contorno relleno |
| Color | El del archivo, exacto. No se lleva a la paleta |
| Degradado | Su color medio, y se avisa |
| Transparencia | El color que se ve sobre lo que tiene debajo, y se avisa |
| Texto sin trazar | No entra, y el aviso pide convertirlo a contornos |
| Efectos, imágenes, motivos, algunas máscaras, modos de fusión, puntas de flecha | No entran, y se avisa |

Cae centrado en la vista, con el lado largo al 60 % de la ventana (también se agranda uno pequeño), con la herramienta Mover puesta y un solo paso de deshacer.

## Los huecos

Tu pista era usar formas de goma dentro de un grupo. Funciona, pero encontré algo más simple: **un solo contorno que entra en cada hueco, lo rodea y vuelve por sus mismos pasos.** Lo que va y vuelve por el mismo sitio no pinta nada, así que queda el hueco limpio.

- No añade nada al `.dior`: una versión anterior de Diorame lo abre igual.
- No cuesta un lienzo más por grupo y fotograma, como la goma en grupo.
- El hueco va con su letra: se mueve, gira y tiembla con ella.
- Al exportar a SVG sale como trazado compuesto: una O es una O en Illustrator, sin líneas de unión.
- Costura entre la ida y la vuelta: 0 píxeles, con y sin aceleración gráfica [VERIFICADO, Chromium]. **En el iPad pinta otro motor** [POR CONFIRMAR].

## Cuánto aguanta Diorame

Medido antes de construir, con `tools/svg-import/limits.mjs`: Chromium con la GPU del PC de Moisés y la CPU frenada ×4. Contornos cerrados como los que escribe el importador, repartidos por la vista. «Dibujar» es arrastrar la vista; «Cine», mover la cámara de Arco. En las dos se repinta todo en cada fotograma.

| Formas × puntos | Puntos en total | Dibujar (fps · ms por fotograma) | Cine (fps · ms por fotograma) |
|---|---|---|---|
| 500 × 40 | 20.000 | 60 · 8,5 | 60 · 10,3 |
| 1.000 × 40 | 40.000 | 60 · 13,4 | 60 · 14,6 |
| 2.000 × 20 | 40.000 | 60 · 15 | 59 · 16,1 |
| 3.000 × 20 | 60.000 | 46 · 20,1 | 42 · 23,2 |
| 500 × 160 | 80.000 | 48 · 19,3 | 42 · 22,9 |
| 2.000 × 40 | 80.000 | 42 · 22,2 | 37 · 26 |
| 4.000 × 20 | 80.000 | 35 · 26,4 | 41 · 23 |
| 1.000 × 100 | 100.000 | 37 · 25,1 | 33 · 29,3 |
| 3.000 × 40 | 120.000 | 36 · 25,3 | 32 · 28,8 |
| 1.000 × 40 en 10 capas | 40.000 | 60 · 12,7 | 60 · 14,1 |
| 2.000 × 40 en 10 capas | 80.000 | 47 · 19,6 | 44 · 21,3 |

- **Pesan las formas y los puntos, no las capas.** Un fotograma de Cine cuesta unos 4,6 ms, más 0,21 ms por cada 1.000 puntos y 3,1 ms por cada 1.000 formas. Una forma pesa como 15 puntos.
- **De ahí el tope:** `puntos + 15 × formas ≤ 120.000` en el dibujo entero, unos 30 fotogramas por segundo en Cine con la CPU frenada ×4. A velocidad normal queda muy por encima.
- Entre tandas la misma escena llega a variar un 15 o un 20 %: el tope es un orden de magnitud, no una frontera exacta.
- **Lo que hace el importador con el tope:** cuenta lo que ya hay en el dibujo. Si no cabe, escribe las curvas con menos puntos mientras la diferencia no pase de un cuarto de punto. Si ni así cabe, avisa y no importa nada. Para un logo (12.000 de peso) siempre hay sitio.
- **Comprobado con una ilustración real de 2.682 formas**, justo en el tope, en 6 capas y con la CPU frenada ×4: 60 fotogramas por segundo en Dibujar y 30 en Cine.

## Archivos con los que se ha probado

**Reales, tuyos** (solo leídos). Importados en la app construida, con deshacer y rehacer exactos:

| Archivo | Hecho con | Resultado |
|---|---|---|
| `DMK.svg` | Figma | 1 capa, 865 formas |
| `logo.svg` (dumaker-2026) | Figma | 2 capas, 868 formas; avisa de los efectos |
| `logo-lockup.svg` | Illustrator | 2 capas, 869 formas |
| `logo_svg.svg` | Illustrator | 1 capa, 1 forma |
| `ui-interface…svg` | Illustrator | 2 capas, 17 formas |
| `Txt.svg` y `Txt horizontal.svg` (Labyr) | Palabras vectorizadas | 1 capa, 16 y 55 formas |
| `Texto.svg` y `Logo completo.svg` (Centinela) | Palabras vectorizadas | 1 capa, 26 y 27 formas |
| `Colores.svg` (Centinela) | Palabras vectorizadas | 6 capas, 599 formas |
| `kofi-symbol.svg` | Con máscara | 1 capa, 6 formas |
| `source.svg` (cadaver_anima, 3,3 MB) | Ilustración pesada | 36 grupos: aviso, no entra |
| `Diorame Icons.svg` | Con texto sin trazar | 66 grupos: aviso, no entra |

De `source.svg` hice una copia con sus 36 grupos reunidos en 6, para probar una ilustración pesada de verdad: 2.682 formas, 0,8 segundos en entrar y 2,1 MB de dibujo.

**Fabricados por mí** (`tests/fixtures/svg/`), escritos a mano imitando cómo lo hace cada app: `illustrator`, `figma`, `affinity`, `inkscape`, `simbolos`, `trazos`, `reglas`, `texto-sin-trazar` y `hostil`. **No he tenido ningún archivo real de Affinity ni de Inkscape** [POR CONFIRMAR].

## Comprobado

[VERIFICADO, Chromium en el PC de Moisés, en perfiles desechables]

- **Se ve como el original.** `tools/svg-import/fidelity.mjs` compara con lo que pinta Chrome: en los reales no hay ni un bloque de 3 × 3 píxeles distinto, salvo lo que el propio aviso dice que se pierde. Solo cambian píxeles sueltos de los bordes.
- **Deshacer y rehacer,** exactos. **Guardar y reabrir,** idéntico.
- **Goma encima:** corta la forma y no toca la capa de abajo. **Pintar dentro** respeta los huecos.
- **Recolorear:** Pintar dentro y Degradado. El cambio de paleta (Principal y Alt) solo cambia colores que ya sean de la paleta, y los de un SVG casi nunca lo son.
- **Girar y voltear,** Espacio, Cine, Stop Motion, Diorama, Super Riso y modo oscuro, mirados en capturas.
- **Exportar a SVG y volver a importar:** `DMK.svg` y `Txt horizontal.svg` van y vuelven sin un solo bloque distinto, con sus huecos y sin máscaras. Con varias capas hay una pega que ya existía: está en «Apuntado, sin tocar».
- **Archivo malicioso:** con código, imágenes, tipografías y estilos de fuera, enlaces en bucle y trampas de memoria. No ejecuta nada y no hace ni una petición a la red.
- **Lo de siempre, idéntico,** contra la v3.37.1 en la escena de ejemplo: 47 de 47 comparaciones en Cine (lienzo, `.dior`, autoguardado, deshacer, PNG, Diorama), y el SVG exportado, byte a byte.
- **El archivo que usa el Super Riso Lab** (`dior-render.js`) crece 812 bytes por la acción nueva y pinta el dibujo de ejemplo igual, píxel a píxel.
- **Peso:** archivo principal, 697 KB de 750. El lector, 111 KB, se carga solo al abrir un SVG y queda fuera de la copia sin conexión.
- **Repositorio:** tipos y lint limpios, 1.963 pruebas en 110 archivos, guardias del build y 59 de 59 pruebas de uso.

**La dependencia nueva:** `clipper2-ts`, para restar y unir formas. Licencia Boost, tan permisiva como la MIT, sin dependencias, 70 KB y solo dentro del lector. `paper`, que ya estaba en la app, pesa el triple y falla con curvas que se cruzan muchas veces.

## Sin probar

- **iPad y Safari,** nada.
- Archivos reales de Affinity y de Inkscape.
- Abrir en Illustrator el SVG exportado: comprobado solo su contenido.
- La mesa y enviar al móvil con un dibujo importado.
- Fundir con otra capa una capa importada.
- Cuánto tarda el autoguardado con una ilustración de 2 MB.

## Qué mirar en el iPad

Esta rama no está publicada, así que toca cuando se publique.

1. Importa `DMK.svg` y una palabra vectorizada con el botón del panel de capas. **Acércate mucho a una O, una A o una B:** no debe verse ninguna línea fina entre el borde de la letra y su hueco. Es lo más importante.
2. Pon una capa pintada detrás: se ve por los huecos, en Dibujar y en Cine.
3. Gira y estira la palabra, y vuelve a mirar los huecos de cerca.
4. Con una ilustración de muchas formas, mueve la cámara en Cine y dibuja encima: tiene que ir fluido.
5. Super Riso sobre lo importado, en sus tres técnicas.
6. Un toque con dos dedos quita la importación entera.
7. Suelta un SVG desde Archivos en pantalla dividida.

## Apuntado, sin tocar

Las dos primeras ya pasaban. Están en `docs/ux-debt.md`.

- **El SVG exportado no cuadra las capas como se ven.** Dibujar encoge un 1,5 % cada capa que queda detrás y el SVG no lo tiene en cuenta. Medido en la v3.37.1: dos líneas a 111 puntos en pantalla, con cinco capas por medio, salen a 148 en el archivo. Con una capa no pasa. Arreglarlo cambia cómo exportan tus dibujos de ahora, y por eso no lo he hecho.
- **Ctrl+E no hace nada con más de 800 formas.** El aviso de «Escena compleja» solo sale desde el menú Exportar. DMK.svg ya pasa de ahí: expórtalo desde el menú.
- **Cambiar el color de una forma con un toque** sería el complemento natural de esto.
- **Más de 10 grupos:** se podría ofrecer juntarlos, en vez de rechazarlos.
