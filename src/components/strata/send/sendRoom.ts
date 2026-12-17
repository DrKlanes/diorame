// «Enviar al móvil» (v3.31.49): the room where the computer hands the drawing to the phone. The two find each other
// through public Nostr relays (Trystero) and then talk directly, device to device, encrypted (WebRTC): the relays see
// their addresses and the room's name in hash, never the drawing. No server of Diorame's. No React.
// Measured before building (27 meetings of 27 on Moisés's devices, 16 dic 2026): docs/mobile-parallax-investigacion.md §15.
// Without a room password the key that hides the handshake from the relays comes from the room's name, the secret of
// the link [checked in @trystero-p2p/core 0.27.0, crypto.mjs `genKey`].
import { joinRoom, getRelaySockets, type Room } from 'trystero';
import { SEND_APP_ID, SEND_TIMES } from '../../../utils/sendLink';
import { fullerConnection } from './fullerConnection';
import { PARCEL_MAX_BYTES, unpackDior, type Parcel, type Unpacked } from '../../../utils/sendDior';
import type { SentLook } from '../../../utils/viewerFraming';

/** How long without a single relay before the computer says there is no way to be found. */
const OFFLINE_MS = 12_000;
/** After the last byte left, how long the phone may take to say it arrived well. */
const ACK_MS = 20_000;
/** How long the phone waits for the next byte, or for the first one from whoever is in the room, before it gives up. */
const STALL_MS = 60_000;
/** After its answer, how long the phone stays in the room: leaving closes the connection, and the answer with it. */
const LINGER_MS = 1500;

// `maxReceiveBytes`: Trystero makes room for a whole file at its first piece, 256 MiB if nobody says less. Whoever is in
// the room could announce one that big; nothing over what a parcel may weigh is taken in.
const CONFIG = { appId: SEND_APP_ID, identity: 'none', rtcPolyfill: fullerConnection, maxReceiveBytes: PARCEL_MAX_BYTES, relayConfig: { warnOnRelayFailure: false } } as const;
const anyRelayOpen = () => Object.values(getRelaySockets()).some(socket => socket.readyState === WebSocket.OPEN);
/** Null where a room cannot even be asked for (a page without secure context has no crypto to make its keys with). */
const enter = (roomId: string, onError: (code: string) => void = () => undefined): Room | null => {
	try {
		const room = joinRoom(CONFIG, roomId);
		// What goes wrong shows as a peer that never comes, or one that leaves: the states below say it.
		room.onError(error => onError(error.code));
		return room;
	} catch { return null; }
};
const wait = (ms: number) => new Promise<void>(done => { setTimeout(done, ms); });

/** `waiting`: the code is up and nobody has scanned it. `offline`: no relay answers. `sent` / `failed`: how the last
 *  device was served; the code is still good for another one, or for the same one again. */
export type OfferState = { phase: 'waiting' | 'offline' | 'sent' | 'failed' } | { phase: 'sending'; progress: number };

/** The computer: every device that comes into the room gets the drawing. Returns how to leave. */
export function offerDior(roomId: string, parcel: Parcel, onState: (state: OfferState) => void): () => void {
	const room = enter(roomId);
	if (!room) { onState({ phase: 'offline' }); return () => undefined; }
	const file = room.makeAction<Uint8Array>('dior');
	const ack = room.makeAction<{ ok: boolean }>('ack');
	/** Who is being served, and how far along. */
	const going = new Map<string, number>();
	const acks = new Map<string, (ok: boolean) => void>();
	const leavers = new Map<string, () => void>();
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

	const serve = async (peerId: string) => {
		going.set(peerId, 0);
		say();
		const left = new Promise<boolean>(done => { leavers.set(peerId, () => done(false)); });
		const answered = new Promise<boolean>(done => { acks.set(peerId, done); });
		const delivered = file.send(parcel.bytes, { target: peerId, metadata: parcel.meta, onProgress: progress => { if (going.has(peerId)) { going.set(peerId, progress); say(); } } })
			// «Sent» is the other side saying it has the drawing whole, not the last byte leaving here.
			.then(() => Promise.race([answered, wait(ACK_MS).then(() => false)]), () => false);
		const ok = await Promise.race([delivered, left]);
		leavers.delete(peerId);
		acks.delete(peerId);
		going.delete(peerId);
		rest = { phase: ok ? 'sent' : 'failed' };
		say();
	};

	room.onPeerJoin(({ peerId }) => { if (!closed && !going.has(peerId)) void serve(peerId); }, { replay: true });
	room.onPeerLeave(({ peerId }) => { leavers.get(peerId)?.(); });
	ack.onMessage((message, from) => { acks.get(from.peerId)?.(message?.ok === true); });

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
		void Promise.race([room.leave().catch(() => undefined), wait(2000)]);
	};
}

/** Why nobody came, for the count of failures (v3.31.50), not for the message. `nat`: the relays introduced the two and
 *  they could not connect, the case only a TURN server would fix (Trystero's `peer-connect-failed`). `relays`: no relay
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
	const room = enter(roomId, code => { if (code === 'peer-connect-failed') refused = true; });
	if (!room) { onState({ phase: 'failed', why: 'noPeer', cause: 'nobody' }); return () => undefined; }
	const file = room.makeAction<Uint8Array>('dior');
	const ack = room.makeAction<{ ok: boolean }>('ack');
	// Another phone that scanned the same code is in the room too: the computer is whoever sends the drawing.
	const here = new Set<string>();
	let over = false, whole = false, sender: string | null = null, timer: ReturnType<typeof setTimeout> | undefined;
	/** Once someone has started to send, only they are listened to: anyone with the same code is in the room too. */
	const isSender = (peerId: string) => { sender ??= peerId; return sender === peerId; };
	const say = (state: AcceptState) => { if (!over) onState(state); };
	const close = (inMs = 0) => {
		if (over) return;
		over = true;
		clearTimeout(timer);
		clearInterval(relays);
		const leave = () => { void Promise.race([room.leave().catch(() => undefined), wait(2000)]); };
		if (inMs > 0) setTimeout(leave, inMs);
		else leave();
	};
	const end = (state: AcceptState, inMs = 0) => { say(state); close(inMs); };
	const giveUpIn = (ms: number, why: 'noPeer' | 'lost') => {
		clearTimeout(timer);
		timer = setTimeout(() => end(why === 'lost' ? { phase: 'failed', why } : { phase: 'failed', why, cause: refused ? 'nat' : relayed ? 'nobody' : 'relays' }), ms);
	};
	const relays = setInterval(() => { if (anyRelayOpen()) relayed = true; }, 500);
	const lookFor = () => { say({ phase: 'connecting' }); giveUpIn(SEND_TIMES.connectMs, 'noPeer'); };

	lookFor();
	room.onPeerJoin(({ peerId }) => {
		if (over) return;
		here.add(peerId);
		// Someone is here: if it is who sends, it starts at once. A minute for its first byte, not what is left of the wait.
		if (sender === null) giveUpIn(STALL_MS, 'noPeer');
	}, { replay: true });
	room.onPeerLeave(({ peerId }) => {
		here.delete(peerId);
		if (over) return;
		// With every byte here, whoever sent them can go (a panel closed at once): what is left is this side's work.
		if (peerId === sender) { if (!whole) end({ phase: 'failed', why: 'lost' }); }
		// Whoever was here sent nothing and went (another phone, or a panel closed at once): the wait starts over.
		else if (here.size === 0 && sender === null) lookFor();
	});
	file.onReceiveProgress((progress, from) => {
		if (over || whole || !isSender(from.peerId)) return;
		say({ phase: 'receiving', progress });
		giveUpIn(STALL_MS, 'lost');
	});
	file.onMessage(async (bytes, from) => {
		if (over || whole || !isSender(from.peerId)) return;
		whole = true;
		clearTimeout(timer);
		const got = await unpackDior(bytes, from.metadata);
		// The computer is told: its «sent» is this answer.
		void ack.send({ ok: got.ok }, { target: from.peerId }).catch(() => undefined);
		// A «no» needs no staying: leaving says the same to the computer, and «Reintentar» finds the room free.
		if (got.ok) end({ phase: 'done', json: got.json, focalMm: got.focalMm, framing: got.framing }, LINGER_MS);
		else end({ phase: 'failed', why: got.why });
	});
	return () => close();
}
