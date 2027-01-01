# Suavizado en el Pincel

Publicado en la v3.46.0. Rama `suavizado-pincel`, 25 de diciembre de 2026, hecha sobre la v3.44.0. Encargo de Moisés, en tres vueltas: la segunda y la tercera recogen lo
que vio al probar la anterior. «Hoy» es la v3.44.0.

## Qué hace

| Modo | Su trazo normal | Con Suavizado |
|---|---|---|
| Uniforme | la línea central de Tinta (suavizado ligero), con grosor constante | curva larga y limpia |
| Fluido | la línea central de Tinta, afinada en las puntas | curva larga y limpia, afinada en las puntas |
| Tinta | el de hoy, irregular | curva larga, con el mismo acabado irregular |
| **Tinta limpia** (nuevo) | gordos y finos de Tinta, con el borde limpio | lo mismo, sobre una curva larga |

- **El botón Suavizado viene apagado en todos los modos.** Cada uno recuerda lo suyo en el navegador. No comparte memoria con Blob ni con
  el borrador, y no va en el `.dior`.
- **Suavizado cambia la línea, no el acabado.** Su fuerza se mide en píxeles de pantalla: la mano tiembla igual a cualquier zoom.
- **La fuerza depende del equipo**, elegida por Moisés. En el ordenador, media en todos los modos. En iPad y tableta, suave en Uniforme,
  Fluido y Tinta limpia, y media en Tinta.
- **Lo que ves bajo el lápiz es lo que queda**, en los cuatro modos, con el botón encendido o apagado. Fluido se afina y Tinta enseña su
  trazo irregular mientras dibujas.
- **Las esquinas siguen siendo esquinas** y los extremos caen donde los puso la mano. Un punto o un trazo muy corto no cambian.
- **Los dibujos guardados se ven igual**, también al cambiar después el grosor o pasar de Uniforme a Fluido o a Tinta.

## La página para probarlo

```powershell
npm run dev -- --host --port 4180 --strictPort --open /tools/suavizado/
```

Se lanza desde esta carpeta y abre la página en el ordenador. En el iPad, con la misma wifi: la dirección que el comando enseña como
`Network`, con `tools/suavizado/` detrás.

- Uniforme, Fluido, Tinta, Tinta limpia y Blob, con y sin Suavizado, y tres fuerzas. Al elegir un modo se pone la que usa la app en ese
  equipo.
- **Cambiar también lo dibujado:** al cambiar el botón o la fuerza, lo hecho con esa herramienta se rehace. Así se compara el mismo gesto.
  En la app, desde la v3.78.0 y con la interfaz nueva, también (`docs/trazo-vivo.md`); con la de siempre, solo cambian los
  trazos nuevos.
- **Ver mi pulso** pone encima, en rojo, lo que hizo la mano.
- **Abajo a la izquierda, lo que ha costado el último trazo:** segundos, puntos, fotogramas por segundo, el fotograma más lento y el
  trabajo de cada uno. Con `?entero` detrás de la dirección se pinta como antes del arreglo del trazo largo, para comparar.
- El trazo lo hace y lo pinta el código de la app. Solo Blob arranca con Suavizado, para ver la costura; en la app viene apagado.

## Decidido por Moisés (25 dic 2026)

- El botón Suavizado viene apagado en todos los modos.
- La fuerza va por equipo y por modo:

| | Uniforme | Fluido | Tinta | Tinta limpia |
|---|---|---|---|---|
| Ordenador | media | media | media | media |
| iPad y tableta | suave | suave | media | suave |

- El suavizado ligero es el trazo normal de Uniforme y Fluido.
- **«Tinta limpia» se queda**, como cuarto modo y con ese nombre.

## Decisiones que tomé solo

Todas son reversibles.

1. **El sitio de Tinta limpia en el botón:** justo después de Tinta. En inglés se llama «Clean ink».
2. **Una versión anterior abre un trazo de Tinta limpia como Tinta**, con el dibujo intacto. Solo si allí se le cambia el grosor o el modo
   vuelve al borde irregular.
3. **El reparto de gordos y finos se decide al empezar el trazo** (con sus dos primeras muestras). Es lo que permite enseñarlo en directo
   sin que baile. El mismo gesto, por tanto, sale con otro reparto que en la v3.44.0; el estilo es el mismo.
4. **Los últimos píxeles tras el lápiz se asientan.** Con Suavizado la línea necesita ver un poco de lo que viene: la cola se mueve hasta
   unos 2 px mientras sigues. La punta va siempre con el lápiz.
5. **QuickShape manda.** De una forma reconocida, que ya es limpia, Suavizado solo redondea las esquinas (v3.88.0, interfaz nueva; en la de hoy, se
   queda como está: `docs/trazo-vivo.md`). El trazo a mano que vuelve al deshacerla se suaviza como cualquiera.
6. **Qué cuenta como tableta:** iPad, Android y cualquier aparato que solo se maneje con el dedo. Un ordenador con pantalla táctil o con
   tableta gráfica es un ordenador. Es la misma regla que ya usaba la app para el tamaño máximo de archivo (`utils/isTablet.ts`).
7. **La barra mide lo mismo que hoy.** El botón nuevo la ensanchaba 15 px y en un iPad en vertical quedaba bajo la paleta: el modo de
   línea va ahora sin separador delante.

## Cómo está hecho

- `utils/strokeSmoothing.ts` decide la línea. La usan el bucle de pintado y el momento de soltar: por eso no hay salto.
- La línea ligera es `inkCentreLine`, sacada tal cual de `generateInkStroke`. El suavizado protegido de Tinta no cambia.
- La del botón es `utils/longCurve.ts`: evita los cambios bruscos de curvatura, así que los círculos siguen redondos. Las esquinas se
  detectan por su tamaño en pantalla y la curva no las cruza.
- Tinta limpia es `utils/cleanInk.ts`: el reparto de gordos y finos de Tinta sobre su línea central, sin ondulación, con las esquinas
  redondeadas por fuera.
- La línea se guarda en `originalPoints`, el campo de siempre. El único campo nuevo es `inkClean`, opcional. Desde la v3.78.0, con la interfaz
  nueva, también la mano (`hand`).
- Las tres fuerzas están en `constants/brushSmoothing.ts` (`SMOOTHING_PX`): suave 10, media 18, fuerte 28 px. Al lado, `SMOOTHING` dice cuál
  usa cada modo en cada equipo.

## El trazo largo y rápido

**Lo que vio Moisés en el iPad:** tras unos 4 segundos sin levantar el lápiz, la línea se quedaba atrás y se simplificaba, hasta hacer un
círculo con tres vértices. Pasaba en todos los modos con Suavizado y, algo más tarde, en Tinta sin él.

**La causa, dos cosas encadenadas:**

1. En cada fotograma se rehacía y se repintaba el trazo entero. Cuanto más largo, más lento el fotograma. Suavizado sumaba el doble o más
   de cálculo, por eso llegaba antes.
2. El navegador entrega un punto del lápiz por fotograma. Si el fotograma tarda, llegan menos puntos y el círculo pierde vértices.

**El arreglo:**

- **Lo asentado se queda en una imagen y en cada fotograma solo se hace y se pinta la punta** (`canvas/growingStroke.ts`). El trazo cuesta
  lo mismo a los 20 segundos que a los 2. Vale para los cuatro modos, con y sin Suavizado.
- **Fluido es distinto:** reparte el grosor a lo largo de todo el trazo, así que todo cambia mientras crece. La imagen guarda solo la parte
  que ya casi no cambia y se renueva cada pocos fotogramas, antes de separarse 0,2 px de su grosor. Si el lápiz se para un instante, queda
  exacta. Su coste sí crece, pero poco.
- **Si aun así un fotograma tarda, se recuperan los puntos que el lápiz dejó por el camino** (`canvas/penSamples.ts`). Con un trazo fluido no
  añade nada: las muestras son las de siempre.

Medido en el WebKit de Playwright, a tamaño de iPad Pro. Milisegundos por fotograma, antes → ahora:

| Trazo sin levantar | 2 s | 5 s | 8 s | 20 s |
|---|---|---|---|---|
| Uniforme con Suavizado | 3,5 → 1,8 | 6,0 → 1,8 | 7,9 → 1,7 | 13,4 → 1,9 |
| Fluido con Suavizado | 2,1 → 1,8 | 3,7 → 5,0 | 5,5 → 5,1 | 11,4 → 6,7 |
| Tinta con Suavizado | 2,4 → 1,9 | 4,6 → 1,8 | 6,6 → 1,7 | 14,0 → 2,0 |
| Tinta | 2,4 → 1,6 | 4,6 → 1,6 | 6,3 → 1,6 | 11,8 → 1,6 |
| Tinta limpia con Suavizado | 2,9 → 1,7 | 4,5 → 1,7 | 6,4 → 1,6 | 16,1 → 1,8 |

**En el iPad de Moisés, con la página: va fluido** (25 dic 2026) [VERIFICADO por él]. Allí los números serán otros; lo que importa es que
dejan de crecer. En el mismo WebKit, 8 segundos de trazo con Suavizado en la página: de 42–48 a 62–70 fotogramas por segundo.

Y los puntos recuperados, en la app completa con cada fotograma frenado 260 ms: un círculo a mano salía con tres vértices, como lo contó
Moisés, y ahora sale redondo.

**Para no repetir el camino:**

- El atasco no se reproduce en el ordenador de Moisés, ni frenando la CPU cuatro veces: su gráfica pinta el trazo entero de sobra.
- Retocar una imagen y copiarla acto seguido cuesta en WebKit unas diez veces más que copiar una quieta (15 ms frente a 1,5). Una imagen
  que se retoca en cada fotograma sale más cara que pintarlo todo. Por eso la punta es larga y la imagen se toca de tarde en tarde.
- Copiar solo la zona del trazo, en vez del lienzo entero, cuesta más, no menos.
- El WebKit de Windows no sirve para medir la app entera: sin gráfica va a 13 fotogramas por segundo haga lo que haga el trazo.
- Los puntos recuperados solo existen con https: en esta página, abierta por la wifi, Safari no los da. En la app publicada, sí.

## La costura de Blob

Blob con Suavizado dejaba un pico donde se cierra la forma. La causa era la que apuntabas: `commitStroke.ts` suavizaba el contorno como una
línea abierta, con los dos extremos clavados.

Ahora (`utils/closedSmoothing.ts`) primero se juntan los extremos y después se suaviza la forma entera, cerrada:

- Lo que la mano se pasa de su principio se descarta (como mucho el 25 % del contorno y 40 px de pantalla, y solo en proporción a lo
  separados que quedan los dos extremos: si cierras bien no se recorta nada).
- Si la vuelta acaba al lado de donde empezó, ese escalón se reparte a los dos lados de la costura y no deja bulto.
- Un hueco pequeño sigue la curva. Uno grande, como el de una media luna, se cierra recto, con sus dos esquinas redondeadas.
- Si empezaste en una esquina, la esquina se queda, tan redonda como las demás.
- Lejos de la costura, el contorno tiene los mismos puntos que hoy. Sin Suavizado, todo igual que hoy.

Cuánto gira el contorno en 10 px, en 864 formas redondas simuladas (medianas por grupo):

| Tamaño | Cómo acaba la mano | Costura hoy | Costura ahora | Resto del contorno |
|---|---|---|---|---|
| Radio de 45 a 300 px | se pasa o cruza su principio | 151–176° | 2–13° | 3–9° |
| Radio de 45 a 300 px | se queda corta o cierra justa | 12–25° | 3–10° | 3–9° |
| Radio de 18 px | todas | 40–172° | 23–48° | 22–23° |

En las de 18 px solo queda algo más picuda si la mano se pasa más de un cuarto de vuelta. Medí también 3 780 estrellas, gotas y cuadrados
empezados en una punta, de 15 a 200 px y a tres zooms: la punta donde se empieza se conserva como las demás.

El borrador tiene el mismo pico por la misma causa. No lo he tocado: su lógica está protegida y no estaba en el encargo.

## Comprobado

En Chromium, contra la v3.44.0, salvo donde se dice otra cosa.

- [VERIFICADO] **Los tres modos de siempre pintan igual los dibujos guardados.** 30 dibujos: trazos de los tres modos con seis grosores y
  simetría, Tintas antiguas, la escena de ejemplo y un archivo de una versión vieja. Abiertos y después cambiados de grosor, de modo, de
  tamaño, volteados y deshechos: 888 780 formas comparadas, ninguna distinta. Al revés, 128 trazos nuevos abiertos en la v3.44.0
  conservan su contorno.
- [VERIFICADO] **Nada cambia fuera del trazo nuevo** (`tools/core-check/same.mjs`): Dibujar, Cine con sus efectos y todas las
  exportaciones, a 0 px. En 1 675 momentos de gestos (ratón, dedo, Pencil simulado, pellizco, dos dedos, cancelar, deshacer) solo cambia
  la imagen del trazo; herramienta, capas, historial y zoom responden igual.
- [VERIFICADO] **Sin salto al soltar:** el lienzo de justo antes y el de después son iguales, en los cuatro modos, con y sin Suavizado y
  con simetría. En la página de prueba, también en el WebKit de Playwright.
- [VERIFICADO] **Lo ya dibujado no baila:** a más de 60 px del lápiz el contorno se mueve como mucho 0,4 px; junto a él, hasta 2,3 px.
- [VERIFICADO] **Dibujar va a 60 fotogramas por segundo y con el mismo retardo** en un trazo normal, sobre un dibujo de 400 trazos (medido en
  la segunda vuelta): de 0,59 a 0,66 ms por fotograma el de fábrica, y 0,81 Tinta con Suavizado. El trazo largo, en su apartado.
- [VERIFICADO] **El trazo largo pintado por tramos es el que queda al soltar**, en los cuatro modos, con simetría, detrás, dentro y en capas con
  degradado, en Chromium y WebKit. Al soltar un trazo de 5 s en la app cambian de forma apreciable entre 5 y 160 píxeles sueltos del borde, de
  unos 80 000. Si se suelta en plena carrera, en Fluido son más: hasta 0,2 px de grosor.
- [VERIFICADO] **El arreglo no cambia el trazo que se guarda.** Sin Suavizado es el mismo, salvo redondeos del ordenador en Fluido (0,0000000000001).
  Con Suavizado, el 99 % de los trazos simulados queda a menos de 0,6 px del de la vuelta anterior, que ya variaba eso mismo al empezar
  el gesto un poco antes. El peor de 576, una estrella con trazo muy grueso, se aparta 7 px; la vuelta anterior ya bailaba 6 en ese caso.
- [VERIFICADO] Batería completa: 2 434 pruebas, tipos, lint y build sin avisos; 164 de 164 de extremo a extremo.

**Al mezclarlo con la v3.45.0** (otra sesión, en Chromium, sin GPU):

- [VERIFICADO] `same.mjs`: Dibujar, Cine y exportaciones, a 0 px contra la v3.45.0. Los 1 675 momentos de gestos, a 0 px contra la rama.
- [VERIFICADO] Un archivo con «Tinta limpia» abre en la v3.45.0 como Tinta y con el mismo contorno. Acoplar, deshacer, rehacer, copiar y pegar, y el
  SVG conservan el modo.
- [VERIFICADO] Un trazo largo interrumpido no deja restos en ningún modo: un segundo dedo, salir de la app, o el pintado parado más de 4 s.

## En el iPad: probado y por probar

- [VERIFICADO por Moisés, en la página] El trazo largo y rápido que se atascaba va fluido.
- [POR CONFIRMAR] El tacto con el Pencil de verdad, con las fuerzas de tableta.
- [POR CONFIRMAR] Lo mismo en la app, con un dibujo cargado: la página solo tiene el trazo, y en la app se pintan además las capas.
- [POR CONFIRMAR] El botón en la barra, en vertical y en horizontal. Medido en Chromium a esos tamaños, no visto en Safari.

## Límites conocidos

- La línea puede ir hasta 3 unidades por detrás del lápiz, como hoy: el lienzo solo anota una muestra cada 3. No lo he tocado.
- Un trazo largo con simetría en una capa con degradado se sigue pintando entero en cada fotograma: cada mitad lleva su propio degradado.
- En estrellas muy pequeñas y temblorosas Suavizado puede redondear alguna esquina interior [medido con trazos simulados: entre 11 y 18 de
  unas 7 000 esquinas].
- Tinta limpia muy gruesa, en un bucle muy cerrado, puede dejar un punto sin tinta [un caso en 1 560 trazos simulados].
- Blob con Suavizado sigue enseñando la mano mientras dibujas y se suaviza al soltar, como hoy.
- Por la wifi se abre esta página, no la app entera: a una dirección sin https el navegador no le da `crypto.randomUUID` y la app no arranca
  [VERIFICADO en Chromium]. Ya pasaba antes. La página la suple. En diorame.dumaker.com no pasa.
