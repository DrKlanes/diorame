import { describe, expect, it } from 'vitest';
import { hasViewerFx, NO_FX_PICK, viewerFxOf, viewerFxPickOf, viewerFxWith } from '../src/utils/viewerFx';
import { initialState } from '../src/constants/initialState';
import { viewerDofAmount, viewerDofFocus, VIEWER_DOF_HOLD } from '../src/utils/viewerDof';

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

	it('the focus starts on the front layer, reaches each one in turn and comes back; a layer in focus is sharp, far ones fully soft', () => {
		const layers = [0, 1, 2, 3];   // positions from the front
		// A pinned backdrop (position 3 here) is not a stop: the focus turns back at the last free layer.
		expect(viewerDofFocus(3 * VIEWER_DOF_HOLD, [0, 1, 2])).toBeCloseTo(1, 9);
		expect(viewerDofFocus(0, layers)).toBe(0);
		expect(viewerDofFocus(VIEWER_DOF_HOLD, layers)).toBeCloseTo(1, 9);
		expect(viewerDofFocus(3 * VIEWER_DOF_HOLD, layers)).toBeCloseTo(3, 9);
		expect(viewerDofFocus(4 * VIEWER_DOF_HOLD, layers)).toBeCloseTo(2, 9);
		expect(viewerDofFocus(5, [])).toBe(0);
		expect(viewerDofAmount(2, 2)).toBe(0);
		expect(viewerDofAmount(2, 2.2)).toBe(0);
		expect(viewerDofAmount(0, 3)).toBe(1);
		// Softer the further from the focus.
		const near = viewerDofAmount(1, 2), further = viewerDofAmount(0, 2);
		expect(near).toBeGreaterThan(0.05);
		expect(further).toBeGreaterThan(near);
		expect(further).toBeLessThan(1);
	});

	it('the master switch turns them all off', () => {
		expect(hasViewerFx(withFx({ grunge: true, particles: true, wiggle: true }, false))).toBe(false);
	});

	it('leaves out everything else: fog, glow, chroma, grain, vignette, distortion, riso, pixel art, Super Riso', () => {
		expect(hasViewerFx(withFx({ fog: true, glow: true, chromaticAberration: true, grain: true, vignette: true, distortion: true, riso: true, pixelArt: true, superRiso: true }))).toBe(false);
	});
});
