// How a heavy drawing is shared out in its safety copy (utils/autosave.ts). IndexedDB copies whatever it is given there and
// then, on the main thread: 3 000 strokes took 115 ms after each one, and five times that on a slow computer. So the shapes
// go in blocks, each stored once and never written again, and the record says which ones and in what order. The last shapes
// go in the record itself: after a stroke, they are all that is written.
//
// Nothing changes a shape in place, so the same object is the same shape (tests/shapesInPlace.test.ts).
import type { Shape } from '../types/strataTypes';
import { handPoints } from './handWeight';

export type Block = { key: string; shapes: readonly Shape[] };
/** A block already stored, or a run of shapes that is in none. */
type Part = Block | Shape[];

/** Points in a block: 1 ms on a desktop and 6 with its CPU at a quarter. Smaller ones make WebKit slow, which takes some 13 ms
 *  to store each, whatever its size. Much bigger ones, and Chrome may lose what a page writes on its way out: a record of
 *  30 000 points now and then, and one of 360 000 five times out of six (docs/autoguardado-ligero.md). */
export const BLOCK_POINTS = 10_000;

function weigh(shapes: readonly Shape[]): number {
	let points = 0;
	for (const s of shapes) points += 10 + (s.points?.length ?? 0) + (s.originalPoints?.length ?? 0) + (s.eraserPolygon?.length ?? 0) + handPoints(s.hand);
	return points;
}
/** Written whole, in the record, as every drawing was until there were blocks. */
export const isLight = (shapes: readonly Shape[]) => weigh(shapes) < BLOCK_POINTS;
const isLoose = (part: Part | undefined): part is Shape[] => Array.isArray(part);
const isSmall = (part: Part | undefined): part is Block => !!part && !isLoose(part) && weigh(part.shapes) < BLOCK_POINTS / 2;

/** The drawing in order, in as many of the blocks already stored as still are a run of it. */
function share(shapes: readonly Shape[], stored: Iterable<Block>): Part[] {
	const starts = new Map<Shape, Block>();
	for (const block of stored) starts.set(block.shapes[0], block);
	const parts: Part[] = [];
	const add = (part: Part) => {
		const last = parts.at(-1);
		// A small block next to loose shapes goes in with them: otherwise every change would leave one more behind.
		if (isLoose(part) && isSmall(last)) parts[parts.length - 1] = [...last.shapes, ...part];
		else if (isLoose(last) && (isLoose(part) || isSmall(part))) parts[parts.length - 1] = last.concat(isLoose(part) ? part : part.shapes);
		else parts.push(part);
	};
	let loose = 0;
	for (let i = 0; i < shapes.length;) {
		const block = starts.get(shapes[i]);
		if (!block?.shapes.every((s, k) => s === shapes[i + k])) { i++; continue; }
		if (i > loose) add(shapes.slice(loose, i));
		add(block);
		loose = i += block.shapes.length;
	}
	if (loose < shapes.length) add(shapes.slice(loose));
	return parts;
}

function cut(shapes: Shape[]): Shape[][] {
	const blocks: Shape[][] = [[]];
	let points = 0;
	for (const shape of shapes) {
		if (points >= BLOCK_POINTS) { blocks.push([]); points = 0; }
		blocks.at(-1)!.push(shape);
		points += weigh([shape]);
	}
	return blocks;
}

/** What its record keeps: the blocks in order, those not stored yet as just their shapes, and the last shapes. */
export function forRecord(shapes: readonly Shape[], stored: Iterable<Block>): { blocks: Part[]; last: Shape[] } {
	if (isLight(shapes)) return { blocks: [], last: [...shapes] };
	const blocks = share(shapes, stored).flatMap((part): Part[] => (isLoose(part) ? cut(part) : [part])), last = blocks.at(-1);
	return isLoose(last) && isLight(last) ? { blocks: blocks.slice(0, -1), last } : { blocks, last: [] };
}

/** The blocks still to be stored. */
export const missing = (shapes: readonly Shape[], stored: Iterable<Block>): Shape[][] => forRecord(shapes, stored).blocks.filter(isLoose);
