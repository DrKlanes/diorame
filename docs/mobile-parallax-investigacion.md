# Modo diorama móvil — investigación

> 15 dic 2026 · estado del repo: v3.31.5 · documento de investigación, **nada implementado**.
> Marcas: **[VERIFICADO]** = leído en el código o en la fuente enlazada en esta sesión ·
> **[POR CONFIRMAR]** = hay que probarlo en dispositivo o en el código antes de fiarse ·
> **[SUPOSICIÓN]** = estimación mía sin medir.

## 0. Resumen ejecutivo

1. **Es viable y encaja con lo que ya hay.** La cámara de Cine proyecta cada capa con una escala y un desplazamiento (sin rotación ni lente es una transformación afín por capa). Eso permite rasterizar cada capa **una vez** con el renderer real y, por fotograma, solo mover ≤ 10 bitmaps. El pipeline pesado no corre nunca en el móvil.
2. **Sensor: `deviceorientation`, no Generic Sensor API.** Es lo único que existe en iOS Safari, Android Chrome, Firefox y Samsung Internet a la vez. En iOS exige `requestPermission()` dentro de un toque.
3. **Mapeo recomendado: desplazamiento lateral de la cámara con un plano de convergencia fijo** (equivale a una proyección off-axis para planos paralelos a la pantalla). Sin rotación. Es un Truck + Crane llevado con la mano, recentrado para que la escena no se salga del marco.
4. **Amplitud definida en pantalla, no en unidades de mundo:** «la capa que más se mueve recorre como mucho un P % del lado corto». Así el efecto se siente igual con 3 capas que con 10, y el margen que necesita el artista es un número fijo y predecible. De ahí sale la plantilla del editor.
5. **FX del MVP: los que se hornean por capa** (niebla de profundidad, desenfoque fijo, sombra entre capas) + viñeta. Coste por fotograma ≈ 0. Aberración cromática y brillo especular: fuera del MVP.
6. **Tres hallazgos del repo que condicionan el plan:**
   - El bloqueo móvil es solo `innerWidth < 768` (`hooks/useIsMobile.ts`) **[VERIFICADO]**: un teléfono grande en apaisado (≥ 768 px de ancho) pasa el filtro y monta el editor entero. El visor en apaisado obliga a cambiar ese criterio.
   - «Abrir enlaces compartidos» no existe sin servidor: un `.dior` pesa MB y la app es 100 % frontend. Lo que sí cabe: `.dior` alojados (los tuyos en `public/`, o una URL con CORS) y, en Android, compartir un archivo a la PWA instalada. En iOS solo el selector de archivos.
   - Los sensores exigen HTTPS: **no se puede probar en el teléfono contra `localhost`**. Igual que con el iPad, cada ronda de prueba en móvil es un push detrás de un parámetro de URL.
7. **Decisiones que son tuyas** (sección 11): criterio del bloqueo móvil, plano de convergencia y amplitud (a ojo), y si el visor abre WebGL en una v2 (hoy la regla del proyecto dice que no sin tu GO).

---

## 1. Viabilidad de sensores

### 1.1 Qué API usar

| API | iOS Safari | Android Chrome | Firefox Android | Samsung Internet | Veredicto |
|---|---|---|---|---|---|
| `deviceorientation` / `devicemotion` | Sí | Sí | Sí | Sí | **La única universal** |
| Generic Sensor (`RelativeOrientationSensor`, `Gyroscope`) | No | Sí | No | No | Descartada |

- **[VERIFICADO]** `deviceorientation`: soporte 96,98 % de uso global, Baseline «high» desde marzo de 2026 — [caniuse.com/deviceorientation](https://caniuse.com/deviceorientation).
- **[VERIFICADO]** Orientation Sensor (Generic Sensor): sin soporte en Safari, iOS Safari, Firefox ni Samsung Internet; solo Chromium — [caniuse.com/orientation-sensor](https://caniuse.com/orientation-sensor).
- Generic Sensor da cuaterniones limpios y frecuencia configurable, pero dejaría fuera iOS entero. No compensa mantener dos caminos: los ángulos de `deviceorientation` se convierten a matriz de rotación en 15 líneas (§2.1).

### 1.2 Permiso

- **[VERIFICADO]** `DeviceOrientationEvent.requestPermission()` devuelve `"granted"` / `"denied"`, exige *transient activation* (un toque o clic) y contexto seguro (HTTPS); sin gesto rechaza con `NotAllowedError` — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static).
- **[VERIFICADO]** En iOS es obligatorio desde iOS 13 — [dev.to](https://dev.to/li/how-to-requestpermission-for-devicemotion-and-deviceorientation-events-in-ios-13-46g2), [foro de Defold](https://forum.defold.com/t/how-to-force-safari-browser-to-allow-deviceorientation-permission-solved/75641).
- **[VERIFICADO, dato nuevo]** La tabla de compatibilidad de MDN (BCD 8.1.13, 15 dic 2026) da `requestPermission()` como soportado en **Chrome y Chrome Android desde la 152 (agosto de 2026)**, Edge 152, Opera Android 102; **no** en Firefox ni en Samsung Internet. **[POR CONFIRMAR]** si Chrome Android enseña de verdad un diálogo o resuelve `granted` sin preguntar.
- **Consecuencia de diseño (vale para todos):** un único camino de código — *si la función existe, se llama dentro del toque; si no existe, se escucha directamente*. Nunca se llama al cargar la página.
- **[POR CONFIRMAR en dispositivo]** Cuánto dura el permiso en iOS (por pestaña, por sesión de Safari o por sitio) y si tras un «No permitir» se puede volver a preguntar sin reiniciar Safari. Por eso el botón «Activar movimiento» tiene que existir siempre y el modo tiene que funcionar entero sin sensor.

### 1.3 PWA instalada frente a navegador

- **[POR CONFIRMAR]** Que el permiso de movimiento funcione y se recuerde en la PWA instalada en iOS. Precedente incómodo: en modo *standalone* iOS volvía a pedir el permiso de cámara en cada sesión — [WebKit bug 215884](https://bugs.webkit.org/show_bug.cgi?id=215884). Asumir que puede volver a preguntar cada vez.
- **[VERIFICADO]** Bloquear la orientación de pantalla (`screen.orientation.lock`) **no existe en iOS Safari**; en Chrome de escritorio siempre falla; en Android Chrome sí existe (MDN BCD `api.ScreenOrientation.lock`). No se puede contar con ello: el visor tiene que funcionar en vertical y en apaisado, y recalibrar al girar.
- **[VERIFICADO]** Screen Wake Lock (que la pantalla no se apague) está en Chrome Android 84+, Firefox 126+ e iOS Safari 16.4+; en la PWA instalada de iOS solo funciona desde iOS 18.4 (MDN BCD `api.WakeLock`). Hace falta: mirar inclinando el teléfono no cuenta como actividad y la pantalla se atenúa.
- **Navegadores dentro de apps** (Instagram, Telegram, WhatsApp): es donde se abrirá un enlace compartido. **[POR CONFIRMAR]** que el permiso de movimiento salga ahí; depende de cada app. Otra razón para que el arrastre con el dedo sea un modo de primera, no un parche.

### 1.4 HTTPS

- Producción (`diorame.dumaker.com`) ya es HTTPS. **El problema es el desarrollo:** `http://192.168.x.x:3000` desde el teléfono no es contexto seguro → sin sensores en iOS. Opciones: (a) probar en producción detrás de `?tilt=1` (mismo método que las rondas de iPad de Super Riso), (b) un túnel HTTPS al servidor de desarrollo. Recomiendo (a): cero infraestructura y ya es la rutina del proyecto.

---

## 2. Calidad del movimiento

> **CORRECCIÓN (v3.31.8, 15 dic 2026) [VERIFICADO con eventos simulados y test]:** la receta de §2.1 de abajo (seguir la normal de la pantalla, `n = R_refᵀ·R·(0,0,1)` y `atan2`) **está mal para el gesto más común** y no debe reimplementarse. Con el teléfono inclinado hacia atrás (beta ~60°) y girado a izquierda-derecha, la normal dibuja un cono: el eje horizontal se satura y aparece un movimiento vertical que nadie hizo (lo que Moisés vio en el Pixel 8a como «choca con algo invisible y pasa a moverse en vertical»). Lo correcto: el giro de la pose de referencia a la actual como **vector de rotación** (`refᵀ·now` → eje × ángulo), repartido por ejes del dispositivo; la parte sobre la normal (giro de volante) se descarta. `utils/tiltMath.ts`, `tiltAngles`.

### 2.1 De ángulos a inclinación útil

`deviceorientation` da tres ángulos de Euler: `alpha` (0–360, eje z), `beta` (−180…180, eje x, adelante/atrás), `gamma` (−90…90, eje y, izquierda/derecha) — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Device_orientation_events/Detecting_device_orientation) **[VERIFICADO]**.

**Trampa principal:** usar `beta` y `gamma` directamente. Con el teléfono casi vertical (como se sostiene de pie, `beta` ≈ 70–90°) `gamma` se vuelve inestable y salta de signo: es el bloqueo de cardán de los ángulos de Euler. Casi todos los demos web de parallax fallan ahí.

**Método recomendado:**
1. Convertir (`alpha`, `beta`, `gamma`) a matriz de rotación `R` (fórmula de la especificación W3C).
2. Guardar `R_ref` en el momento de calibrar (pose inicial = centro).
3. Calcular hacia dónde apunta ahora la normal de la pantalla, vista desde la pose de referencia: `n = R_refᵀ · R · (0,0,1)`.
4. `tiltX = atan2(n.x, n.z)`, `tiltY = atan2(n.y, n.z)`. Son pequeños, continuos y no dependen de cómo se sostenga el teléfono.
5. Rotar (`tiltX`, `tiltY`) por `screen.orientation.angle` (0/90/180/270): los ángulos del sensor van en ejes **del aparato**, no de la pantalla. Sin esto, en apaisado los ejes salen cruzados. `screen.orientation` existe en iOS desde 16.4 ([caniuse](https://caniuse.com/screen-orientation)) **[VERIFICADO]**; por debajo, `window.orientation`.

¿Por qué no solo el vector de gravedad (acelerómetro)? Porque con el teléfono vertical el gesto natural de «asomarse» es girarlo sobre el eje vertical, y eso no cambia la gravedad: no habría paralaje horizontal. Hace falta la orientación completa (giroscopio).

### 2.2 Calibración y recentrado

- **Pose inicial = centro:** `R_ref` se toma en el primer evento válido tras activar.
- **Recentrar con un toque:** doble toque → `R_ref = R` y la cámara vuelve al centro con una transición de ~250 ms (no de golpe).
- **Recalibrar solo:** al girar la pantalla y al volver de segundo plano (`visibilitychange`).
- **Retorno lento al centro (recomendado):** `R_ref` persigue a `R` muy despacio (constante de tiempo de 4–8 s). Si el usuario se recoloca en el sofá, la escena vuelve sola al centro en unos segundos en vez de quedarse pegada a un tope. De paso absorbe la deriva.

### 2.3 Deriva

Sin magnetómetro, `alpha` deriva (grados por minuto) **[SUPOSICIÓN, conocimiento general; medir]**. No pedir orientación absoluta (`requestPermission(true)` añade el magnetómetro, que aquí no aporta nada y mete saltos junto a metal). El retorno lento de §2.2 hace la deriva invisible: nunca llega a acumularse.

### 2.4 Filtros

| Filtro | Qué hace | Veredicto |
|---|---|---|
| Media / low-pass fijo | Quita temblor; añade retraso constante | Insuficiente: o tiembla o va con retraso |
| Complementario | Fusiona giroscopio + acelerómetro | Ya lo hace el sistema operativo antes de entregar el evento; rehacerlo no aporta |
| **One Euro (1 €)** | Low-pass con corte adaptativo: mucho filtro en quieto, poco al mover rápido | **Recomendado** |

- **[VERIFICADO]** One Euro Filter, Casiez, Roussel y Vogel, CHI 2012: corte bajo a baja velocidad (quita jitter), corte alto a alta velocidad (quita retraso); dos parámetros (`minCutoff`, `beta`) — [paper](https://gery.casiez.net/publications/CHI2012-casiez.pdf), [implementaciones](https://gery.casiez.net/1euro/).
- **[VERIFICADO, mismo paper]** Referencias de percepción: el jitter debería quedar por debajo de ~1 mm pico y el retraso total por debajo de ~60 ms; a un filtro le quedan 10–20 ms.
- ~40 líneas, sin dependencias. Valores de partida `minCutoff` 1,0 Hz, `beta` 0,02 **[SUPOSICIÓN: se calibran a ojo en el teléfono]**.

### 2.5 Límites de ángulo y respuesta

- Recorrido completo con **±12°** de inclinación (partida; rango razonable 10–15°). Más allá, saturación suave (`tanh`), nunca un tope seco: un tope seco se nota como «se ha roto».
- Respuesta lineal en el centro. Sin zona muerta: una zona muerta se siente como retraso.
- Dibujar con `requestAnimationFrame` leyendo el último valor filtrado; el evento del sensor solo guarda el dato. La frecuencia del sensor (~60 Hz) **[POR CONFIRMAR por dispositivo]** no tiene por qué coincidir con la pantalla: interpolar hacia el objetivo en cada fotograma.
- Pantallas de 120 Hz: limitar el visor a 60 fps (batería; el paralaje no gana nada visible).

---

## 3. Mapeo a la cámara

### 3.1 Cómo proyecta Cine hoy **[VERIFICADO en código]**

`canvas/renderLayerBody.ts` + `canvas/transformPoint.ts`:

```
shapeZ_i = z_i · layerSpacingFactor · CINEMATIC_DEPTH_MULTIPLIER(3)      (capas fijadas en 3D: sin ×3 y sin cámara)
dz_i     = shapeZ_i − (camera.z + viewZoomOffset)
s_i      = FL / (FL + dz_i)                      ← layerScale
pantalla = centro + (punto − camera.xy) · s_i · viewZoom + viewPan
```

Sin rotación (`camRot = 0`), sin Arco/Órbita y sin distorsión de lente, **cada capa es escala + traslación**. Mover la cámara `e` en X desplaza la capa `i` exactamente `−e · s_i` px. Los presets Truck y Crane ya son esto (`cinematicCamera.ts`: `x = poi + sin(t)·400`, `y = poi + sin(t)·400`).

### 3.2 Las tres opciones

| Opción | Qué se ve | Problema |
|---|---|---|
| A. Desplazar la cámara (Truck/Crane) | Paralaje correcto | Toda la escena se desliza hacia un lado: el encuadre se va |
| B. Rotar la cámara / orbitar | «Girar» el diorama | Las capas son planos: al rotar se delatan como cartulinas y exigen deformar cada capa (no es afín → no vale el bitmap horneado). El `camRot` de Cine es solo giro en el plano (roll), no sirve |
| **C. Off-axis / ventana** | El marco se queda quieto y el interior cambia de perspectiva | — |

### 3.3 Recomendación: C, que aquí es «A + un plano que no se mueve»

Para planos paralelos a la pantalla, la proyección off-axis (Kooima, *Generalized Perspective Projection* — [PDF](https://kooima.net/site/pdfs/gen-perspective.pdf) **[VERIFICADO que es la referencia estándar]**) se reduce a esto:

```
desplazamiento_i = e · (s_0 − s_i)        s_0 = escala del plano de convergencia
```

- La capa en el plano de convergencia no se mueve. Las de delante van en contra del ojo; las de detrás, a favor. Es lo que pasa al mirar por una ventana.
- No hay matrices nuevas ni se toca `transformPoint`: es la misma `s_i` de Cine con una resta.
- Sin rotación: nada delata que las capas son planas, y el bitmap horneado vale tal cual.
- Las capas fijadas en 3D (`locked3DLayers`) no se mueven: sirven de marco o passepartout sin escribir una línea. *(Cambiado en v3.31.66, decisión de Moisés: en el visor ninguna capa queda quieta; las fijadas recorren el 10 % de la que más, y se agrandan lo justo para no enseñar el borde.)*

**Dos mandos, ambos tuyos, a calibrar a ojo:**

- **Convergencia** (0 = capa del fondo quieta … 1 = capa frontal quieta). En el fondo: el fondo a sangre no necesita margen y los objetos de delante flotan sobre él (es lo que hacía el fondo de pantalla de iOS). En el frente: «caja» tras el cristal, pero el fondo es lo que más se mueve y lo que más margen pide. En medio: reparte el movimiento y reduce a la mitad el recorrido máximo. Partida: 0,35.
- **Amplitud P**: recorrido máximo en pantalla de la capa que más se mueve, como fracción del lado corto. Partida: 5 %. Con P fijado, `e_max = P · ladoCorto / max_i |s_0 − s_i|`: la amplitud se normaliza sola a cada escena.

Pose de reposo de la cámara: frontal y estática, la del preset Zoom/Arco en su centro (`x,y = punto de interés`, `z = centerZ + 1200`), con el `focalLength`, `viewZoomOffset` y `layerSpacingFactor` que el `.dior` ya guarda. Es decir: «lo que Cine enseña de frente», sin inventar encuadre.

**Vista previa gratis hoy:** Truck y Crane en Cine a velocidad baja enseñan cómo se abre tu escena con este tipo de movimiento (sin el recentrado).

---

## 4. FX baratos

Criterio (el de `CLAUDE.md` «FX: criterio de ingeniería gráfica»): tinta sobre papel es sustractiva; el coste en GPU móvil es dato de diseño; nada que exija una pasada a pantalla completa por capa y por fotograma.

Como la inclinación no cambia la distancia de las capas (la cámara solo se desplaza en X/Y), **todo lo que depende de la profundidad es constante por capa y se hornea una vez**.

| # | FX | Cómo | Coste por fotograma | ¿Se hornea por capa? | Fase |
|---|---|---|---|---|---|
| 1 | **Niebla de profundidad** (las capas lejanas se acercan al color del papel) | Al rasterizar cada capa, con la niebla de Cine | 0 | Sí | MVP |
| 2 | **Sombra entre capas** | Silueta de la capa, desenfocada, a ¼ de resolución; se pinta en `multiply` desplazada unos px **según la inclinación** | +1 `drawImage` pequeño por capa | Sí (la silueta); el desplazamiento es vivo | MVP si el spike lo aguanta; si no, v2 |
| 3 | **Desenfoque por profundidad fijo** | Cada capa se desenfoca una vez según su distancia al plano de foco (`canvas/dofBlur.ts` al hornear) | 0 (solo memoria) | Sí | MVP (apagado por defecto) |
| 4 | **Viñeta** | Un degradado radial pre-renderizado, una pasada final en `multiply` | 1 pasada | Global, una vez | MVP |
| 5 | Grano / papel | Ya va dentro de la textura de tinta horneada y del fondo de papel | 0 | Sí | MVP (gratis) |
| 6 | Respiración en reposo | El sway de `handheld` de Cine a intensidad mínima cuando no hay sensor ni dedo | 0 | — | MVP |
| 7 | Brillo especular / «cristal» según inclinación | Banda de degradado en `screen` que cruza al inclinar | 1 pasada | Global | v2, apagado por defecto |
| 8 | Aberración cromática | 3 pasadas tintadas a pantalla completa en Canvas 2D | Alto | No | **Descartada** |
| 9 | Lenticular (cambiar de imagen con el ángulo) | — | — | — | **Fuera**: es otra función (ver nota) |

Notas de criterio:
- **La sombra (2) es la que más «diorama físico» da**: cartulinas que proyectan sombra sobre la de detrás, y la sombra se mueve al inclinar. Es sustractiva (`multiply`), baja frecuencia (un desenfoque no engaña) y barata.
- **El brillo (7) aclara, y aclarar contradice la tinta sobre papel.** Solo es coherente leído como reflejo en un cristal delante del diorama. Riesgo real de quedar hortera; si se hace, lo juzgas tú con variantes lado a lado.
- **La aberración (8)** es un fenómeno de lente, y este modo es una ventana, no un objetivo. Además es la más cara en Canvas 2D.
- **Lenticular (9):** «inclinar para pasar fotogramas» encajaría con el modo animación (flipbook), pero es otra idea distinta. No la mezclo aquí.
- **Listón:** los valores de partida son míos y están sin ver. El aspecto se decide en tu teléfono, no con métricas.

---

## 5. Rendimiento

### 5.1 Presupuesto (60 fps = 16,7 ms por fotograma)

| Partida | Coste | |
|---|---|---|
| Sensor + filtro + cálculo de desplazamientos | < 0,1 ms | [SUPOSICIÓN segura: 20 operaciones] |
| Dibujo: fondo + ≤ 10 `drawImage` (+ ≤ 10 sombras a ¼) + viñeta | el 100 % del coste real | [POR MEDIR] |
| React | 0: el bucle escribe en refs, no despacha (misma regla que el tick de Cine) | [VERIFICADO como patrón del repo] |

Lo que cuesta es el **relleno**: píxeles pintados con mezcla por fotograma. Teléfono de 390×844 CSS con DPR limitado a 2 → 1,3 MP. Diez capas a pantalla completa = 13 MP por fotograma, ~0,8 Gpx/s a 60 fps. **[SUPOSICIÓN]** Un gama media actual lo sostiene; **no lo doy por bueno sin medirlo** (regla del proyecto: v3.30.11 salió [SIN MEDIR] y era 4–6 veces más lento).

Reducciones que no cambian la imagen:
1. **Recortar cada bitmap a la caja de su tinta.** La mayoría de las capas no cubren la pantalla: el relleno real suele ser una fracción.
2. **DPR máximo 2** (los teléfonos de DPR 3 pintarían 2,25 veces más píxeles sin ganancia visible en movimiento).
3. **Dibujar solo cuando algo cambia** (como `idleGuard` en Dibujar): teléfono quieto = 0 fotogramas = 0 batería.

### 5.2 Canvas 2D frente a WebGL (solo para este visor)

| | Canvas 2D | WebGL |
|---|---|---|
| Lo que hace falta (10 quads con `multiply`) | Sobra | Sobra, y más barato |
| Fidelidad con Cine | Mismos operadores de mezcla que el pipeline | Hay que reescribir la mezcla en shader y comparar |
| Extras | — | Desenfoque variable gratis (mipmaps), aberración barata, brillo por capa |
| Regla del proyecto | Dentro | **Fuera sin tu GO** (hoy solo Super Riso y pixel art abren WebGL) |
| Riesgos | Relleno en gama baja | Pérdida de contexto, otra ruta de código que mantener |

**Recomendación: Canvas 2D en el MVP.** Con capas horneadas es exactamente el caso en que Canvas 2D va bien. WebGL solo si el spike mide < 50 fps en tu gama media de referencia, o si en v2 quieres desenfoque que cambie con el zoom; y sería una decisión tuya explícita.

### 5.3 Caché de capas como bitmaps

- Una pasada de horneado al abrir: por cada capa visible, el renderer real la pinta sola (ya existe `renderLayerAlone` en `canvas/layersZip.ts`, lo usa «Capas ZIP») **[VERIFICADO que existe; POR CONFIRMAR en qué proyección pinta — ver spec]** a la resolución de pantalla × DPR × (1 + margen).
- Memoria: capa a pantalla completa con margen ≈ 2,2 MP × 4 bytes ≈ 9 MB; 10 capas ≈ 90 MB en el peor caso, bastante menos con el recorte. **[VERIFICADO]** iOS Safari tiene un tope de memoria total de canvas (384 MB en iOS 15, menos en versiones anteriores y según dispositivo) — [pqina.nl](https://pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/). Hay sitio, pero al salir del visor los lienzos se liberan a mano (`width = 0`).
- Zoom: el bitmap se reescala; al soltar el pellizco se vuelve a hornear a la resolución nueva (con la espera de lienzo si pasa de 1 s). Zoom máximo 2,5×.
- **Tiempo de horneado en el teléfono: [POR MEDIR].** En escritorio la miniatura de un `.dior` de 21 MB tarda ~0,45 s (REFERENCE §8); un teléfono puede tardar 5–10 veces más. Si pasa de ~3 s en dibujos normales, plan B en §10.4.

### 5.4 Batería y temperatura

- Dibujo bajo demanda (§5.1) + 60 fps máximo.
- `visibilitychange` → parar `rAF`, quitar el listener del sensor y soltar el Wake Lock.
- Wake Lock solo mientras hay movimiento reciente; se suelta a los 60 s de quietud.
- Sin partículas ni grano animado en el visor: son lo único de Cine que obliga a pintar siempre.

---

## 6. UX

### 6.1 Entrada al modo

- **En el teléfono:** la pantalla de bloqueo actual (`MobileBlockScreenV2`) gana una acción principal, «Ver un diorama»: escena de ejemplo + «Abrir un .dior». Las acciones de hoy (enviar enlace, vídeo, landing) se quedan debajo. El teléfono deja de ser una pared y pasa a ser un visor; **sigue sin poder dibujar** (restricción intencional intacta).
- **En tablet y escritorio:** v2, una entrada «Vista móvil» en Cine para previsualizar con el ratón (misma lógica, arrastre en vez de sensor). **Hecho en v3.31.43**: es el mismo botón «Diorama», en todos los equipos; el visor abre en una ventana con forma de dispositivo, el ratón inclina sin pulsar y arrastrar encuadra.
- **Por enlace:** `?ver=<nombre>` para escenas alojadas en `public/` (§10.3).

### 6.2 Permiso que no asuste

1. El diorama **ya se ve y ya se mueve** (respiración + arrastre con el dedo) antes de pedir nada.
2. Una píldora sobre la imagen: «Mueve el teléfono para mirar dentro» + botón **«Activar movimiento»**. Sin modal, sin texto legal.
3. El toque en ese botón llama a `requestPermission()`. Aparece el diálogo del sistema, ya con contexto.
4. Concedido → la píldora desaparece y la cámara pasa del dedo al sensor con una transición. Denegado → la píldora cambia a «Arrastra para mirar» y no se insiste (un icono discreto permite reintentar).
5. En Android sin `requestPermission`: si llegan eventos con datos, se activa solo y la píldora dice solo «Mueve el teléfono».

### 6.3 Gestos

| Gesto | Acción |
|---|---|
| Inclinar | Paralaje |
| Arrastrar con un dedo | Paralaje manual (se suma al sensor; al soltar vuelve suave al centro) |
| Pellizco | Zoom (1×–2,5×) |
| Arrastrar con dos dedos | Paneo para encuadrar (limitado al contenido) |
| Doble toque | Recentrar sensor + restablecer zoom y paneo |
| Toque simple | Mostrar/ocultar los controles (cerrar, claro/oscuro, movimiento sí/no) |

Un dedo = mirar, dos dedos = encuadrar: mismo reparto que Cine en táctil (1 dedo paneo, 2 órbita, pellizco zoom), adaptado. Todo con `pointer*` (regla de tablet del proyecto). Sin atajos de teclado como única vía.

### 6.4 Fallback sin giroscopio

Escritorio, tablets sin sensor, permiso denegado, navegadores dentro de apps: `deviceorientation` existe en casi todos los navegadores de escritorio pero no entrega datos. Detección: «ningún evento con valores no nulos en 500 ms» → modo arrastre. En escritorio con ratón: el puntero sobre el lienzo hace de inclinación (posición relativa al centro), sin clic.

### 6.5 Accesibilidad y mareo

- **`prefers-reduced-motion: reduce` → el sensor empieza apagado**, sin respiración, y el paralaje es solo por arrastre. El usuario puede activarlo a mano.
- **[VERIFICADO]** Precedente: el paralaje del fondo de iOS 7 provocó quejas de mareo ([CNET](https://www.cnet.com/tech/tech-industry/iphone-ipad-owners-complain-of-motion-sickness-due-to-ios-7/)) y Apple lo desactiva con «Reducir movimiento» ([Apple](https://support.apple.com/en-us/111781)).
- Lo que marea es el retraso y el movimiento grande: por eso amplitud contenida (P ≈ 5 %), retraso < 60 ms y un interruptor de movimiento siempre visible en los controles.
- Los controles con `aria-label` en las dos lenguas (`t()`, regla i18n del proyecto).

---

## 7. Plantilla del editor: «Preparar para paralaje móvil»

### 7.1 Cálculo

Entradas: relación de aspecto del teléfono (diseño: **9:19,5**; los reales van de 9:16 a 9:21), amplitud P, convergencia, y de la escena: Z de las capas visibles, `focalLength`, `viewZoomOffset`, `layerSpacingFactor`.

1. **Ventana en reposo** `V`: rectángulo con el aspecto del teléfono, centrado en el encuadre de Cine (el marco de Formato de Cine, `cinemaFormat`, si existe).
2. `s_i` de cada capa y `s_0` del plano de convergencia (§3.1, §3.3).
3. `e_max = P · ladoCorto(V) / max_i |s_0 − s_i|`.
4. **Margen de la capa i** (en unidades de dibujo de esa capa, por cada lado): `m_i = e_max · |s_0 / s_i − 1|`.
5. **Zona que la capa i debe cubrir** si va a sangre: `V` proyectada a su plano y ampliada `m_i`.

Como P se define en pantalla, **el margen de la capa más exigente es siempre P del lado corto**; las demás, menos; la del plano de convergencia, cero. La plantilla no necesita ser exacta por capa para ser útil: un único contorno «margen máximo» ya es correcto para todas.

Las dos orientaciones comparten centro:
- **Zona segura para ambas** = intersección de vertical y apaisado (un cuadrado central de lado = lado corto). Lo importante, ahí dentro.
- **Zona a cubrir** = unión de ambas (una cruz) + margen.

Esta matemática vive en **un módulo puro compartido por el visor y la plantilla** (`utils/parallaxFrame.ts`): si la plantilla y el visor usan la misma función, la plantilla no puede mentir.

### 7.2 Cómo mostrarla sin ensuciar

- Se apoya en lo que ya existe: el marco de Formato (tiradores, velo exterior, «ajustar a la vista»). La plantilla es una guía, no un marco nuevo que aprender.
- Tres trazos finos, sin rellenos: ventana vertical (continua), ventana apaisada (continua, más tenue), margen (discontinua). Una etiqueta pequeña en cada esquina («Vertical», «Apaisado», «Margen»).
- Es **estado de vista**: no entra en el historial ni en las exportaciones, y propongo que tampoco en el `.dior` ni en `isDirty` (como la rejilla). **[Decisión tuya]** si prefieres que se guarde con el dibujo.
- Un interruptor en el menú de Formato: «Guía de paralaje móvil». Activo en Dibujar y en Cine.
- Opcional v2: resaltar en la lista de capas las que no llegan a cubrir su zona (aviso, no bloqueo). **Descartado el 16 dic 2026: §7.3.**

### 7.3 El aviso de capas que no cubren: descartado (16 dic 2026)

Decisión de Moisés tras medirlo, antes de escribir código. **No se construye.**

- **Qué se midió.** El aviso sencillo: la caja de tinta de cada capa (`getLayerBoundingBox`, por píxeles) contra lo que la ventana enseña con el ojo en el tope (`reach`), con los mismos números con que `bakeScene` planifica cada bitmap. Lado a lado: «dentro» (la tinta acaba dentro de la ventana en reposo), «ok» (llega más allá del margen) o «corta». Sobre las dos escenas reales (la de ejemplo y `diorama-3d`), con la lente del visor (240 mm), en las cuatro formas de ventana de v3.31.43; después, los fotogramas reales (`drawViewerFrame`) con el ojo en los extremos, mirados a ojo.
- **Resultado: acierta un caso de tres [VERIFICADO, Chrome 156, local].**
  - Acierto: ejemplo en móvil vertical, las colinas cortas por la izquierda (29 px de 129 de margen) → se ve un corte vertical recto con cielo al lado.
  - **Hueco que no ve:** misma escena, con el ojo abajo aparece una banda de cielo entre las colinas y la roca. El borde de las colinas está DENTRO de la ventana, tapado en reposo por una capa de delante; al inclinar, la de delante se aparta y lo destapa. Comparar cajas con la ventana no puede verlo, y es el defecto más visible de la escena.
  - **Falsa alarma:** `diorama-3d`, en las cuatro formas, marca capas cortas (las dos del fondo, por 106–242 px; en móvil vertical, otras dos por 10–17 px) y en pantalla no hay nada que ver: son capas de formas sueltas cuya caja cruza el borde sin ningún corte.
- **Por qué no se arregla afinando.** El defecto real no es «la caja no llega» sino «un corte recto de tinta queda a la vista al inclinar», por el borde de la ventana o porque lo destapa otra capa. Detectarlo pide mirar píxeles y decidir qué es un corte y qué un objeto: trabajo incierto para un aviso que, si se equivoca, deja de creerse.
- **Lo que ya lo resuelve.** Desde v3.31.43 el autor ve su dibujo en el visor del ordenador con forma de móvil, y el ratón en el borde de la ventana lleva el ojo al tope: los dos huecos de la escena de ejemplo se ven en segundos. Es la recomendación de Apple para tvOS (previsualizar siempre), ya cumplida.
- **Alternativas que se dejaron sobre la mesa:** un botón que lleve el ojo solo a los cuatro extremos (no detecta, no puede mentir; valor marginal donde hay ratón) y un detector de cortes por píxeles. Ninguna está pedida.

Referente directo: las imágenes por capas de tvOS. **[VERIFICADO]** Apple pide de 2 a 5 capas, fondo opaco, y «dejar una zona segura alrededor de las capas frontales» porque al moverse y escalar se recortan; y recomienda previsualizar siempre — [HIG, Images › tvOS](https://developer.apple.com/design/human-interface-guidelines/images). Es exactamente este problema, resuelto con plantilla + previsualizador.

---

## 8. Referentes

| Referente | Qué hace bien | Qué evitar | Fuente |
|---|---|---|---|
| **Fondo de pantalla con paralaje de iOS 7** | Movimiento mínimo, fondo detrás de los iconos, vuelve al centro | Salió sin interruptor claro → quejas de mareo; hubo que añadir «Reducir movimiento» | [CNET](https://www.cnet.com/tech/tech-industry/iphone-ipad-owners-complain-of-motion-sickness-due-to-ios-7/), [Apple](https://support.apple.com/en-us/111781) [VERIFICADO] |
| **Imágenes por capas de tvOS** | Capas 2D reales + paralaje + brillo; zona segura documentada; herramienta de previsualización. «El paralaje está pensado para ser casi imperceptible» | — | [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/images) [VERIFICADO] |
| **Facebook 3D Photos (2018)** | Responde a inclinar, a tocar **y al scroll**: nunca depende solo del sensor. Se describe como «ventana a un pequeño diorama» | Malla desde mapa de profundidad: bordes estirados al asomarse. Diorame no tiene ese problema (capas reales), pero sí el del borde de capa → plantilla | [TechCrunch](https://techcrunch.com/2018/06/07/how-facebooks-new-3d-photos-work/) [VERIFICADO] |
| **Head-coupled perspective** (Johnny Lee con el Wiimote, 2007; Kooima 2008) | El efecto ventana de verdad: el marco quieto, el interior cambia | Necesita saber dónde está el ojo; el giroscopio solo lo aproxima (inclinar ≠ mover la cabeza). Por eso amplitud corta | [Kooima](https://kooima.net/site/pdfs/gen-perspective.pdf) [VERIFICADO el paper; lo de Lee, conocimiento general] |
| **Amazon Fire Phone «Dynamic Perspective» (2014)** | Seguimiento de cabeza con 4 cámaras | Se percibió como truco sin utilidad; el producto fracasó. Lección: el efecto no es el producto, el dibujo sí | [Conocimiento general, no verificado en esta sesión] |
| **Looking Glass** | Profundidad real sin gafas | Es hardware (pantalla multivista); no es comparable con inclinar un teléfono | [Conocimiento general] |
| **Cartas holográficas en CSS** (p. ej. las de Pokémon de simeydotme) | Brillo especular por inclinación muy convincente | Es estética de cromo; ejemplo de lo fácil que es pasarse | [Conocimiento general] |
| **Apps lenticulares / LucidPix / Fyuse** | Popularizaron inclinar para ver | Suelen usar profundidad generada por IA → fuera de la filosofía de Diorame | [Conocimiento general] |

Patrón común de los que funcionan: **movimiento pequeño, marco estable, siempre una segunda vía de interacción, interruptor a la vista.**

---

## 9. Riesgos y trampas

| # | Riesgo | Cómo evitarlo |
|---|---|---|
| 1 | Usar `beta`/`gamma` crudos → saltos con el teléfono vertical | Matriz de rotación + normal relativa (§2.1). Test unitario con poses verticales |
| 2 | Ejes cruzados en apaisado | Rotar por `screen.orientation.angle`; probar las 4 orientaciones en dispositivo |
| 3 | Llamar a `requestPermission()` fuera de un toque (o tras un `await`) → `NotAllowedError` silencioso | La llamada es la primera línea del handler del botón, antes de cualquier `await` |
| 4 | Permiso denegado sin salida | El modo funciona entero con el dedo; reintento discreto |
| 5 | No poder probar en `localhost` desde el teléfono (HTTPS) | Rondas en producción tras `?tilt=1`, por lotes; confirmar versión servida (trampa del service worker ya documentada en CLAUDE.md) |
| 6 | Bordes de capa visibles al asomarse | Plantilla (§7) + convergencia cerca del fondo + P contenido |
| 7 | Relleno excesivo en gama baja → < 60 fps y calor | Recorte a tinta, DPR ≤ 2, dibujo bajo demanda; medir en el spike antes de construir nada más |
| 8 | Tope de memoria de canvas en iOS (384 MB) | Presupuesto de §5.3; liberar lienzos al salir; no guardar variantes que no se usan |
| 9 | Horneado lento de `.dior` grandes en el teléfono | Medir; espera de lienzo; plan B «paquete de visor» (§10.4) |
| 10 | El teléfono en apaisado monta el editor (≥ 768 px) | Cambiar el criterio del bloqueo móvil (decisión tuya, §11) |
| 11 | La pantalla se apaga mientras se mira | Wake Lock con caducidad |
| 12 | Mareo | P ≈ 5 %, retraso < 60 ms, `prefers-reduced-motion`, interruptor visible |
| 13 | Diferencias de aspecto entre el visor y Cine (mezcla, modo oscuro) | Hornear con el renderer real y copiar el operador de mezcla de `composeLayer.ts`; comparar un fotograma con la exportación PNG de Cine |
| 14 | Navegadores dentro de apps sin sensor | Fallback de arrastre es modo de primera |
| 15 | Convertirlo en otra app (galería social, enlaces con backend, efectos de cromo) | Fuera de alcance explícito en la spec |
| 16 | Tocar el núcleo de render | El visor no llama a `renderFrame` ni vive en `StrataCanvas`; solo usa el renderer para hornear, como ya hacen miniaturas y Capas ZIP |
| 17 | Peso del visor en datos móviles (texturas de papel 7,1 MB + grunge 12,8 MB en caché de ejecución) | El visor usa un papel ligero propio o color plano; **[POR CONFIRMAR]** qué arrastra el renderer al importarlo |
| 18 | Medir en el simulador del navegador de escritorio | No simula ni el sensor real ni la GPU: solo vale el teléfono |

---

## 10. Propuesta final

### 10.1 Arquitectura mínima

**Nada de esto toca `renderFrame`, `StrataCanvas.tsx`, `buildRenderContext`, el formato `.dior` ni el contrato de `dior-render.js`.**

| Módulo nuevo | Destino | Contenido | Tests (Vitest, Node) |
|---|---|---|---|
| `tiltMath.ts` | `src/utils/` | Euler → matriz, normal relativa, remapeo por orientación de pantalla, saturación suave. Puro | Sí: poses verticales, 4 orientaciones, continuidad |
| `oneEuroFilter.ts` | `src/utils/` | El filtro, ~40 líneas. Puro | Sí |
| `parallaxFrame.ts` | `src/utils/` | `s_i`, `s_0`, `e_max`, desplazamientos por capa, rectángulos de la plantilla. Puro. **Fuente única de visor y plantilla** | Sí |
| `tiltInput.ts` | `src/utils/` | Permiso, listener, calibración, retorno al centro, detección de «sin datos». Sin React | — |
| `useTilt.ts` | `src/hooks/` | Ciclo de vida (montar/desmontar, `visibilitychange`, Wake Lock) | — |
| `viewer/DioramaViewer.tsx` | `src/components/strata/viewer/` | Shell: lienzo, bucle bajo demanda, controles | — |
| `viewer/bakeLayers.ts` | ídem | Hornea cada capa visible con el renderer real → bitmaps recortados (+ niebla, + desenfoque, + silueta de sombra) | — |
| `viewer/drawViewerFrame.ts` | ídem | Composición por fotograma: fondo, capas desplazadas, sombras, viñeta. Puro respecto a refs | — |
| `viewer/viewerGestures.ts` | ídem | Pellizco, dos dedos, doble toque, arrastre | — |
| Guía del editor | junto al dibujo del marco de Formato | Los tres contornos de §7.2 | `parallaxFrame` ya cubre la matemática |

**Se reutiliza de Cine:** la fórmula de proyección y sus constantes (`CINEMATIC_DEPTH_MULTIPLIER`, `layerSpacingFactor`, `focalLength`, `viewZoomOffset`, `NEAR_CLIP`), `locked3DLayers` y `hiddenLayers`, el punto de interés como centro, la niebla, `dofBlur.ts`, el sway de `handheld`, `renderLayerAlone`, el cargador de `.dior` en worker (`diorLoader`), la espera de lienzo, `isDarkMode` del proyecto, `cinemaFormat` como encuadre.

**El visor se carga como chunk aparte** (lazy) desde la pantalla móvil: el teléfono no descarga el editor.

### 10.2 Fases

| Fase | Qué | Complejidad | Sale de aquí |
|---|---|---|---|
| **0 · Spike** | Página oculta `?tilt=1`: la escena de ejemplo horneada, sensor + filtro + desplazamiento, **todas las variables en pantalla** (ángulos, fps, ms de dibujo, MB) y mandos por URL (P, convergencia, `minCutoff`, `beta`, ángulo máximo). Sin UI bonita | **S** (1 sesión + 1–2 rondas en tu teléfono) | ¿Se siente bien? ¿Aguanta 60 fps? ¿Cuánto tarda el horneado? **Si no convence aquí, se para sin haber gastado nada** |
| **1 · MVP** | Visor en el teléfono: entrada desde la pantalla móvil, ejemplo + abrir `.dior`, permiso suave, gestos, claro/oscuro, fallback de arrastre, reducción de movimiento, niebla + viñeta (+ sombra si el spike la aprueba), nuevo criterio de bloqueo | **M** (3–5 sesiones) | El modo existe y se puede enseñar |
| **2 · Plantilla** | «Guía de paralaje móvil» en Formato (Dibujar y Cine) | **S–M** (1–2 sesiones) | El artista puede preparar un dibujo a propósito |
| **3 · v2** | `?ver=<nombre>` con escenas tuyas en `public/`; «Vista móvil» en Cine de escritorio/tablet; compartir archivo a la PWA en Android (`share_target`); desenfoque fijo con selector de capa en foco; aviso de capas que no cubren | **M** | Gancho de difusión |
| **4 · Opcional** | WebGL para el visor (con tu GO), brillo de cristal, paquete de visor | **L** | Solo si las fases anteriores lo piden |

**Estado de la fase 3 (16 dic 2026).** Hecho: `?ver=<nombre>` (v3.31.30) y «Vista móvil» en escritorio y tablet (v3.31.43). Descartado tras probarlo en dispositivo: el desenfoque con capa en foco (retirado en v3.31.39). Descartado tras medirlo, sin construir: el aviso de capas que no cubren el encuadre (§7.3). Hecho, pendiente de prueba en dispositivo: recibir un `.dior` por «Compartir» en Android (v3.31.45, §9). Queda: «Enviar al móvil» (§15), que exige antes una prueba de conexión en dispositivo: la página de prueba está publicada (v3.31.44, §15.1) y faltan los números de Moisés.

### 10.3 Sobre «abrir enlaces compartidos»: lo que hay de verdad

- Sin servidor no hay «sube tu dibujo y comparte el enlace». Meter el `.dior` en la URL es inviable (MB).
- **Hecho en v3.31.30:** `?ver=<nombre>` abre una escena de `constants/viewerScenes.ts` (la primera, `?ver=diorama-3d`). Estudio de «enviar al móvil»: §15.
- **Lo que sí funciona sin backend:**
  - Escenas alojadas por ti en `public/` → `diorame.dumaker.com/?ver=bosque`. Sirve para la landing, redes y el modal de bienvenida. Es el gancho real y es barato.
  - `?ver=<URL>` a un `.dior` con CORS abierto (GitHub Pages lo sirve con `Access-Control-Allow-Origin: *` **[VERIFICADO en REFERENCE §8 para el propio sitio]**). Para usuarios técnicos; v2 como mucho.
  - Android, PWA instalada: `share_target` en el manifest → «Compartir → Diorame» desde el gestor de archivos. **Hecho en v3.31.45** (REFERENCE.md §8 y Apéndice C): el archivo se abre en el visor, nunca en el editor. **[POR CONFIRMAR en dispositivo]** que Android ofrezca la app con un `.dior` (viaja como `application/octet-stream`; si no sale, la alternativa es aceptar `*/*`). **[VERIFICADO, informe 561685220 de Chromium]** Chrome 153–155 para Android entregaba las comparticiones sin el archivo; arreglado en 154 para Android 15+, y en octubre de 2026 para Android ≤ 14 con reinstalación de la app. **[VERIFICADO]** Solo Chromium; WebKit no lo ha implementado — [WebKit bug 194593](https://bugs.webkit.org/show_bug.cgi?id=194593), [Chrome](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target).
  - iOS: solo el selector de archivos dentro de la app (`file_handlers` tampoco existe en iOS, ya documentado en REFERENCE §8).

### 10.4 Plan B si hornear en el teléfono es lento

Un «paquete de visor» exportado desde el editor: las capas ya rasterizadas (WebP con alfa) + un JSON con sus Z y la cámara. El teléfono no ejecutaría el renderer: carga instantánea, visor diminuto, aspecto idéntico garantizado. Coste: un formato de archivo más, y eso va contra la simplicidad. **No lo propongo de entrada**; solo si el spike mide un horneado inaceptable.

---

## 11. Decisiones que necesito de ti

> **Fase 3, primera pieza (15 dic 2026; v3.31.25–28).** Botón «Diorama» junto a Dibujar y Cine (solo táctil): abre el visor con el dibujo en curso, sin guardar. La lente de apertura sigue la vista (regla de Moisés, `utils/viewerLens.ts`): Dibujar y «Plana» con la lente de Dibujar (600 mm en el visor), Órbita con la del proyecto, el resto de presets con 240 mm [240 POR CALIBRAR a ojo]. Con el visor abierto el editor no repinta ni atiende atajos. Pendiente de la fase 3, sin GO: escenas con enlace `?ver=<nombre>`, aviso de capas que no cubren, `share_target` en Android. Todo esto, sin verificar en dispositivo.

> **Guía retirada (v3.31.23, veredicto de Moisés, 15 dic 2026):** «no la entiendo… no veo nada diferente a la vista de formato». La guía por capa de §7 no se construye de nuevo sin otra idea: el marco de Formato es la referencia de quien dibuja, y el visor abre en él.

> **Fase 2 (GO de Moisés, 15 dic 2026; v3.31.21).** Ancla = marco de Formato (decisión suya: «si ya tenemos el formato, usémoslo»). El visor abre con el marco sobre el plano de convergencia, recortado a la pantalla; la guía del editor (RETIRADA en v3.31.23, ver nota de arriba) dibujaba, para la capa activa, móvil vertical y tablet horizontal más el margen de inclinación, con la misma función que el visor (diferencia medida contra `bakeScene`: 1e-13). El interruptor de la guía es preferencia del dispositivo; lo que garantiza la vista es el marco, que ya va en el `.dior` (punto 3 de abajo: resuelto así). [POR CONFIRMAR en dispositivo: el plano de anclaje.] Descartado midiendo: anclar a la capa 0 (en el ejemplo es una capa fijada, escala 1: la guía salía al 59 % del marco y sin margen) y copiar lo que enseña Cine dentro del marco (depende del zoom de Dibujar y del tamaño del escenario: no es reproducible desde el archivo).

> **Fase 1 en marcha (GO de Moisés, 15 dic 2026; primera entrega en v3.31.15).** El spike queda validado por él en Pixel 8a e iPad. Hecho: visor de producto (`viewer/DioramaViewer.tsx`), entrada «Ver un diorama» en el teléfono (desde v3.31.19, «Asómate a un diorama»), `?ver=1` en cualquier dispositivo, abrir un `.dior`, controles y gestos. Respecto a la spec de §12 cambian, por sus decisiones: sin niebla ni sombras, zoom 1–4× (no 2,5×), focal 100–600 mm como control propio, «Recalibrar» siempre a mano. Lo que falta de la fase 1 está en `docs/ux-debt.md`. **Decidido (15 dic 2026, v3.31.16): la tablet entra por la bienvenida**, y la escena de ejemplo abre con zoom sobre el mago (300 mm entonces; desde v3.31.18, valores de Moisés por orientación: 600 mm apaisado, 382 mm vertical). Sigue abierto si el encuadre de apertura de un dibujo propio se guarda en el `.dior` (fase 2).

> **Petición de Moisés (15 dic 2026, tras v3.31.9): la distancia focal es un ajuste del visor, junto al zoom y el paneo.** En Diorame cambiar la focal es una forma fundamental de disfrutar la escena: acerca visualmente las capas (teleobjetivo) o las separa (gran angular). En el spike desde v3.31.10 (deslizador 24–300 mm, el rango de Cine). Pendiente de su veredicto y de decidir el gesto / control definitivo. **iPad (v3.31.9): el movimiento es correcto con los ejes girados +90°** [VERIFICADO por él]; causa hallada y corregida en v3.31.11: Safari en un iPad apaisado da `screen.orientation.angle` 0 (tipo `landscape-primary`) y `window.orientation` 90; se lee primero `window.orientation`. **Recordatorio de Moisés (15 dic 2026): el visor debe tener zoom táctil, algo de paneo y ajuste de posición** (§6, «un dedo = mirar, dos dedos = encuadrar»); en el spike desde v3.31.13 (pellizco, dos dedos, «Encuadre 1:1»); «funciona genial» en Pixel e iPad [VERIFICADO por él, v3.31.13]. Focal del visor: 24 mm sobra, y pide más de 300 mm por arriba (100–600 desde v3.31.14, tope por confirmar). iPad con v3.31.12: ejes correctos en cualquier posición sin botón [VERIFICADO por él].

> **Veredicto de Moisés tras la 3.ª ronda (Pixel 8a, v3.31.8, 15 dic 2026):** «gran mejora», buena base. La variante que mejor se siente: amplitud 0.16 con convergencia 0.7 (el frente casi quieto, el fondo es lo que se mueve). **Bruma y sombras: no le gustan** — fuera de los valores de partida; no proponerlas para el MVP. **Pide un botón de recalibrar también en la versión final.**

> **Decidido por Moisés (15 dic 2026): el visor es para móvil Y tablet**, con el giroscopio de cada uno; en tablet se espera aún más efecto. No es «modo móvil»: es un visor de diorama para cualquier dispositivo con sensor (y arrastre donde no lo haya). Consecuencias: la guía del editor necesita formatos de tablet además de los de teléfono; el horneado en tablet pide más memoria (lienzo de hasta ~2732 × 2048 a DPR 2 por capa, frente al tope de ~384 MB de lienzos de iOS: medir en iPad antes de fijar el DPR); y el visor no depende del bloqueo de móvil (decisión 1, ya hecha en v3.31.6: bloquea el EDITOR en teléfonos, no el visor). [POR CONFIRMAR en iPad: permiso, signo de ejes, memoria y fps.]

1. **Bloqueo móvil.** Hoy: ancho < 768 px. Propuesta: «teléfono» = lado corto de la pantalla < 600 px (no cambia al girar). Efecto secundario: un teléfono grande en apaisado dejaría de entrar al editor (hoy entra, probablemente sin querer). ¿De acuerdo?
2. **Convergencia y amplitud.** Se deciden en tu teléfono con los mandos del spike. Yo solo pongo valores de partida.
3. **La guía, ¿se guarda en el `.dior`?** Propongo que no (estado de vista).
4. **WebGL para el visor:** fuera del MVP. Solo lo volvería a plantear con números del spike.
5. **Orden:** recomiendo Fase 0 antes de comprometer nada más. Es una sesión y responde a las tres dudas que importan (sensación, fps, horneado).

---

## 12. Spec del MVP para Claude Code

> Se entrega **por fases**. No empezar la Fase 1 sin el veredicto de Moisés sobre la Fase 0.

### Contexto

Diorame (ver `CLAUDE.md` y `src/REFERENCE.md` §6, §7, §8, §10 «Render Pipeline Architecture»). Se añade un visor de `.dior` para teléfono donde la cámara responde a la inclinación. Investigación completa: `docs/mobile-parallax-investigacion.md`. Leer antes de escribir código: `canvas/transformPoint.ts`, `canvas/renderLayerBody.ts` (líneas del cálculo de `shapeZ`, `dz`, `layerScale`, `layerOpacity`), `canvas/cinematicCamera.ts`, `canvas/layersZip.ts` (`renderLayerAlone`), `canvas/composeLayer.ts`, `canvas/diorRender.ts`, `hooks/useIsMobile.ts`, `modals/MobileBlockScreenV2.tsx`, `utils/diorLoader.ts`.

### Reglas duras

- **No tocar:** `renderFrame`, `StrataCanvas.tsx`, `buildRenderContext`/`RenderContext`, `dior-render.ts` y su build, el formato `.dior`, `tests/` existentes. Si algo de esto parece necesario: PARAR y reportar.
- Canvas 2D únicamente. Nada de WebGL.
- Máximo 400 líneas por archivo, tabs, sin abstracciones especulativas.
- Todo texto visible con claves en `en.ts` y `es.ts` (`npm test` → `i18nParity`).
- Entrada con `pointer*`. Nada accesible solo por teclado.
- El bucle del visor no despacha acciones: refs y `requestAnimationFrame` bajo demanda.
- `requestPermission()` se llama en la primera línea del handler del botón, antes de cualquier `await`.
- Si algo se resiste 2–3 veces: PARAR y reportar con los datos leídos, no sondear a ciegas.

### Fase 0 — Spike (`?tilt=1`)

**Objetivo:** que Moisés juzgue en su teléfono la sensación, y obtener tres números (fps, ms de dibujo, s de horneado).

1. `src/utils/tiltMath.ts`, `src/utils/oneEuroFilter.ts`, `src/utils/parallaxFrame.ts` (puros) + sus tests en `tests/` (archivos nuevos; no se modifica ninguno existente).
   - `parallaxFrame`: entradas `{ layers: { z, locked }[], focalLength, viewZoomOffset, layerSpacingFactor, cameraZ, viewport: { w, h }, amplitude P, convergence c }` → `{ scales s_i, s0, eMax, offsetFor(i, tiltX, tiltY), guideRects }`. La `s_i` debe coincidir con `layerScale` de `renderLayerBody.ts` para la rama de Cine sin animación: comprobarlo en un test con valores sacados del código.
   - `tiltMath`: test obligatorio con `beta` = 80–100° (teléfono vertical) barriendo `gamma`: la salida no puede saltar.
2. Antes de hornear, **leer** en qué proyección pinta `renderLayerAlone`. Se necesita cada capa en su propio plano a escala conocida (sin el paralaje de Dibujar entre capas). Si no lo da tal cual, buscar el camino mínimo (p. ej. `renderDior`/`renderSnapshot` con una sola capa visible) y reportar cuál se eligió y por qué. Verificar que el horneado da el mismo aspecto de tinta que Cine comparando una capa con la exportación «Capas ZIP».
3. Página del spike (ruta por parámetro, fuera del árbol del editor, chunk lazy): carga la escena de ejemplo, hornea, y pinta con `drawViewerFrame` (fondo de papel plano del tema + capas con el operador de mezcla que use `composeLayer.ts` en claro y en oscuro).
4. Botón «Activar movimiento» → permiso → sensor. Arrastre con un dedo como alternativa. Doble toque recentra.
5. **HUD siempre visible:** `alpha/beta/gamma`, `tiltX/tiltY` crudo y filtrado, ángulo de pantalla, fps, ms del último dibujo, nº de capas, MB de bitmaps, segundos de horneado, estado del permiso.
6. **Mandos por URL** (para que Moisés calibre): `p` (amplitud, def. 0.05), `conv` (0–1, def. 0.35), `ang` (grados para recorrido completo, def. 12), `mc` y `beta` (One Euro, def. 1.0 / 0.02), `ret` (s de retorno al centro, def. 6; 0 = apagado), `dpr` (tope, def. 2), `shadow` (0/1), `fog` (0/1).
7. Verificación antes de entregar: `npm test`, `npm run build` (la guardia de build en verde: el spike no entra en el precache si pesa; reportar el tamaño del chunk), y en escritorio con el fallback de ratón: captura del lienzo moviéndose. Declarar explícitamente lo que **no** se ha podido verificar sin teléfono (sensor, fps reales, permiso en iOS).
8. Entrega: push tras verde (regla del proyecto), y a Moisés la URL con 3–4 combinaciones de mandos para probar en una sola ronda, pidiéndole además los tres números del HUD.

**Criterio de éxito (lo decide Moisés):** se siente como asomarse a una caja; no tiembla en quieto; no va con retraso al mover; ≥ 55 fps en su teléfono; horneado ≤ 3 s en la escena de ejemplo.

### Fase 1 — MVP (solo tras el GO de la Fase 0)

1. **Criterio de teléfono** (decisión 1 de §11, confirmar antes): nuevo hook o ampliación de `useIsMobile` con lado corto < 600 px. Reportar qué dispositivos cambian de lado respecto a hoy.
2. **Entrada:** `MobileBlockScreenV2` gana «Ver un diorama» (primaria). Abre `viewer/DioramaViewer.tsx` (lazy) con la escena de ejemplo y un botón «Abrir un .dior» (input sin `accept` en iOS, como en v3.25.1; carga con `startDiorLoad`; archivos > 50 MB rechazados como hoy).
3. **Encuadre de reposo:** `cinemaFormat` si existe; si no, la caja de tinta + 4 % (`frameOf`). Ajuste «cubrir» a la pantalla. Recalcular y volver a hornear al girar.
4. **Cámara:** pose frontal (punto de interés, `centerZ + 1200`) con la óptica del `.dior`. Capas ocultas fuera; capas fijadas en 3D quietas.
5. **Gestos** de §6.3 en `viewer/viewerGestures.ts`. Zoom 1–2,5× con re-horneado al soltar (espera de lienzo si > 1 s).
6. **Permiso** según §6.2; `prefers-reduced-motion` según §6.5; detección de «sin datos en 500 ms» → arrastre.
7. **Controles** (aparecen con un toque, se ocultan solos): cerrar, claro/oscuro (parte del `isDarkMode` del proyecto; no se guarda), movimiento sí/no, recentrar.
8. **FX:** niebla horneada (misma fórmula que Cine), viñeta, y sombra entre capas si la Fase 0 la aprobó. Sin partículas, sin grano animado, sin Super Riso.
9. **Ciclo de vida:** parar `rAF` y sensor en segundo plano; Wake Lock con caducidad de 60 s; liberar bitmaps al cerrar.
10. **Knobs que quedan para Moisés** tras `?tilt=1`: los de la Fase 0. Los valores por defecto del producto son los que él elija.
11. **Verificación:** `npm test`, `npm run build`, typecheck; comparación de un fotograma del visor (inclinación 0) con el PNG de Cine del mismo encuadre — mismo aspecto de tinta y de mezcla en claro y en oscuro; lista explícita de lo no verificable sin teléfono. Documentación en el mismo commit: changelog de REFERENCE (Apéndice C), filas nuevas de §10, y `docs/ux-debt.md` si queda deuda.

**Fuera de alcance (no hacer aunque parezca fácil):** dibujar o editar en el teléfono, galería en línea, enlaces con backend, WebGL, aberración cromática, brillo especular, cambios en Cine de escritorio, formato de archivo nuevo, la plantilla del editor (es la Fase 2).

---

## 13. Lo que no sé

- Cuánto dura el permiso de movimiento en iOS y qué pasa tras denegarlo (Safari, PWA instalada, navegadores dentro de apps).
- Si Chrome Android 152+ enseña diálogo de permiso.
- Los fps reales de 10 capas con mezcla en un gama media, y el tiempo de horneado en teléfono.
- Qué arrastra el renderer al importarlo desde un chunk aparte (peso, texturas).
- En qué proyección pinta hoy `renderLayerAlone`.
- La frecuencia real del sensor por dispositivo.

Todo ello lo responde la Fase 0.

---

## 14. FX del visor: selección (16 dic 2026, v3.31.30)

Decisión vigente de Moisés: **ni bruma ni sombras en el visor; solo FX baratos.** La tabla de §4 queda como historia (sus filas 1 y 2 están vetadas). Candidatos pedidos: distorsión, partículas, wiggle y grunge.

| FX | Veredicto | Cómo va en el visor | Coste | Código |
|---|---|---|---|---|
| **Wiggle (stop motion)** | Dentro | Cada CAPA horneada se desplaza unos px, 4 veces por segundo (en el editor tiembla cada trazo; aquí eso obligaría a rasterizar de nuevo) | Ningún dibujo extra: los mismos `drawImage`, 4 fotogramas/s | `shapeWiggle` del editor, con una semilla por capa |
| **Grunge** | Dentro | Una pasada `overlay` sobre el fotograma terminado, nueva postura cada 350 ms, como `applyGrunge`; desde v3.31.31 siempre con la fuerza del nivel bajo de Cine (15 %), decisión de Moisés | 1 pasada a pantalla completa por fotograma dibujado (~3/s en reposo). Textura propia: `public/viewer/grunge.webp`, 2880 × 2160, 2,2 MB (la del editor pesa 13 MB y ~100 MB descodificada); solo se pide si el dibujo trae grunge | Aritmética de `applyGrunge`, versión ligera |
| **Partículas** | Dentro | Las 700 del editor, pintadas entre capas con la proyección de cada capa | El visor deja de dibujar «solo si algo se mueve» y pasa a ≤ 30 fotogramas/s mientras estén activas: es el único de los tres que gasta batería de forma continua | `createParticles` y `renderParticles` del editor, sin cambios |
| **Distorsión de lente** | **Fuera** | En el editor deforma cada punto al proyectarlo. Sobre bitmaps horneados exigiría una malla o una pasada WebGL: ni barata ni permitida (ningún FX abre WebGL sin decisión de Moisés) | — | — |

- **Activación: los FX del propio `.dior`** (interruptor maestro incluido), con sus valores. El artista decide el aspecto en Cine; el visor no tiene panel, solo un botón para quitarlos y ponerlos, visible si el dibujo trae alguno de los tres. Con «reducir movimiento» en el sistema arrancan apagados. Motivo: un selector propio serían ajustes que no se guardan en ningún sitio y un segundo lugar donde calibrar lo mismo.
- **Medido en local** (Chrome de escritorio, lienzo de 694 × 1568, escena de ejemplo): ≤ 0,6 ms de CPU por fotograma con los tres a la vez; sin FX, 0 fotogramas en reposo, como antes. **[POR CONFIRMAR] el coste de GPU en el Pixel 8a y el iPad** (la pasada de grunge y los 30 fotogramas/s de las partículas) y, sobre todo, el aspecto: lo juzga Moisés en dispositivo.
- Fuera por criterio: niebla (vetada), glow / DoF / cromática (una pasada a pantalla completa por capa), Super Riso y pixel art (motor propio). Viñeta sería el siguiente candidato barato (una pasada); no se pidió.

**Actualización v3.31.34 [POR CONFIRMAR en dispositivo]:** la activación ya no es «los FX del dibujo con un botón para quitarlos». El botón abre un interruptor por efecto; arrancan como los trae el dibujo y quien mira enciende o apaga cualquiera. Y el plano quieto va siempre a medio camino entre dos capas vecinas (`stillPlaneScale`): una capa sobre el plano se leía como atascada (la abeja del ejemplo, a un 1,5 % del plano).

**Actualización v3.31.35 [POR CONFIRMAR en dispositivo]:** entra el DoF, que en §14 quedaba fuera por caro. No es el de Cine: el desenfoque se hace una vez por capa sobre el bitmap horneado y cada fotograma solo mezcla la copia nítida y la suave; el foco recorre las capas como el «Barrido». La distorsión sigue fuera.

**Actualización v3.31.41 [VERIFICADO en local; POR CONFIRMAR en dispositivo]:** el resto de presets abre también sobre la ventana de Cine. Regla: el visor abre sobre lo que había en pantalla al guardar — Órbita, su pose; los demás presets 3D, la ventana vista de frente (centro de su movimiento); Plana, el rectángulo que mostraba su cámara; Dibujar, la tinta o su marco. Lo que el archivo no decía (si Cine estaba en pantalla, la cámara de Plana) se estampa al guardar; no se deduce. Distorsión de lente: descartada para el visor.

**Actualización v3.31.40 [VERIFICADO en local; POR CONFIRMAR en dispositivo]:** auditoría externa del encuadre de Órbita. Lección: en Órbita el pivote nunca es cero (la cámara en reposo mira desde un poco arriba), así que todo lo que Cine NO pivota — las capas fijadas en 3D — necesita su corrección siempre, no «solo con la cámara girada». Y un valor guardado que describe la pantalla (la ventana de Cine) no puede salir del zoom de Dibujar: se calcula como lo haría Cine al entrar.

**Actualización v3.31.39 [VERIFICADO por Moisés en dispositivo]:** el DoF sale del visor. Ni el barrido (v3.31.35) ni la capa en foco (v3.31.38) convencieron: efecto prescindible que complica el visor. §14 tenía razón al dejarlo fuera.

**Actualización v3.31.38 [RETIRADO en v3.31.39]:** el DoF deja de recorrer la escena. Una capa en foco, elegida con un deslizador, y cada una de las demás horneada con su propio desenfoque, proporcional a la diferencia de escala con la enfocada (más delante que detrás, como una lente). Lección: mezclar una copia nítida y una muy borrosa NO equivale a un desenfoque intermedio; era la causa de la falta de calidad de v3.31.35.

**Actualización v3.31.36 [VERIFICADO en local, POR CONFIRMAR en dispositivo]:** un dibujo dejado en Órbita abre el visor con lo que enseña Cine. El archivo guarda la pose de la órbita (`orbitView`) y la ventana que Cine mostraba (`cinemaStage`); el visor pone la cámara donde la deja la pose y abre sobre esa ventana, corrida por el pivote de Órbita (igual para todas las capas: mueve la ventana, no las capas). Comprobado contra el proyector real de Cine (`tests/orbitView.test.ts`) y en pantalla con una escena de 10 capas de imagen. Lo que NO es la causa de «la escena sale pequeña»: ni la lente de apertura (v3.31.27) ni el horneado; era el encuadre por la caja de toda la tinta, que la capa de delante domina cuando el zoom está cerca. Sigue así en los demás presets.

## 15. «Enviar al móvil» desde el escritorio: estudio de viabilidad (16 dic 2026)

**Construida en v3.31.49 con la opción b)** (§15.2). Lo que sigue es el estudio que la decidió. Diorame no tiene backend ni cuentas.

**Tamaños reales medidos** (un `.dior` es JSON sin comprimir): solo trazos, 3,3–5,7 MB, que comprimidos (brotli) quedan en 0,7–1,7 MB; con imágenes importadas, 6,5–23,8 MB, que apenas bajan (4,9–17,8 MB: las imágenes ya van comprimidas dentro).

| Opción | Veredicto | Dato decisivo |
|---|---|---|
| a) `.dior` en la URL + QR | **No** | Un QR versión 40 lleva 2,9 KB como máximo y lo fiable de escanear en una pantalla ronda 1–2 KB [POR CONFIRMAR, estimación]: 350 veces menos que el `.dior` más pequeño ya comprimido. El QR animado (códigos fuente) da 30–100 kB/s y exige cámara dentro de la página: 10–35 s por MB |
| b) WebRTC con QR | **Sí, con límites: la recomendada** | El QR solo lleva la dirección del visor y una sala + clave aleatorias; el archivo viaja de equipo a equipo, cifrado. Señalización sin servidor propio por relés públicos (Trystero: Nostr, MQTT, trackers), que solo ven la sala en hash y el SDP cifrado. Sin TURN falla un 10–25 % de los caminos (sobre todo móvil con datos); en la misma wifi, 20 MB en segundos. iOS corta la conexión si el visor pasa a segundo plano |
| c) Alojamiento temporal de terceros | **No** | De diez servicios probados, solo dos aceptan subidas desde una página (CORS), y son de un solo operador sin garantías; file.io cerró su API en 2025. La variante seria es un Worker propio (cifrado en el cliente, caducidad de minutos), que ya es un backend con cuenta |
| d) Compartir el archivo con el sistema | **Sí, como plan B que no depende de nadie** | No hay camino «en segundos»: Chromium solo comparte una lista cerrada de tipos (un `.dior` se rechaza), iOS guarda en Archivos lo que llega por AirDrop con extensión desconocida, y solo Android con la PWA instalada puede recibir por «Compartir». Flujo real: guardar el `.dior`, pasarlo con AirDrop / Quick Share / cable, y abrirlo con «Abrir» en el visor |

**Recomendación:** b) como función, con d) siempre a mano («Guardar y abrir en el visor»). Antes de construirla, una prueba en los dos dispositivos de Moisés que mida lo que el estudio no pudo: cuántas veces conecta la señalización pública con el móvil en wifi y en datos, y la velocidad en Safari de iOS. Si falla demasiado, la salida fiable es un Worker mínimo propio (relé cifrado o credenciales TURN): rompe «sin backend» y lo decide Moisés. Fuentes y detalle: informe del estudio en la conversación del 16 dic 2026.

### 15.1 La prueba de conexión (v3.31.44): qué es y cómo leerla

Página oculta `diorame.dumaker.com/?conexion=1` (`send/ConnectionTest.tsx`). Es un instrumento, no la función: no envía ningún dibujo.

- **Uso.** Se abre en el ordenador, que enseña un código QR; el móvil lo escanea con la cámara, se pulsa «Empezar» y la pasada va sola (uno o dos minutos; cada sala donde no conectan añade ~1 min). Hace falta iOS 17.4 o Chrome 119: Trystero 0.27 usa `Promise.withResolvers`, y la página lo dice en vez de romperse. Al terminar, «Copiar informe» en el ordenador. Una pasada con el móvil en la wifi del ordenador y otra con datos; en iPhone (Safari) y en Android (Chrome). En el ordenador se marca en qué red está el móvil (Android lo dice solo; iOS no).
- **Qué hace.** Primer encuentro, archivo de relleno de 4 MB con suma de comprobación, y ocho reencuentros en salas nuevas alternando Nostr y trackers de WebTorrent. Cada reencuentro es una negociación completa por los relés, que es lo que se quiere contar.
- **Cómo leer el informe.** `nostr: 4/4 conectan` es lo que importa. La ruta dice cómo se conectaron: `host/host` (misma red), `srflx` o `prflx` (cada uno tras su router: lo normal con datos), `relay` (no puede salir aquí: no hay TURN). `peer-connect-failed` = los relés los presentaron pero no pudieron conectarse: es el caso que solo arregla un TURN. `relay-failed` = no se pudo hablar con los relés. `NO CONECTA` sin ningún error = lo más probable es que los relés no los presentaran, pero no es seguro: Trystero solo da `peer-connect-failed` 23,3 s después de responder a la presentación y calla si la sala ya se dejó; por eso cada espera dura 32 s, y una presentación que llegue pasados ~8 s aún puede quedarse sin su error [VERIFICADO leyendo `signal-handler.mjs` 0.27.0; sin provocar en dispositivo]. Con varios `NO CONECTA` sin error solo en datos, sospechar del NAT antes que de los relés. Las dos columnas (ordenador y móvil) pueden discrepar en una sala donde se vieron y no llegó a cruzar nada.
- **Qué decidir con los números (propuesta).** Si una estrategia da 7–8 de 8 en wifi y en datos, en los dos teléfonos: se construye la función con ella, con «Guardar y abrir en el visor» siempre a mano. Si con datos falla con `peer-connect-failed`: hace falta TURN, que exige credenciales desde un servicio propio (rompe «sin backend»: lo decide Moisés), o se acepta «solo en la misma wifi» y se dice en la interfaz. Si fallan los relés de las dos estrategias: relé propio o descartar b).
- **Medido en local [VERIFICADO, dos pestañas del mismo equipo, Chrome 156]:** 8 de 8 en las dos estrategias, 0,3–1,0 s por reencuentro; 4 MB en 2,2–3,0 s (1,3–1,8 MB/s; 2,2 MB/s en una pasada posterior). Es la velocidad sin red de por medio; qué la limita (troceado y cifrado de Trystero, o la pestaña en segundo plano) no está medido. Con ella, un `.dior` de trazos comprimido (0,7–1,7 MB) cruzaría en ~1 s; uno con imágenes (5–18 MB), en 3–14 s en el mejor caso. **[POR CONFIRMAR en dispositivo: todo lo demás.]**
- **Medido en dispositivo [VERIFICADO por Moisés, 16 dic 2026, v3.31.47; una pasada por combinación, un solo operador, ordenador en su wifi]:** 27 encuentros de 27 (primer encuentro + 8 reencuentros en cada pasada), ningún `peer-connect-failed` ni `NO CONECTA`. **Pixel 8a (Android, Chrome 159) en la wifi:** Nostr 4/4, mediana 661 ms; trackers 4/4, mediana 751 ms; ruta `srflx/srflx` UDP, ida y vuelta 5–24 ms; 4 MB en 1,7 s (2,34 MB/s). **Pixel 8a con datos:** Nostr 4/4, mediana 1142 ms; trackers 4/4, mediana 1421 ms; `srflx/srflx` UDP, ida y vuelta 61–164 ms; 4 MB en 23,3 s (**0,17 MB/s**). **iPad (Chrome de iPad, que es WebKit) en la wifi:** Nostr 4/4, mediana 495 ms; trackers 4/4, mediana 426 ms; `host/prflx` UDP, ida y vuelta 3–4 ms; 4 MB en 0,9 s (4,59 MB/s). **Lectura:** el criterio de abajo se cumple en lo medido, con las dos estrategias; no ha hecho falta TURN con este operador. Nostr presenta antes que los trackers en Android (un 12–20 % menos) y algo después en el iPad. **Lo que cambia el plan es la velocidad con datos:** 14 veces menor que en la wifi, con una ida y vuelta 10 veces mayor. Con ella, un `.dior` de trazos comprimido (0,7–1,7 MB) tarda 4–10 s y uno con imágenes (5–18 MB), de 30 s a 1 min 45 s. Qué la limita no está medido [SIN MEDIR]: la subida de la línea de casa, la cobertura del móvil, o el troceado de Trystero (un envío que espera confirmaciones se frena con la latencia, y la caída encaja con eso). **Sin medir:** más pasadas por combinación, otro operador, el iPad con datos (no tiene), Safari en iPhone (mismo motor que lo medido en el iPad), redes de empresa o de invitados.
- **Límites de la prueba.** No mide el corte de iOS al pasar a segundo plano (ya conocido), ni redes de empresa o de invitados que bloquean el tráfico entre equipos, ni otros operadores que el de Moisés. Los relés públicos cambian con el tiempo: una pasada es una foto de ese día. Los números de Nostr valen para este `appId` (`diorame.dumaker.com/enviar-prueba`): la estrategia elige 5 relés de ~30 barajándolos con ese nombre, así que la función real conserva el nombre o fija los relés a mano (`relayConfig.urls`); con otro nombre serían otros relés y esta prueba no la representaría [VERIFICADO en `@trystero-p2p/nostr` 0.27.0]. La prueba abre y cierra los relés en cada sala (~10 veces por pasada), más que la función real, que usaría una sola: un `rate-limited` aquí no dice que la función lo sufriría.
- **A quién se conecta:** relés públicos de Nostr, trackers públicos de WebTorrent y STUN de Google y Cloudflare. Ven la IP y el nombre de la sala en hash; no el contenido. Detalle: REFERENCE.md, Apéndice C, 3.31.44.

### 15.2 La función (v3.31.49)

Decisión de Moisés tras los números de §15.1 (27 encuentros de 27): construirla, con Nostr, sin TURN y sin servidor propio.

- **Flujo.** Editor → «Diorama» → «Enviar al móvil» → panel con un código QR. El móvil lo escanea con su cámara; se abre `/?ver&conexion=recibir#<sala>`, que busca al ordenador, recibe y abre el dibujo en el visor con la lente con la que se estaba mirando. El código vale mientras el panel esté abierto y para varios dispositivos. Plan B escrito en los dos lados: guardar el `.dior`, pasarlo y abrirlo con «Abrir tu .dior».
- **Paquete** (`utils/sendDior.ts`): JSON → gzip → suma de comprobación, con metadatos `{ v, gz, bytes, sum, raw, focalMm }`. Límite 50 MiB antes y después de comprimir. Lo que llega es de otro dispositivo: ningún lado admite más de 50 MiB por el cable (`maxReceiveBytes` de Trystero, que si no reserva hasta 256 MiB al llegar la primera pieza), se comprueban metadatos, suma y tamaño descomprimido, y la descompresión se corta en el límite.
- **Compresión medida [VERIFICADO, Node 22]:** escena de ejemplo (2 369 trazos, sin imágenes) 5,48 MB → 1,60 MB (29 %) en 73 ms. Coincide con la estimación de arriba para dibujos de trazos (0,7–1,7 MB); con imágenes dentro el ahorro es pequeño.
- **Tiempos** (`send/sendRoom.ts`): el móvil espera 32 s a encontrar a alguien; con alguien en la sala, 60 s por su primer byte y 60 s más con cada pieza; el ordenador da por fallido un envío sin acuse en 20 s y dice que no hay conexión tras 12 s sin un solo relé abierto.
- **Velocidad con datos móviles.** Lo medido en §15.1 (0,17 MB/s en el Pixel con datos, frente a 2,34 MB/s en wifi) se queda como está: la conexión es directa en los dos casos (`srflx/srflx`, UDP), así que no es un relé lento. Hipótesis **[SIN MEDIR]**: la subida de la red móvil o de la wifi de casa hacia fuera, y el control de congestión de SCTP con 60–160 ms de ida y vuelta. **Actualización v3.31.50: una parte sí lo tenía (§15.3).** El panel avisa de que con datos tarda bastante más, y la compresión lo deja en ~10 s para un dibujo de trazos.
- **Medido en local [VERIFICADO, dos pestañas del mismo equipo, relés públicos reales]:** del escaneo simulado al dibujo abierto, 0,8 s (1,6 MB); el ordenador pasa a «Enviado» con el acuse.
- **Límites conocidos.** iOS corta la conexión si el visor pasa a segundo plano a medias (el móvil lo dice: «se cortó», «Reintentar»). Sin TURN, dos equipos que no pueden alcanzarse directamente no conectan (redes de empresa o de invitados): mensaje y plan B. Un móvil con la app instalada y un service worker anterior a v3.31.47 aún activo abre la primera vez el visor de antes; a la siguiente ya recibe. Con uno de v3.31.47–48 activo recibe bien, pero al recargar el dibujo vuelve con la lente del archivo (el armazón guardado es el de esa versión) hasta que se cierran todas las pestañas de Diorame. En una primera visita el visor descarga a la vez su caché sin conexión (3,13 MB): cuánto frena al dibujo con datos está **[SIN MEDIR]** (la prueba de §15.1 no registra el service worker, así que sus 0,17 MB/s no lo incluyen). Los relés públicos cambian con el tiempo; `?conexion=1` se queda como diagnóstico.
- **Por confirmar en dispositivo [POR CONFIRMAR]:** todo lo anterior con cámara real, en el Pixel (wifi y datos) y en el iPad.

### 15.3 La velocidad con datos (v3.31.50)

- **Causa, en parte [VERIFICADO leyendo `@trystero-p2p/core` 0.27.0 y midiendo].** Trystero llena el canal hasta su límite y no vuelve a escribir hasta que quedan menos de 64 KB (`bufferedAmountLowThreshold`). Con latencia, 64 KB se vacían antes de que llegue la pieza siguiente: el canal pasa ratos sin nada que enviar.
- **Medido [Chrome 159, dos procesos en un equipo, 3 MB, red simulada, 4 rondas alternadas; MB/s con 64 / 128 / 256 KB]:** 3 ms de latencia: 1,7–2,2 / 3,3–5,3 / 4,7–6,4. 40 ms por sentido: 0,56–0,62 / 0,88–1,67 / 1,25–1,5. 40 ms y 0,2 % de pérdida: 0,24–0,41 / 0,51–1,67 / 0,31–2,17. 40 ms y 1 % de pérdida: 0,16–0,17 / 0,12–0,18 / 0,14. Con la red limitada a 1,25 o a 0,4 MB/s, lo mismo en los tres (1,12 y 0,37). Con 1 MB empeora incluso la wifi (0,40).
- **Lectura.** Con latencia y poca pérdida, 128 KB va entre 1,5 y 3 veces más rápido. Con pérdida (1 %) no cambia nada: manda el control de congestión de WebRTC, y los 0,17 MB/s del Pixel se parecen a ese caso. Puede que en dispositivo se note poco **[POR CONFIRMAR]**.
- **Aplicado:** 128 KB (`send/fullerConnection.ts`, por la opción pública `rtcPolyfill`), también en `?conexion=1`, que sirve para medir el antes y el después en el mismo Pixel.

### 15.4 Cómo se encuentran los dos: relés, trackers y la hora (v3.31.59, 18 dic 2026)

Moisés: el QR se abre y el dibujo no llega al móvil, ni por QR ni por enlace. Su caso no se reprodujo; buscándolo salieron tres puntos débiles.

- **Los relés que elegía Trystero se morían sin que nadie lo notara [VERIFICADO, 12 rondas en ~20 min].** Elegía 5 de ~30 por el nombre de la app, siempre los mismos: `nostr-pub.wellorder.net` y `relay.dwadziesciajeden.pl` fallaron en todas; quedaban `bucket.coracle.social`, `nostr.overmind.lol` y `nostr.sathoarder.com`. Ahora la lista es nuestra (`SEND_RELAYS`, `utils/sendLink.ts`): esos tres, para encontrarse con versiones anteriores, y cuatro más de otros operadores (`relay.primal.net`, `relay.nostr.net`, `nostr.azzamo.net`, `no.str.cr`), cada uno probado solo con un envío entero.
- **Nostr depende de la hora de los dos equipos [VERIFICADO].** Sus mensajes llevan la hora y solo cuentan los de los últimos 60 s. Con el reloj del móvil desfasado 50 s llega; con 75 o 120 s, en cualquier sentido, no llega nunca y el ordenador se queda en «Escanéalo…».
- **Segundo camino: los trackers de WebTorrent** (los de la prueba de §15.1), que no miran la hora. El ordenador espera en los dos desde el principio; el móvil empieza por Nostr y, si a los 5 s nadie le envía, busca también por los trackers. Con 75, 120 y 600 s de desfase llega siempre con un móvil, normalmente en 6–10 s (hasta 26 s con los trackers cargados); con dos móviles a la vez, uno de los dos falló en 4 de 24 pasadas [VERIFICADO]. La espera cuenta desde el segundo camino: 37 s en total. Trackers el 18 dic: `openwebtorrent.com`, `webtorrent.dev` y `open.ftorrent.com` responden; `btorrent.xyz` y `files.fm` no. Trystero usa los tres primeros de su lista, que son esos.
- **Lo que NO era.** El reloj del PC de Moisés (el registro de Windows no tiene ninguna corrección ese día; la última, de 2 s, el 16). La ventana en segundo plano (minimizada 7 min, llega en 3,1 s). Dos versiones mezcladas tras un despliegue (57↔58, llega). La app instalada en Android (abre el enlace como cualquier página; solo en un ordenador puede tragárselo). La ventana tras quedarse sin red 5 o 60 s: se reconecta sola.
- **Límite de estas pruebas:** los dos navegadores en el mismo equipo. El tramo directo entre el PC y un móvil de verdad (red, cortafuegos) no se prueba así **[POR CONFIRMAR en dispositivo]**.
- **Comprobar los relés: lo hace GitHub cada día desde v3.31.60** (`tools/send-watch/watch.mjs`; a mano, `node tools/send-watch/watch.mjs --any --rounds 1`). Si avisa de uno caído, sustituirlo en `SEND_RELAYS` por otro de otro operador que pase esa misma comprobación, sin quitar a la vez los tres primeros (son los que comparten las versiones anteriores). Si caen trackers, mirar si una versión nueva de Trystero cambió su lista.

### 15.5 Enlace que dure 24 h (19 dic 2026): investigado y aparcado

Con el ordenador apagado, alguien tiene que guardar el dibujo. Recomendación, alternativas, números y plan: `docs/enlace-24h-investigacion.md`. Nada construido.
