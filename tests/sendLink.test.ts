// «Enviar al móvil», the connection test (v3.31.44): what the two devices agree on without talking (utils/sendLink.ts).
import { describe, it, expect } from 'vitest';
import { deflateSync } from 'node:zlib';
import {
	agentOf, checksum, lobbyRoom, newSendRoom, pathOf, planRoom, roomFromHash, rowLine, sendLinkUrl, sendReport, sendSummary,
	testPayload, SEND_PLAN, SEND_STRATEGIES, type SendRow,
} from '../src/utils/sendLink';

const row = (over: Partial<SendRow>): SendRow => ({ kind: 'plan', n: 1, strategy: 'nostr', relayMs: 100, relays: 3, peerMs: 400, path: 'host/host udp', rttMs: 2, errors: [], ...over });

describe('the room of the link', () => {
	it('is 22 characters of letters and digits, from the random bytes it is given', () => {
		let calls = 0;
		const room = newSendRoom(bytes => { calls++; bytes.forEach((_, i) => { bytes[i] = (i * 7 + calls) % 248; }); });
		expect(room).toMatch(/^[A-Za-z0-9]{22}$/);
		expect(calls).toBe(1);
		expect(newSendRoom()).not.toBe(newSendRoom());
	});

	it('throws away the bytes that would favour some characters, and asks for more', () => {
		let calls = 0;
		// First helping: only bytes past the last whole run of the alphabet. Second: usable ones.
		const room = newSendRoom(bytes => { bytes.fill(calls++ === 0 ? 250 : 61); });
		expect(calls).toBe(2);
		expect(room).toBe('z'.repeat(22));
	});

	it('travels after the #, never in the part of the address a server sees', () => {
		const url = new URL(sendLinkUrl('https://diorame.dumaker.com', '/', 'a'.repeat(22)));
		expect(url.search).toBe('?conexion=1');
		expect(url.hash).toBe(`#${'a'.repeat(22)}`);
		expect(roomFromHash(url.hash)).toBe('a'.repeat(22));
	});

	it('is not taken from a # that is not a room', () => {
		for (const hash of ['', '#', '#short', `#${'a'.repeat(21)}`, `#${'a'.repeat(23)}`, `#${'a'.repeat(21)}-`, `#${'a'.repeat(21)}/`]) {
			expect(roomFromHash(hash)).toBeNull();
		}
	});

	it('gives every meeting a room of its own', () => {
		const names = [...SEND_STRATEGIES.map(s => lobbyRoom('R', s)), ...SEND_PLAN.map((_, i) => planRoom('R', i + 1))];
		expect(new Set(names).size).toBe(names.length);
	});

	it('tries both strategies the same number of times, alternating', () => {
		for (const s of SEND_STRATEGIES) expect(SEND_PLAN.filter(p => p === s)).toHaveLength(SEND_PLAN.length / 2);
		SEND_PLAN.forEach((s, i) => { if (i) expect(s).not.toBe(SEND_PLAN[i - 1]); });
	});
});

describe('the test file', () => {
	it('is the same on both devices for the same seed, and of the size asked', () => {
		const a = testPayload(4099, 1), b = testPayload(4099, 1);
		expect(a).toHaveLength(4099);
		expect(checksum(a)).toBe(checksum(b));
		expect(checksum(testPayload(4099, 2))).not.toBe(checksum(a));
	});

	it('does not compress: a compressor cannot make it smaller', () => {
		const bytes = testPayload(256 * 1024, 1);
		expect(deflateSync(bytes, { level: 9 }).length).toBeGreaterThan(bytes.length * 0.99);
	});

	it('has a checksum that one changed byte moves', () => {
		const bytes = testPayload(1024, 1), before = checksum(bytes);
		bytes[700] ^= 1;
		expect(checksum(bytes)).not.toBe(before);
	});
});

describe('the route the connection took', () => {
	const candidates = [
		{ id: 'L1', type: 'local-candidate', candidateType: 'srflx', protocol: 'udp' },
		{ id: 'R1', type: 'remote-candidate', candidateType: 'relay' },
		{ id: 'L2', type: 'local-candidate', candidateType: 'host', protocol: 'udp' },
		{ id: 'R2', type: 'remote-candidate', candidateType: 'host' },
	];
	it('is the pair the transport selected, not just any pair that worked', () => {
		expect(pathOf([
			...candidates,
			{ id: 'P2', type: 'candidate-pair', localCandidateId: 'L2', remoteCandidateId: 'R2', nominated: true, state: 'succeeded' },
			{ id: 'P1', type: 'candidate-pair', localCandidateId: 'L1', remoteCandidateId: 'R1', state: 'succeeded' },
			{ id: 'T', type: 'transport', selectedCandidatePairId: 'P1' },
		])).toBe('srflx/relay udp');
	});
	it('falls back to the selected or nominated pair where the transport says nothing (Firefox, Safari)', () => {
		expect(pathOf([...candidates, { id: 'P2', type: 'candidate-pair', localCandidateId: 'L2', remoteCandidateId: 'R2', selected: true }])).toBe('host/host udp');
		expect(pathOf([...candidates, { id: 'P1', type: 'candidate-pair', localCandidateId: 'L1', remoteCandidateId: 'R1', nominated: true, state: 'succeeded' }])).toBe('srflx/relay udp');
	});
	it('is unknown without a pair', () => {
		expect(pathOf(candidates)).toBeNull();
		expect(pathOf([])).toBeNull();
	});
});

describe('the report', () => {
	it('names the device in a few words', () => {
		expect(agentOf('Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1')).toBe('iPhone · Safari 19');
		expect(agentOf('Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')).toBe('Android · Chrome 143');
		expect(agentOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0')).toBe('Windows · Edge 143');
		expect(agentOf('Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1')).toBe('iPhone · Chrome 143');
		expect(agentOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('Mac · Firefox 140');
	});

	it('counts only the attempts of the series, per strategy, with the median of those that met', () => {
		const rows = [
			row({ kind: 'lobby', n: 0, peerMs: 9000 }),
			row({ n: 1, peerMs: 300 }), row({ n: 3, peerMs: null }), row({ n: 5, peerMs: 500 }), row({ n: 7, peerMs: 900 }),
			row({ n: 2, strategy: 'torrent', peerMs: 200 }), row({ n: 4, strategy: 'torrent', peerMs: 400 }),
			row({ kind: 'home', n: 4, peerMs: 100 }),
		];
		expect(sendSummary(rows)).toEqual([
			{ strategy: 'nostr', tried: 4, met: 3, medianMs: 500 },
			{ strategy: 'torrent', tried: 2, met: 2, medianMs: 300 },
		]);
	});

	it('tells a miss from a room still open, and the computer\'s wait from a meeting', () => {
		expect(rowLine(row({ peerMs: null }))).toContain('NO CONECTA');
		expect(rowLine(row({ peerMs: null }), { pending: true })).not.toContain('NO CONECTA');
		expect(rowLine(row({ kind: 'lobby', n: 0, peerMs: 9500 }), { host: true })).toContain('9.5 s');
		expect(rowLine(row({ kind: 'lobby', n: 0, peerMs: null }), { host: true })).not.toContain('NO CONECTA');
		expect(rowLine(row({ errors: ['peer-connect-failed'] }))).toContain('peer-connect-failed');
	});

	it('gives the speed of the file, and says so when it arrived broken or was not tried', () => {
		const info = { agent: 'Windows · Chrome 143', network: null, version: '3.31.44' };
		const run = {
			version: '3.31.44', label: 'móvil en wifi', status: 'done',
			here: { name: 'Ordenador', host: true, info, rows: [row({})] },
			there: { name: 'Móvil', info: { ...info, agent: 'iPhone · Safari 19', network: 'wifi' }, rows: [row({})] },
		};
		const ok = sendReport({ ...run, transfer: { ok: true, bytes: 4 * 1048576, sendMs: 2000, receiveMs: 1900 } });
		expect(ok).toContain('4.0 MB en 2.0 s = 2.00 MB/s');
		expect(ok).toContain('iPhone · Safari 19 · red: wifi');
		expect(ok).toContain('nostr: 1/1 conectan');
		expect(sendReport({ ...run, transfer: { ok: false, bytes: 4 * 1048576, sendMs: 2000, receiveMs: 1900 } })).toContain('NO LLEGÓ BIEN');
		expect(sendReport({ ...run, transfer: { ok: true, bytes: 4 * 1048576, sendMs: null, receiveMs: 1900 } })).toContain('recibidos bien');
		expect(sendReport({ ...run, transfer: null })).toContain('sin probar');
	});
});
