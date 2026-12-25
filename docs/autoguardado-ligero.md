# Autoguardado sin tirón: la copia de seguridad, por bloques

Publicado en la v3.48.0. 25 dic 2026, rama `autoguardado-ligero`, desde la v3.45.0. Cierra la entrada de `docs/ux-debt.md`. Qué protege la copia de
seguridad y por qué: `docs/guardado-seguro.md`.

**En corto:** el parón de después de cada trazo ya no está. Con 3 000 trazos, de 134 ms a 1; con el procesador a un cuarto, de
706 a 5. La copia llega al disco igual de pronto o antes, y al salir justo tras un trazo se pierde menos que con la v3.45.0. No se
ha cedido nada de seguridad.

## Qué pasaba

IndexedDB copia lo que se le da en el acto y en el hilo principal. La copia de seguridad era un solo registro con el dibujo entero:
un trazo más obligaba a copiarlo todo otra vez.

## Qué se hace ahora

- **Un dibujo cargado va en bloques** de unos 10 000 puntos. Un bloque se guarda una vez y no se vuelve a escribir mientras sus
  formas sigan siendo las mismas. El registro dice qué bloques son y en qué orden, y lleva dentro las últimas formas: tras un
  trazo, eso es todo lo que se escribe.
- **Lo que falta se guarda a ratos**, 6 ms cada vez, cuando no hay gesto ni nada que pintar. A los 1,5 s de siempre se escribe el
  registro, que apenas pesa.
- **Uno ligero (menos de 10 000 puntos, unos 30 trazos) se guarda exactamente como antes**, en el mismo formato.
- Al ocultar, recargar o cerrar no se espera a nada: se escribe en el acto lo que falte, como hasta ahora.

La salida apuntada era «solo las capas que cambian». Los bloques son mejores: con la capa activa cargada, cada trazo la habría
copiado entera.

## Por qué no puede quedar a medias

Los bloques guardados por adelantado no los nombra nadie todavía: la copia sigue siendo la anterior. El registro nuevo, los bloques
que falten, las fotos y el borrado de lo que sobra van en **una sola transacción**: entra todo o no entra nada.

Se apoya en que nada cambia una forma por dentro: un cambio es siempre una forma nueva. Comprobado con todas las acciones de la app
(`tests/shapesInPlace.test.ts`, que se queda) y pasando las pruebas de uso enteras con todas las formas congeladas: ni un fallo.

## Medidas [VERIFICADO, Chromium 153 y WebKit 26.6 de Playwright, versiones alternadas]

`tools/core-check/autosave.mjs`, dibujo de 3 000 trazos (814 000 puntos de contorno). Milisegundos, mediana:

| | Parón: v3.45.0 | Parón: ahora | A salvo: v3.45.0 | A salvo: ahora |
|---|---|---|---|---|
| Un trazo más | 134 | 1 | 1 737 | 1 531 |
| El primero tras abrir | 130 | 7 | 1 728 | 1 528 |
| Mover una capa | 177 | 7 | 1 740 | 1 487 |
| Un trazo más, CPU a un cuarto | 706 | 5 | 2 287 | 1 492 |
| El primero tras abrir, CPU a un cuarto | 713 | 10 | 2 261 | 1 501 |
| Mover una capa, CPU a un cuarto | 656 | 9 | 2 053 | 1 339 |
| Un trazo más, motor de Safari | 219 | 2 | 1 758 | 1 531 |
| El primero tras abrir, motor de Safari | 220 | 9 | 1 733 | 1 638 |
| Mover una capa, motor de Safari | 237 | 7 | 1 767 | 1 807 |

«A salvo»: desde que sueltas el lápiz hasta que la copia con ese cambio está en el disco. En Chromium el fotograma más largo mientras
se guarda es de 16,8 ms, uno normal, en todos los casos; antes, de 100 a 717.

Repetido sobre la mezcla con la v3.46.0, un trazo más: de 127 ms a 1; con la CPU a un cuarto, de 573 a 4; en el motor de Safari, de
209 a 2. Dibujar, mover el lienzo y Cine van igual que en la v3.46.0 (`speed.mjs`), y las 1 858 vistas, gestos y exportaciones de
`same.mjs` salen a 0 px.

## Lo que ha salido mejor que antes

- **Recargar o cerrar justo después de un trazo, en Chrome, con un dibujo cargado.** La v3.45.0 y la v3.46.0 lo pierden a
  menudo: lo que una página escribe al irse, Chrome lo conserva mejor cuanto más pequeño es cada registro. Es una carrera, no un
  límite fijo. A salvo en la v3.46.0, de 6 recargas con cada dibujo: hasta 72 000 puntos, 6; con 108 000, 5; con 180 000, 2; con
  360 000, 1. Con el dibujo de 3 000 trazos, 0 de 18. Con la rama, siempre: 36 de 36 y 20 de 20. Se perdía lo hecho desde la última
  copia, no el dibujo entero. La prueba de la v3.41.0 no lo veía porque usa un dibujo de un trazo.
- **Dibujos descomunales.** Con 12 000 trazos (109 MB) la v3.45.0 no llega a escribir ninguna copia: el registro no cabe en una
  petición de Chrome. Sale el aviso de que el autoguardado no funciona. En bloques se guarda.

## Si hubiera que volver a la versión anterior

- Las copias de la v3.41.0 a la v3.46.0 se recuperan todas con esta.
- Al revés, la versión anterior encuentra solo las de los dibujos ligeros. **Las de dibujos cargados no las ofrece.** Tampoco las
  borra ni las pisa: al publicar otra vez una versión con bloques vuelven a salir, enteras. Van con claves aparte a propósito: con
  las de siempre, la anterior habría tomado las últimas formas por el dibujo entero.
- Los `.dior` no cambian.

[VERIFICADO con la v3.45.0 compilada, en el mismo navegador, ida y vuelta, en Chromium y WebKit.]

## Pruebas

- `e2e/cutSave.spec.ts`: el guardado cortado en **cada** petición a la base de datos, en cinco situaciones (primer trazo, un trazo
  más, capa movida, el trazo que lo pasa a bloques y deshacerlo). Se recupera el dibujo de antes o el de después, entero.
  Chromium y WebKit. Con un guardado en dos pasos, puesto a propósito, falla.
- `e2e/heavyCopy.spec.ts`: irse justo tras un trazo (falla en la v3.45.0), la copia de la versión anterior, dos pestañas con el
  mismo dibujo, bloques sueltos y el almacén borrado con la app abierta.
- `tests/copyBlocks.test.ts`: 2 400 cambios de todo tipo al azar; lo que se lee es siempre el dibujo.
- `tools/core-check/autosave-kill.mjs`: el navegador matado de verdad mientras escribe. Sobre la mezcla: Chromium 12 de 12 y WebKit 8 de 8, enteras.
- Las pruebas de guardar, pestañas y fotos de la v3.41.0, sin tocarlas; y otra vez con una app en la que **todo** dibujo va en
  bloques.

En el CI solo está Chromium: las de WebKit se saltan donde no está instalado (`npx playwright install webkit`).

## Lo que no era

- **«Que guarde un worker».** Pasarle el dibujo ya cuesta la misma copia en el hilo principal.
- **Un registro por forma.** Chrome lo lleva bien; el motor de Safari tarda unos 13 ms en cada registro, y con 3 000 eran 37 s.
- **Esperar a que cada tanda llegue al disco antes de pedir la siguiente.** En el motor de Safari la primera copia tras abrir
  llegaba en 3,1 s, más tarde que antes (1,7). Encadenadas, 1,6.

## Para la auditoría: una prueba que falla a veces [CAUSA SIN CONFIRMAR]

`e2e/ownPaste.spec.ts:82`, línea 99: tras importar una foto se pulsa «Pincel», se dibuja un trazo, y el trazo no está en el dibujo.
Solo con el equipo saturado a propósito (9 navegadores a la vez); con 2, pasa.

| | 1.ª tanda | 2.ª tanda |
|---|---|---|
| v3.46.0 | 3 de 60 | 5 de 60 |
| `nodos-originales` | 7 de 60 | 6 de 60 |
| `autoguardado-ligero` | 10 de 60 | 11 de 60 |

Ya pasaba, pero en esta rama pasa más, y la diferencia no parece azar. **Sospecha:** el trazo empieza antes de que la app haya
cambiado de herramienta, y se pierde. Esta rama empieza a guardar 0,2 s después del último cambio (antes, 1,5), así que con el
equipo ahogado trabaja justo en ese momento y puede alargar la espera. Por ahí empezaría: repetir con `AHEAD_DEBOUNCE_MS` a 1 500.

Otras cuatro pruebas antiguas fallan con esa carga, también en la v3.46.0 (`keep:143`, `drawView:27`, `brushSmoothing:81`).
`svg:79` y `layerTap:139` fallaron una vez aquí; en nueve repeticiones más, ninguna.

**Leído en la auditoría (25 dic 2026), sin medir:** la sospecha no se sostiene en el código. El clic en «Pincel» cambia la
herramienta antes de que el navegador entregue el siguiente toque, y un trazo empezado con el Pincel acaba siempre en el dibujo
(`pointerMoveUpHandlers.ts`). El autoguardado solo lee el estado, así que no puede quitar un trazo. Queda sin saber por qué falla la
prueba: lo primero sería ver qué herramienta está activa al fallar, porque importar la foto elige Mover.

## Queda

- **iPad de verdad** [POR CONFIRMAR].
- En el motor de Safari, cerrar la pestaña en el primer cuarto de segundo tras un trazo con un dibujo cargado puede perder ese
  trazo. Igual que en la v3.45.0. Recargar no.
- Una sola forma enorme (un calco de cien mil puntos) no se puede partir: si te vas de Chrome justo después de crearla, se puede
  perder, como antes. Lo mismo una foto recién metida, que ya pasaba.
