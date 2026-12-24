// «Espacio»: the rules of a layer's depth position (utils/layerDepth.ts). Pure functions, no reducer.
import { describe, it, expect } from 'vitest';
import {
	positionOf, indexAtPosition, depthZ, depthSpan, depthPositions, positionRange,
	withLayerPosition, withLayerPositionReset, withLayerInserted, withBlockOnTop, withLayerRemoved, readLayerPositions,
	MIN_LAYER_GAP, MAX_LAYER_POSITION,
} from '../src/utils/layerDepth';

describe('Espacio · de orden a posición', () => {
	it('sin capas movidas, la posición es el número de orden y la profundidad no se toca (mismo número, bit a bit)', () => {
		for (const i of [0, 1, 4, 9, 2.5, -1, 12]) expect(positionOf(null, i)).toBe(i);
		for (const z of [0, -150, -675, -1350, -37.123456789, 150]) expect(Object.is(depthZ(null, z), z)).toBe(true);
		expect(depthSpan(null, 7)).toBe(7);
	});

	it('con capas movidas, cada capa da su posición y los índices fraccionarios se interpolan', () => {
		const p = [0, 2, 9];
		expect(positionOf(p, 0)).toBe(0);
		expect(positionOf(p, 1)).toBe(2);
		expect(positionOf(p, 2)).toBe(9);
		expect(positionOf(p, 0.5)).toBe(1);
		expect(positionOf(p, 1.5)).toBe(5.5);
		expect(positionOf(p, 1.25)).toBeCloseTo(3.75, 12);
	});

	it('fuera de los extremos sigue a un paso por índice', () => {
		const p = [1, 2.5, 6];
		expect(positionOf(p, -1)).toBe(0);
		expect(positionOf(p, 3)).toBe(7);
		expect(positionOf(p, 2.5)).toBe(6.5);
	});

	it('indexAtPosition es la inversa de positionOf', () => {
		const p = [0.5, 2, 2.1, 9];
		for (const i of [-1, 0, 0.3, 1, 1.5, 2, 2.75, 3, 4.2]) expect(indexAtPosition(p, positionOf(p, i))).toBeCloseTo(i, 9);
		expect(indexAtPosition(null, 3.3)).toBe(3.3);
	});

	it('depthZ traduce una profundidad en espacio de capa (índice × −150) a la de su posición', () => {
		const p = [0, 9];
		expect(depthZ(p, -150)).toBe(-1350);
		expect(depthZ(p, -75)).toBe(-675);
		expect(depthZ(p, 0) === 0).toBe(true);
	});

	it('el fondo del recorrido es la última posición más uno, y el centro la mitad de la última', () => {
		expect(depthSpan([0, 9], 2)).toBe(10);
		expect((depthSpan([0, 9], 2) - 1) / 2).toBe(4.5);
		expect(depthSpan([0, 1, 4.5], 3)).toBe(5.5);
	});

	it('en modo animación cada fotograma está en su posición, salvo en plano', () => {
		const view = { layerPositions: [0, 5], mode: 'cinematic', cinematicType: 'arc', isAnimationMode: true, isAnimationFlatZ: false } as const;
		expect(depthPositions(view)).toEqual([0, 5]);
		expect(depthPositions({ ...view, isAnimationFlatZ: true })).toBeNull();
		// «Plana» trata igual a todos los fotogramas: su niebla y su DoF no leen la profundidad de cada uno.
		expect(depthPositions({ ...view, cinematicType: 'flat' })).toBeNull();
		// Sin animación, «Animación plana» no dice nada, y «Plana» sí lee las posiciones (niebla y DoF).
		expect(depthPositions({ ...view, isAnimationMode: false, isAnimationFlatZ: true })).toEqual([0, 5]);
		expect(depthPositions({ ...view, isAnimationMode: false, cinematicType: 'flat' })).toEqual([0, 5]);
	});
});

describe('Espacio · arrastrar una capa', () => {
	it('mueve solo esa capa; las demás se quedan', () => {
		expect(withLayerPosition(null, 3, 1, 1.6)).toEqual([0, 1.6, 2]);
		expect(withLayerPosition(null, 3, 2, 7)).toEqual([0, 1, 7]);
	});

	it('no cruza a sus vecinas: se para a 0,1 de cada una', () => {
		expect(withLayerPosition(null, 3, 1, 5)).toEqual([0, 1.9, 2]);
		expect(withLayerPosition(null, 3, 1, -3)).toEqual([0, 0.1, 2]);
		expect(positionRange([0, 1.9, 2], 3, 1)).toEqual({ min: 0.1, max: 1.9 });
		expect(MIN_LAYER_GAP).toBe(0.1);
	});

	it('la primera no baja de 0 y la última no pasa de 9', () => {
		expect(withLayerPosition(null, 3, 2, 40)).toEqual([0, 1, 9]);
		expect(withLayerPosition([2, 3, 4], 3, 0, -5)).toEqual([0, 3, 4]);
		expect(MAX_LAYER_POSITION).toBe(9);
	});

	it('si todas vuelven a su número de orden, deja de haber posiciones', () => {
		const moved = withLayerPosition(null, 3, 1, 1.5);
		expect(withLayerPosition(moved, 3, 1, 1)).toBeNull();
	});

	it('si no cambia nada devuelve lo mismo que recibió (la misma referencia)', () => {
		const p = [0, 1.5, 2];
		expect(withLayerPosition(p, 3, 1, 1.5)).toBe(p);
		expect(withLayerPosition(null, 3, 1, 1)).toBeNull();
		expect(withLayerPosition(p, 3, 7, 1)).toBe(p);
		expect(withLayerPosition(p, 3, 1, NaN)).toBe(p);
	});

	it('guarda tres decimales', () => {
		expect(withLayerPosition(null, 2, 1, 4.123456)).toEqual([0, 4.123]);
	});
});

describe('Espacio · doble toque', () => {
	it('la capa vuelve a su número de orden', () => {
		expect(withLayerPositionReset([0, 5, 7], 3, 1)).toEqual([0, 1, 7]);
		expect(withLayerPositionReset([0, 1, 7], 3, 2)).toBeNull();
	});

	it('o lo más cerca que la dejen sus vecinas', () => {
		expect(withLayerPositionReset([3, 5, 7], 3, 1)).toEqual([3, 3.1, 7]);
		expect(withLayerPositionReset([0, 0.5, 0.8], 3, 2)).toEqual([0, 0.5, 2]);
		expect(withLayerPositionReset([0, 0.2, 0.8], 3, 1)).toEqual([0, 0.7, 0.8]);
	});
});

describe('Espacio · añadir, duplicar, borrar, acoplar', () => {
	it('sin ninguna capa movida, nada cambia', () => {
		expect(withLayerInserted(null, 3, 2)).toBeNull();
		expect(withLayerRemoved(null, 3, 1)).toBeNull();
	});

	it('la nueva va a medio camino entre la activa y la siguiente', () => {
		expect(withLayerInserted([0, 2, 9], 3, 1)).toEqual([0, 1, 2, 9]);
		expect(withLayerInserted([0, 2, 9], 3, 2)).toEqual([0, 2, 5.5, 9]);
	});

	it('si la activa es la última, la nueva va un paso por delante', () => {
		expect(withLayerInserted([0, 2, 4], 3, 3)).toEqual([0, 2, 4, 5]);
	});

	it('si no cabe delante, se queda en 9 y las de detrás se apartan lo justo', () => {
		expect(withLayerInserted([0, 5, 8.5], 3, 3)).toEqual([0, 5, 8.5, 9]);
		expect(withLayerInserted([0, 5, 9], 3, 3)).toEqual([0, 5, 8.9, 9]);
		expect(withLayerInserted([0, 8.8, 8.9, 9], 4, 4)).toEqual([0, 8.7, 8.8, 8.9, 9]);
	});

	it('entre dos capas pegadas se hace el hueco justo, empujando hacia delante', () => {
		expect(withLayerInserted([0, 0.1, 5], 3, 1)).toEqual([0, 0.1, 0.2, 5]);
		expect(withLayerInserted([0, 8.9, 9], 3, 2)).toEqual([0, 8.8, 8.9, 9]);
	});

	it('diez capas siempre caben', () => {
		let p: readonly number[] | null = [8.9, 9];
		for (let n = 2; n < 10; n++) p = withLayerInserted(p, n, n);
		expect(p).toHaveLength(10);
		for (let i = 1; i < 10; i++) expect(p![i] - p![i - 1]).toBeGreaterThanOrEqual(MIN_LAYER_GAP - 1e-9);
		expect(p![0]).toBeGreaterThanOrEqual(0);
		expect(p![9]).toBe(9);
	});

	it('al quitar una capa, las demás no se mueven', () => {
		expect(withLayerRemoved([0, 2, 9], 3, 1)).toEqual([0, 9]);
		expect(withLayerRemoved([0, 2, 9], 3, 0)).toEqual([2, 9]);
		expect(withLayerRemoved([0, 1, 5], 3, 2)).toBeNull();
	});
});

describe('Espacio · lo que dice un archivo', () => {
	it('sin el campo, o con algo que no es una lista, no hay posiciones', () => {
		for (const raw of [undefined, null, 'x', 7, {}, { 0: 1 }]) expect(readLayerPositions(raw, 3)).toBeNull();
	});

	it('lo que escribió Diorame pasa intacto', () => {
		expect(readLayerPositions([0, 2.5, 9], 3)).toEqual([0, 2.5, 9]);
		expect(readLayerPositions([0.3, 0.4], 2)).toEqual([0.3, 0.4]);
	});

	it('fuera de rango: al extremo más cercano', () => {
		expect(readLayerPositions([-4, 3, 1e9], 3)).toEqual([0, 3, 9]);
		// JSON can carry an Infinity (1e999): not a number to place a layer on, so the layer's own index (2), then put in order.
		expect(readLayerPositions(JSON.parse('[0, 3, 1e999]'), 3)).toEqual([0, 3, 3.1]);
	});

	it('desordenadas o pegadas: en orden y con su hueco', () => {
		expect(readLayerPositions([5, 2, 7], 3)).toEqual([5, 5.1, 7]);
		expect(readLayerPositions([4, 4, 4], 3)).toEqual([4, 4.1, 4.2]);
		expect(readLayerPositions([9, 9, 9], 3)).toEqual([8.8, 8.9, 9]);
	});

	it('lo que no es un número es el número de orden de esa capa', () => {
		expect(readLayerPositions([0, 'x', 5], 3)).toEqual([0, 1, 5]);
		expect(readLayerPositions([0, null, NaN, 8], 4)).toEqual([0, 1, 2, 8]);
	});

	it('posiciones de capas que no existen se descartan, y las que faltan son su número de orden', () => {
		expect(readLayerPositions([0, 3, 7, 8, 9], 2)).toEqual([0, 3]);
		expect(readLayerPositions([0, 3], 4)).toEqual([0, 3, 3.1, 3.2]);
		expect(readLayerPositions([0, 1, 2, 5], 3)).toBeNull();
	});

	it('si todas están en su número de orden, no hay posiciones', () => {
		expect(readLayerPositions([0, 1, 2], 3)).toBeNull();
	});
});

describe('Espacio · varias capas pegadas juntas encima', () => {
	it('conservan sus distancias a partir de donde iría una capa nueva; las de antes no se mueven', () => {
		expect(withBlockOnTop(null, 2, [0, 1, 2])).toBeNull();
		expect(withBlockOnTop(null, 2, [0, 2.5, 3])).toEqual([0, 1, 2, 4.5, 5]);
		expect(withBlockOnTop([0, 0.5], 2, [0, 1])).toEqual([0, 0.5, 1.5, 2.5]);
		expect(withBlockOnTop(null, 0, [0, 0.4])).toEqual([0, 0.4]);
	});
	it('si no caben a un paso, el bloque retrocede; si aun así no cabe, se junta, y las de antes solo ceden cuando no queda sitio', () => {
		expect(withBlockOnTop(null, 4, [0, 5.5])).toEqual([0, 1, 2, 3, 3.5, 9]);
		const tight = withBlockOnTop(null, 4, [0, 3, 9])!;
		expect(tight.slice(0, 5)).toEqual([0, 1, 2, 3, 3.1]);
		expect(tight[5]).toBeCloseTo(3.1 + 5.9 / 3, 2);
		expect(tight[6]).toBe(MAX_LAYER_POSITION);
		const full = withBlockOnTop([0, 9], 2, [0, 1])!;
		expect(full[3]).toBe(MAX_LAYER_POSITION);
		full.slice(1).forEach((p, i) => expect(p - full[i]).toBeGreaterThanOrEqual(MIN_LAYER_GAP - 1e-9));
	});
});
