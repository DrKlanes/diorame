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

/**
 * The Blobs as shapes centred on (cx, cy), bottom layer first. Pieces of one element share the first two characters of
 * their id, which seed the wiggle of CINEMA (shapeWiggle): an «i» and its dot tremble together.
 */
export function svgShapes(layers: readonly (readonly SvgBlob[])[], cx: number, cy: number): NewShape[][] {
	return layers.map(blobs => blobs.map(b => {
		const points = Array.from({ length: b.xy.length / 2 }, (_, i) => ({ x: b.xy[i * 2] + cx, y: b.xy[i * 2 + 1] + cy }));
		return {
			id: ((b.kin * 151) % 256).toString(16).padStart(2, '0') + crypto.randomUUID().slice(2),
			points, color: b.color, zIndex: 0, isEraser: false, isDrawInside: false, isDrawBehind: false,
			...(b.curves ? { curves: b.curves.map(c => ({ ...c, xy: c.xy.map((v, i) => v + (i % 2 ? cy : cx)) })) } : {}),
		};
	}));
}
