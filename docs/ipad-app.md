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
| `src/platform/native/pwaRegisterStub.ts` | Lo que la app recibe en lugar del registro del service worker: nada que registrar, nunca hay «versión nueva». |
| `ios/` | El proyecto de Xcode. `App/App/` tiene el arranque (plantilla de Capacitor), el icono, la pantalla de inicio, los permisos (`Info.plist`, textos en español e inglés) y los plugins propios. |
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
- **Por debajo de 768 px de ancho sale la pantalla de «dispositivo pequeño»**, también si la app se usa en ventana estrecha (Slide Over, Stage Manager). Se deja así en esta ronda; anotado en `docs/ux-debt.md`.

## 5. Qué está probado y dónde

**Autoprueba en simulador** (cada push; resultados en la pasada de GitHub). Dos arranques de la app:

| Paso | Qué comprueba |
|---|---|
| `secure-context` | Contexto seguro y `crypto.randomUUID`. |
| `webgl2`, `worker`, `fonts`, `textures` | WebGL2, un worker arrancado como los de la app, las 15 variantes de las 7 familias de letra y las 5 texturas. |
| `h264-encoder` | Si este WebKit acepta codificar H.264 (aviso si no). |
| `storage-write` | Escribe una marca en IndexedDB y en localStorage. |
| `example-in-draw` | Bienvenida ▸ «Cargar escena de ejemplo»: la escena aparece en el lienzo de Dibujar. |
| `stroke` | Un trazo con un lápiz inventado, por los manejadores reales de la app (aviso si no cambia el lienzo). |
| `autosave-written` | El autoguardado de la app llega a IndexedDB. |
| `cinema` | Cine: el lienzo tiene imagen y se mueve. |
| `video-mp4` | Exportar ▸ Vídeo ▸ Exportar vídeo, 1280 px: sale un MP4 de verdad, y un `<video>` lo lee (aviso si falla). |
| `super-riso` | Se enciende Super Riso y su motor dice que está listo, sin apagarse solo. |
| (reinicio de la app) | |
| `storage-after-restart` | La marca sigue en IndexedDB y en localStorage. |
| `autosave-restored` | La bienvenida ofrece «Continuar el trabajo anterior» y el dibujo vuelve. |
| `portrait` | La app gira a vertical. |

Estado: **[POR CONFIRMAR] hasta la primera pasada en GitHub.** Los resultados reales se apuntan en «Retomar».

**Web** (en este equipo, en cada cierre de fase): `npm run typecheck`, `npm test`, `npm run build`. Además, comparación
archivo a archivo del `build/` de la rama contra el de `main`.

**Lo que el simulador no puede decir** (pendiente de tu iPad): Apple Pencil (presión, inclinación, latencia, palma),
fluidez al dibujar, memoria con escenas grandes, el codificador de vídeo real, iCloud Drive, los selectores de archivos
del sistema y el comportamiento al pasar a segundo plano con poca memoria.

## 6. Pendiente de esta ronda

Por fases, en orden: (2) capa `platform` en la web, sin cambio visible; (3) archivos nativos con plugin propio en Swift
(abrir, guardar encima, guardar como, carpeta, permisos que duran, «Abrir con Diorame», compartir); (4) copia del
autoguardado en archivo; (5) miniaturas de `.dior` en Archivos y doble toque del Pencil, si hay margen; (6) flujo de
firma y TestFlight escrito y desactivado, y fusión de `main` en `ios`.

En esta fase 1 las exportaciones todavía no salen de la app: la autoprueba recoge el archivo antes de que WebKit lo
reciba. La salida real (hoja de compartir) llega en la fase 3.

## 7. Instalar en un iPad

Se escribe al cerrar la ronda (informe en `docs/informes/`): TestFlight con cuenta de pago, y firma gratuita de 7 días
desde Windows, con sus riesgos.

## 8. Retomar

- **Rama:** `ios`, desde `main` v3.32.3. Push solo a `ios`. Sin tags y sin subir versión hasta fusionar.
- **Hecho:** fase 1 escrita (esqueleto, compilación propia, autoprueba, flujo de GitHub).
- **Siguiente:** mirar la primera pasada de `ios.yml`, arreglar lo que falle, apuntar aquí los resultados reales y las
  capturas, y seguir con la fase 2.
- **Ojo:** si `cap sync` en GitHub deja un `Package.swift` distinto del que está en el repo, viene en el artefacto como
  `Package.swift.generated`: se copia al repo para que quede igual.
