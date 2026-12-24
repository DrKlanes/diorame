# Guardar, abrir y recuperar: de qué maneras se podía perder un dibujo

Auditoría del 24 dic 2026 sobre la v3.38.0. Rama `guardado-seguro`, sin publicar. Todo lo que sigue se probó en Chromium de
escritorio con dibujos del repo o fabricados.

**En corto:** había nueve maneras de perder trabajo sin aviso que se podían arreglar sin preguntar, y están arregladas. Quedan
seis que necesitan tu decisión. Las dos primeras pueden costar un dibujo entero.

## Arreglado

Cada una tiene una prueba que falla en la v3.38.0 y ahora pasa. De más a menos importante:

1. **Texto sin pulsar «Listo».** Guardabas con el texto aún abierto, la app decía «Proyecto guardado» y el texto no estaba ni en
   el archivo ni en la copia de seguridad. Ahora se guarda desde la primera letra. Un texto abierto tampoco pasa ya al dibujo
   nuevo.
2. **El último trazo, al cerrar o recargar enseguida.** Se perdía. Ahora se guarda antes de salir.
3. **Clic en otro sitio mientras escribes.** Borraba lo escrito, sin deshacer. Ahora se queda donde estaba.
4. **El dibujo de la última vez, si pesaba.** Tarda en leerse al abrir la app, y mientras tanto cargar el ejemplo o soltar una
   imagen lo pisaba sin preguntar. Ahora esperan y sale la pregunta de siempre.
5. **Abrir un archivo mientras dibujas.** Si terminaba de cargar a mitad de un trazo, ese trazo acababa en el dibujo recién
   abierto. Lo mismo con «Guardar antes». Ahora espera a que levantes el lápiz.
6. **Abrir un reciente que tarda.** Lo que cambiabas mientras cargaba se sustituía sin preguntar.
7. **Dos copias del mismo dibujo y un disco lento.** Guardar dos veces y abrir la copia vieja en medio escribía la vieja encima
   de la nueva: de 6 formas quedaban 2. Muy raro, pero dañaba el archivo.
8. **Estrechar mucho la ventana justo tras un trazo.** El editor deja paso a la pantalla de móvil y el trazo no se guardaba.
9. **Un punto suelto de pincel en Fluido.** Desaparecía al ampliar su capa más de un 6 % o al combinarla varias veces.

En un commit aparte, lo que pediste de Mover: un trazo Uniforme y un punto suelto ya se ven moverse, escalar, estirar y girar. La
última imagen del arrastre y la primera al soltar son la misma, a 0 px.

## Necesita tu decisión

Ordenado por lo que puede costar. No hay nada construido.

1. **Descarga cancelada (iPad, Safari y Firefox).** Ahí guardar es descargar una copia, y la app no puede saber si la aceptaste.
   Dice «Proyecto guardado» y borra la copia de seguridad: si cancelaste, al recargar no queda nada. *Propuesta:* no borrar
   esa copia al descargar y seguir ofreciéndola en la bienvenida. No añade preguntas; a veces ofrecerá algo que ya tienes.
2. **Dos pestañas a la vez.** Comparten una sola copia de seguridad. Se pierde exactamente esto:
   - Gana la última que dibuja: si se cierran las dos, solo vuelve un dibujo.
   - Guardar o descartar en una borra la copia de la otra, que no se rehace hasta su siguiente cambio.
   - Una borra las fotos de la copia de la otra: el dibujo vuelve sin su foto y sin decirlo.

   *Propuesta más sencilla:* una copia por pestaña, y que la bienvenida ofrezca la más reciente de las que se quedaron sin
   guardar. Sin avisos ni preguntas nuevas.
3. **Archivo de una versión más nueva de Diorame.** Se abre como si nada y, al guardar, pisa el original y borra lo que esta
   versión no entiende. Ya pasó con las imágenes de la v3.30. *Propuesta:* abrirlo sin enlazarlo al original, para que
   «Guardar» pida dónde, con el diálogo de siempre. El original queda intacto.
4. **Un toque de pincel en Fluido no se ve.** El punto está en el dibujo, pero Chrome y Edge de hoy no lo pintan; en Uniforme y
   en Tinta sí. Es una línea del motor de pintado. *Ojo:* al arreglarlo reaparecerán puntos en dibujos que ya tienes, y sus
   exportaciones cambiarán.
5. **Dibujo recuperado sin sus fotos.** Al abrir un archivo así, la app lo avisa; al recuperar, no. *Propuesta:* usar ese mismo
   aviso. Si eliges una copia por pestaña, casi no debería pasar.
6. **Dibujos de más de 150 MB.** Se guardan, pero la app se niega a abrirlos. Leído en el código, sin reproducir.
   *Propuesta:* quitar el tope al abrir en ordenador.

## Sospechas, sin reproducir

- El mismo archivo abierto en dos pestañas, o cambiado desde otro equipo por la nube: gana el último que guarda, sin aviso.
- Un autoguardado en marcha justo al terminar de guardar podría dejar una copia vieja: ofrecería algo ya guardado, no perdería
  nada.
- Safari puede cerrar el almacén del navegador en segundo plano. Hay reintento y aviso; falta verlo en un aparato.
- «?» recién abierta la app tenía el mismo fallo que el 4 de arriba. Pasa por el arreglo, pero no lo probé suelto.

## No he podido probar

- **iPad y Safari, nada.** Lo primero que miraría: cambiar de app justo tras un trazo, Split View estrecho y cancelar la descarga.
- **Firefox.** Su manera de guardar, descargando, sí se probó, pero en Chromium.
- **Un disco lleno, un permiso retirado y las ventanas de abrir y guardar del sistema, de verdad.** Se probaron con archivos
  simulados dentro del navegador, no en una carpeta tuya.
- **Pasar de una versión publicada a la siguiente.** Está leído y tiene pruebas; no se ha hecho con dos versiones reales.
- **.dior antiguos de cada época:** en el repo solo hay dos.

## Está bien

- Lo que dice el archivo es lo que hay en pantalla: guardado, reabierto y vuelto a guardar, no cambia nada.
- Disco lleno o permiso retirado: el original queda intacto, sale el error y el dibujo sigue como no guardado.
- Cancelar el guardado: no se pierde ni se da por guardado.
- Dibujar mientras guarda y guardar dos veces seguidas.
- Archivos cortados, vacíos o que no son de Diorame: se rechazan sin tocar tu dibujo. Con formas dañadas, abre el resto y lo dice.
- Los dos .dior antiguos del repo abren enteros.
- Un dibujo de 53 MB se autoguarda unos 3 segundos después del trazo.
- Sin espacio en el navegador: un aviso, y vuelve a guardar en cuanto hay sitio.
- Deshacer y rehacer alrededor de guardar, también con imágenes.
- Exportar no cambia el dibujo, y lo que dibujas después sigue ahí.
- El visor y los enlaces no sustituyen el dibujo abierto (leído en el código).
- «Nuevo» pregunta antes, y a mitad de sesión no se ofrece la escena de ejemplo.

## Comprobación

- Dibujar, Cine, Plana, combinar capas y miniaturas: 0 px de diferencia con la v3.38.0, salvo la vista previa de Mover.
- PNG de Dibujar y de Plana, SVG y .dior de tres dibujos: idénticos byte a byte.
- El formato .dior no cambia. `StrataCanvas.tsx` no se ha tocado. No hay preguntas ni avisos nuevos.
- Pruebas: `e2e/keep.spec.ts`, `tests/openText.test.ts`, `tests/looseDot.test.ts`, `tests/moveTransformPreview.test.ts`,
  `tests/pendingWork.test.ts` y `tests/isDirty.test.ts`.
