import { describe, expect, it } from 'vitest';
import { growPinned } from '../src/components/strata/viewer/bakeLayers';
import { buildParallax, restCameraZ } from '../src/utils/parallaxFrame';

// v3.31.66: in the viewer a layer fixed in 3D moves a little; one that covers the window is drawn just large enough
// that its edge never shows at the eye's furthest.
describe('a pinned background in the viewer keeps its edge off screen', () => {
	const optics = { focalLength: 1500, viewZoomOffset: 0, layerSpacingFactor: 1, cameraZ: restCameraZ(4, null) };
	const parallax = buildParallax([{ index: 0, locked: true }, { index: 1, locked: false }, { index: 2, locked: false }, { index: 3, locked: false }], optics, 1000, 0.16, 0.7);
	const sky = parallax.layers.find(l => l.locked)!;
	const layout = { parallax, fit: 1, viewX: 0, viewY: 0, inkW: 1600, inkH: 1000, coverFit: 1, pin: { x: 0, y: 0 } };
	const o = { width: 1600, height: 1000, reach: 2 };
	const growWith = (half: { x: number; y: number }) => growPinned(layout, {
		boxes: new Map([[0, { minX: -half.x / sky.scale, maxX: half.x / sky.scale, minY: -half.y / sky.scale, maxY: half.y / sky.scale }]]), o,
	} as unknown as Parameters<typeof growPinned>[1]).get(0) ?? 1;
	const shift = parallax.margin(sky) * sky.scale * o.reach;

	it('a background exactly the size of the window grows by its travel at the eye\'s furthest, no more', () => {
		expect(shift).toBeGreaterThan(0);
		const k = growWith({ x: 800, y: 500 });
		expect(k).toBeCloseTo((500 + shift) / 500, 9);
		expect(500 * k - shift).toBeGreaterThanOrEqual(500 - 1e-9);
		expect(800 * k - shift).toBeGreaterThanOrEqual(800 - 1e-9);
	});

	it('one already wider than its travel, or whose edge shows at rest, keeps its size', () => {
		expect(growWith({ x: 800 + shift + 1, y: 500 + shift + 1 })).toBe(1);
		expect(growWith({ x: 400, y: 250 })).toBe(1);
	});
});
