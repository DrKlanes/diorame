// «Enviar al móvil», the connection test (v3.31.44): what the two devices agree on without talking — the room in the
// link, the order of the attempts, the test file and its checksum — and how a run is read afterwards. No DOM, no network.
// The study behind it: docs/mobile-parallax-investigacion.md §15.

/** The ways the two devices find each other, in the order they are tried: public relays of two different networks. */
export const SEND_STRATEGIES = ['nostr', 'torrent'] as const;
export type SendStrategy = typeof SEND_STRATEGIES[number];

/** The attempts after the first meeting, alternated so that a bad minute of the network falls on both alike. */
export const SEND_PLAN: readonly SendStrategy[] = ['nostr', 'torrent', 'nostr', 'torrent', 'nostr', 'torrent', 'nostr', 'torrent'];

export const SEND_TIMES = {
	/** How long a device waits in a room for the other one. Not shorter: Trystero only says that the two were
	 *  introduced but could not connect (`peer-connect-failed`, the case a TURN server would fix) 23,3 s after
	 *  answering, and says nothing once the room is left [checked in core 0.27.0, signal-handler.mjs]. */
	connectMs: 32_000,
	/** After meeting, how long the few words they owe each other may take. */
	exchangeMs: 10_000,
	/** How long the two wait for each other back in the room where they first met. */
	homeMs: 90_000,
	transferMs: 120_000,
} as const;
export const SEND_PAYLOAD_BYTES = 4 * 1024 * 1024;

/** A name of Diorame's own: on public relays the rooms of every app share one space. The test and the feature (v3.31.49,
 *  send/sendRoom.ts) share it on purpose: what was measured is what is used. The «prueba» in it is only a name now:
 *  with another one, two versions of Diorame would not find each other. */
export const SEND_APP_ID = 'diorame.dumaker.com/enviar-prueba';

/** The Nostr relays, by hand since v3.31.59: before, Trystero picked 5 of its ~30 from the name above, for ever the same
 *  ones, and two of them had died. The first three are the ones left of those five: a version before this one meets this
 *  one there, so they stay while they answer. The rest, from other operators, all seen to pass messages on. Checking
 *  them: docs/mobile-parallax-investigacion.md §15.4. */
export const SEND_RELAYS = [
	'wss://bucket.coracle.social', 'wss://nostr.overmind.lol', 'wss://nostr.sathoarder.com',
	'wss://relay.primal.net', 'wss://relay.nostr.net', 'wss://nostr.azzamo.net', 'wss://no.str.cr',
] as const;

/** One stay in a room, as the device that was in it measured it. */
export type SendRow = {
	/** `lobby`: the first meeting. `plan`: an attempt of the series. `home`: back to the first room after a miss. */
	kind: 'lobby' | 'plan' | 'home';
	n: number;
	strategy: SendStrategy;
	/** First relay answering, ms from entering the room; `relays`: the most that answered at once. */
	relayMs: number | null;
	relays: number;
	/** The other device arrived, ms from entering the room. Null: it never did. */
	peerMs: number | null;
	/** How the two ended up connected: `host/host` (same network), `srflx/…` (through the routers), `relay/…`. */
	path: string | null;
	rttMs: number | null;
	errors: string[];
};
export type SendInfo = { agent: string; network: string | null; version: string };
export type SendTransfer = { ok: boolean; bytes: number; sendMs: number | null; receiveMs: number | null };

const ROOM = /^[A-Za-z0-9]{22}$/;
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** A room nobody can guess: 22 characters, ~131 bits. It is the only secret: whoever has it can join. */
export function newSendRoom(fill: (bytes: Uint8Array<ArrayBuffer>) => unknown = b => crypto.getRandomValues(b)): string {
	let out = '';
	// Bytes past the last whole run of the alphabet would favour its first characters: asked for again.
	while (out.length < 22) {
		const bytes = new Uint8Array(32);
		fill(bytes);
		for (const b of bytes) if (b < 248 && out.length < 22) out += ALPHABET[b % 62];
	}
	return out;
}

/** The link the phone opens. The room goes after the #: that part never leaves the browser, not even to Diorame's host. */
export const sendLinkUrl = (origin: string, pathname: string, room: string) => `${origin}${pathname}?conexion=1#${room}`;
export function roomFromHash(hash: string): string | null {
	const room = hash.replace(/^#/, '');
	return ROOM.test(room) ? room : null;
}
export const lobbyRoom = (room: string, strategy: SendStrategy) => `${room}-l-${strategy}`;
export const planRoom = (room: string, n: number) => `${room}-${n}`;

/** The test file: bytes that do not compress, the same on both devices for the same seed. */
export function testPayload(bytes: number, seed: number): Uint8Array {
	const words = new Uint32Array(Math.ceil(bytes / 4));
	let x = seed >>> 0 || 1;
	for (let i = 0; i < words.length; i++) {
		x ^= x << 13; x >>>= 0;
		x ^= x >>> 17;
		x ^= x << 5; x >>>= 0;
		words[i] = x;
	}
	return new Uint8Array(words.buffer, 0, bytes);
}
/** FNV-1a, 32 bits: enough to see that what arrived is what left. */
export function checksum(bytes: Uint8Array): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
	return h >>> 0;
}

/** Which device and browser, in a few words: enough to tell the runs apart, nothing that singles a device out. */
export function agentOf(ua: string): string {
	const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
		: /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '?';
	const browser = /(Edg|EdgiOS|EdgA)\/(\d+)/.exec(ua) ?? /(Firefox|FxiOS)\/(\d+)/.exec(ua) ?? /(CriOS|Chrome)\/(\d+)/.exec(ua)
		?? (/Safari\//.test(ua) ? /(Version)\/(\d+)/.exec(ua) : null);
	const name = !browser ? '?' : /^Edg/.test(browser[1]) ? 'Edge' : /^F/.test(browser[1]) ? 'Firefox' : browser[1] === 'Version' ? 'Safari' : 'Chrome';
	return `${device} · ${name}${browser ? ` ${browser[2]}` : ''}`;
}

type Stat = { [key: string]: unknown };
/** The route the connection settled on, from the entries of `RTCPeerConnection.getStats()`. */
export function pathOf(stats: readonly Stat[]): string | null {
	const byId = new Map(stats.map(s => [s.id, s]));
	const chosen = stats.find(s => s.type === 'transport' && typeof s.selectedCandidatePairId === 'string');
	const pair = (chosen && byId.get(chosen.selectedCandidatePairId))
		?? stats.find(s => s.type === 'candidate-pair' && s.selected === true)
		?? stats.find(s => s.type === 'candidate-pair' && s.nominated === true && s.state === 'succeeded');
	if (!pair) return null;
	const local = byId.get(pair.localCandidateId), remote = byId.get(pair.remoteCandidateId);
	if (!local || !remote) return null;
	const protocol = typeof local.protocol === 'string' ? ` ${local.protocol}` : '';
	return `${String(local.candidateType)}/${String(remote.candidateType)}${protocol}`;
}

const median = (values: number[]) => {
	const s = [...values].sort((a, b) => a - b), mid = s.length >> 1;
	return s.length === 0 ? null : s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const ms = (v: number | null) => v === null ? '—' : `${Math.round(v)} ms`;

/** How each strategy did in the series, as one device saw it: how many attempts met, and how long the meeting took. */
export function sendSummary(rows: readonly SendRow[]) {
	return SEND_STRATEGIES.map(strategy => {
		const tried = rows.filter(r => r.kind === 'plan' && r.strategy === strategy);
		const met = tried.filter(r => r.peerMs !== null);
		return { strategy, tried: tried.length, met: met.length, medianMs: median(met.map(r => r.peerMs as number)) };
	});
}

/** `host`: the computer's side, where the first room measures how long the phone took to be brought in, not a meeting.
 *  `pending`: the room is still open. */
export function rowLine(r: SendRow, as: { host?: boolean; pending?: boolean } = {}): string {
	const waited = as.host && r.kind === 'lobby';
	const met = r.peerMs === null ? (as.pending ? 'esperando…' : waited ? 'el móvil no entró por aquí' : 'NO CONECTA')
		: waited ? `el móvil entró a los ${(r.peerMs / 1000).toFixed(1)} s` : `conecta en ${ms(r.peerMs)}`;
	return `${r.kind === 'plan' ? String(r.n).padStart(2) : r.kind === 'lobby' ? ' 0' : ' ↩'} ${r.kind.padEnd(5)} ${r.strategy.padEnd(7)} `
		+ `${met} · relé ${ms(r.relayMs)} (${r.relays}) · ${r.path ?? 'ruta —'} · ida y vuelta ${ms(r.rttMs)}`
		+ (r.errors.length ? ` · errores: ${r.errors.join(', ')}` : '');
}

/** The run as text, to paste back: what was measured on each side, nothing that identifies the room. */
export function sendReport(run: {
	version: string; label: string; status: string;
	here: { name: string; host: boolean; info: SendInfo; rows: readonly SendRow[] };
	there: { name: string; info: SendInfo | null; rows: readonly SendRow[] } | null;
	transfer: SendTransfer | null;
}): string {
	const side = (name: string, info: SendInfo | null, rows: readonly SendRow[], host: boolean) => [
		`— ${name} —`,
		info ? `${info.agent}${info.network ? ` · red: ${info.network}` : ''} · v${info.version}` : 'sin datos',
		...sendSummary(rows).map(s => `${s.strategy}: ${s.met}/${s.tried} conectan${s.medianMs === null ? '' : `, mediana ${ms(s.medianMs)}`}`),
		...rows.map(r => rowLine(r, { host })),
	];
	const t = run.transfer;
	return [
		`Diorame ${run.version} · prueba de conexión · ${run.label} · ${run.status}`,
		t === null ? 'Archivo: sin probar'
			: !t.ok ? 'Archivo: NO LLEGÓ BIEN'
			: t.sendMs ? `Archivo: ${(t.bytes / 1048576).toFixed(1)} MB en ${(t.sendMs / 1000).toFixed(1)} s = ${(t.bytes / 1048576 / (t.sendMs / 1000)).toFixed(2)} MB/s (recibido en ${ms(t.receiveMs)})`
			: `Archivo: ${(t.bytes / 1048576).toFixed(1)} MB recibidos bien en ${ms(t.receiveMs)}${t.receiveMs ? ` = ${(t.bytes / 1048576 / (t.receiveMs / 1000)).toFixed(2)} MB/s` : ''}`,
		...side(run.here.name, run.here.info, run.here.rows, run.here.host),
		...(run.there ? side(run.there.name, run.there.info, run.there.rows, false) : []),
	].join('\n');
}
