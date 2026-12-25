# Formato en CINE + vídeo de CINE sin OBS — diagnóstico y propuesta

Estado: **propuesta, sin implementar** (09/12/2026, sobre v3.29.8). Nada de esto está programado.

## 1. Diagnóstico (leído en el código)

### 1.1 Formato en CINE

- **La lectura del encargo es correcta, con un matiz de nombre.** El preset que respeta Formato es **«Plana»** (`cinematicType: 'flat'`), no «Planta». Plana proyecta con la rama de DRAW (`utils/flatView.ts`), pinta el marco (`renderPipeline.ts` ~l. 736: `(drawing || isFlat) && format`), monta `FormatPill` dentro de `POIPill` solo si `isFlat`, y su «Captura» ofrece Encuadre Formato / Vista con los tamaños de `framePresets` (`FlatCaptureSection`).
- **Los 11 presets 3D no ven Formato en nada:** ni marco en vivo, ni píldora, ni captura (solo «Pantalla» / «Alta calidad» del lienzo entero), ni vídeo. La deuda `ux-debt.md` «Formato en CINEMA» sigue abierta tal cual.
- **Por qué no basta con «pintar el marco» en 3D:** `format.rect` vive en el plano de la capa 0 del mundo de DRAW. Con una cámara 3D que se mueve, ese rectángulo del mundo no es un rectángulo fijo en pantalla. En 3D lo único que tiene sentido de Formato es la **proporción** (y orientación): una «ventanilla» de cámara centrada en la vista. Los tiradores y «Ajustar a la vista» no aplican en 3D.
- **Dato que facilita la solución:** la proyección 3D es `centro + mundo·escala` (`transformPoint.ts`), no depende del tamaño del lienzo salvo la distorsión de lente, que se normaliza por media pantalla. Renderizar con `w, h` = tamaño de la ventanilla da **exactamente el recorte** de la geometría; viñeta, aberración, distorsión y grunge pasan a normalizarse por la ventanilla, que es lo correcto para la pieza exportada.

### 1.2 Exportación de vídeo de CINE hoy (`exportHandlers.ts · exportAsMP4`)

| Aspecto | Hoy |
|---|---|
| Método | `canvas.captureStream(60)` + `MediaRecorder`, **en tiempo real** del lienzo vivo |
| Códec | MP4/H.264 si el navegador lo graba; si no, WebM/VP9 |
| Bitrate | **sin fijar** (`videoBitsPerSecond` no se pasa): lo decide el navegador, bajo para grano riso |
| Resolución | la del lienzo en **px CSS** (el lienzo no usa `devicePixelRatio`): 1366×1024 en un iPad, sin retina |
| Duración | estático: **6 s fijos**; animación: ×1 / ×3 / ×6 bucles |
| Fluidez | lo que el RAF dé: con Super Riso, glow o DoF en iPad **se pierden fotogramas** (tirones) |
| Formato | ignorado; en Plana además el marco se oculta y sale la vista entera |

**Lo que ya existe y se reutiliza:**
- Render offline fotograma a fotograma: `animationExportRender.ts` (GIF / secuencia PNG), con `RenderContext` propio y `exportFrame { index, count, fps }` (semillas, partículas, motor de exportación de Super Riso a calidad completa).
- Codificación H.264 offline: `timelapseEncode.ts` (WebCodecs + Mediabunny, sondeo de códec por tamaño, contrapresión), modal de progreso con Cancelar y Wake Lock del timelapse.
- Tamaños: `framePresets` / `viewSnapshotSize` / `canvasFits` de la exportación de imagen.

### 1.3 Corrección: la velocidad de la cámara NO depende de la pantalla

La primera versión de esta propuesta decía que `forward`, `spiral`, `pulse` y `twist` iban más rápido a 120/144 Hz porque avanzan `z` un paso fijo por tick (`nc.z -= spd`). **Era falso** [leído en el código]: cada tick parte de la cámara del estado (`state.camera`), no de la del tick anterior, y el desplazamiento sale del tiempo acumulado; el paso por tick se recalcula, no se suma. Todos los presets van por tiempo. El vídeo offline (v3.29.9) avanza ese tiempo con un reloj virtual de `1/fps` por fotograma.

## 2. Propuesta por pistas (impacto / esfuerzo)

### P1 · Vídeo de CINE offline a MP4 — **impacto alto · esfuerzo M (~1–1,5 días)** · sin GO de núcleo

Un módulo nuevo (`canvas/cinemaVideoExport.ts`) que hace con la cámara lo que `renderAnimationFrames` hace con el flipbook:
- Renderiza fotograma a fotograma con `renderFrame` (sin tocarlo), con `RenderContext` propio y refs persistentes entre fotogramas (cámara, tiempo acumulado, órbita), un **reloj virtual** (implementado: un tick de `1/fps` por fotograma) y `exportFrame` como ya lo usan GIF y PNG-secuencia.
- Codifica con `createMp4Writer` (H.264, MP4) a 30 fps y **bitrate alto explícito** (Mediabunny `QUALITY_VERY_HIGH` o bits/px fijados; el grano riso necesita bitrate).
- Progreso + Cancelar + Wake Lock: el modal del timelapse.
- **Resultado:** cero tirones aunque el iPad no llegue a 60 fps en vivo, Super Riso a calidad de exportación en cada fotograma, resolución elegible.

Opciones del menú (fila «Vídeo» de «Movimiento», con la anatomía de `TimelapseSection`: segmentos + botón primario «Exportar vídeo» con el resumen):
- **Duración:** Corto 5 s · Medio 15 s · Largo 30 s (estático). En animación, se mantienen ×1 / ×3 / ×6 bucles.
- **Inicio:** desde donde está la cámara ahora (por defecto, lo que se ve) · desde el principio del movimiento.
- **Tamaño:** como «Captura»: Pantalla ×1 / Alta ×2 sin Formato; con Formato, los tamaños del formato (`framePresets`: Full HD / 4K, 1080×1350…), cada uno sondeado con `timelapseCodec` y `canvasFits` (desactivado si no cabe).
- **Respaldo:** sin `VideoEncoder` H.264 (Firefox en algunos sistemas), se queda la grabación en tiempo real de hoy, ahora con `videoBitsPerSecond` explícito y la misma duración elegida.

Toca: módulo nuevo, `ExportPill` + sección nueva (i18n ES/EN), y una rama más en el efecto de exportación de `StrataCanvas` (zona normal; **lee** `accumulatedTimeRef` y `orbitRef` para «desde ahora», no cambia cuándo se escriben). Ese efecto ya repite el snapshot cinco veces y el archivo está en ~830 de 400: propongo sacar el snapshot a un helper en un commit de refactor previo, sin cambio de comportamiento.

### P2 · Formato en los presets 3D — **impacto alto · esfuerzo M (~1 día + ronda de iPad)** · **necesita GO** (núcleo)

- **En vivo:** con Formato activo y un preset 3D, el lienzo se dimensiona a la **ventanilla** con la proporción del formato, centrada y lo más grande posible; fuera, el fondo de la app (como el «letterbox» de un programa de vídeo). La píldora de Formato aparece en todos los presets de CINE; en 3D muestra solo proporción, orientación y Quitar (sin tiradores ni «Ajustar a la vista»). El formato es el mismo del proyecto: cambiarlo en CINE lo cambia en DRAW.
- **Por qué el lienzo y no una máscara encima:** con una máscara, la viñeta, la aberración y la distorsión en vivo se calculan sobre la pantalla entera y el export sobre la ventanilla: **lo que ves no sería lo que sale**. Dimensionando el lienzo, vivo y export son el mismo render por construcción, y además se pintan menos píxeles.
- **Gratis al hacerlo:** «Captura» en 3D pasa a salir al formato (ruta HQ actual con escala = tamaño elegido / ventanilla) y P1 hereda el formato sin código extra.
- **Por qué pide GO:** cambia el `w, h` que el RAF y `buildRenderContext` leen del contenedor en CINE (sin tocar su código). Sin formato, todo debe quedar byte-idéntico: `__cinemaHash` before/after y `flatcheck` (Plana no cambia: sigue con su marco del mundo).

Alternativa sin GO, **no recomendada:** máscara DOM encima del lienzo + export a la ventanilla. Vale para la geometría, pero la viñeta y la distorsión se verían distintas en vivo que en el archivo.

### P3 · Vídeo de Plana recortado al marco — **impacto medio · esfuerzo S (~½ día, tras P1)** · sin GO

El mismo bucle de P1 con `renderFormatSnapshot` por fotograma: el MP4 de Plana sale al Formato como ya sale su PNG. Cierra para Plana la deuda «El MP4 de DRAW no recorta al marco» (DRAW se queda como está).

### P4 · «Un ciclo» para bucles perfectos — **impacto medio · esfuerzo S–M** · sin GO

Duración = un periodo exacto del movimiento en los presets periódicos (yoyo ~12,6 s, arc ~15,7 s, crane, truck, a velocidad 1), para vídeos que enlazan sin salto (Instagram). Los presets que avanzan en `z` y se reinician (forward, spiral, pulse, twist) y Narrativa no tienen periodo limpio: se ofrecería solo donde exista.

> Narrativa, hecha el 26 dic 2026 como «Recorrido» (`docs/viaje-narrativa.md`): su viaje sí tiene periodo, y lo demás se cierra en el vídeo. Los otros presets siguen pendientes.

### Descartado por coste / valor

- **In/out sobre una línea de tiempo:** necesita un scrubber y previsualización; esfuerzo L. «Inicio + duración» cubre el caso real.
- **HEVC / AV1 / ProRes / elegir códec:** compatibilidad desigual al reproducir y subir; H.264 alto bitrate es lo universal.
- **60 fps o 24 fps a elegir:** trivial de añadir después de P1 si hace falta; por defecto 30.
- **Audio:** fuera de alcance.

## 3. Paquete recomendado

**P1 + P2**, en este orden (P1 no depende de P2; P2 lo mejora sin trabajo extra), y **P3** si P1 sale limpio. Con eso CINE exporta vídeo fluido, nítido, con bitrate alto, duración elegible y al formato del proyecto: el caso de OBS queda cubierto. P4, cuando se pida.

Commits por pista: (0) refactor del snapshot del efecto de exportación, (1) P1, (2) P2, (3) P3; cada uno con versión, tag anotado, `npm test` + build en verde, y docs en el mismo commit (REFERENCE.md changelog + filas §10, `ux-debt.md` — cierra «Formato en CINEMA» con P2 —, `contexto-producto.md`).

## 4. Riesgos en iPad / Safari

- **WebCodecs:** `VideoEncoder` con H.264 existe en Safari desde 16.4. El timelapse ya lo usa, pero en el changelog solo consta verificado en escritorio. **[POR CONFIRMAR en iPad: primer paso de la ronda.]** Si falta, respaldo con `MediaRecorder` (Safari graba MP4/H.264; que respete `videoBitsPerSecond` está [POR CONFIRMAR]).
- **Memoria:** el MP4 se arma entero en RAM (`BufferTarget`), más 4–5 lienzos de trabajo del tamaño de salida. 1080p 30 s ≈ 60–90 MB: razonable. 4K 30 s ≈ 150–250 MB más ~170 MB de lienzos: **arriesgado en iPad**. Propuesta: en táctil / ≤ 4 GB, tope de lado largo 1920 (como ya hace el timelapse con su 1080 por defecto en táctil) y 4K solo en escritorio. [POR MEDIR]
- **Tiempo de render:** con Super Riso a calidad de exportación, un fotograma en iPad puede costar 100–300 ms: 30 s a 30 fps (900 fotogramas) serían 1,5–4,5 min. El modal da progreso y tiempo restante; Wake Lock evita que la pantalla se apague. Si el usuario cambia de app, Safari suspende la página y el export **se pausa** (no se corrompe, pero no avanza). [POR MEDIR]
- **Lienzo demasiado grande:** WebKit devuelve en blanco un lienzo que no cabe; `canvasFits` ya lo detecta y la opción sale desactivada, como en la captura.
- **P2 en iPad:** cambia el tamaño del lienzo vivo al alternar Plana ↔ 3D; hay que comprobar gestos (pellizco, doble toque del POI) con el lienzo desplazado dentro del contenedor. Los handlers usan `getBoundingClientRect` del lienzo, así que deberían seguir cuadrando. [POR CONFIRMAR]

## 5. Landing

La FAQ (`landing/en/index.html` l. 137 y 794, y su par en `es/`) no nombra OBS: recomienda «la grabación de pantalla del propio dispositivo» para la mejor calidad de vídeo. Con P1 + P2 eso deja de ser cierto: habrá que cambiar esa frase en EN y ES (lo señalo al cerrar, sin tocar la landing desde este hilo).
