import { handPoints } from './handWeight';
import { readableShapes } from './readableShapes';

// Reading a .dior off the main thread. Pure: the worker (workers/diorLoad.worker.ts) runs it, the tests run it
// in Node, and utils/diorLoader.ts runs it on the main thread only when no worker can start.
// The text is parsed and validated here; the project then crosses to the page in PIECES. One message with the whole
// project is deserialised in a single task (64 ms for a 21 MB file, as long as parsing it there); shapes cut by number of
// points arrive in tasks of 3–6 ms, with frames and input in between.

export type DiorLoadMsg =
	| { kind: 'invalid' }
	/** everything but the shapes; `total` shapes listed in the file, `readable` of them can be drawn */
	| { kind: 'head'; head: Record<string, unknown>; total: number; readable: number }
	| { kind: 'shapes'; shapes: unknown[] }
	| { kind: 'done' };

/** Points per message. 8 000 measured at ~4 ms per message on a desktop; a shape is never cut. */
export const CHUNK_POINTS = 8000;

const len = (v: unknown): number => (Array.isArray(v) ? v.length : 0);
const weight = (s: any): number => (s && typeof s === 'object' ? len(s.points) + len(s.originalPoints) + len(s.eraserPolygon) + handPoints(s.hand) : 0) + 1;

/** The messages for one file, in order. Not a project (not JSON, not an object, no `shapes` list) → a single `invalid`. */
export function* diorLoadMessages(text: string, chunkPoints = CHUNK_POINTS): Generator<DiorLoadMsg> {
	let json: any;
	try { json = JSON.parse(text); } catch { json = null; }
	if (!json || typeof json !== 'object' || !Array.isArray(json.shapes)) { yield { kind: 'invalid' }; return; }
	const shapes: unknown[] = json.shapes;
	const { shapes: _shapes, ...head } = json;
	yield { kind: 'head', head, total: shapes.length, readable: readableShapes(shapes).length };
	let chunk: unknown[] = [];
	let points = 0;
	for (const s of shapes) {
		chunk.push(s);
		points += weight(s);
		if (points >= chunkPoints) { yield { kind: 'shapes', shapes: chunk }; chunk = []; points = 0; }
	}
	if (chunk.length) yield { kind: 'shapes', shapes: chunk };
	yield { kind: 'done' };
}

export type DiorLoadOutcome =
	| { kind: 'ok'; json: any; total: number; readable: number }
	| { kind: 'invalid' };

/** Puts the pieces back together: feed it every message, in order; it answers once, with the last one. */
export function createDiorAssembler(): (msg: DiorLoadMsg) => DiorLoadOutcome | null {
	let head: { head: Record<string, unknown>; total: number; readable: number } | null = null;
	const shapes: unknown[] = [];
	return msg => {
		if (msg.kind === 'invalid') return { kind: 'invalid' };
		if (msg.kind === 'head') { head = msg; return null; }
		if (msg.kind === 'shapes') { for (const s of msg.shapes) shapes.push(s); return null; }
		if (!head) return { kind: 'invalid' };
		return { kind: 'ok', json: { ...head.head, shapes }, total: head.total, readable: head.readable };
	};
}
