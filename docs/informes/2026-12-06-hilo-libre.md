# Informe — sesión autónoma «hilo libre» (6 dic 2026)

## 1. Resumen

- **Publicada la v3.27.4** con los tres problemas resueltos (A, B y C), un commit por problema.
  Comprobado: diorame.dumaker.com sirve la 3.27.4 (el número está en el bundle `index-CNoRdVsF.js` y en el service worker).
- **Nada queda en ramas `wip/`** y nada se ha aplazado entero. Cada problema deja un «resto» documentado (apartado 5).
- **No cambia el aspecto del dibujo ni de la interfaz**, salvo los avisos nuevos: una espera de tintas al abrir, un toast
  cuando Super Riso falla y una línea «Preparando Super Riso…» en el modal de exportación.

Estado de partida: git limpio, `main` igual a `origin/main`, versión 3.27.3. Sin cambios de otra sesión.

---

## 2. Los tres problemas

### A) Abrir un `.dior` grande bloqueaba el hilo y no había espera — **publicado**

**Causa (medida antes de tocar).** No era la lectura del archivo: leerlo y validarlo eran ~50 ms. Lo que congelaba la
página casi medio segundo era la **miniatura de «Recientes»**: cuando un archivo es antiguo (anterior a v3.21.0) no trae
miniatura dentro, y Diorame la dibujaba en el hilo principal medio segundo después de abrir, justo debajo del primer trazo.

**Qué se hizo.**
- Leer, interpretar y validar el archivo ocurre ahora fuera del hilo principal (un worker), y el dibujo llega a la página
  en trozos pequeños. Vale para todas las entradas: Bienvenida, galería (archivo y carpeta), «Recientes» y soltar un archivo.
- Si la carga tarda más de 1 s sale la **espera de tintas** «Abriendo el dibujo…» (la Bienvenida se aparta en ese momento).
  Una carga rápida no cambia nada en pantalla.
- **Abrir otro archivo a medias cancela el anterior**: solo se abre el último.
- Un archivo que no se puede leer ahora avisa con un toast (antes fallaba en silencio).
- La miniatura de un archivo antiguo se dibuja en un momento en que no molesta: al abrir la galería o la Bienvenida, al
  dejar la pestaña en segundo plano, o tras 5 s sin tocar nada.

**Cifras** (archivo más grande de la carpeta: `tiroteo-1777401679475.dior`, 21 MB, 1 715 formas, 399 188 puntos; escritorio,
servidor de desarrollo; el archivo original no se ha tocado, se trabajó con una copia temporal):

| Medida | Antes (v3.27.3) | Después (v3.27.4) |
|---|---|---|
| Tarea más larga del hilo al abrir | 410–441 ms | ninguna por encima de 50 ms (4 de 4) |
| Tiempo total bloqueado | 529–610 ms | 0 ms |
| Mayor hueco entre dos fotogramas | 384–417 ms | 33–50 ms |
| Nombre del dibujo en pantalla | 93–98 ms | 208–267 ms (el precio de trocear) |
| Soltar otro archivo a medias | se abrían los dos, uno tras otro | solo el segundo (6 de 6) |
| Con el equipo frenado ×20 | sin señal | espera «Abriendo el dibujo…» a los 2,4 s |

La miniatura de un archivo antiguo **sigue costando lo mismo** (0,4–0,6 s; hoy medí 499 y 585 ms): solo ha cambiado de
momento. Es una vez por archivo antiguo.

### B) Un fallo de Super Riso era silencioso — **publicado**

**Causa.** Si un shader no compilaba o no enlazaba, o el navegador perdía el contexto WebGL, el motor lo anotaba en la
consola y seguía: el panel decía «activado», el lienzo salía sin efecto y nadie avisaba.

**Qué se hizo.**
- El motor detecta tres cosas: fallo de compilación o enlazado, contexto WebGL perdido que no vuelve, y archivos del
  efecto que no llegan.
- Super Riso **se apaga de verdad** (panel, lienzo y exportaciones dicen lo mismo) y sale un toast «Super Riso se ha
  desactivado» con el motivo, «Tu dibujo está intacto» y un botón «Reactivar» que arranca el efecto desde cero.
- Si el fallo ocurre en plena exportación, **el archivo no se escribe** y el toast lo dice.
- Un contexto perdido que vuelve solo en menos de 4 s se sigue recuperando en silencio, como antes.
- Textos en español e inglés.

**Cifras.** Aquí no hay tiempos, hay comportamiento: antes, 0 avisos y el panel mintiendo; después, toast y efecto apagado
en el mismo fotograma del fallo (enlazado) o a los 4 s (contexto perdido). Test nuevo que **fuerza el fallo** con un WebGL
de pega cuyos programas no enlazan (`tests/superRisoFailure.test.ts`, 7 pruebas), y comprobación en el navegador forzando
el enlazado y perdiendo el contexto a propósito.

### C) Exportar justo al aparecer el efecto bloqueaba unos 11 s — **publicado**

**Causa (diagnosticada antes de tocar).** La exportación usa su propio motor de Super Riso. Si sus programas aún estaban
compilando, el primer uso **se quedaba esperando a la compilación entera con la página congelada**, y el modal de progreso
ni llegaba a pintarse. Matiz: el bloqueo no era exactamente «en el fotograma en que aparece el efecto» (ahí medí 0,4–0,5 s),
sino **al exportar mientras la técnica todavía compila** (por ejemplo, elegir Fotocopia y exportar al segundo y medio).

**Qué se hizo.** La exportación ahora pregunta «¿estás listo?» cada 100 ms sin esperar. Mientras tanto el modal dice
«Preparando Super Riso…» con un botón **Cancelar**, y la exportación arranca sola en cuanto el efecto está listo. Vale para
PNG, secuencia PNG y GIF. Si Super Riso falla durante la espera, la exportación se cancela con el aviso de B.

**Cifras** (escena de ejemplo en Cine, caché de shaders vacía, RTX 5070 Ti; tarea más larga del hilo tras el clic de exportar):

| Caso | Antes | Después |
|---|---|---|
| Fotocopia, exportar mientras compila | 8 239 y 11 283 ms (una sola tarea) | 312–402 ms (4 pasadas) |
| Fotocopia, exportar justo al aparecer el efecto | 365–509 ms | 401–474 ms (no había nada que esperar) |
| Stencil, exportar mientras compila | 1 014 ms | 541 ms |
| Riso recién encendido | 780–1 052 ms | 1 022–1 050 ms (sin cambio) |
| Cancelar durante la espera | — | no se exporta nada, 0 tareas largas |
| Tiempo hasta tener el archivo | 8,7–11,8 s | 8,5–9,1 s (no se alarga) |

El «antes» de C se midió sobre el mismo código de hoy sin el cambio C (no sobre la v3.27.3), el mismo día.

---

## 3. Decisiones tomadas sin consultar

1. **Una sola versión (3.27.4) para los tres problemas.** Un commit por problema, como pedía el encargo; una versión por
   commit habría sido tres despliegues seguidos.
2. **A · La miniatura de archivos antiguos se aplaza, no se rehace.** Hay una forma de dibujarla casi gratis (35–75 ms),
   pero cambia el encuadre de la miniatura: eso es decisión visual tuya (punto 4.4).
3. **A · La Bienvenida solo se aparta si la carga pasa de 1 s.** Así una carga normal se ve igual que siempre.
4. **A · Al abrir otro a medias, el primero se descarta sin aviso.** Un toast de «carga cancelada» por algo que el usuario
   acaba de decidir sería ruido.
5. **A · La escena de ejemplo y «Continuar trabajo anterior» no pasan por el cargador nuevo.** Ya están en memoria; meterlas
   era tocar más de lo pedido.
6. **B · Super Riso se apaga con la misma acción que el botón del panel.** Consecuencia: el dibujo queda con «cambios sin
   guardar» y suena el clic. Lo elegí porque es lo que menos toca y deja panel, lienzo y archivo diciendo lo mismo (punto 4.3).
7. **B · 4 segundos de gracia para un contexto perdido**, contados solo con la página en pantalla. Safari lo pierde a
   menudo al cambiar de pestaña y casi siempre vuelve: avisar al instante sería alarmar por nada.
8. **B y C · Si el efecto falla, la exportación no se guarda.** Mejor ningún archivo que un archivo sin el efecto que se
   había pedido. El vídeo MP4 no se cancela (graba el lienzo en vivo): queda como deuda.
9. **C · La espera tiene un tope de 90 s.** Pasado ese tiempo la exportación sigue como antes (bloqueando): nunca se queda
   colgada.
10. **C · No toqué el «calentador» de la caché de shaders**, aunque descubrí que es quien deja la pantalla sin fotogramas
    mientras compila (apartado 5.1). Quitarlo arregla eso y rompe otra cosa ya medida (cada sesión compilaría en frío). Es
    una decisión con medición previa, no un arreglo de pasada.
11. **Pruebas en el puerto 3001.** El 3000 estaba ocupado por otro proceso y no lo toqué.
12. **Galería y «Recientes» probadas con una carpeta privada del navegador** en lugar del diálogo de carpetas de Windows
    (no puedo aceptar diálogos nativos en tu nombre). El camino del código es el mismo; el diálogo real, no.
13. **Núcleo sensible: no se ha tocado.** El cambio de `StrataCanvas.tsx` está en el efecto de exportación (zona normal):
    ni bucle RAF, ni `buildRenderContext`, ni refs, ni handlers del trazo.

---

## 4. Lo que necesita Moisés (solo decisiones visuales o de producto)

1. **¿Te vale el aviso de fallo de Super Riso?** (1 min) Mira `capturas/2026-12-hilo-libre/B-fallo-enlazado-toast.jpg`,
   `B-contexto-perdido-toast.jpg` y `B-exportacion-cancelada-toast.jpg`. Textos: «Super Riso se ha desactivado» · «El efecto
   no se ha podido preparar en este equipo. Tu dibujo está intacto.» · botón «Reactivar». No se puede provocar a mano sin
   herramientas; por eso van las capturas.
2. **¿Te vale «Preparando Super Riso…» al exportar?** (3 min) Ventana de incógnito → diorame.dumaker.com → «Cargar escena de
   ejemplo» → Cine → activa Super Riso → elige Fotocopia y, sin esperar, Exportar › Captura › Alta calidad. Debe salir el
   modal con «Preparando Super Riso…» y «Cancelar», y la imagen se guarda sola al terminar. Ojo: en tu equipo es probable
   que la pantalla se quede quieta unos segundos antes de enseñarlo (apartado 5.1). Captura: `C-exportar-esperando-super-riso.png`.
3. **Cuando Super Riso falla, ¿debe quedar el dibujo como «sin guardar»?** (decisión, 1 min) Hoy sí, y suena el clic del
   botón. La alternativa es que se apague sin marcar cambios (el archivo guardado seguiría diciendo «Super Riso activado»).
4. **Miniaturas de archivos antiguos: ¿mismo encuadre o más rápidas?** (2 min) Hoy cuestan medio segundo de tirón, una vez
   por archivo, en un momento tranquilo. Pueden costar casi nada si aceptas que esas miniaturas se encuadren como las de
   los archivos nuevos (lo que se ve en el lienzo) en vez de ajustadas a la tinta.
5. **La espera «Abriendo el dibujo…» en el iPad.** (3 min) En tu escritorio no la verás: el archivo de 21 MB abre en un
   cuarto de segundo. Abre tu `.dior` más pesado en el iPad: si tarda más de 1 s debe salir la hoja de tintas con ese texto.
   Captura de cómo se ve: `A-espera-abriendo.png`.
6. **Pantalla quieta ~9 s la primera vez que se usa Fotocopia** (apartado 5.1): ¿lo damos por aceptable o abro una sesión
   para medir alternativas? Es elegir entre eso y que cada sesión tarde más en preparar el efecto.
   **Actualización del mismo día:** se abrió esa sesión y su arreglo se publicó como v3.27.5 con tu visto bueno: la pantalla
   sigue viva durante la compilación y el efecto llega 2–4 s más tarde la primera vez. Detalle: `docs/ux-debt.md`.

---

## 5. Deuda nueva o detectada

1. **Mientras una técnica compila por primera vez, la pantalla no recibe fotogramas (~9 s en Fotocopia).** Detectado hoy,
   existe desde v3.26.116, **sin tocar**. El hilo principal está libre y los clics se atienden, pero nada se pinta: ni la
   espera de tintas ni «Preparando Super Riso…» se ven hasta que la compilación termina. Causa medida: el calentador de la
   caché de shaders retiene el proceso gráfico (sin él: 561 fotogramas en el mismo tiempo). Solo la primera vez de cada
   técnica en un navegador, y tras un despliegue que cambie shaders. Detalle y alternativas: `docs/ux-debt.md`.
   **Actualización del mismo día:** arreglado en v3.27.5 (el calentador ya no retiene el proceso gráfico).
2. **La miniatura de archivos antiguos sigue costando ~0,5 s** en el hilo principal (movida de sitio, no eliminada).
3. **Riso recién encendido:** la primera exportación sigue costando ~1 s de hilo (0,6 s con todo compilado).
4. **Vídeo MP4** no pasa por la espera de C ni se cancela con un fallo de B: graba lo que haya en el lienzo.
5. **Sin compilación en paralelo en el navegador** (equipos raros), la exportación se comporta como antes de C.
6. **Escena de ejemplo y «Continuar trabajo anterior»** no tienen espera de tintas.
7. **iPad sin medir** en los tres problemas: todo se midió en Chrome de escritorio.
8. **El fallo real de enlazado no se ha visto nunca en un equipo**, solo forzado.
9. **`applySuperRiso.ts` está a 388 de 400 líneas**: lo siguiente que se le añada obliga a partirlo.

Todo está también en `docs/ux-debt.md` y en el changelog de `src/REFERENCE.md` (3.27.4).

---

## 6. Verificación y estado final de git

**Verificación (punto 3 del encargo).** `typecheck` limpio · `npm test`: 27 archivos, 1 002 pruebas en verde (25 nuevas: 10 de
carga, 7 de fallo de Super Riso, 8 de espera de exportación) · `npm run build` en verde con sus guardias. En el navegador
integrado, contra el servidor de desarrollo, con las descargas capturadas (no se guardó ningún archivo en tu equipo):

| Caso | Resultado | Captura |
|---|---|---|
| Abrir el `.dior` de 21 MB soltándolo en la Bienvenida | abre, 0 tareas largas | `V1` |
| Dibujar, Ctrl+Z, Ctrl+Shift+Z, Ctrl+Z, Ctrl+Y | cada atajo deshace o rehace (comprobado por píxeles) | `V2` |
| Guardar (Ctrl+S) | archivo de 21,0 MB generado | — |
| Cine + Super Riso con el dibujo grande | efecto en pantalla | `V3` |
| Exportar con el efecto, alta calidad y resolución de pantalla | PNG de 6,7 MB y 3,7 MB | — |
| Exportar sin el efecto | PNG de 4,0 MB | — |
| Cambiar a Stencil y exportar al instante | «Preparando Super Riso…» y después la imagen (7,2 MB) | `V4` |
| Abrir otro `.dior` con cambios sin guardar | diálogo «Cambios sin guardar»; «Abrir igualmente» abre | `V5`, `V6` |
| Galería › «Abrir archivo…» | abre, 0 tareas largas | — |
| Galería › Carpeta › tarjeta | abre, 0 tareas largas | `V7` |
| Bienvenida › tarjeta de «Recientes» | abre, 0 tareas largas | `V8` |
| Fallo forzado de Super Riso (enlazado, contexto, en exportación) | toast y efecto apagado | `B-*` |

Sin probar: el diálogo nativo de carpetas y archivos de Windows, el iPad, y el vídeo MP4.

**Git.**
- Rama: `main`, igual a `origin/main`. Sin ramas `wip/`.
- Commits de la sesión: `efd35a8` (A) · `85c6e87` (B) · `c36150e` (C) · y el de este informe (solo documentación), encima.
- Tag anotado **`v3.27.4`** sobre `c36150e`, subido y confirmado en el remoto.
- Temporales fuera del repositorio, borrados al cerrar; la carpeta `Diorame\` contiene solo `app`, `lab`, `landing` y `motion`.

---

## 7. Cierre (v3.27.6, 6-dic-2026, segunda tanda sin supervisión)

**Publicado: v3.27.6** (Lab v23.36: L-7 + L-8, con el OK de Moisés a las láminas del Lab y comprobado en su Windows: no cambia un píxel).

**Commits de la app** (sobre `d2bc728`):
- `01dfa57` · port de L-8 y L-7 (Riso independiente del motor gráfico; `renderDior` acepta `seed`). Ya existía como candidata local.
- `65a1b43` · el modal «Preparando Super Riso…» de la exportación ya no dice «Solo la primera vez en este navegador» (ES/EN): lo dice la espera de tintas del lienzo, que sale a la vez.
- `9e1b6af` · un fallo del motor apaga Super Riso **para la sesión**, no en el proyecto.
- `b48764a` · documentación: decisiones, changelog y REFERENCE §10.
- Tag anotado **`v3.27.6`** sobre `b48764a`, subido y confirmado con `git ls-remote`. Sin nuevo bump: la 3.27.6 no se había publicado.

**Decisiones**
- **El fallo no ensucia el dibujo.** El apagado es un interruptor de sesión en `superRiso/failure.ts` (`isSuperRisoSessionOff`, `setSuperRisoSessionOff`, `switchOffSuperRisoForSession`; hook `useSuperRisoSessionOff`), no `TOGGLE_FX`: sin «cambios sin guardar», sin clic, y el `.dior` guardado tras el fallo lleva Super Riso activado. Panel, lienzo, exportaciones y la espera de tintas lo leen apagado; «Reactivar» o encenderlo desde el panel lo quita y el motor arranca de cero. No hizo falta el plan B ni tocar el núcleo de `StrataCanvas` ni el reducer. Si se abre otro proyecto o se recarga la página: el interruptor sigue hasta Reactivar (una GPU que falla no es cosa del proyecto) y se pierde al recargar.
- **Las miniaturas antiguas se quedan como están**; se rehacen al volver a guardar.
- Ambas decisiones, en `docs/ux-debt.md`.

**Verificación**
- `tsc`, `npm test` (27 archivos, 1006 pruebas, +4 nuevas en `tests/superRisoFailure.test.ts`: sin «sin guardar» ni sonido, guardar conserva el ajuste, Reactivar, fallo con Super Riso apagado), `npm run build` y su guardia: en verde.
- `portsync.mjs` y `gputraps.mjs` (`lab\tools\measure\guards`): en verde (18 pasadas idénticas, 6 distintas y anotadas).
- Navegador integrado, servidor de desarrollo con `?srdebug=1`, descargas capturadas y sin diálogos: ejemplo → Cine → Super Riso (Riso) → Guardar → estado limpio → pérdida real de contexto (`WEBGL_lose_context`): toast, lienzo sin efecto, panel apagado, **sigue limpio**; guardar de nuevo: `.dior` con `superRiso: true`; «Reactivar» por el botón del panel y por el toast: efecto de vuelta con contexto nuevo, sigue limpio; PNG de alta calidad con Super Riso 2048×1536.
- Web: GitHub Pages sirve 3.27.6 y el `dior-render.js` servido (121 262 B, igual al del build) acepta `seed`.
- **Sin probar:** el fallo durante un fotograma de exportación en el navegador (solo por la prueba unitaria y porque ese camino no cambió: sigue sin escribir el archivo), y el iPad.

**Lab\tools:** push de `main` (incluye `74223c9`); ramas locales `revision/L-7` y `revision/L-8` borradas (`git branch --merged main` las listaba); `tonerv2-*` intactas. README: la fila v23.36 y las otras tres menciones de «candidata local» pasan a «publicada en Diorame 3.27.6».

**Estado git:** `app`, `lab\tools` y `lab\web`: `main` igual a `origin/main` y árbol limpio. `Diorame\` contiene solo `app`, `lab`, `landing` y `motion`.
