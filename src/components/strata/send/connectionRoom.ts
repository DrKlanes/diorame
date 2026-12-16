// «Enviar al móvil», the connection test (v3.31.44): one stay in one room, measured. The two devices find each other
// through public relays (Trystero) and then talk directly, device to device, encrypted (WebRTC). No React.
// Without a room password the key that hides the handshake from the relays comes from the room's name, which is the
// secret of the link: a relay only ever sees its hash [checked in @trystero-p2p/core 0.27.0, crypto.mjs `genKey`].
import { joinRoom as joinNostr, getRelaySockets as nostrSockets, type MessageAction, type Room } from 'trystero';
import { joinRoom as joinTorrent, getRelaySockets as torrentSockets } from '@trystero-p2p/torrent';
import { pathOf, type SendInfo, type SendRow, type SendStrategy, type SendTransfer } from '../../../utils/sendLink';

/** A name of Diorame's own: on public relays the rooms of every app share one space. The Nostr strategy also picks
 *  its relays from it (5 of ~30, shuffled by this name): the real feature keeps this name, or the test does not
 *  stand for it [checked in @trystero-p2p/nostr 0.27.0]. */
const APP_ID = 'diorame.dumaker.com/enviar-prueba';
const STRATEGY = {
	nostr: { join: joinNostr, sockets: nostrSockets },
	torrent: { join: joinTorrent, sockets: torrentSockets },
} as const;

/** What the two say to each other once connected. `rows`: all the phone has measured so far, and the attempt it is at. */
export type Ctl =
	| { t: 'rows'; next: number; rows: SendRow[]; info: SendInfo; transfer: SendTransfer | null }
	| { t: 'go'; n: number }
	| { t: 'done' }
	| { t: 'ack'; ok: boolean; ms: number };
/** What arrives: those words, or the test file. */
export type Mail = Ctl | { t: 'file'; bytes: Uint8Array; metadata: unknown };

const now = () => performance.now();
export const wait = (ms: number) => new Promise<void>(done => { window.setTimeout(done, Math.max(0, ms)); });

/** What arrived and nobody has read yet: a message can come before whoever waits for it. */
function mailbox<T>() {
	const items: T[] = [];
	let wake: (() => void) | null = null;
	return {
		push(item: T) { items.push(item); wake?.(); },
		async take<S extends T = T>(match: ((item: T) => item is S) | ((item: T) => boolean), ms: number): Promise<S | null> {
			const end = now() + ms;
			for (;;) {
				const i = items.findIndex(match);
				if (i >= 0) return items.splice(i, 1)[0] as S;
				const left = end - now();
				if (left <= 0) return null;
				await new Promise<void>(done => { wake = done; window.setTimeout(done, left); });
			}
		},
	};
}

export type Live = {
	row: SendRow;
	/** The other device's id once it is here; null if the wait ran out. */
	peer: Promise<string | null>;
	/** The other device left the room, or its connection dropped. */
	peerLeft: Promise<void>;
	inbox: ReturnType<typeof mailbox<Mail>>;
	onFileProgress: ((progress: number) => void) | null;
	say(message: Ctl, to: string): Promise<boolean>;
	sendFile(bytes: Uint8Array, metadata: { sum: number; bytes: number }, to: string, onProgress: (progress: number) => void): Promise<boolean>;
	/** Round trip and route to the other device, written on the row. */
	measure(peerId: string): Promise<void>;
	leave(): Promise<void>;
};

export function joinSendRoom(strategy: SendStrategy, roomId: string, kind: SendRow['kind'], n: number, connectMs: number): Live {
	const t0 = now(), via = STRATEGY[strategy];
	const row: SendRow = { kind, n, strategy, relayMs: null, relays: 0, peerMs: null, path: null, rttMs: null, errors: [] };
	// A passing identity: nothing about this device is kept for the next visit.
	const room: Room = via.join({ appId: APP_ID, identity: 'none', relayConfig: { warnOnRelayFailure: false } }, roomId);
	// Leaving a strategy's last room closes its relay sockets [checked in core 0.27.0, relay-manager.mjs]: every stay
	// opens them again, as a phone that has just scanned the code would. The count is the strategy's, not this room's.
	const countRelays = () => {
		const open = Object.values(via.sockets()).filter(s => s.readyState === WebSocket.OPEN).length;
		row.relays = Math.max(row.relays, open);
		if (open > 0 && row.relayMs === null) row.relayMs = now() - t0;
	};
	countRelays();
	const relays = window.setInterval(countRelays, 100);
	room.onError(error => { if (!row.errors.includes(error.code)) row.errors.push(error.code); });

	// The first to arrive is the other device, and only it is listened to: a second phone that scanned the same code
	// cannot put its words into this run.
	let partner: string | null = null, partnerGone = () => {};
	const ctl: MessageAction<Ctl> = room.makeAction<Ctl>('ctl');
	const file: MessageAction<Uint8Array> = room.makeAction<Uint8Array>('file');
	const inbox = mailbox<Mail>();
	const live: Live = {
		row, inbox, onFileProgress: null,
		peer: new Promise<string | null>(done => {
			const timer = Number.isFinite(connectMs) ? window.setTimeout(() => done(null), connectMs) : 0;
			room.onPeerJoin(({ peerId }) => {
				if (partner !== null) return;
				partner = peerId;
				window.clearTimeout(timer);
				row.peerMs = now() - t0;
				countRelays();
				done(peerId);
			}, { replay: true });
		}),
		peerLeft: new Promise<void>(done => { partnerGone = done; }),
		say: (message, to) => ctl.send(message, { target: to }).then(() => true, () => false),
		sendFile: (bytes, metadata, to, onProgress) => file.send(bytes, { target: to, metadata, onProgress }).then(() => true, () => false),
		async measure(peerId) {
			row.rttMs = await Promise.race([room.ping(peerId).catch(() => null), wait(5000).then(() => null)]);
			try {
				const entries: { [key: string]: unknown }[] = [];
				(await room.getPeers()[peerId]?.connection?.getStats())?.forEach(entry => { entries.push(entry); });
				row.path = pathOf(entries);
			} catch { /* a connection that is already gone has no route to tell */ }
		},
		async leave() {
			window.clearInterval(relays);
			await Promise.race([room.leave().catch(() => undefined), wait(2000)]);
		},
	};
	room.onPeerLeave(({ peerId }) => { if (peerId === partner) partnerGone(); });
	ctl.onMessage((message, from) => { if (from.peerId === partner) inbox.push(message); });
	file.onMessage((bytes, from) => { if (from.peerId === partner) inbox.push({ t: 'file', bytes, metadata: from.metadata }); });
	file.onReceiveProgress((progress, from) => { if (from.peerId === partner) live.onFileProgress?.(progress); });
	return live;
}
