# «Solo esta capa», v4.1.0

Rama `solo-capa`, sale de `main` en la v4.0.1. Sin fusionar y sin PR. Este informe va en su propia rama, `informe-solo-capa`.

## Qué hace

- Un botón al lado del ojo, en las opciones de la capa de Dibujar. Encendido, en el lienzo solo se ve la capa elegida, y sigue a la que se elija o se cree.
- Encendido lleva la mancha de tinta de estado. Las demás hojas de la tira se atenúan; sus ojos siguen igual.
- Atajo: `S`. Estaba libre.
- Pictograma nuevo, `solo`: una hoja en tinta y el canto de las otras dos.
- Se apaga solo al pasar a Cine, al encender «Todas las capas» y al abrir o empezar otro dibujo. En animación el botón no está.
- En la ayuda tiene su ficha, y sale en la miniatura de «Capas».

El estado es `isLayerSolo`, aparte de `hiddenLayers` (`src/state/soloLayer.ts`). Las imágenes guardadas de las capas se enteran solas: se comparan con todo el estado y trabajan con la lista de capas ya filtrada.

## Decisiones que no estaban en el encargo

1. **Los demás botones de la lengüeta están 38 px más a la izquierda que en la v4.0.1.** El nuevo va pegado al ojo, y la lengüeta crece hacia el lado contrario.
2. **Con «Solo» encendido y las opciones abiertas**, al cambiar de capa con `[` y `]` o al crear una, las opciones se quedan donde salieron. Al tocar otra hoja se cierran, como siempre.
3. **También se apaga al entrar en una animación**, y al volver sigue apagado.
4. **Cambiar una tinta «en las demás capas»** solo toca lo que se ve. Es la misma regla que tocar y el cuentagotas.
5. **No está en la vista ampliada**: ahí se ordena la profundidad del dibujo entero.
6. **El recorrido de la ayuda lo apaga** mientras dura y lo devuelve al salir. Si no, su capa de ejemplo saldría sobre un lienzo vacío.
7. **El nombre emergente de la lengüeta acaba antes de los ojos**: centrado sobre el botón nuevo, tapaba el ojo de la hoja de arriba.
8. **La hoja maciza del pictograma es una excepción** a la norma «solo los trazos del Pincel van rellenos». Está apuntada en `docs/pictogramas.md`.

## Los lectores de `hiddenLayers`, uno a uno

### Lo atienden

| Dónde | Qué hace con «Solo» |
|---|---|
| `canvas/frameView.ts` (`frameLayers`) | el lienzo en vivo de Dibujar pinta solo la capa elegida. Con su ojo cerrado, tampoco esa. Nunca en una exportación |
| `canvas/layerTap.ts` | tocar para elegir capa solo responde a la visible |
| `newui/eyedropper/inkUnder.ts` | el cuentagotas solo coge de la visible |
| `newui/recolor/offer.ts`, `inkMap.ts`, `EveryLayer.tsx` | la oferta de cambiar esa tinta en las demás capas cuenta solo lo que se ve |
| `state/palette.ts` (`changeInk`) | y solo cambia eso |
| `newui/layers/Layers.tsx` | solo para atenuar las hojas, no los ojos |

### No lo atienden: lo que sale

| Dónde | Por qué |
|---|---|
| `renderPipeline.ts`, `useExportFlow`, `DrawCaptureSection`, `drawingBounds`, `layersZip` | imagen, dibujo completo, capas en ZIP y SVG: el dibujo entero |
| `copyLayer` | copia la capa elegida o las visibles por su ojo |
| `TimelapseSection`, `timelapseSchedule`, `CinemaVideoSection`, `cinemaVideo` | vídeos |
| `diorRender`, `diorPalette`, `superRiso/frame` | la imagen de un `.dior` en otra página, y la tirada |
| `projectThumbnail`, `useLayerThumbs` | miniaturas del dibujo y de cada capa |

### No lo atienden: Cine, visor y mesa

`cameraWaypoints`, `cinemaFraming`, `cinemaPan`, `frameFocus`, `useSceneIndex`, `bakeLayers`, `layerCanvas`, `viewerOpen`, `tablePlans`, `EspacioStage`. Al pasar a Cine ya está apagado.

### No lo atienden: no hace falta

| Dónde | Por qué |
|---|---|
| `sceneBox`, `MoveSceneButtons`, `useOptions`, `useMoveGizmo`, `layerInk` | son de «Todas las capas», que no convive con «Solo» |
| `pointerDownHandler`, `ElementMark`, `flipAction`, `centerAction`, `helpStore` | solo miran la capa elegida, que es la que se ve |
| `animationFrames` | en animación no existe |
| `renderLayerBody` | oculta la capa elegida si tiene el ojo cerrado. Recibe la lista ya filtrada por `frameLayers` |
| `history`, `layerNav`, `layerReorder`, `loadProject`, `project`, `diorPayload`, `initialState`, `mergeLayers` | guardan o mueven los ojos del dibujo. «Solo» no es del dibujo |
| `LayerDotsRail`, `LayerRow`, `LayersPanel` | la interfaz de antes, que no tiene el botón |
| `makeLayers`, `tower` | la tira y la vista ampliada: enseñan los ojos como están |

## Pruebas

- **Archivo, autoguardado y deshacer:** idénticos antes, durante y después de encenderlo.
- **Exportar:** con «Solo» encendido y apagado, byte a byte iguales la vista, la alta calidad, el fondo transparente, el dibujo completo y el SVG; del ZIP, su contenido (lleva la hora dentro).
- **Cambiar de capa deprisa**, con la escena de ejemplo (7 capas, 2369 formas): cinco carreras de arriba abajo, encendiendo y apagando a mitad. Cada capa acaba idéntica, píxel a píxel, a cuando se llega a ella con calma.
- **0 px:** los siete botones de la lengüeta, al encender y al cambiar de capa.
- **Apagado, igual que la v4.0.1:** `tools/core-check/same.mjs`, todos los estados, gestos, efectos y exportaciones, idénticos.
- **Al final:** 3503 unitarias, tipos, lint y build. De navegador, las de capas, toque, cuentagotas, mover y ayuda, y seis nuevas en `e2e/newInterfaceSolo.spec.ts`. No se ha pasado la batería de navegador entera.
- **Bailó una:** «Cine on the move» del comparador salió distinta una vez con el equipo cargado. Repetida a solas, idéntica, igual que la v4.0.1 contra sí misma.

Todo en Chromium de escritorio. Safari y el iPad de verdad no se han probado.

## Qué mirar en el iPad

1. **El pictograma a su tamaño**, entre el alfiler y el ojo: si se entiende y si no se confunde con ninguno de los dos.
2. **El dedo:** «Solo» y el ojo están pegados. Si al ir a uno se toca el otro, hay que separarlos.
3. **En vertical**, la lengüeta abierta con sus siete botones.
4. **Con un dibujo cargado**, encender y saltar de hoja en hoja deprisa: que no quede nada de la anterior ni parpadee.
5. **Con el Pencil:** dibujar con «Solo» encendido, soltar y apagarlo. El trazo está en su capa y el resto vuelve.
6. **El atenuado de las hojas**, en claro y en oscuro: si basta para entender por qué falta el resto.
