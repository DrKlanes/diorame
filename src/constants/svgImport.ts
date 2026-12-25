// SVG import: what is accepted and how much fits. The reading itself (utils/svgRead/) is loaded on demand.

/** `.svgz` is the same file, gzipped. */
export const isSvgFile = (f: File) => /\.svgz?$/i.test(f.name) || f.type === 'image/svg+xml';

/** An SVG is text: the heaviest illustration tried is 3.3 MB. Also the limit of what a .svgz may grow to. */
export const SVG_MAX_BYTES = 40 * 1024 * 1024;

// How much a drawing holds, measured in Chrome with the CPU slowed down 4 times (tools/svg-import/limits.mjs,
// docs/importar-svg.md): a frame of CINEMA costs about 4.6 ms + 0.21 ms per 1000 points + 3.1 ms per 1000 shapes, and one
// of DRAW a little less. A shape therefore weighs as much as 15 points. 120 000 is 30 frames per second in CINEMA there.
/** Weight of one shape, in points. */
export const SHAPE_WEIGHT = 15;
/** Weight the whole drawing may reach with what comes in. */
export const DRAWING_WEIGHT = 120_000;
/** A logo always fits, however full the drawing is. */
export const ALWAYS_FITS = 12_000;

// What the nodes of the file (utils/originalNodes.ts) may add to a drawing. Each number of a path is about 8 bytes in a .dior and
// each point 26, so three numbers per point is as much again: what comes in never weighs more than twice what it did.
export const NODE_NUMBERS_PER_POINT = 3;
/** Always kept, about 250 KB: small lettering has more nodes than the points it is painted with. */
export const NODE_NUMBERS_ALWAYS = 32_000;

export const weightOf = (shapes: readonly { points: readonly unknown[] }[]): number =>
	shapes.reduce((sum, s) => sum + s.points.length + SHAPE_WEIGHT, 0);
