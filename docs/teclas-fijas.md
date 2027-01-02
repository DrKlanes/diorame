# Los botones que se pulsan varias veces no se mueven

Norma de la interfaz nueva (v3.71.0): **un botón que se pulsa varias veces seguidas no se mueve por lo que él mismo provoca. Lo que crece, crece
hacia el lado contrario.**

Quien crea cinco capas o acopla cuatro no mira el botón: deja la mano quieta y pulsa. Si el botón se corre, el toque siguiente cae en otra cosa, y a
veces esa otra cosa borra.

## Qué pide

1. **Mismo sitio.** El botón está donde estaba antes de pulsarlo, con cualquier contenido: una capa o diez, dibujo apaisado o vertical, vista ampliada abierta o no.
2. **Cada toque cuenta**, también a mitad de una animación. Los botones no esperan a que lo de debajo se quede quieto.
3. **Cuando ya no se puede, se apaga en su sitio.** No desaparece ni deja pasar el toque a lo que hay debajo, sea una hoja o el lienzo.
4. **Lo que borra va aparte.** Entre los cuatro de las capas, en la esquina opuesta a Añadir (v3.84.0), y con deshacer devuelve la capa entera.
5. **Los nombres no tapan otro botón**: salen hacia un hueco libre.

## Cómo está resuelto

| Pieza | Qué la movía | Ahora |
|---|---|---|
| Capas (`newui/layers/`) | los botones iban al pie de la tira y bajaban con cada capa | cabecera fija arriba, `headOf` en `geometry.ts`; las hojas crecen hacia abajo |
| Opciones de una capa | seguían a su hoja al subirla o bajarla (también en la v3.84.0) | salen en la fila de su capa y, al pulsar Subir, Bajar, Duplicar, Acoplar o Eliminar (v3.88.0; antes se cerraban), se quedan ahí: se van la hoja y su ojo (`hold`, `makeLayers.ts`). La tira guarda mientras tanto su ancho y el trozo que las sujeta, el nombre ocupa siempre lo del más largo y Ajustar imagen tiene su sitio en todas las capas si hay alguna imagen. Aquí Eliminar es la excepción a la regla 2: dos toques en menos de 350 ms (`BOUNCE_MS`) son uno. Lo que crea y lo que borra (v3.87.0) está al otro lado de una línea, con Eliminar en la punta, lejos del ojo. Al cerrarlas y abrirlas otra vez, salen en la fila donde esté la capa. Con «Solo esta capa» encendido (v4.1.0) tampoco se mueven al cambiar de capa con `[` y `]` o al crear una |
| El ojo de cada capa | acercarse abría la tira y lo corría | con el dedo o el Pencil la tira no se abre por ir a un ojo (`quiet`, `newui/zones.ts`): se toca otra vez en el mismo sitio |
| Vista ampliada | sus acciones estaban abajo | la misma cabecera; lo que falta, hacia la izquierda. «Varias» (v3.89.0) va en la otra punta, delante del nombre |
| Técnica y estilo de Super Riso (`cinema/columns.ts`) | subían y bajaban con la columna de cada estilo | al pulsarlos se quedan donde están, y solo suben, lo justo, si la columna nueva los tocaría (v3.87.1; antes, siempre a la altura del estilo más alto). Al tirar de la fuerza van con ella, como los de los demás efectos |
| Los demás efectos con opciones | nada: una opción no cambia la fuerza | igual |
| El modo del Borrador (`newui/useOptions.tsx`) | cada modo tiene sus opciones, y el arco se abría o se cerraba con ellas | el arco reserva siete sitios (`ERASER_PLACES`) y los dos primeros son siempre el modo y Simetría; lo demás llega detrás (v3.88.0) |
| «Forma perfecta» (`newui/useOptions.tsx`) | salía al encender Formas y el arco se recolocaba | está siempre en su sitio, apagado sin Formas, en Blob, Pincel y los dos modos del Borrador que lo tienen (v3.89.0) |
| Ajustes de Super Riso (`cinema/PrintSettings.tsx`) | nada por encima de lo que se pulsa cambia de alto | la lista de colores se cierra al elegir uno |
| Barra del texto (`newui/text/TextBar.tsx`) | nada: alto fijo y sitio de la ventana | igual |
| Fotogramas (`newui/bar/FramesBar.tsx`, `newui/layers/`) | nuevo, duplicar y pasar de uno a otro se pulsan muchas veces | cinta de anchos fijos, también la cuenta; la lista crece hacia abajo, con su cabecera quieta |
| «Llevar a…» (`newui/export/`) | cada destino tiene sus ajustes y su alto | los destinos van arriba y no se mueven; lo que cambia de alto va debajo |

## Cómo se comprueba

`e2e/newInterfaceLayerKeys.spec.ts`: crear hasta diez y acoplar hasta una pulsando siempre en el mismo punto, ampliando a mitad sin mover la mano, y deshacer
una a una. `e2e/newInterfacePrint.spec.ts`: técnica y estilo, varias veces seguidas. `e2e/eraserElement.spec.ts`: los tres modos del Borrador, pulsando en el mismo punto. Una pieza nueva con un botón de repetir lleva una prueba igual.
