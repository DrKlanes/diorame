// «Enviar al móvil»: the two ways in which the two devices find each other (v3.31.59). Until then there was one, Nostr, and
// whatever stopped it stopped the sending: relays that close, a network that blocks them, or two clocks more than a minute
// apart (its messages carry the time, and a relay passes on only those of the last 60 s of whoever listens) [checked in
// @trystero-p2p/nostr 0.27.0, protocol.mjs `subscribeSince`, and provoked: docs/mobile-parallax-investigacion.md §15.4].
// The second one is the WebTorrent trackers the connection test measured (§15.1): other servers, and no clock.
import { joinRoom as joinNostr, getRelaySockets as nostrSockets, type Room } from 'trystero';
import { joinRoom as joinTrackers, getRelaySockets as trackerSockets } from '@trystero-p2p/torrent';
import { SEND_APP_ID, SEND_RELAYS } from '../../../utils/sendLink';
import { PARCEL_MAX_BYTES } from '../../../utils/sendDior';
import { fullerConnection } from './fullerConnection';

/** The order the phone tries them in. The computer waits on both from the start. */
export type SendWay = 'nostr' | 'trackers';

// `maxReceiveBytes`: Trystero makes room for a whole file at its first piece, 256 MiB if nobody says less. Whoever is in
// the room could announce one that big; nothing over what a parcel may weigh is taken in.
const CONFIG = { appId: SEND_APP_ID, identity: 'none', rtcPolyfill: fullerConnection, maxReceiveBytes: PARCEL_MAX_BYTES } as const;
const JOIN: Record<SendWay, (roomId: string) => Room> = {
	nostr: roomId => joinNostr({ ...CONFIG, relayConfig: { urls: [...SEND_RELAYS], warnOnRelayFailure: false } }, roomId),
	trackers: roomId => joinTrackers({ ...CONFIG, relayConfig: { warnOnRelayFailure: false } }, roomId),
};

export const anyRelayOpen = () => [nostrSockets, trackerSockets].some(of => Object.values(of()).some(socket => socket.readyState === WebSocket.OPEN));

/** Null where a room cannot even be asked for (a page without secure context has no crypto to make its keys with). */
export function enter(way: SendWay, roomId: string, onError: (code: string) => void = () => undefined): Room | null {
	try {
		const room = JOIN[way](roomId);
		// What goes wrong shows as a peer that never comes, or one that leaves: the states of sendRoom.ts say it.
		room.onError(error => onError(error.code));
		return room;
	} catch { return null; }
}
