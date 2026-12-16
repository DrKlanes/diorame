import { describe, expect, it } from 'vitest';
import { hasViewerFx, NO_FX_PICK, viewerFxOf, viewerFxPickOf, viewerFxWith } from '../src/utils/viewerFx';
import { initialState } from '../src/constants/initialState';
import { viewerDofRadius, viewerDofStart, VIEWER_DOF_GAIN, VIEWER_DOF_MAX, VIEWER_DOF_SHARP_PX } from '../src/utils/viewerDof';

// Which of a drawing's FX the diorama viewer plays (v3.31.30).
describe('the FX the diorama viewer plays', () => {
	const withFx = (enabled: Partial<typeof initialState.postProcessingEnabled>, master = true) => viewerFxOf({
		fxMasterEnabled: master,
		postProcessing: { ...initialState.postProcessing, grungeIntensity: 0.8, wiggle: 0.2, particles: 0.3, particleType: 'square', particleSize: 2 },
		postProcessingEnabled: { ...initialState.postProcessingEnabled, ...enabled },
	});

	it('a drawing with no FX on plays none', () => {
		expect(hasViewerFx(withFx({}))).toBe(false);
	});

	it('takes grunge, particles and wiggle with the values of the panel', () => {
		expect(withFx({ grunge: true, particles: true, wiggle: true })).toEqual({
			grunge: 0.8, particles: { intensity: 0.3, type: 'square', size: 2 }, wiggle: 0.2, dof: null,
		});
	});

	it('particles at intensity 0 are not played (the editor draws none either)', () => {
		const fx = viewerFxOf({ fxMasterEnabled: true, postProcessing: { ...initialState.postProcessing, particles: 0 }, postProcessingEnabled: { ...initialState.postProcessingEnabled, particles: true } });
		expect(hasViewerFx(fx)).toBe(false);
	});

	it('odd particle values in a file are brought to something drawable', () => {
		const odd = (postProcessing: object) => viewerFxOf({ fxMasterEnabled: true, postProcessing: { ...initialState.postProcessing, particles: 0.5, ...postProcessing } as typeof initialState.postProcessing, postProcessingEnabled: { ...initialState.postProcessingEnabled, particles: true } }).particles;
		expect(odd({ particleSize: -1 })!.size).toBe(1);
		expect(odd({ particleSize: 'big' })!.size).toBe(1);
		expect(odd({ particleSize: 400 })!.size).toBe(10);
		expect(odd({ particleType: 'star' })!.type).toBe('stroke');
		expect(odd({ particles: 7 })!.intensity).toBe(1);
		expect(odd({ particles: 'many' })).toBeNull();
	});

	it('whoever looks can turn on an FX the drawing has off, with the drawing\'s values or a usable default (v3.31.34)', () => {
		const state = { fxMasterEnabled: false, postProcessing: { ...initialState.postProcessing, particles: 0, particleType: 'circle' as const, grungeIntensity: 0.8 }, postProcessingEnabled: initialState.postProcessingEnabled };
		expect(viewerFxPickOf(state)).toEqual(NO_FX_PICK);
		const fx = viewerFxWith(state, { grunge: true, particles: true, wiggle: false, dof: false });
		expect(fx.grunge).toBe(0.8);
		expect(fx.particles).toEqual({ intensity: 0.5, type: 'circle', size: initialState.postProcessing.particleSize ?? 1 });
		expect(fx.wiggle).toBeNull();
	});

	it('depth of field (v3.31.35): on when the drawing has it on, or when asked for', () => {
		expect(withFx({ dof: true }).dof).toBe(true);
		expect(viewerFxWith({ fxMasterEnabled: true, postProcessing: initialState.postProcessing, postProcessingEnabled: initialState.postProcessingEnabled }, { ...NO_FX_PICK, dof: true }).dof).toBe(true);
	});

	it('one layer in focus (v3.31.38): it is sharp, the others soften with their distance in depth, more in front than behind', () => {
		const side = 1000;
		expect(viewerDofRadius(1, 1, side)).toBe(0);
		// A neighbour too close to tell is drawn sharp: a blur under the threshold only costs.
		expect(viewerDofRadius(1.05, 1, side)).toBe(0);
		const near = viewerDofRadius(1.3, 1, side), further = viewerDofRadius(1.8, 1, side);
		expect(near).toBeGreaterThan(VIEWER_DOF_SHARP_PX);
		expect(further).toBeGreaterThan(near);
		expect(viewerDofRadius(1.3, 1, side)).toBeCloseTo(VIEWER_DOF_GAIN * 0.3 * side, 9);
		// The same step of depth blurs more in front of the focus than behind it (scale = focal ÷ distance).
		const focal = 4800, d0 = 4000, step = 450;
		const front = viewerDofRadius(focal / (d0 - 2 * step), focal / d0, side), behind = viewerDofRadius(focal / (d0 + 2 * step), focal / d0, side);
		expect(front).toBeGreaterThan(behind);
		// Never past the cap, and nothing odd from odd numbers.
		expect(viewerDofRadius(30, 1, side)).toBeCloseTo(VIEWER_DOF_MAX * side, 9);
		expect(viewerDofRadius(0, 1, side)).toBe(0);
		expect(viewerDofRadius(1, 0, side)).toBe(0);
	});

	it('the focus starts on the layer of the point of interest, else on the middle one', () => {
		expect(viewerDofStart([0, 1, 2, 3, 4], null)).toBe(2);
		expect(viewerDofStart([0, 1, 2, 3], null)).toBe(1);
		expect(viewerDofStart([0, 2, 5, 9], 9)).toBe(9);
		// A point of interest on a layer that is not there (hidden, empty): the nearest one that is.
		expect(viewerDofStart([0, 2, 5, 9], 6)).toBe(5);
		expect(viewerDofStart([], 3)).toBe(0);
	});

	it('the master switch turns them all off', () => {
		expect(hasViewerFx(withFx({ grunge: true, particles: true, wiggle: true }, false))).toBe(false);
	});

	it('leaves out everything else: fog, glow, chroma, grain, vignette, distortion, riso, pixel art, Super Riso', () => {
		expect(hasViewerFx(withFx({ fog: true, glow: true, chromaticAberration: true, grain: true, vignette: true, distortion: true, riso: true, pixelArt: true, superRiso: true }))).toBe(false);
	});
});
