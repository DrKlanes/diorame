# El toque de pincel en Fluido

Rama `nucleo-mejoras`, 25 de diciembre de 2026: Moisés lo da por bueno. «Hoy» es la versión publicada, la v3.41.0.

## Qué pasa hoy

Un toque suelto con Fluido se guarda en el dibujo, pero Chrome y Edge no lo pintan: la app traza una línea de un punto a sí
mismo y esos navegadores no dibujan nada. Lo mismo le pasa a un trazo de Fluido que acaba **justo** donde empezó (la app lo toma
por un toque y desaparece entero), y al punto de Uniforme en pixel art. En el SVG el punto sí sale: pantalla y SVG no coinciden.

## Qué cambia con el arreglo

![Antes y después](media/punto-fluido/antes-y-despues.png)

- El toque se pinta como un punto del grosor de la línea, en pantalla, PNG, GIF y vídeo, igual que ya salía en el SVG.
- El trazo cerrado se pinta entero, con su forma. En el SVG salía como un punto y ahora también sale entero.
- La caja de la capa cuenta el punto: Mover, «Dibujo completo» y el encuadre del Lab lo incluyen. Un dibujo con un punto suelto lejos del
  resto se exporta con un marco algo mayor.
- Doble toque en Cine sobre un punto: ahora encuentra su capa.
- Una capa con puntos los conserva al agrandarla con Mover: desde un 6 % más dejaban de contar como toques (ahora, hasta siete veces).

**En dibujos ya hechos aparecen los puntos que hoy no se ven.** Los que se hicieron queriendo (unos ojos) y los toques sin querer. El
archivo `.dior` no cambia.

## Cómo verlo con tus dibujos

```powershell
npm run dev -- --port 3131 --open /tools/punto-fluido/
```

La página enseña un dibujo de prueba y deja elegir un `.dior`: dice cuántos puntos aparecerían, los rodea y pone el antes y el
después uno al lado del otro. El archivo solo se lee, no sale del equipo.

## Comprobado

- Chromium 153: en un dibujo con un toque de grosor 40, lo único que cambia es un recuadro de 42 × 42 píxeles, el del punto, en Dibujar
  y en Plana. Dos dibujos sin toques (40 y 400 trazos) salen idénticos.
- Contra la v3.41.0, con un dibujo sin toques: 1 854 de 1 858 momentos idénticos (vistas, gestos y exportaciones, `tools/core-check`). Los otros
  cuatro son un toque que se dibuja durante la prueba y ahora se ve.
- `tests/brushTap.test.ts` fija el arreglo.

Sin probar en Safari ni en el iPad: allí el toque quizá ya se veía, y entonces el arreglo no cambia nada.
