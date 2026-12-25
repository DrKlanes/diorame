# El trazo pequeño en Fluido

Rama `nucleo-mejoras`, 25 de diciembre de 2026. Fallo visto por Moisés: un trazo pequeño en Fluido desaparece o se queda en un hilo al
soltar. «Hoy» es la versión publicada, la v3.41.0.

## Qué pasa hoy

Fluido reparte el grosor por número de muestras del lápiz y deja los dos extremos a cero (`generateTaperedStroke`). De ahí salen dos fallos:

- **Con dos o tres muestras no queda cuerpo**, por largo que sea el trazo: un latigazo rápido de 70 px se queda en nada.
- **Un trazo más corto que su grosor sale atravesado**: una astilla de lado a lado de su dirección.

Mientras se dibuja se ve la línea entera, así que al soltar parece que desaparece.

## Qué cambia

![Antes y después](media/trazo-pequeno/antes-y-despues.png)

- Un trazo de Fluido con menos de cuatro muestras, o más corto que su grosor, tiene contorno propio (`utils/smallStroke.ts`): afinado en
  las dos puntas, con el grosor de la línea en el centro y nunca más corto que ancho. Con simetría, el reflejo es exacto.
- **Lo que se ve bajo el lápiz es lo que queda.** Mientras el trazo es pequeño se pinta ese mismo contorno. Desde ahí hasta el doble de
  largo que de ancho va entrando poco a poco la línea redonda de siempre, y después solo ella.
  Desde la rama `suavizado-pincel` ya no hace falta ese paso: Fluido enseña siempre bajo el lápiz el trazo que va a quedar, afinado.
- **Los trazos normales quedan idénticos**, y la goma también. Siguen afinándose al soltar, como hoy.
- **Los trazos ya guardados no cambian**, y al cambiar el grosor de su capa conservan su contorno de siempre: el contorno nuevo tiene un número impar de puntos
  y el antiguo, par, y así se distinguen sin tocar el formato `.dior`.

Píxeles de tinta con grosor 25 y ratón real (`tools/core-check/small.mjs`), mientras se dibuja y al soltar:

| Gesto | Hoy | Con el arreglo |
|---|---|---|
| Un empujón de 5 px | 633 → 0 | 423 → 423 |
| Tres muestras | 859 → 159 | 418 → 418 |
| Un latigazo de 70 px | 2365 → 5 | 1204 → 1204 |
| Corto y despacio | 983 → 302 | 421 → 421 |
| Ida y vuelta | 673 → 24 | 417 → 417 |
| Un empujón, con simetría | 643 → 2 | 412 → 412 |

## Comprobado

- Contra la v3.41.0 (`tools/core-check/same.mjs`, con los trazos pintados en Cine): 1 852 de 1 858 momentos idénticos, con todas las vistas y
  exportaciones. Los otros seis son dos momentos del arranque de un trazo bajo el lápiz y los cuatro de un toque, que ahora se ve
  (`docs/punto-fluido.md`).
- `tests/smallStroke.test.ts`: cuerpo, puntas, simetría, sin huecos en las curvas, continuidad con los trazos normales, goma, y los guardados.
- `e2e/smallStroke.spec.ts`: cuatro gestos con ratón. Sin el arreglo fallan los cuatro.
- Las referencias congeladas (`handlers.golden.json`, `commitStroke.golden.json`) no se regeneran: `tests/helpers/smallStrokes.ts` pone el
  contorno nuevo solo en los trazos pequeños de Fluido y todo lo demás sigue fijado.

**Sin probar:** iPad y Pencil real.
