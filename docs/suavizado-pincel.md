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

## Límites conocidos

- La línea puede ir hasta 3 unidades por detrás del lápiz, como hoy: el lienzo solo anota una muestra cada 3. No lo he tocado.
- En estrellas muy pequeñas y temblorosas el extra puede redondear alguna esquina interior [medido con trazos simulados: entre 11 y 18 de
  unas 7 000 esquinas].
