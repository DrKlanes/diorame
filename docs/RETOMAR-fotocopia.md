# Retomar Fotocopia

**En pausa desde el 25 nov 2026.** Empieza por aquí; no hace falta recordar nada.

## Qué hay publicado (30 nov 2026)

- **Diorame:** **v3.26.117**. Su Fotocopia lleva los shaders del **Lab v23.32** desde v3.26.116 (rotulador con huecos por pasada en escala con el Descuido, ángulo de trama en el modo Foto, gamas nuevas). Antes, en v3.26.104, llegaron el tóner seco con color a mano y el rotulador reescrito de v23.18. Comprobaciones: REFERENCE.md §14, «Port of v23.17 + v23.18» y «Port of Lab v23.19 → v23.32».
- **Super Riso Lab:** **v23.33** ([super-riso.dumaker.com](https://super-riso.dumaker.com/)).
- **Diferencia en los shaders de Fotocopia:** ninguna conocida: v23.33 («exportación segura») no toca shaders.

## Cómo está

- **Funciona:** el zoom del Lab (ya no enseña el dibujo borroso), el tóner sin escalones y los tonos medios sin damero.
- **No convencía al pausar (valoración del 25 nov, anterior a v23.18):** el efecto en conjunto; el carácter del tóner; y sobre todo el **dentado del rotulador**, peor en Diorame con Descuido alto y en el Lab con «Zonas que se colorean» alto. El rotulador cambió después (v23.18 y v23.31): **no consta una valoración posterior** [POR CONFIRMAR].

## Lo que ya decidiste

- En B/N, el tóner de v23.16. Con color a mano, el «tóner seco» (V1). Descartadas las variantes V2 y V3.
- Te gustan las texturas que salen donde un color cae justo en el umbral de la **Oscuridad** (idea: un control que acerque los colores a ese umbral).
- Plan general: [las nueve decisiones, propuesta §8](fotocopia-v2-proposal.md#8--decisiones-para-moisés).
- Tableros de variantes (ábrelos con doble clic): [1 · V0–V3](../../lab/renders/tonerv2-tableros/1-variantes-V0-V3.html) · [2 · barrido de Oscuridad](../../lab/renders/tonerv2-tableros/2-V0-V1-barrido-oscuridad.html) · [3 · lo publicado frente a v23.16](../../lab/renders/tonerv2-tableros/3-candidata-color-vs-v23.16.html). V0 es la v23.16. No están en git: solo en este ordenador.

## Al retomar, en este orden

1. ~~Mirar el Lab v23.17 y llevarlo a Diorame~~ — hecho (v23.17 + v23.18 en Diorame v3.26.104, 26 nov 2026).
2. Fase 4: el rotulador (v23.18 ya quitó los dientes de sierra; queda la tabla de trazos y partir `FS_XCOLOR`).
3. Ronda de iPad (Diorame y Lab; todo sin medir ahí).

## Dónde está cada cosa

- Plan y estado de las fases: [fotocopia-v2-proposal.md §7](fotocopia-v2-proposal.md) · Pendientes y tu valoración: [ux-debt.md](ux-debt.md), «Fotocopia v2» · Dentado del rotulador: [marker-edges.md](known-issues/marker-edges.md) (§8: plan de la fase 4)
- Informe de la sesión (llega hasta la v23.16): [session-report-2026-11-25-fotocopia-v2.md](session-report-2026-11-25-fotocopia-v2.md) · La v23.17: [README del Lab](../../lab/tools/README.md) · Guardias: [lab\tools\measure\guards](../../lab/tools/measure/guards/README.md)
- Ramas locales del Lab (`lab\tools`, no borrar): `tonerv2-v1`, `tonerv2-v2`, `tonerv2-v3` (las variantes; solo en este ordenador) y `tonerv2-color` (la candidata publicada; su commit ya está en `main`). En `app` no quedan ramas aparte de `main`.

## Cómo abrir las sesiones

- **Lab:** carpeta `Diorame\lab\tools`.
- **App:** carpeta `Diorame\app`.
- La carpeta madre `Diorame\`, solo de forma excepcional.
