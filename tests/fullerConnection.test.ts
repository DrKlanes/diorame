// The outgoing queue of «Enviar al móvil» (v3.31.50, send/fullerConnection.ts). What is checked is what it depends on:
// that Trystero, the real one installed here, takes the constructor and reads the threshold from the channel every time,
// and that ours is written after Trystero's own. A Trystero update that changes either fails here, not on a slow phone.
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fullerConnection } from '../src/components/strata/send/fullerConnection';

class Channel extends EventTarget { bufferedAmountLowThreshold = 0; }
class Connection extends EventTarget {
	constructor(readonly config: unknown) { super(); }
	createDataChannel(_label: string) { return new Channel(); }
}
afterEach(() => { vi.unstubAllGlobals(); });

describe('fullerConnection', () => {
	it('is a real connection with the configuration it was given', () => {
		vi.stubGlobal('RTCPeerConnection', Connection);
		const config = { iceServers: [] };
		const pc = new fullerConnection(config);
		expect(pc).toBeInstanceOf(Connection);
		expect((pc as unknown as Connection).config).toBe(config);
	});
	it('whoever opens the channel, its queue is raised when it opens, over what Trystero had written', () => {
		vi.stubGlobal('RTCPeerConnection', Connection);
		const pc = new fullerConnection({});
		const mine = pc.createDataChannel('data') as unknown as Channel, theirs = new Channel();
		pc.dispatchEvent(Object.assign(new Event('datachannel'), { channel: theirs }));
		for (const channel of [mine, theirs]) {
			channel.bufferedAmountLowThreshold = 65535;
			channel.dispatchEvent(new Event('open'));
			expect(channel.bufferedAmountLowThreshold).toBe(128 * 1024);
		}
	});
	it('the installed Trystero still works the way this needs', () => {
		const core = (file: string) => fs.readFileSync(path.join(__dirname, '../node_modules/@trystero-p2p/core/dist', file), 'utf8');
		expect(core('peer.mjs')).toContain('new (rtcPolyfill ?? RTCPeerConnection)(');
		expect(core('peer.mjs').match(/bufferedAmountLowThreshold = /g)).toHaveLength(1);
		expect(core('peer-transport.mjs')).toContain('channel.bufferedAmount <= (channel.bufferedAmountLowThreshold ?? 0)');
	});
	it('both the room and the connection test use it', () => {
		for (const file of ['sendRoom.ts', 'connectionRoom.ts']) expect(fs.readFileSync(path.join(__dirname, '../src/components/strata/send', file), 'utf8'), file).toContain('rtcPolyfill: fullerConnection');
	});
});
