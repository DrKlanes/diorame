import { describe, expect, it } from 'vitest';
import { createLayerProjector, projectorOf } from '../src/components/strata/canvas/layerProjector';
import { createTransformPoint, type FrameProjectionParams, type LayerProjectionParams } from '../src/components/strata/canvas/transformPoint';
import { seededRandom } from '../src/utils/seededRandom';

// A whole outline projected at once must land where its points land one by one, to the last bit: the picture hangs on it.
const random = seededRandom(31);
const between = (a: number, b: number) => a + (b - a) * random();

const layerAt = (more: Partial<LayerProjectionParams> = {}): LayerProjectionParams =>
	({ z: -150 * Math.floor(between(0, 10)), isLocked3D: false, camX: between(-300, 300), camY: between(-300, 300), layerScale: between(0.2, 3), layerOpacity: between(0.1, 1), ...more });
const frameAt = (more: Partial<FrameProjectionParams> = {}): FrameProjectionParams => {
	const camRot = more.camRot ?? 0;
	return {
		isCinematic: true, camera: { x: between(-500, 500), y: between(-500, 500), z: between(-900, 900) }, viewZoom: between(0.2, 4),
		viewPan: { x: between(-200, 200), y: between(-200, 200) }, centerXScreen: 683, centerYScreen: 512, distortCenterX: 683, distortCenterY: 512,
		camRot, cosR: Math.cos(camRot), sinR: Math.sin(camRot), poiX: between(-100, 100), poiY: between(-100, 100),
		isArcOrOrbit: false, arcPivotScale: between(0.2, 2), distortionK: 0, cinematicType: 'yoyo', shake: { x: between(-5, 5), y: between(-5, 5) }, ...more,
	};
};
const lens = { distortionK: -0.32 };
const cases: Record<string, () => [LayerProjectionParams, FrameProjectionParams, boolean]> = {
	'Dibujar': () => [layerAt(), frameAt({ isCinematic: false }), true],
	'Plana under the lens': () => [layerAt(), frameAt({ isCinematic: false, flatDistort: { cx: 600, cy: 400, hx: 600, hy: 400, k: -0.2 } }), false],
	'Cine': () => [layerAt(), frameAt(), true],
	'Cine, the camera turned': () => [layerAt(), frameAt({ camRot: between(-1, 1) }), true],
	'Arco': () => [layerAt(), frameAt({ isArcOrOrbit: true, cinematicType: 'arc' }), true],
	'Libre': () => [layerAt(), frameAt({ isArcOrOrbit: true, cinematicType: 'orbit', camRot: 0.2 }), true],
	'a pinned layer': () => [layerAt({ isLocked3D: true }), frameAt({ isArcOrOrbit: true, cinematicType: 'orbit', camRot: 0.2, ...lens }), true],
	'the lens': () => [layerAt(), frameAt(lens), false],
	'the lens on the Formato frame': () => [layerAt(), frameAt({ ...lens, distortOrigin: { x: 40, y: -30 } }), false],
};

describe('a layer projected outline by outline', () => {
	for (const [name, make] of Object.entries(cases)) it(`${name}: the same numbers as point by point`, () => {
		for (let round = 0; round < 40; round++) {
			const [layer, frame, isStraight] = make();
			const project = createLayerProjector(layer, frame), point = createTransformPoint(layer, frame);
			const n = 25, xy = Float64Array.from({ length: 2 * n }, () => between(-2000, 2000)), out = new Float64Array(2 * n);
			const dx = round % 2 ? between(-9, 9) : 0, dy = round % 2 ? between(-9, 9) : 0;
			project.run(xy, n, dx, dy, out);
			for (let i = 0; i < n; i++) {
				const p = point(xy[2 * i], xy[2 * i + 1]);
				expect([out[2 * i], out[2 * i + 1]]).toEqual([p.x + dx, p.y + dy]);
				expect([project.scale, project.opacity]).toEqual([p.scale, p.opacity]);
			}
			expect(project.isStraight).toBe(isStraight);
		}
	});

	it('something put in front of the projection reaches every point', () => {
		const point = createTransformPoint(layerAt(), frameAt());
		const project = projectorOf((x, y, out) => { Object.assign(out, point(y, -x)); out.scale *= 2; });
		const out = new Float64Array(2);
		project.run(new Float64Array([10, 20]), 1, 1, 2, out);
		const p = point(20, -10);
		expect([...out]).toEqual([p.x + 1, p.y + 2]);
		expect(project.scale).toBe(p.scale * 2);
	});
});
