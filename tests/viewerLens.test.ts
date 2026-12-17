import { describe, expect, it } from 'vitest';
import { viewerLens } from '../src/utils/viewerLens';
import { EXAMPLE_SCENE } from '../src/constants/viewerScenes';
import { flToMm } from '../src/utils/cinematic';

// The lens the diorama viewer opens a drawing with (v3.31.27). 1840 is the 115 mm of the report.
describe('the lens the diorama viewer opens with', () => {
	const at = (drawing: boolean, cinematicType: Parameters<typeof viewerLens>[0]['cinematicType']) =>
		flToMm(viewerLens({ drawing, cinematicType, focalLength: 1840 }));

	it('DRAW opens at 450 mm (v3.31.56), whatever the CINEMA slider holds', () => {
		expect(at(true, 'orbit')).toBe(450);
		expect(at(true, 'zoom')).toBe(450);
	});

	it('so does «Plana», and the example on any screen', () => {
		expect(at(false, 'flat')).toBe(450);
		expect([EXAMPLE_SCENE.opens!.landscape.focalMm, EXAMPLE_SCENE.opens!.portrait.focalMm]).toEqual([450, 450]);
	});

	it('Orbit opens with the lens of the project, and so do Arc, Crane and Truck (v3.31.41): CINEMA draws them with it', () => {
		for (const preset of ['orbit', 'arc', 'crane', 'truck'] as const) expect(at(false, preset)).toBe(115);
	});

	it('every other preset opens at 450 mm too, not with the slider', () => {
		for (const preset of ['forward', 'spiral', 'yoyo', 'pulse', 'twist', 'zoom', 'storytelling'] as const) {
			expect(at(false, preset)).toBe(450);
		}
	});
});
