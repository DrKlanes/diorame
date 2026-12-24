# Importar un SVG como dibujo

## Cuánto aguanta Diorame

Medido antes de construir, con `tools/svg-import/limits.mjs`: Chromium con la GPU del PC de Moisés y la CPU frenada ×4. Contornos cerrados como los que escribe el importador, repartidos por la vista. «Dibujar» es arrastrar la vista; «Cine», mover la cámara de Arco. En las dos se repinta todo en cada fotograma.

| Formas × puntos | Puntos en total | Dibujar (fps · ms por fotograma) | Cine (fps · ms por fotograma) |
|---|---|---|---|
| 500 × 40 | 20.000 | 60 · 8,5 | 60 · 10,3 |
| 1.000 × 40 | 40.000 | 60 · 13,4 | 60 · 14,6 |
| 2.000 × 20 | 40.000 | 60 · 15 | 59 · 16,1 |
| 3.000 × 20 | 60.000 | 46 · 20,1 | 42 · 23,2 |
| 500 × 160 | 80.000 | 48 · 19,3 | 42 · 22,9 |
| 2.000 × 40 | 80.000 | 42 · 22,2 | 37 · 26 |
| 4.000 × 20 | 80.000 | 35 · 26,4 | 41 · 23 |
| 1.000 × 100 | 100.000 | 37 · 25,1 | 33 · 29,3 |
| 3.000 × 40 | 120.000 | 36 · 25,3 | 32 · 28,8 |
| 1.000 × 40 en 10 capas | 40.000 | 60 · 12,7 | 60 · 14,1 |
| 2.000 × 40 en 10 capas | 80.000 | 47 · 19,6 | 44 · 21,3 |

- **Pesan las formas y los puntos, no las capas.** Un fotograma de Cine cuesta unos 4,6 ms, más 0,21 ms por cada 1.000 puntos y 3,1 ms por cada 1.000 formas. Una forma pesa como 15 puntos.
- **De ahí el tope:** `puntos + 15 × formas ≤ 120.000` en el dibujo entero, unos 30 fotogramas por segundo en Cine con la CPU frenada ×4. A velocidad normal queda muy por encima.
- Entre tandas la misma escena llega a variar un 15 o un 20 %: el tope es un orden de magnitud, no una frontera exacta.
