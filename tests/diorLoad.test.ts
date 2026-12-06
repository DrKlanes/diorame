// Opening a .dior off the main thread (v3.27.4): the pure core the worker runs (utils/diorLoadCore.ts) and the loader
// that talks to it (utils/diorLoader.ts) with a stand-in worker. What reaches the page must be what JSON.parse gave
// before, a file that is not a project must be refused the same way, and starting a load must drop the one in flight.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { diorLoadMessages, createDiorAssembler, type DiorLoadMsg } from '../src/utils/diorLoadCore';
import { startDiorLoad, setDiorLoadSpawn, isDiorLoadSlow, subscribeDiorLoadSlow, SLOW_MS } from '../src/utils/diorLoader';
import { getCanvasWait } from '../src/utils/canvasWait';

const pts = (n: number) => Array.from({ length: n }, (_, i) => ({ x: i, y: i * 2 }));
const project = (shapes: unknown[], extra: Record<string, unknown> = {}) => ({
	projectName: 'Tiroteo', totalLayers: 3, meta: { projectId: 'p1' }, postProcessing: { grain: 0.2 }, ...extra, shapes,
});
const shapesOf = (sizes: number[]) => sizes.map((n, i) => ({ id: `s${i}`, zIndex: i % 3, points: pts(n), originalPoints: pts(Math.ceil(n / 4)) }));

const assemble = (text: string, chunk?: number) => {
	const add = createDiorAssembler();
	const msgs = [...diorLoadMessages(text, chunk)];
	let out = null;
	for (const m of msgs) out = add(m) ?? out;
	return { msgs, out };
};

describe('dior load core', () => {
	it('gives back exactly what JSON.parse gives, whatever the size of the pieces', () => {
		const data = project(shapesOf([1, 40, 3, 900, 2, 2, 350, 77]), { layerNames: { 0: 'fondo' }, format: null });
		const text = JSON.stringify(data);
		for (const chunk of [1, 50, 400, 8000, 1e9]) {
			const { out } = assemble(text, chunk);
			expect(out).toEqual({ kind: 'ok', json: JSON.parse(text), total: 8, readable: 8 });
		}
	});

	it('never cuts a shape, keeps their order, and closes a piece once it reaches the size', () => {
		const text = JSON.stringify(project(shapesOf([10, 10, 500, 10, 10, 10])));
		const { msgs } = assemble(text, 100);
		expect(msgs[0].kind).toBe('head');
		expect(msgs[msgs.length - 1]).toEqual({ kind: 'done' });
		const pieces = msgs.filter((m): m is Extract<DiorLoadMsg, { kind: 'shapes' }> => m.kind === 'shapes');
		expect(pieces.length).toBeGreaterThan(1);
		expect(pieces.flatMap(p => p.shapes.map((s: any) => s.id))).toEqual(['s0', 's1', 's2', 's3', 's4', 's5']);
		// the head carries no shapes: they only travel in pieces
		expect('shapes' in (msgs[0] as Extract<DiorLoadMsg, { kind: 'head' }>).head).toBe(false);
	});

	it('an empty drawing is a project', () => {
		const { msgs, out } = assemble(JSON.stringify(project([])));
		expect(msgs.map(m => m.kind)).toEqual(['head', 'done']);
		expect(out).toMatchObject({ kind: 'ok', total: 0, readable: 0 });
		expect((out as any).json.shapes).toEqual([]);
	});

	it('counts the shapes that can be drawn with the rule of LOAD_PROJECT, and still delivers them all', () => {
		const shapes = [...shapesOf([5, 5]), null, { zIndex: 0, points: [] }, { zIndex: 1, points: [{ x: 1, y: NaN }] }, { points: pts(3) }];
		const { out } = assemble(JSON.stringify(project(shapes)));
		expect(out).toMatchObject({ kind: 'ok', total: 6, readable: 2 });
		expect((out as any).json.shapes).toHaveLength(6);
	});

	it('refuses what is not a project with a single message', () => {
		for (const text of ['', 'not json', '42', 'null', '[]', '{"projectName":"x"}', '{"shapes":{}}', '{"shapes":"abc"}']) {
			expect([...diorLoadMessages(text)]).toEqual([{ kind: 'invalid' }]);
			expect(assemble(text).out).toEqual({ kind: 'invalid' });
		}
	});
});

// ── the loader, with a worker that answers when the test says ──────────────────
type Fake = { file: File | null; asked: number; terminated: boolean; onmessage: ((e: { data: any }) => void) | null; onerror: ((e: unknown) => void) | null; postMessage(m: any): void; terminate(): void; play(): void };
const fakeFile = (text: string, fail = false) => ({ name: 'a.dior', size: text.length, text: () => (fail ? Promise.reject(new Error('gone')) : Promise.resolve(text)) }) as unknown as File;

function fakeWorkers() {
	const made: Fake[] = [];
	setDiorLoadSpawn(() => {
		let pieces: Iterator<DiorLoadMsg> | null = null;
		const next = () => { const step = pieces?.next(); if (step && !step.done) w.onmessage?.({ data: step.value }); };
		const w: Fake = {
			file: null, asked: 0, terminated: false, onmessage: null, onerror: null,
			// as the real worker: one piece per request
			postMessage(m) { if (m.file) w.file = m.file; else { w.asked++; next(); } },
			terminate() { w.terminated = true; },
			/** the file has been read: the first piece goes out */
			play() { void w.file!.text().then(text => { pieces = diorLoadMessages(text, 50); next(); }, () => w.onmessage?.({ data: { kind: 'read' } })); },
		};
		made.push(w);
		return w;
	});
	return made;
}
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('dior loader', () => {
	afterEach(() => { setDiorLoadSpawn(null); vi.useRealTimers(); });

	it('delivers the project the worker read, ends the worker, and holds the canvas wait until done()', async () => {
		const made = fakeWorkers();
		const text = JSON.stringify(project(shapesOf([30, 30, 30, 30])));
		const load = startDiorLoad(fakeFile(text));
		expect(getCanvasWait()?.title).toBe('viewport.opening.title');
		made[0].play();
		expect(await load.result).toEqual({ kind: 'ok', json: JSON.parse(text), total: 4, readable: 4 });
		expect(made[0].terminated).toBe(true);
		// head + 3 pieces of shapes + done arrived: each but the last was asked for
		expect(made[0].asked).toBeGreaterThanOrEqual(2);
		expect(getCanvasWait()).not.toBeNull();
		load.done();
		expect(getCanvasWait()).toBeNull();
	});

	it('a second load drops the first: aborted, worker ended, late messages ignored, one wait throughout', async () => {
		const made = fakeWorkers();
		const first = startDiorLoad(fakeFile(JSON.stringify(project(shapesOf([10]), { projectName: 'A' }))));
		const wait = getCanvasWait()!.id;
		const second = startDiorLoad(fakeFile(JSON.stringify(project(shapesOf([10, 10]), { projectName: 'B' }))));
		expect(await first.result).toEqual({ kind: 'aborted' });
		expect(made[0].terminated).toBe(true);
		// the wait raised by the first load is still the one on screen, and the first cannot take it down
		first.done({ atOnce: true });
		expect(getCanvasWait()?.id).toBe(wait);
		made[0].play();
		made[1].play();
		await flush();
		const res = await second.result;
		expect(res).toMatchObject({ kind: 'ok', total: 2 });
		expect((res as any).json.projectName).toBe('B');
		second.done();
		expect(getCanvasWait()).toBeNull();
	});

	it('not a project and an unreadable file are told apart', async () => {
		const made = fakeWorkers();
		const bad = startDiorLoad(fakeFile('{"hello":1}'));
		made[0].play();
		expect(await bad.result).toEqual({ kind: 'invalid' });
		bad.done({ atOnce: true });
		const gone = startDiorLoad(fakeFile('', true));
		made[1].play();
		expect(await gone.result).toEqual({ kind: 'read' });
		gone.done({ atOnce: true });
		expect(getCanvasWait()).toBeNull();
	});

	it('reads on the main thread when the worker cannot start or fails half way', async () => {
		const text = JSON.stringify(project(shapesOf([20, 20, 20])));
		setDiorLoadSpawn(() => { throw new Error('no workers here'); });
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const a = startDiorLoad(fakeFile(text));
		expect(await a.result).toMatchObject({ kind: 'ok', total: 3, readable: 3 });
		a.done();

		const made = fakeWorkers();
		const b = startDiorLoad(fakeFile(text));
		const [head, piece] = [...diorLoadMessages(text, 10)];
		made[0].onmessage?.({ data: head });
		made[0].onmessage?.({ data: piece });
		made[0].onerror?.(new Error('crashed'));
		const res = await b.result;
		expect(res).toEqual({ kind: 'ok', json: JSON.parse(text), total: 3, readable: 3 });
		expect(made[0].terminated).toBe(true);
		b.done();
		expect(warn).toHaveBeenCalledTimes(2);
		warn.mockRestore();
	});

	it('is «slow» from the second the wait shows, a replacing load inherits it, and done() clears it', async () => {
		vi.useFakeTimers();
		const made = fakeWorkers();
		const seen: boolean[] = [];
		const off = subscribeDiorLoadSlow(() => seen.push(isDiorLoadSlow()));
		const first = startDiorLoad(fakeFile(JSON.stringify(project([]))));
		vi.advanceTimersByTime(SLOW_MS - 1);
		expect(isDiorLoadSlow()).toBe(false);
		vi.advanceTimersByTime(1);
		expect(isDiorLoadSlow()).toBe(true);
		const second = startDiorLoad(fakeFile(JSON.stringify(project([]))));
		first.done({ atOnce: true });
		expect(isDiorLoadSlow()).toBe(true);
		second.done();
		expect(isDiorLoadSlow()).toBe(false);
		expect(seen).toEqual([true, false]);
		// a quick load never is
		const quick = startDiorLoad(fakeFile(JSON.stringify(project([]))));
		quick.done();
		vi.advanceTimersByTime(SLOW_MS * 2);
		expect(isDiorLoadSlow()).toBe(false);
		expect(made).toHaveLength(3);
		off();
	});
});
