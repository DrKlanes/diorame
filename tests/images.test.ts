// Imported pictures (v3.30.0): the image shape through the real reducer, the .dior, and the pure pixel work.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { measureInks, isOpaque, removeBackground, findBackground, cutBackground, visibleBox, cropCorners } from '../src/utils/imagePixels';
import { sceneInks } from '../src/components/strata/canvas/superRiso/sceneInks';
import { SUPER_RISO_DEFAULTS } from '../src/constants/superRiso';
import { base, diorOf, picture, PICTURE, run, stroke, straight, zOf, type Action } from './helpers/fixtures';
import type { AppState } from '../src/types/strataTypes';
import { byFileNumber } from '../src/utils/fileOrder';

const add = (id: string, imageId: string): Action => ({ type: 'ADD_IMAGE', payload: { asset: PICTURE, shape: picture(id, imageId) } });
const load = (payload: unknown): AppState => run(initialState, { type: 'LOAD_PROJECT', payload } as Action);

describe('imagen importada · reducer', () => {
	beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-12T12:00:00.000Z')); });
	afterEach(() => { vi.useRealTimers(); });

	it('entra en la capa activa si está vacía, en un paso de undo, y guarda el píxel fuera del historial', () => {
		const s = run(base(), add('p', 'img-1'));
		expect(s.totalLayers).toBe(1);
		expect(s.shapes).toHaveLength(1);
		expect(s.shapes[0].zIndex).toBe(zOf(0));
		expect(s.images['img-1']).toBe(PICTURE);
		expect(s.history).toHaveLength(2);
		expect(JSON.stringify(s.history)).not.toContain('base64');
	});

	it('con la capa activa ocupada crea una capa arriba del todo y pasa a ella, todo en un solo paso', () => {
		const before = run(base(), { type: 'ADD_SHAPE', payload: stroke('a', 'tapered', straight(0), 10) }, { type: 'ADD_LAYER' },
			{ type: 'ADD_SHAPE', payload: stroke('b', 'tapered', straight(5), 10, 1) }, { type: 'SET_CURRENT_LAYER', payload: 0 });
		const s = run(before, add('p', 'img-1'));
		expect(s.totalLayers).toBe(3);
		expect(s.currentLayerIndex).toBe(2);
		expect(s.shapes.find(x => x.id === 'p')!.zIndex).toBe(zOf(2));
		expect(s.shapes.find(x => x.id === 'b')!.zIndex).toBe(zOf(1));
		expect(s.history).toHaveLength(before.history.length + 1);
		const undone = run(s, { type: 'UNDO' });
		expect(undone.shapes.map(x => x.id)).toEqual(['a', 'b']);
		expect(undone.totalLayers).toBe(2);
		expect(run(undone, { type: 'REDO' }).shapes.map(x => x.id)).toEqual(['a', 'b', 'p']);
	});

	it('en una capa vacía que estaba oculta, la capa se muestra: una imagen y las de un PSD', () => {
		const hidden = run(base(), { type: 'ADD_SHAPE', payload: stroke('a', 'tapered', straight(0), 10) }, { type: 'ADD_LAYER' }, { type: 'TOGGLE_LAYER_VISIBILITY', payload: 1 });
		expect(hidden.hiddenLayers).toEqual([1]);
		const many: Action = { type: 'ADD_IMAGES', payload: { items: ['p', 'q'].map(id => ({ asset: PICTURE, shape: picture(id, 'img-' + id) })) } };
		for (const came of [add('p', 'img-p'), many]) {
			const s = run(hidden, came);
			expect([s.shapes.find(x => x.id === 'p')!.zIndex, s.hiddenLayers]).toEqual([zOf(1), []]);
		}
		// With ink on it, it is not where they go: it stays as it was.
		const busy = run(hidden, { type: 'ADD_SHAPE', payload: stroke('b', 'tapered', straight(5), 10, 1) });
		expect(run(busy, add('p', 'img-p')).hiddenLayers).toEqual([1]);
	});

	it('sin capa libre no entra', () => {
		let s = base();
		for (let i = 0; i < 10; i++) s = run(s, { type: 'ADD_SHAPE', payload: stroke(`s${i}`, 'tapered', straight(i), 10, i) }, ...(i < 9 ? [{ type: 'ADD_LAYER' } as Action] : []));
		expect(s.totalLayers).toBe(10);
		expect(run(s, add('p', 'img-1'))).toBe(s);
	});

	it('varias a la vez: cada una a su capa, la primera abajo, todo en un paso; las que no caben se quedan fuera (v3.30.9)', () => {
		const many = (n: number): Action => ({ type: 'ADD_IMAGES', payload: { items: Array.from({ length: n }, (_, i) => ({ asset: PICTURE, shape: picture(`m${i}`, `img-m${i}`) })) } });
		const s = run(base(), many(3));
		expect(s.totalLayers).toBe(3);
		expect(['m0', 'm1', 'm2'].map(id => s.shapes.find(x => x.id === id)!.zIndex)).toEqual([zOf(0), zOf(1), zOf(2)]);
		expect(s.currentLayerIndex).toBe(2);
		expect(s.history).toHaveLength(2);
		expect(run(s, { type: 'UNDO' }).shapes).toHaveLength(0);
		const full = run(base(), many(12));
		expect(full.totalLayers).toBe(10);
		expect(full.shapes).toHaveLength(10);
		expect(full.history).toHaveLength(2);
	});

	it('quitar el fondo cambia la imagen en un paso; deshacer devuelve la anterior', () => {
		const s = run(base(), add('p', 'img-1'), { type: 'REPLACE_IMAGE', payload: { shapeId: 'p', id: 'img-2', asset: PICTURE, inks: [['#010203', 1]] } });
		expect(s.shapes[0].image).toEqual({ id: 'img-2', inks: [['#010203', 1]] });
		expect(s.shapes[0].color).toBe('#010203');
		expect(run(s, { type: 'UNDO' }).shapes[0].image!.id).toBe('img-1');
	});

	it('recortar mueve las esquinas en el mismo paso; deshacer las devuelve (v3.30.2)', () => {
		const s0 = run(base(), add('p', 'img-1'));
		const pts = [{ x: 1, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 4 }, { x: 1, y: 4 }];
		const s = run(s0, { type: 'REPLACE_IMAGE', payload: { shapeId: 'p', id: 'img-2', asset: PICTURE, inks: [['#010203', 1]], points: pts } });
		expect(s.shapes[0].points).toEqual(pts);
		expect(run(s, { type: 'UNDO' }).shapes[0].points).toEqual(s0.shapes[0].points);
	});

	it('mover, escalar y voltear la capa mueven las cuatro esquinas como cualquier punto', () => {
		const s = run(base(), add('p', 'img-1'),
			{ type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { rotation: 0.3, scale: 1, scaleX: 2, scaleY: 0.5, dx: 5, dy: 5, centerX: 100, centerY: 50 } } },
			{ type: 'FLIP_LAYER', payload: { layerIndex: 0, direction: 'horizontal', centerX: 0, centerY: 0 } });
		const [tl, tr, br, bl] = s.shapes[0].points;
		// Still a parallelogram: TR − TL = BR − BL.
		expect(tr.x - tl.x).toBeCloseTo(br.x - bl.x, 9);
		expect(tr.y - tl.y).toBeCloseTo(br.y - bl.y, 9);
	});
});

describe('imagen importada · .dior', () => {
	it('ida y vuelta: la forma y su imagen; solo se guardan las imágenes que usa alguna forma', () => {
		const s = run(base(), add('p', 'img-1'), add('q', 'img-2'), { type: 'UNDO' });
		const saved = diorOf(s) as { images: Record<string, unknown> };
		expect(Object.keys(saved.images)).toEqual(['img-1']);
		const loaded = load(saved);
		expect(loaded.shapes[0].image!.id).toBe('img-1');
		expect(loaded.images).toEqual({ 'img-1': PICTURE });
	});

	it('una forma de imagen sin imagen legible se queda fuera y el resto abre', () => {
		const ok = stroke('a', 'tapered', straight(0), 10);
		const loaded = load({ shapes: [ok, picture('p', 'img-1'), picture('q', 'img-2')], images: { 'img-1': { src: 'javascript:1', w: 1, h: 1 } } });
		expect(loaded.shapes.map(x => x.id)).toEqual(['a']);
		expect(loaded.images).toEqual({});
	});

	it('una imagen que no viene dentro del archivo no entra: un .dior recibido no puede hacer que se pida una dirección (v3.31.50)', () => {
		const inside = { src: 'data:image/png;base64,iVBORw0KGgo=', w: 1, h: 1 };
		const outside = ['http://otro.test/a.png', 'https://otro.test/a.png', '//otro.test/a.png', '/a.png', 'blob:https://otro.test/1',
			'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png,https://otro.test', ' data:image/png;base64,iVBORw0KGgo=', 'https://otro.test/?data:image/png;base64,iVBORw0KGgo='];
		for (const src of outside) {
			const loaded = load({ shapes: [picture('p', 'img-1'), picture('q', 'img-2')], images: { 'img-1': { ...inside, src }, 'img-2': inside } });
			expect(loaded.shapes.map(x => x.id), src).toEqual(['q']);
			expect(loaded.images, src).toEqual({ 'img-2': inside });
		}
	});

	it('un archivo sin imágenes abre como antes', () => {
		expect(load({ shapes: [stroke('a', 'tapered', straight(0), 10)] }).images).toEqual({});
	});
});

describe('imagen importada · Super Riso', () => {
	it('las tintas de la escena incluyen los colores medidos de la imagen', () => {
		const s = run(base(), add('p', 'img-1'));
		const inks = sceneInks(s.shapes, [], { ...SUPER_RISO_DEFAULTS, inkSet: 'own', maxInks: 8 }, [1, 1, 1], null);
		expect(inks.inks).toEqual(expect.arrayContaining(['#aa3355', '#112233']));
	});
});

// A w×h RGBA buffer filled by f(x, y) → [r, g, b, a].
const pixels = (w: number, h: number, f: (x: number, y: number) => number[]) => {
	const d = new Uint8ClampedArray(w * h * 4);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(f(x, y), (y * w + x) * 4);
	return d;
};
const alphaAt = (d: Uint8ClampedArray, w: number, x: number, y: number) => d[(y * w + x) * 4 + 3];

describe('imagen importada · píxeles', () => {
	// Paper (slightly uneven) with a black ring whose inside is paper too.
	const W = 60;
	const ring = (x: number, y: number) => { const r = Math.hypot(x - 30, y - 30); return r > 10 && r < 18; };
	const scan = pixels(W, W, (x, y) => ring(x, y) ? [20, 20, 20, 255] : [245 - (x % 3), 240, 232 + (y % 2), 255]);

	it('quitar fondo: el borde se vuelve transparente, la tinta y el papel encerrado se quedan', () => {
		const out = removeBackground(scan, W, W)!;
		expect(out).not.toBeNull();
		expect(alphaAt(out, W, 1, 1)).toBe(0);
		expect(alphaAt(out, W, 58, 30)).toBe(0);
		expect(alphaAt(out, W, 30, 16)).toBe(255);
		expect(alphaAt(out, W, 30, 30)).toBe(255);
	});

	it('huecos interiores: con la opción, también el papel encerrado se va; la tinta se queda (v3.30.2)', () => {
		const bg = findBackground(scan, W, W)!;
		const out = cutBackground(scan, W, W, bg, { tolerance: bg.auto, holes: true, crumbs: 0 });
		expect(alphaAt(out, W, 30, 30)).toBe(0);
		expect(alphaAt(out, W, 30, 16)).toBe(255);
	});

	it('migas: una mota suelta por debajo del tamaño se borra, el anillo no (v3.30.2)', () => {
		const specked = pixels(W, W, (x, y) => ring(x, y) || (x >= 3 && x < 5 && y >= 50 && y < 52) ? [20, 20, 20, 255] : [245, 240, 232, 255]);
		const bg = findBackground(specked, W, W)!;
		const keep = cutBackground(specked, W, W, bg, { tolerance: bg.auto, holes: false, crumbs: 0 });
		expect(alphaAt(keep, W, 3, 50)).toBe(255);
		const out = cutBackground(specked, W, W, bg, { tolerance: bg.auto, holes: false, crumbs: 10 });
		expect(alphaAt(out, W, 3, 50)).toBe(0);
		expect(alphaAt(out, W, 30, 16)).toBe(255);
	});

	it('recortar: la caja de lo visible y las esquinas de esa parte (v3.30.2)', () => {
		const out = removeBackground(scan, W, W)!;
		const box = visibleBox(out, W, W)!;
		expect(box.x).toBeGreaterThanOrEqual(11);
		expect(box.x + box.w).toBeLessThanOrEqual(49);
		const c = cropCorners([{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 60 }, { x: 0, y: 60 }], { x: 0, y: 0, w: 60, h: 60 }, { x: 10, y: 20, w: 30, h: 20 });
		expect(c).toEqual([{ x: 10, y: 20 }, { x: 40, y: 20 }, { x: 40, y: 40 }, { x: 10, y: 40 }]);
		// From a part back to the whole: the map reaches outside the part it starts from.
		expect(cropCorners(c, { x: 10, y: 20, w: 30, h: 20 }, { x: 0, y: 0, w: 60, h: 60 })[2]).toEqual({ x: 60, y: 60 });
	});

	it('bordes: sin el de abajo, una camiseta del color del fondo que toca ese borde se queda (v3.30.2)', () => {
		// A black U open at the bottom edge, paper inside it (the T-shirt).
		const u = pixels(W, W, (x, y) => (y >= 30 && ((x >= 15 && x < 20) || (x >= 40 && x < 45))) || (y >= 30 && y < 35 && x >= 15 && x < 45) ? [20, 20, 20, 255] : [245, 240, 232, 255]);
		const bg = findBackground(u, W, W)!;
		const all = cutBackground(u, W, W, bg, { tolerance: bg.auto, holes: false, crumbs: 0 });
		expect(alphaAt(all, W, 30, 50)).toBe(0);
		const noBottom = cutBackground(u, W, W, bg, { tolerance: bg.auto, holes: false, crumbs: 0, edges: [true, true, false, true] });
		expect(alphaAt(noBottom, W, 30, 50)).toBe(255);
		expect(alphaAt(noBottom, W, 5, 50)).toBe(0);
	});

	it('quitar fondo: un borde sin un color dominante no se toca', () => {
		const noisy = pixels(W, W, (x, y) => [(x * 37 + y * 91) % 256, (x * 53) % 256, (y * 71) % 256, 255]);
		expect(removeBackground(noisy, W, W)).toBeNull();
	});

	it('la autocomprobación falla a propósito: sin quitar el fondo, el borde sigue opaco', () => {
		expect(alphaAt(scan, W, 1, 1)).toBe(255);
		expect(isOpaque(scan)).toBe(true);
		expect(isOpaque(removeBackground(scan, W, W)!)).toBe(false);
	});

	it('colores: los de la imagen con su parte, sin inventar mezclas', () => {
		const two = pixels(40, 40, x => x < 30 ? [200, 30, 40, 255] : [20, 60, 200, 255]);
		const inks = measureInks(two);
		expect(inks.map(i => i[0])).toEqual(['#c81e28', '#143cc8']);
		expect(inks[0][1]).toBeCloseTo(0.75, 2);
		expect(measureInks(pixels(4, 4, () => [0, 0, 0, 0]))).toEqual([]);
	});
});

describe('importar varias · orden por número (v3.30.9)', () => {
	it('ordena por el último número del nombre, 1 abajo; sin número, al final', () => {
		const names = ['capa 10.png', 'fondo.png', 'capa 2.png', 'personaje_1.png', 'v3 capa 3.png'];
		expect(byFileNumber(names.map(name => ({ name }))).map(f => f.name)).toEqual(['personaje_1.png', 'capa 2.png', 'v3 capa 3.png', 'capa 10.png', 'fondo.png']);
	});
});
