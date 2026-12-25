import { SVG_MAX_BYTES } from '../constants/svgImport';
import type { NewShape } from '../state/shapeLayers';
import type { SvgBlob, SvgOptions, SvgOutcome } from './svgRead';

// Importing an SVG: the reading runs in its own worker, whose chunk is loaded only when an SVG is opened and is out of the
// offline precache, like the PSD's (utils/psdImport.ts, also for what `unavailable` means and why it is told apart).

/** The answer never comes: a file built to keep the reader busy. */
const GIVE_UP_MS = 60_000;

export type SvgReadOutcome = SvgOutcome | { kind: 'unavailable' };

function inWorker(file: File, options: SvgOptions): Promise<SvgOutcome> {
	return new Promise((resolve, reject) => {
		const worker = new Worker(new URL('../workers/svgRead.worker.ts', import.meta.url), { type: 'module' });
		const timer = setTimeout(() => { worker.terminate(); resolve({ kind: 'tooHeavy' }); }, GIVE_UP_MS);
		const stop = () => { clearTimeout(timer); worker.terminate(); };
		worker.onmessage = (e: MessageEvent<SvgOutcome>) => { stop(); resolve(e.data); };
		worker.onerror = e => { stop(); reject(e); };
		worker.postMessage({ file, options });
	});
}

export async function readSvgFile(file: File, options: SvgOptions, loadReader = () => import('./svgRead/svgOpen')): Promise<SvgReadOutcome> {
	if (file.size > SVG_MAX_BYTES) return { kind: 'tooHeavy' };
	if (typeof Worker !== 'undefined') {
		const out = await inWorker(file, options).catch(() => null);
		if (out) return out;
	}
	let reader: Awaited<ReturnType<typeof loadReader>>;
	try { reader = await loadReader(); } catch { return { kind: 'unavailable' }; }
	return reader.openSvg(await file.arrayBuffer(), options);
}

/** The first two characters of an id seed the wiggle of CINEMA by their sum (canvas/shapeWiggle.ts): the 45 pairs of
 *  hexadecimal digits that add up differently, all the movements the id of a stroke can have. */
const SEEDS = [...new Map([...Array(256).keys()].map(n => n.toString(16).padStart(2, '0')).map(s => [s.charCodeAt(0) + s.charCodeAt(1), s])).values()];

/**
 * The Blobs as shapes centred on (cx, cy), bottom layer first. Each has its own movement in the Wiggle, shared only by
 * those of one `kin`; the movements take turns, so that no shape has the one of those next to it. They start anywhere:
 * two drawings brought in one after the other do not tremble in step.
 */
export function svgShapes(layers: readonly (readonly SvgBlob[])[], cx: number, cy: number): NewShape[][] {
	const seeds = new Map<number, string>(), start = Math.floor(Math.random() * SEEDS.length);
	const seedOf = (kin: number) => {
		if (!seeds.has(kin)) seeds.set(kin, SEEDS[(start + seeds.size) % SEEDS.length]);
		return seeds.get(kin)!;
	};
	return layers.map(blobs => blobs.map(b => {
		const points = Array.from({ length: b.xy.length / 2 }, (_, i) => ({ x: b.xy[i * 2] + cx, y: b.xy[i * 2 + 1] + cy }));
		return {
			id: seedOf(b.kin) + crypto.randomUUID().slice(2),
			points, color: b.color, zIndex: 0, isEraser: false, isDrawInside: false, isDrawBehind: false,
			...(b.curves ? { curves: b.curves.map(c => ({ ...c, xy: c.xy.map((v, i) => v + (i % 2 ? cy : cx)) })) } : {}),
		};
	}));
}
