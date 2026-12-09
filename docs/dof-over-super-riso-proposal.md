# DoF por encima de Super Riso: propuesta

Pedido de Moisés (9 dic 2026): que el desenfoque de profundidad (DoF) vaya **después** de Super Riso, «como si se grabase con una cámara de vídeo láminas impresas», y no antes, donde Super Riso lo aplasta. Estado: **opción A hecha** (v3.29.11, tras `?dofprint=1`) y **por defecto con Super Riso desde v3.29.13**, aprobada por Moisés en PC (9 dic 2026); `?dofprint=0` vuelve al orden anterior. Toca el orden del pipeline y el gancho de Super Riso: núcleo, necesita GO.

## 1. Lo que pasa hoy [leído en el código]

- El DoF es **por capa** y ocurre en la fase 2: `composeLayer` calcula `dofBlur = min(|z_capa − foco| / 1000 · FL / 400 · 4, 30 · dof) · S` y pinta la capa con `filter: blur(dofBlur)` (o `applyBlurCompat` en WebKit). El resplandor suma ese mismo radio.
- Super Riso entra en la fase 3 sobre `offCtx`, que **ya lleva las capas desenfocadas**: imprime el desenfoque. La tinta, el umbral del tóner y el semitono convierten el degradado suave en bordes duros y grano: el «desenfoque aplastado».
- Después de Super Riso solo hay una imagen plana: las capas ya no existen. Ahí está la dificultad.

## 2. Opciones

### A · Mapa de capas + desenfoque por niveles después de Super Riso (Canvas 2D) — recomendada

1. **Fase 2, solo con Super Riso y DoF activos:** las capas se pintan **nítidas** (sin `dofBlur`) y, a la vez, se escribe un **mapa de capa visible**: cada capa pinta su silueta (el alfa de su buffer) en un lienzo de máscara, en el mismo orden de pintor, así queda qué capa se ve en cada píxel. Un `drawImage` más por capa, sin pasadas a pantalla completa.
2. **Los radios se agrupan en 3 niveles** (p. ej. 0 / medio / máximo, cuantizando el `dofBlur` de cada capa): a cada nivel le corresponde la unión de las siluetas de sus capas.
3. **Fase 3, tras `applySuperRiso`:** por cada nivel > 0, una copia de la imagen impresa con `blur(r)` se compone sobre `offCtx` recortada por la máscara de su nivel (`destination-in`). La máscara de las capas cercanas se desenfoca un poco y se dilata, para que su desenfoque «se derrame» sobre el fondo como en una lente real; la de las lejanas no, para que no manchen lo que tienen delante.
4. Sin Super Riso, **nada cambia**: el DoF sigue por capa como hoy (byte-idéntico, `__cinemaHash`).

- **Lo que se ve:** la impresión entera (tinta, papel, grano del tóner) se desenfoca como un objeto físico fotografiado. El enfoque de Narrativa (rack focus) sigue funcionando: los radios salen de la misma fórmula.
- **Coste:** hasta 3 pasadas de desenfoque a pantalla completa por frame, más las máscaras. En escritorio, poco. En el **iPad** (TBDR: duele el ancho de banda de las pasadas completas) es el riesgo principal: hoy el DoF ya atasca un iPad Pro en escenas complejas (quirk aceptado). Hay que medirlo; si no da, un nivel menos en vivo y los 3 en la exportación.
- **Artefactos conocidos de todo DoF en post:** halo donde un fondo desenfocado toca un primer plano nítido (el desenfoque «trae» color de la capa de delante). Se mitiga con la máscara; no desaparece del todo. Hay que mirarlo con la escena de ejemplo antes de calibrar.
- **Esfuerzo:** M (~1 día + ronda de iPad). Archivos: `composeLayer.ts` (saltar el blur en ese caso), `renderLayerBody.ts` (escribir la silueta), `renderPipeline.ts` (la pasada tras Super Riso, junto a la ranura `applyRisoV2`), un módulo nuevo `canvas/dofOverPrint.ts`. `applySuperRiso.ts` no se toca (está a ~388/400 líneas).

### B · Pasada de DoF dentro del motor WebGL de Super Riso

Un desenfoque de radio variable por píxel con el mapa de capas como textura, en el último paso del motor. Una sola pasada, más barata en GPU y con mejor calidad (bokeh real). Pero: es WebGL nuevo dentro de Super Riso, el Lab es la fuente canónica (validar allí, diff de shaders, port 1:1), y el Lab no tiene noción de capas ni de profundidad. **Esfuerzo L** y una decisión sobre el Lab. No la recomiendo ahora; sí como evolución si A convence y en el iPad no da.

### C · Mover el DoF sin mapa (todo el cuadro con un solo radio)

Barato, pero deja de ser profundidad de campo: sería un desenfoque general. Descartada.

## 3. Lo que propongo

**A**, solo cuando Super Riso está activo, con 3 niveles, detrás de un interruptor de pruebas (`?srdebug=1`) para que Moisés lo compare con el DoF de hoy en `localhost` antes de hacerlo el comportamiento por defecto. Verificación: `__cinemaHash` before/after sin Super Riso (idéntico), `__superRisoHash` (los casos sin DoF idénticos), capturas lado a lado de la escena de ejemplo (DoF antes y después de la impresión) y medición en el iPad tras el push.

**Preguntas para Moisés:** ¿solo con Super Riso, o también sin él (cambiaría el DoF de todo el mundo)? ¿El resplandor sigue el mismo camino o se queda como está?
