import { describe, expect, it } from 'vitest';
import { exampleView } from '../src/utils/exampleView';
import { MIN_DRAW_ZOOM } from '../src/utils/formatFrame';

const SCREENS = { 'iPad lying down': [1180, 820], 'iPad upright': [820, 1180], 'large iPad upright': [1024, 1366], 'small laptop': [1366, 768], 'large monitor': [2560, 1440] } as const;

describe('exampleView: the example scene, whole on any screen', () => {
	for (const [name, [w, h]] of Object.entries(SCREENS)) it(name, () => {
		const { zoom, pan } = exampleView(w, h);
		expect(zoom).toBeGreaterThanOrEqual(MIN_DRAW_ZOOM);
		// From the centre of the scene to each side of the screen, in its own measures: the mouse is at -790, and the witch ends at 720.
		expect(w / 2 / zoom).toBeGreaterThanOrEqual(800);
		const below = (h / 2 - pan.y) / zoom, above = (h / 2 + pan.y) / zoom;
		expect(below).toBeLessThanOrEqual(830.001);
		expect(above).toBeGreaterThan(450);
		expect(pan.x).toBe(0);
	});
});
