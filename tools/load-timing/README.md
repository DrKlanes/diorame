# tools/load-timing — carga en frío/caliente, actualización del SW y puente Diorame → Lab

Medición reproducible en un Chrome real (headless, perfil propio y desechable), creada en la sesión del 25 nov 2026
(`docs/session-report-2026-11-25.md`). Nada aquí toca el perfil de Chrome del usuario.

## Montaje

`puppeteer-core` no es dependencia de la app. Se instala en una carpeta temporal y los scripts se lanzan **desde ella**
(resuelven `puppeteer-core` desde el directorio actual):

```powershell
mkdir $env:TEMP\lt; cd $env:TEMP\lt; npm init -y; npm i puppeteer-core@24
```

Chrome: `C:/Program Files/Google/Chrome/Application/chrome.exe` (o la variable `CHROME`). Los perfiles (`<profileDir>`)
y los builds de comparación van a la carpeta temporal, nunca dentro de `Diorame\`.

- `serve.mjs <port> <dir>` — servidor estático que imita GitHub Pages (`Cache-Control: max-age=600`, ETag/304, Range/206).
  `GET /__deploy?dir=<ruta>` cambia la carpeta servida (un deploy simulado); `GET /__stale?file=<ruta>` sirve esa copia
  de `dior-render.js` solo para la URL desnuda (lo que haría una caché vieja; un `?v=` llega al archivo real);
  `GET /__log` devuelve y vacía el registro de peticiones.
- `measure.mjs <url> <profileDir> [--throttle=Mbps] [--wait-update] [--verbose]` — una carga: ms hasta el lienzo, el póster,
  el vídeo reproduciendo, el logo, el aviso de versión nueva; MB de red de la página y del service worker; fallos.
  Mismo perfil = carga en caliente; perfil nuevo = en frío. `Math.random` sembrado: siempre el mismo vídeo de bienvenida.
- `staleopen.mjs <url> <profileDir> <dirSiguiente>` — pestaña abierta (controlada por el SW), deploy, 70 s, cambiar de
  pestaña y volver: ¿aparece el aviso de versión sin recargar?
- `bridge.mjs <url> <profileDir> [--runs=20] [--restart] [--fresh-lab] [--deploy=<dir>@<n>]` — N aperturas reales
  «Exportar › Super Riso ↗» (clic en el botón de exportar a 1366 px, escena de ejemplo): toast de Diorame y lo que
  muestra el Lab. `--restart`: Chrome nuevo por apertura y sin caché de shaders (cada carga del Lab compila sus shaders:
  lo que pasa tras un deploy del Lab que los cambia, en ventana privada o en un equipo nuevo).
  El build de Diorame tiene que apuntar al Lab local: `VITE_SUPER_RISO_LAB_URL='http://127.0.0.1:4175/?diorame=http://127.0.0.1:4173/dior-render.js'`.
- `labstages.mjs <labUrl> <profileDir> [--cold]` — arranque del Lab: `engine`, `ready` y el tiempo dentro de las llamadas
  WebGL de compilación/enlace. `--cold`: sin caché de shaders.
- `srstart.mjs <url> <profileDir> [--cold] [--xerox] [--xwait=ms]` — (v3.26.95) Super Riso en la app por la UI: escena de
  ejemplo → «Cine» → botón de Super Riso (panel de FX desplegado); con `--xerox`, después cambia la técnica a Fotocopia.
  Por etapa: bloqueos del hilo principal (`longTasks`, el número a comparar), tiempo dentro de compilar/enlazar y programas
  enlazados. `--cold` con un perfil NUEVO por llamada; el mismo perfil sin `--cold` = caliente (la 1.ª sesión ceba la caché).
- `dioropen.mjs <url> <profileDir> <archivo.dior> [--runs=3] [--second=<otro.dior>@<ms>] [--settle=2500] [--throttle=<n>] [--welcome] [--shot=<png>@<ms>]`
  — (v3.27.4) abrir un `.dior` por el cargador real (el archivo se suelta sobre la ventana: mismo camino que la galería,
  «Abrir archivo…» y el doble clic). Desde que se suelta: `named` (nombre en la barra), `painted` (dos frames después),
  `longTasks` (inicio y duración; `longest` y `blocked` son los números a comparar), ms dentro de `JSON.parse` en el hilo
  principal, mayor hueco entre dos `rAF` y si salió la espera de lienzo. `--second`: suelta otro archivo a los `<ms>` (la
  primera carga debe cancelarse: el nombre final y el único toast son los del segundo). `--settle=9000` alcanza a ver la
  miniatura de «Recientes» diferida (5 s sin entrada). `--throttle=20` + `--welcome` + `--shot`: la espera de lienzo en un
  equipo rápido. El archivo solo se lee. La primera pasada de un perfil recién creado puede no cargar nada (`ok: false`):
  repetir con el mismo perfil.
- `srexport.mjs <url> <profileDir> [--cold] [--tech=xerox|stencil|riso] [--delay=ms] [--at=ms] [--cancel=ms] [--shot=<png>@<ms>] [--headed] [--nowarm] [--noexport] [--idle=ms]`
  — (v3.27.4) exportar «Captura → Alta calidad» por la UI justo cuando aparece una técnica de Super Riso (o `--at` ms después
  de elegirla, mientras compila; `--delay` ms después de aparecer). Desde el clic de exportar: `exportMs` (hasta entregar el
  archivo, que se captura y no se guarda), `longTasks` (`longest` y `blocked` son los números a comparar), frames (`maxGap`,
  `frames`), cuándo sale el modal y qué dice (`modalTexts`). `prepGap` / `prepFrames` / `prepTicks` / `prepTasks`: lo mismo
  entre elegir la técnica y que aparezca (la espera de la vista en vivo). `--cancel`: pulsa «Cancelar» en el modal.
  `--headed`: ventana real. `--nowarm`: diagnóstico, anula el calentador de la caché de shaders. `--cold` con un perfil NUEVO
  por llamada. `--noexport` (6 dic 2026): no exporta nada; mide solo la espera de la vista en vivo y los `--idle` ms siguientes
  (`postGap`, `postFrames`, `postGaps`) y cierra. **Para saber si los programas llegan a la caché de disco:** perfil NUEVO
  **sin** `--cold` (1.ª sesión: compila en frío y sí escribe la caché; `--cold` la desactiva) y el MISMO perfil dos veces más
  (2.ª y 3.ª sesión): `effectAt` ≈ 0,2 s si estaban en disco, segundos si no.

Regla del proyecto: rendimiento solo en A/B alternado, viejo y nuevo en la misma sesión.

## Números del 6 dic 2026 — exportar «Alta calidad» alrededor de la primera compilación de una técnica

RTX 5070 Ti (ANGLE / D3D11), Chrome headless, servidor de desarrollo, escena de ejemplo en Cine 1366×1024, perfil nuevo y
`--cold` por pasada. «Antes» = v3.27.4 sin el cambio C (mismo árbol, mismo día); «después» = con `superRiso/exportWait.ts`.
Tarea más larga del hilo principal tras el clic de exportar.

| Caso (`srexport.mjs`) | Antes | Después |
|---|---|---|
| Fotocopia, exportar 1,5 s después de elegirla, mientras compila (`--at=1500`) | **8 239 · 11 283 ms** (una sola tarea; el modal no se pinta hasta el final) | **312 · 339 · 392 · 402 ms**; modal «Preparando Super Riso…» en el DOM a los 12–33 ms |
| Fotocopia, exportar el fotograma siguiente a aparecer el efecto (por defecto) | 365–509 ms (5 pasadas) | 401–474 ms (3 pasadas; no hay nada que esperar) |
| Stencil, mientras compila (`--tech=stencil --at=300`) | 1 014 ms | 541 ms |
| Riso al encender Super Riso (`--tech=riso`, y `--at=60`) | 1 052 · 780 ms | 1 022 · 1 050 ms (sin cambio: ~0,4 s de primer uso tras el enlace) |
| Coste base, todo compilado (`--delay=6000`): Fotocopia / Stencil / Riso | — | 338 / 495 / 605 ms |
| «Cancelar» durante la espera (`--at=1500 --cancel=1500`) | — | no se exporta nada, 0 tareas largas, sin toast |
| Tiempo hasta el archivo, Fotocopia mientras compila | 8,7–11,8 s | 8,5–9,1 s (lo que tarda la compilación; no se alarga) |

Frames mientras Fotocopia compila en frío (sin exportar nada; anterior a C, sin tocar): `rAF` a los 13–229 ms y después a los
9 063 ms — **hueco de 8,8–9,2 s** (3/3; con `--headed` igual), con 0 tareas largas. Con `--nowarm` (calentador de la caché de
shaders anulado): 561 frames, hueco máximo 67 ms. Alternativas medidas y candidata: sección siguiente y `docs/ux-debt.md`.

## Números del 6 dic 2026 (2) — el calentador de la caché de shaders: frames mientras Fotocopia compila y 2.ª / 3.ª sesión

RTX 5070 Ti (ANGLE / D3D11), Chrome 158.0.8127.108, servidor de desarrollo, escena de ejemplo en Cine 1366×1024, `srexport.mjs --noexport`.
Por pasada: un perfil NUEVO sin `--cold` (1.ª sesión) y el mismo perfil dos veces más (2.ª y 3.ª). Variantes alternadas en la
misma tanda, 3 pasadas por caso salvo donde se dice. «Hueco» = mayor intervalo entre dos `rAF` desde elegir Fotocopia hasta
que aparece (`prepGap`); «frames» = `prepFrames`; «efecto» = `effectAt`. Ninguna tarea del hilo principal > 270 ms en ningún caso.
Las variantes se midieron en una copia de HEAD fuera del repo (calentador elegible por URL); la candidata, además, con el
código del repo.

| Calentador (worker de `shaderCache.ts`) | 1.ª sesión: hueco | frames | efecto a los | 2.ª / 3.ª sesión: efecto a los | |
|---|---|---|---|---|---|
| **Antes (v3.27.4):** `LINK_STATUS` bloqueante — headless, 6 pasadas | **9,1–12,0 s** | 7–10 | 9,5–12,5 s | 0,16–0,37 s | pantalla quieta |
| Antes, con ventana (`--headed`) | **9,6–13,3 s** | 9–20 | 10,2–13,8 s | 0,17–0,31 s | igual |
| Sin calentador (diagnóstico) | 33–67 ms | 535–575 | 9,6–9,8 s | **9,4–9,6 s** | frío en cada sesión |
| **(a)** cebar después: el mismo worker bloqueante 20 s más tarde, efecto ya en pantalla | 33–67 ms | 542–583 | 9,1–9,9 s | **9,1–9,6 s** | no ceba: enlaza los 7 programas en 15–16 ms (ya están en la memoria del proceso de GPU) y no escribe nada en disco |
| **(b)** worker con la extensión activada, pregunta `COMPLETION_STATUS_KHR` y luego `LINK_STATUS` | 33–50 ms | 770–836 | 13,9–14,1 s | **13,6–14,1 s** | frío en cada sesión (trampa 11 b, también desde un worker) |
| **(b′) candidata:** el worker enlaza ANTES de activar la extensión; luego pregunta y, al completarse, `LINK_STATUS` — headless | **33–54 ms** | 771–834 | 14,0 s | **0,18–0,25 s** | frames y caché; el efecto, 2–4 s más tarde |
| (b′) con ventana | 50–83 ms | 823–882 | 13,9–14,9 s | 0,22–0,24 s | igual |
| (b′) código del repo (`:3000`), headless | 50 ms | 757–888 | 12,8–14,9 s | 0,19–0,23 s | igual |
| **(b′) + la página emite sus programas cuando el worker acaba** (prototipo en `engine.ts`, NO en el repo) — headless | 33–83 ms | 546–570 | **9,2–9,7 s** | 0,17–0,24 s | frames, caché y sin retraso |
| lo mismo, con ventana | 50–83 ms | 604–610 | 10,2–10,3 s | 0,18–0,28 s | igual |

Exportar «Alta calidad» 1,5 s después de elegir Fotocopia, con la candidata (`--cold --at=1500`, código del repo, 2 pasadas): entre
el clic y el archivo, **830–832 frames** (antes: el modal no se pintaba hasta el final), hueco máximo 350–417 ms (la captura),
modal «Preparando Super Riso…» a los 37–51 ms y visible junto a «Calentando la fotocopiadora…» en una captura a los 3 s; el
archivo llega a los 14,4 s (antes 8,5–9,1 s: mismo retraso que el efecto).

Stencil y Riso con la candidata (`--tech=`, un perfil cada uno, código del repo; «antes» en la copia con el worker bloqueante):
Stencil 1.ª sesión 1,14 s con hueco de 17 ms (antes 0,97 s con hueco de 0,55 s), 2.ª / 3.ª 0,39–0,40 s (antes 0,35 s); Riso al
encender 0,40 s (antes 0,35 s), 2.ª / 3.ª 0,13–0,14 s (antes 0,28 s).

**v3.27.7 — el paso de `engine.ts` en el repo** (la página emite sus programas cuando el worker acaba; el motor de exportación
espera al mismo calentador). Misma máquina y método, headless, servidor de desarrollo, **una pasada por caso**: Fotocopia con
perfil nuevo — hueco 50 ms, 562 frames, efecto a los 9,5 s; 2.ª sesión del mismo perfil, 0,22 s. Riso al encender 0,37 s; Stencil
0,91 s. `--cold --at=1500` (exportar mientras compila): archivo a los 8,6 s del clic (10,1 s desde elegir Fotocopia; v3.27.5:
14,4 s), 488 frames, hueco máximo 250 ms, tarea más larga 239 ms, modal «Preparando Super Riso…» a los 40 ms.

Lo que explican los números: con la extensión activada al enlazar, el navegador resuelve el enlace por su cuenta y el binario
se queda en la memoria del proceso de GPU, sin pasar a disco; enlazando antes de activarla, lo resuelve el `LINK_STATUS` del
worker y sí pasa. Los ~14 s de (b) y (b′) son dos compilaciones de `FS_XCOLOR` a la vez (la de la página y la del worker) con la
página pintando; la última fila compila una sola vez. (c) — trocear `FS_XCOLOR` — se hizo en v3.28.1 (sección siguiente). Entonces no se había medido: pasaba por el Lab
(`docs/ux-debt.md`).

## Números del 6 dic 2026 (3) — v3.28.1: un programa de color por medio y compilación por técnica (Lab v23.41)

RTX 5070 Ti (ANGLE / D3D11), Chrome headless, escena de ejemplo en Cine 1366×1024. «Antes» = v3.28.0 (`git archive` de HEAD servido en
`:3001`); «después» = el árbol de v3.28.1 en `:3000`; alternados, **una pasada por caso**. `srexport.mjs <url> <perfil> --tech=… --noexport`:
perfil NUEVO (1.ª sesión, escribe la caché de shaders) y el mismo perfil otra vez (2.ª). «Efecto» = `effectAt`; «hueco» = `prepGap`.

| Técnica (estilo por defecto) | 1.ª sesión: efecto, antes → después | hueco | 2.ª sesión: efecto | hueco > 100 ms tras el efecto |
|---|---|---|---|---|
| Fotocopia («Fanzine a rotulador») | 9 941 → **5 636 ms** | 67 → 33 ms | 147 → 178 ms | ninguno (117 → 100 ms) |
| Riso (al encender Super Riso) | 405 → 398 ms | 17 → 17 ms | 136 → 126 ms | 439 → 433 ms, el primer frame con el efecto (ya estaba) |
| Stencil | 996 → 936 ms | 17 → 17 ms | 395 → 388 ms | 333 → 250 ms (1.ª) · 267 → 283 ms (2.ª), ya estaba |

Fotocopia con otro medio: el estilo tiene que estar puesto ANTES del primer uso de Fotocopia, así que va en dos sesiones del mismo
perfil (guion suelto, no está en el repo: sesión 1 elige el estilo y vuelve a Riso, el autoguardado lo recuerda; sesión 2 con
`--disable-gpu-shader-disk-cache`, «Continuar trabajo anterior» → Cine → Fotocopia):

| Estilo | Efecto, antes → después | Programas enlazados | hueco |
|---|---|---|---|
| «Flyer punk» (B/N) | 9 710 → **285 ms** | 14 → 8 | 67 → 17 ms |
| «Acuarela sobre copia» | 10 151 → **832 ms** | 14 → 12 | 67 → 17 ms |

Lo que queda son los ~5,6 s del rotulador (`FS_XCOLOR_M`). Sin medir: iPad / Metal / Safari.

## Números del 6 dic 2026 — abrir un `.dior` de 21 MB (1 715 formas, 399 188 puntos, sin miniatura embebida)

RTX 5070 Ti, Chrome en modo headless, servidor de desarrollo, v3.27.3 → v3.27.4.

| Medida | v3.27.3 | v3.27.4 |
|---|---|---|
| Tarea más larga del hilo principal en los 2,5 s tras abrir | 410–441 ms | **ninguna > 50 ms** (4/4) |
| Bloqueo total (suma de tareas largas) | 529–610 ms | **0 ms** |
| `JSON.parse` en el hilo principal | 70–77 ms (2 veces: carga + miniatura) | 0 |
| Mayor hueco entre dos frames | 384–417 ms | 33–50 ms |
| Nombre en pantalla / pintado | 93–98 ms / 168–171 ms | 208–267 ms / 249–324 ms |
| Miniatura de «Recientes» (archivo sin miniatura) | a los 0,67 s de abrir: 441 + 118 ms | tras 5 s sin entrada: 411 + 115 ms (mismo coste, otro momento) |
| Soltar otro archivo a los 20 / 60 / 120 ms | se abrían los dos, uno tras otro | 6/6: solo el segundo, un toast |
| CPU frenada ×20, sobre el Welcome | sin señal | espera «Abriendo el dibujo…» a 2,4 s, Welcome retirado |

Qué era cada tarea larga de v3.27.3 (perfil de CPU): `[16, 51]` = `FileReader.onload` (`JSON.parse` + validación);
`[674, 441]` y `[1126, 118]` = la miniatura de «Recientes» (`frameOf` → `getLayerBoundingBox` ≈ 0,49 s, `renderDior` ≈ 0,1 s
y un segundo `JSON.parse` del archivo entero).

## Números del 25 nov 2026 (RTX 5070 Ti, Chrome 158, servidor local tipo GitHub Pages)

| Medida | Antes | Después |
|---|---|---|
| Lab en frío hasta `ready` (`labstages --cold`, 3 rondas) | v23.5 8,05 s · v23.8–23.10 8,65 s (≈7,6 s compilando 19 programas en serie) | v23.11 **1,19 s** |
| Lab en caliente | 0,62 s | 0,58 s |
| App: activar Super Riso en CINEMA, en frío (`srstart --cold`, 4 rondas alternadas, v3.26.94 → v3.26.95) | 1,04 s | **0,72 s** |
| App: pasar a Fotocopia en frío | 6,2 s (`FS_XCOLOR` solo: ~5,7 s) | 5,9 s |
| App: Super Riso / Fotocopia en caliente (2.ª y 3.ª sesión del mismo perfil) | 0,09–0,10 s / 0,10–0,11 s | 0,06–0,16 s / 0,09–0,12 s |
| App, DESCARTADO: lanzar al crear el motor los programas de Fotocopia y Stencil | — | Fotocopia en frío 0,1 s (esperando 8 s) / 3,7 s, pero la 2.ª sesión 4,1–4,3 s (3/3): no quedaba en la caché |
| Primera apertura tras un deploy del Lab que cambia shaders (caché caliente de la versión anterior) | 6,0–6,6 s | ~1,2 s (como en frío) |
| Diorame → Lab, Chrome nuevo por apertura (`bridge --restart`) | v3.26.87 + v23.10: 9/10 ok, ~10 s cada una | v3.26.91 + v23.11: **20/20**, mediana 3,0 s |
| Diorame → Lab, pestaña del Lab reutilizada (`bridge`) | 20/20, 1,4 s | 20/20, 1,4 s |
| `dior-render.js` viejo en caché + deploy (los chunks a los que apunta ya no existen) | el Lab: «No se pudo cargar el motor de Diorame» | 3/3 ok (reintento sin caché) |
| Compatibilidad cruzada | — | app nueva + Lab v23.10: 6/6 (~10 s); app v3.26.87 + Lab v23.11: 6/6 (3,0 s) |
| Frío a 10 Mbps: logo del modal | 6,55 s | 1,55 s |
| Frío a 10 Mbps: imagen en el panel del vídeo | nada hasta el vídeo (1,8 s) | póster a 1,3 s |
| Frío a 10 Mbps: lienzo / vídeo reproduciendo | 1,08 s / 1,78 s | 1,10 s / 1,80 s (igual) |
| Actualización (SW instalado, deploy, recargar): MB que baja el SW / aviso | 3,7–4,5 MB / 5,05 s | 1,54 MB / 4,9 s |
| Pestaña abierta durante un deploy, volver a ella | el aviso no aparece nunca | aviso a 0,34 s |
| Precache del SW | 4,30 MB (logo de 1,6 MB dentro) | 2,82 MB |
| v3.26.52 frente a v3.26.87, frío a 10 Mbps | lienzo 1,09 s · vídeo 1,80 s en ambas | (sin regresión entre ellas) |
