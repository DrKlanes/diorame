**No necesito que decidas nada. Falta ver en el Pixel una cosa: abrir la mesa con «Tinta viva» apagada y encenderla ya sobre la cámara.**

# Tinta viva en la mesa, para todos · 26 dic 2026

Rama `tinta-mesa-abierta`, desde `main` v3.53.0. Dos commits, sin versión, PR ni fusión.

## 1. La tinta (`c1bc7c7b`)

- **Sale como en Cine:** si el dibujo lleva Tinta viva encendida, la mesa se abre con la tinta caminando.
- **Interruptor «Tinta viva»** (en inglés, «Living ink»), detrás de Stop Motion, que es como se llama en pantalla la Vibración. Está en «Efectos», en la tarjeta de antes de la cámara y sobre la cámara de Android. No sale si el dibujo no tiene ninguna capa que pueda caminar.
- **Se puede encender** aunque en Cine esté apagada: usa la fuerza y la mancha que guarda el dibujo.
- **Lo elegido viaja al móvil** y aguanta una recarga.
- **«Reducir movimiento»:** se abre apagada, como los otros efectos, y se puede encender a mano.
- **Un enlace con `?tintamesa=1`** se abre igual que sin él.
- **En la documentación:** London, visto perfecto en iPad y en Pixel; las capas de varios colores o degradado, quietas por decisión tuya.

## 2. La sombra (`1d560115`)

`DARK`, de 0,73 a 0,80. La sombra queda un 9 % más densa (un 10 % en el dibujo de muestra) en iPhone, iPad y Android, con la misma forma.

## Comprobado en el PC

| Qué | Resultado |
|---|---|
| Tinta apagada, contra `main` | idéntico byte a byte en las 10 comparaciones (5 dibujos, London también en WebKit) |
| Tinta encendida, contra la prueba que viste | idéntico en los 2 dibujos comparados |
| Con la sombra nueva | en el archivo solo cambia la imagen de la sombra; sin sombra, idéntico |
| iPhone y Android simulados, y ordenador | el interruptor sale donde debe; lo elegido viaja |
| Archivo principal | 746 KB de 750; 22 bytes más que en `main` |
| Pruebas | 2753 de 2753; 11 de uso en navegador, también bien; ninguna bailó |

## Lo que conviene saber

- **En «Efectos» del visor, pulsar «Tinta viva» no cambia nada a la vista.** El visor no pinta la tinta; ese interruptor decide cómo sale a la mesa.
- **En Android se prepara solo lo elegido,** para que quien la lleve apagada no pague nada. Si se enciende ya sobre la cámara, las poses se pintan en ese momento, una sola vez: 2,6 s con London en el PC, sin tarjeta gráfica. La imagen puede pararse a ratos. Después cambia al instante.
- **La escena de ejemplo no tiene interruptor:** sus capas llevan tinta de varios colores.

## Sin ver en aparato

- El caso del Pixel de la primera línea.
- La sombra nueva, en iPad y en Pixel.
- El envío real de un ordenador a un móvil con el interruptor cambiado: en el PC he comprobado lo que sale y, aparte, lo que se abre.
