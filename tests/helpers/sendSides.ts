// The two sides of «Enviar al móvil» on the Trystero of sendHub.ts, and the clock they run on.
import { vi, beforeEach, afterEach } from 'vitest';
import { hub } from './sendHub';
import { acceptDior, offerDior, type AcceptState, type OfferState } from '../../src/components/strata/send/sendRoom';
import { packDior, type Parcel } from '../../src/utils/sendDior';

export const ROOM = 'R'.repeat(22);
export const DRAWING = { name: 'prueba', shapes: [{ id: 1, points: [{ x: 0, y: 0 }, { x: 40, y: 12 }] }], images: {} };
export const SECONDS = 1000;
export const FRAMING = { zoom: 2.4, x: 0.31, y: 0.7, screen: 0.46, ink: 1.3 };
export let parcel: Parcel;

beforeEach(async () => {
	hub.reset();
	parcel = await packDior(DRAWING, { focalMm: 35, framing: FRAMING }) as Parcel;
	// Not setImmediate: unpacking is real work off this thread, and the tests wait for it with it.
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
	vi.stubGlobal('WebSocket', { OPEN: 1 });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** Lets `ms` pass, and what does not run on the clock (unpacking) finish. */
export async function pass(ms: number) {
	await vi.advanceTimersByTimeAsync(ms);
	for (let i = 0; i < 4; i++) { await new Promise<void>(done => { setImmediate(done); }); await vi.advanceTimersByTimeAsync(0); }
}
/** Until something is true, a few milliseconds of the clock at a time. */
export async function until(what: () => boolean) {
	const t0 = performance.now();
	while (!what()) {
		if (performance.now() - t0 > 4000) throw new Error('never happened');
		await pass(5);
	}
}
export const computer = () => { const saw: OfferState[] = []; return { saw, stop: offerDior(ROOM, parcel, s => saw.push(s)), last: () => saw.at(-1)! }; };
export const phone = () => { const saw: AcceptState[] = []; return { saw, stop: acceptDior(ROOM, s => saw.push(s)), last: () => saw.at(-1)! }; };
export const over = (p: { last(): AcceptState }) => p.last().phase === 'done' || p.last().phase === 'failed';
export const textOf = (state: AcceptState) => (state.phase === 'done' ? new TextDecoder().decode(state.json) : null);
