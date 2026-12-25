# Suavizado en el Pincel

Rama `suavizado-pincel`, 25 de diciembre de 2026, sobre la v3.44.0. Encargo de Moisés. «Hoy» es la v3.44.0.

## Qué hace

El botón Suavizado de Blob y del borrador está ahora también en el Pincel, uno por modo de línea.

| Modo | De fábrica | Encendido | Apagado |
|---|---|---|---|
| Uniforme | encendido | la línea central de Tinta, con grosor constante | el pulso exacto, como hoy |
| Fluido | encendido | la línea central de Tinta, afinada en las puntas | el pulso exacto, como hoy |
| Tinta | apagado | un extra: curva larga y limpia, con sus gordos y finos | como hoy, a 0 px |

- Cada modo recuerda lo suyo en el navegador. No comparte memoria con Blob ni con el borrador, y no va en el `.dior`.
- **Sin salto al soltar.** Con el botón encendido, el trazo que se ve bajo el lápiz se construye con el mismo código que lo guarda.
- **Las esquinas siguen siendo esquinas** y los extremos caen donde los puso la mano. Un punto, un trazo de menos de cuatro muestras o
  más corto que su grosor no cambian.
- **La fuerza del extra se mide en píxeles de pantalla**: la mano tiembla igual a cualquier zoom.
- **Solo afecta a trazos nuevos.** Un dibujo guardado se ve igual, también al cambiar el grosor o el modo de su capa.

## La página para probarlo

```powershell
npm run dev -- --host --port 4180 --strictPort --open /tools/suavizado/
```

Se lanza desde esta carpeta y abre la página en el ordenador. En el iPad, con la misma wifi: la dirección que el comando enseña como
`Network`, con `tools/suavizado/` detrás.

- Uniforme, Fluido, Tinta y Blob, con y sin suavizado, y las tres fuerzas del extra de Tinta.
- **Cambiar también lo dibujado:** al cambiar el botón o la fuerza, lo hecho con esa herramienta se rehace. Así se compara el mismo gesto.
  En la app no pasa: allí solo cambian los trazos nuevos.
- **Ver mi pulso** pone encima, en rojo, lo que hizo la mano.
- El trazo lo hace y lo pinta el código de la app. La página arranca con el extra de Tinta y el de Blob encendidos, para verlos; en la app
  vienen apagados.

## Decisiones que tomé solo

Todas son reversibles. Las cinco primeras se notan al dibujar.

1. **Tinta con el extra pierde la ondulación.** La ondulación mueve la línea a los lados y tapaba la curva limpia. Los gordos y finos se
   quedan. «Tinta viva» ya hace lo mismo.
2. **Fluido encendido se afina ya mientras se dibuja.** Hoy enseña una línea de grosor constante y se afina al soltar: eso es un salto.
   Apagado sigue como hoy.
3. **Tinta encendida enseña sus gordos y finos mientras se dibuja**, por lo mismo. Apagada sigue como hoy.
4. **Los últimos píxeles tras el lápiz se asientan.** El extra necesita ver un poco de lo que viene: la cola se mueve hasta unos 2 px
   mientras sigues. La punta va siempre con el lápiz.
5. **QuickShape manda.** Una forma reconocida ya es limpia y no se suaviza. El trazo a mano que vuelve al deshacerla, sí.
6. **La barra mide lo mismo que hoy.** El botón nuevo la ensanchaba 15 px y en un iPad en vertical quedaba bajo la paleta: el modo de
   línea va ahora sin separador delante.

## Cómo está hecho

- `utils/strokeSmoothing.ts` decide la línea. La usan el bucle de pintado y el momento de soltar.
- Uniforme y Fluido: `inkCentreLine`, sacada tal cual de `generateInkStroke`. El suavizado protegido de Tinta no cambia.
- Tinta: `utils/longCurve.ts`. Una curva que evita los cambios bruscos de curvatura, así que los círculos siguen redondos. Las esquinas se
  detectan por su tamaño en pantalla y la curva no las cruza.
- La línea suavizada se guarda en `originalPoints`, el campo de siempre. El único campo nuevo es `inkWobble`, opcional.
- **En una versión anterior** el dibujo se abre y se ve igual. Si allí se cambia el grosor de una capa con Tinta suavizada, esos trazos
  recuperan la ondulación.

Las tres fuerzas están en `constants/brushSmoothing.ts` (`INK_EXTRA_PX`): suave 10, media 18, fuerte 28 px. La rama usa la media.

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

En Chromium, sobre la v3.44.0. «Momentos» son vistas, gestos evento a evento y exportaciones (`tools/core-check`).

- [VERIFICADO] **Con el botón apagado, 0 px de diferencia** en los tres modos, con ratón, dedo, Pencil con presión simulado, pellizco,
  zoom y simetría, y en todas las exportaciones: 1 858 de 1 858 momentos idénticos antes de tocar Blob. Con el arreglo de Blob solo
  cambian los del dibujo que lleva un Blob con Suavizado, desde que se suelta.
- [VERIFICADO] **Sin salto al soltar:** el lienzo de justo antes y el de después son iguales, en los tres modos y con simetría. También en
  el WebKit de Playwright, en la página de prueba.
- [VERIFICADO] Los dibujos guardados se abren igual, y cambiar su grosor o su modo da lo mismo que antes.
- [VERIFICADO] **Dibujar cuesta lo mismo** con lo que viene de fábrica. Con el extra de Tinta, algo más, siempre a 60 fotogramas por segundo:

| Trazo sobre un dibujo de 400 | Antes | Ahora |
|---|---|---|
| De fábrica | 0,61 ms por fotograma | 0,63 ms |
| Tinta con el extra | 0,62 ms | 0,94 ms |
| Tinta con el extra, 6 segundos sin levantar, CPU frenada 4 veces | 2,2 ms | 5,5 ms |

- [VERIFICADO] Batería completa: 2 355 pruebas, tipos, lint y build, sin avisos. De extremo a extremo, 154 de 155 en la pasada completa. La
  que falló (`update.spec.ts`, segunda visita) no llegó a conectar con su propio servidor, antes de abrir la app y con el equipo cargado
  con otra prueba. Repetida sola pasa 6 de 6.

## Queda por probar en el iPad

- [POR CONFIRMAR] El tacto con el Pencil de verdad, y qué fuerza de Tinta te gusta. Es lo que decide la página.
- [POR CONFIRMAR] Que la línea no se note detrás del lápiz con el extra encendido, también en un trazo largo y con un dibujo cargado.
- [POR CONFIRMAR] El botón en la barra, en vertical y en horizontal. Medido en Chromium a esos tamaños, no visto en Safari.

## Límites conocidos

- La línea puede ir hasta 3 unidades por detrás del lápiz, como hoy: el lienzo solo anota una muestra cada 3. No lo he tocado.
- En estrellas muy pequeñas y temblorosas el extra puede redondear alguna esquina interior [medido con trazos simulados: entre 11 y 18 de
  unas 7 000 esquinas].
- Blob con Suavizado sigue enseñando la mano mientras dibujas y se suaviza al soltar, como hoy.
- Por la wifi se abre esta página, no la app entera: a una dirección sin https el navegador no le da `crypto.randomUUID` y la app no arranca
  [VERIFICADO en Chromium]. Ya pasaba antes. La página la suple. En diorame.dumaker.com no pasa.
