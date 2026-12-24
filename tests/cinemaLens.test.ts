import { describe, expect, it } from 'vitest';
import { appReducer, initialState } from '../src/components/strata/StrataContext';
import { orbitDragZoomOffset } from '../src/components/strata/canvas/pointerMath';
import { CINEMA_VIEW_DEFAULTS, FOCAL_MM_RANGE, LONG_LENS_FL, LONG_LENS_MM, VIEW_ZOOM_RANGE } from '../src/constants/cinemaView';
import { distanceRange, distanceReach, effectsFocalLength, fogDepth, LENS_SLIDER_STEPS, mmToSlider, NAMED_LENSES, sliderToMm } from '../src/utils/cinemaLens';
import { flToMm, mmToFl } from '../src/utils/cinematic';

const MM = Array.from({ length: FOCAL_MM_RANGE.max - FOCAL_MM_RANGE.min + 1 }, (_, i) => FOCAL_MM_RANGE.min + i);

describe('the long lenses of CINEMA', () => {
	it('up to 300 mm nothing changes: the same travel, and fog and DoF with the lens as it is', () => {
		expect(mmToFl(LONG_LENS_MM)).toBe(LONG_LENS_FL);
		for (const mm of MM.filter(v => v <= LONG_LENS_MM)) {
			expect(distanceReach(mmToFl(mm))).toBe(1);
			expect(distanceRange(mmToFl(mm))).toEqual(VIEW_ZOOM_RANGE);
			expect(effectsFocalLength(mmToFl(mm), 'arc')).toBe(mmToFl(mm));
		}
	});

	it('the distance frames as wide at 600 mm as at 300', () => {
		// Scale of the plane 1200 ahead of the camera's own distance, as Arc and Órbita stand.
		const scale = (mm: number) => mmToFl(mm) / (mmToFl(mm) - 1200 - distanceRange(mmToFl(mm)).min);
		expect(scale(600)).toBeLessThan(scale(300));
	});

	it('fog and DoF stay as at 300 mm past it, except in the Zoom preset, which sweeps its own lens', () => {
		expect(effectsFocalLength(mmToFl(600), 'arc')).toBe(LONG_LENS_FL);
		expect(effectsFocalLength(40000, 'zoom')).toBe(40000);
	});

	it('the fog of a scene framed whole is the same at 600 mm as at 300, and pinned layers keep theirs', () => {
		const far = (mm: number) => { const d = distanceRange(mmToFl(mm)).min; return fogDepth(mmToFl(mm), 'arc', -900 - d, d); };
		expect(far(600)).toBe(far(300));
		expect(fogDepth(mmToFl(240), 'arc', 700, -5000)).toBe(mmToFl(240) + 700);
		expect(fogDepth(mmToFl(600), 'arc', -450, 0)).toBe(LONG_LENS_FL - 450);
	});

	it('in storytelling, whose camera takes the distance out, the distance does not change the fog', () => {
		const fog = (travel: number) => fogDepth(mmToFl(600), 'storytelling', 900, travel);
		for (const travel of [-10000, -7500, -5000, 0, 4000]) expect(fog(travel)).toBe(LONG_LENS_FL + 900);
	});

	it('a shorter lens brings the distance back inside its travel; a value of its own is not touched', () => {
		const at = (mm: number, viewZoomOffset: number) => ({ ...initialState, focalLength: mmToFl(mm), viewZoomOffset });
		const to = (mm: number, s: typeof initialState) => appReducer(s, { type: 'SET_FOCAL_LENGTH', payload: mmToFl(mm) }).viewZoomOffset;
		expect(to(300, at(600, distanceRange(mmToFl(600)).max))).toBe(VIEW_ZOOM_RANGE.max);
		expect(to(24, at(600, distanceRange(mmToFl(600)).min))).toBe(VIEW_ZOOM_RANGE.min);
		expect(to(50, at(600, -2500))).toBe(-2500);
		expect(to(600, at(300, -2500))).toBe(-2500);
	});

	it('the distance chosen with a long lens is found again on coming back to it, until another one is chosen', () => {
		const lens = (mm: number) => ({ type: 'SET_FOCAL_LENGTH', payload: mmToFl(mm) }) as const;
		const distance = (payload: number) => ({ type: 'SET_VIEW_ZOOM_OFFSET', payload }) as const;
		const go = (...actions: (ReturnType<typeof lens> | ReturnType<typeof distance>)[]) =>
			actions.reduce((s, a) => appReducer(s, a), { ...initialState, focalLength: mmToFl(600) });
		const min = (mm: number) => distanceRange(mmToFl(mm)).min;

		expect(go(distance(-9000), lens(24)).viewZoomOffset).toBe(-5000);
		expect(go(distance(-9000), lens(500), lens(24), lens(240), lens(450)).viewZoomOffset).toBe(min(450));
		expect(go(distance(-9000), lens(500), lens(24), lens(240), lens(600)).viewZoomOffset).toBe(-9000);
		expect(go(distance(3500), lens(24), lens(600)).viewZoomOffset).toBe(3500);
		// Moved by hand on the short lens, even to where it already was: that is the one chosen now.
		expect(go(distance(-9000), lens(24), distance(-5000), lens(600)).viewZoomOffset).toBe(-5000);
		// Another drawing knows nothing of it.
		const cleared = appReducer(go(distance(-9000), lens(24)), { type: 'CLEAR_CANVAS' });
		expect(appReducer(cleared, lens(600)).viewZoomOffset).toBe(cleared.viewZoomOffset);
	});

	it('the gestures of Órbita reach the limits of the lens', () => {
		expect(orbitDragZoomOffset(0, 1e6, mmToFl(300))).toBe(VIEW_ZOOM_RANGE.min);
		expect(orbitDragZoomOffset(0, 1e6, mmToFl(600))).toBe(distanceRange(mmToFl(600)).min);
	});

	it('the slider ends at 24 and 600 mm, and one step always moves the lens', () => {
		expect([sliderToMm(0), sliderToMm(LENS_SLIDER_STEPS)]).toEqual([24, 600]);
		for (const mm of MM) {
			const shown = Math.round(mmToSlider(mm));
			if (shown < LENS_SLIDER_STEPS) expect(sliderToMm(shown + 1)).toBeGreaterThan(mm);
			if (shown > 0) expect(sliderToMm(shown - 1)).toBeLessThan(mm);
			expect(flToMm(mmToFl(mm))).toBe(mm);
		}
	});

	it('the slider stops on the lenses photographers name, 240 among them', () => {
		const stops = Array.from({ length: LENS_SLIDER_STEPS + 1 }, (_, i) => sliderToMm(i));
		expect(NAMED_LENSES).toContain(flToMm(CINEMA_VIEW_DEFAULTS.focalLength));
		for (const mm of NAMED_LENSES) expect(stops).toContain(mm);
	});
});
