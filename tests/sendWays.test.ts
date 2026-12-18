// «Enviar al móvil», the two ways the two sides meet (send/sendWays.ts, v3.31.59): Nostr relays and WebTorrent trackers.
import { describe, it, expect, vi } from 'vitest';

vi.mock('trystero', async () => (await import('./helpers/sendHub')).nostr);
vi.mock('@trystero-p2p/torrent', async () => (await import('./helpers/sendHub')).trackers);

import { hub, trackers } from './helpers/sendHub';
import { ROOM, DRAWING, SECONDS, pass, until, computer, phone, over, textOf } from './helpers/sendSides';
import { fullerConnection } from '../src/components/strata/send/fullerConnection';
import { PARCEL_MAX_BYTES } from '../src/utils/sendDior';
import { SEND_APP_ID, SEND_RELAYS, SEND_TIMES } from '../src/utils/sendLink';

describe('two ways to find each other (v3.31.59)', () => {
	const filesSent = (pc: ReturnType<typeof computer>) => pc.saw.filter((s, i) => s.phase === 'sending' && s.progress === 0 && pc.saw[i - 1]?.phase !== 'sending').length;

	it('the first one introduces nobody (two clocks a minute apart, dead relays): the drawing comes the second way', async () => {
		hub.firstWay = false;
		const pc = computer();
		await pass(2 * SECONDS);
		const ph = phone();
		await pass(4.9 * SECONDS);
		expect(hub.second).toHaveLength(1);
		await pass(0.2 * SECONDS);
		expect(hub.second).toHaveLength(2);
		await until(() => over(ph));
		expect(textOf(ph.last())).toBe(JSON.stringify(DRAWING));
		await until(() => pc.last().phase === 'sent');
		// It leaves both.
		await pass(5 * SECONDS);
		expect([hub.members[1].gone, hub.second[1].gone]).toEqual([true, true]);
		pc.stop();
		expect([hub.members[0].gone, hub.second[0].gone]).toEqual([true, true]);
	});

	it('when the first one works the phone never goes to the other servers', async () => {
		const pc = computer(), ph = phone();
		hub.pieceMs = 3 * SECONDS;
		await until(() => over(ph));
		await pass(10 * SECONDS);
		expect(hub.second).toHaveLength(1);
		expect(filesSent(pc)).toBe(1);
		pc.stop();
	});

	it('the two come at once: one drawing is kept, the other way is let go, and the computer ends in «sent»', async () => {
		const ph = phone();
		await pass(6 * SECONDS);
		const pc = computer();
		await pass(hub.latencyMs + hub.pieceMs + 50);
		// The first piece decides: the other way is left as soon as its word has had time to go.
		await pass(1.5 * SECONDS);
		expect(hub.second[0].gone).toBe(true);
		expect(hub.members[0].gone).toBe(false);
		await until(() => over(ph));
		expect(textOf(ph.last())).toBe(JSON.stringify(DRAWING));
		const steps = ph.saw.flatMap(s => (s.phase === 'receiving' ? [s.progress] : []));
		expect(steps).toEqual([0.25, 0.5, 0.75, 1]);
		await until(() => pc.last().phase === 'sent');
		await pass(30 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'sent' });
		expect(pc.saw.some(s => s.phase === 'failed')).toBe(false);
		pc.stop();
	});

	it('cut off and tried again, it looks both ways again', async () => {
		hub.firstWay = false;
		const ph = phone();
		await pass(5 * SECONDS + SEND_TIMES.connectMs + 100);
		expect(ph.last()).toMatchObject({ phase: 'failed', why: 'noPeer' });
		const pc = computer(), again = phone();
		await until(() => over(again));
		expect(again.last().phase).toBe('done');
		pc.stop();
	});

	it('two phones find each other the first way, and the computer is only on the second: both get the drawing', async () => {
		const pc = computer();
		hub.members[0].gone = true;
		const a = phone(), b = phone();
		await until(() => over(a) && over(b));
		expect([a.last().phase, b.last().phase]).toEqual(['done', 'done']);
		pc.stop();
	});

	it('the way that is let go is told why, before leaving it', async () => {
		const ph = phone();
		await pass(6 * SECONDS);
		const pc = computer();
		const told: unknown[] = [];
		hub.second.at(-1)!.actions.get('ack')!.message.push(message => told.push(message));
		await until(() => over(ph));
		expect(told).toEqual([{ ok: false, elsewhere: true }]);
		pc.stop();
	});

	it('a device that takes it the other way and goes is not a failure; one that just goes is', async () => {
		for (const elsewhere of [true, false]) {
			hub.reset();
			const pc = computer();
			const other = trackers.joinRoom({}, ROOM);
			const ack = other.makeAction('ack');
			await pass(hub.latencyMs + 1.2 * SECONDS);
			expect(pc.last().phase).toBe('sending');
			if (elsewhere) await ack.send({ ok: false, elsewhere: true }, { target: hub.second[0].id });
			await pass(50);
			await other.leave();
			await pass(50);
			expect(pc.last().phase).toBe(elsewhere ? 'waiting' : 'failed');
			pc.stop();
		}
	});

	it('introduced the second way and not connected is told as such too', async () => {
		hub.firstWay = false; hub.trackersOpen = true;
		const ph = phone();
		await pass(6 * SECONDS);
		hub.second[0].errors.forEach(f => f({ code: 'peer-connect-failed' }));
		await until(() => over(ph));
		expect(ph.last()).toEqual({ phase: 'failed', why: 'noPeer', cause: 'nat' });
	});

	it('with every relay down and a tracker open, the computer can be found and the phone was able to look', async () => {
		hub.relaysOpen = false; hub.trackersOpen = true;
		const pc = computer();
		await pass(20 * SECONDS);
		expect(pc.last()).toEqual({ phase: 'waiting' });
		pc.stop();
		const ph = phone();
		await until(() => over(ph));
		expect(ph.last()).toEqual({ phase: 'failed', why: 'noPeer', cause: 'nobody' });
	});

	it('the second way goes with the same limits and the same connection as the first', () => {
		const pc = computer();
		expect(hub.configs).toHaveLength(2);
		for (const config of hub.configs) expect(config).toMatchObject({ maxReceiveBytes: PARCEL_MAX_BYTES, rtcPolyfill: fullerConnection, identity: 'none', appId: SEND_APP_ID });
		pc.stop();
	});

	it('both sides go to the same relays, and keep the ones an earlier version goes to', () => {
		const pc = computer(), ph = phone();
		const urls = hub.configs.flatMap(c => (c as { relayConfig: { urls?: string[] } }).relayConfig.urls ?? []);
		expect(urls).toEqual([...SEND_RELAYS, ...SEND_RELAYS]);
		// v3.31.49–58 were on these three and two that died.
		expect(SEND_RELAYS).toEqual(expect.arrayContaining(['wss://bucket.coracle.social', 'wss://nostr.overmind.lol', 'wss://nostr.sathoarder.com']));
		expect(new Set(SEND_RELAYS).size).toBe(SEND_RELAYS.length);
		for (const url of SEND_RELAYS) expect(url).toMatch(/^wss:\/\/[a-z0-9.-]+$/);
		pc.stop(); ph.stop();
	});
});
