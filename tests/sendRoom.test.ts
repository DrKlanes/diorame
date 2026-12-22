// «Enviar al móvil» (v3.31.49): the computer's side against the phone's, both real (send/sendRoom.ts over
// utils/sendDior.ts), on the Trystero of helpers/sendHub.ts. The two ways to meet: sendWays.test.ts.
import { describe, it, expect, vi } from 'vitest';

vi.mock('trystero', async () => (await import('./helpers/sendHub')).nostr);
vi.mock('@trystero-p2p/torrent', async () => (await import('./helpers/sendHub')).trackers);

import { hub } from './helpers/sendHub';
import { ROOM, DRAWING, SECONDS, FRAMING, parcel, pass, until, computer, phone, over, textOf } from './helpers/sendSides';
import { offerDior } from '../src/components/strata/send/sendRoom';
import { packDior, PARCEL_MAX_BYTES, PARCEL_VERSION, type Parcel } from '../src/utils/sendDior';
import { SEND_TIMES } from '../src/utils/sendLink';

describe('the drawing crosses', () => {
	it('whole, with its lens, and each side says how it goes; «sent» is the phone\'s answer', async () => {
		const pc = computer();
		expect(pc.saw).toEqual([{ phase: 'waiting' }]);
		await pass(2 * SECONDS);
		const ph = phone();
		expect(ph.saw).toEqual([{ phase: 'connecting' }]);
		await pass(hub.latencyMs + 2.5 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'sending', progress: 0.5 });
		expect(ph.last()).toEqual({ phase: 'receiving', progress: 0.5 });
		// The last piece has left and the phone has not answered yet: not «sent».
		await vi.advanceTimersByTimeAsync(1.5 * SECONDS + 1);
		expect(pc.last()).toEqual({ phase: 'sending', progress: 1 });
		await until(() => over(ph));
		expect(textOf(ph.last())).toBe(JSON.stringify(DRAWING));
		expect(ph.last()).toMatchObject({ phase: 'done', focalMm: 35, framing: FRAMING });
		await until(() => pc.last().phase === 'sent');
		// Progress never went back.
		const steps = pc.saw.flatMap(s => (s.phase === 'sending' ? [s.progress] : []));
		expect(steps).toEqual([...steps].sort((a, b) => a - b));
		pc.stop();
	});

	it('takes what was chosen for the table after it was packed, asked for each device (v3.32.5)', async () => {
		const table = { grunge: true, wiggle: true, particles: true, shadow: true, marks: true, spread: 1 };
		let now: typeof table | null = null;
		const stop = offerDior(ROOM, parcel, () => undefined, async () => now);
		const first = phone();
		await until(() => over(first));
		expect(first.last()).toMatchObject({ phase: 'done', focalMm: 35, framing: FRAMING });
		expect((first.last() as { table?: unknown }).table ?? null).toBeNull();
		now = { ...table, marks: false, spread: 3 };
		const second = phone();
		await until(() => over(second));
		expect(second.last()).toMatchObject({ phase: 'done', focalMm: 35, framing: FRAMING, table: now });
		stop();
	});

	it('the phone that scanned before the computer was ready still gets it', async () => {
		const ph = phone();
		await pass(5 * SECONDS);
		const pc = computer();
		await until(() => over(ph));
		expect(ph.last().phase).toBe('done');
		pc.stop();
	});

	it('the phone leaves the room by itself once it has the drawing, after its answer has gone', async () => {
		const pc = computer(), ph = phone();
		await until(() => over(ph));
		await until(() => pc.last().phase === 'sent');
		await pass(5 * SECONDS);
		expect(hub.members.map(m => m.gone)).toEqual([false, true]);
		const said = ph.saw.length;
		ph.stop();
		await pass(10 * SECONDS);
		expect(ph.saw).toHaveLength(said);
		pc.stop();
	});

	it('two devices scan the same code: both get it, and the computer shows the one further behind', async () => {
		const pc = computer(), first = phone();
		await pass(hub.latencyMs + 2.5 * SECONDS);
		const second = phone();
		await pass(hub.latencyMs + 1.2 * SECONDS);
		// First: 3 pieces of 4. Second: 1 of 4.
		expect(pc.last()).toEqual({ phase: 'sending', progress: 0.25 });
		await until(() => over(first) && over(second));
		expect([textOf(first.last()), textOf(second.last())]).toEqual([JSON.stringify(DRAWING), JSON.stringify(DRAWING)]);
		await until(() => pc.last().phase === 'sent');
		pc.stop();
	});

	it('the code is good again for the same device: a second scan gets it a second time', async () => {
		const pc = computer(), first = phone();
		await until(() => over(first));
		await pass(3 * SECONDS);
		const again = phone();
		await until(() => over(again));
		expect(again.last().phase).toBe('done');
		pc.stop();
	});
});

describe('what goes wrong is said, on both sides', () => {
	it('nobody sends: the phone waits the whole time, and then says it found no one', async () => {
		const ph = phone();
		// The wait counts from the second way, 5 s after the first (v3.31.59).
		await pass(5 * SECONDS + SEND_TIMES.connectMs - 100);
		expect(ph.saw).toEqual([{ phase: 'connecting' }]);
		await pass(200);
		expect(ph.last()).toEqual({ phase: 'failed', why: 'noPeer', cause: 'nobody' });
		expect(hub.members[0].gone).toBe(true);
	});

	it('why nobody came is told apart, for the count: introduced and not connected, or no relay at all (v3.31.50)', async () => {
		const blocked = phone();
		await pass(23 * SECONDS);
		hub.members[0].errors.forEach(f => f({ code: 'peer-connect-failed' }));
		// It is not the end by itself: another device may still come.
		expect(blocked.last()).toEqual({ phase: 'connecting' });
		await pass(15 * SECONDS);
		expect(blocked.last()).toEqual({ phase: 'failed', why: 'noPeer', cause: 'nat' });

		const noisy = phone();
		hub.members[1].errors.forEach(f => f({ code: 'handler-error' }));
		await pass(38 * SECONDS);
		expect(noisy.last()).toMatchObject({ cause: 'nobody' });

		hub.relaysOpen = false;
		const alone = phone();
		await pass(38 * SECONDS);
		expect(alone.last()).toMatchObject({ cause: 'relays' });
	});

	it('the computer\'s panel is closed half-way: the phone says the connection dropped', async () => {
		const pc = computer(), ph = phone();
		await pass(hub.latencyMs + 2.5 * SECONDS);
		pc.stop();
		await pass(100);
		expect(ph.last()).toEqual({ phase: 'failed', why: 'lost' });
		const said = pc.saw.length;
		await pass(60 * SECONDS);
		expect(pc.saw).toHaveLength(said);
	});

	it('the panel is closed when the last byte has arrived and the phone is still unpacking: the phone has the drawing', async () => {
		const pc = computer(), ph = phone();
		await vi.advanceTimersByTimeAsync(hub.latencyMs + hub.pieces * hub.pieceMs + hub.wireMs);
		expect(ph.last()).toEqual({ phase: 'receiving', progress: 1 });
		pc.stop();
		await until(() => over(ph));
		expect(textOf(ph.last())).toBe(JSON.stringify(DRAWING));
	});

	it('the phone goes half-way (its screen locked): the computer says it did not arrive, and the code still works', async () => {
		const pc = computer(), ph = phone();
		await pass(hub.latencyMs + 2.5 * SECONDS);
		ph.stop();
		await pass(100);
		expect(pc.last()).toEqual({ phase: 'failed' });
		const again = phone();
		await until(() => over(again));
		expect(again.last().phase).toBe('done');
		await until(() => pc.last().phase === 'sent');
		pc.stop();
	});

	it('the file stops arriving and nobody leaves: the phone gives up after a minute without a byte', async () => {
		hub.pieceMs = 70 * SECONDS;
		const pc = computer(), ph = phone();
		// Met the second way too, at 5 s: the minute is that one's.
		await pass(5 * SECONDS + hub.latencyMs + 59 * SECONDS);
		expect(ph.last().phase).toBe('connecting');
		await pass(2 * SECONDS);
		expect(ph.last()).toEqual({ phase: 'failed', why: 'noPeer', cause: 'nobody' });
		pc.stop();
	});

	it('a slow file is not a stalled one: every piece that arrives gives it another minute', async () => {
		hub.pieceMs = 50 * SECONDS;
		const pc = computer(), ph = phone();
		await pass(hub.latencyMs + 190 * SECONDS);
		expect(ph.last()).toEqual({ phase: 'receiving', progress: 0.75 });
		await until(() => over(ph));
		expect(ph.last().phase).toBe('done');
		pc.stop();
	});

	it('bytes changed on the way: the phone says the drawing arrived wrong, and the computer does not say «sent»', async () => {
		hub.tamper = bytes => { bytes[bytes.length - 2] ^= 1; return bytes; };
		const pc = computer(), ph = phone();
		await until(() => over(ph));
		expect(ph.last()).toEqual({ phase: 'failed', why: 'damaged' });
		// It left at once: «Reintentar» comes into a room that is free (Trystero refuses a room one is still in).
		expect(hub.members[1].gone).toBe(true);
		await until(() => pc.last().phase !== 'sending');
		expect(pc.last()).toEqual({ phase: 'failed' });
		pc.stop();
	});

	it('a computer with a later Diorame: the phone says so', async () => {
		hub.meta = metadata => ({ ...(metadata as object), v: PARCEL_VERSION + 1 });
		const pc = computer(), ph = phone();
		await until(() => over(ph));
		expect(ph.last()).toEqual({ phase: 'failed', why: 'newer' });
		pc.stop();
	});

	it('the phone\'s answer never arrives: the computer waits for it, and then says it did not arrive', async () => {
		hub.drops = action => action === 'ack';
		const pc = computer(), ph = phone();
		await until(() => over(ph));
		expect(ph.last().phase).toBe('done');
		// The phone has gone by now: its leaving, without the answer, is not «sent» either.
		await pass(30 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'failed' });
		expect(pc.saw.some(s => s.phase === 'sent')).toBe(false);
		pc.stop();
	});

	it('another phone in the room that sends nothing and goes does not end the wait', async () => {
		const other = phone();
		await pass(2 * SECONDS);
		const ph = phone();
		await pass(hub.latencyMs + 1 * SECONDS);
		other.stop();
		await pass(100);
		expect(ph.last()).toEqual({ phase: 'connecting' });
		const pc = computer();
		await until(() => over(ph));
		expect(ph.last().phase).toBe('done');
		pc.stop();
	});

	it('someone else in the room cannot put another drawing over the one that is arriving (v3.31.50)', async () => {
		const pc = computer();
		const ph = phone();
		await pass(hub.latencyMs + 1.5 * SECONDS);
		expect(ph.last()).toEqual({ phase: 'receiving', progress: 0.25 });
		// A third one with the same code starts to send its own, and goes faster.
		const other = await packDior({ ...DRAWING, name: 'otro' }, { focalMm: 35, framing: null }) as Parcel;
		hub.pieceMs = 100;
		const third = offerDior(ROOM, other, () => undefined);
		await until(() => over(ph));
		expect(textOf(ph.last())).toBe(JSON.stringify(DRAWING));
		const steps = ph.saw.flatMap(s => (s.phase === 'receiving' ? [s.progress] : []));
		expect(steps).toEqual([0.25, 0.5, 0.75, 1]);
		third(); pc.stop();
	});

	it('no relay answers: the computer says there is no way to be found, and takes it back when one does', async () => {
		hub.relaysOpen = false;
		const pc = computer();
		await pass(11 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'waiting' });
		await pass(2 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'offline' });
		hub.relaysOpen = true;
		await pass(1 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'waiting' });
		pc.stop();
	});

	it('the relays go after a device was served: «sent» does not stay up over a code nobody can use', async () => {
		const pc = computer(), ph = phone();
		await until(() => over(ph));
		await until(() => pc.last().phase === 'sent');
		await pass(15 * SECONDS);
		hub.relaysOpen = false;
		await pass(1 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'offline' });
		hub.relaysOpen = true;
		await pass(1 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'sent' });
		pc.stop();
	});

	it('neither side takes in more than a parcel may weigh: Trystero is told the limit, on both sides', () => {
		const pc = computer(), ph = phone();
		expect(hub.configs).toHaveLength(3);
		for (const config of hub.configs) expect(config).toMatchObject({ maxReceiveBytes: PARCEL_MAX_BYTES });
		pc.stop(); ph.stop();
	});

	it('a page where no room can be entered says so at once, on each side, and nothing is thrown', () => {
		hub.broken = true;
		const pc = computer(), ph = phone();
		expect(pc.saw).toEqual([{ phase: 'offline' }]);
		expect(ph.saw).toEqual([{ phase: 'failed', why: 'noPeer', cause: 'nobody' }]);
		pc.stop(); ph.stop();
	});
});
