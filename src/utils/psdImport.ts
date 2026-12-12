import type { PsdOutcome } from './psdCompose';

// Reading a PSD (v3.30.9): in its own worker, which carries ag-psd (~370 KB, loaded only when a PSD is opened and kept out
// of the offline precache). A worker that cannot start (no module workers, no OffscreenCanvas in workers) runs the same
// code on the main thread.

/** Largest PSD read: the file and its decoded layers must fit in an iPad tab's memory. */
export const PSD_MAX_BYTES = 300 * 1024 * 1024;
/** Up to this size a larger PSD is still read without pixels, to count its layers for the warning. */
const PSD_COUNT_MAX_BYTES = 1024 * 1024 * 1024;

export const isPsdFile = (f: File) => /\.psd$/i.test(f.name) || f.type === 'image/vnd.adobe.photoshop';

function inWorker(file: File, structureOnly: boolean): Promise<PsdOutcome> {
	return new Promise((resolve, reject) => {
		let worker: Worker;
		try {
			worker = new Worker(new URL('../workers/psdRead.worker.ts', import.meta.url), { type: 'module' });
		} catch (e) { reject(e); return; }
		worker.onmessage = (e: MessageEvent<PsdOutcome>) => { worker.terminate(); resolve(e.data); };
		worker.onerror = e => { worker.terminate(); reject(e); };
		worker.postMessage({ file, structureOnly });
	});
}

export async function readPsdFile(file: File): Promise<PsdOutcome> {
	const structureOnly = file.size > PSD_MAX_BYTES;
	if (file.size > PSD_COUNT_MAX_BYTES) return { kind: 'tooBig' };
	if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
		const out = await inWorker(file, structureOnly).catch(() => null);
		if (out) return out;
	}
	if (structureOnly) return { kind: 'tooBig' };
	if (typeof OffscreenCanvas === 'undefined') return { kind: 'read' };
	const { composePsd } = await import('./psdCompose');
	return composePsd(await file.arrayBuffer());
}
