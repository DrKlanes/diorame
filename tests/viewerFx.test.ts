import { describe, expect, it } from 'vitest';
import { hasViewerFx, viewerFxOf } from '../src/utils/viewerFx';
import { initialState } from '../src/constants/initialState';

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
			grunge: 0.8, particles: { intensity: 0.3, type: 'square', size: 2 }, wiggle: 0.2,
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

	it('the master switch turns them all off', () => {
		expect(hasViewerFx(withFx({ grunge: true, particles: true, wiggle: true }, false))).toBe(false);
	});

	it('leaves out everything else: fog, glow, DoF, chroma, grain, vignette, distortion, riso, pixel art, Super Riso', () => {
		expect(hasViewerFx(withFx({ fog: true, glow: true, dof: true, chromaticAberration: true, grain: true, vignette: true, distortion: true, riso: true, pixelArt: true, superRiso: true }))).toBe(false);
	});
});
