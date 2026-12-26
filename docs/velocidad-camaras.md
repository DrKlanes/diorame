# Velocidad de las cámaras de Cine, hasta 3

Encargo de Moisés, 26 dic 2026. Rama `viaje-narrativa`. Publicado en la v3.50.0.

## 1. Qué hace

El deslizador va de 0,1 a 3 en todas las cámaras (`utils/cameraSpeed.ts`). El 1 sigue siendo el valor de fábrica.

- **Volver al 1 con el dedo:** está en el centro, con una marca, y ocupa la cuarta parte del recorrido (20 de 80 px). Vale tocar cerca del centro o arrastrar hasta allí.
- **Pasos:** de 0,1 en 0,1 hasta 1, como siempre, y de 0,2 en 0,2 hasta 3. Con pasos de 0,1 también arriba, a cada valor le tocaban 1,5 px.
- **Teclado:** cada flecha pasa a la velocidad siguiente, sin quedarse en el 1.
- **Libre y Plana** no usan la velocidad, como antes.

## 2. Qué no cambia y qué no salta

- **Hasta 1, idéntico** [VERIFICADO]: 33 partes de `core-check/same.mjs --strokes` a 0 píxeles contra la versión anterior.
- **Cambiarla en marcha no da saltos.** La velocidad multiplica el paso del reloj, así que la cámara sigue desde donde está. Adelante, Espiral, Pulso y Giro la usaban además como distancia fija de la cámara: de 1 a 3 habrían dado un tirón. Por encima de 1 esa distancia ya no crece (`spd`, `cinematicCamera.ts`).
- **«Recorrido»** dura según la velocidad nueva: 2,2 s por parada a velocidad 3.
- **Barrido del DoF:** en un «Recorrido» rápido puede bajar de 1,5 s por capa (1,23 s con diez capas a 3) para cerrar el bucle. El deslizador del Barrido no cambia.
- **Guardar, abrir, recuperar y el visor** [VERIFICADO, `e2e/cameraSpeed.spec.ts`]. El formato no cambia: una versión anterior abre el dibujo y también lo mueve a esa velocidad. El visor se mueve a su manera y enseña la misma imagen con cualquier velocidad.
- **Fluidez** [VERIFICADO, Chrome con la CPU frenada ×4]: 60 fotogramas por segundo a 1 y a 3, con baches sueltos en las dos.

## 3. Cada cámara a 3

Medido en vídeos reales de 5 s de la escena de ejemplo (flujo óptico). «Barrido de imagen» es el ancho de pantalla que recorre el dibujo cada segundo, en el peor momento.

| Cámara | A 1 | A 3 | Veredicto a 3 | Tope propuesto |
|---|---|---|---|---|
| **Pulso** | vibra 0,8 veces/s | 2,3 veces/s | **tiembla** | 1,6 |
| **Espiral** | 15 % de ancho/s | 44 % | **marea**: no para de girar | 1,6 |
| **Giro** | inclina 14°/s | 42°/s | **marea**: vuelca el horizonte | 1,6 |
| **Zoom** | tamaño 10 %/s | 57 %/s | **marea**, y con Niebla parpadea a blanco cada 5 s | 1,6 |
| **Yoyó** | tamaño 15 %/s | 45 %/s | fuerte, con vaivén lateral | 2 |
| Narrativa | 3 % de ancho/s | 19 % | rápida entre capas, bien | ninguno |
| Grúa | 7 % | 21 % | bien | ninguno |
| Travelling | 6 % | 15 % | bien | ninguno |
| Adelante | 4 % | 12 % | bien | ninguno |
| Arco | 3 % | 6 % | bien | ninguno |

Con esos topes: Pulso 1,2 veces/s, Espiral 24 % de ancho/s, Giro 22°/s, Zoom 16 %/s y Yoyó 30 %/s.

**Los topes no están puestos.** Son una propuesta: decide el ojo de Moisés. Marear y temblar son un juicio mío sobre números y fotogramas, no una prueba con personas.

## 4. La barra de Cine, en su propio archivo

El archivo principal del build estaba a 0,5 KB de su tope de 750 KB y este cambio lo pasaba. La barra de cámaras solo se ve en Cine, así que ahora se carga aparte, como el panel de FX (`lazyPanel`, `BottomBar.tsx`): queda en ~746 KB.

## 5. Por probar [POR CONFIRMAR]

- El dedo en el iPad: volver al 1, y si la mitad de la izquierda (0,1 a 0,9) se queda corta de precisión: antes ocupaba todo el deslizador.
- El ojo de Moisés en las cinco cámaras de la tabla.
- «Recorrido» a 3 en Estándar: en el MP4 el papel llega un poco más liso al último fotograma que al primero (diferencia media 0,9 de 255, los vecinos 0,15). Los fotogramas que entran en el codificador sí cierran (0,048 frente a 0,047). A velocidad 1 no pasa.
