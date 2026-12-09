import { regionCore, type MapOpts } from '../components/strata/canvas/superRiso/xeroxMapsCore';

// Fotocopia's zone maps off the main thread (v3.29.4): the live refreshes in motion (xeroxMaps.ts). Same core as the main
// thread. Started with new Worker(new URL(...), { type: 'module' }).
// v3.29.5: either the RGBA copy (d) or an ImageBitmap of it (bmp), read here over white exactly as xeroxMaps.readPixels does.
type Request = { id: number; d?: Uint8ClampedArray; bmp?: ImageBitmap; w: number; h: number; o: MapOpts };

const scope = self as unknown as {
	onmessage: ((e: MessageEvent<Request>) => void) | null;
	postMessage(msg: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = e => {
	const { id, bmp, w, h, o } = e.data;
	let { d } = e.data;
	const t0 = performance.now();
	if (bmp) {
		try {
			const x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
			x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(bmp, 0, 0, w, h); bmp.close();
			d = x.getImageData(0, 0, w, h).data;
		} catch { bmp.close(); scope.postMessage({ id, r: null, ms: 0, noOffscreen: true }); return; }
	}
	try {
		const r = regionCore(d!, w, h, o);
		scope.postMessage({ id, r, ms: performance.now() - t0 }, [r.ori.buffer, ...(r.ids ? [r.ids.buffer] : [])]);
	} catch {
		scope.postMessage({ id, r: null, ms: 0 });
	}
};
