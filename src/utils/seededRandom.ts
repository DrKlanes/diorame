// mulberry32: the seeded generator of «Capas (ZIP)», the timelapse and renderDior, in one place (v3.28.5).
export const seededRandom = (seed: number) => {
	let s = seed | 0;
	return () => {
		s = s + 0x6D2B79F5 | 0;
		let t = Math.imul(s ^ s >>> 15, 1 | s);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
};

// Fixed seeds of the drawing's look (v3.28.5): the same project gives the same pixels in the live view, in every export
// and in the Lab. The ink texture uses 1, the seed the Lab passes to renderDior (v23.36, L-7).
export const INK_TEXTURE_SEED = 1;
export const GRAIN_NOISE_SEED = 2;
export const PARTICLES_SEED = 3;
// Exported frame i: grain offset under GRAIN_FRAME_SEED + i.
export const GRAIN_FRAME_SEED = 1000;
