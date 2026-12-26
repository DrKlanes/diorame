import { describe, expect, it } from 'vitest';
import { hasViewerFx, NO_FX_PICK, viewerFxOf, viewerFxPickOf, viewerFxToOpen, viewerFxWith } from '../src/utils/viewerFx';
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
			grunge: 0.8, particles: { intensity: 0.3, type: 'square', size: 2 }, wiggle: 0.2, ink: false, vignette: null,
		});
	});

	it('«Tinta viva» plays when the drawing has it on (v3.55.0)', () => {
		expect(withFx({ livingInk: true }).ink).toBe(true);
		expect(hasViewerFx(withFx({ livingInk: true }))).toBe(true);
		expect(withFx({ livingInk: true }, false).ink).toBe(false);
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
		const fx = viewerFxWith(state, { ...NO_FX_PICK, grunge: true, particles: true });
		expect(fx.grunge).toBe(0.8);
		expect(fx.particles).toEqual({ intensity: 0.5, type: 'circle', size: initialState.postProcessing.particleSize ?? 1 });
		expect(fx.wiggle).toBeNull();
	});

	it('particles the drawing has off play at the middle strength at least; on, at the drawing\'s own (v3.31.56)', () => {
		const at = (particles: number, on: boolean) => viewerFxWith({ fxMasterEnabled: true, postProcessing: { ...initialState.postProcessing, particles }, postProcessingEnabled: { ...initialState.postProcessingEnabled, particles: on } }, { ...NO_FX_PICK, particles: true }).particles!.intensity;
		expect([at(0.1, false), at(0.8, false), at(0.1, true)]).toEqual([0.5, 0.8, 0.1]);
	});

	it('on a phone or a tablet, a drawing that is not from its editor opens with the three (v3.31.56)', () => {
		const all = { ...NO_FX_PICK, grunge: true, particles: true, wiggle: true }, one = { ...NO_FX_PICK, grunge: true };
		expect(viewerFxToOpen(NO_FX_PICK, { guest: true, calm: false })).toEqual(all);
		expect(viewerFxToOpen(one, { guest: true, calm: false })).toEqual(all);
		expect(viewerFxToOpen(one, { guest: false, calm: false })).toEqual(one);
		expect(viewerFxToOpen(null, { guest: false, calm: false })).toEqual(NO_FX_PICK);
	});

	it('a drawing sent to the table opens with what the computer chose (v3.32.2): the viewer is its preview', () => {
		const sent = { grunge: true, particles: false, wiggle: false, shadow: true, marks: false, spread: 1 };
		expect(viewerFxToOpen(NO_FX_PICK, { guest: true, calm: false, sent })).toEqual({ ...NO_FX_PICK, grunge: true });
		expect(viewerFxToOpen(NO_FX_PICK, { guest: true, calm: true, sent })).toEqual(NO_FX_PICK);
	});

	it('reopened after a reload, a drawing plays what it was left with, whatever sent it and whatever the system asks (v3.32.5)', () => {
		const sent = { grunge: true, particles: true, wiggle: true, shadow: true, marks: true, spread: 1 }, left = { ...sent, wiggle: false };
		for (const calm of [true, false]) expect(viewerFxToOpen(null, { guest: true, calm, sent, left })).toEqual({ ...NO_FX_PICK, grunge: true, particles: true });
		expect(viewerFxToOpen(null, { guest: true, calm: false, left: null })).toEqual({ ...NO_FX_PICK, grunge: true, particles: true, wiggle: true });
	});

	it('none of them opens on for whoever asks the system for less motion', () => {
		for (const guest of [true, false]) expect(viewerFxToOpen({ grunge: true, particles: true, wiggle: true, ink: true, vignette: true }, { guest, calm: true })).toEqual(NO_FX_PICK);
	});

	it('«Tinta viva», which only the table plays, opens as the drawing has it, also for a guest', () => {
		const opens = (own: boolean, on: Partial<Parameters<typeof viewerFxToOpen>[1]> = {}) => viewerFxToOpen({ ...NO_FX_PICK, ink: own }, { guest: true, calm: false, ...on }).ink;
		expect([opens(true), opens(false), opens(true, { guest: false })]).toEqual([true, false, true]);
		// Chosen on the computer or left so here; from a version that could not choose it, the drawing's.
		const pick = { grunge: true, particles: true, wiggle: true, shadow: true, marks: true, spread: 1 };
		for (const from of ['sent', 'left'] as const) expect([opens(false, { [from]: { ...pick, ink: true } }), opens(true, { [from]: { ...pick, ink: false } }), opens(true, { [from]: pick }), opens(false, { [from]: pick })]).toEqual([true, false, true, false]);
		// Less motion: off, as the rest, until it is turned on here.
		expect([opens(true, { calm: true, sent: { ...pick, ink: true } }), opens(true, { calm: true, left: { ...pick, ink: true } }), opens(true, { calm: true, left: pick })]).toEqual([false, true, false]);
		expect(viewerFxPickOf({ fxMasterEnabled: true, postProcessing: initialState.postProcessing, postProcessingEnabled: { ...initialState.postProcessingEnabled, livingInk: true } }).ink).toBe(true);
		expect(viewerFxPickOf({ fxMasterEnabled: false, postProcessing: initialState.postProcessing, postProcessingEnabled: { ...initialState.postProcessingEnabled, livingInk: true } }).ink).toBe(false);
	});

	it('the vignette opens off everywhere, even where the drawing has it on (v3.31.71)', () => {
		const own = { ...NO_FX_PICK, vignette: true };
		for (const guest of [true, false]) expect(viewerFxToOpen(own, { guest, calm: false }).vignette).toBe(false);
	});

	it('turned on, the vignette plays at the drawing\'s amount, at the middle one at least', () => {
		const at = (vignette: number, on: boolean) => viewerFxWith({ fxMasterEnabled: true, postProcessing: { ...initialState.postProcessing, vignette }, postProcessingEnabled: { ...initialState.postProcessingEnabled, vignette: on } }, { ...NO_FX_PICK, vignette: true }).vignette;
		expect([at(0.2, true), at(0.2, false), at(0.8, false), at(7, true), at(NaN, true)]).toEqual([0.5, 0.5, 0.8, 1, 0.5]);
		expect(viewerFxWith({ fxMasterEnabled: true, postProcessing: initialState.postProcessing, postProcessingEnabled: initialState.postProcessingEnabled }, NO_FX_PICK).vignette).toBeNull();
	});

	it('the master switch turns them all off', () => {
		expect(hasViewerFx(withFx({ grunge: true, particles: true, wiggle: true }, false))).toBe(false);
	});

	it('leaves out everything else: fog, glow, DoF, chroma, grain, distortion, riso, pixel art, Super Riso', () => {
		expect(hasViewerFx(withFx({ fog: true, glow: true, dof: true, chromaticAberration: true, grain: true, distortion: true, riso: true, pixelArt: true, superRiso: true }))).toBe(false);
	});
});
