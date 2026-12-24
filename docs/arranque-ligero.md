# Arranque ligero (v3.36.2)

Encargo de Moisés, 24 dic 2026: que Diorame arranque más ligera, sin que cambie nada de lo que se ve ni de lo que se guarda, y dejar hueco de verdad para lo que venga. Rama `arranque-ligero`, salida de `main` en la v3.36.1 (`2c5608b7`). Falta la prueba en el iPad.

## En corto

- El archivo principal pasa de **1.024 KB a 693 KB**. La meta era 700.
- Su tope baja de 1 MB a **750 KB**: quedan unos 57 KB libres. Si alguien los gasta, el build se para y lo dice.
- Las siete piezas acordadas están hechas, un commit cada una. Ninguna se quedó por el camino. La galería sigue dentro, como acordamos.
- Dibujos y exportaciones: 0 píxeles de diferencia. El código del visor, el del formato `.dior` y el del autoguardado no cambian.

## Medidas

| | Antes (v3.36.1) | Ahora (v3.36.2) |
|---|---|---|
| Archivo principal | 1.048.071 bytes (1.024 KB) | 709.422 bytes (693 KB) |
| Lo que se baja antes de poder dibujar, comprimido | 379 KB | 295 KB |
| Tiempo hasta poder dibujar, conexión de 3 Mbps | 2,44 s | 2,14 s |
| Tiempo hasta poder dibujar, conexión de 10 Mbps | 1,70 s | 1,58 s |
| Copia para usar sin conexión | 3,28 MB | 3,24 MB |

Los tiempos son de un PC frenado a la cuarta parte de su velocidad, alternando las dos versiones en la misma sesión: 6 arranques de cada una con 3 Mbps y 9 con 10 Mbps [VERIFICADO, Chromium]. Con 10 Mbps las dos series se solapan en parte y la ganancia es pequeña. **No son tiempos de iPad** [POR CONFIRMAR].

En total se descarga casi lo mismo que antes. Cambia el orden: primero lo que hace falta para dibujar y el resto justo después.

## Qué cambió

| Pieza | Qué es | Menos al abrir | Commit |
|---|---|---|---|
| Logo | El mismo dibujo, píxel a píxel, mejor comprimido | 20 KB (imagen aparte) | `d636cabd` |
| Librería de estilos | Fuera de la app; se queda en las pruebas, vigilando | 26 KB | `2d7fa14e` |
| Base común | Cargar, avisar y reintentar | +3 KB | `7d5cedb9` |
| Panel de efectos | Archivo propio | 27 KB | `3ff8b426` |
| Ventana «Espacio» | Archivo propio | 10 KB | `760f6f02` |
| Lista de fotogramas | Archivo propio, con la parte de animación que solo usa ella | 98 KB | `7a5fad3a` |
| Exportaciones | SVG, GIF, secuencia PNG, timelapse y vídeo, archivo propio | 57 KB | `7c5ebc9e` |
| Idiomas | Un archivo por idioma; al abrir solo llega el que se usa | 116 KB | `f93909ce` |

KB de 1.024 bytes, sobre el archivo principal salvo el logo. Los títulos de algunos commits redondean en miles de bytes y dicen uno o tres más.

**Cómo funciona.** En cuanto el editor está en pantalla, las piezas se cargan solas, una detrás de otra, y se quedan en memoria. Al abrir un panel ya está ahí. Todas van en la copia para usar sin conexión.

**StrataCanvas.** Solo cambiaron las seis líneas que diste por buenas. El motor de pintado no se ha tocado. Tampoco hay dependencias nuevas.

**Lo único nuevo que se puede llegar a leer** es un aviso, y solo si una pieza no llega: «No se pudo cargar esta parte de Diorame», con «Reintentar» si es la red o «Recargar» si es que hay una versión nueva. Está en los dos idiomas.

**Arreglado de paso.** Son dos fallos que ya estaban en la v3.36.1:

- «Recargar», pulsado antes de segundo y medio desde el último trazo, perdía ese trazo. Ahora se guarda primero, con el mismo formato y en el mismo sitio que el autoguardado.
- En un navegador sin copia sin conexión, abrir DoF después de publicar una versión nueva tiraba el editor entero a la pantalla de error. Ahora DoF abre.

## Comprobaciones

Hechas con la versión final o con la misma build y otro número de versión, salvo donde se dice.

**Publicar con la app abierta** [VERIFICADO, dos builds seguidas, borrando del servidor los archivos de la primera]. Probado con alguien que ya había venido, en la primera visita sin cerrar la pestaña y con el aviso de versión nueva sin aceptar. Espacio, fotogramas, efectos, exportaciones, Super Riso, el visor y seguir dibujando funcionan, y la app no pide ningún archivo que ya no exista. En un navegador que no guarda la copia sin conexión también van todas las piezas y las exportaciones. Ahí solo fallan Super Riso y el visor, que ya fallaban antes, con su aviso y sin perder el dibujo.

**Red cortada** [VERIFICADO]

- Primera visita, corte nada más ver el editor: se puede dibujar. Exportar avisa y, al volver la red, «Reintentar» saca el archivo.
- Corte con la copia a medias: funciona, y la visita siguiente ofrece el dibujo y termina la copia.
- Sin red y con la copia completa: abre, exporta y cambia de idioma en los dos sentidos.

**Exportaciones** [VERIFICADO, pedidas desde el menú, versión final contra v3.36.1]. Idénticas: SVG, SVG comprimido, PNG, GIF, secuencia PNG, timelapse (263 de 263 fotogramas), y de Cine el PNG, el GIF, la secuencia y el vídeo (150 de 150 fotogramas, comparados antes de codificar). El vídeo, el GIF y la secuencia de Cine se compararon además con grunge, riso, resplandor, aberración, partículas y DoF encendidos, en la build anterior a separar los idiomas.

**Pintado** [VERIFICADO, Chromium sin gráfica]. Las 26 huellas de los bancos de Dibujar, Cine y `.dior` son iguales. Pasan también las comprobaciones de timelapse, vista plana, caché de capas, Espacio, visor, transparencias y acoplar capas.

**Paneles, menús y ventanas** [VERIFICADO]. 102 pantallas en ordenador y 97 en tableta, cada una en claro y en oscuro, y 10 de móvil: posición, tamaño y estilo de cada elemento, y la captura. Todo igual salvo la hoja animada de espera de Fotocopia en tableta, que cada captura pilló en un momento distinto. En algunas fotos cambian unos pocos píxeles de suavizado, y eso también pasa al comparar la v3.36.1 consigo misma. Al abrir cada panel, los tamaños fotograma a fotograma son los mismos: ni esperas ni parpadeos nuevos.

**Idiomas** [VERIFICADO]. Al arrancar no se ve ninguna clave ni ningún texto en el otro idioma. Lo vigila una prueba, y se comprobó que falla con una versión rota a propósito.

**Repositorio.** Tipos y lint limpios, 1.876 pruebas en 105 archivos, build con sus guardias y 49 de 49 pruebas de uso (46 antes de la auditoría).

**Banco de gestos.** Dos de sus 32 comprobaciones fallaban, aquí y en la v3.36.1: el doble clic que fija el encuadre y el pellizco en órbita. Era la prueba la que estaba vieja: desde la v3.34.0 el doble toque encuadra solo en Libre y separar los dedos acerca. Puesta al día, 33 de 33 en las dos versiones.

## Auditoría independiente (24 dic 2026)

Hecha por otro Claude, antes de publicar. Apto. Tres arreglos, cada uno con una prueba que falla sin él:

- **El «Recargar» del aviso de versión nueva** iba por otro camino que los demás: todavía podía perder el último trazo y, en la primera visita, no recargaba (eso último ya pasaba en la v3.36.1). Ahora todos los «Recargar» son el mismo, y el navegador pregunta una sola vez si se quiere salir. Quien siga en la primera visita con la v3.36.1 abierta aún tendrá el botón viejo.
- **English y enseguida Español**, con el inglés aún de camino, dejaba la app en inglés. Ahora gana el último.
- **Una prueba de idiomas fallaba a ratos** (la red se cortaba antes de que el inglés terminara de cargarse) y podía parar una publicación sin motivo.

Comprobado aparte [VERIFICADO, Chromium, contra la v3.36.1]: SVG, SVG comprimido, GIF, secuencia PNG, timelapse (263 fotogramas) y vídeo de Cine (150), idénticos; doble clic en exportar, un solo archivo; cancelar a mitad y volver a exportar, el mismo resultado; cada botón y el deslizador, con las mismas clases que antes. Sin repetir: PNG, pantallas en foto y tiempos de arranque.

## Librería de estilos: dónde resolvía un choque

Cuando un botón recibía dos estilos para lo mismo, la librería quitaba el primero. Estos son todos los sitios donde hacía algo. Ahora cada uno lleva solo el estilo que ya se veía:

| Sitio | Qué chocaba |
|---|---|
| Pantalla de error, «Recargar» | Fondo, texto, color al pasar por encima y margen lateral |
| Pantalla de móvil, «Asómate» | Colores, altura, margen lateral, escala y fondo al pasar por encima |
| Pantalla de móvil, «Envíame» y «Vídeo» | Altura, margen lateral y fondo al pasar por encima |
| Menú Exportar, botón principal | Colores, escala, esquinas, tamaño y peso del texto |
| Menú Exportar, botón secundario («Grabar toma») | Fondo, color al pasar por encima, esquinas, tamaño y peso del texto |
| Deslizador desactivado | El cursor: mano contra prohibido |

Los otros sitios por los que pasaba (los rótulos emergentes, la base del botón con onda y la caja del cursor del lienzo) no tenían ningún choque. `tests/classConflicts.test.ts` falla si aparece uno nuevo.

## Qué probar en el iPad

Nada de esto está probado en un iPad. Por orden de importancia:

1. **Abrir la app** desde el icono y desde Safari: que se sienta igual o más rápida, sin textos raros al arrancar.
2. **Nada más abrir**, tocar Cine y el panel de efectos muy deprisa. Es el momento en que las piezas aún se están cargando.
3. **Fotogramas y Espacio:** abrirlos, arrastrar un fotograma y ver que la animación es la de siempre.
4. **Exportar** un SVG, un GIF, un timelapse y un vídeo de Cine, y guardarlos.
5. **Sin conexión:** abrir la app con red, esperar medio minuto, poner modo avión, cerrarla y volver a abrirla. Dibujar, abrir paneles, exportar y cambiar de idioma.
6. **Versión nueva con la app abierta:** dejarla abierta con un dibujo, publicar, y sin aceptar el aviso abrir un panel y exportar. Después, «Recargar» y «Continuar trabajo anterior».
7. **Botones de Exportar y del deslizador desactivado** en claro y oscuro: que ninguno salga gris.

## Deshacer una pieza

`git revert <commit>`, con el de la tabla. Probado una a una sobre la versión final: en las siete, el código se deshace sin conflictos y pasan los tipos y las pruebas.

- En estilos, Espacio, fotogramas y exportaciones choca `src/REFERENCE.md`, solo documentación: `git checkout --ours src/REFERENCE.md`, `git add src/REFERENCE.md`, `git revert --continue`, y corregir a mano la fila de esa pieza.
- **Fotogramas e idiomas no caben en el tope nuevo** (791 y 809 KB). Al deshacer uno hay que subir `FILE_MAX_BYTES` en `tools/build-guards/check-build.mjs`.
- Exportaciones cabe por los pelos: 749,8 KB de 750.
- La base común (`7d5cedb9`) no se deshace sola: las demás piezas se apoyan en ella.

## Lo que queda dentro, y deudas

- **El motor de pintado y la galería** siguen en el archivo principal: el primero, porque pintar no puede esperar; la segunda, por decisión tuya.
- **Importar una imagen o un PSD** en un navegador sin copia sin conexión, después de publicar: si el archivo no llega, no sale aviso. Ya pasaba. Apuntado en `docs/ux-debt.md`.
- **Super Riso y el visor**, en ese mismo caso, avisan hablando de la conexión, cuando lo que toca es recargar. Ya pasaba.

## Para fusionar

- **Lo que se añada mientras tanto** puede pasar del tope de 750 KB al juntarse. El build lo dirá.
- **Faltan** el tag y `contexto-producto.md` del proyecto de Claude.ai.
