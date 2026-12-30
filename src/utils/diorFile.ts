import { withInkSeed } from './layerBrush';
import { DIOR_MIME } from './projectMeta';
import { HAND_UNIT, isItsOwnLine, packedHand } from './strokeHand';
import type { buildDiorData } from './diorPayload';
import type { Point, Shape } from '../types/strataTypes';

// The one place a drawing is written to leave the app: a .dior, and what «Enviar al móvil» packs (utils/sendDior.ts).
// tests/diorFile.test.ts keeps it the only one; docs/peso-dior.md. A coordinate has some 15 decimals; what leaves holds the
// ones that count, in the same format. The drawing that is open is not touched.
/** What is painted as it is: an outline, an eraser, and the pressure. Three decimals. */
const UNIT = 1e3;
/** What something else is worked out from. The line a stroke is made again from when its thickness or mode changes: a hand puts
 *  its points so close together that half a thousandth turns the width that hangs from them. And the outline of an imported
 *  vector, which knows its nodes by where its points were (utils/originalNodes.ts), also when it has been made much smaller. Six. */
const UNIT_OF_A_SOURCE = 1e6;

const round = (v: number, unit: number): number => Math.round(v * unit) / unit;
const shortPoints = (points: Point[], unit: number): Point[] => points.map(p => {
	const x = round(p.x, unit), y = round(p.y, unit), pressure = p.pressure === undefined ? undefined : round(p.pressure, UNIT);
	// Short already (it came out of a file written here): a copy of it would only take time.
	if (x === p.x && y === p.y && pressure === p.pressure) return p;
	return pressure === undefined ? { ...p, x, y } : { ...p, x, y, pressure };
});

/** The shape as it leaves. Texts and pictures go as they are: an anchor and four corners weigh nothing. */
function shortShape(shape: Shape, hands: boolean): Shape {
	if (shape.type === 'text' || shape.type === 'image') return shape;
	// An older Ink stroke has no seed: its noise comes out of its own line, so it is taken before that is rounded.
	const { hand, ...rest } = withInkSeed(shape), s: Shape = hands && hand ? { ...rest, hand } : rest;
	const short = { ...s, points: shortPoints(s.points, s.nodes ? UNIT_OF_A_SOURCE : !s.originalPoints && isItsOwnLine(s) ? HAND_UNIT.blob : UNIT) };
	if (s.hand) short.hand = packedHand(s);
	if (s.originalPoints) short.originalPoints = shortPoints(s.originalPoints, UNIT_OF_A_SOURCE);
	if (s.eraserPolygon) short.eraserPolygon = shortPoints(s.eraserPolygon, UNIT);
	return short;
}

type DiorData = ReturnType<typeof buildDiorData>;

/** `hands`: with what Suavizado and Orgánico need to be changed later (utils/strokeHand.ts). A phone that only looks at it does without. */
export const diorText = (data: { shapes: Shape[] }, hands = true): string => JSON.stringify({ ...data, shapes: data.shapes.map(s => shortShape(s, hands)) });
export const diorBlob = (data: DiorData): Blob => new Blob([diorText(data)], { type: DIOR_MIME });
