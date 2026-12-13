// Pixel art of a whole frame read after all its layers are drawn (canvas/pixelArtBatch.ts): the batch may only change WHEN each layer's pixel
// art is read, never what is drawn or in which order. No canvas in Node: fake canvases log every call, and the test
// compares the calls of the layer-by-layer path (processPixelArt, then the layer's composition) with the batch's.
// What each canvas receives, and the order in which the layers reach the frame, must be the same.
import { describe, it, expect, vi, beforeEach } from 'vitest';

type Call = { on: string; op: string };
let log: Call[] = [];
let made = 0;

function fakeCanvas(name: string, width: number, height: number) {
	const canvas = { name, width, height, getContext: () => ctx };
	const say = (op: string) => { log.push({ on: name, op }); };
	const ctx = {
		canvas,
		globalAlpha: 1,
		globalCompositeOperation: 'source-over',
		imageSmoothingEnabled: true,
		save() { say('save'); },
		restore() { say('restore'); },
		clearRect(...a: number[]) { say(`clearRect ${a.join(',')}`); },
		drawImage(src: { name: string }, ...a: number[]) { say(`drawImage ${src.name === name ? 'self' : src.name.replace(/\d+$/, '#')} ${a.join(',')} alpha=${ctx.globalAlpha} op=${ctx.globalCompositeOperation} smooth=${ctx.imageSmoothingEnabled}`); },
		getImageData(...a: number[]) { say(`getImageData ${a.join(',')}`); return { data: new Uint8ClampedArray(a[2] * a[3] * 4), width: a[2], height: a[3] }; },
		putImageData(_d: unknown, ...a: number[]) { say(`putImageData ${a.join(',')}`); },
	};
	return canvas as unknown as HTMLCanvasElement;
}

vi.stubGlobal('document', { createElement: () => fakeCanvas(`buffer${++made}`, 0, 0) });
const { processPixelArt } = await import('../src/components/strata/canvas/PixelArtProcessor');
const { createPixelArtBatch } = await import('../src/components/strata/canvas/pixelArtBatch');

const W = 12, H = 9, SW = 4, SH = 3, LAYERS = 4;
const settings = { depth: 8, dither: 0.6, palette: ['#000000'] };

// What a canvas received, in order; the pixel buffers under one name (the batch gives each layer its own).
const received = (calls: Call[], on: (name: string) => boolean) => calls.filter(c => on(c.on)).map(c => c.op);

function run(batched: boolean): Call[] {
	log = []; made = 0;
	const helper = fakeCanvas('helper', W, H);
	const layerCtx = helper.getContext('2d') as CanvasRenderingContext2D;
	const first = fakeCanvas('buffer0', SW, SH);
	const batch = batched ? createPixelArtBatch() : null;
	for (let i = 0; i < LAYERS; i++) {
		layerCtx.globalAlpha = 1;
		log.push({ on: 'helper', op: `body of layer ${i}` });
		layerCtx.globalAlpha = 1 - i * 0.1;   // whatever the layer's drawing left behind
		const end = () => { log.push({ on: 'frame', op: `layer ${i} composed` }); };
		if (batch) batch.add(layerCtx, W, H, first, settings, end);
		else { processPixelArt(layerCtx, W, H, first, settings.depth, settings.dither, settings.palette); end(); }
	}
	batch?.flush();
	return log;
}

describe('pixel art read after the layers are drawn', () => {
	beforeEach(() => { log = []; });

	it('composes the layers into the frame in the same order', () => {
		expect(received(run(true), n => n === 'frame')).toEqual(received(run(false), n => n === 'frame'));
	});

	it('each layer is reduced right after its own drawing, and composed right after its own pixel art', () => {
		const calls = run(true);
		for (let i = 0; i < LAYERS; i++) {
			const body = calls.findIndex(c => c.op === `body of layer ${i}`);
			const next = calls.findIndex(c => c.op === `body of layer ${i + 1}`);
			const reduced = calls.findIndex((c, k) => k > body && c.on.startsWith('buffer') && c.op.startsWith('drawImage helper'));
			expect(reduced).toBeGreaterThan(body);
			if (next >= 0) expect(reduced).toBeLessThan(next);
			const composed = calls.findIndex(c => c.op === `layer ${i} composed`);
			expect(calls[composed - 1]).toEqual({ on: 'helper', op: 'restore' });   // the enlargement back onto the layer just ended
		}
	});

	it('the layer canvas and the pixel buffers receive the same calls, layer by layer', () => {
		const one = run(false), all = run(true);
		// Per layer: what the buffer of that layer received, and what the layer canvas received from the buffer.
		const perLayer = (calls: Call[], batched: boolean) => Array.from({ length: LAYERS }, (_, i) => {
			const buffer = batched ? `buffer${i}` : 'buffer0';
			const mine = received(calls, n => n === buffer);
			return batched ? mine : mine.slice(i * (mine.length / LAYERS), (i + 1) * (mine.length / LAYERS));
		});
		expect(perLayer(all, true)).toEqual(perLayer(one, false));
		const enlargements = (calls: Call[]) => received(calls, n => n === 'helper').filter(op => op.startsWith('drawImage buffer'));
		expect(enlargements(all)).toEqual(enlargements(one));   // same rectangle, same alpha (the layer's own), same blend, no smoothing
	});

});
