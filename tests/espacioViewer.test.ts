import { describe, it, expect, vi, afterEach } from 'vitest';
import { buildParallax, layerScaleOf, restCameraZ, type ParallaxLayerIn, type ParallaxOptics } from '../src/utils/parallaxFrame';
import { layoutOf } from '../src/components/strata/table/tableLayout';
import type { TableScene } from '../src/components/strata/table/bakeTable';

// «Espacio» in the diorama viewer and on the table: both read each layer's depth position. The queen test in numbers:
// three layers at positions 0, 2 and 9 (scene A) are laid out exactly as those three with seven empty layers between
// them (scene B, on layers 0, 2 and 9). Pixels: tools/draw-stress/harness/espacio.js, __espacioViewer().

const lens = { focalLength: 3840, viewZoomOffset: -2500, layerSpacingFactor: 1 };
const POSITIONS = [0, 2, 9];
const sceneA = (positions: readonly number[] = POSITIONS, pinned = -1): ParallaxLayerIn[] => positions.map((position, index) => ({ index, locked: index === pinned, position }));
const sceneB = (pinned = -1): ParallaxLayerIn[] => POSITIONS.map(index => ({ index, locked: index === pinned }));
const opticsA = (poiZ: number | null = null, positions: readonly number[] | null = POSITIONS): ParallaxOptics => ({ ...lens, cameraZ: restCameraZ(3, poiZ, positions) });
const opticsB = (poiZ: number | null = null): ParallaxOptics => ({ ...lens, cameraZ: restCameraZ(10, poiZ) });

describe('the diorama viewer', () => {
	it('with no layer moved, every number is what it was', () => {
		for (const poi of [null, 0, -450, -217.5]) expect(restCameraZ(7, poi, null)).toBe(restCameraZ(7, poi));
		const optics = { ...lens, cameraZ: restCameraZ(7, null) };
		for (const locked of [false, true]) for (let index = 0; index < 7; index++) {
			expect(layerScaleOf({ index, locked, position: index }, optics)).toEqual(layerScaleOf({ index, locked }, optics));
		}
		const plain = buildParallax([{ index: 0, locked: false }, { index: 1, locked: true }, { index: 2, locked: false }], optics, 1000, 0.05, 0.7);
		for (const l of plain.layers) expect('position' in l).toBe(false);
	});

	it('queen: three layers at 0, 2 and 9 = those three with seven empty layers between', () => {
		expect(opticsA().cameraZ).toBe(opticsB().cameraZ);
		for (const convergence of [0, 0.5, 0.7, 1]) {
			const a = buildParallax(sceneA(), opticsA(), 1000, 0.05, convergence), b = buildParallax(sceneB(), opticsB(), 1000, 0.05, convergence);
			expect(a.s0).toBe(b.s0);
			expect(a.eMax).toBe(b.eMax);
			expect(a.layers.map(l => [l.scale, l.opacity])).toEqual(b.layers.map(l => [l.scale, l.opacity]));
			a.layers.forEach((l, i) => {
				expect(a.offset(l, 1, -0.5)).toEqual(b.offset(b.layers[i], 1, -0.5));
				expect(a.margin(l)).toBe(b.margin(b.layers[i]));
			});
			// What floats at a layer's depth (the particles) asks for its position.
			expect(a.layers.map(l => l.position ?? l.index)).toEqual(b.layers.map(l => l.position ?? l.index));
		}
	});

	it('queen with a point of interest on the front layer, and with the middle layer fixed in 3D', () => {
		// A point of interest is kept in layer space: on the front layer it is that layer's own z in each scene.
		expect(opticsA(-300).cameraZ).toBe(opticsB(-1350).cameraZ);
		expect(restCameraZ(3, -150, POSITIONS)).toBe(2 * -150 * 3 + 1200);
		const a = buildParallax(sceneA(POSITIONS, 1), opticsA(), 1000, 0.05, 0.7), b = buildParallax(sceneB(2), opticsB(), 1000, 0.05, 0.7);
		expect(a.layers.map(l => [l.locked, l.scale])).toEqual(b.layers.map(l => [l.locked, l.scale]));
		a.layers.forEach((l, i) => expect(a.offset(l, 1, 1)).toEqual(b.offset(b.layers[i], 1, 1)));
		// The pinned one moves, a little, and to the side its position gives it.
		expect(a.offset(a.layers[1], 1, 0).x).not.toBe(0);
	});

	it('the test sees a layer that is not where scene B has it', () => {
		const b = buildParallax(sceneB(), opticsB(), 1000, 0.05, 0.7);
		const unmoved = buildParallax(sceneA().map(({ index, locked }) => ({ index, locked })), opticsA(null, null), 1000, 0.05, 0.7);
		expect(unmoved.layers.map(l => l.scale)).not.toEqual(b.layers.map(l => l.scale));
		const near = [0, 2, 8.9];
		const almost = buildParallax(sceneA(near), opticsA(null, near), 1000, 0.05, 0.7);
		expect(almost.layers.map(l => l.scale)).not.toEqual(b.layers.map(l => l.scale));
	});

	it('a layer brought forward is drawn larger, and the others keep their size', () => {
		const optics = { ...lens, cameraZ: 0 };
		const at = (position: number) => layerScaleOf({ index: 1, locked: false, position }, optics)!.scale;
		expect(at(5)).toBeGreaterThan(at(2));
		expect(at(2.5)).toBeGreaterThan(at(2));
		expect(layerScaleOf({ index: 0, locked: false, position: 0 }, optics)).toEqual(layerScaleOf({ index: 0, locked: false }, optics));
	});
});

describe('the table', () => {
	afterEach(() => { vi.unstubAllGlobals(); });
	// tableLayout measures the ink near the table on a small canvas: here an empty one.
	const blank = () => ({ width: 0, height: 0, getContext: () => ({ drawImage: () => {}, getImageData: () => ({ data: new Uint8ClampedArray(96 * 96 * 4) }) }) });
	const scene = (layers: { index: number; position?: number }[]): TableScene => ({
		layers: layers.map(l => ({ ...l, canvas: blank() as unknown as HTMLCanvasElement, x: 0, y: 0, w: 400, h: 300 })),
		box: { x: 0, y: 0, w: 400, h: 300 },
	});
	const depths = (s: TableScene) => layoutOf(s, 0.4, 0.5).planes.map(p => p.z);

	it('with no layer moved the layers stand by their order, gaps included', () => {
		vi.stubGlobal('document', { createElement: blank });
		const D = 0.4 * 0.5;
		expect(depths(scene([{ index: 0 }, { index: 1 }, { index: 2 }]))).toEqual([-D / 2, 0, D / 2]);
		expect(depths(scene([{ index: 0 }, { index: 2 }, { index: 9 }]))).toEqual([-D / 2, (2 / 9 - 0.5) * D, D / 2]);
	});

	it('queen: three layers at 0, 2 and 9 stand where those three with seven empty layers between do', () => {
		vi.stubGlobal('document', { createElement: blank });
		const a = scene(POSITIONS.map((position, index) => ({ index, position }))), b = scene(POSITIONS.map(index => ({ index })));
		expect(layoutOf(a, 0.4, 0.5)).toEqual(layoutOf(b, 0.4, 0.5));
		expect(depths(a)).not.toEqual(depths(scene([{ index: 0 }, { index: 1 }, { index: 2 }])));
		// Between two marks too.
		const D = 0.4 * 0.5;
		expect(depths(scene([{ index: 0, position: 0 }, { index: 1, position: 0.5 }, { index: 2, position: 4 }]))[1]).toBeCloseTo((0.5 / 4 - 0.5) * D, 12);
	});
});
