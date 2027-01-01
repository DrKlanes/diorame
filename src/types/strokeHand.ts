import type { BrushMode } from './strataTypes';

/** x' = a·x + b·y + e, y' = c·x + d·y + f. */
export type Affine = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/**
 * What the hand did before it was smoothed or made to tremble, so that Suavizado and Orgánico can be put on and taken off
 * later (utils/strokeHand.ts, docs/trazo-vivo.md). Its points stay where they were drawn, and what has moved the shape since
 * is kept beside them. Older apps carry it without reading it.
 */
export type StrokeHand = {
	/** What it wears now. Absent: the hand as it was. */
	on?: 'smooth' | 'organic';
	/** The samples, x and y in turns; in a file, packed (utils/packedNumbers.ts). Of a recognized shape, its clean outline. Absent: the line of the shape is the hand. */
	xy?: readonly number[] | string;
	/** CSS px of the screen in one unit of the layer, as it was drawn. */
	px: number;
	/** Blob: the phase of the tremor of Orgánico at each sample; or only at the first, when it has never trembled. Of a recognized shape, a corner,
	 *  that comes twice, counts once, and -1 is a point of its outline where the tremor left none. */
	phase?: number | readonly number[] | string;
	/** Pincel: how far Suavizado reaches in it, in those px, and the mode and the thickness its line was made for. A recognized shape has the same
	 *  line in every mode, and says none. */
	reach?: number;
	mode?: BrushMode;
	thick?: number;
	/** Pincel: from where it was drawn to where its outline was last made. Absent: the same place. */
	made?: Affine;
	/** And from there (Blob: from where it was drawn) to where it is. Absent: the same place. */
	moved?: Affine;
	/** With `moved`: the thickness its outline was made with. */
	wide?: number;
};
