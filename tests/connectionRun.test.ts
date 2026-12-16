// «Enviar al móvil», the connection test (v3.31.44): the computer's run against the phone's, both real
// (send/connectionRun.ts over send/connectionRoom.ts), on a Trystero that is only a table of rooms: who is in which,
// rooms where nobody gets connected, messages that leave and never arrive, a file that arrives changed.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const hub = vi.hoisted(() => {
	type Handler = (...args: unknown[]) => unknown;
	type Member = { id: string; key: string; joins: Handler[]; leaves: Handler[]; peer: Member | null; actions: Map<string, { message: Handler[]; progress: Handler[] }>; gone: boolean };
	const STATS = [
		{ id: 'T', type: 'transport', selectedCandidatePairId: 'P' },
		{ id: 'P', type: 'candidate-pair', localCandidateId: 'L', remoteCandidateId: 'R' },
		{ id: 'L', type: 'local-candidate', candidateType: 'host', protocol: 'udp' },
		{ id: 'R', type: 'remote-candidate', candidateType: 'srflx' },
	];
	const hub = {
		rooms: new Map<string, Member[]>(),
		members: [] as Member[],
		/** Every room entered, in order: `strategy|room`. */
		joined: [] as string[],
		latencyMs: 300,
		/** How long a message is on the way. Whoever leaves before it arrives takes it along: it is lost. */
		wireMs: 5,
		/** Rooms where the two are never connected. */
		deaf: (_room: string): boolean => false,
		/** Messages that leave and never arrive. */
		drops: (_action: string, _data: unknown): boolean => false,
		tamper: (bytes: Uint8Array): Uint8Array => bytes,
		/** Someone else already in a room, who talks to whoever comes: a second phone that scanned the same code. */
		stranger(strategy: string, room: string, says: unknown) {
			const key = `${strategy}|${room}`;
			const it: Member = { id: 'stranger', key, joins: [], leaves: [], peer: null, actions: new Map(), gone: false };
			hub.strangers.push({ key, it, says });
		},
		strangers: [] as { key: string; it: Member; says: unknown }[],
		reset() {
			hub.rooms.clear(); hub.members = []; hub.joined = []; hub.latencyMs = 300; hub.wireMs = 5; hub.strangers = [];
			hub.deaf = () => false; hub.drops = () => false; hub.tamper = bytes => bytes;
		},
		join(strategy: string, room: string) {
			const key = `${strategy}|${room}`;
			const me: Member = { id: `peer${hub.members.length + 1}`, key, joins: [], leaves: [], peer: null, actions: new Map(), gone: false };
			const others = hub.rooms.get(key) ?? [];
			hub.rooms.set(key, [...others, me]);
			hub.members.push(me);
			hub.joined.push(key);
			// A stranger arrives after the real partner, talks at once and goes.
			for (const { key: where, it, says } of hub.strangers) {
				if (where !== key) continue;
				setTimeout(() => {
					if (me.gone) return;
					me.joins.forEach(f => f({ peerId: it.id }));
					me.actions.get('ctl')?.message.forEach(f => f(says, { peerId: it.id }));
					me.leaves.forEach(f => f({ peerId: it.id }));
				}, hub.latencyMs + 1);
			}
			for (const other of others) {
				setTimeout(() => {
					if (me.gone || other.gone || hub.deaf(room)) return;
					me.peer = other; other.peer = me;
					me.joins.forEach(f => f({ peerId: other.id }));
					other.joins.forEach(f => f({ peerId: me.id }));
				}, hub.latencyMs);
			}
			return {
				onPeerJoin(f: Handler) { me.joins.push(f); if (me.peer) f({ peerId: me.peer.id }); },
				onPeerLeave(f: Handler) { me.leaves.push(f); },
				onError() {},
				makeAction(name: string) {
					const mine = { message: [] as Handler[], progress: [] as Handler[] };
					me.actions.set(name, mine);
					return {
						async send(data: unknown, opts: { target?: string; metadata?: unknown; onProgress?: Handler } = {}) {
							const to = me.peer;
							if (me.gone || !to || to.gone || to.id !== opts.target) throw new Error('disconnected');
							if (hub.drops(name, data)) return;
							// What is said is what was true when it was said: the wire carries a copy.
							const sent = data instanceof Uint8Array ? hub.tamper(data.slice()) : JSON.parse(JSON.stringify(data));
							opts.onProgress?.(1, to.id);
							setTimeout(() => {
								if (to.gone || me.gone) return;
								to.actions.get(name)?.progress.forEach(f => f(1, { peerId: me.id }));
								to.actions.get(name)?.message.forEach(f => f(sent, { peerId: me.id, metadata: opts.metadata }));
							}, hub.wireMs);
						},
						onMessage(f: Handler) { mine.message.push(f); },
						onReceiveProgress(f: Handler) { mine.progress.push(f); },
					};
				},
				ping: async () => 3,
				getPeers: () => (me.peer ? { [me.peer.id]: { connection: { getStats: async () => new Map(STATS.map(s => [s.id, s])) } } } : {}),
				leave: async () => {
					if (me.gone) return;
					me.gone = true;
					const other = me.peer;
					if (other && !other.gone && other.peer === me) other.leaves.forEach(f => f({ peerId: me.id }));
				},
			};
		},
	};
	return hub;
});
vi.mock('trystero', () => ({ joinRoom: (_config: unknown, room: string) => hub.join('nostr', room), getRelaySockets: () => ({ a: { readyState: 1 } }) }));
vi.mock('@trystero-p2p/torrent', () => ({ joinRoom: (_config: unknown, room: string) => hub.join('torrent', room), getRelaySockets: () => ({ a: { readyState: 1 } }) }));

import { runReceiver, runSender, type RunState } from '../src/components/strata/send/connectionRun';
import { sendSummary, SEND_PAYLOAD_BYTES, SEND_PLAN } from '../src/utils/sendLink';

const ROOM = 'R'.repeat(22);
const INFO = { agent: 'iPhone · Safari 19', network: 'wifi', version: 'test' };
const MINUTES = 60_000;

beforeEach(() => {
	vi.useFakeTimers();
	hub.reset();
	vi.stubGlobal('WebSocket', { OPEN: 1 });
	vi.stubGlobal('window', {
		setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
		setInterval: (f: () => void, ms: number) => setInterval(f, ms), clearInterval: (id: ReturnType<typeof setInterval>) => clearInterval(id),
	});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** The computer opens the page, the phone scans a second later, and the two are left alone for a while. */
async function play(forMs: number) {
	const computer: RunState[] = [], phone: RunState[] = [];
	const stopComputer = runSender(ROOM, s => computer.push(s));
	await vi.advanceTimersByTimeAsync(1000);
	const stopPhone = runReceiver(ROOM, INFO, s => phone.push(s));
	await vi.advanceTimersByTimeAsync(forMs);
	const open = hub.members.filter(m => !m.gone).length;
	stopComputer(); stopPhone();
	return {
		/** Rooms still entered when the two were left alone, before anything was stopped. */
		open, computer: computer.at(-1)!, phone: phone.at(-1)!, computerSaw: computer.map(s => s.phase), phoneSaw: phone.map(s => s.phase) };
}
const plan = (state: RunState) => state.mine.filter(r => r.kind === 'plan');

describe('a run where everything connects', () => {
	it('crosses the file whole and meets again in every room of the series', async () => {
		const { computer, phone, computerSaw, open } = await play(1 * MINUTES);
		expect(open).toBe(0);
		expect(computer.phase).toBe('done');
		expect(phone.phase).toBe('done');
		expect(computerSaw).toContain('waiting');
		expect(computer.transfer).toMatchObject({ ok: true, bytes: SEND_PAYLOAD_BYTES });
		expect(phone.transfer).toMatchObject({ ok: true, bytes: SEND_PAYLOAD_BYTES });
		expect(plan(computer).map(r => [r.n, r.strategy])).toEqual(SEND_PLAN.map((s, i) => [i + 1, s]));
		expect(plan(computer).every(r => r.peerMs !== null && r.path === 'host/srflx udp' && r.rttMs === 3 && r.relays === 1)).toBe(true);
		// The computer ends up with what the phone measured, down to its last attempt, and with which phone it was.
		expect(computer.theirs.filter(r => r.kind === 'plan')).toHaveLength(SEND_PLAN.length);
		expect(computer.theirs.every(r => r.peerMs !== null)).toBe(true);
		expect(computer.theirInfo).toEqual(INFO);
	});

	it('uses a new room for every meeting, and only rooms made from the secret of the link', async () => {
		await play(1 * MINUTES);
		expect(hub.joined.every(key => key.split('|')[1].startsWith(ROOM))).toBe(true);
		const planRooms = hub.joined.filter(key => /-\d+$/.test(key));
		expect(new Set(planRooms).size).toBe(SEND_PLAN.length);
		// Each of them entered twice: once by each device.
		expect(planRooms).toHaveLength(SEND_PLAN.length * 2);
		expect(planRooms.filter(key => key.startsWith('torrent|'))).toHaveLength(SEND_PLAN.length);
	});

	it('leaves every room when it is stopped, and says nothing afterwards', async () => {
		const seen: RunState[] = [];
		const stop = runSender(ROOM, s => seen.push(s));
		await vi.advanceTimersByTimeAsync(3000);
		expect(hub.members.filter(m => !m.gone)).toHaveLength(2);
		stop();
		const said = seen.length;
		await vi.advanceTimersByTimeAsync(1 * MINUTES);
		expect(hub.members.every(m => m.gone)).toBe(true);
		expect(seen).toHaveLength(said);
	});
});

describe('a run where something fails', () => {
	it('counts a room where they never connect as a miss, goes back to where they first met and carries on', async () => {
		hub.deaf = room => room === `${ROOM}-3`;
		const { computer, phone } = await play(5 * MINUTES);
		expect(computer.phase).toBe('done');
		expect(phone.phase).toBe('done');
		expect(plan(computer).map(r => [r.n, r.peerMs !== null])).toEqual(SEND_PLAN.map((_, i) => [i + 1, i + 1 !== 3]));
		expect(sendSummary(computer.mine)).toMatchObject([{ strategy: 'nostr', tried: 4, met: 3 }, { strategy: 'torrent', tried: 4, met: 4 }]);
		expect(sendSummary(computer.theirs)).toMatchObject([{ strategy: 'nostr', tried: 4, met: 3 }, { strategy: 'torrent', tried: 4, met: 4 }]);
		expect(computer.mine.filter(r => r.kind === 'home')).toHaveLength(1);
	});

	it('does not count as a miss a room the phone was never told about: a lost message is not a relay that failed', async () => {
		let lost = 0;
		hub.drops = (action, data) => action === 'ctl' && (data as { t: string; n?: number }).t === 'go' && (data as { n?: number }).n === 5 && lost++ === 0;
		const { computer, phone } = await play(5 * MINUTES);
		expect(lost).toBeGreaterThan(0);
		expect(computer.phase).toBe('done');
		expect(phone.phase).toBe('done');
		expect(computer.mine.filter(r => r.kind === 'home')).toHaveLength(1);
		expect(plan(computer).map(r => r.n)).toEqual(SEND_PLAN.map((_, i) => i + 1));
		expect(sendSummary(computer.mine)).toMatchObject([{ strategy: 'nostr', tried: 4, met: 4 }, { strategy: 'torrent', tried: 4, met: 4 }]);
		expect(sendSummary(computer.theirs)).toMatchObject([{ strategy: 'nostr', tried: 4, met: 4 }, { strategy: 'torrent', tried: 4, met: 4 }]);
	});

	it('is a finished run for the phone when only the last word is lost', async () => {
		hub.drops = (action, data) => action === 'ctl' && (data as { t: string }).t === 'done';
		const { computer, phone } = await play(5 * MINUTES);
		expect(computer.phase).toBe('done');
		expect(phone.phase).toBe('done');
	});

	it('runs the series without the file when the computer never hears the phone\'s first words', async () => {
		let lost = 0;
		hub.drops = (action, data) => action === 'ctl' && (data as { t: string }).t === 'rows' && lost++ === 0;
		const { computer, phone } = await play(3 * MINUTES);
		expect(lost).toBeGreaterThan(0);
		expect(computer.transfer).toBeNull();
		expect(phone.transfer).toBeNull();
		expect(computer.phase).toBe('done');
		expect(phone.phase).toBe('done');
		expect(sendSummary(computer.mine).map(s => [s.tried, s.met])).toEqual([[4, 4], [4, 4]]);
	});

	it('learns that the file arrived from what the phone says later, when its «it arrived» is lost', async () => {
		hub.drops = (action, data) => action === 'ctl' && (data as { t: string }).t === 'ack';
		const { computer, phone } = await play(5 * MINUTES);
		expect(phone.transfer).toMatchObject({ ok: true });
		expect(computer.transfer).toMatchObject({ ok: true, bytes: SEND_PAYLOAD_BYTES, sendMs: null });
		expect(computer.phase).toBe('done');
	});

	it('listens only to the device it met: someone else in the room cannot send the phone elsewhere', async () => {
		hub.stranger('nostr', `${ROOM}-3`, { t: 'go', n: 1 });
		const { computer, phone } = await play(3 * MINUTES);
		expect(computer.phase).toBe('done');
		expect(phone.phase).toBe('done');
		expect(computer.theirInfo).toEqual(INFO);
		expect(computer.theirs.filter(r => r.kind === 'plan')).toHaveLength(SEND_PLAN.length);
		expect(computer.mine.filter(r => r.kind === 'home')).toHaveLength(0);
	});

	it('keeps a room open until the phone has left it: a slow link does not lose «go»', async () => {
		hub.wireMs = 400;
		const { computer, phone } = await play(2 * MINUTES);
		expect(computer.phase).toBe('done');
		expect(phone.phase).toBe('done');
		expect(computer.mine.filter(r => r.kind === 'home')).toHaveLength(0);
		expect(sendSummary(computer.mine).map(s => [s.tried, s.met])).toEqual([[4, 4], [4, 4]]);
	});

	it('says the file arrived broken when a byte changed on the way, and still runs the series', async () => {
		hub.tamper = bytes => { bytes[bytes.length >> 1] ^= 1; return bytes; };
		const { computer, phone } = await play(1 * MINUTES);
		expect(computer.transfer).toMatchObject({ ok: false });
		expect(phone.transfer).toMatchObject({ ok: false });
		expect(computer.phase).toBe('done');
		expect(sendSummary(computer.mine).map(s => s.met)).toEqual([4, 4]);
	});

	it('gives up when they cannot find each other again, instead of waiting for ever', async () => {
		// Only the first meeting works: every room of the series is deaf, and so is the way back.
		let met = false;
		hub.deaf = () => { const was = met; met = true; return was; };
		const { computer, phone, open } = await play(10 * MINUTES);
		// Giving up is leaving: nobody stays announced in a room that no one will come back to.
		expect(open).toBe(0);
		expect(computer.phase).toBe('lost');
		expect(phone.phase).toBe('lost');
		expect(sendSummary(computer.mine)[0]).toMatchObject({ tried: 1, met: 0 });
	});

	it('tells the phone that it found nobody when the computer is not there', async () => {
		const seen: RunState[] = [];
		const stop = runReceiver(ROOM, INFO, s => seen.push(s));
		await vi.advanceTimersByTimeAsync(5 * MINUTES);
		stop();
		expect(seen.at(-1)!.phase).toBe('failed');
		expect(seen.at(-1)!.note).toBeNull();
		// Both strategies, twice each, before giving up.
		expect(seen.at(-1)!.mine.map(r => r.strategy)).toEqual(['nostr', 'torrent', 'nostr', 'torrent']);
		expect(hub.members.every(m => m.gone)).toBe(true);
	});
});
