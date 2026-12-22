// Self-test (bridge.ts): what the app needs from the WebKit it runs in, asked one thing at a time, before any drawing.
import { createStore, get, set } from 'idb-keyval';
import { step, Warn } from './bridge';

const FONTS: ReadonlyArray<readonly [string, readonly number[]]> = [
	['Manrope', [400, 500, 600, 700]], ['Sora', [400, 600]], ['Inter', [400, 700]], ['Courier Prime', [400, 700]],
	['Cinzel', [400, 700]], ['Bangers', [400]], ['Inknut Antiqua', [400, 700]],
];
const PICTURES = ['/textures/texture-riso_plus.png', ...['greennoise1024', 'ink_black', 'ink_lut', 'ink_red'].map(name => `/textures/superRiso/${name}.png`)];

const MARKER = 'diorame-selftest-marker';
const store = createStore('diorame-selftest', 'kv');

export async function environment(): Promise<void> {
	await step('secure-context', async () => {
		if (!window.isSecureContext) throw new Error(`not a secure context (${location.origin})`);
		if (typeof crypto.randomUUID !== 'function') throw new Error('no crypto.randomUUID');
		return `${location.origin} · ${crypto.randomUUID()}`;
	});

	await step('facts', async () => {
		const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
		return JSON.stringify({
			view: `${innerWidth}x${innerHeight}@${devicePixelRatio}`,
			touchPoints: navigator.maxTouchPoints,
			serviceWorker: 'serviceWorker' in navigator,
			standaloneMedia: matchMedia('(display-mode: standalone)').matches,
			standaloneNavigator: (navigator as { standalone?: boolean }).standalone ?? null,
			launchQueue: 'launchQueue' in window,
			filePickers: 'showOpenFilePicker' in window,
			videoEncoder: typeof VideoEncoder === 'function',
			offscreenCanvas: typeof OffscreenCanvas === 'function',
			storageQuotaMB: estimate?.quota ? Math.round(estimate.quota / 1e6) : null,
			storagePersisted: await navigator.storage?.persisted?.().catch(() => null) ?? null,
		});
	});

	await step('webgl2', async () => {
		const gl = document.createElement('canvas').getContext('webgl2');
		if (!gl) throw new Error('no WebGL2 context');
		const names = gl.getExtension('WEBGL_debug_renderer_info');
		const detail = `${gl.getParameter(gl.VERSION)} · ${names ? gl.getParameter(names.UNMASKED_RENDERER_WEBGL) : 'renderer hidden'} · max texture ${gl.getParameter(gl.MAX_TEXTURE_SIZE)} · float targets ${gl.getExtension('EXT_color_buffer_float') ? 'yes' : 'no'}`;
		gl.getExtension('WEBGL_lose_context')?.loseContext();
		return detail;
	});

	await step('worker', async () => {
		const worker = new Worker(new URL('./echo.worker.ts', import.meta.url), { type: 'module' });
		try {
			const answer = await new Promise<{ twice: number; offscreenCanvas: boolean; uuid: boolean }>((yes, no) => {
				worker.onmessage = e => yes(e.data);
				worker.onerror = e => no(new Error(`the worker did not start: ${e.message || 'no message'}`));
				worker.postMessage(21);
			});
			if (answer.twice !== 42) throw new Error(`wrong answer from the worker: ${JSON.stringify(answer)}`);
			return `module worker answered · OffscreenCanvas in it: ${answer.offscreenCanvas} · randomUUID in it: ${answer.uuid}`;
		} finally { worker.terminate(); }
	});

	await step('fonts', async () => {
		const missing: string[] = [];
		let count = 0;
		for (const [family, weights] of FONTS) for (const weight of weights) {
			count++;
			const faces = await document.fonts.load(`${weight} 16px '${family}'`).catch(() => []);
			if (faces.length === 0) missing.push(`${family} ${weight}`);
		}
		if (missing.length) throw new Error(`fonts that did not load: ${missing.join(', ')}`);
		return `${count} faces of ${FONTS.length} families`;
	});

	await step('textures', async () => {
		const sizes: string[] = [];
		for (const url of PICTURES) {
			const response = await fetch(url);
			if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
			const bitmap = await createImageBitmap(await response.blob());
			sizes.push(`${url.split('/').pop()} ${bitmap.width}x${bitmap.height}`);
			bitmap.close();
		}
		return sizes.join(' · ');
	});

	await step('h264-encoder', async () => {
		if (typeof VideoEncoder !== 'function') throw new Warn('no VideoEncoder in this WebKit');
		const support = await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 1280, height: 960, bitrate: 8_000_000, framerate: 30 });
		if (!support.supported) throw new Warn('VideoEncoder is there but refuses H.264 High at 1280x960 (may be the simulator)');
		return 'H.264 High 1280x960 accepted';
	});
}

/** Before the restart: a value in IndexedDB and the same one in localStorage. */
export const writeMarker = () => step('storage-write', async () => {
	const value = crypto.randomUUID();
	await set('marker', value, store);
	localStorage.setItem(MARKER, value);
	if (await get('marker', store) !== value) throw new Error('IndexedDB did not give back what was just written');
	return value;
});

/** After the restart: both still there, and the same. */
export const readMarker = () => step('storage-after-restart', async () => {
	const kept = await get<string>('marker', store);
	const local = localStorage.getItem(MARKER);
	if (!kept) throw new Error('IndexedDB lost the value written before the restart');
	if (kept !== local) throw new Error(`IndexedDB has ${kept} and localStorage has ${local}`);
	return kept;
});
