# Guardar, abrir y recuperar: de qué maneras se podía perder un dibujo

Auditoría del 24 y 25 dic 2026. Empezó sobre la v3.38.0 y ya lleva dentro la v3.40.0. Sale en la v3.41.0.
Todo lo que sigue se probó en Chromium de escritorio con dibujos del repo o fabricados; la auditoría final, también con el
motor de Safari.

**En corto:** había dieciocho maneras de perder trabajo sin aviso y están arregladas: nueve en la primera ronda, cuatro en la
segunda, los dibujos de más de 150 MB en la tercera y cuatro en la auditoría final. No queda ninguna confirmada esperando tu respuesta.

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
11. **Descarga cancelada (iPad, Safari y Firefox).** En iPad, Safari pregunta por la descarga cuando la app ya ha seguido: decía
    «Proyecto guardado» aunque cancelaras. Desde la v3.83.0 se guarda con la hoja del sistema, que deja elegir carpeta y avisa si
    se cancela: el aviso, el sonido, el tic y «Recientes» salen solo cuando la hoja dice que sí. Si cancelas, el dibujo sigue «Sin
    guardar» y un «Guardar antes» pendiente se anula. Si el archivo tarda y el toque caduca, sale «Listo para guardar» con su
    botón. Donde la hoja no acepta el archivo se descarga con «Descarga iniciada», y el dibujo sigue «Sin guardar»; si abres otro
    encima, su copia de seguridad se queda aparte (v3.84.2). Si la hoja no contesta nunca, a los 2 s «Guardar» vuelve a intentarlo, y lo
    que la primera diga después ya no cuenta (v3.84.2). Un ordenador que descarga dice «Descargado». La copia de seguridad se queda siempre, también cuando la hoja dice que sí: el sistema solo
    garantiza que entregó el archivo, no que acabara en una carpeta. La
    bienvenida la ofrece. No pregunta por ella y el dibujo siguiente no la pisa. Si hay algo sin guardar, eso va primero. De
    estas se guardan tres.
12. **Archivo de una versión más nueva de Diorame.** Se abre sin enlazarlo al original: «Guardar» pregunta dónde y el original
    queda intacto. Desde ahí, todo como siempre. Los archivos antiguos no cambian.
13. **Dibujo recuperado sin sus fotos.** Sale el aviso que ya existía al abrir un archivo así.

En un commit aparte, lo que pediste de Mover: un trazo Uniforme y un punto suelto ya se ven moverse, escalar, estirar y girar. La
última imagen del arrastre y la primera al soltar son la misma, a 0 px.

Tercera ronda:

14. **Dibujos de más de 150 MB.** Se guardaban con «Proyecto guardado» y no se volvían a abrir. En ordenador el tope sube a
    400 MB: uno de 384 MB se abre en unos 3 segundos y se vuelve a guardar. En tableta sigue en 150.
    - En cualquier aparato, si el archivo guardado pesa más de lo que ese aparato puede abrir, la copia de seguridad se queda.
      Sin preguntas ni avisos nuevos.

Auditoría final, de otra sesión, con el motor de Safari (WebKitGTK):

15. **Recargar o irse justo tras un trazo, en Safari.** El trazo se perdía: Safari tira lo que se escribe en el último momento.
    Ahora se escribe un paso antes.
16. **Volver a Diorame con «atrás» o «adelante», en Safari.** La página volvía sin su copia reservada, y otra pestaña podía coger
    la misma: cada una pisaba la de la otra. Ahora cada una sigue en la suya.
17. **Sin espacio, en Safari.** No se hacía sitio borrando copias viejas y el aviso tardaba en salir. Ahora sí.
18. **Una pestaña abierta con la versión anterior y otra con la nueva.** La vieja escribía encima de la copia de la nueva y le
    borraba las fotos. Ahora la nueva pasa el dibujo a una copia suya y no vuelve a tocar la de antes.

## Con copiar y pegar (v3.39.0 y v3.40.0)

La capa copiada y las copias de seguridad comparten el espacio del navegador.

- **Conviven.** Con diez copias de pestañas cerradas y una capa copiada, no se pierde ninguna y la capa se pega en otra pestaña.
- **Si falta sitio, gana el dibujo.** Antes de este arreglo se borraba un dibujo de una pestaña cerrada y la capa se quedaba.
  Ahora la capa es lo primero que se va. En la pestaña donde la copiaste se sigue pegando.
- **Se borraban copias de más.** Al hacer sitio se iban tres donde bastaba una. Corregido.

La batería sacó además dos fallos de mis copias por pestaña, ya corregidos:

- **Reabrir Diorame nada más cerrarlo, con el equipo cargado.** El navegador tardaba hasta un segundo en soltar la pestaña que
  se iba, y la bienvenida ofrecía un dibujo más viejo, o ninguno. Ahora la pestaña suelta su copia al cerrarse. Con la
  máquina saturada a propósito, la copia seguía cogida al reabrir en 18 de 29 casos; ahora, en ninguno de 32.
- **En ese mismo instante, muy raro,** la pestaña nueva podía quedarse la copia sin leerla y escribir encima. Ahora empieza en
  una nueva, y la otra se ofrece en la visita siguiente.

**Apartado, para el encargo del núcleo:** un toque de pincel en Fluido no se ve. Sigue en `docs/ux-debt.md`.

## Por bloques (v3.48.0, 25 dic 2026)

La copia de un dibujo cargado ya no es un registro único: va en bloques, y cada trazo escribe solo lo suyo. Cómo, cifras y pruebas:
`docs/autoguardado-ligero.md`. Todo lo de arriba sigue igual, y además:

- **Nunca a medias.** Cortado en cualquier punto, se recupera la copia anterior entera. Probado corte a corte y matando el
  navegador, en Chromium y en el motor de Safari.
- **El punto 2 no se cumplía en Chrome con dibujos cargados** (desde unos 100 000 puntos, unos 400 trazos): al recargar o cerrar justo tras un
  trazo, ese trazo se perdía a menudo, y con 3 000 trazos siempre. La prueba usaba un dibujo de un trazo y no lo veía. Ahora se guarda.
- **Si hubiera que volver a la v3.45.0:** esa versión recupera las copias de los dibujos ligeros. Las de los cargados no las ofrece,
  pero tampoco las toca: vuelven a salir al publicar de nuevo una versión con bloques.

## Sospechas, sin reproducir

- El mismo archivo abierto en dos pestañas, o cambiado desde otro equipo por la nube: gana el último que guarda, sin aviso.
- Safari puede cerrar el almacén del navegador en segundo plano. Hay reintento y aviso; falta verlo en un aparato.
- «?» recién abierta la app tenía el mismo fallo que el 4 de arriba. Pasa por el arreglo, pero no lo probé suelto.
- Cerrar la pestaña en Safari justo tras un trazo: puede perderse lo último, 1,5 segundos como mucho.
- Si hubiera que volver a publicar la v3.40.0, esa versión no vería las copias de seguridad hechas con la v3.41.0. Seguirían ahí
  para cuando se publique la siguiente.

## No he podido probar

- **iPad y Safari de verdad.** Solo su motor, en Linux. Lo primero que miraría: cambiar de app justo tras un trazo, Split View
  estrecho, y cancelar en la hoja del sistema al guardar (v3.83.0): aquí solo se ha probado una hoja simulada.
- **Firefox.** Su manera de guardar, descargando, sí se probó, pero en Chromium.
- **Un disco lleno, un permiso retirado y las ventanas de abrir y guardar del sistema, de verdad.** Se probaron con archivos
  simulados dentro del navegador, no en una carpeta tuya.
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
- Actualizar de la v3.39.0 a esta, con las dos versiones de verdad y «Recargar» justo tras un trazo: vuelve entero. Con dos
  pestañas, vuelve el último dibujo.
- «Nuevo» pregunta antes, y a mitad de sesión no se ofrece la escena de ejemplo.

## Comprobación

- Dibujar, Cine, Plana, combinar capas y miniaturas: 0 px de diferencia con la v3.39.0, salvo la vista previa de Mover.
- PNG de Dibujar y de Plana, SVG y .dior de tres dibujos: idénticos byte a byte.
- 2.090 pruebas y 117 de uso, todas bien. El archivo principal pesa 710,5 KB; el de main, 710,7. Para que cupiera, el medidor de
  `?perf=1` y la ventana de progreso del timelapse y del vídeo se cargan aparte; los dos se ven igual que antes.
- El formato .dior no cambia. `StrataCanvas.tsx` no se ha tocado. No hay preguntas ni avisos nuevos.
- Pruebas: `e2e/keep.spec.ts`, `e2e/tabs.spec.ts`, `tests/autosave.test.ts`, `tests/diorNewer.test.ts`,
  `tests/openLimit.test.ts`, `tests/openText.test.ts`, `tests/looseDot.test.ts`, `tests/moveTransformPreview.test.ts`,
  `tests/pendingWork.test.ts` y `tests/isDirty.test.ts`.
