# Guardar, abrir y recuperar: de qué maneras se podía perder un dibujo

Auditoría del 24 dic 2026 sobre la v3.38.0. Rama `guardado-seguro`, sin publicar. Todo lo que sigue se probó en Chromium de
escritorio con dibujos del repo o fabricados.

**En corto:** había trece maneras de perder trabajo sin aviso y están arregladas: nueve en la primera ronda y cuatro en la
segunda, con tu decisión. Queda una confirmada que espera tu respuesta: los dibujos de más de 150 MB.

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

Segunda ronda, lo que decidiste:

10. **Dos pestañas a la vez.** Compartían una sola copia de seguridad: cada una pisaba la de la otra, guardar en una borraba la
    de la otra y las fotos desaparecían. Ahora cada pestaña tiene la suya.
    - Recargar recupera la de esa pestaña. La bienvenida ofrece la más reciente que dejó una pestaña cerrada; las demás esperan
      a las visitas siguientes.
    - Se guardan las diez últimas de pestañas cerradas. La undécima más antigua se borra.
    - Si se llena el espacio, dejan sitio las más antiguas. La más reciente no se borra nunca; si aun así no cabe, sale el aviso
      de siempre.
    - La copia que ya tenga cada persona al actualizar se recupera igual, con sus fotos.
11. **Descarga cancelada (iPad, Safari y Firefox).** La copia de seguridad se queda aunque la app diga «Proyecto guardado», y la
    bienvenida la ofrece. No pregunta por ella y el dibujo siguiente no la pisa. Si hay algo sin guardar, eso va primero. De
    estas se guardan tres.
12. **Archivo de una versión más nueva de Diorame.** Se abre sin enlazarlo al original: «Guardar» pregunta dónde y el original
    queda intacto. Desde ahí, todo como siempre. Los archivos antiguos no cambian.
13. **Dibujo recuperado sin sus fotos.** Sale el aviso que ya existía al abrir un archivo así.

En un commit aparte, lo que pediste de Mover: un trazo Uniforme y un punto suelto ya se ven moverse, escalar, estirar y girar. La
última imagen del arrastre y la primera al soltar son la misma, a 0 px.

## Necesita tu decisión

**Dibujos de más de 150 MB. Confirmado.** Con diez imágenes muy pesadas, el archivo salió de 183 MB. Diorame lo guarda, dice
«Proyecto guardado» y, al abrirlo, contesta «Archivo demasiado grande. El tamaño máximo es 150 MB».

- **En ordenador con Chrome o Edge** es lo peor: al guardar se borra la copia de seguridad, así que el único ejemplar es un
  archivo que la app no abre. Donde se guarda descargando, la copia se queda.
- **El archivo está entero.** Quitando solo ese tope en la prueba, abrió con sus diez imágenes en 1 a 3 segundos.
- **Es raro.** Diez fotos de 2048 px suman entre 30 y 80 MB, y hasta unos 140 MB si son cuadradas y con mucho grano. Para
  pasar hace falta además combinar capas y traer más fotos, o mucho vector.

*Propuesta, sin hacer:* en ordenador, subir el tope de abrir a 400 MB. Es un cambio pequeño, sin avisos nuevos. En tableta lo
dejaría hasta probarlo en un iPad: un archivo así pide mucha memoria.

**Apartado, para el encargo del núcleo:** un toque de pincel en Fluido no se ve. Sigue en `docs/ux-debt.md`.

## Sospechas, sin reproducir

- El mismo archivo abierto en dos pestañas, o cambiado desde otro equipo por la nube: gana el último que guarda, sin aviso.
- Safari puede cerrar el almacén del navegador en segundo plano. Hay reintento y aviso; falta verlo en un aparato.
- «?» recién abierta la app tenía el mismo fallo que el 4 de arriba. Pasa por el arreglo, pero no lo probé suelto.

## No he podido probar

- **iPad y Safari, nada.** Lo primero que miraría: cambiar de app justo tras un trazo, Split View estrecho y cancelar la descarga.
- **Firefox.** Su manera de guardar, descargando, sí se probó, pero en Chromium.
- **Un disco lleno, un permiso retirado y las ventanas de abrir y guardar del sistema, de verdad.** Se probaron con archivos
  simulados dentro del navegador, no en una carpeta tuya.
- **Copia por pestaña en iPad y Safari.** Usa piezas del navegador que Safari tiene, pero no lo he visto funcionar ahí.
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
- Actualizar de la v3.38.0 a esta, con las dos versiones de verdad y «Recargar» justo tras un trazo: vuelve entero.
- «Nuevo» pregunta antes, y a mitad de sesión no se ofrece la escena de ejemplo.

## Comprobación

- Dibujar, Cine, Plana, combinar capas y miniaturas: 0 px de diferencia con la v3.38.0, salvo la vista previa de Mover.
- PNG de Dibujar y de Plana, SVG y .dior de tres dibujos: idénticos byte a byte.
- El formato .dior no cambia. `StrataCanvas.tsx` no se ha tocado. No hay preguntas ni avisos nuevos.
- Pruebas: `e2e/keep.spec.ts`, `e2e/tabs.spec.ts`, `tests/autosave.test.ts`, `tests/diorNewer.test.ts`,
  `tests/openText.test.ts`, `tests/looseDot.test.ts`, `tests/moveTransformPreview.test.ts`, `tests/pendingWork.test.ts` y
  `tests/isDirty.test.ts`.
