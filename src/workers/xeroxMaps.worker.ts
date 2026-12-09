import { regionCore, type MapOpts } from '../components/strata/canvas/superRiso/xeroxMapsCore';

// Fotocopia's zone maps off the main thread (v3.29.4): the live refreshes in motion (xeroxMaps.ts). Same core as the main
// thread. Started with new Worker(new URL(...), { type: 'module' }).
type Request = { id: number; d: Uint8ClampedArray; w: number; h: number; o: MapOpts };

const scope = self as unknown as {
	onmessage: ((e: MessageEvent<Request>) => void) | null;
	postMessage(msg: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = e => {
	const { id, d, w, h, o } = e.data;
	const t0 = performance.now();
	try {
		const r = regionCore(d, w, h, o);
		scope.postMessage({ id, r, ms: performance.now() - t0 }, [r.ori.buffer, ...(r.ids ? [r.ids.buffer] : [])]);
	} catch {
		scope.postMessage({ id, r: null, ms: 0 });
	}
};
