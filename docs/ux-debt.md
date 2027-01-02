# Deuda de UX — hallazgos documentados, no programados

Cosas que la interfaz hace mal y que están **verificadas en el código**, no
supuestas. Ninguna está planificada. Existen aquí para que, cuando el síntoma
reaparezca, no se vuelva a diagnosticar desde cero.

> Es el único registro vivo de deuda: desde el 30 nov 2026 recoge también lo que seguía abierto en el antiguo
> `BACKLOG.md` (sección «Heredado del BACKLOG», al final). Última revisión completa: **v3.26.117**; las entradas de v3.27.x y v3.28.x (Super Riso, carga, exportación) se añadieron al cerrar cada versión, hasta v3.28.6; v3.29.0 (Formato y timelapse) en su sección; v3.29.3 (rotulador precalentado) en «Mientras una técnica compila en frío…»; v3.29.4 (mapas de Fotocopia en un worker) en «Fotocopia v2 … Lo que quedó abierto».

---

## Interfaz nueva (desde la v4.0.0, la de todo el mundo): lo que queda

- **Visto en el iPad (v3.56.0):** la palma no interfiere y las esquinas van bien.
- **Resuelto en el iPad con la v3.56.1:** el primer trazo después de un botón y los rastros del disco.
- **De la v3.57.0, sin ver en el iPad** [POR CONFIRMAR]: que las herramientas no se abran solas al pasar el lápiz, la vuelta inmediata, el color del disco mientras se tira (en Chromium no fallaba) y la barra del texto con el teclado de verdad.
- **Visto en el iPad (v3.58.1):** arrastrar un color y la palma con el lápiz van bien.
- **De la v3.59.0, sin ver en el iPad** [POR CONFIRMAR]: la lengüeta de una capa con el Pencil y con el dedo, los cuatro botones de debajo de las capas y que ninguna miniatura parpadee.
- **De la v3.60.0, sin ver en el iPad** [POR CONFIRMAR]: el eje de simetría con el Pencil y con el dedo, si el enganche se nota lo justo, si el agarre estorba al dibujar y que la palma no lo mueva.
- **«Al centro» también endereza el eje:** lo deja centrado y vertical, como sale siempre.
- **De la v3.61.0, sin ver en el iPad** [POR CONFIRMAR]: que un trazo muy largo con degradado siga al lápiz, sobre todo con simetría, y el ojo de la lengüeta con el dedo.
- **De la v3.62.0, sin ver en el iPad** [POR CONFIRMAR]: los interruptores y el aro del disco con el Pencil y con el dedo, si el disco estorba al quedarse junto a la paleta abierta, y la luz de toda la capa en un dibujo muy cargado.
- **De la v3.63.0, sin ver en el iPad** [POR CONFIRMAR]: el teclado de pantalla al escribir el nombre, guardar desde el botón nuevo en Safari, si la columna de abajo queda a mano y si algo choca con la barra de estado en la app instalada.
- **De la v3.64.0, sin ver en el iPad** [POR CONFIRMAR]: si tocar y arrastrar el visor se distinguen con el dedo y con el Pencil, si la pausa se ve clara, si las cámaras se aciertan con la esquina plegada, y el panel de efectos en horizontal.
- **De la v3.65.0, sin ver en el iPad** [POR CONFIRMAR]: si tocar y arrastrar un efecto se distinguen con el dedo y con el Pencil, si la columna sigue bien a la mano, y si encendido a cero se distingue de apagado. Las distancias y los tiempos se ajustan en `newui/gesture.ts`.
- **De la v3.75.0, sin ver en el iPad** [POR CONFIRMAR]: la ayuda entera con el dedo y con el Pencil, en horizontal y en vertical; si la escena de ejemplo llega a tiempo con el lienzo vacío (5,7 MB; a los 4 s el recorrido empieza sin ella); y si con «Por dentro» cada panel vuelve como estaba.
- **Sin ver en el iPad** [POR CONFIRMAR], de la v3.74.2: el filete de las herramientas sobre colores parecidos, y la lechuza del logo en «Más» y en el final del tour.
- **De la v3.76.0, sin ver en iPad ni en móvil** [POR CONFIRMAR]: si la línea de tinta sobre el dibujo y el papel de alrededor van fluidos al inclinar, si las losas y la caja se aciertan con el dedo tumbado y en vertical, el código QR leído con una cámara de verdad en oscuro, y la pantalla de móvil con el sistema en oscuro.
- **De la v4.1.2, sin ver en el iPad** [POR CONFIRMAR]: coger y tirar de las hojas de «Espacio» con el dedo y con el Pencil en la app instalada, y si la hoja que se enciende ayuda o distrae.
- **La fila de efectos de Cine y la barra de abajo del iPad** (visto al leer el código en la v4.1.2, sin tocar): el CSS la sube con `env(safe-area-inset-bottom)` y `newui/cinema/columns.ts` cuenta desde `innerHeight`. En la app instalada la zona que responde a la mano puede quedar unos 20 px más abajo que los botones. Elegir un efecto no depende de eso.
- **La interfaz de antes sigue entera en el código** (v4.0.0), detrás de `?interfaz=actual`: su limpieza es un trabajo aparte.
- **Lo que aún lleva el logo de colores** (v4.0.0): el vídeo del tour con sus portadas (abajo).
- **De la v3.87.0, sin ver en el iPad** [POR CONFIRMAR]: que las cabezas de Blob y Pincel cambien con el color y con los ajustes del degradado (en WebKit de escritorio no fallaba); y el disco en gris: que arrastrar la bola vaya tan fluido como antes y que el grano se note sin saltar a la vista.
- **De la v3.90.0, sin ver en el iPad** [POR CONFIRMAR]: el asa del corchete con el dedo y con el Pencil. Se coge en 33 px de ancho y no en 44, para no pisar los ojos ni las marcas: si se escapa, el sitio hay que ganarlo separando la columna de los ojos.
- **De la v3.89.0, sin ver en el iPad** [POR CONFIRMAR]: «Varias» con el dedo y con el Pencil, y si los tiradores del corchete se cogen sin querer al ir a una marca; la G con un teclado puesto y el Pencil; la luz de Dentro en una capa cargada; y si la herramienta elegida se distingue de un vistazo. Illustrator y Figma, sin abrir: que el degradado del SVG entre editable.
- **El cuentagotas, sin probar con un Pencil de verdad** [POR CONFIRMAR]: los 450 ms y los 3 px (`HOLD`, `newui/eyedropper/gesture.ts`), que un trazo lento no lo saque, que la mano no tape el aro y que el cursor se vea en Safari de Mac. Con el Pencil apoyado, Safari puede no avisar de otro dedo: entonces se cancela llevándolo al papel. De la v3.87.1, comprobado en Chromium imitando a Safari y no en un iPad: que un atasco al apoyar no se coma el trazo (`HOLD.late`, `frame`, `again`) y que los dos dedos respondan después de un Pencil que se va sin avisar.
- **De la v3.86.1, vista en un iPad Pro M2:** con una capa cargada va fluida. Queda como estaba: con unos 400 trazos en la capa, rehacerlos sigue siendo lo que más cuesta en cada paso del Grosor, y las dos lecturas de píxeles se hacen al soltar y al cambiar de modo de línea. Si un día se nota, se pueden aplazar hasta después de pintar.
- **De la v3.80.1, por confirmar en el iPad** [POR CONFIRMAR]: que arrastrar una columna de efecto siga igual de fluido con el grano nuevo; que con un panel abierto nada de debajo se abra al pasar el Pencil; que Safari deje abrir el Lab desde Cine; y el vídeo de «Acerca de» en vertical.
- **De la v3.79.0, por confirmar en el iPad** [POR CONFIRMAR]: que los botones no se queden sordos después de guardar con la barra lateral de Safari abierta. Si vuelve a pasar, abrir con `?perf=1` y leer la primera línea del recuadro: qué se cree pulsado y qué se soltó.
- **De la v3.78.0, por confirmar en el iPad** [POR CONFIRMAR]: lo que tarda el toque de Suavizado con una capa muy cargada (en un PC, más de 100 ms solo con 500 trazos largos) y la línea entre los dos grupos del arco. **Un dibujo entero de blobs orgánicos crece un 28 %** (`docs/trazo-vivo.md`): la fase de cada muestra no se puede rehacer.
- **De la v3.77.0, sin ver con una cámara de verdad** [POR CONFIRMAR]: las losas y la caja sobre la cámara en Android, el toque que las esconde, y las marcas y el sello sobre una mesa clara y una oscura, en Android, iPhone y iPad. En iPhone y iPad el mando de separar capas conserva su aro morado.
- **El cartel y el vídeo del tour** enseñan la interfaz de antes y el logo de colores: hay que volver a grabarlos. Hasta entonces la nueva no lleva a ellos (v4.0.0); al tenerlos, devolver el enlace a la bienvenida (`newui/home/Home.tsx`), con su texto.
- **De la v3.73.0, sin ver en el iPad** [POR CONFIRMAR]: si los destinos de «Llevar a…» se aciertan con el dedo, si la cinta de la animación estorba al dibujar en vertical, ordenar fotogramas arrastrando con el Pencil, y compartir o guardar cada archivo en Safari.
- **Las capas se ordenan igual en animación, pero en Cine no:** allí arrastrar cambia el fondo, como siempre.
- **De la v3.72.0, sin ver en el iPad** [POR CONFIRMAR]: si la lechuza flota fluida con el vídeo de al lado en marcha, y si el paso de la quieta a la que flota se nota.
- **De la v3.71.0, sin ver en el iPad** [POR CONFIRMAR]: si la columna de Super Riso responde con un dibujo pesado mientras imprime, si Ajustes tapa demasiado en vertical.
- **De la v3.66.0, sin ver en el iPad** [POR CONFIRMAR]: si los tres puntos de una columna se aciertan con el dedo sin apagar el efecto, si las opciones se entienden solo con su icono, y si estorban sobre el dibujo mientras se ajusta.
- **De la v3.67.0, sin ver en el iPad** [POR CONFIRMAR]: si el grano de las cajas se nota lo justo en pantalla retina, si las palabras de arriba se aciertan con el dedo, y si el ojo que devuelve la interfaz queda a mano.
- **De la v3.68.0, sin ver en el iPad** [POR CONFIRMAR]: la caja de Mover y los tiradores del formato con el dedo y con el Pencil, si el botón «En todas las capas» queda libre de la mano al soltar un color, si sus cinco segundos bastan, y el grano en diagonal en pantalla retina.
- **De la v3.69.0, sin ver en el iPad** [POR CONFIRMAR]: el inicio en vertical, si los enlaces y los puntos de cada dibujo se aciertan con el dedo, y si el vídeo enmarcado va fluido al arrancar.
- **«En todas las capas» no sale en animación:** cada capa es un fotograma, y solo se ve uno.
- **El aviso de descubrir las capas** (`layers/LayersDiscoveryTooltip.tsx`), solo en la interfaz de siempre desde la v3.74.1. Su código y sus textos se van con ella; antes hay que sacar de `constants/layersDiscoveryTooltip.ts` la marca de visita, que usa el tour (`useVisitMark.ts`).
- **La pausa de Cine es de la cámara:** grano, tinta viva y partículas siguen. Al parar, Adelante, Espiral, Pulso y Giro se corren entre 2 y 6 unidades de fondo, y la cámara en mano vuelve a su sitio.
- **Toda la capa mide lo dibujado, no lo que se ve:** una pieza borrada con el borrador sigue contando para los extremos, porque sigue en el dibujo.
- **Al encender «Aplicar a todas»** se copia el acabado de la capa a las demás sin un paso propio de deshacer. Deshacer el primer cambio de después se lleva las dos cosas. Ya pasaba con el ángulo y la intensidad.
- **SVG con degradado** (v3.89.0): ya sale, editable. Queda un caso sin salida exacta: lo pintado Dentro sobre un Fade. En pantalla se apaga con lo que tiene debajo; en un SVG sin máscaras va encima y solo puede sumar. Sobre blanco coincide (media 0,3 niveles de 255 en lineal y 3 en radial); sobre un fondo oscuro se aparta hasta unos 80. Sus paradas llevan por eso colores ajustados, no la tinta tal cual.
- **Figma y el punto de luz** [POR CONFIRMAR]: el SVG lo dice (`fx`, `fy`), pero un degradado radial de Figma no tiene foco y puede que lo centre. Illustrator sí lo tiene.
- **Blob con «Suavizado» encendido:** el contorno se alisa al soltar, con degradado y sin él. Alisado bajo el lápiz, la punta retrocede hasta 40 px. De fábrica está apagado.
- **Cambiar una tinta a un color que la capa ya tenía las junta:** desde entonces cambian a la vez. Deshacer las separa. Es lo que se pidió, no un fallo.
- **Lo que se escribe puede quedar debajo de la barra del texto,** si se empieza en la parte baja del lienzo.
- **La fuente «dungeons» sale con su clave** en el panel de texto de siempre: el diccionario la llama `text.font.dungeon`. Ya pasaba.
- **«Copiar» y «Pegar» de Mover actúan al levantar** [POR CONFIRMAR en Safari], que solo deja usar el portapapeles dentro de un toque.
- **Un toque durante un trazo de lápiz se llevaba el trazo:** arreglado en la v3.58.1, en las dos interfaces. Visto en el iPad. Más abajo, «`activePointerIdRef`…».

## Peso del `.dior` (v3.51.0) y de «Enviar al móvil» (v3.52.0), 26 dic 2026: lo que queda

Informe: `docs/peso-dior.md`.

- **iPad y móvil, sin probar** [POR CONFIRMAR]: guardar, enviar y recibir. El envío se probó entre dos navegadores del mismo PC, con un servidor de encuentro propio.
- **Si preparar el envío falla por lo que sea, el aviso dice que el dibujo es demasiado grande** (`packDior` devuelve `tooBig` ante cualquier error). Ya pasaba.

## Velocidad de las cámaras hasta 3 (v3.50.0, 26 dic 2026): lo que queda

Informe: `docs/velocidad-camaras.md`.

- **Topes por cámara, sin decidir:** a 3, Pulso tiembla y Espiral, Giro y Zoom marean; Yoyó va fuerte. Propuestos: 1,6 las cuatro primeras y 2 Yoyó.
- **Sin probar en el iPad** [POR CONFIRMAR]: volver al 1 con el dedo y la precisión entre 0,1 y 0,9, que ahora ocupa menos deslizador.
- **«Recorrido» rápido en Estándar:** el papel cambia un poco de textura en la unión del MP4. Es del codificador; cerrarlo sería calentarlo con los
  dos últimos segundos del viaje en vez de con el primer fotograma.
- **Prueba que bailó, ajena a esto:** `e2e/layerTap.spec.ts:39` agotó su tiempo una vez con cinco procesos a la vez (199 de 200); repetida sola, pasa.

## Vídeo de Narrativa en bucle, «Recorrido» (v3.50.0, 26 dic 2026): lo que queda

Informe: `docs/viaje-narrativa.md`.

- **Los vídeos de 5, 15 y 30 s empiezan borrosos** [VERIFICADO, Chrome de escritorio, Estándar y Redes; ya pasaba]: el codificador tarda
  ~15 fotogramas en dar la textura del papel. En «Recorrido» ya no; llevarlo a todos es pasar `warm` siempre en `cinemaVideo.ts`. No se ha
  hecho porque esos vídeos no debían cambiar: queda como propuesta.
- **Grunge y la reimpresión de Super Riso no cierran en el bucle:** su último paso puede durar menos. Son saltos al azar.
- **Sin probar en el iPad** [POR CONFIRMAR]: el arranque del codificador de Safari y la memoria con más de 200 MB (el menú avisa).

## Exportar un marco de Cine y Wiggle en SVG (v3.49.0, 26 dic 2026): lo que queda

Informe: `docs/pulido-cine.md`.

- **iPad, sin probar** [POR CONFIRMAR]: PNG grandes con Pixel art y Formato (llevan un lienzo más en memoria), e importar un SVG pesado, que ahora se lee pieza a pieza.
- **El punto de la «i» acierta el 82 % de las veces** (27 tipografías). Si falla, tiembla por su cuenta o, en un «ij» en cursiva, con la letra vecina.
- **El vídeo se comparó con la pantalla solo en su primer fotograma,** y el grano, que es azar, no se comparó punto a punto.

---

## Suavizado del Pincel y costura de Blob (v3.46.0, 25 dic 2026): lo que queda

- **Falta probar en el iPad, ya en la app:** un trazo largo con un dibujo cargado, y el tacto de las fuerzas de tableta. En la página de
  prueba, el trazo largo que se atascaba le va fluido a Moisés (25 dic 2026). Ya decididas: la fuerza por equipo y modo
  (`SMOOTHING`, `constants/brushSmoothing.ts`) y «Tinta limpia», que se queda como cuarto modo con ese nombre.
- **Un trazo largo con simetría en una capa con degradado se sigue pintando entero** en cada fotograma: puede atascarse como antes.
- **El pico del borrador con Suavizado, resuelto en la interfaz nueva (v3.86.0)** con `smoothOutline`, para borrados nuevos. En la de hoy sigue como estaba.
- **Blob con Suavizado sigue cambiando al soltar:** mientras se dibuja se ve la mano sin suavizar. Es lo de siempre.

## El núcleo del lienzo (25 dic 2026): lo que queda

Informe: `docs/nucleo.md`. Las dos primeras las aparta Moisés para un encargo propio (25 dic 2026); la segunda ya está hecha.

- **Adelante, Espiral, Pulso y Giro no avanzan** [VERIFICADO en el código; igual en la versión publicada]: `computeCinematicTick` (`canvas/cinematicCamera.ts`) parte en cada fotograma de la cámara guardada del proyecto y le resta un solo paso, así que no llega a acumularse: solo se balancean alrededor de donde están. Arreglarlo cambia cómo se ven esos cuatro presets en los dibujos ya hechos y en sus vídeos.
- **Parón del autoguardado: hecho en la v3.48.0** (25 dic 2026; `docs/autoguardado-ligero.md`). Un dibujo cargado se guarda en bloques y cada trazo escribe solo lo suyo: con 3 000 trazos, de 134 ms a 1; con la CPU a un cuarto, de 706 a 5. Queda [POR CONFIRMAR] en un iPad. Límites que siguen: una sola forma enorme (cien mil puntos) no se puede partir, y si te vas de Chrome justo después de crearla se puede perder; en el motor de Safari, cerrar la pestaña en el primer cuarto de segundo tras un trazo puede perderlo. Las dos cosas pasaban ya.
- **Pixel art: un trazo más fino que la celda puede salir a trozos** [VERIFICADO, Chromium, líneas de 4 px con celda de 6; ya pasaba]: donde los dos lados del contorno caen en la misma línea de la rejilla no hay nada que rellenar. El que caía entero ya se ve (`ScreenRun.snapOutline`); el que cae a ratos, no del todo. Arreglarlo es dar a todo trazo fino al menos una celda de ancho: cambia dibujos ya hechos y lo decide Moisés viéndolo.
- **Resplandor y DoF en el iPad: hecho en la v3.45.0** (25 dic 2026; `docs/efectos-ipad.md`). Mientras la vista se mueve, el desenfoque de cada capa va guardado con su imagen. En el iPad de Moisés va fluido [VERIFICADO por él, 25 dic 2026, en la página de comparar]; quedan por mirar un dibujo suyo pesado, el fundido al parar y la memoria [POR CONFIRMAR]. Siguen con el desenfoque de cada fotograma: Wiggle, Tinta viva, Distorsión, pixel art, DoF sobre Super Riso, y mover los mandos de Resplandor o DoF con la cámara quieta.
- **iPad:** la v3.42.0, probada por Moisés con el Pencil (25 dic 2026). Firefox, sin probar [POR CONFIRMAR].

---

## Guardar, abrir y recuperar (24 dic 2026): lo que queda

- **Dos pruebas de uso pasan a veces solo a la segunda, sin causa cerrada (v3.48.0):** `e2e/ownPaste.spec.ts` («el trazo tras pulsar Pincel») y, con la máquina de GitHub muy cargada, `e2e/cutSave.spec.ts` (con la CPU frenada ×6 el trazo llegó a la copia 20 de 20 veces). Si `cutSave` falla con sus 40 s de margen, mirar la app.
Informe: `docs/guardado-seguro.md`. Descarga cancelada, dos pestañas, archivo de una versión más nueva y recuperar sin fotos y archivos de más de 150 MB: hechos en la v3.41.0.

- **Archivos muy pesados** (`utils/openLimit.ts`): 400 MB en ordenador y 150 en tableta, a la espera de probar uno grande en un iPad. [POR CONFIRMAR, por lectura] Por encima de ~512 MB falla el propio guardado, con su aviso (tope de texto de Chrome).
- **Copias de seguridad por pestaña** (`utils/autosave.ts`): probadas en WebKitGTK, sin probar en iPad. Al cerrar la pestaña en Safari puede perderse lo último dibujado, 1,5 s como mucho: WebKit tira lo que se escribe desde `pagehide` [VERIFICADO en WebKitGTK]. Solo se ofrece una por visita; no hay una lista donde elegir.
- **Sospechas y lo que no se ha probado** (iPad, Safari, Firefox): en el informe.

---

## Copiar y pegar (v3.39.0 y v3.40.0): lo que queda

Informe: `docs/copiar-pegar.md`.

- **Sin probar** [POR CONFIRMAR]: Affinity, Mac, Safari, Firefox y el iPad con teclado; Photoshop con una capa transparente, que en la medida no dejó nada.
- ~~**Tableta sin teclado:** no hay cómo copiar ni pegar.~~ Cerrada en la v3.44.0: Copiar y Pegar en la barra de Mover. Falta verlos en el iPad.
- **Illustrator pone fondo a una imagen pegada:** una capa con imágenes pierde ahí la transparencia. Lo hace Illustrator; el rodeo es exportar el PNG y colocarlo.
- ~~**El degradado de la capa no va en lo que se copia para otras apps.**~~ Cerrada en la v3.89.0: va, y se puede editar.
- **Las imágenes no van dentro del vector:** copiar varias capas con alguna imagen saca una sola imagen de todo. Falta saber si Illustrator y Figma aceptan un SVG con imágenes dentro: `tools/clipboard-check`, «Copia 5» [POR CONFIRMAR con Moisés].
- **Sobre un dibujo que ya tiene algo, lo pegado no se mueve como un bloque:** «Todas las capas» arrastraría también lo de antes. Haría falta elegir varias capas, que no existe.
- **Exportar a SVG saca también las capas ocultas**, solo con la interfaz de hoy: en la nueva van las que se ven, como en la imagen (v3.82.0). Copiar todas las capas deja fuera las ocultas en las dos.
- **Trampas de las pruebas de uso, no de la app** [VERIFICADO]: «Tinta viva» (`livingInk.spec.ts`) falla con el equipo saturado, igual en la versión anterior (14 a la vez: falla casi siempre en las dos); suelta, 4 de 4 bien. «the eraser held still cuts a clean window» (`eraser.spec.ts`) falla con el equipo saturado, porque mide una espera de 700 ms: con 16 navegadores a la vez, 13 de 40 veces en esta versión y 12 de 40 en la anterior; con 4, 10 de 10 bien. Y Playwright reutiliza lo que haya en el puerto 4173: si es la versión de otra copia del repositorio, prueba esa sin avisar.

---

## Importar SVG (v3.38.0): lo que queda

Informe: `docs/importar-svg.md`.

- **iPad, sin probar** [POR CONFIRMAR]: que no se vea una línea fina entre el borde de una letra y su hueco (Safari pinta con otro motor), la fluidez con muchas formas y el botón de importar desde Archivos.
- **No hay forma de cambiar el color de una forma de un toque,** ni importada ni dibujada: Pintar dentro, o el degradado de la capa. Sería el complemento natural de esto.
- **Un SVG con más de 10 grupos entra en una sola capa** si se le dice que sí en el aviso. Ahí no se puede separar en Cine por profundidad: para eso hay que juntar sus grupos en la app de origen. Siguiente paso posible: repartirlos en 10 capas. Un PSD con más de 10 se sigue rechazando sin esa salida.
- **Importar el primer SVG pide conexión:** el lector no va en la copia sin conexión, como el del PSD.
- **Una forma importada sin huecos sale al exportar con un punto de más en cada recta,** igual que hoy los rectángulos hechos al mantener. No se ve; se nota al editar en Illustrator.


## «Tinta viva» (v3.36.0): lo que queda

Publicada el 24 dic 2026, con el visto bueno de Moisés en el PC. Contrato, decisiones y números en `docs/tinta-viva.md`.

- **El umbral de lo fino (2,5 a 5 px en pantalla) no tiene un veredicto expreso de Moisés:** vio la trama fina en el PC y no pidió cambios. El trazo liso, la velocidad (1,3) y el rango de la mancha sí lo tienen.
- **Exportaciones sin probar a mano:** «Grabar toma» y la grabación en tiempo real («Redes» y «Alta calidad» en un preset 3D, comprobadas al publicar). Comparten camino con lo comprobado (vídeo, GIF, secuencia PNG y PNG de «Plana»: `tools/living-ink/exports.mjs`).
- **El PNG que se vuelve a pintar solo recibe el reloj de la vista con Tinta viva encendida.** Con ella apagada sigue saliendo con el reloj a cero, como siempre: un PNG de «Alta calidad» con el Barrido del foco lo saca en su primera capa, no donde se ve. Arreglarlo para todos cambiaría píxeles con el efecto apagado, que el contrato de esta rama prohíbe: decisión aparte. El Wiggle de esos PNG sale siempre del instante cero.
- **GIF y secuencia PNG:** cada fotograma es otra capa, así que el cierre del bucle no se puede ver ni medir ahí; la tinta de cada fotograma va en su segundo.
- **Un trazo estirado en una sola dirección cambia de grosor al encender el efecto.** El contorno guardado se estira con el tirador lateral y queda más gordo donde corre a través del estirón; el contorno liso usa el único grosor que guarda el trazo. Medido estirando ×2 a lo ancho un trazo de 20: se ve de 22 px en horizontal y 38 en vertical, y encendido mide 28 en los dos. Agrandar en proporción, girar y voltear coinciden. Lo decide Moisés: dejarlo así o leer del contorno guardado el grosor de cada tramo.
- **Los trazos demasiado finos para animarse también se pintan lisos y parejos** mientras el efecto está encendido (a menos de 2,5 px en pantalla). Es lo que evita que el grano asome al entrar y salir; a mirar en la trama fina.
- **Con la mancha muy pequeña (hacia 0,05) el borde tiembla más de lo que camina.** Las manchas quedan tan cortas como la separación de los puntos del eje. Se abrió el rango por debajo de 0,20 a petición de Moisés (24 dic 2026) para acercarse al trazo rugoso de Dibujar; el valor de partida sigue en 0,65. Darle más puntos al eje lo arreglaría, con más coste. Números en `docs/tinta-viva.md`.
- **La velocidad no tiene control:** es fija (1,3 en la escala de la muestra). Si hiciera falta, sería un cuarto control; el encargo pedía dos y ya hay tres.
- **Super Riso con el efecto encendido: se pinta y se mueve sin errores; su coste, sin medir.** Está avisado de que la imagen cambia con cada paso de la tinta; en los equipos que afinan la imagen cuando nada se mueve, eso los hará afinar de nuevo a cada paso. Coste y aspecto, por mirar.
- **iPad: sin probar.** La fluidez con la cámara en marcha está medida en el PC (no baja en dibujos normales: `docs/tinta-viva.md`).
- **El visor Diorama la enseña desde la v3.55.0,** en las cinco poses de la mesa. En una tableta grande, un dibujo con muchas capas de tinta sale algo más blando mientras camina, por la memoria: por mirar en aparato.
- **La mesa también, para todos** (v3.54.0; `docs/tinta-viva.md`, «En la mesa»), y desde la v3.55.0 con toda la tinta, también la de varios colores o en degradado: decidido. Queda por ver en aparato: esas capas en iPad y en Android, y encenderla ya sobre la cámara de Android, donde pinta las poses en ese momento.
- **Trazos que no se animan aunque sean Ink:** los toques de un solo punto y los que ya no conservan su contorno de Ink (no deberían existir; se pintan como siempre).

## «Espacio»: cada capa a su profundidad (v3.33.0): lo que queda

Contrato, decisiones y tareas: `docs/espacio.md`. Cómo funciona: REFERENCE.md §6 «Depth positions».

- **En el Diorama, al llevar capas muy al frente puede asomar una línea del fondo en el borde inferior.** El visor encuadra toda la tinta, y la capa de delante, más grande, llega más abajo que las demás. Ya pasa en `main` con capas vacías en medio (comprobado con la escena de ejemplo y sus capas de delante en 5, 7 y 9). Sin tocar: es el encuadre del visor.
- **La mesa de verdad, sin probar** (cámara de iPhone, iPad o Android): solo su reparto en números.
- **«Sin guardar» aunque la capa vuelva a su sitio.** Un arrastre marca el dibujo en cuanto mueve algo; si se suelta donde empezó no queda paso de deshacer, pero el aviso de sin guardar sigue. Decidido así para no añadir una excepción a `tests/isDirty.test.ts`; a revisar si molesta.
- **El punto de interés no se reajusta al añadir o borrar capas por debajo de él** (ya pasaba antes de «Espacio»): guarda una profundidad, no un número de capa. Sin decidir.
- **En «Plana» las posiciones no mueven el dibujo, pero sí su niebla y su DoF por capa** (leen la profundidad de Cine). Coherente con el contrato; a mirar si confunde.
- **La ventana tapa parte del lienzo mientras está abierta** (298 px de ancho; a 820 × 1180, más de un tercio): en Dibujar junto a la píldora de capas, en Cine encima de la píldora de vista (decisión final de Moisés, 23 dic 2026). Se cierra con la flecha, con su botón o con la ×. No se puede mover ni encoger.
- **Sin la lista desplegada fuera del modo animación se pierde:** reordenar arrastrando a cualquier puesto de un gesto (quedan las flechas, de uno en uno), la chincheta de una capa sin elegirla y el paso de capa en capa con las flechas del teclado. Lista completa: `docs/espacio.md`, «Qué ofrecía la lista desplegada». A decidir por Moisés si algo vuelve. (El ojo por capa y la marca de Degradado y Fade ya volvieron, 23 dic 2026.)
- **Con la interfaz nueva (v3.70.0), «Espacio» es la vista ampliada de las capas.** Sin ver en iPad: acertar con el dedo en una marca, y si la tira apretada (muchas capas a poca altura) se entiende: ahí un toque abre la vista ampliada.
- **Sin punto de interés, llevar muy al frente la capa más cercana acerca la cámara de Cine:** el motor mira a la mitad de la profundidad ocupada, como siempre. Elegir una capa no mueve nada.
- **Los fotogramas de una animación no se cruzan en «Espacio» (v3.35.0):** el orden de las capas es a la vez el orden en el tiempo y en profundidad, así que en una vuelta el dibujo solo puede acercarse (el primer fotograma es siempre el más lejano). Con «ida y vuelta», se acerca y se aleja. Permitirlo es cambiar la regla 3 del contrato y el orden de pintado: decisión de Moisés.
- **El ojo de cada capa en la ventana tiene una zona de toque de 28 × 20 px**, por debajo de los 30 px del resto de botones: el alto lo limita el paso del carril. [POR CONFIRMAR en iPad que se acierta con el dedo.]
- **El panel de capas ya no recuerda si estaba desplegado** entre visitas: arranca plegado, como la ventana.
- **Deshacer en Cine se para en el primer paso que no es suyo.** Si después de colocar capas se dibuja un trazo, desde Cine ya no se llega a los pasos de colocar anteriores hasta deshacer el trazo en Dibujar. Es la regla pedida; a mirar si confunde.
- **Los toques de dos y tres dedos en «Plana» deshacen y rehacen cualquier paso**, no solo los de Cine: es lo que hacían y lo fija una prueba anterior. Las flechas y el teclado sí siguen la regla de Cine también en «Plana».
- **Las miniaturas enseñan toda la tinta** (o el marco de Formato): en un dibujo muy extendido cada capa se ve pequeña en su hoja, y un trazo suelto muy lejos encoge todas. No marcan qué parte se está viendo en pantalla.
- **Diez capas juntas en un extremo:** los números caben y se leen, las hojas se confunden (se distinguen al coger una, que aclara las de delante). A mirar con un dibujo real.
- **La rueda de Cine, sin confirmar con un trackpad de verdad** (añadido de cierre, 23 dic 2026): comprobada con pasos de rueda enviados por el navegador de pruebas. El pellizco lo probó Moisés ese mismo día y pasa.
- **Libre: el pellizco y la rueda ya van en el mismo sentido que el resto** (v3.34.0, 23 dic 2026; decisión de Moisés): separar los dedos y girar la rueda hacia arriba acercan. Cerrado el sentido. **Sigue abierta la escala:** un tercio de gesto recorre toda la gama (`orbitPinchZoomOffset`), mientras que en los presets el pellizco es proporcional. Y arrastrar con el botón central en Libre acerca y aleja con el movimiento vertical (`orbitDragZoomOffset`): no se ha tocado.
- **Arrastrar el encuadre en los presets: probado por Moisés en PC y en tableta** (v3.34.0, 23 dic 2026), aprobado. Pencil y trackpad, sin confirmar aparte.
- **El doble toque que encuadra, quitado de los presets y de Narrativa; se queda en Libre** (decisión de Moisés, 23 dic 2026, al probar el arrastre: «creo que ya no tiene utilidad»). Cerrado. **Lo que queda abierto por haberlo quitado:** en los presets ya no hay gesto para elegir la PROFUNDIDAD del punto, la capa a la que mira; el arrastre la conserva. En Arco esa profundidad es el eje sobre el que se balancea la cámara, y hoy solo se elige pasando por Libre (doble toque allí y vuelta al preset) o con «Centrar vista», que la devuelve al centro. En Grúa, Travelling y Zoom el pellizco lo compensa. Si se echa de menos, pide un gesto o un mando propio.
- **Cerrado (v3.37.1): cada paso de la cámara de Cine ya no repinta la interfaz.** Arrastrar, pellizcar, la rueda y los deslizadores de cámara (focal, Distancia, separación, velocidad) solo repintan sus propios mandos y el lienzo. Con la escena de ejemplo y el procesador frenado ×4, el coste de la interfaz por paso baja de 8 a 10 ms a unos 2 ms, y la imagen pasa de unos 35 a unos 40 fotogramas por segundo [VERIFICADO, Chromium con GPU]. Medidas: `docs/cine-fluido.md`. **Lo que queda abierto:** el lienzo. `StrataCanvas` se vuelve a ejecutar entero en cada paso, y en un dibujo muy pesado (2000 trazos en 6 capas, frenado ×4) el pintado manda y la mejora no se nota: unos 9,5 fotogramas por segundo antes y después. Es del encargo del motor de pintado. Sin medir en el iPad.
- **Un pellizco fuera del centro de la pantalla crea un punto de interés** y enciende «Centrar vista», aunque los dedos no hayan viajado: es lo que deja el zoom bajo los dedos. A mirar si sorprende.
- **La capa agarrada se decide al posar el dedo y no cambia en todo el gesto**, aunque el preset la saque de debajo. Si se fijan capas en 3D, esas no cuentan. Sin tinta debajo, manda el plano que mira el preset.
- **Pixel art: el arrastre va a saltos de un píxel de la rejilla** (es lo que quita el temblor). En el instante en que el primer arrastre crea el punto, la rejilla cambia de ancla (de la capa activa al punto) y la distancia puede moverse un paso de los suyos: medido en la escena de ejemplo, de −2490 a −2484. No se puede evitar sin tocar el render.
- **El tope del encuadre usa la caja de los puntos de los trazos**, no la de la tinta pintada (el grosor de un trazo fino y el texto cuentan por su contorno): vale para «no perder el dibujo de vista», no para medir.
- **La cruz del doble toque de Libre sigue en pantalla si se cambia a un preset y se arrastra justo después** (se mueve con el punto hasta que se apaga sola). El arrastre no la enciende.
- **`cinema/forward/touch-is-ignored` (prueba de gestos) sigue en verde y su nombre ya no describe la app entera:** dice lo que hacen los manejadores táctiles del lienzo, que siguen sin hacer nada con un toque en un preset; el pellizco y el arrastre viven en `hooks/useCinemaGesture.ts`. Renombrarla es tocar una prueba ya fijada: decisión de Moisés.
- **Los deslizadores atenuados de la cámara (Distancia en Narrativa; en Plana, Distancia y separación, y la focal mientras no haya Distorsión, Niebla ni DoF) siguen alcanzables con el teclado:** se apagan con opacidad y sin puntero, no con `disabled` (ya pasaba en Plana y en modo animación).
- **En Libre, cada movimiento de dedo deja en la consola «Unable to preventDefault inside passive event listener»** (ya pasaba): el `preventDefault` de `touchHandlers.ts` no tiene efecto. No rompe nada, porque el lienzo ya lleva `touch-action: none`.
- **Dos botones para lo mismo en Dibujar** si el panel de capas se pliega y despliega: es un solo botón que cambia de sitio con el panel; en Cine hay otro. Los tres abren y cierran la misma ventana.
- **Sin atajo de teclado** para abrir la ventana: los dos botones se alcanzan con Tab. Sin decidir.
- **Partículas con capas muy juntas.** Cada capa pinta las partículas de una franja de un puesto de fondo: dos capas a menos de un puesto comparten franja y esas partículas salen dos veces, más marcadas. Leído en el código en la auditoría (`renderParticles.ts`), sin mirar en pantalla. A decidir si se nota.
- **En «Plana», elegir otra capa en la ventana cambia un poco el tamaño del dibujo** (~1,5 % por capa): su cámara es la de Dibujar, que hace lo mismo al cambiar de capa.
- **En modo oscuro, una capa de tinta negra casi no se ve en su hoja:** el fondo de la hoja es el del panel.
- **Probado por Moisés en el iPad (23 dic 2026): la ventana y el pellizco.** Sin probar en un aparato: la mesa con cámara y la rueda con un trackpad.

---

## Miniaturas de Recientes (v3.31.42 → v3.31.61): lo que queda

- **iPad: cerrado quitando «Recientes» (v3.31.61, decisión de Moisés del 19 dic 2026).** Tras v3.31.42 el iPad volvió a enseñar miniaturas de otro dibujo, y tocar una tarjeta solo llevaba a Archivos para elegir el dibujo a ciegas. Ya no hay Recientes donde una tarjeta no puede reabrir su archivo (`recentsAvailable`: sin File System Access, o sea iPad, iPhone, Safari y Firefox; Chrome y Edge lo conservan, también Chrome en Android desde la 132), y la lista vieja se borra. Causa del nuevo cruce **sin medir** (no hizo falta): candidatas, las tarjetas cruzadas antes de v3.31.42 que se migraron tal cual, y que sin handle Recientes agrupa por `projectId` («Guardar como» lo conserva) y un archivo sin miniatura hereda la de la tarjeta anterior (`findSame` / `recordRecent`). Si Recientes vuelve a un navegador sin handles, medir esto antes.
- **Código sin uso desde v3.31.61:** el camino de v3.27.10 para abrir un reciente sin handle desde Archivos (`gallery/recentPick.ts` `opensFromFiles` / `planPick` / `rememberedFor`, la rama múltiple de `useRecentPicker`, `gallery.recent.filesHint`, `gallery.card.openFromFiles` y sus tests). Se dejó para no mezclar una limpieza con la decisión; quitarlo es una limpieza aparte.
- **Recientes sin miniatura y sin handle** (donde hay Recientes: descargas, un `.dior` guardado antes de v3.21.0): en blanco hasta que el archivo se vuelve a abrir. El navegador no deja leerlo sin que el usuario lo elija.
- **La tarjeta en blanco no se distingue de un dibujo vacío** mientras la miniatura se renderiza (~0,5 s por archivo en el hilo principal) o si no puede hacerse. Sin decidir si merece un estado propio.
- **FALSO DIAGNÓSTICO, para no repetirlo:** «lo rompió el visor (v3.31.25–41, `buildAutosaveData`, `orbitView` / `cinemaStage`)». Esa serie no tocó Recientes ni las miniaturas; los dos fallos venían de v3.27.x.

---

## Visor de diorama (v3.31.15, fase 1): lo que queda

Plan: `docs/mobile-parallax-investigacion.md` §12. Primera entrega en v3.31.15. Cada punto dice qué está hecho y qué queda.

- **FX del visor (v3.31.30): grunge, partículas y wiggle por capa.** Desde v3.31.56, los tres encendidos al abrir en móvil o tablet: falta medir fluidez y batería en dispositivo. Grunge siempre al nivel bajo de Cine (15 %) desde v3.31.31, por petición de Moisés: falta su veredicto de esa fuerza. Sin ver en dispositivo: el aspecto y el coste de GPU en el Pixel 8a y el iPad los juzga Moisés (medido solo CPU en escritorio, ≤ 0,6 ms por fotograma). El wiggle mueve capas enteras, no trazos: se parece al del editor, no es igual. Las partículas llevan el visor a ≤ 30 fotogramas/s mientras estén activas (batería). La distorsión de lente queda fuera (pediría WebGL o una malla). El ejemplo del visor ahora tiembla (su archivo trae el wiggle activado): decisión de Moisés si se queda. Las partículas de una capa desaparecen cuando esa capa queda fuera del encuadre horneado. La pasada de grunge se repite en cada fotograma mientras se inclina (60–120 por segundo), no solo 3. «Reducir movimiento» se lee una vez, al abrir. Detalle: `docs/mobile-parallax-investigacion.md` §14.
- **Viñeta del visor (v3.31.71).** Aprobada por Moisés en PC (apagada al abrir, 15 % más fuerte que la de Cine). Sin probar en dispositivo; coste de composición en GPU móvil sin medir.
- **Escenas por enlace (v3.31.30): `?ver=<nombre>`.** Primera escena: `?ver=diorama-3d` (`public/viewer/diorama-3d.json`, 3,3 MB; 788 KB comprimido en producción [VERIFICADO, 16 dic 2026]). Abre la escena entera con la lente del dibujo (240 mm); en apaisado el recorte lo pone «llenar pantalla» y se come la cabeza: si Moisés quiere un encuadre fijo por orientación, se apunta en `constants/viewerScenes.ts` (`opens`) con la línea «abre:» de `?tilt=1`. El marco de Formato de Cine del archivo no se usa (el visor lee el de Dibujar, que este archivo no tiene). Segunda escena (v3.31.58): `?ver=nazgul` (`public/viewer/nazgul.json`, 7,4 MB tal cual la entregó Moisés; 1,56 MB comprimido en producción [VERIFICADO, 18 dic 2026]). Abre entera a 240 mm (Grúa, sin lente guardada); encuadre por orientación pendiente de que Moisés lo encuadre en dispositivo [POR CONFIRMAR]. Tercera escena (v3.31.62): `?ver=verbena` (`public/viewer/verbena.json`, 5,7 MB tal cual; sin caducidad, descargable por quien abra el enlace). Cuarta escena (v3.31.69): `?ver=noel` (`public/viewer/noel.json`, 17,5 MB tal cual; lente 399 mm y encuadre leídos del envío en vivo desde el iPad, `look` en `viewerScenes.ts`; sin caducidad y descargable). Quinta escena (v3.54.1): `?ver=london` (`public/viewer/london.json`, 9,9 MB; `opens` por orientación puesto a ojo en Chromium, sin ver en aparato [POR CONFIRMAR]; sin caducidad y descargable).
- **«Enviar al móvil» (v3.31.49): llega al móvil de Moisés** (17 y 19 dic 2026; su ronda completa, wifi y datos, QR, Telegram y WhatsApp, Pixel e iPad, está pendiente). WebRTC con QR o enlace, sin servidor propio ni TURN. A juzgar por Moisés: la posición y el aspecto del botón (sobre el selector de forma) y del panel, y los textos. Limitaciones conocidas: iOS corta el envío si el visor pasa a segundo plano; redes que bloquean el tráfico entre equipos no conectan (mensaje + «Abrir tu .dior»); con datos móviles iba a ~0,17 MB/s [medido en §15.1; la espera entre piezas de Trystero era parte y se redujo en v3.31.50, SIN MEDIR en dispositivo: §15.3]; un móvil con un service worker anterior a v3.31.47 activo abre la primera vez el visor de antes, y con uno de v3.31.47–48 activo el dibujo recibido vuelve con la lente del archivo al recargar (hasta cerrar todas las pestañas de Diorame); en una primera visita la caché sin conexión (3,13 MB) se descarga a la vez que el dibujo [SIN MEDIR con datos]; con dos dispositivos a la vez la línea del ordenador es la del último que acabó; en móvil y tableta el panel es un diálogo sin trampa de foco (el tabulador llega a los botones del visor, detrás); si el móvil falla por la red (sin TURN), lo cuenta `envio-timeout/nat`; escanear otra vez el mismo código sobre la página que falló depende de que el navegador recargue una dirección idéntica [sin probar en dispositivo]; el botón solo sale al abrir el visor desde el editor; el panel empaqueta el dibujo como estaba al abrirse (si se quiere enviar un cambio, se cierra y se vuelve a abrir); el que envía no tiene evento de analítica (solo el que recibe, v3.31.50: `envio-ok`, `envio-fallo`, `envio-timeout`); un dibujo recibido sustituye en el dispositivo al último recibido o compartido (un solo hueco). Sin test: el panel y la tarjeta de recepción como componentes (sí sus dos extremos, el paquete, el enlace y el guardado). `docs/mobile-parallax-investigacion.md` §15.2.
- **Controles superiores del visor (v3.31.29).** Icono solo en móvil vertical (≤ 600 px), con `aria-label` y `title`; orden y lado como la barra del editor; mosca con el logo arriba al centro. Sin probar en dispositivo. El `title` no sale con el dedo en táctil (solo ratón o pulsación larga en algunos navegadores): el icono tiene que bastar por sí mismo. Pruebas: Pixel 8a vertical (sin textos, Abrir a la izquierda, claro/oscuro a la derecha, la mosca no pisa los botones a 360 px, un toque oculta todo incluida la mosca), Pixel apaisado y iPad vertical y apaisado (textos presentes, mismo orden), y ES / EN.
- **Ver el dibujo propio desde el editor: hecho en v3.31.25** (botón «Diorama» junto a Dibujar y Cine) **y en ordenadores desde v3.31.43** (el botón sale en todos los equipos). Queda: sin probar en dispositivo.
- **«Compartir → Diorame» en Android (v3.31.45): hecho, sin probar en dispositivo. Pendiente del veredicto de Moisés.** Por confirmar en el Pixel: que Diorame salga en la hoja de compartir con un `.dior` (el manifiesto acepta `application/octet-stream` y JSON; si no sale, la alternativa es `*/*`, que lo ofrecería también para fotos y PDF: decisión de Moisés) y que el archivo llegue. Limitaciones conocidas, sin arreglo en nuestra mano: quien tenga la app instalada de antes no ve la opción hasta que Chrome actualiza la instalación (hasta un día); la primera compartición ya no acaba en la página de error del servidor (v3.31.50: un service worker pequeño solo para `/compartir/`, activo en menos de un segundo; la causa era compartir antes de que el de la app, 3,1 MB, estuviera activo), salvo que se comparta sin haber abierto nunca Diorame después de instalarla o de actualizar; no se ha medido qué cabeceras manda Android en un compartir real (por eso su ausencia no bloquea); varios archivos a la vez que sumen más de 51 MB dan «supera 50 MB» aunque el primero quepa; en Android ≤ 14 hace falta reinstalar la app para el arreglo de Chrome de octubre de 2026; en iOS no existe. **Sin probar en un equipo:** el ordenador (ChromeOS, Edge en Windows), donde el mismo manifiesto registra la app en «Compartir»; con el editor abierto, `launch_handler: focus-existing` hace que Chromium enfoque la ventana y pierda el archivo [leído en el código de Chromium], y el editor avisa con un toast; sin ventana abierta debería abrir el visor. **Sin probar, y con riesgo:** una tableta Android con el editor abierto y cambios sin guardar; es probable que la compartición navegue esa misma ventana al visor (el autoguardado se escribe al salir, y al volver la bienvenida ofrece «Restaurar»; cualquier otra salida de esa bienvenida descarta el autoguardado). El visor abierto así no tiene botón para volver al editor: se vuelve con el gesto de atrás. Probar con un dibujo sin importancia antes de fiarse. Decisiones tomadas: lo compartido se abre siempre en el visor (abrirlo en el editor sustituiría el dibujo en curso; sería otra pieza). El texto de Privacidad nombra desde v3.31.46 lo que se guarda en el navegador (recientes de la galería con sus miniaturas y el último dibujo compartido, además del autoguardado y las preferencias).
- **Aviso de capas que no cubren el encuadre del visor: descartado sin construir (16 dic 2026, decisión de Moisés).** Medido sobre las dos escenas reales, el aviso por cajas acertaba un caso de tres: falsa alarma en `diorama-3d` y ciego al hueco más visible de la de ejemplo (un borde que destapa la capa de delante). El visor en el ordenador (v3.31.43) ya lo enseña con el ratón en el borde de la ventana. Medidas y motivos: `docs/mobile-parallax-investigacion.md` §7.3. No reabrir sin un detector que mire píxeles.
- **Trozos fuera de la caché sin conexión y versión sin actualizar: cerrado en v3.31.47–3.31.48, con dos cabos.** Un trozo que no se guarda sin conexión se pide a la red con el nombre de la versión instalada, y un despliegue puede borrarlo. `?conexion=1` ya no usa el armazón guardado (v3.31.47); un PSD cuyo lector no carga lo dice y ofrece recargar, y el «Recargar» de «Algo ha fallado» activa antes la versión nueva si la hay (v3.31.48, `utils/reloadFresh.ts`; causa y pruebas: REFERENCE.md Apéndice C). **Cabos:** (1) sin probar en iPad / Safari ni con dos pestañas abiertas (activar la versión nueva recarga las otras pestañas que la tenían esperando, como el aviso de versión); (2) cualquier trozo nuevo que se saque de la caché sin conexión (`globIgnores`) necesita lo mismo que estos: o su página fuera del armazón (lo vigila `checkOffShellPages` solo para las páginas de su lista) o un fallo de carga que se diga y lleve a recargar. **Guardia general desde v3.31.50** (`checkShell`): el build falla si un trozo guardado pide otro que no lo está y nadie lo dice.
- **Prueba de conexión de «Enviar al móvil» (`?conexion=1`, v3.31.44): se queda como diagnóstico tras construirse la función (v3.31.49).** Es un instrumento (texto literal en español, sin diseño de producto, no enlazado desde ningún sitio). La función usa `trystero` y `uqr`; `@trystero-p2p/torrent` solo lo usa esta página: si algún día se retira, se va con ella. Medida por Moisés en v3.31.47 (27 encuentros de 27: Pixel con wifi y con datos, iPad con wifi; sin iPhone ni Safari de iOS). No mide el corte de iOS en segundo plano ni redes que bloquean el tráfico entre equipos. Aceptado en el instrumento: las dos columnas del informe pueden discrepar en una sala donde se vieron sin cruzar nada, y un relé puede enlazar las salas de una pasada con una IP (mismo identificador de par). Cómo leer el informe: `docs/mobile-parallax-investigacion.md` §15.1.
- **Visor en el ordenador (v3.31.43): ventana con forma de dispositivo y ratón. Pendiente del veredicto de Moisés.** Sin probar con ratón real ni en dispositivo. A juzgar: (a) el sentido de la inclinación con el ratón (las capas cercanas siguen al puntero; es un cambio de signo en `viewerGestures.ts` si lo ve al revés) y su suavidad (`HOVER_EASE_MS`, 120 ms); (b) que arrastrar encuadre en vez de inclinar, también en `?ver=` de escritorio; (c) las formas (9:19,5 y 4:3: son proporciones, no dispositivos concretos, y la ventana no simula la densidad de píxeles ni las zonas seguras de un teléfono); (d) que la forma no se recuerde entre visitas. Limitaciones conocidas: en un equipo con pantalla táctil y ratón (portátil táctil, iPad con trackpad) todo sigue como antes de v3.31.43 — «esta pantalla», «Activar movimiento» y el ratón como un dedo más (arrastrar inclina) —, así que un portátil táctil usado solo con ratón no recibe el trato de escritorio; el selector de forma tapa la esquina inferior izquierda de la ventana en las formas apaisadas (móvil apaisado, tablet); `reframe()` y el selector no tienen test (solo los gestos y, desde v3.31.60, el giro); el selector solo sale al abrir desde el editor, no en enlaces `?ver=`; la mosca desaparece mientras «Encuadre inicial» está en una ventana vertical.
- **Lente de apertura del visor (v3.31.27).** Desde v3.31.56 (Moisés): 450 mm, salvo Órbita, Arco, Grúa y Travelling, que abren con la del proyecto (240 si nadie la tocó). Sin probar en dispositivo.
- **La barra superior en tablet vertical: arreglado en v3.31.26** (`useTopBarRoom`: nombre de proyecto a 64 px hasta 960 px de ancho; Dibujar / Cine en icono hasta 800 px). Queda: sin medir a 744 px (iPad mini) ni en dispositivo; un nombre de proyecto largo se ve cortado a 64 px. Con la animación activada no cabía en ningún iPad: arreglado en v3.35.1 (segunda fila), sin probar en dispositivo.
- **Un nombre nuevo de `?ver=` y la app guardada de antes de v3.31.50** (auditoría del 21 dic 2026, sin reproducir). Quien visitó Diorame con v3.31.49 o anterior y no ha vuelto tiene un service worker que responde a `?ver=<nombre>` con su app guardada, que no conoce los nombres posteriores (`nazgul`, `verbena`) y abre la escena de ejemplo sin avisar. Solo la primera vez: esa visita descarga la app nueva y, cerradas todas las pestañas, la siguiente abre bien. No tiene arreglo desde el código (manda la copia vieja); desde v3.31.50 `?ver` va a la red y los nombres futuros no lo sufren.
- **Horneado que falla por memoria** (v3.31.64, SIN PROBAR en aparato). Al girar o hacer zoom, un horneado que falla se repite con la mitad de bytes, hasta un cuarto; si aun así falla, queda la imagen anterior con su forma (estirada tras un giro) y sin aviso, hasta el siguiente giro o zoom. No se suelta la escena en pantalla antes de hornear la nueva, que es lo que más memoria ahorraría: dejaría el visor en blanco durante el horneado.
- **Encuadre de reposo.** Solo la escena de ejemplo abre encuadrada (valores de Moisés en el código, v3.31.18: uno apaisado y uno vertical, elegido al cargar; desde v3.31.60 girar el dispositivo pasa de uno a otro). Un `.dior` sin marco de Formato abre centrado en la tinta y cubre la pantalla; con marco, abre en él (punto siguiente). No usa el marco de Formato de Cine (`cinemaFormat`) aunque el dibujo lo tenga. Tampoco se guarda el encuadre que el espectador elige.
- **Marco de Formato (v3.31.21; guía retirada en v3.31.23).** El visor abre en el marco de Formato del `.dior`, sobre el plano de convergencia. La «Guía del visor» se quitó: Moisés no la entendía; la referencia es el marco. Decidido por Moisés (15 dic 2026): el visor llena siempre la pantalla y recorta el marco por el centro si la forma no coincide. Queda: un archivo con marcos distintos en Dibujar y Cine usa el de Dibujar; sin probar en dispositivo.
- **Giro del dispositivo con el visor abierto: hecho en v3.31.60.** Sin tocar el encuadre, pasa al de apertura de la otra orientación; encuadrado a mano, el mismo punto en el centro y la misma cantidad de dibujo a la vista, y al volver queda como estaba. Queda el veredicto de Moisés girando un móvil de verdad [POR CONFIRMAR].
- **Foco bajo el visor: hecho en v3.31.60** (lo que queda debajo es `inert`; los diálogos van aparte, en `body`, y por eso un enlace lanzado espera a que se cierren). **Avisos tapados: no pasaba** — los toasts van por encima del visor (z-index 999999999 frente a 990; 10000 hasta v3.32.6) [VERIFICADO en pantalla]; la nota de v3.31.28 era errónea.
- **Horneados largos.** Solo hay un rótulo «Preparando el diorama…». Sin medir en un `.dior` grande en teléfono; el `.dior` se abre en el hilo principal (`parseDior`), no en el worker del editor.
- **`prefers-reduced-motion`.** El sensor ya empieza apagado para todos (hay que tocar «Activar movimiento»); no hay ningún trato aparte.
- **Sin datos de sensor.** El botón desaparece y el texto cambia; no hay icono de reintento discreto ni activación automática en Android.
- **El arrastre con un dedo no vuelve al centro** al soltar (la spec lo pedía; nadie lo ha echado en falta aún).
- **Los controles no se ocultan solos:** un toque los quita y otro los pone.
- **Auditoría externa de v3.31.30–32 (corregida en v3.31.33): lo que queda.** La textura de grunge no se reintenta si su descarga falla (sin grunge hasta recargar, y el botón de FX sigue ahí). Las escenas por enlace y el ejemplo no abren sin conexión (no van en el precache ni en caché de ejecución). `?ver=diorama-3d` no trae ningún FX activado: si Moisés quiere que el enlace los luzca, se activan en el archivo. El archivo publicado lleva miniatura y metadatos que sobran (~10 KB). En pantallas de más de ~2050 px de diagonal el grunge sale algo más blando que en Cine.
- **Selector de efectos del visor: hecho en v3.31.34** (cada efecto se enciende o apaga en el visor; arrancan como los trae el dibujo). Queda: que Moisés lo vea en dispositivo, y si la elección debe recordarse entre visitas (hoy no).
- **Órbita guardada y encuadre de Cine en el visor (v3.31.36): pendiente de veredicto en dispositivo.** Hecho solo para dibujos dejados en Órbita. Queda: (a) hecho en v3.31.41 para el resto de presets, solo si se guardó con Cine en pantalla: guardado desde Dibujar (salvo Órbita) sigue abriendo sobre toda la tinta o el marco de Dibujar, y ahí la escena puede salir pequeña — decidir si conviene otra regla cuando Moisés lo vea; (b) una capa fijada en 3D queda corrida en el visor si la órbita está girada o desplazada; (c) un archivo antiguo guardado en Órbita abre en reposo (su pose nunca se guardó); (d) hecho en v3.31.38.
- **Distorsión de lente en el visor: DESCARTADA** (Moisés, 16 dic 2026). No proponerla de nuevo.
- **Seguridad del `.dior` recibido: lo que queda (auditoría de v3.31.50; menor).** (1) Una web que oculta su origen (`Origin: null`) puede mandar un formulario a `/compartir/` y cambiar el último dibujo compartido por otro: no puede leer nada ni toca el editor. No se bloquea porque no se sabe qué `Origin` manda Android en un compartir real [SIN MEDIR]; con ese dato se cierra. (2) La app no tiene CSP (`<meta>`): sería una segunda barrera barata, pero hay que probarla con el Lab, GoatCounter, los relés y los workers. (3) Una cadena muy larga de grupos anidados (capas unidas) gasta un lienzo por nivel: 400 niveles abren en 3 s; sin tope, porque recortarla cambiaría un dibujo real con muchas uniones. (4) Las miniaturas de la galería no tienen tope de píxeles propio.
- **Fase 3 del visor: construida entera (v3.31.43–3.31.60), pendiente de las pruebas en dispositivo de Moisés.** Vista móvil en el ordenador (v3.31.43), compartir a la app instalada (v3.31.45), aviso de capas descartado, «Enviar al móvil» (v3.31.49).
- **«Enviar al móvil» no le llegó a Moisés (18 dic 2026): vuelve a llegar con v3.31.59** (su prueba del 19 dic), **causa sin demostrar.** Si vuelve a fallar, el texto del móvil dice en qué tramo: sin servidores, sin nadie o la red no deja conectar (`docs/mobile-parallax-investigacion.md` §15.4).
- **Relés y trackers públicos (v3.31.59): pueden morir.** Desde v3.31.60 los vigila GitHub cada día (`.github/workflows/send-watch.yml`, `tools/send-watch/`): correo si quedan menos de 4 relés o 2 trackers y, los lunes, si falta uno solo. Cambiarlos sigue siendo a mano (`SEND_RELAYS`; los trackers los pone Trystero). GitHub apaga las tareas programadas de un repo público tras 60 días sin commits, y avisa por correo.
- **App instalada en el ordenador, ya abierta, y un enlace del visor: hecho en v3.31.60** (se abre sobre el editor, sin tocar el dibujo). Probado simulando el lanzamiento, no con la app instalada [POR CONFIRMAR]. Si la ventana abierta es la del visor (`?ver`), un `.dior` abierto desde el sistema sigue sin hacer nada.
- **Enlace de «Enviar al móvil» (v3.31.52): vale solo con el panel abierto.** Desde v3.31.55, cerrarlo y reabrirlo conserva el enlace mientras no se salga del visor ni se recargue. Desde v3.31.57, en un ordenador va en su propia ventana y el editor queda libre: vale mientras esa ventana siga abierta. Desde v3.31.63, pulsar otra vez no corta un envío en curso, una ventana recargada tarde dice al momento que caducó, y la tarjeta trata como tableta a la que lleva trackpad o ratón [los tres SIN PROBAR en aparato]; desde v3.31.65 la ventana que espera un paquete nuevo ya no relee el anterior. Minimizada 20 min sigue atendiendo en Chrome [VERIFICADO, perfil desechable]; falta el veredicto de Moisés y Firefox / Safari / Edge [POR CONFIRMAR]. Un enlace que dure con el ordenador apagado pide guardar el dibujo en un servidor: investigado y **aparcado por Moisés el 19 dic 2026** (hay una vía gratuita recomendada, sin construir: `docs/enlace-24h-investigacion.md`); para dibujos propios ya existen las escenas por nombre, `?ver=<nombre>`. Probado por Moisés en su móvil el 17 dic 2026 («funciona perfecto»), sin precisar desde qué app de chat [POR CONFIRMAR: Telegram y WhatsApp por separado].
- **DoF del visor: RETIRADO en v3.31.39** por veredicto de Moisés en dispositivo («prescindible, complica todo»). Dos intentos (barrido, v3.31.35; una capa en foco con deslizador, v3.31.38); detalle en el changelog. No reintentar sin que él lo pida.
- **Plano quieto entre dos capas (v3.31.34): pendiente de veredicto en dispositivo.** Cambia el reparto del paralaje calibrado en v3.31.8–14 (el frente se mueve más). Si no convence, la alternativa es el hueco de delante (la capa más cercana casi quieta) o bajar `amplitude`.
- **Analítica: hecho en v3.31.32** (`app_viewer_opened/<scene>` y `app_viewer_motion/<status>`). Queda: comprobar en el panel de GoatCounter que llegan, y en un dispositivo con sensor que sale `granted` (hasta v3.31.33 no se enviaba nunca); no se mide cuánto tiempo se mira ni si se usan los FX.
- **Sin probar:** teléfono apaisado (la pantalla de bloqueo cabe justa en ~390 px de alto), memoria con zoom 4× en iPad con dibujos de 10 capas, navegadores dentro de apps.

## Trabajo sin guardar de la última vez (v3.32.9): lo que queda
- **Sin probar en iPad:** el campo del nombre ya tiene el foco al guardar por primera vez; falta ver si el teclado de pantalla sale solo y si tapa los botones.

## Modo Diorama con separación a 0 y un solo dibujo (v3.32.7): lo que queda

- **Deslizadores (v3.32.8), sin probar en Safari ni en aparato:** tocar la barra, arrastrar con el dedo y el Pencil, el scroll del panel de FX con el dedo sobre un deslizador, y el nombre al acercar el Pencil. En un arrastre muy lento de 60 px la focal cambia unos 4,6 mm por píxel: es el ancho del control, no un fallo.
- **El visor como página propia no recibe archivos de fuera:** con la app instalada en la dirección `?ver`, un `.dior` abierto desde el sistema no hace nada, y uno arrastrado lo trata el navegador. Se abre con su botón «Abrir tu .dior».
- **Sin probar con la app instalada de verdad:** abrir desde el sistema se probó simulando el lanzamiento en Chromium.

## «Ponerlo en la mesa» (v3.32.0): lo que queda

A la vista de todos desde v3.32.1, tras probarlo Moisés en la app («funciona de diez», 22 dic 2026). Plan y decisiones: REFERENCE.md §8, «The table».

- **v3.32.2 a v3.32.5 sin probar en aparato:** quitar las marcas (en iPhone y iPad, con el mando) y la sombra, que sin el mando la animación arranque sola, y que lo elegido en el ordenador llegue. También, la separación elegida antes de la cámara y la tarjeta sola, con el dibujo desenfocado detrás (coste sin medir). De v3.32.5: el botón «Abrir en Safari» desde Instagram (el esquema `x-safari-` no está documentado por Apple), y que la cámara de Android vuelva con el tamaño que tenía.
- **La tarjeta sale siempre antes de la cámara en iPhone y iPad (v3.32.5):** lo decidió el coordinador, no Moisés. Para volver a abrir la cámara sola: `CARD_FIRST.apple = false` (`table/TableHost.tsx`).
- **Propuestas de la auditoría de experiencia sin decidir (22 dic 2026):** B, C y D de su informe; no se han hecho.
- **Aparatos:** su prueba no detalla cuáles. Sin constancia de haber visto este código en un iPhone.
- **Mesa lisa en Android:** en una mesa blanca el dibujo baila, porque el móvil no encuentra a qué agarrarse. Se avisa antes de ponerlo; el umbral del aviso está sin calibrar en el Pixel.
- **Contexto WebGL en Android:** si el sistema lo retira, la cámara se cierra y se vuelve al visor, sin decir por qué.
- **iPhone y iPad no dicen si el dibujo llegó a ponerse** (la cámara es de Apple): `mesa-puesta` solo cuenta Android.
- **App de iPad (Capacitor):** Quick Look no se abre desde una página dentro de una app; hace falta un plugin nativo, con el mismo USDZ.
- **Sin pruebas automáticas de la cámara ni de los píxeles de la mesa:** `tests/table.test.ts` cubre la puerta de entrada, el enlace y el archivo.

---

## Riesgos abiertos de Super Riso y de carga (v3.26.116–3.26.117)

**Estado:** documentados, sin programar.

### Un fallo de compilación apaga Super Riso sin avisar — resuelto en v3.27.4 (y sin ensuciar el dibujo en v3.27.6), con resto

[VERIFICADO forzando el fallo: test con un WebGL2 de pega cuyos programas no enlazan, y en el navegador (servidor de
desarrollo) haciendo que `LINK_STATUS` devuelva falso y perdiendo el contexto con `WEBGL_lose_context`.] Un programa que no
compila o no enlaza, un contexto WebGL perdido que no vuelve en 4 s con la página en pantalla, las texturas o el código del
motor que no llegan: el motor lo publica (`superRiso/failure.ts`), `fx/SuperRisoHealth.tsx` apaga Super Riso **para la sesión**
(v3.27.4 lo apagaba en el estado; ver «Decisiones de v3.27.6» más abajo) y sale el toast «Super Riso se ha desactivado» con el motivo y «Reactivar» (arranque desde cero: lienzo, contexto y motor
nuevos). Si pasa en un fotograma de exportación (PNG alta calidad, GIF, secuencia PNG), **el archivo no se escribe** y el
toast lo dice. Un contexto que vuelve a tiempo sigue recuperándose en silencio, como antes.

**Resto abierto:**
- ~~El apagado ensucia el dibujo~~ — resuelto en v3.27.6 (abajo).
- **Decisiones de v3.27.6 (6 dic 2026, Moisés delegó):**
  - **El fallo no ensucia el dibujo.** El apagado por fallo es un interruptor de SESIÓN (`isSuperRisoSessionOff()`, `superRiso/failure.ts`), no
    una acción del reducer: no marca «cambios sin guardar», no suena el clic de `TOGGLE_FX` y el ajuste del proyecto
    (`postProcessingEnabled.superRiso`) se conserva, así que guardar escribe el `.dior` con Super Riso activado y al abrirlo en
    un equipo sano el efecto vuelve. Panel (`FXPanel`), lienzo (`renderPipeline`), exportaciones (`exportUsesSuperRiso`) y la
    espera de tintas (`SuperRisoPreparing`) lo leen apagado mientras dure; «Reactivar» del toast, o encenderlo desde el panel,
    lo quita y el motor arranca desde cero. Dura lo que la página: recargar, o abrir otro proyecto, no lo quita (un fallo de
    GPU no es del proyecto); Reactivar sí. No se tocó el núcleo de `StrataCanvas` ni el reducer (el plan B, `TOGGLE_FX` sin
    ensuciar ni sonar, no hizo falta). Coste: dos lectores más de un estado fuera de `AppState`; si hay más, subirlo al estado.
  - **Las miniaturas antiguas se quedan como están.** Con L-7/L-8 el Riso se dibuja igual en todas las GPU, así que un `.dior`
    guardado antes lleva una miniatura con la impresión de entonces (en Direct3D no cambia un píxel; en otros motores era más blanda). No se
    regeneran en bloque: la miniatura se rehace sola al guardar de nuevo.
- **Vídeo (MP4) graba el lienzo en vivo:** si Super Riso falla a mitad de grabación, sale el toast y el vídeo sigue sin el
  efecto desde ese punto; no se cancela.
- **El fallo de enlazado real no se ha visto nunca** en un equipo: solo forzado. Tampoco el aviso en iPad (Safari pierde el
  contexto al dejar la pestaña en segundo plano; lo normal es que vuelva y no haya aviso) [POR CONFIRMAR en iPad].
- **«Sin WebGL2» con un `.dior` que trae Super Riso activado** sigue como estaba: el aviso solo sale al activarlo a mano.
  Ahora, al no poder crear el contexto, cae en este mismo aviso («no se ha podido preparar») y se apaga.

### Exportar desde Cine mientras Super Riso compila bloqueaba 8–11 s — resuelto en v3.27.4, con resto

[VERIFICADO en escritorio, servidor de desarrollo, en frío, `tools/load-timing/srexport.mjs`; iPad sin medir.]
**Causa medida:** el motor de exportación usaba sus programas en el acto; si aún compilaban, ese primer uso esperaba con la
página congelada. Exportando «Alta calidad» 1,5 s después de elegir Fotocopia: UNA tarea de **8,2–11,3 s** (2/2). Ahora PNG,
secuencia PNG y GIF preguntan sin esperar (`superRiso/exportWait.ts`) y arrancan solos cuando el motor está listo: tarea más
larga **0,31–0,40 s** (4/4), que es lo que cuesta la captura. Mientras esperan, el modal de exportación dice «Preparando
Super Riso…» y tiene «Cancelar».

**Lo que NO era:** «justo al aparecer el efecto» (el fotograma siguiente) ya no bloqueaba por la compilación: 0,37–0,51 s
(5/5) antes y después. El bloqueo de segundos es exportar ANTES de que aparezca, mientras compila.

**Resto abierto:**
- **Riso recién encendido:** la primera exportación sigue costando ~1,0 s de hilo (0,6 s con todo compilado): ~0,4 s de primer
  uso tras terminar el enlace. No es una compilación en curso; la espera no lo cubre.
- ~~**Vídeo (MP4)** graba el lienzo en vivo y no pasa por la espera~~ — resuelto en v3.27.8: usa la misma espera y, si Super
  Riso falla mientras graba, se cancela sin archivo (informe al final de la entrada siguiente).
- **Sin `KHR_parallel_shader_compile` o sin worker** el motor no puede preguntar sin esperar: la exportación va como antes
  (primer uso bloqueante). Tras 90 s de espera también sigue adelante así (no debe colgarse).
- iPad / Metal sin medir.

### Mientras una técnica compila en frío, la pantalla no recibe frames (~10 s) — arreglado en v3.27.5 (6 dic 2026); el paso de `engine.ts`, en v3.27.7

[VERIFICADO en escritorio: RTX 5070 Ti, ANGLE / D3D11, Chrome headless y con ventana, perfiles nuevos, ≥ 3 pasadas por caso,
`tools/load-timing/srexport.mjs --noexport`; tabla completa en `tools/load-timing/README.md`. Otras GPU e iPad sin medir.]
Desde v3.26.116 el hilo principal queda libre mientras Fotocopia compila por primera vez, pero **la página no pintaba**: hueco
de 9,1–13,3 s entre dos frames (9 pasadas), con la espera de lienzo («Calentando la fotocopiadora…») y el «Preparando Super
Riso…» de una exportación en el DOM pero sin llegar a la pantalla.

**Causa medida:** el calentador de la caché de shaders (`superRiso/shaderCache.ts`) esperaba cada enlace con un `LINK_STATUS`
bloqueante en su worker, y esa espera retiene el proceso de GPU, que presenta los frames de toda la página.

**Por qué el calentador necesitaba bloquear, y la salida** [mecanismo leído en el código de Chromium `main` el 6 dic 2026 y
coherente con todas las medidas; POR CONFIRMAR paso a paso]: con `KHR_parallel_shader_compile` activada, `linkProgram` lleva
una consulta de finalización y es el proceso de GPU quien resuelve el enlace al completarse, fuera del tramo en que un binario
terminado se escribe también en disco: se queda en memoria y la sesión siguiente compila en frío. Un enlace que resuelve una
orden de la página (`LINK_STATUS`) sí se escribe. **El orden lo decide todo:** si el worker enlaza ANTES de activar la extensión,
no hay consulta; la activa después solo para preguntar `COMPLETION_STATUS_KHR` sin esperar, y pide `LINK_STATUS` cuando el
programa ya está completo. Nadie bloquea y el binario llega a disco.

**Alternativas medidas** (hueco entre frames en la 1.ª sesión · efecto en la 1.ª · efecto en la 2.ª y 3.ª del mismo perfil):

| | Hueco | Efecto, 1.ª sesión | Efecto, 2.ª / 3.ª | Veredicto |
|---|---|---|---|---|
| Antes (v3.27.4) | 9,1–13,3 s | 9,5–13,8 s | 0,16–0,37 s | pantalla quieta |
| (a) Cebar después, con el efecto ya en pantalla | 33–67 ms | 9,1–9,9 s | 9,1–9,6 s | **descartada**: el worker tardío encuentra los programas en la memoria del proceso de GPU (15 ms) y no escribe nada en disco |
| (b) Worker que pregunta `COMPLETION_STATUS_KHR` con la extensión activada | 33–50 ms | 13,9–14,1 s | 13,6–14,1 s | **descartada**: frío en cada sesión |
| (b′) Worker que enlaza antes de activar la extensión — **la candidata** | 33–83 ms | 12,8–14,9 s | 0,18–0,25 s | quita el hueco y mantiene la caché; el efecto llega **2–4 s más tarde** la primera vez |
| (b′) + la página emite sus programas cuando el worker acaba (prototipo, toca `engine.ts`) | 33–83 ms | 9,2–10,3 s | 0,17–0,28 s | lo mismo **sin el retraso** (una sola compilación de `FS_XCOLOR` en vez de dos a la vez) |
| (c) Un programa de color por medio + compilar por técnica — **hecho en v3.28.1** (Lab v23.41) | 17–33 ms | B/N 0,29 s · acuarela 0,83 s · rotulador 5,6 s | 0,18 s | acorta la espera en sí; el rotulador sigue siendo largo |

**Recomendación:** (b′) — publicada en v3.27.5, solo `shaderCache.ts`, sin tocar shaders ni el motor —, y a continuación el
paso de `engine.ts` para que la primera vez no tarde más que hoy. Con la candidata, exportar mientras compila recibe 830 frames
entre el clic y el archivo (antes ninguno) y el modal y la espera de lienzo se ven; el archivo llega a los 14,4 s (antes
8,5–9,1 s), el mismo retraso que el efecto.

**Decidido por Moisés (6 dic 2026):** se publica (b′) sola, sin esperar al paso de `engine.ts`. Lo que se le planteó: si la
espera viva («Calentando la fotocopiadora…» animada, paneles que responden) compensa 2–4 s más la primera vez. Para verlo:
perfil de Chrome nuevo o ventana de invitado, escena de ejemplo → Cine → Super Riso → Fotocopia.

**El paso de `engine.ts` (hecho en v3.27.7; informe al final de esta entrada):** `compile()` apunta el programa y lo emite cuando el calentador ha terminado
con esas fuentes; el enlace de la página sale entonces de la memoria del proceso de GPU (~0,2 s). Pide: que el motor de
exportación espere al mismo calentador en vez de compilar a la vez (hoy `warmShaderCache` le responde al instante si las
fuentes ya se enviaron), y que el primer uso bloqueante (sin worker o sin extensión) siga emitiendo en el acto. No es el núcleo
de `StrataCanvas` ni el gancho `beginSuperRisoFrame`, pero cambia cuándo emite el motor: con plan y GO.

**(c) Trocear `FS_XCOLOR` — HECHO en v3.28.1 (Lab v23.41, 6 dic 2026).** [VERIFICADO, escritorio, una pasada por caso.] Un programa por medio (`FS_XCOLOR_M` / `FS_XCOLOR_W`) y compilación por técnica y medio: primera aparición de Fotocopia B/N 9,7 → 0,29 s, acuarela 10,2 → 0,83 s, rotulador 9,9 → 5,6 s; Riso y Stencil, igual (0,40 y 0,94 s); 2.ª sesión, igual. Medido en el Lab antes de tocar nada: el programa entero 10,1 s, solo rotulador 5,8 s, solo acuarela 0,56 s; **el bucle de 6 tintas NO es el coste** (5,8 → 5,0 s con una tinta), así que «una tinta por pasada» no se probó. **Queda:** los ~5,6 s del rotulador (núcleo del trazo ≈ 3 s, discos ≈ 1,5 s, huecos ≈ 1,1 s, costura ≈ 0,5 s): solo los acorta reescribir el rotulador, que cambia la imagen (Lab primero, con Moisés); iPad sin medir [POR CONFIRMAR]. **Escondidos en escritorio desde v3.29.3** (entrada siguiente). Informe: `docs/informes/2026-12-07-xcolor.md`. Texto anterior a la medición, por si se retoma:

**El rotulador, compilado antes de pedirlo — HECHO en v3.29.3 (9 dic 2026, GO de Moisés para la deuda).** [VERIFICADO, escritorio, RTX 5070 Ti, ANGLE / D3D11, Chrome headless, perfiles nuevos, 2 pasadas por caso.]
- **Diagnóstico:** solo compilación. Cada programa del rotulador compilado aparte en frío: `FS_XCOLOR_M` **5,47 s**; los otros seis del medio, 0,04–0,17 s cada uno. Ni texturas ni LUT. Línea base (v3.29.2): efecto a los 5,69–5,80 s (3/3); 2.ª sesión 0,16 s.
- **Arreglo:** `superRiso/prewarmMarker.ts` manda las MISMAS fuentes al calentador (`shaderCache.ts`, el worker) antes de que se pidan: 8 s después de abrir la app, en un hueco ocioso (`hooks/useMarkerPrewarm.ts`), y al quedar lista la técnica de Super Riso en uso. Al elegir Fotocopia, el motor espera lo que quede de ese trabajo y enlaza desde la memoria del proceso de GPU. No toca shaders, motor, pipeline ni `StrataCanvas`: la imagen es idéntica por construcción.
- **Resultado:** Fotocopia elegida ≥ ~15 s después de abrir la app: **0,16 s** (antes 5,7–5,8). Elegida 5 s después de encender Super Riso con la app recién abierta: 1,9 s; 1,5 s después: 5,0–5,6 s (nunca peor que antes). Sin tirones: 0 huecos de frames > 50 ms en DRAW mientras compila; en Riso, el hueco de ~0,4 s que ya había no cambia (3 rondas A/B). Una sesión que solo precalienta deja el rotulador en la caché de disco: la siguiente lo tiene en 0,16 s (2/2). **Corrige la trampa 11 de REFERENCE §14** para el worker: lanzar por adelantado no escribía en disco cuando lo hacía la página; por el worker, sí.
- **Resto abierto:** **solo escritorio.** En pantallas táctiles (iPad) no se precalienta: el coste de compilar en segundo plano mientras se dibuja con el Pencil no está medido, **Probado por Moisés en el iPad (9 dic 2026, v3.29.3, pestaña privada):** el rotulador aparece en ~2 s como mucho, a ojo: Metal compila mucho más rápido que Direct3D, así que allí no hace falta precalentar y la condición de escritorio se queda. Sin la extensión (navegadores que no la tengan) tampoco se precalienta. Un usuario rápido (Fotocopia antes de ~15 s desde que abre la app) sigue viendo la espera de lienzo, más corta. El Lab tiene la misma causa (su rotulador: 5,8 s de `FS_XCOLOR_M` en frío; precompila al arrancar desde la página, así que quizá no llegue a disco — trampa de la entrada de 25 nov, sin medir en el Lab): no se ha tocado.

**(c), como se planteó (Lab primero, sin medir):** es el único camino que acorta la espera en sí (9–10 s de un solo
programa en Direct3D; los otros seis de Fotocopia suman ~0,2 s). El programa lleva dentro el rotulador y la acuarela (`uMed`)
y un bucle de 6 tintas sobre `strokes()` (ventanas de 11 × 3 × 3 candidatos y 9 discos por pasada), que el compilador de HLSL
despliega. A explorar en `lab	ools`, midiendo con `labstages.mjs --cold`: (1) un programa por medio (rotulador / acuarela),
para compilar solo el que se usa; (2) una tinta por pasada en vez del bucle de 6, si el despliegue del bucle resulta ser el
coste [POR CONFIRMAR]. Cualquier cambio: guardias del Lab, port 1:1, `__g1Check`, `__markerEdgeCheck` y `__superRisoHash`.

**Lo que NO es / corrige a notas anteriores:**
- «El contexto de exportación no reutiliza en la sesión los programas de la vista en vivo ni del worker» (REFERENCE.md §14,
  trampa 11): un contexto que enlaza las mismas fuentes DESPUÉS de que otro las haya terminado sí las encuentra en memoria
  (15–16 ms los 7 programas; ~0,2 s en la página). Lo medido entonces eran compilaciones lanzadas a la vez.
- La caché de disco no depende de «esperar bloqueando», sino de quién resuelve el enlace.
- `--cold` (`--disable-gpu-shader-disk-cache`) no sirve para la 1.ª sesión de una prueba de caché: no escribe. Perfil nuevo sin `--cold`.

**Resto abierto:** depende de un comportamiento de Chrome que no está documentado (si un día emite la consulta siempre, se
vuelve a «frío en cada sesión» sin ningún error: repetir la tabla tras un cambio de versión mayor que toque WebGL si Fotocopia
vuelve a tardar en la 2.ª sesión); sin la extensión en el worker, la espera bloqueante de antes; Stencil y Riso usan el mismo
calentador y no empeoran (un perfil cada uno: Stencil 1,14 s la 1.ª vez con hueco de 17 ms — antes 0,97 s con hueco de 0,55 s —
y 0,39–0,40 s después; Riso 0,40 s y 0,13–0,14 s); Safari / iPad / Firefox sin medir.

**Informe de cierre (6 dic 2026, sesión sin supervisión, GO de Moisés para `engine.ts`):**
- **A · v3.27.7 — el paso de `engine.ts`.** `compile()` anota el programa y `ready()` lo emite cuando el calentador ha terminado
  con sus fuentes; `warmShaderCache()` responde cuando TODAS las fuentes pedidas han terminado (el motor de exportación espera al
  mismo calentador); sin worker o sin extensión, o en un primer uso anterior, se emite en el acto. [VERIFICADO, escritorio, una
  pasada por caso, `srexport.mjs`, RTX 5070 Ti] Fotocopia con perfil nuevo: **efecto a los 9,5 s, hueco máximo entre frames 50 ms**
  (562 frames; v3.27.6: 12,8–14,9 s); **2.ª sesión del mismo perfil: 0,22 s**. Controles: Riso 0,37 s, Stencil 0,91 s; PNG lanzado
  1,5 s después de elegir Fotocopia: archivo a los 8,6 s del clic, 488 frames, tarea más larga 239 ms.
- **B · v3.27.8 — el vídeo (MP4)** usa la espera de `exportWait.ts` y `watchSuperRisoRecording` lo cancela si Super Riso falla
  mientras graba: sin archivo, con el aviso de exportación cancelada. Dos tests nuevos. [VERIFICADO en el navegador integrado,
  una vez: Fotocopia se ve, PNG y MP4 se exportan, y un fallo forzado a los 2 s de grabación no deja archivo.]
- **Queda:** una sola pasada por caso (no es la tabla de ≥ 3 de v3.27.5); el contenido del MP4 sin mirar (pestaña en segundo
  plano, `rAF` a 1 fps) y sin test del lado `MediaRecorder` de `exportAsMP4`; un MP4 lanzado en el primer uso bloqueante (sin
  worker o sin extensión) empieza a grabar al dar el motor el «listo», no al verse el efecto [POR CONFIRMAR]; iPad / Metal /
  Safari sin medir; (c) trocear `FS_XCOLOR` sigue siendo lo único que acorta los ~9,5 s (Lab primero). **Nota: (c) hecho en v3.28.1.**

### Abrir un `.dior` grande bloquea el hilo principal — resuelto en v3.27.4, con resto

[VERIFICADO, escritorio, servidor de desarrollo, `tools/load-timing/dioropen.mjs`, 21 MB / 1 715 formas / 399 188 puntos.]
Lectura, `JSON.parse` y validación van en un worker y el proyecto llega a trozos (`utils/diorLoader.ts`); espera de lienzo
«Abriendo el dibujo…» mientras carga; abrir otro a medias cancela el anterior. Tarea más larga 410–441 ms → ninguna por encima
de 50 ms; bloqueo total 529–610 ms → 0.

**Lo que NO era la causa principal:** el `JSON.parse` (≈50 ms). Lo que bloqueaba 0,4–0,56 s era la **miniatura de «Recientes»**
de un archivo sin miniatura embebida (anterior a v3.21.0), renderizada en el hilo principal medio segundo después de abrir.

**Resto abierto:**
- **Esa miniatura sigue costando lo mismo** (~0,45 s en el hilo principal, `renderDiorThumb`: `frameOf` mide cada capa
  pintándola). Solo se ha movido a un momento sin dibujo (recientes en pantalla, pestaña en segundo plano, o 5 s sin entrada).
  Quitarla del todo pide renderizar en un worker con `OffscreenCanvas` (el render de la app usa `document`) o reutilizar
  `renderProjectThumbnail()` (35–75 ms, pero otro encuadre: decisión visual de Moisés). Solo afecta a archivos antiguos y una
  vez por archivo.
- **`LOAD_PROJECT` + primer pintado siguen en el hilo principal** (≈40 ms en escritorio con ese archivo; **iPad sin medir**).
- **La escena de ejemplo y «Restaurar autoguardado» no pasan por el cargador** (despachan `LOAD_PROJECT` con el objeto ya en
  memoria): sin espera de lienzo.
- **La espera con el hilo principal lento:** medida solo con la CPU frenada ×20 por CDP (sale a 2,4 s en vez de a 1 s porque
  el propio React va frenado). En un iPad real, sin medir.

---

## Fotocopia · color a mano por capas (v3.29.14, Lab v23.46): lo que queda

- **Sin comparar por la UI de la app** [POR CONFIRMAR]: el motor y el shader son 1:1 con el Lab (portsync, tests), pero la comparación visual Lab ↔ Diorame con el mismo dibujo no se hizo en esta sesión. Si se aparta de lo aprobado en el Lab, se para.
- **Una tinta gastada en una zona que la copia vuelve negra** (visto por Moisés con su esqueleto sobre fondo granate): la zona 1 del pool es el fondo, el tóner lo tapa y la tinta 1 casi no se ve. Propuesta sin decidir: saltar las zonas que la copia vuelve negras y ordenar las zonas por área visible.
- **Paleta de acuarela:** resuelto en v3.29.15 (Lab v23.47, aprobado por Moisés el 10 dic 2026): Rosa quinacridona y Verde permanente claro (gv 4).
- **Revisión del 10 dic 2026, aceptado como está:** (a) la veladura también cae sobre una zona cuya tinta está apagada (el contador no la enciende, pero una tinta más clara de su familia sí corre debajo): es lo que Moisés vio y aprobó en el Lab; (b) en el reparto estable, un color nuevo cambia los huecos que gana y, por la regla de vecinos, puede mover también a algún vecino; (c) con líneas de más de ~5 px a la resolución del mapa (1024) los huecos de los dos lados no se ven como vecinos y pueden repetir color; (d) una escena guardada antes de v3.29.14 abre con `rv` 1 (el reparto de siempre) aunque su chip de estilo se vea encendido: hay que volver a aplicar el estilo para tener veladuras, como con `gv`.

## «Todas las capas» y «Encajar» en Mover (v3.31.72): lo que queda

- **Aprobado por Moisés en su PC (21 dic 2026). Sin probar en iPad** [POR CONFIRMAR]. Medido solo en Chromium sin GPU: fluidez igual a la de un pan con 10 capas y 107.679 puntos. Al soltar, transformar esa escena tarda ~0,5 s en ese contenedor.
- **Memoria del historial.** Un paso de escena guarda una copia de todos los puntos (~8 MB estimados con 100.000 puntos), no de una capa. Con el tope de 50 pasos, una sesión entera de ajustes de escena sobre un dibujo enorme pesa en tablet. Si se nota: agrupar pasos seguidos o guardar la transformación en vez de los puntos.
- **Escalar mucho y volver pierde lo mismo que en una capa:** los puntos se reescriben en cada gesto. Una imagen importada no pierde píxeles (solo se mueven sus esquinas).
- **El velo del marco de Formato atenúa la parte de la caja que queda fuera del marco.** Ya pasaba con la caja de una capa; con la escena entera se ve más.

---

## DoF «Barrido» (v3.30.3, 12 dic 2026): abierto

- **Ocultar o mostrar una capa en marcha** cambia la lista del recorrido y el enfoque salta a otra posición (el arrastre de «Tiempo por capa» ya no salta desde la segunda versión de v3.30.3). Si molesta: la misma compensación de fase al cambiar la lista.
- **Presets que atraviesan capas (Yoyo, Adelante, Espiral…).** Con la cámara pasada de la capa que toca, el plano se queda en el recorte cercano (todo desenfocado salvo lo más cercano) hasta que el recorrido vuelve delante. Continuo, sin saltos, pero son segundos sin nada nítido.
- **iPad sin medir.** El barrido no añade pasadas (el DoF por capa ya cuesta lo que cuesta; aquí solo se mueve su plano), pero con Super Riso cada tirón cuenta como movimiento y los dispositivos de vista previa bajan a calidad de vista previa mientras dura, como con la cámara en marcha.
- **Velocidad de Cine.** El reloj del barrido es el de la cámara en mano (segundos reales), no se escala con la velocidad del preset: «Tiempo por capa» es la única perilla. Decisión a revisar si Moisés prefiere que la velocidad también lo acelere.

## Imágenes importadas (v3.30.0–3.30.7): lo que queda abierto

**Estado:** publicado, en `main` desde la v3.30.0 (12 dic 2026). Detalle técnico: REFERENCE.md §6 «Imported images».

- **La distorsión de lente curva la imagen desde v3.30.1** (malla de triángulos). Queda: medir el coste en iPad con varias imágenes [POR CONFIRMAR] (~10 ms por fotograma por imagen en Chrome sin GPU, que es el caso pesimista). La cuadrícula que se veía con la cámara lejana (imagen reducida ×10) se arregló en v3.30.2, y la de las juntas sobre píxeles semitransparentes (fondo oscuro + Glow, transparencia gradual) en v3.30.11: cada píxel lo pinta un solo triángulo.
- **El SVG deja fuera las imágenes** (con aviso). Incrustarlas como `<image>` es posible, pero rompe la promesa de vector y Pintar dentro sobre ellas no tiene geometría que recortar.
- **La caja del gizmo es el rectángulo entero hasta que la imagen se decodifica** (al importar y al abrir); después se ajusta a los píxeles opacos en el siguiente cálculo.
- **Margen del archivo principal:** v3.36.2: ~693 KB, con ~57 de margen hasta su tope, que baja de 1 MB a 750 KB (guardia del build). Lo que no hace falta para empezar a dibujar va en su propio archivo (`utils/lazyPiece.ts`); v3.39.0: ~711 KB; v3.40.0: ~710 KB; v3.50.0: ~746 KB, ya sin la barra de Cine: quedan ~4 KB, y juntar varias ramas puede pasarlo; qué salió, qué queda dentro y cómo deshacer una pieza, en `docs/arranque-ligero.md`.
- **Importar una imagen o un PSD en un navegador sin copia sin conexión, después de publicar una versión nueva** (visto en v3.36.2, ya pasaba): `utils/importPictures.ts` pide `utils/imageImport` sin contar qué hacer si no llega, y no sale aviso (con un PSD, la espera del lienzo se queda puesta). Con la copia sin conexión no ocurre. Arreglo: importarlo de forma estática; desde la v3.39.0 `importPictures.ts` ya va en una pieza (`importLazy.ts`).
- **Quitar fondo y recortar** (panel desde v3.30.2): tolerancia, huecos interiores, migas y recorte. Queda: «Huecos interiores» no distingue el papel de un pendiente del blanco de un ojo (los dos son del color del fondo); la goma sigue siendo la herramienta fina. Tras recargar el dibujo, el panel trabaja sobre la imagen ya recortada (el original no se guarda en el `.dior`, para no duplicar su peso). Sin construir: «tinta sobre papel» (alfa por luminancia frente al papel, para escaneos con sombras). Los bordes de inicio resuelven lo que toca el marco (una camiseta cortada por abajo), no una zona del color del fondo que toque un borde por el que sí entra el fondo: para eso, la goma o una variante «tocar para proteger» (sin construir). La vista previa enseña el corte de la imagen entera al soltar los ajustes (~0,4 s en PC con 2048 px; en iPad sin medir).
- **Sin probar en iPad** [POR CONFIRMAR]: memoria con 10 imágenes de 2048 px (~160 MB decodificadas desde que el tope pasó a 10 en v3.30.9) y coste de la malla con la lente (crece con el número de imágenes: con 10, ~70 % más que con 6).
- **PSD (v3.30.9):** probado solo con PSD generados (ag-psd); sin probar con archivos reales de Photoshop, Procreate o Clip Studio ni en iPad [POR CONFIRMAR]. No se traen estilos de capa (sombras, trazos), máscaras vectoriales ni capas de ajuste: posible siguiente paso, aplicar las capas de ajuste a lo que tienen debajo dentro de su grupo. El modo de fusión de una capa de primer nivel no cruza a Diorame (salvo multiplicar, que es como Diorame ya posa las capas). Un PSD entra siempre en el dibujo abierto; si no caben sus capas, aviso (no abre un dibujo nuevo).
- **Límite del `.dior` en tableta, 150 MB (v3.30.9):** abrir uno así en iPad, sin medir.
- **Coste con la lente (v3.30.5):** seis imágenes de 2048 px con la lente al máximo, 73 ms por fotograma en Chrome sin GPU (tope de malla 12; con 24 eran 142). Con GPU sin medir: si en el PC de Moisés pasa de ~16 ms, siguientes pasos baratos: saltarse los triángulos fuera de pantalla, o bajar la malla mientras la cámara se mueve.
- **Autoguardado con imágenes (v3.30.5):** cada imagen va con su propia clave y se escribe una vez; el registro clona como sin imágenes. Se borran con la copia (`eraseCopy`).
- **Apps antiguas** abren un `.dior` con imágenes y pintan cada una como un cuadrilátero de su color (el campo `images` se ignora). Si lo guardan, las imágenes se pierden; desde v3.30.2 la app nueva lo avisa al abrirlo. Afecta solo a una PWA sin actualizar.

## DoF con los bordes prolongados (v3.30.4): abierto

- **Coste en iPad sin medir.** El arreglo del marco claro copia cada capa desenfocada en un lienzo algo mayor antes de desenfocarla: una pasada de copia más por capa y un desenfoque sobre un área ~15–30 % mayor (según el radio). En CPU sin GPU, +15–20 % del frame con DoF en todas las capas. Si el iPad se atasca más con DoF, medir con `?srdebug=1` antes y después y, si hace falta, limitar el margen a las exportaciones.
- **El resplandor (Glow) no se ha tocado:** su desenfoque también se desvanece en los bordes, pero es luz añadida (se ve como menos brillo en el borde, no como un marco claro). Mirarlo si Moisés lo nota.

## Desenfoque superior de iOS 26 en la PWA del iPad — decidido dejarlo (12 dic 2026)

**Estado:** documentado, sin programar. Decisión de Moisés: no es bloqueante, se deja como está.

[VERIFICADO en el código; el efecto, por la documentación de WebKit y sin prueba en iPad.] `index.html` declara `apple-mobile-web-app-status-bar-style = black-translucent`: la app corre bajo la barra de estado y el TopBar compensa con `env(safe-area-inset-top)` (`TopBar.tsx`, `panelLayout.ts`). Con esa etiqueta, iOS 26 pinta el efecto de borde de Liquid Glass sobre los botones superiores; ni CSS ni `theme-color` lo apagan.

**Si se retoma:**
- Opción recomendada: cambiar la etiqueta a `default`. Se pierde el borde a borde superior, hay que revisar alturas (`100vh` puede incluir la barra: usar `dvh` en `.app-root` y `rightPanelInsets`) y quitar el padding manual del TopBar.
- La etiqueta se lee al añadir el icono: reinstalar la PWA (guardar antes el `.dior`, la reinstalación puede borrar el autoguardado local).
- Alternativa: mantener `black-translucent` y una barra fija opaca de ancho completo arriba; toca la capa del lienzo.
- Fuente: https://github.com/rexdotsh/ios-pwa-top-blur

---

## Galería «Abrir» (v3.27.0): abierto

**Estado:** publicada el 30 nov 2026; lo de abajo queda pendiente o sin medir.

- **Probado por Moisés en localhost** (escritorio, Chrome): la vista Carpeta con el selector real y renombrar en ella; OK visual el 30 nov 2026. **Sin confirmar** [POR CONFIRMAR]: «Volver a abrir “X”» tras recargar, mover a descartados sobre la carpeta real, la caída a solo lectura, reabrir un reciente con handle tras recargar (el navegador pide permiso de lectura), y el iPad entero (pestaña «Abiertos», rejilla de 180 px en vertical; desde v3.31.61 sin Recientes). En la sesión de desarrollo se probaron el grid, las tarjetas, el worker, la caché, la poda y la prioridad, con la carpeta en solo lectura y con handles del OPFS.
- ~~Abrir una tarjeta sigue pasando por la carga síncrona~~ — resuelto en v3.27.4: la tarjeta usa el mismo cargador en worker, con la espera de lienzo (entrada de arriba, «Abrir un `.dior` grande…»).
- **Miniatura embebida de 256 px**: en tarjetas de ~230 px CSS a DPR 2 se ve algo blanda. Subirla es cambiar `THUMB_SIZE` de `projectThumbnail.ts`, que cambia lo que escribe el `.dior` y lo que lee el Lab: decisión de Moisés.
- **Renombrar desde Recientes solo vale dentro de la carpeta elegida**: un archivo abierto de otro sitio no se puede renombrar sin su carpeta (no hay forma de comprobar que el nombre nuevo está libre, y renombrar nunca sobrescribe). Un `move()` que no comprobara podría pisar otro archivo [POR CONFIRMAR: el comportamiento de `move()` de Chromium sobre un nombre existente no está medido].
- **La pestaña Carpeta no ve cambios hechos fuera de Diorame mientras el panel está abierto**: se relee al abrir el panel y tras renombrar o descartar.
- **Ctrl/Cmd+O con una sesión de texto abierta o durante una exportación**: no abre la galería (el diálogo del navegador sí queda bloqueado).
- **Fila «Recientes» del Welcome (v3.27.2)** [POR CONFIRMAR]: probada solo en el navegador integrado con recientes sin handle (miniaturas, «Elegir de nuevo», «Ver todos»). Sin probar a mano: abrir una tarjeta con handle desde el Welcome (con y sin «Cambios sin guardar» a mitad de sesión). El 6 dic 2026 (v3.27.4) se abrió una tarjeta con handle del OPFS desde el Welcome en el navegador integrado: abre, sin tareas largas; con un handle de disco real (permiso de lectura) sigue sin probar.
- **Doble clic en la PWA instalada (v3.27.1)** [POR CONFIRMAR]: la reutilización de la ventana, varios archivos seleccionados + Intro y que el manifest nuevo se recoja solo no están probados con la PWA instalada. Un lanzamiento durante una exportación no tiene guarda (soltar un archivo sí la tiene); es anterior a 3.27.1 y no está medido qué pasa.

---

## QuickShape y versiones 3.26.110–3.26.117: abierto

- **SVG: los rectángulos Tapered finos difieren de Canvas** [medido en v3.26.110, sin causa confirmada]. Con grosor 8 y lados
  alineados a los ejes, 20–58 px de diferencia según un desplazamiento de ¼ px; los mismos a mano, 2–3 px. La hipótesis es el
  registro de raster en bordes rectos finos, no la costura [POR CONFIRMAR].
- **Límite aceptado (v3.26.117):** la forma perfecta no se ve mientras se ajustan giro y tamaño; se elige libre y se hace
  perfecta al soltar. En el iPad no puede hacerse de otra forma: ver el punto de los punteros, más abajo.
- **iPad sin verificar según el changelog:** v3.26.111 a v3.26.116 se publicaron tras el OK en local, sin pasar por el iPad.
  La ronda de v3.26.117 probó allí el toque tras soltar; del resto no consta. En particular, si el temblor del Pencil al
  levantar saca la forma del ángulo enderezado (v3.26.112, sin imán) [POR CONFIRMAR en iPad].
- **Con Orgánico, las formas pequeñas no se reconocen** (Blob desde siempre, goma desde v3.37.0) [medido sobre trazos
  simulados]. Se reconoce el trazo ya ondulado, y la onda mide lo mismo sea cual sea el tamaño: por debajo de ~180 px de ancho
  no engancha nunca, a ~260 px la mitad de las veces y desde ~360 px siempre. Arreglo posible: reconocer sobre las muestras sin ondular. Va con
  la onda proporcional al tamaño que Moisés tiene pendiente de elegir.
- **Formas con la goma (v3.37.0), sin probar en el iPad:** el enganche y el toque al soltar con Pencil real.

---

## Carga, service worker y Lab — lo que quedó abierto tras la sesión del 25 nov 2026

Arreglado en v3.26.88–3.26.91 y Lab v23.11 (`docs/session-report-2026-11-25.md`, números en `tools/load-timing/README.md`). Queda:

- ~~**Las texturas de papel y grunge pesan 20 MB y se bajan en cada primera carga.**~~ Cerrada en v3.32.13: el papel es un WebP de 2,2 MB del mismo tamaño (antes 7,5) y el grunge (13,4 MB) se pide la primera vez que el proyecto tiene el efecto. **Probado y descartado:** el grunge a la mitad de resolución (3 MB); en vivo no se nota, pero en «Alta calidad» pierde el polvo fino.
- ~~El motor de Super Riso de la app compila sus programas en serie~~ — portado en v3.26.95 (Lab v23.11: compilar en paralelo, comprobar al usar). Medido en frío (`tools/load-timing/srstart.mjs --cold`): activar Super Riso 1,04 → 0,72 s. REFERENCE.md §14, trampa 11. **Queda:**
  - ~~**Fotocopia en frío tarda ~11–13 s en mostrar el efecto**~~ — acortado en v3.28.1 (rotulador ~5,6 s, B/N 0,3 s) y, en escritorio, escondido en v3.29.3 (rotulador precalentado: 0,16 s si se elige pasados ~15 s de abrir la app). Texto original: **Fotocopia en frío tarda ~11–13 s en mostrar el efecto** (escritorio, ANGLE/Direct3D). Desde v3.26.116 **ya no congela la página** (la vista sigue sin el efecto bajo la espera de lienzo; antes, 6,8–8,2 s bloqueada), pero el efecto aparece a los 10,6–12,7 s: el nuevo `FS_XCOLOR` compila en ~9 s (5,6 s el anterior). En las sesiones siguientes del mismo perfil, 0,17–0,23 s. Lo que lo acortaría es cambiar `FS_XCOLOR` para que el compilador de D3D no lo despliegue tanto (bucles), y eso es un cambio de shader: primero en el Lab, validado por Moisés, luego port 1:1. Esconderlo compilándolo al crear el motor se probó en v3.26.95 y se descartó (trampa 11). Sin medir en el iPad (Metal compila distinto) [POR CONFIRMAR].
  - **El Lab v23.11 podría tener la misma trampa de caché** con sus programas de Fotocopia y Stencil, que lanza al arrancar y no usa hasta que se cambia de técnica: no medido en el Lab [POR CONFIRMAR] (medir con `labstages.mjs` dos sesiones seguidas sobre el mismo perfil y cambiando a Fotocopia).
- **`__superRisoHash` no es determinista en Riso HQ×2** (`riso/forward-hq2`, `riso-fanzine/forward-hq2`, `tools/draw-stress/harness/markeredge.js`): con el MISMO código, dentro de la misma página, dan 2–3 hashes distintos que se alternan (v3.26.94 y v3.26.95 por igual, medido el 25 nov 2026, 19 pasadas). Los otros 16 casos, idénticos y estables. Hasta resolverlo, la comparación before/after de esos dos casos se hace por el conjunto de valores que aparecen en varias pasadas, no por una. Causa sin investigar (el render de exportación crea y destruye un contexto WebGL por fotograma).
  - **Causa medida el 6-dic-2026 (v3.27.6, sin arreglar): el motor persistente de exportación deriva en Direct3D 11 nativo con NVIDIA** [VERIFICADO el síntoma y dónde; POR CONFIRMAR el porqué]. Desde v3.26.116 la exportación reutiliza un motor (`exportEngine.ts`); ese motor, al repetir el MISMO render, cambia su propia salida: el mismo caso seis veces da, contra un motor nuevo, idéntico, 0,001 %, 1,7 %, 6,86 %, 6,86 % de canales; tras 15 estilos seguidos, 12–13 distintos (hasta 8,6 %, máx. 59/255). Solo Riso (los 34 controles de Stencil, Fotocopia y 2D salen idénticos) y solo en D3D11 nativo: en ANGLE OpenGL, D3D11 WARP, D3D11on12 y Vulkan, cero diferencias en la misma máquina. Lo verosímil es que el driver reoptimice shaders en segundo plano. **No es** el dibujo 2D de origen, ni un uniform sin fijar, ni la textura de origen o sus mipmaps, ni la ruta de subida, ni un `finish()` / `flush()` que falte, ni texturas enlazadas, ni la consulta de tiempo, ni la traducción de ANGLE, ni los shaders de v3.27.6 (pasa igual con los de v3.27.5). Consecuencias: una exportación de Riso no se repite bit a bit entre sesiones en Windows + NVIDIA (grano fino dentro de las masas de tinta: 0,5–3 % de canales, máx. 7–15 en lo normal) y `__superRisoHash` es inestable (8 de 18 huellas distintas entre dos sesiones de v3.27.5). **Para comparar dos versiones:** motor nuevo por render, o Chrome con `--use-angle=d3d11on12` (ahí la ruta real de exportación es determinista: 77/77). **Pendiente:** (1) decidir si importa — es visible solo comparando dos exportaciones píxel a píxel; veredicto visual de Moisés; (2) mirar primero en el Lab si su motor deriva igual al repetir renders; (3) si se arregla, toca la vida del motor de exportación (v3.26.116: se reutiliza para no recompilar) o habría que hallar qué estado del driver cambia. REFERENCE.md §14, «The persistent export engine drifts».
- **El Lab no es determinista en 5 de 26 estilos** (Riso «gallery», Fotocopia «photo», «munari», «lid»; Stencil «layers», «street»): dos pasadas de la MISMA versión dan hashes de lienzo distintos, también con `Math.random` sembrado (carrera del render por bloques). Por eso el cambio de compilación de v23.11 se demostró con 21/26 estilos idénticos y estables y los otros 5 variando igual en v23.10 y v23.11, no con «0 px» en los 26.
- **Ruido de los arneses de píxel:** `__pixcheck` caso `ex-light-HQ2-L5` da 1 px entre dos pasadas del mismo código (v3.26.87 contra sí mismo); `__cinemaHash` 1–207 px en los casos con FX (código nuevo contra sí mismo: 1–117 px). Los demás casos, 0 px estables.
- **Chunks de la app tras un deploy en una pestaña sin service worker** (primera visita, pestaña privada, recarga forzada): si un chunk perezoso (Super Riso, paper.js, mediabunny) se pide después de un deploy, su nombre viejo ya no existe en gh-pages. Se intentó reproducir con «Exportar › Super Riso» y NO falló; no se cambió nada. Si aparece: conservar los assets de la versión anterior en gh-pages (copia con poda en el CI) y, en la app, el evento `vite:preloadError` → aviso de recargar.
- **iPad sin medir.** Todo lo de esta sesión se midió en Chrome de escritorio. El WebKit de Playwright para Windows no reproduce Safari (sin H.264 ni Metal). La comprobación en el iPad es de Moisés (lista en el informe).
- **Cada versión renombra casi todos los chunks** (la cadena de versión está en el código compartido y los hashes caen en cascada): una actualización baja ~1,5 MB de JS aunque solo cambie un comentario. Aislar `APP_VERSION` en un chunk propio lo reduciría; no se hizo (cambia el reparto de chunks de la app).

---

## Guardar `.dior` no da feedback inmediato

**Estado:** documentado, sin arreglar. Causa raíz de un incidente real.

### El síntoma

2026-08-23: al guardar un proyecto aparecieron dos diálogos nativos de "Guardar
como" y se descargaron dos `.dior`. La sospecha inicial fue doble invocación del
handler.

No lo era. Los ficheros llevan `Date.now()` en el nombre
(`useSaveLoad.ts:42`) y los timestamps zanjaron la discusión:

```
proyecto-sin-titulo-1787492584678
proyecto-sin-titulo-1787492679644
                     diferencia: 94.966 ms ≈ 95 segundos
```

Minuto y medio. No fue doble clic ni autorrepetición de teclado: fueron **dos
acciones humanas deliberadas**. El usuario pulsó, la app pareció colgada,
esperó, y volvió a pulsar.

La investigación del camino de código salió entera limpia (bubbling, las dos
instancias de `useSaveLoad`, handlers de `DiActionButton` y `EnhancedTooltip`,
StrictMode, efectos). **No hay bug de doble invocación.**

### El mecanismo

Tres cosas se suman para producir una interfaz congelada y muda:

1. **El botón no se deshabilita.** `DiActionButton` acepta un prop `disabled`,
   pero `DocumentPill.tsx:49` no lo pasa. El botón queda pulsable e idéntico
   durante todo el guardado.
2. **`JSON.stringify` del documento completo es síncrono.**
   `useSaveLoad.ts:38` serializa `state.shapes` entero en el hilo principal. En
   un proyecto grande son cientos de milisegundos con la UI bloqueada — sin
   spinner, sin cursor de espera, sin nada.
3. **El toast de éxito llega al final.** `useSaveLoad.ts:46`, después de la
   serialización y del `link.click()`. Es la primera señal de que algo ocurrió,
   y llega cuando ya ha terminado.

Resultado: entre el clic y cualquier evidencia de que la app te oyó pueden
pasar varios segundos de congelación. La interfaz **invita** a volver a pulsar.

### Por qué no se arregla ahora

Un cooldown temporal en el handler se evaluó y se descartó: habría sido un
parche a un problema inexistente. Nada con una ventana razonable (~800 ms)
atrapa dos acciones separadas 95 segundos, y a cambio añadiría una regla nueva
al guardado.

La palanca real es feedback, no guards. Cuando se aborde, el orden natural es:

1. Pasar `disabled` al botón mientras el guardado está en curso — es lo más
   barato y ya elimina el "¿me ha oído?".
2. Señal inmediata al pulsar (spinner o toast de "guardando…"), antes de la
   serialización, no después.
3. Solo si sigue doliendo: sacar el `JSON.stringify` del hilo principal.

### Impacto en la analítica

`project_saved` no lleva flag `once` por diseño. Si en GA4 aparecen guardados
repetidos en ventanas cortas, la hipótesis principal **no es un bug de código**:
es esto. Ver `docs/analytics.md`.

---

## El punto de encuadre (POI) no sobrevivía a recargar — resuelto en v3.17.26

**Estado:** resuelto (esta entrada seguía diciendo «sin arreglar»; corregido en el barrido
documental de v3.17.61). Desde v3.17.26 (`a9a839a`) `pointOfInterest` se guarda en el `.dior`
(`useSaveLoad.ts`) y en el autosave (`useAutoSave.ts`), junto a `hiddenLayers`/`locked3DLayers`,
y NO entra en `HistorySnapshot`: deshacer no lo toca. `LOAD_PROJECT` lo valida y los `.dior`
anteriores, que no lo traen, abren sin punto de encuadre.

---

## STORYTELLING ignora el POI sin decirlo — resuelto en v3.17.28

**Estado:** resuelto en v3.17.28 (`c550fe1`, opción (a) de abajo): en STORYTELLING el POIPill se deshabilita con explicación — «Storytelling sigue su propio recorrido». Esta entrada seguía marcada como abierta; corregido en el barrido documental de v3.17.61. Lo que sigue es el diagnóstico original.
(`cinematicCamera.ts`).

Con cualquier otro preset, doblemente tocar el lienzo en CINEMA mueve la
cámara al punto tocado — verificado y corregido de fondo entre v3.17.17 y
v3.17.25 (ver REFERENCE.md §10, "CINEMA Framing (POI) — Invariants"). Con
`storytelling` el gesto no hace NADA visible: la cámara sigue el recorrido de
los waypoints (centroides de cada capa) y solo cae en `poiX`/`poiY` en el
caso degenerado de cero waypoints, que en la práctica no ocurre con contenido
real.

El síntoma para el usuario: el marcador del POI (`drawPoiMarker.ts`) SÍ
aparece —se fija igual que en cualquier otro preset, `SET_POINT_OF_INTEREST`
no distingue por `cinematicType`— pero la cámara no responde a él. Parece un
segundo bug de encuadre encima del ya arreglado.

**Pendiente:** decidir si `storytelling` debe (a) ignorar el doble click de
forma explícita —deshabilitando el gesto o el marcador en ese preset, para
que la ausencia de efecto no se lea como un fallo— o (b) incorporar el POI al
recorrido de alguna forma (p. ej. como parada extra). Es diseño del preset,
no un fix mecánico.

---

## POIPill decía "focus", y es encuadre — resuelto en v3.17.27

**Estado:** resuelto en v3.17.27 (`0b1f67b`): el pill dice «Double tap to frame» / «Doble toque para encuadrar». Esta entrada seguía marcada como abierta; corregido en el barrido documental de v3.17.61. El componente no se renombró. Lo que sigue es el diagnóstico original.

El pill de ayuda en CINEMA usa el texto "Double tap to focus" / su
equivalente en español, y el propio nombre del componente (`POIPill.tsx`) usa
"focus" en el código. Es justo la palabra que puede confundir esto con el
sistema de DoF (`postProcessing.focusDist`/`focusTargetLayer`), que es un
control completamente distinto —profundidad de campo en Z, no posición de
cámara en X/Y— y que efectivamente se llama "focus" en la UI de FX.

**Pendiente:** copy nuevo en EN y ES para el pill (y, si se quiere ir a fondo,
renombrar el componente). No se toca aquí porque es texto de producto en la
voz de Moisés, no una decisión técnica.

---

## El pinch simétrico no dispara el zoom — y si es rápido, DESHACE

**Estado:** preexistente, sin arreglar. Medido en v3.17.38; re-medido en v3.17.61 con un
hallazgo peor (abajo). Arreglo propuesto, pendiente de validación en iPad.

`handleTouchMove` (`canvas/touchHandlers.ts`, rama `e.touches.length === 2`; el umbral es
`hasTapMoved`, en `canvas/touchGestures.ts`) decide que un gesto de dos dedos se ha movido —y
enciende `isPinching`— SOLO si el **centro** de los dos toques se desplaza más de 10 px desde
`startCenter`. La separación entre los dedos, que es lo que define un pinch, solo se usa después
para el factor de escala. [Comprobado en el código de v3.26.117: sigue igual. Los handlers
salieron de `StrataCanvas.tsx` en v3.26.53–3.26.65.]

Medido con toques sintéticos (v3.17.61):

| Gesto | Resultado |
|---|---|
| Pinch simétrico lento (100 → 540 px en 700 ms, centro quieto) | nada: ni zoom ni undo |
| **Pinch simétrico rápido (el mismo en 200 ms)** | **sin zoom y ejecuta UNDO** |
| Pinch asimétrico (centro +30 px) | zoom 1 → 3 |
| Toque de dos dedos (control) | UNDO, correcto |

Lo del UNDO: como `tapMoved` nunca se pone a `true`, `handleTouchEnd` trata el
pinch como un **toque de dos dedos** y, si ha durado menos de 300 ms, despacha `UNDO`. Un pinch
rápido y simétrico borra la última acción del usuario sin que haya pedido deshacer nada, y es
intermitente por naturaleza (depende de lo simétrica que salga la mano).

**Arreglo propuesto (no implementado: es el gesto más usado en iPad):** en esa misma rama, que
el gesto cuente como movido —y encienda `isPinching` si `startDist >= 5`— cuando el centro se
mueva más de 10 px **o** la distancia entre los dedos cambie más de 10 px
(`|dist − startDist| > 10`). Arregla ambos síntomas a la vez, porque es el mismo `tapMoved`. Lo
que hay que validar en hardware: que un toque de dos dedos real (undo) no cambie la separación
más de 10 px al apoyar y levantar —si lo hiciera, el undo por toque se perdería— y que el zoom
no pegue un salto al engancharse (el factor ya incluye esos 10 px, igual que hoy en el camino
asimétrico).

---

## El dead-zone de 3px está calibrado para ratón

**Estado:** anotado, sin tocar. Calibración, no bug estructural.

`DRAG_DEAD_ZONE_PX = 3` (`canvas/moveGizmoInteraction.ts`). Apple usa ~10px de
slop para decidir que un toque es un tap y no un arrastre. Con el dedo, 3px se
cruzan casi siempre; con Pencil no.

Consecuencia: un tap con el dedo para **seleccionar** una capa puede cruzar el
umbral, escribir un `currentTransform` de 3px y —como
`isSignificantTransform` solo exige `>0.1`— commitear ese desplazamiento al
historial. Un empujón silencioso sobre la obra, más un paso de undo que el
usuario no pidió.

**Pendiente:** decidir el valor con la mano de Moisés en un iPad, no por
cálculo. Probablemente un umbral distinto por `pointerType` (dedo vs pen vs
ratón) en vez de un número único. Se aparcó a propósito durante el arreglo del
Move (v3.17.36-39) para no mezclar calibración con lo estructural.

---

## `activePointerIdRef` se borra con el pointerup de cualquier dedo — y ese pointerup cierra el gesto ajeno

**Estado: S2 (el trazo del lápiz), arreglado en la v3.58.1** (`canvas/penStroke.ts`, `canvas/lostPen.ts`),
también con el borrador y al mover capas. [VERIFICADO en Chromium y en la suite, `palm/*`]
**Sin ver en el iPad** [POR CONFIRMAR]: la palma apoyada antes que el Pencil, y que la lista de toques de
Safari deje de traer el lápiz (`touchType: 'stylus'`) cuando este se va sin avisar.
**Siguen abiertos:** S1 con el dedo o el ratón, y S3 (mover la vista en Plana, o con Espacio, con el lápiz).
Lo que sigue describe el código de antes de la v3.58.1.

`handlePointerUp` (`canvas/pointerMoveUpHandlers.ts`) no mira de qué puntero es el evento: libera
su captura, pone `activePointerIdRef.current = null` y sigue — confirma el trazo, el transform del
Move o el `MOVE_LAYER` del gesto en curso aunque ese `pointerup` sea de otro puntero. Y el canvas
también lo usa como `onPointerLeave`.

**Qué se sabe del iPad (v3.26.117).** [VERIFICADO en iPad, Safari y Chrome, con registro de
eventos en pantalla] **mientras el Pencil toca la pantalla, WebKit no entrega a la web ningún
toque de dedo** (ni `pointerdown` táctil ni `touchstart`). Eso hace improbable S1/S2 en el iPad
con el Pencil apoyado. Siguen sin confirmar: una palma o un dedo que ya estaba apoyado **antes**
de que bajara el Pencil (se midió un toque que llega con el Pencil puesto) [POR CONFIRMAR], y
otras plataformas con lápiz (Windows, Android) [POR CONFIRMAR].

Medido con eventos de puntero sintéticos (v3.17.61):

- **S1** — un puntero primario dibuja; un segundo, no primario, baja y sube a mitad de trazo:
  el ref queda en `null`, la captura del primero sigue viva (huérfana: `resetGestureState` ya no
  puede soltarla) **y el trazo del primero se confirma a medias** (9 puntos; el resto del
  movimiento se pierde).
- **S2** — un Apple Pencil dibuja; un toque de palma (primer toque, así que `isPrimary: true`)
  baja y sube: `handlePointerDown` (`canvas/pointerDownHandler.ts`) lo acepta —la guarda del lápiz
  existe en `handleTouchStart` (`canvas/touchHandlers.ts`) pero no en `pointerdown`—, sobrescribe
  `activePointerIdRef` con el id de la palma y **el trazo del lápiz se pierde entero** (0 shapes
  al levantar el lápiz).

Salvedad: eventos sintéticos. La medida de iPad de arriba (v3.26.117) acota el caso, pero antes
de dimensionar S2 hay que probar la palma apoyada antes que el Pencil.

- **S3 (Plana, leído en el código en v3.26.81, sin medir)** — un Pencil hace pan en la vista plana
  y la palma se apoya: su `pointerdown` no vuelve a sembrar el pan (fijado en la suite:
  `flat/pen/pan/palm-lands/pan-not-reseeded`), pero pisa `activePointerIdRef` como en S2, y la rama
  de pan de `handlePointerMove` y el cierre de `handlePointerUp` no miran el `pointerId`: un
  `pointermove` de la palma movería el pan con SUS coordenadas, y si la palma se levanta antes que
  el Pencil el pan termina. Misma salvedad de hardware que S2. [POR CONFIRMAR en iPad]

**Arreglo propuesto entonces (la v3.58.1 aplica los dos puntos, solo con el lápiz trabajando):**
1. `handlePointerUp`: si hay un puntero activo y `e.pointerId` no es él, soltar solo la captura
   de ESE puntero (si la tuviera) y salir, sin tocar el ref ni el gesto. Cubre S1 y la captura
   huérfana; `onPointerLeave` hereda la guarda.
2. `handlePointerDown`: con un trazo de lápiz en curso (`isDrawingRef` y
   `drawingPointerTypeRef === 'pen'`), ignorar los punteros `touch`, igual que ya hace
   `handleTouchStart`. Cubre S2.
Ambos cambian la decisión de un handler de puntero; la regla de CLAUDE.md pide decidirlo aparte y
validarlo con Pencil y palma reales.

---

## La celda "deseleccionada × dentro" decide en el press — resuelto (tocar para elegir capa, v3.44.0)

**Estado:** resuelto en la v3.44.0. Con una sola capa, la selección se decide al soltar o al empezar a arrastrar
(`canvas/layerTap.ts`): un pellizco no selecciona ni cambia de capa, y si el arrastre ya había cogido una, el segundo dedo la
devuelve. Con «Todas las capas» sigue la tabla de antes. Lo que sigue es la historia.

La tabla de decisión del Move (`handlePointerDown`) resuelve tres de sus cuatro
celdas de forma inmediata. La deselección se movió al `pointerup` en v3.17.39
—era la única decisión tipo tap que se resolvía en el press, y por eso el
primer dedo de un gesto de dos deseleccionaba— pero la **selección** sigue
ocurriendo en el press.

Consecuencia: un pinch cuyo primer dedo caiga encima de la capa la
**selecciona**. Es un cambio de estado que el usuario no pidió.

Se deja así a propósito: enseña el gizmo en vez de esconderlo (no deja el Move
aparentemente muerto, que era el síntoma grave), y aplazarlo al release
rompería el modelo Figma de seleccionar-y-arrastrar en un solo gesto que
v3.17.8 diseñó explícitamente —el gizmo no aparecería hasta soltar—.

**Pendiente:** mirarlo con datos de uso real. Si molesta, la salida no es
aplazar la selección sino no abrirla cuando el gesto resulte ser multitáctil,
que es lo que ya hace la Fase 3 con el arrastre.

---

## Mover una capa vacía creaba un paso de undo que no hacía nada — resuelto en v3.17.61

**Estado:** resuelto. `MOVE_LAYER` y `TRANSFORM_LAYER` devuelven el estado intacto si la capa no
tiene shapes: sin paso de historial, sin `isDirty`. La guarda está en el reducer, no en
`handlePointerUp`, así que cubre cualquier origen del despacho sin tocar el handler.

Medido con el fiber (v3.17.61): arrastre real del Move sobre una capa vacía → historial 1 → 1;
`TRANSFORM_LAYER` directo sobre la capa vacía → 1 → 1; capa con contenido → +1 paso y la capa se
mueve; capa con SOLO una goma (tiene shapes aunque `getLayerBoundingBox` devuelva null) → sigue
moviéndose y registrándose (+1). Antes (medido en v3.17.36): un arrastre en vacío = 1 paso nuevo
que no deshacía nada visible.

## El borrador no tiene control propio de grosor

**Estado:** aceptado por ahora, anotado al bajar el techo del pincel a 70
(v3.17.40).

`ToolOptionsPanel.tsx` — el único slider de grosor de la app— solo se renderiza
con `state.tool === 'brush'` (`if (state.tool !== 'brush') return null;`). El
eraser comparte la misma variable de estado
(`brushThickness: (isBrushTool || isEraserTool) ? state.currentBrushThickness :
undefined`, en la forma que se confirma, `canvas/commitStroke.ts`) pero no tiene forma de ajustarla mientras
está activo: hereda lo que quedó puesto la última vez que se usó el pincel, sin
ningún control visible que lo confirme ni lo contradiga.

Con el rango 1-100 esto ya era una limitación silenciosa. Con el techo bajado a
70 y la curva de v3.17.41 sigue siendo exactamente la misma limitación, solo
que ahora el borrador hereda además el techo más bajo — cambio correcto (es el
mismo control, no debería haber dos fuentes de verdad) pero que nadie decidió
mirando el borrador en concreto.

**Pendiente:** decidir si el borrador necesita su propio control visible, o si
compartir el ajuste del pincel sin más aviso es aceptable en la práctica.
Producto, no mecánica.

---

## Export SVG: límites conocidos tras la geometría real (v3.17.48 → v3.17.52)

**Estado:** el texto pasó a contornos en v3.17.52 (antes: sans-serif, sin negrita
ni saltos de línea, y con máscara si tenía goma encima). Lo que sigue abierto está
anotado abajo. Medir cualquier arreglo con `tools/svg-diff` (ver CLAUDE.md
«Verificación»).

### Palabras que no pueden pasar a contorno quedan como texto vivo

Una palabra cuyo contorno no coincide con lo que pinta Canvas, o con un carácter que
la fuente no tiene (Canvas lo pinta con una fuente del sistema: cirílico, emoji…),
sale como `<text>` con la familia de la app, y el export avisa con un toast del
número de caracteres. Solo se verá bien donde esa fuente esté instalada. Hoy caen
aquí, de las fuentes de la app, `ª` y `º` en Inknut Antiqua: fontkit no compone esos
glifos como el navegador (la forma difiere, no solo la posición) y no se ha
encontrado la causa. Si una goma alcanza una de esas palabras, esa palabra lleva
máscara. Las otras máscaras posibles son las de reserva de las booleanas: una operación que
falla, o una resta de goma que paper.js devuelve vacía dejando tinta (v3.17.59); ambas se
cuentan y avisan en un toast.

### Las formas que se cruzan consigo mismas salen con nodos rectos

paper.js pierde área con curvas muy autocruzadas, así que `svgGeometry.ts` las
aplana a polígono (tolerancia 0,25) antes de resolver. Se ven igual, pero en
Illustrator son cientos de nodos rectos en vez de curvas: peor para editar nodo a
nodo. Afecta sobre todo a gomas frotadas y a blobs en forma de lazo; las formas
simples conservan sus curvas.

Lo mismo le pasa al **texto que toca una goma o un drawInside**: se parte en un trozo
por glifo y cada glifo se aplana (tolerancia 0,1), porque muchas fuentes dibujan
letras como B o D con contornos solapados que paper.js no resuelve bien en curva. El
texto que no toca nada conserva sus curvas.

### Una goma en línea recta perfecta puede estropear al exportar la forma con hueco que cruza

[VERIFICADO en la v3.45.0 y en la rama `nodos-originales`, 25 dic 2026; ya pasaba.] La goma borra el lazo que se dibuja. Una pasada
exactamente recta no encierra nada y en el lienzo no borra, pero al exportar a SVG se resta igualmente ese lazo de área cero, y
paper.js puede devolver solo una parte de la forma: una O perdió su contorno exterior y salió como el disco de su hueco, sin aviso.
Solo se ha visto con el ratón movido por un programa en línea recta exacta; con medio punto de curvatura, 15 de 15 casos salen bien.
Salida probable: no restar una goma que no encierra área. Va aparte porque toca la resta de gomas.

### El texto se medía con copias divergentes del layout (gizmo, CINEMA, export)

**Estado:** resuelto. El gizmo se arregló en v3.17.53, el picking de CINEMA en v3.17.54
(`pickLayerAtPoint` usaba una estimación de 0,55 em por carácter: se quedaba hasta 117 px
corto en Inknut y se pasaba hasta 89 px en Bangers) y `svgText.textCorners` en v3.17.55
(dimensionado del lienzo SVG; salida idéntica al decimal). Todo lo que mide texto pasa
ya por `utils/textMetrics.ts`, salvo `runBounds`, que es una cota generosa a propósito.

`transformUtils.ts` (`getLayerBoundingBox`) tenía su propia versión del layout de texto.
El diagnóstico inicial fue «solo conoce tres fuentes y no aplica letterSpacing ni
rotación». Era cierto, pero **no era la causa principal**. Medido contra el render real
(tinta de `renderTextShape` frente a la caja), lo que dominaba era otra cosa: el canvas
temporal donde se escanea la tinta se dimensionaba solo con `shape.points` más 100 px de
padding, y un texto tiene un único punto (el ancla). Resultado: un canvas de 200×200 que
**recortaba el texto a ~100 px del ancla**, en cualquier fuente. Una capa con un título
largo tenía una caja de ~100 px de ancho con hasta 414 px de tinta fuera; el clic en la
mitad derecha del título contaba como «fuera de la caja» (deseleccionaba en vez de mover)
y el pivote de rotación, voltear y «Centrar capa» actuaban sobre el centro de esa caja
truncada. Las fuentes mal medidas y la rotación ignorada solo se veían en textos cortos y
centrados, los únicos que cabían en el canvas de 200×200.

Arreglo: `utils/textMetrics.ts` mide la tinta de cada línea con Canvas
(`actualBoundingBox*`) sobre el layout de `textLayout.ts`, y esa tinta —rotada alrededor
del ancla— entra en los límites gruesos que dimensionan el canvas. El texto se dibuja con
`layoutText` y su rotación. La caja sigue ajustada a la TINTA (una goma que corta el
texto la encoge) y alineada a ejes: un texto rotado tiene la caja del rectángulo que
envuelve su tinta inclinada, igual que un trazo. Consecuencia asumida: el pivote depende
de las letras, no del bloque tipográfico.

Lección de método: el síntoma «la caja no abraza Bangers o Inknut» apuntaba a la fuente y
no era la fuente. Medir contra el render antes de aceptar la causa que sugiere el síntoma.

### El texto no se deformaba con la capa (resuelto en v3.17.56)

`TRANSFORM_LAYER` excluía el texto del estiramiento: solo horneaba `fontSize × scale` y
`rotation + delta`, descartaba `scaleX/scaleY` y ni siquiera movía el ancla con ellos. En
una capa mixta los trazos se estiraban y el texto se quedaba clavado; un drawInside dentro de
un texto dejaba de encajar. Voltear tampoco espejaba el texto (negaba la rotación e
intercambiaba la alineación), con el mismo resultado para el drawInside.

Ahora el texto lleva una matriz 2×2 opcional (`textMatrix`, `utils/textTransform.ts`; export SVG desde v3.17.57): un
estiramiento de un texto rotado es una cizalla en su propio marco, y solo una 2×2 completa
se mantiene cerrada al componer transformaciones. Voltear espeja de verdad (decisión de
producto: voltear significa lo mismo para todo). Los ficheros antiguos no llevan matriz y se
leen por `rotation`: se abren idénticos, incluidos los textos volteados a la antigua.

Límite conocido: aplastar repetidamente hasta el clamp (0,01 por gesto) puede dejar un texto
sin píxeles visibles; entonces la capa no tiene caja de gizmo y solo se recupera con deshacer
(igual que un trazo aplastado a nada).

### Las asas laterales no se alcanzaban en cajas bajas (una línea de texto) — resuelto en v3.17.60

`hitTestGizmo` comprobaba las esquinas ANTES que los lados, con 40 px de radio: en una caja de
menos de ~80 px de alto el asa lateral quedaba dentro del radio de dos esquinas y el toque
siempre cogía la esquina (escala uniforme). Ahora gana el asa MÁS CERCANA dentro del radio.
Medido en rejillas de 200 901 puntos: cajas de 400×300 (rotada y sin rotar) idénticas al
comportamiento anterior; en cajas pequeñas solo cambian los puntos donde dos asas se solapan, y
siempre a favor de la más cercana. Título de una línea (caja de 45 px): el asa derecha estira.

### paper.js podía vaciar un glifo al restarle una goma, sin avisar (T23) — resuelto en v3.17.59

`subtract` de paper.js devolvía un path VACÍO sin lanzar error cuando la goma solo cruzaba el
glifo: la E de BODEGA (T23) desaparecía del SVG sin contarse ni avisar (1 629 px; sin espejar le
pasaba a la D). Medido con restas aleatorias: 2 de ~490 en glifos, 0 de ~8 200 en trazos (lisos,
tapered, aplanados por autocruce, pequeños a escala de glifo, ya cortados por otra goma).

Ahora (`svgGeometry.ts`, `eraseFrom`): resultado vacío con algún vértice de la pieza fuera de la
goma = fallo → un reintento con pieza y goma giradas 0,05° (arregla T23: 2 px) → si sigue vacío,
la pieza lleva máscara y se cuenta; los fallos de geometría ya salen en un toast, antes solo en
consola. Vale para trazos y glifos.

Lo que NO funcionó como reintento: desplazar ambas piezas (el fallo sigue a la geometría, no a la
posición), aplanar la goma, cambiar la tolerancia de aplanado del glifo, restar la curva original
sin aplanar (sale una parte, mal). Y lo que NO sirve como detector: la identidad de áreas de
paper.js, que cuenta doble los contornos solapados de un glifo (E de Cinzel: 2 025 u² frente a
1 913 rasterizados).

Sin cubrir: la misma clase de fallo en la `intersect` de drawInside (una forma interior que
desapareciera). No se ha medido.

### El MP4 de animación en DRAW graba el canvas vivo — resuelto salvo el marcador del POI

`exportAsMP4` graba `canvas.captureStream()` del canvas VIVO (GIF, PNG-secuencia y PNG HQ
re-renderizan con `skipCinematicOverlays` y no tienen el problema). Todo lo que el RAF pinta
en ese canvas durante la grabación entra en el vídeo.

**Resuelto:** gizmo del Move y eje de simetría (v3.17.63), guía de composición (v3.17.62) y
onion skin (v3.17.65) se omiten con `!isExporting` (`REQUEST_EXPORT` → `FINISH_EXPORT`, que se
despacha en `recorder.onstop`). Medido con el MediaRecorder real y frames decodificados:
- gizmo y eje: antes, 1 001 y 91 trazos dentro de la grabación y el gizmo en 3 de 6 frames;
  después, 0 y 0.
- onion skin: antes, 11 lecturas de fantasma (capa anterior ~82 de oscurecimiento, siguiente
  ~44, con la activa a ~205) en los 8 frames decodificados; después, 0. Los exports por
  re-render (GIF, PNG-secuencia, HQ) salen bit a bit idénticos y el onion skin vuelve en
  pantalla tras `FINISH_EXPORT`.

**Alcance del PNG:** en DRAW la UI no ofrece PNG. `ExportPill.tsx` solo llama a
`handleCapture` (el único que despacha `REQUEST_EXPORT 'png'` y llama a `setNextPNGQuality`)
dentro del bloque `{isCinematic && (`; el bloque `{!isCinematic && (` ofrece SVG/SVGZ y, con
animación, vídeo, GIF y PNG-secuencia, y `useExportFlow` (atajos incluidos) solo despacha
`svg`/`svgz`. El reducer no mira el modo: en DRAW solo se llega a `exportAsPNG` despachando
`REQUEST_EXPORT 'png'` por script. Por eso la guía de composición (solo DRAW) no puede salir en
un PNG «device» desde la UI, aunque por script sí (se midió así, con la puerta de v3.17.62 ya
puesta: la puerta no protege ese camino por la razón de abajo).

### El marcador del POI entra en el PNG «device» y en el MP4 estático de CINEMA

**Estado:** documentado y medido, sin arreglar. Decisión de no hacerlo aún: el arreglo completo
toca el efecto de exportación de `StrataCanvas.tsx`.

`drawPoiMarker` (anillo morado `#9a0ff9` con halo blanco) se pinta en el canvas vivo cuando
`isCinematic && poi && poiMarkerSetAtRef > 0`, 1,8 s a opacidad plena y 1,2 s de desvanecido tras
fijar el punto. El PNG «device» y el MP4 estático de CINEMA salen de ese canvas.

Medido en exportaciones reales (v3.17.63, escena vacía para que lo único morado sea el
marcador; píxeles con azul − verde > 60):
- **PNG «device» a los 300 ms de fijar el POI: 168 px morados.** Control a +4 s: 0.
- **MP4 estático de 6 s, frames decodificados:** 169, 172, 173, 168 px morados en t = 0,05 /
  0,4 / 0,9 / 1,4 s; 123 en 1,9 s (desvaneciendo); 0 desde 2,4 s. Durante la grabación se
  dibujaron 162 trazos del marcador, todos con `isExporting = true`.

**Por qué la puerta `!isExporting` sola no basta.** `isExporting` ya es `true` mientras se
pinta (los 162 trazos), pero el PNG «device» captura de forma SÍNCRONA el bitmap ya pintado, en
el mismo efecto que recibe `REQUEST_EXPORT` (`src = canvas` → `toBlob`), antes de que se pinte
un solo frame con `isExporting = true`. El MP4 estático arranca `recorder.start()` en ese mismo
efecto, sin pausa (el de animación sí espera 80 ms), así que su primer frame también puede ser
el anterior. Es el mismo mecanismo con el que la guía salió en un PNG «device» pese a la puerta
de v3.17.62.

**Arreglo general identificado (no hecho):**
1. Puerta `!isExporting` en `drawPoiMarker` (`renderPipeline.ts`, el `if (isCinematic && poi &&
   …)`), una línea.
2. Esperar ~2 frames con `isExporting = true` antes de capturar, en `exportAsPNG` «device» y en
   `exportAsMP4` estático, para que lo capturado sea un frame ya pintado con la puerta puesta.
   Va en el efecto de exportación de `StrataCanvas.tsx` (~10 líneas): no es el RAF ni
   `buildRenderContext`, pero cambia el momento en que empieza una exportación.
La alternativa, que el PNG «device» re-renderice como el HQ, cambia un comportamiento legado a
propósito: decisión de producto.

**Por qué no es urgente:** la ventana es de ≤ 3 s tras fijar el punto, y llegar a exportar desde
ahí exige varios toques. El mismo arreglo cubriría la guía en el PNG «device» por script, que
la UI no permite en DRAW.

### Rendimiento en iPad: sin probar

En escritorio (build de producción), la escena de ejemplo (2 369 formas, 798
drawInside) exporta en ~1,5 s aislada y ~5 s dentro de la app con el lienzo
pintando; una escena con texto exporta en ~0,1 s (fontkit + fuentes en frío). En
iPad no se ha medido; será más lento. El export cede el hilo cada ~30 ms, así que
no debería congelar la UI, pero puede tardar.

---

## Super Riso (v3.18.0): deuda abierta

**Estado:** documentado, sin programar. Todo verificado en el código o medido; nada supuesto
salvo lo marcado [POR CONFIRMAR]. Diseño y cifras: `docs/super-riso.md`.

### El grano usa `Math.random` por frame: las exportaciones con grano no salen idénticas — resuelto en v3.28.5

**v3.28.5 (decisión de Moisés A):** el ruido del grano tiene semilla fija y su desplazamiento sale del número de fotograma
en las exportaciones (también el grunge y las partículas; la textura de tinta, semilla 1 como el Lab): dos exportaciones
del mismo dibujo dan el mismo archivo, con el grano encendido. En vivo el grano sigue animándose con `Math.random`.
**Abierto:** el residuo de «Alta calidad» ×2 del lienzo 2D acelerado de Chrome (REFERENCE §14). Texto original:


`applyGrain` (previo a Super Riso) regenera el ruido con `Math.random` en cada frame y al
redimensionar. Super Riso en sí es determinista (semilla = tick de reimpresión o índice de
frame de la exportación; dos GIF con el grano apagado salen idénticos al byte), pero con el
grano encendido dos exportaciones del mismo proyecto difieren y la identidad byte a byte no es
comprobable. Para probar determinismo: apagar el grano. Arreglarlo exigiría sembrar el grano
desde `exportFrame` (toca el timing del render: GO).

### Grupos plegables en el FXPanel

El plan (§6.1) proponía cabeceras de grupo plegables en TODO el FXPanel (Textura, Lente,
Atmósfera y Super Riso), con el estado en `localStorage`. No se hizo: solo se pliega el panel
entero a píldora, y la subsección «Ajustes de impresión» de Super Riso. Con los 12 FX activos el
panel ya hacía scroll a 1920×1080; con el cuarto grupo desplegado hace más. Pendiente.

### `applySuperRiso.ts` está a 388 de 400 líneas (395 hasta v3.27.3)

Cualquier adición exige partirlo antes (regla dorada 2). El corte natural: el camino síncrono y
el de retención/refinado a módulos propios; las rutas de depuración (`srpipe`, `srhold`,
`srbitmap`, `sroff`) son las candidatas a salir primero si algún día se retiran.

### El refinado en reposo puede mantener un frame viejo

En el nivel *preview*, con la imagen quieta ≥ 300 ms se refina un frame a calidad completa y se
retiene hasta que algo se mueva. «Algo se mueve» se decide con el movimiento de cámara y con la
identidad de las formas / el estado: si la imagen cambia SIN cambiar el estado ni la cámara,
el frame retenido no se invalida y se sigue viendo el viejo. No se ha visto en uso; no se ha
forzado el caso. [POR CONFIRMAR en iPad.]

### El aviso de vista previa y «Calidad completa siempre» no se han validado en iPad real

La lógica (nivel medido, `isSuperRisoPreviewDevice`, aviso, chip) se verificó en escritorio
forzando el nivel con `?srdebug=1&srlevel=preview`. En un iPad real no se ha visto: ni que el
nivel se detecte como *preview* en el umbral esperado (12 ms), ni cómo se ve el aviso a 196 px
de ancho, ni cómo se siente `fullQuality` (calidad completa a 12 fps). Solo se puede probar
tras el push.

---

## Fotocopia v2 (v3.26.97–3.26.101, Lab v23.14–v23.16): lo que quedó abierto el 25 nov 2026

**PROYECTO EN PAUSA (Moisés, 25 nov 2026).** Para retomarlo: **[`docs/RETOMAR-fotocopia.md`](RETOMAR-fotocopia.md)**.

### Valoración de Moisés al pausar (25 nov 2026)

- **El efecto en conjunto todavía no le convence.**
- **El dentado del rotulador le sigue pareciendo horrible.** Donde peor lo ve: en **Diorame con Descuido alto** y en el **Lab con
  «Zonas que se colorean» alto**.
- **Tóner:** en **B/N prefiere el de la v23.16**; **con color a mano, el «tóner seco» (V1)**. Eso es lo que publica el Lab v23.17.
- **Las texturas que le gustan nacen donde un color cae justo en el umbral de la Oscuridad.** Idea futura (sin diseñar): un
  control que acerque los colores del dibujo a ese umbral.

### Lo que quedó abierto

**Estado:** fases 0.5, 1, 2, 3 y 3p hechas; el tóner seco de Lab v23.17 y el rotulador de v23.18 están en Diorame desde
v3.26.104, y Fotocopia va con los shaders del Lab v23.32 desde v3.26.116. Plan, números y decisiones en
`docs/fotocopia-v2-proposal.md`; relato de la sesión en `docs/session-report-2026-11-25-fotocopia-v2.md`. Lo de abajo NO está
hecho (las cifras de G2 y G4 son del 25 nov: no se han vuelto a medir).

- **iPad sin medir** [POR CONFIRMAR]. El tóner nuevo lee mucha más textura: `XGEN` 15 lecturas por generación (antes 2) y `XLUM`
  hasta 53 más. En escritorio no se nota (1,3 ms de GPU de motor a 1366×1024). En iPad puede empujar Fotocopia al modo ligero o
  ir a tirones. Si pasa: reducir el aplanado de la textura a 5×5 en el nivel *preview*, o saltarlo en movimiento.
  **Visto por Moisés (9 dic 2026, iPad, v3.29.3):** en una escena compleja, con movimiento de cámara activado, Fotocopia va a golpes,
  no fluida; ya pasaba antes de v3.29.3. **Causa medida en escritorio y arreglada en v3.29.4:** los mapas de CPU de Fotocopia
  (`xeroxMaps.ts`) bloqueaban el hilo principal 65–117 ms unas 3 veces por segundo en movimiento (335–349 ms con la CPU ×4); ahora
  se calculan en un worker, idénticos byte a byte: 0 frames de más de 50 ms en escritorio (antes 11–14). [VERIFICADO escritorio;
  **iPad Pro M2, 9 dic 2026, escena compleja de Moisés en Cine con cámara, 1366×886, nivel preview, overlay de `?srdebug=1`, una
  captura por caso:** worker → 33,5 fps, frame p95 36 ms, **0/240 frames de más de 50 ms**; camino de antes (`srmapsync=1`) → 24,2 fps,
  p95 75 ms, 58/240. Mapas: 70 ms en el worker; antes 79–83 ms en el hilo principal. «A simple vista la mejora es notable» (Moisés).]
  **Lo que queda en el iPad:** (1) el hilo principal aún paga 33–39 ms por refresco (≈3/s) solo en leer la copia pequeña
  (`getImageData`: en Safari espera a la GPU) — **pasado al worker en v3.29.5** con `createImageBitmap` (escritorio: 7–8 → 0–1 ms;
  iPad sin medir: Moisés no tiene tiempo para más pruebas, confirmará a ojo cuando pueda); (2) la base va a
  ~33 fps (frame p50 32 ms), no a 60: sin medir cuánto es Super Riso y cuánto la escena; (3) el efecto se reimprime ≤ 12 veces/s
  en movimiento (nivel ligero, diseño). **Lo que puede quedar en el iPad:**
  el nivel ligero imprime el efecto a 12 fotogramas por segundo como mucho en movimiento (diseño de v3.20.14, «Modo ligero»): eso
  se ve a golpes por definición, aunque no haya bloqueos. Subirlo cambia el coste en GPU y es decisión de Moisés con datos del iPad.
- **Stencil puede tener el damero de la textura de tinta** — causa quitada en v3.29.6. La textura de tinta era ruido binario por
  píxel ampliado nearest (bloques de S×S px en HQ y en el Lab); ahora es ruido de valor orgánico generado a resolución física.
  El Lab lo recibe con `dior-render.js` en cuanto se despliega. Stencil y Fotocopia sobre el original nuevo, sin mirar a ojo.
- **Guardias G1–G4 en Diorame: sin hacer.** Existen en el Lab (`lab\tools\measure\guards\`). En la app solo corren
  `__superRisoHash` y `__markerEdgeCheck`. Falta la hoja sintética como `.dior` o dibujada por puntero.
- **Las huellas `…-hq2` de `__superRisoHash` no son estables** [VERIFICADO]: `riso/forward-hq2` y `riso-fanzine/forward-hq2`
  alternan entre dos valores en pasadas idénticas del mismo código. Las de ×1 sí son estables. Causa sin aislar. Hasta arreglarlo,
  una diferencia SOLO en un caso `-hq2` de Riso no prueba nada; repetir tres veces.
- **La exportación del Lab tampoco es del todo determinista** [VERIFICADO]: una de cada ~14 exportaciones da otra huella entre dos
  pasadas idénticas, ya en v23.13. Por eso `export-hash.mjs` compara conjuntos de pasadas. Causa sin aislar (motor o GPU).
- **En el Lab el deslizador «Tamaño de trama» no gobierna el grano de Fotocopia** (va fijo en 0,06 mm; en Diorame sí lo gobierna
  desde v3.19.2). Diferencia heredada, no decidida: o se iguala el Lab a Diorame o se documenta como intencionada.
- ~~**En Diorame el grano del tóner está limitado por el píxel de simulación**~~ **Resuelto en v3.26.105** [VERIFICADO en escritorio]:
  el límite era la resolución de proceso, no el deslizador (bajar su mínimo daba un render idéntico byte a byte; el tramo 0–0,28
  no hacía nada). Fotocopia se simula ahora a lienzo × DPR (tope 4096; 2048 en tabletas) y se reduce al lienzo: la mota mínima
  pasa de 1,65 a 1,1 px de pantalla a DPR 1,5 (el A3 del Lab). Elegida por Moisés con tablero V0/V1/V2. Quedan abiertos:
  - **iPad sin medir** [POR CONFIRMAR]: 1,5× píxeles (también en el modo ligero) y ~224 MB de GPU por motor (100 antes). Si no
    cabe, la palanca es un tope menor en los dispositivos *preview*.
  - ~~Las exportaciones ×1 dependen del DPR del equipo~~ **Cerrado en v3.26.106** (decisión de Moisés): las exportaciones que
    re-renderizan (PNG de Plana, DRAW y Formato, GIF, secuencia PNG) usan un DPR 2 fijo; misma huella a DPR 1, 1,5 y 2
    [VERIFICADO]. Mismos topes que la vista: en tabletas, 2048 px (una exportación de iPad de un lienzo > 1024 px difiere de la
    de escritorio). El PNG «Vista» de CINEMA no re-renderiza: es el lienzo vivo ampliado a px de dispositivo, y sigue a la
    pantalla como siempre. En pantallas con DPR ≠ 2 la exportación sale algo más fina que la vista (a DPR 1,5 apenas; a DPR 1,
    claramente).
  - ~~G1 no existe en la app~~ **Cerrado en v3.26.106**: `tools/draw-stress/harness/g1toner.js` (`__g1Check`), sobre el lienzo
    visible. v3.26.104 falla (13,8–14,0 %); v3.26.106 pasa a DPR 1,5 (6,3–6,5 %) y 2 (5,1–5,4 %). G2, G2 interno, G3 y G4
    siguen solo en el Lab.
  - ~~G1 falla a DPR 1~~ **Cerrado en v3.26.107** (decisión de Moisés): en escritorio la vista en vivo se simula a
    `max(1,5, DPR)`; G1 a DPR 1 pasa de 13,8–14,1 % a 6,3–6,5 % [VERIFICADO]. Coste medido a DPR 1 (1366×1024, escritorio):
    GPU del motor 2,14 → 4,42 ms, 100 → 224 MB. Tabletas, móviles y ≤ 4 GB sin cambios; exportaciones idénticas a v3.26.106.
    En una pantalla DPR 1 la exportación (×2) sigue saliendo algo más fina que la vista (×1,5).
  - El tramo muerto del deslizador baja a 0–0,08 (lienzo de 1366 a DPR 1,5); no se ha remapeado.
- **Fase 4 (rotulador por tabla de trazos, `FS_XCOLOR` en dos programas) y fase 5 (geometría): sin empezar.** G2 (7,3 muros por
  100 mm, límite 0,7) y G4 (5,8 s de compilación en frío, límite 1,2 s) siguen fallando a propósito. El fundido de aerógrafo de las
  zonas sin pintar del rotulador (decisión D6) va en la fase 4.
- **`lab\research` (1,6 MB de anatomías) sigue sin control de versiones**; `lab\tools` y `lab\web` sí lo tienen.
- **La lista `KNOWN` de `markeredge.js`** conserva tres «fallos conocidos» que ya no se dan (pasa 6/6 desde v3.26.100; en
  v3.26.116 la guardia se recalibró: gama vieja y bordes con Descuido 0). Se deja a propósito como red; se puede limpiar cuando
  otra guardia sustituya a esta.

## Super Riso · Fotocopia y Stencil (v3.19.0–3.20.1): pendientes y decisiones abiertas

**Estado:** registradas en la auditoría de v3.20.1, sin programar. Detalle técnico: REFERENCE.md §14.

### Stencil «Banksy» en modo oscuro con niebla atmosférica: sale casi negro

En modo oscuro la niebla tiñe el propio dibujo hacia el fondo oscuro, y los umbrales de Otsu se miden sobre
esos píxeles (la exclusión del color de fondo de v3.20.1 no los caza: son una mezcla). En la escena de ejemplo
«Banksy en cartón» queda en .3125 con niebla y .4375 sin ella. **Decisión de Moisés (v3.20.1): aceptado**; se
ajusta con Oscuridad, con Multicapa o apagando la niebla. Opción futura: medir los umbrales con la niebla apagada.

### El spray de Stencil sale algo más blando que en el Lab

El escáner de Fotocopia y Stencil sigue la Resolución compartida (`lerp(1, .65, r)` px de suavizado) en vez de
los valores fijos del Lab. Decisión de v3.19.2 (misma traducción que Riso); revisable si Moisés lo quiere más
duro.

### Goteras, salpicaduras y puentes de Stencil no aparecen en vivo con un preset de cámara activo

Por diseño se apagan mientras la cámara se mueve (flotarían desencajados del dibujo) y los mapas se calculan
con la cámara en reposo (≥ 200 ms; solo cuenta la cámara). Con un preset en marcha nunca hay reposo; las
exportaciones siempre los calculan. La nube se mantiene con el último mapa.

### Papel de origen distinto al del Lab

Fotocopia y Stencil usan el fondo del lienzo (blanco en oscuro) como papel de origen; el Lab toma el claro
dominante del dibujo. Con las mismas entradas coinciden; con las automáticas los umbrales y las zonas pueden
diferir. Los rotuladores salen de los colores de la escena, no de un k-means de la imagen.

### Los poros de la pared de Stencil (Lab v23.42, L-4-soporte) NO están portados: el motor en vivo sube un 63 % en GPU

**Estado:** abierto (7 dic 2026, v3.28.2). En el Lab, `FS_SPRAY` promedia 3×3 muestras de `pores1` por píxel para que los
poros de la pared existan a cualquier resolución (`pore = pores(mm,t) * .61`); en Diorame sigue el texto anterior
(`pores(mm,t) * smoothstep(1.5, 3., .2*uPxMm)`), con el que los poros valen 0 en vivo (≈ 7,3 px/mm a 1920×1080) y la
«Textura del soporte» de la pared solo mueve manchas y grano. `portsync` lo lleva anotado en `ESPERADO` (`FS_SPRAY`).

- **Medido** [VERIFICADO, escritorio]: Cine, escena de ejemplo, Stencil «Retrato en muro» (pared gris, textura 75 %), por la UI
  con `?srdebug=1`; v3.28.1 (`:3001`) y el árbol con el port (`:3000`) en la MISMA sesión de Chrome, alternados, 6 rondas de 6 s
  (360 frames cada una), 1920×1080 a DPR 1,5 (simulación 1744×980), RTX 5070 Ti, ANGLE / Direct3D 11. **GPU del motor por
  frame: 0,60 → 0,98 ms (mínimo y mediana; ×1,63)**; p95 0,61 → 0,99–1,47 ms. fps 60,0 en los dos (el `rAF` va a 60 y sobran
  ~15 ms de frame: en este equipo los fps no pueden bajar por esto); CPU de Super Riso 0,1 ms en los dos.
- **Por qué no se portó:** la condición del encargo era «si el render en vivo sube más de un 10 %, no se porta». En esta gráfica
  son 0,4 ms; en un iPad, donde el motor de Stencil es lo que llena el frame, el mismo ×1,6 sobre la pasada de spray no está
  medido [POR CONFIRMAR] y es justo donde duele (CLAUDE.md, filtro 4 de FX).
- **Lo que NO es la causa:** no son las capas (una sola capa en la medida) ni la CPU (0,1 ms): son las 9 lecturas de `pores1`
  por píxel, que solo se ejecutan con soporte de tipo pared (`uSup == 1`); papel, cartón, lienzo y madera no cambian.
- **Opciones, sin decidir:** (a) portarlo solo en exportaciones (las de Diorame van a DPR 2: hoy sus poros salen con fuerza
  .1–.3 según el tamaño) con el patrón `if (uniform) { nuevo } else { texto exacto anterior }`, que deja de ser 1:1 con el Lab;
  (b) portarlo entero tras medir en iPad; (c) pedir al Lab una versión más barata (menos muestras cuando el poro ya ocupa más de
  un píxel). Mientras tanto, la pared de Diorame y la del Lab NO coinciden: el Lab enseña poros en la vista y Diorame no.

### La acuarela de Fotocopia por debajo del 35 % de «Descuido» (Lab v23.43) cuesta un 41 % más de GPU en vivo

**Reducido en v3.29.8 (Lab v23.45, 9 dic 2026, GO de Moisés): la misma imagen con +6 % en vez de +22 %.** [VERIFICADO, escritorio,
RTX 5070 Ti, misma escena y tamaño que abajo, consultas de tiempo por pasada, A/B alternado 6 rondas.] Casi todo el sobrecoste era
XCOLOR: `waterF` leía el campo 23 veces por tinta y píxel también donde la aguada no cubre. Ahora calcula `cov` primero y devuelve 0
si vale 0 (ese píxel ya se multiplicaba por `cov`: exacto). Motor 5,84 → 5,08 ms por frame (XCOLOR 3,29 → 2,55 ms); la misma escena
por `water()` da 4,80 ms en esta medición. Proxy de GPU lenta (D3D11 WARP, por software): XCOLOR −29 %. Identidad píxel a píxel:
máx. 2/255 en ≤ 0,005 % de los píxeles, igual que la base contra sí misma. **Lo que queda (+0,28 ms) es XEDGE y su desenfoque a
resolución completa: inherente al efecto (es el borde sin escalones), se acepta.** Leer una sola textura por `mkW` no ayuda
(−0,03 ms). **[POR CONFIRMAR]:** iPad real; si allí atascara, sigue en pie la salida de abajo (nivel *preview* con `water()`).
Detalle: REFERENCE.md, changelog 3.29.8.

**Estado anterior:** abierto, sin bloqueo (7 dic 2026, v3.28.6). Portado 1:1: con «Descuido» < 35 % la acuarela pasa también por XEDGE y su
desenfoque a resolución completa, y `waterF` lee el campo dos veces más por muestra (`mkW` = máscara a ¼ + campo completo).

- **Medido** [VERIFICADO, escritorio]: Cine, escena de ejemplo, «Acuarela sobre copia» con «Descuido» 0 %; v3.28.5 (`:3001`) y el
  árbol con el port (`:3000`), Chrome headless con perfil desechable, alternados, 6 rondas de 6 s, 1920×1080 a DPR 1,5, RTX 5070 Ti,
  ANGLE / Direct3D 11. **fps 54,6 de mediana en las dos** (mín. 53,0 / 52,0; frame p50 16,6 ms): sin caída. **GPU del motor por
  frame: 4,15 → 5,84 ms (mínimo) / 4,16 → 5,90 ms (mediana), +41 %.** Del 35 % arriba (y en la acuarela de fábrica, 40 %) nada
  cambia: huellas idénticas a v3.28.5.
- **Por qué se publicó:** el criterio del encargo era el fps en Cine, y no cae. En esta gráfica sobran ~10 ms de frame.
- **[POR CONFIRMAR]:** iPad. Allí el motor de Fotocopia es lo que llena el frame (CLAUDE.md, filtro 4 de FX); si la acuarela a
  «Descuido» bajo atasca, la opción natural es que el nivel *preview* use `water()` (sin XEDGE) solo en vivo.

### Sin medir en iPad real

Ni Fotocopia ni Stencil se han medido en iPad (usan el nivel y el aviso de Riso; sin variantes con pérdida, el
nivel *preview* solo baja la resolución). Stencil genera el campo de spray (~150 ms) la primera vez que se
activa. (Desde v3.26.116 hay un solo motor de exportación para toda la sesión: ya no recompila en cada exportación. Lo que
queda, en «Exportar desde Cine justo al aparecer el efecto», arriba.)

### Restos del dibujo del rotulador y sin ajuste fino

Los escalones en los extremos de los trazos de rotulador eran del modelo (corte a escuadra de cada pasada donde su
eje cruzaba el contorno) y se arreglaron en el Lab v22 → Diorame v3.22.0 (final por píxel, §14). El mínimo de
1,5 texels de v3.20.1 se mantiene. Ninguna técnica tiene sliders de
ajuste fino: los valores salen de `xBase()` / `sBase()` y de los `fine` de los estilos.

**Almenas del Rotulador — reescrito; almenas sin veredicto actual [POR CONFIRMAR]; sin guardia en la app que las mida.** El
rotulador cambió en v3.26.104 (Lab v23.18) y en v3.26.116 (Lab v23.31), después de aparcarse el problema el 24 nov 2026.
Historia, por qué fallaron las guardias, cómo reproducirlo y la regla para otro intento: `docs/known-issues/marker-edges.md`.

---

## Export HQ ×2: texturas y amplitudes en píxeles fijos (v3.20.4)

**Estado: RESUELTO en v3.20.4 (grano, Riso antiguo) y v3.20.8 (patrón de grano de la tinta, Stop Motion).** Se conserva el texto original como historial. Registrado al arreglar el grano (v3.20.4), sin programar. En el export HQ de CINEMA (`renderScale` = 2) lo que está
en píxeles de dispositivo y no se multiplica por S sale a la mitad de tamaño relativo.

- **Patrón de grano de la tinta** (`shapePattern`, `createNoise(256, 256, 15, 1, .3)` en `renderPipeline.ts`, relleno `source-atop` por capa):
  celdas de 1 px físico, también en el HQ de DRAW. Mismo defecto y mismo arreglo que el grano (celda ×S); cambia el aspecto de todo HQ,
  incluido DRAW, por eso no se tocó sin decisión de Moisés.
- **Stop Motion** (`renderLayerBody.ts`, amplitud 2/4/8 px sumada a puntos ya proyectados): a 2× el temblor es la mitad de grande.
- **Verificar por si acaso:** Pixel Art ya escala (3.9.4); Glow y DoF ya escalan; Grunge medido (escala); Riso antiguo corregido en 3.20.4.

---

## Persistencia: ajustes que se guardan pero no marcan `isDirty` (v3.20.5)

**Estado: RESUELTO en v3.20.7** (todas las acciones de la lista marcan `isDirty`; la animación de CINEMA nunca). Se conserva el texto original como historial. Registrado al arreglar la persistencia de FX (v3.20.5), sin programar. El autoguardado solo escribe con `isDirty`, y estas
acciones cambian campos que el `.dior` y el autoguardado SÍ guardan, pero no lo marcan: `SET_CINEMATIC_TYPE`, `SET_CINEMATIC_SPEED`,
`TOGGLE_HANDHELD`, `SET_HANDHELD_INTENSITY`, `SET_FOCAL_LENGTH`, `SET_VIEW_ZOOM_OFFSET`, `SET_LAYER_SPACING_FACTOR`,
`SET_POINT_OF_INTEREST` / `CLEAR_POINT_OF_INTEREST`, `TOGGLE_LAYER_VISIBILITY` y `SET_PROJECT_NAME`. Si solo se toca uno de ellos y se
recarga, el cambio se pierde (y `beforeunload` no avisa). Mismo arreglo que el modo oscuro (`isDirty: true`); no se hizo porque queda
fuera del alcance de FX y cada acción necesita decidir si entra en el historial.

---

## Serie 3.20.2–3.20.8 (cierre): pendientes que siguen abiertos

**Estado:** registrados al cerrar la serie de F0 de «FX en DRAW» (`docs/fx-in-draw.md`).

### Entrar en CINEMA por primera vez en la sesión pisa los valores de cámara del proyecto abierto

**Estado: RESUELTO en v3.20.9; refinado en v3.20.10 y cerrado del todo en v3.20.11.** 3.20.9: un proyecto abierto desde `.dior` o autoguardado conserva su vista y uno nuevo recibe los valores por defecto (señal booleana `cinemaViewInitialized`, «todo o nada»). 3.20.10: los valores por defecto rellenan huecos **campo a campo** (`cinemaViewSet`, uno por `focalLength`, `viewZoomOffset`, `layerSpacingFactor`, `cinematicType`), porque el «todo o nada» seguía pisando el preset *yoyo* de la escena de ejemplo (guarda el preset pero no focal, zoom ni separación). 3.20.11: los huecos se rellenan en `LOAD_PROJECT` con `CINEMA_VIEW_DEFAULTS` (antes caía a `state.*` y un fichero antiguo guardado sin pasar por CINEMA heredaba la cámara del proyecto anterior), `cinemaViewSet` vuelve a ser un booleano, y el guardado escribe los defaults mientras el proyecto no tiene vista propia (`cinemaViewForSave`; antes un proyecto nuevo guardado sin pasar por CINEMA escribía los marcadores 800/−600). Regla general en CLAUDE.md. Se conserva el texto original como historial.

`ControlsV2.tsx` fija focal 3840, zoom −2500, separación 1.0 y preset *forward* (`INIT_CINEMA_VIEW`) la primera vez que se entra en CINEMA
tras cargar la página, **también si se acaba de abrir un `.dior` con otros valores**. Reproducido en navegador: `LOAD_PROJECT` con focal 2000,
zoom −900, separación 1.5 y preset *spiral* → al pasar a CINEMA quedan 3840 / −2500 / 1 / *forward*. Es anterior a la serie (los mismos valores
se fijaban con cuatro acciones); la persistencia de estos campos (3.20.5–3.20.7) lo hace más visible. Arreglo previsto: no inicializar si
`projectWasLoaded` o si el estado ya no es el inicial. [Confirmado el síntoma; el arreglo, sin programar.]

### Coste del autoguardado en iPad

El clon estructurado de la escena de ejemplo (2 369 formas) cuesta ~35–50 ms síncronos en escritorio, una vez tras cada pausa de 1,5 s con
cambios y nunca durante un gesto (3.20.6). En iPad sin medir. [POR MEDIR] Si se nota, moverlo a un worker o espaciarlo.

### `requestIdleCallback` con el canvas ocupado tarda hasta su `timeout`

Con el RAF pintando sin parar (DRAW con zoom reciente, CINEMA), el hueco de idle llega a tardar 1 s: el `put` tras la última interacción se
midió a ~2,4 s en lugar de ~1,6 s. Aceptado: los volcados de `visibilitychange`/`pagehide` son inmediatos.

### FX también en DRAW: proyecto en pausa

Plan, decisiones, inventario y fases F1–F6 en `docs/fx-in-draw.md`. La deuda de FXPanel (grupos plegables, altura) se resuelve dentro de ese plan.

## El gizmo de Move se queda corto en trazos uniformes

El gizmo de Move / `getLayerBoundingBox` se queda hasta 10 px corto en trazos uniformes. Aparece también sin grupos, así que no es del acoplado (v3.24.0). Sin comprobar en main anterior a 3.24.0.

---

## Formato, export y timelapse de DRAW (v3.25.5–3.25.25): pendientes abiertos

Hecho y fuera de esta lista: marco de formato (A, 16:9, 4:3, 4:5, 1:1), PNG de Formato / Vista / Dibujo completo, Capas (ZIP), timelapse en MP4 con caché por capa, no repintar en reposo (`idleGuard.ts`, v3.25.10) el coste de la rama de *resize* del timelapse (v3.25.18; diagnóstico en el changelog de REFERENCE.md), el timelapse en su propia fila bajo «Movimiento» del menú de exportar (v3.29.0; antes era una «Salida» de «Imagen › Captura») y el ajuste del marco con tiradores, proporción fija o libre («Personalizado», v3.29.0). Lo de abajo está diseñado o medido, no programado.

### SVG «Formato»
El SVG exporta coordenadas crudas por capa, **sin paralaje**, con el bbox de todas las formas (`svgExport.ts`). Recortar al marco con un `viewBox` solo casaría con la capa activa: hace falta además un `<g transform="scale(k)">` por capa (k = escala DRAW de esa capa frente a la activa) para que coincida con el PNG. La ruta actual debe quedar byte-idéntica: pasar `tools/svg-diff` antes y después. Ojo: `exportAsSVG` recibe `state.shapes` entero y no filtra `hiddenLayers` [leído en el código, no probado].

### El MP4 de DRAW no recorta al marco
Graba el canvas vivo (`captureStream`); el marco se oculta mientras se exporta, así que sale la vista entera.

### DoF por encima de Super Riso (v3.29.13, por defecto con Super Riso): lo que queda
Aprobado por Moisés en PC (9 dic 2026); `?dofprint=0` vuelve al orden anterior. Sin medir: coste en iPad (hasta 3 desenfoques a pantalla completa más máscaras por fotograma; si no da, un nivel menos en vivo y los 3 en la exportación), halos entre capas, vídeo / GIF y WebKit. Propuesta: `docs/dof-over-super-riso-proposal.md`.

### ~~Idea aparcada: veladura fuera del Formato en CINEMA~~
Hecha en v3.29.17 a petición de Moisés (11 dic 2026), con su variante: fuera del marco, la escena SIN FX a media resolución (`canvas/gateBackdrop.ts`) bajo un velo al 60 % (al 80 % desde v3.29.21, calibrado de Moisés); el marco se mueve y se ajusta como en Dibujar. Mandos para calibrarlo y medirlo en iPad desde v3.29.18 (`?gatebg=0`, `?gatescale`, `?gateveil`, `?gateevery`; en escritorio el fondo cuesta ~4 ms de CPU, casi igual a ½ que a ¼). Queda: coste del segundo render en iPad, calibrar velo y borde a ojo, la costura con distorsión o pixel art. El marco mayor que la pantalla al entrar en 3D se resolvió en v3.29.19 (la vista se ajusta al marco al entrar); agrandarlo con los tiradores ya dentro de 3D sigue siendo posible.

#### Texto original de la idea
Moisés (9 dic 2026): en vez del negro, la escena de fuera de la ventanilla visible bajo una veladura, como un visor de cámara. Aparcada por coste; se retoma si al usar CINE echa de menos ver lo que queda fuera de cuadro. Diseño pensado: lienzo a pantalla completa con el formato como rectángulo centrado; viñeta, distorsión y aberración normalizadas a ese rectángulo (lo de dentro = lo exportado); Captura, Vídeo y GIF recortan el rectángulo; veladura ~60 % del color del escenario + filete. Coste: Super Riso y FX sobre toda la pantalla (~2/3 más de píxeles en un 4:5 apaisado), a medir en iPad; plan B, la escena de fuera sin FX. Núcleo: GO.

### ~~Formato en CINEMA~~
Cerrada en v3.29.10: en los presets 3D el lienzo es una ventanilla con la proporción del formato (FX y exportaciones incluidos); Plana sigue con su marco del mundo; su vídeo recorta al marco con «Encuadre: Formato» desde v3.29.16 (la grabación en tiempo real sin H.264, no). Desde v3.29.22 Plana con marco va como los presets: marco fijo y cámara propia dentro (la vista de Dibujar se conserva). Queda: ronda de iPad y calibrar a ojo el fondo de fuera y el tamaño de la ventanilla bajo las barras.

### «Grabar toma» de la cámara Libre (v3.31.0): lo que queda
- **Sin probar [POR CONFIRMAR]:** iPad (gestos de dos dedos durante la toma, render y memoria a 1920), Safari, tomas largas (60 s a 60 fps = 3 600 fotogramas de render).
- **Fuera de la toma, por diseño:** los cambios de escena que no son de CINE (no se dibuja en Cine) y el tamaño del lienzo (se usa el del momento de parar).
- **Ideas no hechas:** cuenta atrás antes de grabar, recortar el principio y el final de la toma, atajo de teclado (la píldora es táctil y basta).
- **Velocidad del vídeo de CINE (v3.31.0, medido en el PC de Moisés con `tools/video-perf/videoperf.mjs`):** Fotocopia y Stencil calculaban sus mapas en la CPU a 107 y 277 ms por fotograma; memorizada la conversión de color (misma salida al bit). Queda: los mapas se siguen calculando en cada fotograma en el hilo principal (candidato: el worker de `xeroxMaps` también en exportación, solapado con el render); pixel art, 39–47 ms por lecturas `getImageData`; la vista en vivo ya se pausa durante el render (v3.31.0, GO). Proyecto real de Moisés (13 dic: 10 capas de imagen 1300 × 1857, pixel art 3, distorsión −1, glow, aberración, partículas, viñeta; 4:5): con memo y pausa, 5 s salen en 7–9 s a ×1 y en 27–29 s a ×4 (39–192 ms por fotograma); sus ~200 s no se reproducían en una primera exportación. **Causa encontrada (13 dic, [VERIFICADO] en su PC con su archivo): eran la SEGUNDA exportación de la página.** Dos causas apiladas, las dos arregladas en v3.31.0 (detalle y tabla: REFERENCE.md, Apéndice C): (1) el búfer de pixel art del vídeo con contexto de GPU (v3.30.11) disparaba la heurística de Chrome que deja sin GPU todos los lienzos 2D nuevos de la página tras decenas de `getImageData` sobre un lienzo de GPU: 113 → 509 ms por fotograma a ×2; (2) el fundido continuo del icono del modal de progreso ataba cada lectura de GPU al refresco de pantalla: 166,7 o 333,3 ms exactos por fotograma en la 1.ª exportación, en 10 de 13 arranques en frío. Ahora 47,5 ms a ×2 y 34,5 a ×1 (15 s, 450 fotogramas), iguales en tres exportaciones seguidas. **Lo que NO era la causa** (para no repetirlo): la vista en vivo compitiendo (ya estaba pausada: 0,1–0,9 s de RAF en toda la exportación), el codificador (cola ≤ 3), una fuga de lienzos o de memoria entre exportaciones (7–8 lienzos por exportación, liberados; crear y soltar lienzos no dispara nada en la página mínima), ni la ventana tapada o minimizada (minimizada va igual de rápido).
- **Vídeo de CINE: dónde queda el tiempo y palancas con decisión de Moisés (13 dic 2026).** Con la escena de 10 imágenes a ×2, 47 ms por fotograma: ~28 son las lecturas síncronas del pixel art (una por capa; cada una espera a que la GPU acabe esa capa, sobre todo la malla de la lente), ~17 construir la malla en JS (hasta 12 × 12 celdas, un `clip` + `drawImage` por triángulo) y el resto casi nada (glow, aberración, partículas y viñeta no mueven el tiempo en esa GPU). Sin pixel art la misma escena sale a 17 ms; sin distorsión, a 48 antes de optimizar el bucle de color. Palancas, ninguna aplicada porque pueden mover píxeles o abren WebGL (regla 5 de los FX):
  1. **Pixel art en un shader WebGL — ACTIVO POR DEFECTO en escritorio desde v3.31.1 y en iPad / Safari desde v3.31.2** (Moisés aceptó las diferencias de dither y la excepción de WebGL, 13 dic 2026; en su iPad Pro es el camino que exporta: sin él el vídeo de Nosferatu salía negro; `?pixelgl=0` lo apaga). **Vídeo negro en iPad: cerrado en v3.31.2** (Moisés, iPad Pro: con imagen por defecto y con `?pixelgl=0`; lo causaba el lote de lecturas de v3.31.1 en WebKit, ahora apagado allí; no reactivar `?pixelbatch` en WebKit sin medir en iPad). **Abierto:** la vista en vivo de esa escena (10 imágenes, pixel art y FX) no va fluida en iPad Pro. Historia del prototipo (`canvas/pixelArtGl.ts`, 13 dic 2026): Medido: vídeo de Nosferatu ×2 59 → 28 ms por fotograma, ×1 45 → 19, escena dibujada con los mismos FX 27 → 9; vista en vivo de 27–30 fps a 60 clavados. Píxeles: la escena dibujada, idéntica (0 px); con imágenes, 140–2 500 px de 1 058 000 distintos (0,01–0,24 %), píxeles de arte sueltos en dither y semitransparencia que caen al color vecino de la paleta (el alfa premultiplicado se deshace en coma flotante en el shader y en enteros en el lienzo). Lado a lado: `docs/media/pixel-gl-compare-nosferatu-f0.png`; en `localhost:3000/?pixelgl=1` frente a `localhost:3000/`. Solo paletas fijas; 1 bit, «Original» y niveles por canal siguen por el lienzo. **Pendiente de Moisés:** si esos píxeles valen y si se abre WebGL fuera de Super Riso. Antes de ser opción real faltan: iPad (cada capa sube su lienzo 2D a WebGL: la espera síncrona de Super Riso, una por capa; habría que agrupar capas), la pérdida de contexto a mitad de un vídeo (hoy cae al lienzo en la capa siguiente: un clip podría mezclar los dos caminos) y las paletas que no cubre.
  2. **Una sola espera por fotograma — hecho, por defecto** (`canvas/pixelArtBatch.ts`, 13 dic 2026): las capas se reducen cada una a su búfer al dibujarse y se leen todas al final. Idéntico al píxel (huellas por fotograma: REFERENCE.md, Apéndice C): 59 → 52 ms a ×2, 45 → 39 a ×1; en la escena dibujada apenas mueve (27 → 26,5). `?pixelbatch=0` lo apaga. **La versión de una sola LECTURA (atlas en la GPU) queda apagada tras `?pixelbatch=atlas`** (47,5 / 33 / 23 ms): no es idéntica — con píxel de 2, la 2.ª y la 3.ª exportación de la página sacan distintos los 24 primeros fotogramas (1,2–1,4 % del fotograma); con 3, 4, 5 y 8, iguales. Para activarla habría que demostrar el muestreo de la GPU igual al del lienzo en todos los tamaños, o aceptar esa diferencia (decisión de Moisés).
  3. **Malla de la lente en WebGL** (un dibujo por imagen en vez de hasta 288 recortes): cambia el muestreo de la imagen. Sin prototipo; techo medido el 13 dic 2026 quitando la distorsión: a ×2, 52,3 → 24,4 ms por fotograma por defecto y 27,8 → 8,1 con el shader; a ×1, 38,7 → 19,8 y 19,4 → 7,8.
- ~~Lecturas repetidas sobre lienzos de GPU en otras exportaciones [POR CONFIRMAR]~~ **Medido el 13 dic 2026, cerrado.** GIF y secuencia PNG leen el lienzo entero una vez por fotograma (`animationExportRender.ts`, aviso de consola en cada exportación), pero son un fotograma por capa (≤ 10) sobre un lienzo nuevo cada vez: 4–5 exportaciones seguidas no se frenan, un lienzo nuevo sigue en la GPU después y los fotogramas dan las mismas huellas en las 4. No se le pide `willReadFrequently` (cambiaría el raster del GIF). `ExportProgressV2` sí tenía el fundido continuo: pasado a saltos (GIF de CINE en frío 805 / 675 ms → 680 / 455 ms (−16 % / −32 %)). El resto de rutas (PNG, ZIP, timelapse, vídeo de Dibujar, Super Riso) tampoco se degrada entre exportaciones. Sin medir: más de 5 GIF seguidos (el banco no encuentra el botón «100 %» en la 6.ª; causa sin mirar).
- ~~PNG de CINE: ~1,15 s por archivo~~ **Resuelto el 13 dic 2026.** Casi todo era `canvas.toBlob` esperando tiempo libre del hilo principal, que la vista de CINE no dejaba (Chrome codifica el PNG en tareas de inactividad: a 1 s se rinde y codifica de golpe, o empieza y se arrastra hasta 6,9 s). Ahora la vista no repinta mientras se codifica (`pauseLiveViewForEncode`, `idleGuard.ts`): 0,07–0,15 s. `?pngpause=0` devuelve el comportamiento anterior. **Sin medir:** «Capas (ZIP)» (un `toBlob` por capa, 440–690 ms en total en Dibujar; no se ha tocado) y Safari / iPad, donde la espera puede no existir.
- **`__cinemaHash` y `pixcheck2` no repiten entre pasadas en los casos con glow / DoF [VERIFICADO, 13 dic, Chrome 158, RTX 5070 Ti]:** tres pasadas del mismo código, página recién cargada cada vez: 7 de 10 casos de `__cinemaHash` cambian de huella (7–129 px) y `draw-move-preview-ex` de `pixcheck2` también (5–7 px); los de pixel art, animación con profundidad y HQ ×2 repiten. Es el raster acelerado de Chrome, no el código. Mientras esos arneses no se fuercen a CPU, un «after ≠ before» en esos casos se contrasta con una segunda pasada del mismo código antes de darlo por regresión.
- **Vídeo de CINE en iPad, sin medir [POR CONFIRMAR]:** los dos arreglos del frenazo son de comportamiento de Chrome; el bucle de color es JS y vale igual en Safari (vista en vivo y exportación). En iPad el pixel art hace la misma lectura por capa y WebKit espera a la GPU en cada una: medir ms por fotograma con una escena de varias capas tras publicar. **13 dic 2026, lote de pixel art (`pixelArtBatch.ts`):** tampoco medido en iPad. No cambia qué se dibuja; si WebKit espera a la GPU en el `drawImage` hacia el búfer de CPU (y no en la lectura), allí ni gana ni pierde. Riesgo a vigilar en la ronda de iPad: memoria (un búfer de arte por capa visible en vez de uno: con píxel de 2 a 2732 × 2048, ~5,6 MB por capa y hasta 10 capas; cuatro veces más en una exportación a ×2), que es el mismo tipo de agotamiento que se sospecha en el vídeo negro. Si aparece: `?pixelbatch=0` devuelve el camino anterior sin publicar nada, y el arreglo sería limitar el lote por memoria.

### Vídeo de CINE offline (v3.29.9): lo que queda
- **Vídeo negro en iPad, una vez, sin reproducir [POR CONFIRMAR] (12 dic 2026, v3.29.24):** Moisés, preset 3D con el marco de Formato agrandado más allá de la pantalla con los tiradores, 1280 px: el MP4 salió negro. Repetido poco después en el mismo iPad (también con Super Riso y FX caros): sale bien. En escritorio sale bien y ningún lienzo de la exportación pasa del tamaño del vídeo. Hipótesis sin medir: memoria de lienzos de Safari agotada en ese momento (lienzos que no pintan → negro con `alpha: false`). Si vuelve: anotar qué había abierto antes y si la vista en directo seguía bien; candidato a arreglo, comprobar un píxel del primer fotograma y avisar en vez de entregar un vídeo negro.
- **Sin probar [POR CONFIRMAR]:** el modo animación de dibujos en el navegador, la ruta sin H.264 (grabación en tiempo real con duración elegible) y el iPad (memoria a 1920, tiempo de render).
- **«Calidad: Máxima» sin medir en el codificador de Moisés [POR CONFIRMAR] (v3.30.11):** medido solo en Chromium sin GPU (OpenH264, donde el cuantizador QP 18 funciona). En el Chrome de Windows (codificador por hardware) puede caer a la tasa constante; peso de archivo y memoria en iPad con 30 s a 1920, sin medir.
- ~~Pixel art en el vídeo, ganancia y muestreo en GPU sin medir (v3.30.11)~~ **Cerrado en v3.31.0: medido y retirado.** El búfer en GPU hacía la 2.ª exportación 4–6 veces más lenta y movía el 0,04–0,9 % de los píxeles respecto a la vista. No volver a darle un contexto de GPU a un lienzo que se lee con `getImageData` en cada fotograma.
- ~~El RAF vivo de CINE sigue renderizando mientras se exporta~~ **Cerrado en v3.31.0** (GO de Moisés): `idleGuard` no pinta mientras el progreso es de vídeo.
- **«Redes» (v3.31.73), sin medir [POR CONFIRMAR]:** el caudal real en el codificador del iPad y subir el archivo a Instagram desde la app del móvil.
- ~~**Pixel art en «Plana» con zoom y Formato:** el menú anunciaba el tamaño del marco sin contar el zoom.~~ Cerrada en la v3.49.0: el menú y el archivo cuentan las celdas de la pantalla.
- **Un vídeo cancelado deja vivo el motor de exportación de Super Riso** hasta la siguiente exportación (se crea en el índice 0 y se destruye tras el último fotograma del contrato `exportFrame`).
- **Las partículas avanzan por render, no por tiempo:** a 30 fps van a la mitad de velocidad que en vivo a 60.
- ~~La landing recomienda grabar la pantalla~~ **Cerrado** (comprobado el 21 dic 2026): la FAQ recomienda ya la exportación de Cine, en es y en.
- **«Redes» con pixel art en una ventana muy ancha** (21 dic 2026): el múltiplo entero nunca baja de ×1, así que una vista de más de 1920 px (vídeo) o 1440 px (captura) sale a su tamaño, por encima de lo que promete «Redes». El menú enseña el tamaño real, pero no avisa. Reducirla rompería el píxel exacto. Sin decidir: dejarlo así o avisar.
- **Los deslizadores de FX no tienen nombre para un lector de pantalla** (21 dic 2026; los de Cine sí desde v3.32.8; `DiMiniSlider`, prop `ariaLabel`): su texto está al lado, en `Field`, `SubControlBlock` o un icono, y no llega al control. En `FXRow.tsx` van además dentro de un `<button>`, que tampoco es válido. Arreglarlo es sacar el deslizador del botón y pasarle el nombre.

### ~~Caché de capas en el bucle vivo~~ Cerrada en v3.31.68 (GO de Moisés)
`canvas/drawLayerCache.ts`. Queda fuera: el pan y el zoom de dibujos muy cargados, deshacer y cambiar de capa siguen repintándolo todo (10 capas y 600 trazos con la CPU ×4 más lenta: pan a ~28 fps). [POR CONFIRMAR en un iPad real, con `?perf=1` y un dibujo de verdad; `?drawcache=0` la apaga para comparar.]

### Trazo rápido: un punto por frame (eventos coalescidos sin usar)
El lienzo guarda un punto por `pointermove`; el navegador junta los demás del mismo frame y se pierden. Medido el 21 dic 2026 (lápiz simulado a 240 Hz): un zigzag rápido pierde las puntas, hasta 12 px a 3 idas y vueltas por segundo y hasta 30 px a 5; con `getCoalescedEvents()` se queda en 2 y 6 px. A cambio, ~3,5 veces más puntos por trazo rápido, y puede cambiar el aspecto de Ink y Blob: lo juzga Moisés. Toca los manejadores del lienzo.

### Pantallas de 144 Hz: DRAW dibuja a 72 fps (núcleo, GO explícito)
`RENDER_THROTTLE_MS` = 8 salta uno de cada dos frames cuando duran 6,9 ms. Medido el 21 dic 2026 con reloj simulado: 144 Hz → 72 fps, 120 Hz → 118, 60 Hz → 60.

### Un `.dior` de sesión larga puede pasar del límite de apertura
Con contornos en float completo, 5 000 trazos de pincel sintéticos pesaban ~66 MB; abrir rechaza > 400 MB en ordenador y > 150 MB en tableta. [POR CONFIRMAR con un archivo real.]

### El popover de exportación no se navega por teclado hasta los segmentos
La navegación Tab/flechas del popover solo cicla por `role="option"`; los segmentos (`DiSegmentControl`, ya `role="radio"` y con foco visible desde v3.25.22) no se alcanzan desde ahí. Ya era así antes; el control es alcanzable con Tab fuera de esa navegación.

### Timelapse v2: alcance sin definir
La v1 es solo DRAW, duraciones fijas 15 / 30 / 60 s + 2,5 s de pausa, 15 o 30 fps, sin audio, H.264 únicamente (donde `VideoEncoder` no lo codifica, aviso en lugar de fallback). Qué entra en una v2 lo decide Moisés. El ritmo por tiempo real de dibujo ya está hecho (v3.25.25) y no cuenta como pendiente.

### Idea aparcada (no es deuda): timelapse con trazo progresivo
Mostrar cada trazo creciendo en vez de aparecer entero. Poca visibilidad: a las densidades típicas caen ~1–2 frames por trazo, así que apenas se notaría. Se retoma solo si cambia esa proporción.

### Tiradores de Formato (v3.29.0): lo que queda
- ~~**«Desde el centro» (Mayús o Alt, v3.29.1) no existe sin teclado.**~~ Cerrada en v3.29.2: interruptor en la barrita, junto al candado; Mayús o Alt lo invierten.
- ~~**Sin probar en un iPad real.**~~ Probado por Moisés en producción el 9 dic 2026 (v3.29.2): tiradores e interruptor «Desde el centro» funcionan. [VERIFICADO]
- **Un tirador fuera de la pantalla no se alcanza:** si el marco es más grande que la vista, hay que alejar el zoom (pellizco o rueda siguen funcionando durante la edición) o usar «Ajustar a la vista» antes.
- **Mientras se edita se puede seguir dibujando** fuera de los tiradores: es a propósito (el lienzo no se toca), pero un trazo accidental en ese modo es posible. Si molesta, la salida es bloquear el dibujo durante la edición, que sí tocaría los handlers.
- **Versiones anteriores a 3.29.0 abren un marco «Personalizado» como sin marco** (degradación limpia; `sanitizeFormat` antiguo no conoce `'custom'`).
- **Elegir un formato del menú (A, 16:9…) no es un paso de deshacer** (como siempre: `SET_FORMAT` es estado de vista); solo lo es cada arrastre de los tiradores. Deshacer un arrastre hecho antes de un cambio de menú devuelve el marco de antes del arrastre.

### Timelapse en iPad: sin medir
H.264 en Safari iPadOS, Wake Lock, tiempo y memoria con 60 s a 1920 (antes de la caché por capa una pieza compleja tardaba ~420 s) y memoria de lienzos de los PNG grandes. [POR MEDIR; tras el push y con versión confirmada, ver CLAUDE.md «Caché del service worker en el iPad».]

---

## Grosor y trazos Ink (v3.26.3–3.26.4): pendientes y decisiones abiertas

**Estado:** registrados al cerrar v3.26.4. Los puntos 1 y 2 se cerraron en la fase 4 del refactor (v3.26.22–3.26.23) y el escalado proporcional en v3.26.25; el resto sigue sin programar.

### ~~El slider de grosor no refleja el grosor visible de la capa~~ — CERRADO (v3.26.22–3.26.23)

Redimensionar trazos de brush cambiaba el grosor visible pero no el valor del slider; tras acoplar capas con grosores distintos el slider mostraba uno de ellos sin avisar. **Decisión de Moisés (15 nov 2026):** el slider muestra el grosor visible y «Mixto» cuando la capa tiene varios; tocarlo unifica.

**Hecho:** el grosor guardado es el que hay en el lienzo (redimensionar lo escala en los tres modos; estirado por ejes: media geométrica; se guarda exacto y se redondea al mostrar), y el panel enseña «Mixto» con el tramo de la capa resaltado en el track. Modelo y UI: REFERENCE.md §4; mediciones y desviaciones: `docs/audit-2026-11.md`, «Fase 4 — resultado». [VERIFICADO en escritorio; **POR VALIDAR por Moisés**: el aspecto del estado «Mixto» en `localhost:3000` y en iPad.]

Quedan abiertos, de este punto:

- ~~**Escalado proporcional de grosores mixtos**~~ — **CERRADO (v3.26.25).** En una capa «Mixto», un candado junto al valor elige qué hace el slider: cerrado (por defecto) escala todos los trazos por k conservando sus razones; abierto unifica, como antes. k en pasos de 0,1, acotado para que ningún trazo salga de 1–70; «×k» mientras se arrastra; un gesto = un paso de undo; k = 1 no deja paso; el trazo nuevo sale al par × k. El candado es preferencia de UI: dura la sesión (en memoria), no va al `.dior` ni al historial, no ensucia. Detalle: REFERENCE.md §4. [VERIFICADO en escritorio con datos (Node y dev server, claro y oscuro); **POR VALIDAR por Moisés**: el aspecto del candado y del «×k» en `localhost:3000` y en iPad, y si el tamaño de toque de 30 px —el de toda la píldora— basta en el iPad.]
  - Decisiones tomadas al construirlo, para revisar si no convencen: el tirador sigue en la escala de grosor (k = grosor del tirador / par vigente al empezar), no en una escala propia de k, para que banda y tirador hablen el mismo idioma; cada pulsación de flecha es un gesto (×1,1 sobre ×1,1 compone), sostenerla acumula k dentro del mismo gesto; el tooltip y el `aria-label` nombran el modo actual; la píldora se ensancha al volverse mixta (230 → 276 px) y no se mueve durante el arrastre.
- **Archivos guardados antes de v3.26.22 con trazos redimensionados**: llevan el número antiguo (un trazo dibujado a 20 y redimensionado ×2 dice 20 y mide 40). No se migran. Se ven igual que antes, el slider marca 20 y el primer re-estilado los redibuja al valor elegido, como siempre hizo; un Uniform se pinta con el número guardado, así que sigue tan fino como estaba. **Decisión pendiente de Moisés:** dejarlo así, o detectar el desfase al cargar midiendo el contorno contra el número (exacto en Tapered, aproximado en Ink, imposible en Uniform, que no hornea contorno).
- **Tono de la banda y del tirador en «Mixto»**: `T.purpleLight` para los dos. Con `T.purple20` (más suave) la banda de 3 px casi no se distinguía del track gris en claro. Es calibrado a ojo: lo decide Moisés.

### ~~Una capa vacía con grosor propio no lo persiste~~ — CERRADO (v3.26.22)

El par de grosor y modo de cada capa viaja en el `.dior` y en el autoguardado (`layerBrushSettings`, campo aditivo y opcional). Una capa con trazos sigue respondiendo con el de sus trazos; el campo es lo que permite a una capa VACÍA conservar el par elegido para ella. Un archivo sin el campo abre como antes.

### Los trazos Ink anteriores a v3.26.4 conservan facetas hasta regenerar su capa

El contorno se hornea en `shape.points` al confirmar el trazo (REFERENCE.md §4), así que los trazos rápidos hechos antes de v3.26.4 siguen con facetas rectas hasta que su capa se regenera (cambiar el grosor la regenera). **Opción C descartada por ahora:** regenerar el contorno al pintar desde `originalPoints`, con caché; obligaría a migrar SVG, bbox y picking a la misma fuente.

### La vista previa del trazo en vivo no coincide al 100 % con el trazo comprometido

El trazo en vivo se pinta con ancho constante, sin vaivén ni variación de Ink; al soltar, el trazo comprometido lleva el estilo completo. Comportamiento conocido, no bug.

---

## Pendientes de la fase 7 del refactor (v3.26.45): sin decidir

**Estado:** registrados al cerrar la fase 7. Ninguno está programado; los tres esperan una decisión o una validación de Moisés.

### Ink fino (< 7,5 px) redimensionado y re-estilado se desvía hasta 4 px por los suelos en px del generador

Un trazo de Ink fino (por debajo de ~7,5 px) que se redimensiona y después se re-estila (cambio de grosor o de modo de su capa) se regenera con los suelos en píxeles del generador, que no escalan con el grosor, y su contorno se desvía hasta ~4 px respecto de lo que daría escalar la geometría. **No se toca:** el generador es el estilo de Ink y sus referencias golden (`tests/fixtures/strokes.golden.json`, `ink-slow-pre-3.26.4.json`) están protegidas; mover un suelo es cambiar el estilo y lo decide Moisés.

### La píldora de grosor se ensancha 46 px al entrar en «Mixto»

Al entrar en «Mixto» (candado de proporción junto al valor, v3.26.25) la píldora de grosor gana 46 px de ancho. **Pendiente de validación de Moisés** en `localhost:3000`: aceptar el salto, reservar el hueco siempre o recolocar el candado.

### Candado de proporción a 30×30 px (Apple recomienda 44 pt)

El candado de «Mixto» mide 30×30 px; la guía de Apple recomienda 44 pt para un objetivo táctil. **Pendiente de validación en iPad:** comprobar si se acierta con el dedo y, si no, agrandar el área táctil (lo que se cruza con el ancho de la píldora del punto anterior).

## Arneses de píxel: `pixcheck2` inestable en segundas pasadas de la misma página (v3.26.79) — RESUELTO en v3.26.82

**Estado:** resuelto (tooling, `tools/draw-stress/harness/`). No afectaba a la app.

**El síntoma.** `__pixcheck2('after')` daba 0 px en la primera pasada tras cargar la página y, a veces, diferencias grandes en la
segunda, sin cambiar el código. Siempre en los casos de la vista previa del Move (38 019 – 582 984 px).

**La causa [VERIFICADO].** `Math.random` es global. Los dos casos del Move hacían `await import('…/renderPipeline.ts')` ENTRE
`seedRandom()` y el render; ese `await` cede el hilo, y si la app viva está animando (CINEMA con temblor, partículas o grano: ~60
llamadas a `Math.random` por segundo, medidas) su RAF consume números de la secuencia sembrada. El render del arnés arranca entonces en
otro punto de la secuencia y la textura de tinta sale distinta. Los otros cinco casos no esperan nada entre la siembra y la lectura, y
por eso nunca fallaban. «Segunda pasada» era una coincidencia: lo que cambiaba entre pasadas era que la app había pasado a CINEMA, no
la página. Reproducido a voluntad: con la app en DRAW y en reposo (no repinta, 0 llamadas) 4 pasadas a 0 px; con la escena de ejemplo
en CINEMA, el arnés SIN tocar da `draw-move-preview-ex` 591 244 px y, alargando la espera, `draw-move-preview-text` 38 789 px.

**Segundo defecto, independiente:** los casos de texto de la primera pasada se pintaban con la fuente de reserva si las fuentes aún no
habían cargado (138 585 y 70 820 px entre la 1.ª y la 2.ª pasada); el README pedía una pasada de calentamiento a mano.

**El arreglo.** `pixcheck2.js`: el `import` de `renderPipeline` sale del bucle (nada se espera entre `seedRandom()` y `getImageData`)
y todas las fuentes declaradas se cargan antes del primer render. `flatcheck.js` · `__diorRenderHash` tenía la misma trampa
(`renderDior` espera el papel y las fuentes tras la siembra: `same: false` con la app en CINEMA): un render de calentamiento sin
semilla deja ambos en caché y las esperas del render sembrado se resuelven en microtareas.

**Verificado** (página recién cargada, escena de ejemplo en CINEMA, la app viva consumiendo ~90 `Math.random` cada 1,5 s): `before` +
tres `after` seguidos, 7/7 a 0 px; fallo plantado (cada `lineTo` medio píxel a la derecha) cazado en 4 casos (8 704 – 23 980 px; los
de texto no usan `lineTo`); al retirarlo, 0 px. `__diorRenderHash`: tres `after`, mismo SHA-256. `pixcheck`, `__cinemaHash` y
`__flatCheck` ya eran estables en esas condiciones.

**Lo que NO era la causa:** el backend de raster GPU/CPU de los lienzos nuevos (la hipótesis anterior), estado residual entre pasadas,
cachés de lienzo ni otros arneses ejecutados antes en la misma página (`pixcheck`, `flatcheck`, `alphaleak`, `mergedrift`,
`__cinemaHash`, `__flatDistortCheck`, `__flatAnimCheck`: probados uno a uno, 0 px después de cada uno).

---

## Heredado del BACKLOG (cerrado el 30 nov 2026)

Lo que seguía abierto en el antiguo `BACKLOG.md` de la raíz, comprobado contra el código de v3.26.117. Lo ya cerrado consta en
el changelog (REFERENCE.md, Apéndice C) y en la historia de git. Sin agenda.

- **Continuidad de la animación entre DRAW y CINEMA** (UX). Diseño deseado: la animación en marcha continúa al pasar a CINEMA.
  Hoy no se puede pasar mientras se reproduce: el selector de modo está bloqueado (`topbar/ModeSwitchPill.tsx`,
  `isPlaybackLocked`) y en DRAW los atajos se bloquean durante la reproducción; hay que pausar antes. `setMode`
  (`state/cinema.ts`) no toca la reproducción. [Leído en el código.]
- **Tweening: interpolación entre fotogramas** (feature, riesgo alto). La animación es fotograma a fotograma; interpolar
  posición y escala entre claves exige ampliar el modelo de formas / capas.
- **Progreso real de las exportaciones.** `modals/ExportProgressV2.tsx` sigue pintando una curva asintótica simulada; solo el
  timelapse tiene progreso real.
- **Cancelar una exportación en curso.** Solo el timelapse tiene «Cancelar».
- **Comentarios en dos idiomas.** La mayoría está en inglés; unos 30 archivos de `src/` y parte de los de configuración los tienen
  en español. No afecta a la app. Aplazado el 23 dic 2026: se unifica en inglés en una tanda solo de comentarios, comprobando como
  en v3.32.14 y v3.32.16 que el código sin comentarios queda idéntico. Lo nuevo, en inglés.
- **Tipo `Layer` unificado** (riesgo medio): no existe en `types/strataTypes.ts`.
- **Lanzamiento en Instagram / X** (no técnico): cuando haya 3–5 piezas de muestra. Sin confirmar si sigue en pie.
