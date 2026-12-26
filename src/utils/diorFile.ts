import { withInkSeed } from './layerBrush';
import { DIOR_MIME } from './projectMeta';
import type { buildDiorData } from './diorPayload';
import type { Point, Shape } from '../types/strataTypes';

// The one place a .dior is written (tests/diorFile.test.ts keeps it the only one; docs/peso-dior.md). A coordinate has some 15
// decimals; the file holds the ones that count, in the same format. The drawing that is open is not touched.
/** What is painted as it is: an outline, an eraser, and the pressure. */
const DECIMALS = 3;
/** What something else is worked out from. The line a stroke is made again from when its thickness or mode changes: a hand puts
 *  its points so close together that half a thousandth turns the width that hangs from them. And the outline of an imported
 *  vector, which knows its nodes by where its points were (utils/originalNodes.ts), also when it has been made much smaller. */
const DECIMALS_OF_A_SOURCE = 6;

const round = (v: number, decimals: number): number => { const unit = 10 ** decimals; return Math.round(v * unit) / unit; };
const shortPoints = (points: Point[], decimals: number): Point[] => points.map(p => {
	const short = { ...p, x: round(p.x, decimals), y: round(p.y, decimals) };
	if (p.pressure !== undefined) short.pressure = round(p.pressure, DECIMALS);
	return short;
});

/** The shape as the file holds it. Texts and pictures go as they are: an anchor and four corners weigh nothing. */
function shortShape(shape: Shape): Shape {
	if (shape.type === 'text' || shape.type === 'image') return shape;
	// An older Ink stroke has no seed: its noise comes out of its own line, so it is taken before that is rounded.
	const s = withInkSeed(shape), short = { ...s, points: shortPoints(s.points, s.nodes ? DECIMALS_OF_A_SOURCE : DECIMALS) };
	if (s.originalPoints) short.originalPoints = shortPoints(s.originalPoints, DECIMALS_OF_A_SOURCE);
	if (s.eraserPolygon) short.eraserPolygon = shortPoints(s.eraserPolygon, DECIMALS);
	return short;
}

type DiorData = ReturnType<typeof buildDiorData>;

export const diorText = (data: DiorData): string => JSON.stringify({ ...data, shapes: data.shapes.map(shortShape) });
export const diorBlob = (data: DiorData): Blob => new Blob([diorText(data)], { type: DIOR_MIME });
