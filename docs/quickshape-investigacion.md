# QuickShape en Diorame — investigación (solo lectura)

> Fecha: 29 nov 2026 · Base: `main` @ v3.26.109 (`0ed095b`) · Sin cambios de código.
> Objetivo de producto: trazar a mano una línea, una caja o un óvalo y, si el lápiz se queda quieto al final, que se convierta en línea recta, rectángulo o elipse. Brush → contorno; Blob → forma rellena. Geometría de regla, tinta de riso. Sin herramienta nueva.
> Marcas: **[VERIFICADO]** = leído en el código; **[POR CONFIRMAR]** = hipótesis que hay que medir (en iPad o a ojo) antes de construir encima.

---

## 0. Resumen ejecutivo

1. **No hace falta ningún tipo nuevo ni campo nuevo en `Shape` ni en el `.dior`.** Una forma reconocida es un trazo de Brush normal cuyo `originalPoints` es la espina geométrica limpia (densificada), o un Blob normal cuyo `points` es el polígono limpio. Ink, Tapered y Uniform se regeneran desde `originalPoints` como cualquier trazo: textura, temblor y semilla de Ink incluidos. Versiones antiguas de la app abren esos `.dior` sin enterarse. [VERIFICADO]
2. **El punto de enganche natural es el par pointermove/pointerup** (`canvas/pointerMoveUpHandlers.ts`), no el RAF. Basta con reescribir `currentPointsRef.current` con la geometría reconocida: la vista previa en vivo (`renderLiveStroke.ts`), la simetría y el idle-skip ya leen ese ref. **Pero detectar «quieto» exige un temporizador** (el ratón quieto no emite `pointermove`), y un temporizador que escribe `currentPointsRef` fuera de un evento es un escritor nuevo del trazo en vivo → **lo trato como núcleo: GO explícito**.
3. **Dos trampas geométricas** que hay que resolver antes de que el resultado sea «de regla»: (a) si se entregan solo los vértices (4 esquinas), Catmull-Rom del Ink, el suavizado de Uniform, el Chaikin del Blob y `drawSmoothLine` **convierten el rectángulo en una almohada** → la forma se entrega densificada (lados rectos muestreados finos); (b) **las formas cerradas tienen costura**: Tapered pone grosor 0 en el punto de inicio (`sin(t·π)`), Ink pone dos remates redondos solapados → la costura va en mitad de un lado, no en una esquina, y Tapered en cerrado es una decisión estética de Moisés.
4. **Undo:** recomiendo el modelo «deshacer devuelve el trazo a mano»: una acción nueva (`ADD_QUICKSHAPE`) que en un solo despacho empuja **dos** pasos de historial (trazo a mano → forma). Un undo = vuelves a tu mano; dos = nada. Sin campo nuevo en `Shape`.
5. **«Dibujar dentro» sirve para viñetas con una condición:** recorta contra **toda la tinta de la capa activa**, no contra una forma. Funciona si la viñeta es un **Blob relleno** (fondo) en la misma capa; un contorno de Brush hueco no da nada que recortar salvo la propia línea. No hay recorte entre capas.
6. **Rendimiento en iPad: no preocupa.** Reconocer es O(N) sobre unos cientos de puntos, una vez por pausa (< 1 ms estimado [POR CONFIRMAR en iPad]); la forma confirmada tiene el mismo orden de puntos que un trazo a mano largo. Lo único nuevo que cuesta es memoria de historial (dos snapshots por forma).
7. **Riesgo mayor de producto: falsos positivos en graphic recording** (pausas para pensar al final de un trazo). Mitigación: umbral de pausa ≥ 500 ms, longitud mínima, ajuste estricto, interruptor visible, y undo de un paso que devuelve el trazo a mano.

---

## 1. Cómo guardan Brush y Blob su forma

### 1.1 El modelo `Shape` [VERIFICADO]
`src/types/strataTypes.ts:8-31`. Campos relevantes:

| Campo | Brush | Blob |
|---|---|---|
| `points` | **Contorno** ya generado (polígono relleno: lado izq. + lado der. invertido) | El polígono relleno tal cual (tras suavizado opcional) |
| `originalPoints` | **Espina** de entrada — la verdad para regenerar | `undefined` |
| `brushThickness` / `brushMode` | grosor y modo (`tapered` / `uniform` / `ink`) | `undefined` |
| `inkSeed` / `inkMirrored` | semilla del ruido de Ink (se estampa en el reducer) | — |
| `isDrawInside` / `isDrawBehind` / `isEraser` | flags de composición | ídem |
| `group` | solo lo crea `MERGE_LAYER_DOWN` | ídem |
| `t` | lo estampa el reducer (`state/shapes.ts:16`) | ídem |

No hay presión: `pointerMoveUpHandlers.ts:159-160` fija `pressure: 0.5` («Disable pressure sensitivity as requested»). El grosor de Ink no depende ni de velocidad ni de presión (REFERENCE §4).

### 1.2 De muestras a forma — `buildStrokeShapes` (`canvas/commitStroke.ts:11-116`) [VERIFICADO]
- **Blob/Eraser con `blobSmoothing`** (`:16-45`): `decimate(pts, 3)` + Chaikin ×3. Sobre un rectángulo con pocos puntos redondea las esquinas en un radio del orden de 1,5 × (3 × espaciado).
- **Brush** (`:49-56`): `originalPoints = finalPoints`; `points = generateStrokeForMode(mode, finalPoints, thickness)`.
- **Simetría** (`:90-113`): espeja `originalPoints` y regenera → una forma reconocida se espeja gratis.

### 1.3 Qué hace cada generador con una geometría limpia (`utils/strokeGenerators.ts`) [VERIFICADO salvo lo marcado]
| Modo | Mecanismo | Con un rectángulo | Con línea / elipse |
|---|---|---|---|
| **Uniform** (`:54-150`) | Densifica a `max(th/4, 2)` (lineal, `:60-82`) + 3 pasadas de media ponderada 0,3 (`:85-110`). **Pero se pinta desde la espina** con `stroke()` y `lineJoin: 'round'` (`renderPathShape.ts:53`, `renderUniformLineShape.ts`) | Esquinas ligeramente redondeadas (unas pocas muestras); juntas redondas. El más «limpio» | Perfecto |
| **Ink** (`:224-320`) | Densifica por **Catmull-Rom centrípeta** sobre los puntos originales (`_inkDensify`, `:198`, `segLen = max(th/5, 1.5)`, `:234`) → `_inkSmoothPass` ×3 peso 0,3 (**PROTEGIDO**) → wobble → contorno con ruido de anchura y bultos → remates redondos (`:279-318`) | **Si se le pasan 4 esquinas, CR curva los lados (almohada).** Si se le pasa la espina ya densificada a paso ≤ `segLen`, CR no inserta nada (los tramos ≤ segLen quedan intactos, mismo criterio que hace byte-idénticos los trazos lentos) y el resultado es «rectángulo de pincel»: esquinas apenas redondeadas por el suavizado protegido, temblor y bultos de Ink | Ídem: entregar densificado |
| **Tapered** (`:3-52`) | Grosor `sin(t·π)` a lo largo de la secuencia de puntos | **Cerrado: grosor 0 en el punto de inicio/fin y máximo en el opuesto** → parece un lazo caligráfico, no un marco | Línea: perfecta (huso). Elipse: mismo problema que el rectángulo |

**Normales en esquina:** Tapered e Ink usan diferencia central (normal = bisectriz, sin corrección de inglete) → en un vértice de 90° la anchura se estrecha a ~cos 45° ≈ 0,71 si la esquina queda afilada. El suavizado protegido de Ink lo atenúa. [POR CONFIRMAR a ojo]

### 1.4 Formas cerradas: la costura [POR CONFIRMAR — medir]
El contorno es UN polígono (lado izq. adelante + lado der. atrás). Para una espina cerrada, los dos anillos se recorren en sentidos opuestos → con `nonzero` (Canvas `fill()`, y `svgGeometry.ts:122-126` que resuelve con `nonzero`) el interior queda **hueco**, que es lo que queremos. La duda es la costura:
- **Ink:** los dos remates redondos se solapan en el punto de cierre; si su sentido de giro se opone al de la banda, puede salir un poro (winding 0). Hay que verlo.
- **Tapered:** grosor 0 en la costura, visible siempre.

**Propuesta:** la espina de una forma cerrada empieza y termina **en mitad de un lado** (no en esquina) y se solapa un segmento (≈ `segLen`) consigo misma, de modo que la costura cae en un tramo recto y queda cubierta. Validación: `tools/svg-diff` (export SVG) + captura a ×4–8 en pantalla.

### 1.5 Conclusión de §1
Una forma limpia **se expresa con el modelo actual**:
- **Brush:** `originalPoints` = espina geométrica densificada a paso ≤ `segLen(th)` del modo (o uno fijo pequeño, p. ej. 2 u. de mundo); `points` = lo que genera el modo. El aspecto orgánico lo aporta el propio generador (Ink: wobble + bultos + suavizado protegido; Uniform: junta redonda).
- **Blob:** `points` = polígono denso, **sin** pasar por Chaikin (o con él, si Moisés quiere esquinas «de rotulador» → decisión estética, ver §7).
- **Persistencia de la forma tras restyle:** cambiar grosor/modo de la capa regenera desde `originalPoints` (`state/brush.ts:19-21`) → la caja sigue siendo caja. Move/escala/volteo transforman `originalPoints` como siempre. [VERIFICADO]
- **El Blob no tiene «carácter de pincel» propio**: sus bordes son los del polígono; la textura (ruido de tinta, papel, riso) es de capa/FX. Un rectángulo Blob saldrá de regla de verdad. Si se quiere temblor en Blob hay que añadirlo (decisión de estilo, no técnica).

---

## 2. El ciclo del trazo en vivo y dónde engancharse

### 2.1 Mapa [VERIFICADO]
| Fase | Dónde | Qué hace |
|---|---|---|
| Captura inicio | `canvas/pointerDownHandler.ts:258-263` | `setPointerCapture`, `setIsDrawing(true)`, `drawingPointerTypeRef`, `currentPointsRef.current = [{x,y,0.5}]` |
| Prioridad del lápiz | `pointerDownHandler.ts:32-39` | pen cancela pinch; touch: ignora no-primarios y 150 ms tras pinch |
| Muestras | `pointerMoveUpHandlers.ts:125-167` (`handlePointerMove`, rama DRAW) | `clientToWorld` → wiggle orgánico (solo blob/eraser) → **push solo si `dist > 3` en unidades de MUNDO** (`:163`) |
| Vista previa | `canvas/renderLiveStroke.ts:39-151`, llamada desde `renderLayerBody.ts` | Brush: `stroke()` redondo sobre `drawSmoothLine` (no Ink); Blob: `fill()`; simetría incluida. Lee `currentPoints` del `RenderContext` |
| Lectura en el frame | `StrataCanvas.tsx:683-686` (`buildRenderContext`: `isDrawing: isDrawingRef.current`, `currentPoints: currentPointsRef.current`) | **NÚCLEO** |
| Idle-skip | `canvas/idleGuard.ts:64-80` | mientras `drawing` es true repinta siempre (`:77`) |
| Confirmación | `pointerMoveUpHandlers.ts:179-257` (`handlePointerUp`, también en `pointerleave`) | filtro de micro-trazo táctil (`:233`, `pointerMath.ts:136`) → `buildStrokeShapes` (`:240`) → `ADD_SHAPE`/`ADD_SHAPES` (`:242-244`) → limpieza de flags DESPUÉS (`:250-252`) |
| Reducer | `state/shapes.ts:12-47` | sonido, `t = Date.now()`, `withInkSeed`, `createSnapshot` + `pushHistory` (un paso), `isDirty: true` |
| Cancelación | `StrataCanvas.tsx` `resetGestureState` (≈ `:563-605`), `onPointerCancel`; `touchHandlers.ts:30-33` (2.º dedo en DRAW sin lápiz) | descarta el trazo sin despachar |

### 2.2 Detección de «quieto al final durante N ms»
- **Por qué no basta con mirar `pointermove`:** con ratón, quieto = cero eventos. Con Pencil llegan eventos con micro-jitter (≤ 3 u. de mundo se descartan en `:163`, pero el evento llega) [POR CONFIRMAR: cadencia real en iPad con el lápiz quieto]. Hace falta un **temporizador** (`setTimeout`) que se rearma cada vez que el puntero sale de un radio de quietud alrededor de un ancla.
- **Medir en píxeles de pantalla, no de mundo.** El umbral actual de 3 es de mundo (depende del zoom). La quietud y las longitudes mínimas deben ir en px CSS (`e.clientX/Y`), en un ref propio, sin tocar el muestreo de `currentPointsRef`.
- **Al disparar:** reconocer sobre `currentPointsRef.current` (mundo de la capa activa); si hay ajuste, guardar las muestras a mano en un ref (`quickShapeRef = { hand, kind, params }`) y **sustituir** `currentPointsRef.current` por la espina/polígono limpio. La vista previa, la simetría y el idle-skip lo recogen solos en el siguiente frame (el frame lee el ref síncronamente en `buildRenderContext`, y un `setTimeout` corre entre frames: no hay lectura a medias).
- **Al soltar:** si `quickShapeRef` está armado, `handlePointerUp` construye la forma a partir de la geometría limpia (saltándose Chaikin en Blob) y despacha `ADD_QUICKSHAPE { hand, shape }`; si no, el camino de hoy, intacto.
- **Limpieza:** el temporizador y `quickShapeRef` mueren en pointerup, en `resetGestureState` y en la rama de 2/3 dedos de `touchHandlers.ts` (las tres vías que hoy vacían `currentPointsRef`).

### 2.3 Qué toca el núcleo y qué no
| Pieza | Zona | ¿GO? |
|---|---|---|
| Bucle RAF, `buildRenderContext`, forma de `RenderContext` | Núcleo | **No se tocan** en este diseño |
| Temporizador que **escribe `currentPointsRef` fuera de un evento de puntero** | Toca «sincronía ref↔render» y «timing del live stroke» (es un escritor nuevo, asíncrono, del trazo en vivo) | **Sí — GO explícito.** Es la decisión central de F1 |
| Rama nueva en `handlePointerMove` (rearmar temporizador; en F2, editar la forma en vez de añadir muestras) | Handler, zona normal, pero cambia la *decisión* del handler; no reordena ni envuelve | Disciplina normal + matriz de handlers; F2 ajusta la forma → pedir GO por prudencia |
| Rama nueva en `handlePointerUp` (despachar `ADD_QUICKSHAPE`) | Handler, zona normal | Normal; mismo orden de limpieza (flags después) |
| Refs nuevos en `StrataCanvas.tsx` y en `CanvasHandlerEnv` (`handlerEnv.ts`) | Zona normal (refs, imports) | Normal. StrataCanvas está en ~835 líneas con deuda abierta: añadir el mínimo |
| `buildStrokeShapes` con opción `{ skipBlobSmoothing }` | Módulo puro, caracterizado por `tests/commitStroke.test.ts` | Normal; los casos existentes deben salir idénticos |
| Reconocedor (`utils/quickShape.ts`, puro) | Nuevo | Normal, con tests en Node |
| Acción `ADD_QUICKSHAPE` (`state/shapes.ts`) | Reducer | Normal + `tests/helpers/actions.ts` + `isDirty` |
| `strokeGenerators.ts` | **Protegido** (`_inkSmoothPass`, referencias golden) | **No se toca.** Toda la geometría se resuelve ANTES, entregando la espina densificada |
| `touchstart` nativo del canvas | Protegido | No se toca |

**Alternativa sin temporizador (descartada):** detectar la pausa dentro del RAF → núcleo de lleno. **Alternativa sin escribir el ref:** guardar la forma en un ref aparte y que `renderLiveStroke` la pinte → exige pasarla por `RenderContext` → núcleo. La opción del temporizador escribiendo el ref existente es la de **menor superficie en el núcleo**.

---

## 3. Ajuste mientras se mantiene y modo perfecto (F2)

### 3.1 Ajuste (estirar/girar/mover antes de soltar)
- Tras el snap, cada `pointermove` ya no añade muestras: recalcula parámetros (`quickShapeRef.params`) y regenera `currentPointsRef.current`. Mapeo propuesto: **línea** → el extremo final sigue al lápiz (origen fijo); **rectángulo** → esquina opuesta al último tramo fija, la del lápiz se arrastra (o centro fijo + escala/rotación; elegir a ojo); **elipse** → centro fijo, el lápiz define un eje (escala + rotación).
- Coste: regenerar unos cientos de puntos a hasta 240 Hz con Pencil — trivial.
- Riesgo: cambia la decisión del handler en mitad del trazo (sale del «añadir muestra» de siempre). Va en F2 y con matriz de handlers + escenario nuevo en `tests/handlers.characterization.test.ts` (commit de test aparte, regenerado con `--rev` del código anterior).

### 3.2 Modo perfecto (cuadrado, círculo, línea a 15°)
- **Escritorio — Mayús:** `e.shiftKey` viene en el propio `PointerEvent`; si el ratón está quieto no hay evento, así que hace falta un `keydown/keyup` de Shift mientras haya snap activo para re-evaluar. Shift solo no choca con atajos (`keyboardShortcuts.ts:91-113` usan Shift+letra). [VERIFICADO]
- **iPad — segundo dedo:** **riesgo alto, investigar antes de diseñar.**
  - `touchHandlers.ts:28`: si se dibuja con lápiz, los `touch*` se ignoran (rechazo de palma). Bien: el dedo no inicia pinch.
  - Pero `pointerDownHandler.ts:35-39` no tiene guarda «lápiz dibujando»: un `pointerdown` táctil primario llegaría a `:258-263` y **reiniciaría `currentPointsRef`** con el dedo. [POR CONFIRMAR en iPad: si iPadOS entrega ese pointerdown mientras el Pencil está en contacto, hoy ya sería un bug latente; si no lo entrega, el segundo dedo no es detectable por pointer events y habría que leerlo de `touchstart`, que hoy retorna pronto.]
  - **La palma apoyada** es un toque continuo: no debe contar como «perfecto». Regla: solo cuenta un toque que **empieza después del snap** y es corto/quieto.
  - Esto toca el rechazo de palma y la prioridad del lápiz → **GO explícito y ronda de iPad**.
- Alternativa táctil sin segundo dedo (más segura): **auto-perfecto por tolerancia** — si el rectángulo tiene lados a ±6 % se hace cuadrado, si la elipse tiene ejes a ±8 % se hace círculo, si la línea está a ±4° de 0/45/90 se endereza. Cumple «tablet como consideración sistemática» sin gesto oculto.

---

## 4. Modificadores existentes

| Modificador | Interacción | Estado |
|---|---|---|
| **Simetría** | `buildStrokeShapes` espeja `originalPoints` (Brush) o `points` (Blob) → la forma reconocida se espeja sin código nuevo; la vista previa espejada lee el mismo ref | [VERIFICADO] |
| **Dibujar detrás** | flag en `shapeProps` (`commitStroke.ts:73-83`), compone con `destination-over` (`renderPathShape.ts:152`) | Funciona igual [VERIFICADO] |
| **Dibujar dentro** | `source-atop` sobre el canvas de la capa (`renderPathShape.ts:153`; SVG: intersección con la unión de la tinta de la capa, `svgGeometry.ts:320-343`) | Funciona igual; ver 4.1 |
| **Orgánico/Fluido** | Solo Blob/Eraser, aplicado a cada muestra (`pointerMoveUpHandlers.ts:150-156`). Las muestras a mano ya lo llevan; la forma limpia no | Decidir: ¿la forma Blob hereda un temblor equivalente? (§7) |
| **Goma** | F1: **excluida** (el snap solo para `brush` y `blob`). Futuro: goma rectangular/elíptica es fácil (mismo camino, `eraserPolygon` se genera de los `points`) | — |
| **Grupos** | Las formas nuevas no llevan `group` (como cualquier trazo) | [VERIFICADO] |
| **Move** | Herramienta distinta; no aplica. La forma confirmada se mueve/escala como cualquier trazo | [VERIFICADO] |
| **Texto** | No aplica | — |
| **Píxel art** | El render ya cuantiza; un rectángulo de pincel en píxel art debería verse bien [POR CONFIRMAR a ojo] | — |

### 4.1 ¿Sirve «dibujar dentro» para no salirse de la viñeta?
**Sí, con estas limitaciones** [VERIFICADO el mecanismo; POR CONFIRMAR el flujo a ojo]:
1. Recorta contra **toda la tinta ya pintada en la capa activa**, no contra una forma elegida. Dos viñetas rellenas en la misma capa: el dibujo no se sale **a la calle** (está vacía), pero sí puede pasar de una viñeta a otra si ambas están rellenas y contiguas.
2. **La viñeta tiene que ser un Blob relleno** (el fondo). Un marco de Brush hueco solo deja dibujar sobre la propia línea.
3. **No hay recorte entre capas**: el contenido recortado vive en la misma capa (el mismo plano Z) que el fondo de la viñeta. Para que un personaje tenga parallax distinto del fondo no hay máscara.
4. La goma borra también el fondo de la viñeta.
5. Flujo propuesto para cómic: capa N → Blob rectángulo (fondo, p. ej. `#FFFFFF` o el off-white `#F2F0EA` de la paleta alternativa) → activar «dibujar dentro» → dibujar → desactivar → Brush rectángulo (marco) encima.
6. Con FX: el fondo blanco es tinta del documento. Super Riso excluye `White` de su lista de tintas (`superRiso/sceneInks.ts:74`) [POR CONFIRMAR cómo se imprime un relleno blanco en Riso/Fotocopia].
7. Mejora futura posible (no en este alcance): «dibujar dentro» de **una** forma (máscara por forma) — cambio de compositing protegido, otra decisión.

---

## 5. Undo, timelapse, SVG, `.dior`, export, animación

| Asunto | Hallazgo | Propuesta |
|---|---|---|
| **Undo** | `ADD_SHAPE` = un `pushHistory` (`state/shapes.ts:17-18`) | **`ADD_QUICKSHAPE { hand: Shape[], shape: Shape[] }`**: en un despacho, dos snapshots (con el trazo a mano; con la forma). Undo ×1 → tu trazo a mano; ×2 → nada. Un sonido, `t` común, `isDirty` una vez. Coste: dos entradas de historial por forma (MAX_HISTORY_STEPS = 50 → la profundidad efectiva baja en sesiones de muchas formas). Alternativa más simple: un solo paso (deshacer borra la forma); decide Moisés |
| **Redo** | Funciona solo (pasos normales) | — |
| **Simetría + undo** | `hand` y `shape` son pares; ambos con su espejo | — |
| **Timelapse** | Ordena por `t` (`timelapseSchedule.ts:30,56`); la forma aparece entera en su `t`. El trazo a mano no existe en la escena final → no aparece | Sin cambios [VERIFICADO] |
| **SVG** | Uniform se exporta desde la espina (`svgGeometry.ts:146`); Ink/Tapered desde el contorno con `nonzero` | Pasar `tools/svg-diff` con formas cerradas (costura) antes y después |
| **`.dior` / autoguardado** | La forma es un `Shape` estándar | **Ningún campo nuevo.** Retrocompatible en los dos sentidos. No guardar `quickShape: {kind, params}` salvo que algún día se quiera re-editar la forma paramétricamente |
| **Interruptor** | Preferencia de UI como `brushScaleProportional` (`strataTypes.ts:338`), pero persistente entre sesiones | `localStorage` (como el onboarding), fuera de `.dior`, historial e `isDirty` (entrada justificada en `tests/isDirty.test.ts` si pasa por el reducer) |
| **Export PNG/HQ/GIF/PNG-secuencia** | Leen `shapes` vía `renderFrame` | Sin cambios |
| **`dior-render.js` (contrato con el Lab)** | No cambia de forma | Sin cambios |
| **Animación** | Cada capa es un fotograma; la forma va a la capa activa; papel cebolla hereda | Sin cambios. El snap durante la reproducción no aplica (no se dibuja reproduciendo) |
| **Vista plana / CINEMA** | El trazo solo existe con `state.mode === 'drawing'` (`pointerMoveUpHandlers.ts:125`) | Sin cambios |

---

## 6. Algoritmo de reconocimiento (propuesta)

Todo en un módulo puro `utils/quickShape.ts`, testeable en Node. Entrada: muestras en mundo + factor mundo→pantalla (`drawingZoom`; la proyección DRAW es ~1,5 % por capa, despreciable para umbrales). Salida: `{ kind, params, spine }` o `null`.

### 6.1 Preparación
1. Remuestrear por longitud de arco a N ≈ 64 puntos.
2. **Longitud mínima:** perímetro ≥ 40 px de pantalla (descarta garabatos y puntos).
3. **¿Cerrado?** `dist(inicio, fin) ≤ 0,2 × diagonal del bbox` (o ≤ 0,12 × longitud).

### 6.2 Abierto → línea
- Desviación perpendicular máxima a la cuerda inicio→fin ≤ 0,06 × longitud (y RMS ≤ 0,03).
- Opcional: enderezar a 0/45/90° si está a ±4° (o solo en modo perfecto).
- (F3: arco/curva de 3 puntos; polilínea en L.)

### 6.3 Cerrado → rectángulo, elipse (F3: triángulo)
- **Envolvente convexa** + **rectángulo de área mínima** (calibres rotatorios).
- **Discriminante principal — razón de llenado** `A_casco / A_rect_min`: rectángulo ≈ 1 (acepta > 0,88), elipse ≈ π/4 ≈ 0,785 (acepta 0,72–0,84), triángulo ≈ 0,5.
- **Comprobación de ajuste** (contra falsos positivos):
  - Rectángulo: distancia media de las muestras al lado más cercano ≤ 0,05 × lado menor; máxima ≤ 0,15. Douglas-Peucker (ε ≈ 0,05 × perímetro) da 4 ± 1 vértices con ángulos 90° ± 25°.
  - Elipse: PCA → ejes y rotación; residuo radial normalizado `|(x'/a)² + (y'/b)² − 1|` RMS ≤ 0,08.
- **Rotación:** los paneles de cómic son rectos → enderezar el rectángulo a 0°/90° si está a ±7° (por defecto). Más allá, se respeta el ángulo dibujado.
- **Empates:** si ninguna pasa su comprobación de ajuste → `null` (el trazo queda a mano). Mejor no reconocer que reconocer mal.

### 6.4 Salida geométrica (crítico para el aspecto)
- Espina **densificada** con paso ≤ `min(segLen_Ink, segLen_Uniform)` ≈ `max(th/5, 1.5)` u. de mundo, para que ni Catmull-Rom ni el densificado lineal inserten nada y no haya almohada.
- Formas cerradas: costura en mitad de un lado y solape de un segmento (§1.4).
- Blob: el mismo polígono denso, sin Chaikin (o con, si se decide «esquina de rotulador»).

### 6.5 Falsos positivos en graphic recording
| Riesgo | Mitigación |
|---|---|
| Pausa para pensar al final de una frase/flecha | Pausa ≥ 500 ms (Procreate-like), radio de quietud ~6 px; comprobaciones de ajuste estrictas; solo líneas casi perfectas se enderezan |
| Letras (O, D, l) | Longitud mínima en pantalla (40 px) — en rotulación en directo las letras suelen ser más pequeñas; subir a 60–80 px si molesta |
| Cajas de texto torcidas a propósito | Solo enderezar dentro de ±7°; fuera, se respeta el ángulo |
| Coste de un falso positivo | Un undo devuelve el trazo a mano (§5) |
| Desactivar del todo | **Interruptor** en el panel de herramienta (Brush/Blob), visible en tablet (no solo atajo), persistente en `localStorage` |
| Feedback | La vista previa salta a la forma en el momento del reconocimiento: sin háptica en web, el salto visual es la confirmación. Valorar un pulso breve del trazo |

Umbrales iniciales = **knobs** en `constants/quickShape.ts` para calibrar a ojo (Moisés), no valores definitivos.

---

## 7. Decisiones de Moisés (antes de construir)

1. **Undo:** dos pasos (deshacer → trazo a mano, recomendado) o uno (deshacer → nada).
2. **Tapered en formas cerradas:** ¿se deja el lazo caligráfico (grosor 0 en la costura), se dibuja como Uniform, o se desactiva el snap cerrado en Tapered?
3. **Esquinas del Blob:** afiladas (de regla) o Chaikin (rotulador).
4. **Temblor en el Blob:** ¿añadir un wobble suave a los bordes del rectángulo/elipse rellenos (sería un estilo nuevo) o borde limpio?
5. **Enderezado:** ¿rectángulos enderezados a 0°/90° por defecto? ¿Líneas también, o solo en modo perfecto?
6. **Modo perfecto en iPad:** segundo dedo (riesgo palma) o auto-perfecto por tolerancia.
7. **Umbrales de pausa y longitud** (knobs).

---

## 8. Arquitectura por fases

### F1 — línea + rectángulo, Brush y Blob, sin ajuste
1. `utils/quickShape.ts` (puro): reconocer línea y rectángulo + espina densificada con costura; tests en Node (casos sintéticos limpios, ruidosos y «casi» que NO deben reconocerse).
2. `constants/quickShape.ts`: knobs.
3. `state/shapes.ts`: `ADD_QUICKSHAPE` (dos snapshots) + `tests/helpers/actions.ts` + `isDirty`.
4. `canvas/commitStroke.ts`: opción para saltarse Chaikin; tests existentes idénticos.
5. **[GO]** Refs nuevos (`quickShapeRef`, temporizador, ancla de quietud en px) en `StrataCanvas.tsx` + `handlerEnv.ts`; rearme en `handlePointerMove`; disparo → sustituir `currentPointsRef.current`; `handlePointerUp` despacha `ADD_QUICKSHAPE`; limpieza en `resetGestureState` y en la rama de 2/3 dedos.
6. Interruptor (UI + `localStorage`), i18n `es`/`en`.
7. Verificación: `npm test`, matriz de handlers (`tools/handlers-golden/desktop-matrix.js`) idéntica para trazos sin pausa, `tools/svg-diff` con formas cerradas, `pixcheck`/`pixcheck2` antes/después (0 px en escenas sin formas nuevas), y **revisión a ojo de Moisés en `localhost:3000`** (Ink/Uniform/Tapered × abierto/cerrado, ×1 y ×4). En iPad tras el push.

### F2 — elipse, modo perfecto, ajuste al mantener
1. Elipse/círculo en el reconocedor.
2. **[GO]** Ajuste: `handlePointerMove` edita la forma en vez de añadir muestras; escenario nuevo en la caracterización de handlers (commit de test aparte).
3. Mayús en escritorio (keydown/keyup durante snap).
4. **[GO + ronda iPad]** Segundo dedo, tras medir qué entrega iPadOS con el Pencil en contacto (§3.2). Si no es fiable: auto-perfecto por tolerancia.

### F3 (opcional)
Triángulo/polígono, arco, goma con forma, «dibujar dentro» por forma (compositing protegido: otra decisión).

### Qué requiere GO explícito
- Temporizador que escribe `currentPointsRef` fuera de un evento (F1, central).
- Cambiar la decisión de `handlePointerMove` para ajustar la forma (F2).
- Cualquier cosa que toque prioridad de lápiz / rechazo de palma / segundo dedo (F2).
- Si en algún momento se plantea pintar la vista previa de la forma por otra vía que no sea `currentPointsRef` (→ `RenderContext`, núcleo).
- Nada de esto toca `strokeGenerators.ts` (protegido) ni el `touchstart` nativo.

---

## 9. Rendimiento en iPad

| Coste | Estimación | Estado |
|---|---|---|
| Reconocer (remuestreo 64 pts, casco, calibres, DP) | O(N log N) sobre ≤ unos miles de muestras, una vez por pausa | < 1 ms estimado [POR CONFIRMAR en iPad] |
| Regenerar la espina en F2 por `pointermove` (≤ 240 Hz) | Unos cientos de puntos | Despreciable |
| Vista previa | Igual que un trazo a mano de longitud parecida (mismo `renderLiveStroke`) | Sin cambio |
| Confirmación Ink de un rectángulo grande | Perímetro 2000 u. / `segLen` 4 ≈ 500 pts de espina → mismo orden que un trazo largo | Sin cambio de clase |
| Historial | 2 snapshots por forma (modelo de undo recomendado) | Memoria ×2 en esas acciones; autoguardado igual (un cambio de estado) |
| Pasadas a pantalla completa | Ninguna nueva | — |
| Idle-skip | Mientras se dibuja ya repinta siempre; el temporizador no despierta nada fuera del gesto | Sin cambio |

---

## 10. Lo que NO es la causa / lo que NO hay que hacer
- **No** tocar `_inkSmoothPass` ni los densificados para «afilar» esquinas: está protegido y no hace falta; el problema de la almohada se resuelve entregando la espina densificada.
- **No** añadir un `type: 'rect' | 'ellipse'` a `Shape`: rompería render, SVG, picking, `dior-render.js` y versiones antiguas, sin ganar nada.
- **No** detectar la pausa en el RAF (núcleo) ni pasar la forma por `RenderContext`.
- **No** fiarse de una captura con `Math.random` fijado para juzgar el aspecto de Ink: apaga la textura de tinta de la capa (lección de Fotocopia v2).
