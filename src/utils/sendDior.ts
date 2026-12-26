// «Enviar al móvil»: the drawing as a parcel — what leaves the computer and what the phone makes of it —
// and the link of the QR code. No DOM, no network: the room is components/strata/send/sendRoom.ts.
// The drawing travels compressed (gzip): a .dior is JSON, and on mobile data every megabyte is seconds (the example
// scene goes from 5,5 MB to 1,6; measured 16 dic 2026, docs/mobile-parallax-investigacion.md §15). Written as a .dior is
// (utils/diorFile.ts), with the decimals that count: with all of them it weighs twice as much.
import { diorText } from './diorFile';
import { checksum, roomFromHash } from './sendLink';
import { readTablePick, type TablePick } from './tablePick';
import { OWN_LOOK, readFraming, type SentFraming, type SentLook } from './viewerFraming';
import type { Shape } from '../types/strataTypes';

/** Trystero 0.27 needs it: Safari / iOS 17.4, Chrome 119, Firefox 121. Here, not in the room: asking must not load Trystero. */
export const SEND_SUPPORTED = typeof (Promise as { withResolvers?: unknown }).withResolvers === 'function' && typeof RTCPeerConnection === 'function';

/** What the two must agree on. A phone that meets a higher number says «update» instead of reading it wrong. */
export const PARCEL_VERSION = 1;
/** The largest drawing sent, as JSON: the viewer's own limit for a file (utils/sharedDior.ts). */
export const PARCEL_MAX_BYTES = 50 * 1024 * 1024;

export type ParcelMeta = {
	v: number;
	gz: boolean;
	/** Bytes that travel (what the panel shows), and their checksum. */
	bytes: number;
	sum: number;
	/** Bytes of the JSON once unpacked. */
	raw: number;
	/** The lens the computer is looking through, so the phone opens on the same one. */
	focalMm: number | null;
	/** And the framing, when it is not the one the drawing opens with (absent in a parcel from an older version). */
	framing?: SentFraming | null;
	/** And what it takes to the table (absent in a parcel from an older version). */
	table?: TablePick | null;
};
export type Parcel = { bytes: Uint8Array<ArrayBuffer>; meta: ParcelMeta };
/** `newer`: sent by a later Diorame than this one. `damaged`: not what left, or not a parcel at all. */
export type Unpacked = ({ ok: true; json: ArrayBuffer } & SentLook) | { ok: false; why: 'newer' | 'damaged' };

const squeeze = async (bytes: Uint8Array<ArrayBuffer>, how: CompressionStream | DecompressionStream, limit: number): Promise<Uint8Array<ArrayBuffer> | null> => {
	const reader = new Blob([bytes]).stream().pipeThrough(how).getReader();
	const parts: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.length;
		// Past what it said it would be: not read to the end (a few kilobytes can unpack into gigabytes).
		if (size > limit) { void reader.cancel().catch(() => undefined); return null; }
		parts.push(value);
	}
	const out = new Uint8Array(size);
	let at = 0;
	for (const p of parts) { out.set(p, at); at += p.length; }
	return out;
};

/** `tooBig`: over the viewer's limit, or more text than the browser can hold. A browser without CompressionStream sends it as it is. */
export async function packDior(project: unknown, look: SentLook = OWN_LOOK): Promise<Parcel | 'tooBig'> {
	let raw: Uint8Array<ArrayBuffer>;
	try { raw = new TextEncoder().encode(diorText(project as { shapes: Shape[] })); } catch { return 'tooBig'; }
	if (raw.length > PARCEL_MAX_BYTES) return 'tooBig';
	const packed = typeof CompressionStream === 'function' ? await squeeze(raw, new CompressionStream('gzip'), Infinity).catch(() => null) : null;
	const bytes = packed ?? raw;
	return { bytes, meta: { v: PARCEL_VERSION, gz: packed !== null, bytes: bytes.length, sum: checksum(bytes), raw: raw.length, ...look } };
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

/** Never throws. The JSON it returns is for parseDior, which is who says whether it is a drawing. */
export async function unpackDior(bytes: unknown, meta: unknown): Promise<Unpacked> {
	const m = meta as Partial<ParcelMeta> | null;
	if (!(bytes instanceof Uint8Array) || !m || typeof m !== 'object' || !isCount(m.v)) return { ok: false, why: 'damaged' };
	if (m.v > PARCEL_VERSION) return { ok: false, why: 'newer' };
	if (!isCount(m.raw) || !isCount(m.sum) || typeof m.gz !== 'boolean' || m.raw > PARCEL_MAX_BYTES || checksum(bytes) !== m.sum) return { ok: false, why: 'damaged' };
	const focalMm = typeof m.focalMm === 'number' && Number.isFinite(m.focalMm) && m.focalMm > 0 ? m.focalMm : null;
	try {
		const raw = m.gz ? await squeeze(new Uint8Array(bytes), new DecompressionStream('gzip'), m.raw) : new Uint8Array(bytes);
		if (!raw || raw.length !== m.raw) return { ok: false, why: 'damaged' };
		return { ok: true, json: raw.buffer, focalMm, framing: readFraming(m.framing), table: readTablePick(m.table) };
	} catch { return { ok: false, why: 'damaged' }; }
}

/** The link of the QR code: the viewer's page, asked to receive. `conexion` is what keeps it off the service worker's
 *  precached shell (vite.config.ts, navigateFallbackDenylist): the phone always runs the
 *  published version, never one it kept from an earlier visit. The room goes after the #: it never leaves the browser.
 *  `table`: to be put on a table on landing (utils/tableLaunch.ts reads it). `tail`: what the sender's own address passes on (utils/tableInk.ts). */
export const receiveLinkUrl = (origin: string, pathname: string, room: string, table = false, tail = '') => `${origin}${pathname}?ver&conexion=recibir${table ? '&mesa' : ''}${tail}#${room}`;
export const isReceiveLaunch = (search: string): boolean => {
	const params = new URLSearchParams(search);
	return params.has('ver') && params.get('conexion') === 'recibir';
};
/** The room of a receive link; null when the link lost it on the way. */
export const receiveRoomOf = (hash: string): string | null => roomFromHash(hash);
