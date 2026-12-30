import { describe, expect, it } from 'vitest';
import { exportedLayerCount, shownInPicture } from '../src/components/strata/canvas/layersZip';
import { BASE_DEPTH_STEP } from '../src/constants/layers';

const at = (layer: number) => layer * -BASE_DEPTH_STEP;
const still = { hiddenLayers: [1], isAnimationMode: false, currentLayerIndex: 0, locked3DLayers: [3] };

describe('what a picture of DRAW shows', () => {
	const shown = (s: typeof still) => [0, 1, 2, 3].filter(i => shownInPicture(s)(at(i)));
	it('every layer but the hidden ones', () => expect(shown(still)).toEqual([0, 2, 3]));
	it('in an animation, the frame and the pinned ones', () => {
		expect(shown({ ...still, isAnimationMode: true })).toEqual([0, 3]);
		expect(shown({ ...still, isAnimationMode: true, currentLayerIndex: 1 })).toEqual([3]);
	});
	it('the same ones the layers in a ZIP count', () => {
		const shapes = [0, 1, 2, 3].map(i => ({ zIndex: at(i) }));
		for (const isAnimationMode of [false, true]) for (const currentLayerIndex of [0, 1, 2, 3]) {
			const s = { ...still, isAnimationMode, currentLayerIndex };
			expect(exportedLayerCount({ ...s, shapes })).toBe(shown(s).length);
		}
	});
});
