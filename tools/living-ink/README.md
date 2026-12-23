# tools/living-ink

Instrumentos de «Tinta viva» (`docs/tinta-viva.md`). Nada de aquí entra en el bundle de la app.

## Escenas

```
node tools/living-ink/generate.mjs
```

Escribe en `tools/living-ink/out/` (ignorada por git) escenas `.dior` con trazos Ink de verdad: pasan por `generateInkStroke`, el generador de la app.

| Escena | Qué es |
|---|---|
| `tinta-gorda.dior` | 12 trazos gordos en 3 capas (onda, espiral, bucles, zigzag de esquinas, rayas cortas). La capa 0, en degradado. Es la escena para mirar el movimiento. |
| `trama-fina.dior` | ~320 trazos: una trama de líneas finas y unos trazos largos encima. Es la escena para mirar el umbral de lo fino. |
| `tinta-600.dior`, `tinta-2000.dior` | 600 y 2000 trazos de ~150 puntos de recorrido en 6 capas. Son las de medir el coste. |

Las cuatro se abren también en la app con «Cargar archivo».

## Mirar (`harness.js`)

Con el servidor de desarrollo (`npm run dev -- --open false`), en la consola de `localhost:3000`:

```js
await new Promise(r => { const s = document.createElement('script'); s.src = '/tools/living-ink/harness.js'; s.onload = r; document.head.appendChild(s); });
await __inkShow({ scene: 'tinta-gorda', t: 2 });                       // un fotograma, pintado encima de la página
await __inkStrip({ scene: 'tinta-gorda', n: 6, crop: { x: 100, y: 120, w: 1166, h: 200 } }); // el mismo recorte en 6 pasos del ritmo
await __inkHash({ scene: 'tinta-gorda', t: 2 });                       // huella del fotograma
__inkHide();
```

Renderizan con el render real (`renderSnapshot`), en la vista «Plana» salvo que se pida otra (`type`, `camera`). Opciones: `on`, `force`, `rate` (0, 12, 4), `t` (segundos), `zoom`, `pan`, `layer`, `scale`, `dark`, `fx` (otros FX encendidos), `pp`, `crop`, `mag`.

En la tira, las manchas tienen que avanzar de fila en fila en el sentido en que se dibujó el trazo, y la línea no puede cambiar de sitio. Con `on: false` sale el trazo de siempre.

## Apagado = la app de antes (`offcheck.mjs`)

```
node tools/living-ink/offcheck.mjs http://localhost:3001/ http://localhost:3000/
```

Dos servidores de desarrollo: la rama de partida (`git archive <commit> | tar -x` a una carpeta temporal, unión a `node_modules`, `cacheDir` propio, `npx vite --port 3001 --strictPort --open false`, y una copia de `tools/living-ink` y de `tools/draw-stress/out`) y esta. En un Chromium desechable sin GPU pasa `pixcheck`, `pixcheck2` y `__cinemaHash` de `tools/draw-stress` y las escenas de Ink con el efecto apagado: cada caso tiene que dar la misma huella en los dos. Con el efecto encendido las escenas de Ink tienen que cambiar, o la comprobación no estaría mirando nada.

Resultado al cerrar la fase 1 (contra `encuadre`, 7ee9420a): 32 casos iguales, 0 distintos; encendido, 8 de 8 cambian.

## Coste (`cost.mjs`)

```
node tools/living-ink/cost.mjs [url] [--throttle 1,4] [--scenes tinta-gorda,tinta-600,tinta-2000] [--frames 40] [--view flat|forward] [--headless]
```

Abre un Chromium desechable con la GPU del equipo y mide, por escena: la aritmética sola (`__inkEngine`) y el render real de un fotograma con el efecto apagado, continuo, a 12 y a 4, alternados fotograma a fotograma (`__inkCost`). `--throttle 4` frena la CPU desde el navegador (un equipo lento; la GPU no se frena). La línea `gpu:` dice qué tarjeta ha usado la página: si no es la del equipo, los números con raster no valen.

No se edita `src/` mientras mide: el servidor de desarrollo recargaría la página a mitad.

Los números de cada fase están en `docs/tinta-viva.md`.
