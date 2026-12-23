// v3.32.7: a drawing saved with the separation between layers at 0 (CINEMA's slider goes down to it) stood dead still in
// the diorama viewer. The viewer shows it with the least separation; the file and CINEMA keep their 0.
import { describe, expect, it } from 'vitest';
import { stateOf } from '../src/components/strata/canvas/diorRender';
import { VIEWER_PARALLAX } from '../src/constants/viewerParallax';
import { buildParallax, restCameraZ, viewerOptics } from '../src/utils/parallaxFrame';

const layers = [0, 1, 2, 3, 4].map(index => ({ index, locked: false }));
const SHORT = 1000;
const travels = (layerSpacingFactor: number, lens = { focalLength: 4560, viewZoomOffset: -4030 }) => {
	const p = buildParallax(layers, { ...viewerOptics({ ...lens, layerSpacingFactor }), cameraZ: restCameraZ(5, null) }, SHORT, VIEWER_PARALLAX.amplitude, VIEWER_PARALLAX.convergence);
	expect(p.layers).toHaveLength(5);
	return p.layers.map(l => p.offset(l, 1, 0).x);
};
const largest = (t: number[]) => Math.max(...t.map(Math.abs));

describe('separation between layers at 0 in the viewer', () => {
	it.each([0, 0.01, -0.01, 1e-12])('%s: every layer still slips past the others, and the travel is the full one', f => {
		const t = travels(f);
		expect(largest(t)).toBeCloseTo(VIEWER_PARALLAX.amplitude * SHORT, 6);
		expect(new Set(t.map(x => x.toFixed(3))).size).toBe(5);
	});

	it('with a wide lens too', () => {
		expect(largest(travels(0, { focalLength: 384, viewZoomOffset: -2500 }))).toBeCloseTo(VIEWER_PARALLAX.amplitude * SHORT, 6);
	});

	it('it takes the picture as CINEMA has it: the sizes of the layers move by less than 1.5 %', () => {
		const at = { ...viewerOptics({ focalLength: 4560, viewZoomOffset: -4030, layerSpacingFactor: 0 }), cameraZ: restCameraZ(5, null) };
		const flat = buildParallax(layers, { ...at, layerSpacingFactor: 0 }, SHORT, 0.16, 0.7), shown = buildParallax(layers, at, SHORT, 0.16, 0.7);
		shown.layers.forEach((l, i) => expect(Math.abs(l.scale / flat.layers[i].scale - 1)).toBeLessThan(0.015));
	});

	it('any separation that shows is left alone, inverted ones included', () => {
		for (const f of [0.05, 0.2, 1, 2, -0.5]) expect(viewerOptics({ focalLength: 1, viewZoomOffset: 2, layerSpacingFactor: f })).toEqual({ focalLength: 1, viewZoomOffset: 2, layerSpacingFactor: f });
	});

	it('only for showing: the state read from the file keeps its 0', () => {
		expect(stateOf({ shapes: [], layerSpacingFactor: 0 } as unknown as Parameters<typeof stateOf>[0]).layerSpacingFactor).toBe(0);
	});
});
