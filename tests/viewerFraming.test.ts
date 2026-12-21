// How a drawing opens on another screen (v3.31.51): a framing sent from the computer, and the example's own, wherever it
// comes from. The example is the REAL file, through the REAL reducer and the REAL payload of the «Diorama» button.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { framingOn, PAN_GRAB, PAN_SLACK, panReach, VIEWER_MAX_ZOOM, type SentFraming } from '../src/utils/viewerFraming';
import { EXAMPLE_SCENE, exampleOpensOf } from '../src/constants/viewerScenes';
import { appReducer } from '../src/state/appReducer';
import { initialState } from '../src/constants/initialState';
import { buildAutosaveData } from '../src/utils/diorPayload';
import type { DiorProject } from '../src/components/strata/canvas/diorRender';

const PHONE = 9 / 19.5, TABLET = 4 / 3;
const INK = 1.3127;   // the example's, measured on screen
/** What of the drawing is on screen: its edges, 0–1 across the ink. */
const seen = (f: { zoom: number; x: number; y: number }, screen: number, ink: number) => {
	const fit = Math.max(screen / ink, 1) * f.zoom, w = screen / (ink * fit), h = 1 / fit;
	return { left: f.x - w / 2, right: f.x + w / 2, top: f.y - h / 2, bottom: f.y + h / 2 };
};

describe('a framing on a screen of another shape', () => {
	it('on one like it, it is the same', () => {
		for (const f of [{ zoom: 2.4, x: 0.31, y: 0.6 }, { zoom: 1, x: 0.5, y: 0.5 }, { zoom: 0.8, x: 0.5, y: 0.5 }, { zoom: 1.5, x: 0.2, y: 0.69 }]) {
			const there = framingOn({ ...f, screen: PHONE, ink: INK }, PHONE);
			expect(there.zoom).toBeCloseTo(f.zoom, 10); expect(there.x).toBeCloseTo(f.x, 10); expect(there.y).toBeCloseTo(f.y, 10);
		}
	});

	it("gives the example's tablet framing from the phone's, and back, to within 5 %: both were chosen by eye", () => {
		const { portrait, landscape } = EXAMPLE_SCENE.opens!, phone = 384 / 757, tablet = 1152 / 792;   // Pixel 8a and iPad, less the frame
		expect(Math.abs(framingOn({ ...portrait, screen: phone, ink: INK }, tablet).zoom / landscape.zoom - 1)).toBeLessThan(0.05);
		expect(Math.abs(framingOn({ ...landscape, screen: tablet, ink: INK }, phone).zoom / portrait.zoom - 1)).toBeLessThan(0.05);
	});

	it('a screen that was full of drawing stays full; one that showed an edge may', () => {
		const full: SentFraming = { zoom: 4, x: 0.577, y: 0.742, screen: TABLET, ink: INK };
		const on = seen(full, TABLET, INK);
		expect(Math.min(on.left, on.top)).toBeGreaterThanOrEqual(0); expect(Math.max(on.right, on.bottom)).toBeLessThanOrEqual(1);
		for (const [x, y] of [[0.14, 0.14], [0.86, 0.86], [0.577, 0.742]]) {
			const there = seen(framingOn({ ...full, x, y }, PHONE), PHONE, INK);
			expect(Math.min(there.left, there.top)).toBeGreaterThanOrEqual(-1e-9); expect(Math.max(there.right, there.bottom)).toBeLessThanOrEqual(1 + 1e-9);
		}
		expect(seen(framingOn({ ...full, y: 0.89 }, PHONE), PHONE, INK).bottom).toBeGreaterThan(1);
	});

	it('whatever comes, the drawing is on screen and the fingers could have got there', () => {
		for (const screen of [0.2, PHONE, 1, TABLET, 4]) for (const ink of [0.05, 1, 30]) for (const zoom of [0.01, 1, 100]) for (const at of [-100, 0.5, 100]) {
			const there = framingOn({ zoom, x: at, y: at, screen: TABLET, ink }, screen), s = seen(there, screen, ink);
			expect(there.zoom).toBeGreaterThan(0); expect(there.zoom).toBeLessThanOrEqual(VIEWER_MAX_ZOOM);
			expect(s.left < 1 && s.right > 0 && s.top < 1 && s.bottom > 0, JSON.stringify({ screen, ink, zoom, at })).toBe(true);
		}
	});
});

describe('the example, wherever it comes from', () => {
	const file = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
	const open = () => appReducer(initialState, { type: 'LOAD_PROJECT', payload: file });
	const sent = (state: ReturnType<typeof open>) => JSON.parse(JSON.stringify(buildAutosaveData(state))) as DiorProject;

	it('opens on the wizard as a file, from the editor, and on the device it is sent to', () => {
		expect(exampleOpensOf(file)).toBe(EXAMPLE_SCENE.opens);
		expect(exampleOpensOf(sent(open()))).toBe(EXAMPLE_SCENE.opens);
	});

	it('drawn over, or with a window of its own, it opens as any other drawing', () => {
		const state = open(), p = sent(state);
		expect(exampleOpensOf(sent({ ...state, shapes: state.shapes.slice(1) }))).toBeNull();
		expect(exampleOpensOf(sent({ ...state, shapes: state.shapes.filter((_, i) => i !== 9) }))).toBeNull();
		expect(exampleOpensOf({ ...p, format: { rect: { x: 0, y: 0, w: 10, h: 10 } } })).toBeNull();
		expect(exampleOpensOf({ ...p, cinemaStage: { w: 800, h: 600, live: true } })).toBeNull();
		expect(exampleOpensOf({ ...p, cinemaStage: { w: 800, h: 600 } })).toBe(EXAMPLE_SCENE.opens);
		expect(exampleOpensOf({ ...p, cinematicType: 'orbit', cinemaStage: { w: 800, h: 600 } })).toBeNull();
	});

	it('what is not a drawing is not the example', () => {
		for (const shapes of [undefined, null, 'x', [], Array(2369).fill(null)]) expect(exampleOpensOf({ shapes } as unknown as DiorProject)).toBeNull();
	});
});

// v3.31.70: zoomed out, the drawing goes anywhere on the screen; a larger one keeps the limit it had.
describe('how far the drawing can be moved', () => {
	it('filling the screen or closer: what it has beyond the edge, plus the slack, as before', () => {
		expect(panReach(2000, 1000, 800, 2)).toBeCloseTo(500 + 800 * PAN_SLACK, 10);
		expect(panReach(1000, 1000, 800, 1)).toBeCloseTo(800 * PAN_SLACK, 10);
	});

	it('zoomed out: anywhere on the screen, with a part of it still in sight', () => {
		expect(panReach(400, 1000, 800, 0.5)).toBeCloseTo(700 - 800 * PAN_GRAB, 10);
		expect(panReach(100, 1000, 800, 0.5)).toBeCloseTo(500, 10);   // smaller than the grab: half of it stays
	});

	it('opens without a jump just under 1', () => {
		expect(panReach(990, 1000, 800, 0.999) - panReach(990, 1000, 800, 1)).toBeLessThan(5);
	});

	it('a zoomed-out drawing put near a corner stays there on the same screen, and in sight on any other', () => {
		const sent: SentFraming = { zoom: 0.5, x: 0.9, y: 1.3, screen: PHONE, ink: INK };
		const same = framingOn(sent, PHONE);
		expect(same.x).toBeCloseTo(sent.x, 10); expect(same.y).toBeCloseTo(sent.y, 10);
		for (const screen of [TABLET, 1 / TABLET, 16 / 9]) {
			const there = seen(framingOn(sent, screen), screen, INK);
			expect(there.left).toBeLessThan(1); expect(there.top).toBeLessThan(1);
			expect(there.right).toBeGreaterThan(0); expect(there.bottom).toBeGreaterThan(0);
		}
	});
});
