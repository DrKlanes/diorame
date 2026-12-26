# Diorame · Contexto al 21 dic 2026 (v3.31.72): visor de diorama y «Enviar al móvil»

Texto único para llevar a `contexto-producto.md` y seguir desde el otro chat. Cubre v3.31.43–v3.31.72. Detalle técnico: `src/REFERENCE.md` (Apéndice C), `docs/ux-debt.md` y `docs/mobile-parallax-investigacion.md`.

## Dónde estamos

- **Última versión que toca el visor: v3.31.71** (la versión en producción se lee en `src/constants/version.ts`). Todo subido, nada a medias. v3.31.72 («Todas las capas» en Mover), v3.31.73 («Redes» en Cine) y v3.31.74 (nombres de los botones) son del editor y de Cine, no del visor.
- **El frente del visor está construido entero.** Falta la ronda de pruebas de Moisés en sus aparatos.
- **El enlace de 24 h está investigado y aparcado** por decisión de Moisés.

## Qué hace hoy el visor

- **Ver un dibujo como diorama** inclinando el móvil o la tableta; en un ordenador, con el ratón y dentro de una ventana con forma de móvil o tableta.
- **Cómo se abre:** en móvil y tableta, con grunge, partículas y Stop Motion encendidos (se apagan en «Efectos») y con la lente a 450 mm. Los dibujos con cámara Órbita, Arco, Grúa o Travelling conservan la lente del proyecto.
- **Cuatro efectos en «Efectos»:** grunge, partículas, Stop Motion y viñeta. La viñeta abre apagada siempre; es el negro de Cine un 15 % más fuerte, en elipse según la forma de la ventana. En móvil apaisado el menú va en dos columnas.
- **Con el dibujo reducido**, se mueve libre por la pantalla sin perderse de vista.
- **Al girar el dispositivo** el encuadre se recoloca solo. Si se ha movido a mano, conserva el centro y la cantidad de dibujo a la vista.
- **Logo de Diorame** arriba al centro, a 34 px. En móviles de menos de 410 px de ancho se oculta mientras está el botón «Encuadre inicial».

## «Ponerlo en la mesa» (v3.32.0, 22 dic 2026): a la vista de todos desde v3.32.1

- El dibujo en realidad aumentada, capa por capa, sobre una mesa de verdad. El visor es la vista previa y sus efectos viajan; en «Efectos», un bloque «En la mesa» con «Sombra», «Marcas» («Marcas y mando» en iPhone y iPad) y «Separación», que el aparato recuerda desde v3.32.5; se eligen también en los ajustes de la tarjeta de antes de la cámara y viajan desde el ordenador. Con esa tarjeta abierta no hay nada más en pantalla: el dibujo, desenfocado, detrás. «Tinta viva» sale entre los efectos, tras Stop Motion, si el dibujo tiene alguna capa que pueda caminar (26 dic 2026): el visor no la pinta, la mesa sí.
- El botón sale en el visor donde se puede; en un ordenador, siempre, y lo manda al móvil.
- Un envío abierto dentro de Instagram pide pasar a Safari (v3.32.5).
- iPhone y iPad en Safari o Chrome; Android en Chrome con ARCore; desde el ordenador, con el código de «Enviar al móvil». Gafas, fuera por ahora.
- Lo que queda: `docs/ux-debt.md`.

## Las tres formas de enseñar un dibujo

1. **«Enviar al móvil» (QR o enlace).** Va directo del ordenador al móvil, cifrado, sin guardarse en ningún servidor de Diorame. En un ordenador se abre una ventana aparte y el editor queda libre. **El enlace vale mientras esa ventana siga abierta.** Llega con la lente y el encuadre que se tenían en el visor.
2. **Enlace fijo con nombre.** `?ver=nazgul`, `?ver=diorama-3d`, `?ver=verbena`, `?ver=noel` y `?ver=london`: siempre disponibles, con el ordenador apagado. Es lo que sirve para una story de Instagram. Cada dibujo nuevo hay que añadirlo a la app, y quien abre el enlace puede descargarse el `.dior`.
3. **Compartir → Diorame en Android**, con la app instalada: un `.dior` compartido se abre en el visor. En iOS no existe.

## Qué se publicó

| Versión | Qué cambia |
|---|---|
| 3.31.43 | Visor en el ordenador: ventana con forma de dispositivo y ratón |
| 3.31.44 | Página de prueba de conexión (`?conexion=1`), solo diagnóstico |
| 3.31.45–46 | Compartir → Diorame en Android; texto de Privacidad al día |
| 3.31.47–48 | «Recargar» lleva de verdad a la versión nueva |
| 3.31.49 | «Enviar al móvil» con QR |
| 3.31.50–51 | Auditoría de seguridad del envío y del `.dior` recibido; el encuadre también viaja |
| 3.31.52–53 | También por enlace; el móvil ya no pide un `.dior` cuando falla |
| 3.31.54 | Brillo morado en «Activar movimiento» |
| 3.31.55 | Cerrar y reabrir el panel ya no mata el enlace |
| 3.31.56 | Tres efectos encendidos y 450 mm al abrir en móvil |
| 3.31.57 | Envío en ventana aparte |
| 3.31.58 | Enlace fijo `?ver=nazgul` |
| 3.31.59 | Arreglo del envío: dos caminos para encontrarse, y el móvil dice qué falló |
| 3.31.60 | Giro del móvil, foco, enlaces con la app instalada, vigilancia diaria de los servidores, logo mayor |
| 3.31.61 | «Recientes» solo donde el navegador reabre archivos (Chrome y Edge) |
| 3.31.62 | Enlace fijo `?ver=verbena` |
| 3.31.63 | Ventana de envío: no corta un envío en curso, caduca al momento, tableta con trackpad |
| 3.31.64 | Un horneado que falla al girar se reintenta con menos memoria, sin el aviso de «abrir» |
| 3.31.65 | Pendientes bajos de la auditoría: textos del plan B y de privacidad, una sola X, la ventana no relee el paquete |
| 3.31.66 | En el visor ninguna capa queda quieta: las fijadas en 3D se mueven poquísimo (10 % de la que más), sin enseñar su borde |
| 3.31.69 | Enlace fijo `?ver=noel`, con la lente y el encuadre del iPad |
| 3.31.70 | Con el dibujo reducido, se mueve libre por la pantalla sin perderse de vista |
| 3.31.71 | «Viñeta» en «Efectos», apagada al abrir |
| 3.54.1 | Enlace fijo `?ver=london` |

## Pendiente de Moisés: pruebas en aparatos

- [ ] v3.31.71: la viñeta en el móvil y el iPad (fuerza y menú en apaisado); en el PC, OK de Moisés el 21 dic antes del 15 % extra.
- [ ] v3.31.70: reducir el dibujo y moverlo (dedos y ratón), girar el dispositivo y enviar al móvil con el dibujo en una esquina.
- [ ] Enviar por wifi y con datos; por QR, por Telegram y por WhatsApp; en el Pixel y en el iPad.
- [ ] Girar el móvil con el visor abierto, sin tocar el encuadre y después de moverlo.
- [ ] Fluidez y batería con los tres efectos, y si el grunge tiene la fuerza justa.
- [ ] Si 450 mm da bastante profundidad.
- [ ] Compartir → Diorame en el Pixel (primero con un dibujo sin importancia).
- [ ] Con Diorame instalado y abierto en el ordenador, pulsar un enlace de recibir.
- [ ] v3.31.66 en el móvil y el iPad: el mago y Verbena con el fondo fijado moviéndose poquísimo (en el PC, OK de Moisés el 21 dic).
- [x] v3.32.0, la mesa: OK de Moisés el 22 dic («funciona de diez»).
- [ ] Encuadre de `nazgul`: abrir `?ver=nazgul&tilt=1` en vertical y en apaisado, encuadrar y copiar las dos líneas «abre:».

## Decidido y descartado (no volver a proponer)

- **Fuera del visor:** profundidad de campo, distorsión de lente, aviso de capas que no cubren el encuadre y «Guía del visor».
- **El envío no usa servidor propio.** Con redes que no dejan conectar (algunas de empresa o de invitados), no llega, y el móvil lo dice.

## Enlace de 24 h: aparcado (19 dic 2026)

- **Conclusión:** se puede, gratis, con un buzón propio en Cloudflare que guarda el dibujo cifrado y lo borra a las 24 h. Según su documentación, no pide tarjeta y al pasarse del límite corta en vez de cobrar.
- **Sin probar:** hace falta una cuenta para comprobar que funciona con dibujos grandes.
- **Lo que cambia:** Diorame dejaría de ser «sin servidor» y guardaría 24 h dibujos de otras personas. Es la decisión de fondo.
- **Sin servidor propio no hay vía fiable.** La mejor alternativa es usar el Dropbox o Drive de quien envía.
- **Para retomarlo:** crear la cuenta de Cloudflare y empezar por una prueba de una hora. Plan, números y fuentes: `docs/enlace-24h-investigacion.md`.
- **Idea que sale de ahí:** un formato de archivo más compacto reduciría los envíos entre 5 y 8 veces. También aceleraría el envío actual con datos móviles.

## Riesgos que conviene recordar

- **El fallo del envío del 18 dic no tiene causa demostrada.** Volvió a llegar con v3.31.59. Si se repite, apuntar la frase que enseña el móvil: dice en qué tramo falló.
- **El envío depende de servidores públicos de terceros** para que los dos equipos se encuentren. GitHub los comprueba cada día y manda un correo si quedan pocos. Ese día hay que sustituirlos a mano.
- **iOS corta el envío** si el visor pasa a segundo plano a medias.

## Siguientes pasos

1. Pruebas en aparatos de la lista de arriba.
2. Una tanda de ajustes con lo que salga.
3. Elegir el siguiente frente: medir en iPad, llevar los efectos a Dibujar (pausado, `docs/fx-in-draw.md`), el formato compacto o el enlace de 24 h.
