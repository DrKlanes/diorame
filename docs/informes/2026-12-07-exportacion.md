# Exportación reproducible con Super Riso — sesión del 7 dic 2026 (relevo)

**Publicado:** v3.28.3 (decisión de Moisés tras el relevo, el mismo 7 dic): un motor WebGL nuevo por exportación (`exportEngine.ts`; el motor guardado solo prepara programas y responde `exportReady`), test `tests/superRisoExportEngine.test.ts`, REFERENCE §10/§14 y Apéndice C, CLAUDE.md. Typecheck, tests, build, portsync y gputraps en verde.
**En wip:** nada. La sesión autónoma lo había dejado sin publicar en `wip/export-motor` porque la condición dura (10 de 10 idénticas) no se cumple en HQ ×2; sigue sin cumplirse (abajo).

## Cifras [VERIFICADO] — Chrome headless, perfil desechable, RTX 5070 Ti, D3D11 nativo, escena de ejemplo 1000×750, `Math.random` sembrado
- Código actual (v3.28.2), motor guardado, mismo fotograma ×10: hasta 6 huellas (Riso 5–6, Fanzine 4, Stencil 2, Fotocopia 5, Fotocopia agua 2). No es solo Riso.
- v3.28.3, ×10 en dos rondas: los 5 casos a ×1 → 1 huella en 20 renders, igual a la de «motor nuevo por render» del código actual (aspecto sin cambio).
- v3.28.3, HQ ×2: Riso 2 huellas (3 de 20 renders), Fotocopia 2 (1 de 20). Causa: el lienzo 2D acelerado a 2000×1500 ya sale distinto ANTES de Super Riso (solo 2D a ×2: 5 huellas en 40; a ×1: 40/40; con `--disable-accelerated-2d-canvas`: 40/40 también con Super Riso). No es el motor.
- Coste: +20–30 ms por exportación (Riso 16 → 36 ms, Fotocopia 85 → 110, Stencil 260 → 280). UI real (`tools/load-timing/srexport.mjs`, «Alta calidad»): Fotocopia 496 ms, Riso 313, Stencil 595; en frío la espera de `exportWait.ts` funciona (tarea más larga 278 ms).
- Navegador integrado, por la UI (ejemplo → Cine → «Plana» → Super Riso Riso, grano apagado): con `Math.random` fijo, 3 PNG de pantalla idénticos y 2 de «Alta calidad» idénticos; con `Math.random` real, distintos siempre (pantalla ×3, «Alta calidad» ×2). Dos exportaciones de la app hoy nunca son el mismo archivo, haya deriva o no; origen exacto [POR CONFIRMAR] (textura de tinta del 2D, o Niebla / Distorsión / Stop Motion, que estaban activos).
- LO QUE NO ES: el navegador integrado no reproduce la deriva (mismo renderer ANGLE; 22 renders iguales con el código viejo): una pasada ahí no prueba el arreglo. El residuo de HQ ×2 no es del motor.

## PARA LA SIGUIENTE SESIÓN (en orden)
0. Decisión de Moisés: qué significa «reproducible» si el render usa `Math.random` real (¿sembrarlo por exportación?). Hasta entonces dos exportaciones no son el mismo archivo.
A. Causa raíz de la deriva del motor reutilizado (tope 2 h): precisión de texturas intermedias, FBO reutilizado sin clear completo, scissor/viewport, primera ejecución frente a siguientes, carreras entre pasadas. Si aparece, sustituye al motor por exportación. Medir en Chrome real (puppeteer-core de `lab\tools\.tmp\run`), nunca en el navegador integrado.
A2. Lienzo 2D acelerado no determinista a 2000×1500: probar `willReadFrequently` solo en los lienzos de exportación y medir si cambia el antialiasing (= aspecto) [POR CONFIRMAR].
C. Comprobar si el motor del Lab también deriva (mismo método: mismo render ×10, huellas).
E. Dejar estable `__superRisoHash` con motor reutilizado y actualizar REFERENCE §14.
B1 (paso 2, sin medir; el método de L-1 es `lab\tools\measure\guards\l1check.mjs`): por lectura de código [POR CONFIRMAR], `png()` / `gif()` / `pngSequence()` leen `stateRef.current` al ejecutarse, después de la espera «Preparando Super Riso…»: un cambio de panel durante la espera entraría en el archivo. En CINEMA esa espera (caché de shaders fría) es la única ventana: el PNG es una sola tarea síncrona y el vídeo graba el lienzo vivo. Medirlo exige perfil frío, cámara «Plana» y `Math.random` fijo. Arreglo candidato: copiar el estado al pedir la exportación (efecto de exportación de `StrataCanvas.tsx`).
B1: hecho en v3.28.4 — PNG, secuencia PNG y GIF pintan con los FX del clic en «Exportar» (`fxAtClick`, `superRiso/exportWait.ts`; test en `tests/superRisoExportWait.test.ts`); sin medir en navegador. MP4 NO cubierto: graba el lienzo vivo y fijarlo exige tocar el render en vivo (núcleo, GO de Moisés).
Nota: los clics de prueba sobrescribieron el autoguardado de `localhost:3000` del navegador integrado (no el de Moisés).
