# Suavizado en el Pincel

Rama `suavizado-pincel`, 25 de diciembre de 2026, sobre la v3.44.0. Encargo de Moisés, en dos vueltas: la segunda recoge lo que vio al
probar la primera. «Hoy» es la v3.44.0.

## Qué hace

| Modo | Su trazo normal | Con Suavizado |
|---|---|---|
| Uniforme | la línea central de Tinta (suavizado ligero), con grosor constante | curva larga y limpia |
| Fluido | la línea central de Tinta, afinada en las puntas | curva larga y limpia, afinada en las puntas |
| Tinta | el de hoy, irregular | curva larga, con el mismo acabado irregular |
| **Tinta limpia** (nuevo) | gordos y finos de Tinta, con el borde limpio | lo mismo, sobre una curva larga |

- **El botón Suavizado viene apagado en todos los modos.** Cada uno recuerda lo suyo en el navegador. No comparte memoria con Blob ni con
  el borrador, y no va en el `.dior`.
- **Suavizado cambia la línea, no el acabado.** La fuerza es la media, elegida por Moisés. Se mide en píxeles de pantalla: la mano tiembla
  igual a cualquier zoom.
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

- Uniforme, Fluido, Tinta, Tinta limpia y Blob, con y sin Suavizado, y tres fuerzas. La app usa la media.
- **Cambiar también lo dibujado:** al cambiar el botón o la fuerza, lo hecho con esa herramienta se rehace. Así se compara el mismo gesto.
  En la app no pasa: allí solo cambian los trazos nuevos.
- **Ver mi pulso** pone encima, en rojo, lo que hizo la mano.
- El trazo lo hace y lo pinta el código de la app. Solo Blob arranca con Suavizado, para ver la costura; en la app viene apagado.

## Decidido por Moisés (25 dic 2026)

- La fuerza de Suavizado es la media, y el botón viene apagado en todos los modos.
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
5. **QuickShape manda.** Una forma reconocida ya es limpia y no se suaviza. El trazo a mano que vuelve al deshacerla, sí.
6. **La barra mide lo mismo que hoy.** El botón nuevo la ensanchaba 15 px y en un iPad en vertical quedaba bajo la paleta: el modo de
   línea va ahora sin separador delante.

## Cómo está hecho

- `utils/strokeSmoothing.ts` decide la línea. La usan el bucle de pintado y el momento de soltar: por eso no hay salto.
- La línea ligera es `inkCentreLine`, sacada tal cual de `generateInkStroke`. El suavizado protegido de Tinta no cambia.
- La del botón es `utils/longCurve.ts`: evita los cambios bruscos de curvatura, así que los círculos siguen redondos. Las esquinas se
  detectan por su tamaño en pantalla y la curva no las cruza.
- Tinta limpia es `utils/cleanInk.ts`: el reparto de gordos y finos de Tinta sobre su línea central, sin ondulación, con las esquinas
  redondeadas por fuera.
- La línea se guarda en `originalPoints`, el campo de siempre. El único campo nuevo es `inkClean`, opcional.
- Las tres fuerzas están en `constants/brushSmoothing.ts` (`SMOOTHING_PX`): suave 10, media 18, fuerte 28 px.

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
- [VERIFICADO] **Dibujar va a 60 fotogramas por segundo y con el mismo retardo.** Cuesta algo más porque ahora se construye el trazo de
  verdad en cada fotograma. Milisegundos por fotograma sobre un dibujo de 400 trazos:

| Trazo | Normal: antes | Normal: ahora | 6 s sin levantar, CPU frenada 4 veces: antes | Ahora |
|---|---|---|---|---|
| El de fábrica | 0,59 | 0,66 | 2,7 | 3,6 |
| Tinta | 0,58 | 0,61 | 2,3 | 3,2 |
| Tinta con Suavizado | 0,59 | 0,81 | 2,2 | 5,7 |

- [VERIFICADO] Batería completa: 2 403 pruebas, tipos, lint y build sin avisos; 162 de 162 de extremo a extremo.

## Queda por probar en el iPad

- [POR CONFIRMAR] El tacto con el Pencil de verdad: que Suavizado se note lo justo en Uniforme y Fluido, y Tinta limpia.
- [POR CONFIRMAR] Que la línea no se note detrás del lápiz con Suavizado, también en un trazo largo y con un dibujo cargado.
- [POR CONFIRMAR] El botón en la barra, en vertical y en horizontal. Medido en Chromium a esos tamaños, no visto en Safari.

## Límites conocidos

- La línea puede ir hasta 3 unidades por detrás del lápiz, como hoy: el lienzo solo anota una muestra cada 3. No lo he tocado.
- En estrellas muy pequeñas y temblorosas Suavizado puede redondear alguna esquina interior [medido con trazos simulados: entre 11 y 18 de
  unas 7 000 esquinas].
- Tinta limpia muy gruesa, en un bucle muy cerrado, puede dejar un punto sin tinta [un caso en 1 560 trazos simulados].
- Blob con Suavizado sigue enseñando la mano mientras dibujas y se suaviza al soltar, como hoy.
- Por la wifi se abre esta página, no la app entera: a una dirección sin https el navegador no le da `crypto.randomUUID` y la app no arranca
  [VERIFICADO en Chromium]. Ya pasaba antes. La página la suple. En diorame.dumaker.com no pasa.
