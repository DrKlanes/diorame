// «Enviar al móvil» (v3.31.49): the room where the computer hands the drawing to the phone. The two find each other
// through public servers (sendWays.ts) and then talk directly, device to device, encrypted (WebRTC): those servers see
// their addresses and the room's name in hash, never the drawing. No server of Diorame's. No React.
// Measured before building (27 meetings of 27 on Moisés's devices, 16 dic 2026): docs/mobile-parallax-investigacion.md §15.
// Without a room password the key that hides the handshake from the relays comes from the room's name, the secret of
// the link [checked in @trystero-p2p/core 0.27.0, crypto.mjs `genKey`].
import type { MessageAction, Room } from 'trystero';
import { SEND_TIMES } from '../../../utils/sendLink';
import { unpackDior, type Parcel, type Unpacked } from '../../../utils/sendDior';
import { anyRelayOpen, enter, type SendWay } from './sendWays';
import type { TablePick } from '../../../utils/tablePick';
import type { SentLook } from '../../../utils/viewerFraming';

/** How long without a single relay before the computer says there is no way to be found. */
const OFFLINE_MS = 12_000;
/** After the last byte left, how long the phone may take to say it arrived well. */
const ACK_MS = 20_000;
/** How long the phone waits for the next byte, or for the first one from whoever is in the room, before it gives up. */
const STALL_MS = 60_000;
/** After its answer, how long the phone stays in the room: leaving closes the connection, and the answer with it. */
const LINGER_MS = 1500;

/** A phone with nobody after this long looks for the computer the second way too. Meeting takes about a second, also on
 *  mobile data (§15.1); no earlier, so as not to show its address to more servers, nor have the drawing sent twice. */
const SECOND_WAY_MS = 5000;

/** The phone's answer: whether the drawing arrived whole. `elsewhere`: it is taking it the other way, this one is over. */
type Ack = { ok: boolean; elsewhere?: boolean };
const leaveRoom = (room: Room) => { void Promise.race([room.leave().catch(() => undefined), wait(2000)]); };
const wait = (ms: number) => new Promise<void>(done => { setTimeout(done, ms); });

/** `waiting`: the code is up and nobody has scanned it. `offline`: no relay answers. `sent` / `failed`: how the last
 *  device was served; the code is still good for another one, or for the same one again. */
export type OfferState = { phase: 'waiting' | 'offline' | 'sent' | 'failed' } | { phase: 'sending'; progress: number };

/** The computer: every device that comes into the room gets the drawing. `latest`: what goes to the table, if it changed after
 *  the drawing was packed (v3.32.5); asked for each device. Returns how to leave. */
export function offerDior(roomId: string, parcel: Parcel, onState: (state: OfferState) => void, latest?: () => Promise<TablePick | null>): () => void {
	const rooms = (['nostr', 'trackers'] as const).map(way => enter(way, roomId)).filter(room => room !== null);
	if (rooms.length === 0) { onState({ phase: 'offline' }); return () => undefined; }
	/** Who is being served, and how far along. A device has another id in each way, so it counts as two. */
	const going = new Map<string, number>();
	const acks = new Map<string, (ok: boolean) => void>();
	const leavers = new Map<string, (how: false | null) => void>();
	const t0 = Date.now();
	let closed = false, offline = false;
	let rest: OfferState = { phase: 'waiting' };
	const say = () => {
		if (closed) return;
		// With two devices at once, the one that is further behind.
		if (going.size > 0) onState({ phase: 'sending', progress: Math.min(...going.values()) });
		// Also after a device was served: the code on screen no longer leads here.
		else onState(offline ? { phase: 'offline' } : rest);
	};

	const serve = async (file: MessageAction<Uint8Array>, peerId: string) => {
		going.set(peerId, 0);
		say();
		const left = new Promise<false | null>(done => { leavers.set(peerId, done); });
		const answered = new Promise<boolean>(done => { acks.set(peerId, done); });
		const changed = latest ? await latest() : null, metadata = changed ? { ...parcel.meta, table: changed } : parcel.meta;
		const delivered = file.send(parcel.bytes, { target: peerId, metadata, onProgress: progress => { if (going.has(peerId)) { going.set(peerId, progress); say(); } } })
			// «Sent» is the other side saying it has the drawing whole, not the last byte leaving here.
			.then(() => Promise.race([answered, wait(ACK_MS).then(() => false)]), () => false);
		const ok = await Promise.race([delivered, left]);
		leavers.delete(peerId);
		acks.delete(peerId);
		going.delete(peerId);
		// Null: the same device is being served the other way, and that one says how it went.
		if (ok !== null) rest = { phase: ok ? 'sent' : 'failed' };
		say();
	};

	for (const room of rooms) {
		const file = room.makeAction<Uint8Array>('dior');
		const ack = room.makeAction<Ack>('ack');
		room.onPeerJoin(({ peerId }) => { if (!closed && !going.has(peerId)) void serve(file, peerId); }, { replay: true });
		room.onPeerLeave(({ peerId }) => { leavers.get(peerId)?.(false); });
		ack.onMessage((message, from) => {
			if (message?.elsewhere === true) leavers.get(from.peerId)?.(null);
			else acks.get(from.peerId)?.(message?.ok === true);
		});
	}

	const relays = setInterval(() => {
		const now = !anyRelayOpen() && Date.now() - t0 > OFFLINE_MS;
		if (now === offline) return;
		offline = now;
		say();
	}, 500);
	say();
	return () => {
		closed = true;
		clearInterval(relays);
		rooms.forEach(leaveRoom);
	};
}

/** Why nobody came, for the count of failures (v3.31.50) and, since v3.31.59, for the message. `nat`: the phone was
 *  introduced to another device (the computer, or another phone with the same code) and they could not connect, the case only a TURN server would fix (Trystero's `peer-connect-failed`). `relays`: no relay
 *  ever answered. `nobody`: neither of those; the computer's panel closed, most of the times. Trystero takes 23 s to say
 *  `peer-connect-failed` [checked in core 0.27.0]: an introduction that comes late in the wait is counted as `nobody`. */
export type NoPeerCause = 'nat' | 'relays' | 'nobody';

/** `noPeer`: the computer was never found. `lost`: found, and gone before the drawing was whole. */
export type AcceptState =
	| { phase: 'connecting' }
	| { phase: 'receiving'; progress: number }
	| ({ phase: 'done'; json: ArrayBuffer } & SentLook)
	| { phase: 'failed'; why: 'noPeer'; cause: NoPeerCause }
	| { phase: 'failed'; why: 'lost' | Extract<Unpacked, { ok: false }>['why'] };

/** The phone: waits in the room for whoever sends the drawing. Ends once, in `done` or `failed`, and leaves by itself.
 *  Returns how to leave before that, without a word. */
export function acceptDior(roomId: string, onState: (state: AcceptState) => void): () => void {
	let refused = false, relayed = false;
	/** The room in each way tried so far, and how to say in it that the drawing is coming the other way. */
	const rooms = new Map<SendWay, { room: Room; passOver: () => void }>();
	// Another phone that scanned the same code is in the room too: the computer is whoever sends the drawing.
	const here = new Set<string>();
	let over = false, whole = false, sender: string | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined, second: ReturnType<typeof setTimeout> | undefined;
	const say = (state: AcceptState) => { if (!over) onState(state); };
	const close = (inMs = 0) => {
		if (over) return;
		over = true;
		clearTimeout(timer);
		clearTimeout(second);
		clearInterval(relays);
		const leave = () => { rooms.forEach(({ room }) => leaveRoom(room)); };
		if (inMs > 0) setTimeout(leave, inMs);
		else leave();
	};
	const end = (state: AcceptState, inMs = 0) => { say(state); close(inMs); };
	const giveUpIn = (ms: number, why: 'noPeer' | 'lost') => {
		clearTimeout(timer);
		timer = setTimeout(() => end(why === 'lost' ? { phase: 'failed', why } : { phase: 'failed', why, cause: refused ? 'nat' : relayed ? 'nobody' : 'relays' }), ms);
	};
	/** Once someone has started to send, only they are listened to: anyone with the same code is in the room too, and the
	 *  computer itself may have come both ways. The other way is over: the drawing would cross twice. */
	const isSender = (way: SendWay, peerId: string) => {
		if (sender === null) {
			sender = peerId;
			clearTimeout(second);
			rooms.forEach(({ passOver }, other) => { if (other !== way) { rooms.delete(other); passOver(); } });
		}
		return sender === peerId;
	};

	/** Looks for the computer one way. False when its room cannot even be asked for. */
	const look = (way: SendWay): boolean => {
		const room = enter(way, roomId, code => { if (code === 'peer-connect-failed') refused = true; });
		if (!room) return false;
		const file = room.makeAction<Uint8Array>('dior');
		const ack = room.makeAction<Ack>('ack');
		const met = new Set<string>();
		rooms.set(way, {
			room,
			passOver: () => {
				for (const target of met) void ack.send({ ok: false, elsewhere: true }, { target }).catch(() => undefined);
				// Leaving closes the connection, and the word with it.
				setTimeout(() => leaveRoom(room), LINGER_MS);
			},
		});
		room.onPeerJoin(({ peerId }) => {
			if (over) return;
			met.add(peerId);
			here.add(peerId);
			// Someone is here: if it is who sends, it starts at once. A minute for its first byte, not what is left of the wait.
			if (sender === null) giveUpIn(STALL_MS, 'noPeer');
		}, { replay: true });
		room.onPeerLeave(({ peerId }) => {
			met.delete(peerId);
			here.delete(peerId);
			if (over) return;
			// With every byte here, whoever sent them can go (a panel closed at once): what is left is this side's work.
			if (peerId === sender) { if (!whole) end({ phase: 'failed', why: 'lost' }); }
			// Whoever was here sent nothing and went (another phone, or a panel closed at once): the wait starts over.
			else if (here.size === 0 && sender === null) lookFor();
		});
		file.onReceiveProgress((progress, from) => {
			if (over || whole || !isSender(way, from.peerId)) return;
			say({ phase: 'receiving', progress });
			giveUpIn(STALL_MS, 'lost');
		});
		file.onMessage(async (bytes, from) => {
			if (over || whole || !isSender(way, from.peerId)) return;
			whole = true;
			clearTimeout(timer);
			const got = await unpackDior(bytes, from.metadata);
			// The computer is told: its «sent» is this answer.
			void ack.send({ ok: got.ok }, { target: from.peerId }).catch(() => undefined);
			// A «no» needs no staying: leaving says the same to the computer, and «Reintentar» finds the room free.
			if (got.ok) end({ phase: 'done', json: got.json, focalMm: got.focalMm, framing: got.framing, table: got.table }, LINGER_MS);
			else end({ phase: 'failed', why: got.why });
		});
		return true;
	};
	const lookFor = () => {
		say({ phase: 'connecting' });
		giveUpIn(SEND_TIMES.connectMs, 'noPeer');
		clearTimeout(second);
		second = setTimeout(() => {
			// Someone may be here and not be who sends: another phone with the same code.
			if (over || sender !== null || rooms.has('trackers') || !look('trackers')) return;
			// The wait counts from here: `peer-connect-failed` takes 23 s, and it has to come within it to be told.
			if (here.size === 0) giveUpIn(SEND_TIMES.connectMs, 'noPeer');
		}, SECOND_WAY_MS);
	};

	const relays = setInterval(() => { if (anyRelayOpen()) relayed = true; }, 500);
	if (!look('nostr')) { end({ phase: 'failed', why: 'noPeer', cause: 'nobody' }); return () => undefined; }
	lookFor();
	return () => close();
}
