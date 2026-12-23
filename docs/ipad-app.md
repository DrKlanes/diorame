# Diorame como app de iPad

Documento vivo de la rama `ios`. Cuenta qué existe, cómo se compila, qué se ha decidido y qué está probado y dónde.
La última sección, «Retomar», se actualiza en cada push: es por donde se sigue.

Marcas: **[VERIFICADO]** = visto funcionar (se dice dónde). **[POR CONFIRMAR]** = escrito, sin prueba todavía.

---

## 1. Qué es

La misma web de Diorame (mismo código, sin reescribir nada) metida en una app de iPad con Capacitor 9. La app lleva
dentro los archivos de la web y los enseña en un WebKit propio; lo nativo (Swift) solo añade lo que la web no puede
hacer en iPad: archivos de verdad, compartir, miniaturas en Archivos.

- Identificador: `com.dumaker.diorame`. Solo iPad. iOS 16 o superior.
- Primera ronda: **sin cuenta de Apple**. Se llega hasta donde se puede sin firmar: la app se compila y se prueba en un
  simulador de iPad en GitHub, y sale un `.ipa` sin firmar.
- La web publicada no cambia: ni su aspecto, ni su comportamiento, ni su paquete (nada de Capacitor entra en él).

## 2. Qué hay

| Pieza | Qué hace |
|---|---|
| `capacitor.config.json` | Nombre, identificador y carpeta de la web que se mete en la app (`build-ios/`). |
| `vite.ios.config.ts` | La compilación de la web para la app. Igual que la de siempre, pero sin service worker, sin avisos de versión nueva y sin los archivos que solo sirven a la web (`CNAME`, manifiesto, compartir). No toca `vite.config.ts`. |
| `src/platform/` | La costura entre Diorame y el sitio donde corre. El código de la app pregunta a un solo objeto, `platform`, todo lo que cambia entre un navegador y el iPad: diálogos de archivos, permisos que se guardan, por dónde sale un archivo exportado, la copia segura del autoguardado, si hay avisos de versión nueva. Dos versiones: `web/` (lo de siempre, movido tal cual) y `native/` (la app). Se elige al compilar. |
| `ios/App/App/DioFilesPlugin.swift`, `DioFileAccess.swift`, `DioLaunches.swift`, `DioAutosaveCopy.swift` | El plugin propio de archivos: abrir, guardar encima, guardar como, carpeta (listar, renombrar, mover a descartados), compartir, «Abrir con Diorame» y la copia segura del autoguardado. |
| `ios/` | El proyecto de Xcode. `App/App/` tiene el arranque (plantilla de Capacitor), el icono, la pantalla de inicio, los permisos (`Info.plist`, textos en español e inglés) y los plugins propios. |
| `ios/App/DioThumbnails/` | Segunda pieza de la app (una «extensión»): hace que los `.dior` enseñen su dibujo en la app Archivos. |
| `ios/App/App/DioPencilPlugin.swift` | El doble toque del Apple Pencil. |
| `.github/workflows/ios-testflight.yml` | El flujo de firma y envío a TestFlight. **Escrito sin cuenta de Apple, nunca ejecutado y desactivado** (sección 7). |
| `ios/App/App/DioBridgeViewController.swift` | Donde se registran los plugins propios de la app. |
| `ios/App/App/DioSelfTestPlugin.swift` | Ayuda de la autoprueba. Solo existe en la compilación de pruebas (Debug) y no hace nada si la app no se abre con `DIORAME_SELFTEST=1`. |
| `tools/ios/selftest/` | La autoprueba, lado página: maneja la app pulsando sus botones reales y apunta resultados. Solo viaja en la compilación `ios-test`. |
| `tools/ios/selftest-run.sh` | La autoprueba, lado Mac: abre la app en el simulador, hace las capturas que la página pide y la reinicia cuando lo pide. |
| `.github/workflows/ios.yml` | El flujo de GitHub. Solo con push a `ios`. |

Comandos nuevos en `package.json`: `npm run build:ios` (la web para la app), `npm run build:ios-test` (la misma, con la
autoprueba dentro) y `npm run ios:sync` (copia la web al proyecto de Xcode; solo funciona en Mac).

## 3. Cómo se compila

**En GitHub (lo normal).** Cada push a `ios` lanza `ios.yml` en una máquina con Xcode 27:

1. En una máquina Linux, igual que la que publica la web: las tres comprobaciones de la web (`typecheck`, `test`,
   `build`), para que la rama nunca las rompa.
2. En el Mac: compila la web con la autoprueba, la copia al proyecto y compila la app para simulador.
3. Abre la app en un simulador de iPad Pro de 13 pulgadas y pasa la autoprueba (sección 5).
4. Compila la app tal como se enviaría (sin autoprueba) y la empaqueta en un `.ipa` sin firmar.

En la página de la pasada quedan para descargar: `ipad-selftest` (capturas, `results.json`, `log.txt`, el vídeo
exportado y los registros de Xcode) e `ipad-unsigned-ipa`. La tabla de resultados sale también en el resumen de la pasada.

**En Windows.** Se puede compilar la web de la app (`npm run build:ios`) y editar todo. No se puede compilar la app ni
ejecutar `npx cap sync ios`: necesita crear un enlace simbólico que Windows no permite sin permisos de administrador, y
de todos modos hace falta Xcode. Por eso la copia de la web al proyecto la hace siempre GitHub.

**El `.ipa` sin firmar no se puede instalar tal cual.** Es la pieza de la que parte una firma (sección 7).

## 4. Decisiones

- **Capacitor 9.2.0, versiones fijadas** (sin `^`) en `devDependencies`: una subida de Capacitor cambia la plantilla nativa y se hace a propósito.
- **Sin CocoaPods**: Capacitor 9 usa paquetes de Swift. `ios/App/CapApp-SPM/Package.swift` lo regenera `cap sync`.
- **Carpeta `build-ios/` aparte de `build/`** y un archivo de configuración aparte: la compilación de la web no sabe que la app existe. Las pruebas y `dior-render.js` siguen leyendo `vite.config.ts`.
- **Sin service worker en la app**: los archivos van dentro de la app, no hay nada que cachear ni versión que avisar. La app se actualiza como app.
- **La autoprueba vive en `tools/`, no en `src/`**: no es parte del producto, y así no entra en el control de textos traducidos ni en el mapa de archivos de la app.
- **La autoprueba maneja la interfaz real** (botones por su texto, en inglés forzado) en vez de llamar a funciones internas: lo que pasa es lo que pasaría con una persona. Solo consulta por dentro una cosa: si el motor de Super Riso dice que está listo.
- **Un fallo del MP4 en el simulador se anota como aviso, no como roto**: el codificador de un Mac virtual no es el del iPad.
- **Las pruebas de la web (`npm test`) no se pasan en el Mac de GitHub, sino en Linux.** [VERIFICADO, pasada 51147284412]
  En el Mac (procesador arm64) fallan 17 pruebas de trazos y gestos: sus trazas de referencia se congelaron en x64 y
  los últimos decimales de los cálculos salen distintos en arm64. No es un fallo de la rama (no toca ni esas pruebas ni
  el código que ejecutan) y no se arregla regenerando referencias. Si algún día se quiere probar en un Mac con
  procesador Apple, esto saldrá.
- **Solo iPad** (`TARGETED_DEVICE_FAMILY = 2`), las cuatro orientaciones.
- **La web se entera de la app por una sola costura (`src/platform/`) y se elige al compilar**, no al ejecutar: en el paquete de la web no entra nada de Capacitor (comprobado en cada cierre: ningún archivo de `build/` lo menciona). Los commits del lado web van aparte de los nativos, para poder fusionarlos solos.
- **Un archivo del usuario es, para la app, un «sitio»: el permiso que dio el sistema al elegirlo (bookmark) más la ruta hacia abajo si lo elegido fue una carpeta.** Cada operación lleva su sitio; Swift abre el permiso, hace esa operación de forma coordinada (para que iCloud Drive y otros proveedores se enteren) y lo cierra. No hay «sesión» que se pierda si iOS mata la página por memoria. En IndexedDB se guarda como datos planos y se reconstruye al leer; si el sitio ya no abre, se olvida, igual que hace la web con un permiso caducado.
- **Los archivos grandes no cruzan el puente enteros.** Leer: Swift copia el archivo a la carpeta temporal de la app y la página lo lee por dirección local. Escribir: trozos de 1,5 MB a un archivo temporal que sustituye al original de una vez al final. Si algo falla a mitad, el original queda como estaba.
- **«Guardar como» crea primero el archivo vacío donde tú digas** (diálogo del sistema) y luego escribe en él como en cualquier otro. Es lo que da un permiso que dura sobre un archivo nuevo. Efecto: si se cancela después de elegir sitio, puede quedar un archivo vacío.
- **El plugin no sabe borrar archivos del usuario.** «Descartar» los mueve a la carpeta de descartados de la galería, como en la web. Lo conservador.
- **Renombrar un archivo abierto suelto no se puede hasta que la app lo encuentra dentro de la carpeta de trabajo** (iOS no deja renombrar con el permiso de un archivo suelto). Es el mismo comportamiento que ya tiene la web.
- **La carpeta de la app se ve en Archivos** («En mi iPad ▸ Diorame»): un sitio obvio donde guardar sin elegir carpeta. Por eso la copia segura del autoguardado NO va ahí, sino en la carpeta interna de la app (no se ve, sí entra en las copias de seguridad del iPad).
- **Las exportaciones salen por la hoja de compartir del sistema** (Guardar en Archivos, Guardar imagen, AirDrop...). El aviso de «exportado» de la app sale al abrirse la hoja, no al terminar de guardar: la web tampoco sabe si la descarga se completó.
- **«Super Riso ↗» en la app:** no se puede abrir otra ventana y hablarle, así que ofrece compartir el `.dior` y abrir el Lab en Safari (dos botones en un aviso).
- **«Enviar al móvil»** construye su enlace con `https://diorame.dumaker.com`, no con la dirección interna de la app.
- **Analítica apagada en la app.**
- **Ojo con la carpeta de la app en Archivos:** lo que se guarde en «En mi iPad ▸ Diorame» vive dentro de la app. Si se borra la app, se borra con ella. Para dibujos que importan: iCloud Drive u otra carpeta. Pesa sobre todo con la firma gratuita de 7 días (sección 7).
- **Miniaturas en Archivos:** la extensión lee solo el principio del archivo (512 KB como mucho), donde Diorame escribe la miniatura. Consecuencia para el formato: `meta` tiene que seguir siendo lo primero del `.dior` (hoy lo es; no se ha tocado el formato). Un `.dior` antiguo, sin miniatura, sigue con el icono liso; al volver a guardarlo ya la lleva.
- **Si el diálogo de guardar falla, el dibujo sigue sin guardar** (revisión independiente del 22/12/2026). En la web, ese fallo cae en una descarga y se da por guardado. En la app salía por la hoja de compartir: se podía cerrar sin elegir nada y Diorame decía «guardado», borraba el autoguardado y la copia segura y, con «Guardar antes», abría el otro dibujo encima. Ahora (`platform.files.downloadSaves`, `false` en la app) avisa del error y no borra nada. [VERIFICADO] en Chromium con la compilación de la app y el plugin sin responder, antes y después.
- **Un archivo que está en «Eliminado recientemente» no se escribe:** el permiso guardado sigue al archivo hasta la papelera. Swift lo da por inalcanzable y el siguiente Guardar pregunta dónde. **[POR CONFIRMAR]** en iPad.
- **Los diálogos de archivos se abren por encima de lo que haya** (la hoja de compartir, por ejemplo); si se pedían debajo, no salían y guardar quedaba bloqueado hasta reiniciar la app. **[POR CONFIRMAR]** en iPad.
- **Doble toque del Pencil:** obedece a lo que tengas elegido en Ajustes ▸ Apple Pencil. «Cambiar a la goma»: va a la goma y, desde la goma, vuelve a la herramienta anterior. «Cambiar a la última herramienta»: eso mismo. Las otras opciones del sistema (paleta de colores, atributos de tinta, un atajo, nada) no tienen equivalente en Diorame y no hacen nada. Solo en Dibujar y nunca a mitad de un trazo.
- **Copia segura del autoguardado:** IndexedDB sigue siendo el autoguardado de siempre. La copia se escribe al salir la app de pantalla y, mientras se dibuja, como mucho cada 5 minutos y nunca durante un gesto (se engancha detrás de la escritura normal, que ya los evita). Solo se lee si IndexedDB está vacío. Se borra donde se borra el autoguardado: al guardar y al descartarlo. Recuperar un dibujo no borra ninguno de los dos (v3.32.6): sigue sin guardar hasta que lo guardas. Con un dibujo pendiente, abrir otra cosa pregunta antes (v3.32.9), también si ese dibujo salió de la copia (`utils/pendingWork.ts`). Lleva las imágenes importadas dentro, así que con muchas fotos puede pesar decenas de MB: pendiente de medir en tu iPad.
- **Por debajo de 768 px de ancho sale la pantalla de «dispositivo pequeño»**, también si la app se usa en ventana estrecha (Slide Over, Stage Manager). Se deja así en esta ronda; anotado en `docs/ux-debt.md`.

## 5. Qué está probado y dónde

**Autoprueba en simulador** (cada push; resultados en la pasada de GitHub). Dos arranques de la app:

| Paso | Qué comprueba |
|---|---|
| `secure-context` | Contexto seguro y `crypto.randomUUID`. |
| `webgl2`, `worker`, `fonts`, `textures` | WebGL2, un worker arrancado como los de la app, las 15 variantes de las 7 familias de letra y las 5 texturas. |
| `h264-encoder` | Si este WebKit acepta codificar H.264 (aviso si no). |
| `storage-write` | Escribe una marca en IndexedDB y en localStorage. |
| `files-folder`, `files-write` | Fase 3. Una carpeta que la app crea para la prueba hace de «carpeta elegida» (los diálogos del sistema no se pueden pulsar desde una prueba). Se escribe en ella un `.dior` real y se vuelve a leer: mismo tamaño y misma huella. |
| `files-save-over` | Guardar encima del mismo archivo: más largo, más corto, vacío y otra vez. |
| `files-rename`, `files-discard` | Renombrar (y que se niegue si el nombre ya existe) y mover a descartados, con las funciones de la galería. |
| `share-sheet` | Una exportación de verdad: sale la hoja de compartir del sistema (captura) y se cierra. |
| `example-in-draw` | Bienvenida ▸ «Cargar escena de ejemplo»: la escena aparece en el lienzo de Dibujar. |
| `stroke` | Un trazo con un lápiz inventado, por los manejadores reales de la app (aviso si no cambia el lienzo). |
| `autosave-written` | El autoguardado de la app llega a IndexedDB. |
| `autosave-copy` | Fase 4. La copia segura del autoguardado existe y lleva el dibujo. |
| `cinema` | Cine: el lienzo tiene imagen y se mueve. |
| `super-riso` | Se enciende Super Riso y su motor dice que está listo, sin apagarse solo. Después se apaga. |
| `video-mp4` | Exportar ▸ Vídeo ▸ Exportar vídeo, 1280 px: sale un MP4 de verdad, y un `<video>` lo lee (aviso si falla). Va el último: en el simulador se para y su diálogo no se cierra. |
| (reinicio de la app) | |
| `storage-after-restart` | La marca sigue en IndexedDB y en localStorage. |
| `files-after-restart` | Con lo que IndexedDB guardó se llega al mismo archivo (misma huella) y a la misma carpeta, y se puede escribir en ella. |
| `autosave-copy-after-restart`, `autosave-kept` | La copia segura sobrevive al reinicio y, tras recuperar el dibujo, siguen ahí el autoguardado y la copia (v3.32.6). |
| `autosave-restored` | La bienvenida ofrece «Continuar el trabajo anterior» y el dibujo vuelve. |
| `open-with` | El `.dior` de antes se entrega a la app como lo entrega «Abrir con Diorame»: pregunta por el dibujo recuperado, que está sin guardar, se responde «Abrir igualmente», se abre y toma el nombre del archivo. |
| `thumbnails` | Fase 5. Un `.dior` con su miniatura donde Diorame la escribe: el lector de Swift la encuentra y el sistema, preguntado como pregunta Archivos, devuelve una miniatura que solo la extensión puede hacer (aviso si el simulador no contesta). |
| `pencil-double-tap` | Fase 5. Toques inventados (nadie tiene un Pencil en el simulador): goma y vuelta, con los dos ajustes del sistema. Dice que el camino de Swift a la herramienta funciona; el toque real, en tu iPad. |
| `portrait` | La app gira a vertical. |

**Resultado de la pasada 51156154255 (22/12/2026, las seis fases, simulador iPad Pro 13" M5, iPadOS 27.2).** La app
compila en el Mac de GitHub con todo el Swift y con la extensión de miniaturas, arranca, y sale el `.ipa` sin firmar.
«[VERIFICADO]» aquí es «lo hizo la app en el simulador y la prueba lo midió», no «visto en un iPad». Capturas en
`docs/informes/capturas/2026-12-22-ipad-app/`.

| Paso | Resultado |
|---|---|
| Contexto seguro, `randomUUID`, WebGL2 (GPU de Apple, texturas de 8192), worker, 15 letras, 5 texturas | **[VERIFICADO]** |
| Archivos: escribir un `.dior` de 5,7 MB en una carpeta y leerlo igual (0,3 s y 0,03 s) | **[VERIFICADO]** |
| Guardar encima del mismo archivo (más largo, más corto, vacío) | **[VERIFICADO]** |
| Renombrar, negarse si el nombre existe, mover a `_discarded` | **[VERIFICADO]** |
| Tras reiniciar la app: mismo archivo y misma carpeta con lo guardado en IndexedDB, y se puede escribir | **[VERIFICADO]** |
| «Abrir con Diorame» (entrega simulada): abre en 0,8 s y toma el nombre del archivo | **[VERIFICADO]**, con captura |
| Hoja de compartir del sistema al exportar | **[VERIFICADO]**, con captura: sale con el archivo, «Copiar» y «Guardar en Archivos». En esta pasada el paso salió en rojo porque la captura tardó más de 30 s y la prueba se rindió antes; con el margen a 120 s pasó en la siguiente (51160370851) |
| Escena de ejemplo en Dibujar (1,9 s) y en Cine (la imagen se mueve) | **[VERIFICADO]**, con capturas |
| Trazo con lápiz inventado | **[VERIFICADO]**, se ve en la captura |
| Autoguardado en IndexedDB, y «Continuar el trabajo anterior» tras reiniciar | **[VERIFICADO]** |
| Copia segura del autoguardado: escrita (5,7 MB), sigue tras reiniciar | **[VERIFICADO]** |
| Miniaturas: el lector de Swift encuentra la imagen del archivo y el sistema devuelve una miniatura de 192 × 256 hecha por la extensión | **[VERIFICADO]** en simulador. Dentro de la app Archivos, **[POR CONFIRMAR]** |
| Doble toque del Pencil (toque inventado): goma y vuelta, con los dos ajustes | **[VERIFICADO]** el camino; el toque real **[POR CONFIRMAR]** |
| Super Riso: el motor se declara listo (11 s; 40 s en otra pasada, con la máquina más lenta) | **[VERIFICADO]** que arranca y que cambia la imagen: 40 niveles de diferencia y grano visible en la captura de la pasada 51160370851, ya sin el diálogo del vídeo delante. Su aspecto y su fluidez los juzgas tú en el iPad |
| MP4 | **Aviso, dos pasadas seguidas igual.** WebKit acepta H.264, la exportación empieza y se queda en el fotograma 7 de 150. El simulador no tiene el codificador por hardware del iPad: **[POR CONFIRMAR] en tu iPad**. Además, «Cancelar» se queda en «Cancelando…» y el diálogo no se cierra: deuda apuntada en `docs/ux-debt.md` |
| Girar a horizontal | Aviso: iPadOS 27 no deja que una app en ventana cambie de orientación por código. Toda la prueba corre en vertical (1032 × 1376). No afecta al uso real |

Dato suelto de esa pasada: este WebKit no sabe codificar WebP (la miniatura de prueba salió en PNG). La app ya lo
contempla: sus miniaturas salen en JPEG donde no hay WebP, y el lector de Swift lee cualquiera de los tres.

**Pasada con v3.32.10 (51206833820, rama en 55551abb):** los mismos resultados que la siguiente. **Es la del `.ipa` que se instala.**

**Pasada con los arreglos de la revisión (51177161725, rama en 60f1930c):** todo en verde salvo los dos avisos de siempre (vídeo y giro). Recuperar un dibujo deja en su sitio el autoguardado y la copia, y «Abrir con» pregunta antes por el dibujo sin guardar. No prueba los arreglos de Swift de la papelera ni de los diálogos: eso, en tu iPad.

**Pasada de cierre (51160370851, mismo día):** todos los pasos en verde salvo los dos avisos de siempre (vídeo y giro). Su
primer intento lo canceló GitHub sin correr («no se consiguió un Mac tras varios intentos»): no es un fallo de la app,
se relanza desde la página de la pasada. Los tiempos bailan mucho de una máquina a otra (cargar el ejemplo, 1,9 o
3,2 s): no sirven para juzgar velocidad.

**Lo que NO era** (para no repetirlo): el trazo «que no cambiaba el lienzo» de la primera pasada era la medida mirando
una zona tapada, no el trazo. La hoja de compartir «sin respuesta» era la captura lenta, no la hoja.

**Pruebas en este equipo (`npm test`)**: `tests/platform.test.ts` (la web pide cada diálogo igual que antes de la costura),
`tests/platformNative.test.ts` (los archivos de la app contra un plugin de mentira: lo que vuelve de IndexedDB se
reconstruye, escritura en trozos, fallo a mitad, renombrar, descartar) y `tests/autosaveCopy.test.ts` (cuándo se
escribe, se lee y se borra la copia segura). Ninguna prueba anterior se ha tocado.

**Web** (en este equipo, en cada cierre de fase): `npm run typecheck`, `npm test`, `npm run build`. Además, comparación
archivo a archivo del `build/` de la rama contra el de `main`.

**Lo que el simulador no puede decir** (pendiente de tu iPad): Apple Pencil (presión, inclinación, latencia, palma),
fluidez al dibujar, memoria con escenas grandes, el codificador de vídeo real, los diálogos de archivos del sistema
(abrir, guardar como, elegir carpeta), una carpeta de iCloud Drive o de otro proveedor, «Abrir con Diorame» desde la app
Archivos (la prueba entra un paso más adentro), si el sistema deja sustituir el archivo de una vez o escribe encima, lo
que tarda la galería en listar una carpeta con muchos dibujos (cada miniatura lee su archivo entero) y el
comportamiento al pasar a segundo plano con poca memoria.

## 6. Pendiente de esta ronda

Hechas las seis fases. Lo que queda es lo que no se puede hacer sin iPad ni cuenta: la prueba en tu iPad (lista en el
informe, `docs/informes/`) y la primera ejecución del flujo de firma.

## 7. Instalar en un iPad

Dos caminos. **Ninguno de los dos está probado por mí**: no hay cuenta de Apple ni iPad en esta ronda. Los pasos son
los conocidos de cada herramienta; lo que pueda haber cambiado va marcado **[POR CONFIRMAR]**.

### A. TestFlight, con cuenta de pago (el camino serio)

Cuesta 99 USD al año. La app queda instalada 90 días por cada envío y se actualiza sola desde TestFlight.

1. Darte de alta en el Apple Developer Program (developer.apple.com/programs). Puede tardar de unas horas a dos días.
2. En App Store Connect ▸ Apps ▸ «+»: crear la app «Diorame» con el identificador `com.dumaker.diorame`.
3. En App Store Connect ▸ Usuarios y acceso ▸ Integraciones ▸ Claves de equipo: crear una clave con el papel «App
   Manager». Descarga el archivo `.p8` (solo deja una vez) y apunta el «Key ID» y el «Issuer ID». El «Team ID» (10
   caracteres) está en developer.apple.com ▸ Membership.
4. En GitHub ▸ el repo ▸ Settings ▸ Secrets and variables ▸ Actions: cuatro secretos (`APPLE_TEAM_ID`, `ASC_KEY_ID`,
   `ASC_ISSUER_ID`, `ASC_KEY_P8` con el texto entero del `.p8`) y una variable, `IOS_SIGNING_READY` = `true`.
   **Esos datos no se pegan en ningún chat ni entran en el repo.**
5. La rama `ios` tiene que estar fusionada en `main`: GitHub solo enseña el botón de un flujo manual si el flujo está
   en la rama principal.
6. GitHub ▸ Actions ▸ «iPad app to TestFlight» ▸ Run workflow.
7. En App Store Connect ▸ TestFlight: añadirte como probador interno. En el iPad: instalar la app TestFlight del App
   Store, entrar con tu Apple ID e instalar Diorame. El envío tarda entre 5 y 30 minutos en aparecer.

Riesgos: el flujo no ha corrido nunca, así que lo normal es que la primera pasada falle en algún detalle de firma y
haya que corregirlo (una sesión corta, con el registro de la pasada delante). Apple puede pedir antes aceptar
contratos o rellenar datos de la app.

### B. Firma gratuita de 7 días, desde Windows

Sin pagar, con un Apple ID normal y una herramienta de terceros que firma e instala por cable. La más usada en Windows
es Sideloadly; AltStore hace lo mismo. Consultado el 22/12/2026: Sideloadly 0.80.0 (sideloadly.io) declara iOS 7 a 27 y permite
quitar extensiones; AltStore añade su propia app al iPad y tiene abierto el fallo 0xe8008018 (altstoreio/AltStore#1856).
Elegida: **Sideloadly**. Sin probar con este `.ipa`.

La app no pide ningún permiso especial (no hay archivo de entitlements): llega a iCloud Drive por el diálogo de archivos del
sistema, así que la firma gratuita no la recorta por ahí. La extensión de miniaturas gasta un segundo identificador.

1. GitHub ▸ Actions ▸ última pasada verde de «iPad app» ▸ descargar el artefacto `ipad-unsigned-ipa` y descomprimirlo:
   dentro está `Diorame-<versión>-<n>-unsigned.ipa`.
2. Instalar la herramienta en el PC. Suele pedir tener iTunes e iCloud instalados desde la web de Apple (no los de
   Microsoft Store) **[POR CONFIRMAR]**.
3. Conectar el iPad por cable y aceptar «Confiar en este ordenador».
4. Arrastrar el `.ipa` a la herramienta, escribir un Apple ID y pulsar instalar.
5. En el iPad: Ajustes ▸ General ▸ VPN y gestión de dispositivos ▸ confiar en ese Apple ID. Y Ajustes ▸ Privacidad y
   seguridad ▸ Modo de desarrollador ▸ activar (reinicia el iPad).

Riesgos, de mayor a menor:

- **La contraseña del Apple ID se escribe en una herramienta que no es de Apple.** Lo prudente es un Apple ID aparte,
  hecho para esto, y no el tuyo personal.
- **Caduca a los 7 días.** La app deja de abrirse hasta volver a firmarla desde el PC. Si se firma encima sin borrar
  la app, lo de dentro se conserva. **Si se borra la app se pierde lo que viva dentro de ella**: el autoguardado, su
  copia segura y los dibujos guardados en «En mi iPad ▸ Diorame». Con este camino, guardar en iCloud Drive.
- Las cuentas gratuitas tienen topes: 3 apps instaladas a la vez y 10 identificadores nuevos por semana. La extensión
  de miniaturas cuenta como un identificador más. Si la herramienta se queja de la extensión, tiene una opción para
  quitar las extensiones: se pierden las miniaturas en Archivos y nada más.
- La herramienta cambia el identificador de la app (le añade el de tu equipo). No debería afectar a «Abrir con
  Diorame» ni al tipo `.dior` **[POR CONFIRMAR]**.
- **Apple está bloqueando la firma de algunas cuentas gratuitas desde septiembre de 2026** (0xe8008018 / 0xe8008024, «The
  provisioning profile is banned»), con cualquier herramienta y sin causa publicada. Va con el Apple ID: otra razón para no usar el personal.
- Un Apple ID que nunca ha entrado en developer.apple.com puede dar el error 1102: se entra una vez y se aceptan las condiciones, gratis.
- No sirve para repartir la app a otras personas.

## 8. Retomar

- **Rama:** `ios`. Push solo a `ios`. Sin tags y sin subir versión hasta fusionar.
- **Hecho:** las seis fases escritas. `main` (v3.32.10) fusionada en `ios`. Arreglos de la revisión independiente del 22/12/2026 (guardado fallido, papelera, diálogos por encima; sección 4).
- **Probado en simulador:** las fases 1, 3, 4 y 5 (sección 5, pasadas 51156154255, 51160370851, 51177161725 y 51206833820, las tres últimas en verde). Informe de cierre:
  `docs/informes/2026-12-22-ipad-app.md`.
- **Siguiente paso:** tu iPad. La lista de 10 minutos está en el informe. Antes hay que instalarla (sección 7).
- **Sin probar y dicho:** el flujo de firma (`ios-testflight.yml`), y todo lo que solo dice un iPad (sección 5).
- **`Package.swift`:** el del repo es el que genera `cap sync` en el Mac. Cada pasada lo deja en el artefacto como
  `Package.swift.generated`: si un día difiere del repo (al subir Capacitor o añadir un plugin de npm), se copia.
