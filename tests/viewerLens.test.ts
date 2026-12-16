import { describe, expect, it } from 'vitest';
import { viewerLens } from '../src/utils/viewerLens';
import { CINEMA_VIEW_DEFAULTS } from '../src/constants/cinemaView';
import { DRAW_FOCAL_LENGTH } from '../src/constants/renderConstants';

// The lens the diorama viewer opens a drawing with (v3.31.27). 1840 is the 115 mm of the report.
describe('the lens the diorama viewer opens with', () => {
	const at = (drawing: boolean, cinematicType: Parameters<typeof viewerLens>[0]['cinematicType']) =>
		viewerLens({ drawing, cinematicType, focalLength: 1840 });

	it('DRAW opens with the lens of DRAW, whatever the CINEMA slider holds', () => {
		expect(at(true, 'orbit')).toBe(DRAW_FOCAL_LENGTH);
		expect(at(true, 'zoom')).toBe(DRAW_FOCAL_LENGTH);
	});

	it('«Plana» opens with the lens of DRAW', () => {
		expect(at(false, 'flat')).toBe(DRAW_FOCAL_LENGTH);
	});

	it('Orbit opens with the lens of the project, and so do Arc, Crane and Truck (v3.31.41): CINEMA draws them with it', () => {
		for (const preset of ['orbit', 'arc', 'crane', 'truck'] as const) expect(at(false, preset)).toBe(1840);
	});

	it('every other preset opens with the first-view lens, not the slider', () => {
		for (const preset of ['forward', 'spiral', 'yoyo', 'pulse', 'twist', 'zoom', 'storytelling'] as const) {
			expect(at(false, preset)).toBe(CINEMA_VIEW_DEFAULTS.focalLength);
		}
	});
});
