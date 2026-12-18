// The Trystero of the tests of «Enviar al móvil»: only a table of rooms. Who is in which, how long a file takes to cross
// piece by piece, messages that never arrive, bytes that arrive changed, relays that do not answer. Each test file gives
// it to the app with its own vi.mock of the two libraries.
type Handler = (...args: unknown[]) => unknown;
export type Member = { id: string; room: string; joins: Handler[]; leaves: Handler[]; errors: Handler[]; peers: Set<Member>; actions: Map<string, { message: Handler[]; progress: Handler[] }>; gone: boolean };
export const hub = {
	rooms: new Map<string, Member[]>(),
	members: [] as Member[],
	/** Those in the rooms of the second way (the trackers, v3.31.59). */
	second: [] as Member[],
	/** Whether the first way introduces anyone: two clocks a minute apart, or relays that pass nothing on. */
	firstWay: true,
	/** What each room was asked for with. */
	configs: [] as unknown[],
	/** How long until two in a room are connected. */
	latencyMs: 300,
	/** A file crosses in this many pieces, one every `pieceMs`. */
	pieces: 4,
	pieceMs: 1000,
	/** How long a whole message is on the way. Whoever leaves before it arrives takes it along: it is lost. */
	wireMs: 5,
	relaysOpen: true,
	trackersOpen: false,
	/** No room can be entered at all. */
	broken: false,
	drops: (_action: string): boolean => false,
	tamper: (bytes: Uint8Array): Uint8Array => bytes,
	meta: (metadata: unknown): unknown => metadata,
	reset() {
		hub.rooms.clear(); hub.members = []; hub.second = []; hub.firstWay = true; hub.configs = []; hub.latencyMs = 300; hub.pieces = 4; hub.pieceMs = 1000; hub.wireMs = 5;
		hub.relaysOpen = true; hub.trackersOpen = false; hub.broken = false; hub.drops = () => false; hub.tamper = bytes => bytes; hub.meta = metadata => metadata;
	},
	join(room: string, all: Member[]) {
		if (hub.broken) throw new Error('no crypto');
		const me: Member = { id: `${all === hub.second ? 'other' : 'peer'}${all.length + 1}`, room, joins: [], leaves: [], errors: [], peers: new Set(), actions: new Map(), gone: false };
		const others = hub.rooms.get(room) ?? [];
		hub.rooms.set(room, [...others, me]);
		all.push(me);
		for (const other of others) {
			setTimeout(() => {
				if (me.gone || other.gone || (all === hub.members && !hub.firstWay)) return;
				me.peers.add(other); other.peers.add(me);
				me.joins.forEach(f => f({ peerId: other.id }));
				other.joins.forEach(f => f({ peerId: me.id }));
			}, hub.latencyMs);
		}
		const wait = (ms: number) => new Promise<void>(done => { setTimeout(done, ms); });
		return {
			onPeerJoin(f: Handler, opts?: { replay?: boolean }) { me.joins.push(f); if (opts?.replay) me.peers.forEach(p => f({ peerId: p.id })); },
			onPeerLeave(f: Handler) { me.leaves.push(f); },
			onError(f: Handler) { me.errors.push(f); },
			makeAction(name: string) {
				const mine = { message: [] as Handler[], progress: [] as Handler[] };
				me.actions.set(name, mine);
				return {
					async send(data: unknown, opts: { target?: string; metadata?: unknown; onProgress?: Handler } = {}) {
						const to = [...me.peers].find(p => p.id === opts.target);
						const alive = () => !me.gone && !!to && !to.gone && me.peers.has(to);
						if (!alive()) throw new Error('disconnected');
						const file = data instanceof Uint8Array;
						// What is said is what was true when it was said: the wire carries a copy.
						const sent = file ? hub.tamper(data.slice()) : JSON.parse(JSON.stringify(data));
						const metadata = opts.metadata === undefined ? undefined : hub.meta(JSON.parse(JSON.stringify(opts.metadata)));
						for (let i = 1; file && i <= hub.pieces; i++) {
							await wait(hub.pieceMs);
							if (!alive()) throw new Error('disconnected');
							opts.onProgress?.(i / hub.pieces, to!.id);
							to!.actions.get(name)?.progress.forEach(f => f(i / hub.pieces, { peerId: me.id }));
						}
						if (hub.drops(name)) return;
						setTimeout(() => {
							if (to!.gone || me.gone) return;
							to!.actions.get(name)?.message.forEach(f => f(sent, { peerId: me.id, metadata }));
						}, hub.wireMs);
					},
					onMessage(f: Handler) { mine.message.push(f); },
					onReceiveProgress(f: Handler) { mine.progress.push(f); },
				};
			},
			leave: async () => {
				if (me.gone) return;
				me.gone = true;
				for (const other of me.peers) { other.peers.delete(me); other.leaves.forEach(f => f({ peerId: me.id })); }
				me.peers.clear();
			},
		};
	},
};

const sockets = (open: boolean) => (open ? { a: { readyState: 1 } } : {});
export const nostr = { joinRoom: (config: unknown, room: string) => { hub.configs.push(config); return hub.join(room, hub.members); }, getRelaySockets: () => sockets(hub.relaysOpen) };
export const trackers = { joinRoom: (config: unknown, room: string) => { hub.configs.push(config); return hub.join(`second ${room}`, hub.second); }, getRelaySockets: () => sockets(hub.trackersOpen) };
