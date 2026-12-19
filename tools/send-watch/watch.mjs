// Are the public servers of «Enviar al móvil» alive? (v3.31.60; .github/workflows/send-watch.yml runs it every day.)
// Connecting is not enough: a server counts when a message goes in through one connection and comes out of another, as
// it has to between a computer and a phone. Nothing of anyone's travels: a room made up on the spot, and the word «hola».
//   node tools/send-watch/watch.mjs [--any] [--rounds 3] [--gap 300]
// A server is down when it fails every round. It ends in error when too few are left for the sending to be safe; with
// --any, when a single one is down.
import { appendFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { SEND_RELAYS } from '../../src/utils/sendLink.ts';
import { defaultRelayUrls } from '@trystero-p2p/torrent';
// What the app itself signs its messages with: the package does not export it, hence the path.
import { createEvent, createSigner, subscribeSince, topicToKind } from '../../node_modules/@trystero-p2p/nostr/dist/protocol.mjs';

const ANSWER_MS = 15_000;
/** How many must be left of each. The sending works with one of any. */
const ENOUGH = { relays: 4, trackers: 2 };
/** Trystero's own pick: the first three of its list (`defaultRedundancy`). */
const TRACKERS = defaultRelayUrls.slice(0, 3);

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i < 0 ? fallback : Number(process.argv[i + 1]); };
const any = process.argv.includes('--any'), rounds = arg('--rounds', 3), gap = arg('--gap', 300);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Runs `talk(open, done)`, which opens its sockets with `open(url, onOpen, onMessage)`. Null when the message came through; else, why not. */
const probe = talk => new Promise(resolve => {
	const sockets = [];
	let last = 'no answer';
	const done = why => { clearTimeout(timer); sockets.forEach(s => { try { s.close(); } catch { /* never opened */ } }); resolve(why); };
	const timer = setTimeout(() => done(last), ANSWER_MS);
	const open = (url, onOpen, onMessage) => {
		const s = new WebSocket(url);
		sockets.push(s);
		s.onopen = () => { last = 'connected, but the message did not come through'; onOpen(s); };
		s.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; const said = onMessage(m, s); if (said) last = said; };
		s.onerror = () => done('no connection');
		s.onclose = e => done(`closed (${e.code})`);
	};
	talk(open, () => done(null));
});

const relay = url => probe((open, done) => {
	const topic = randomBytes(20).toString('hex'), kind = topicToKind(topic);
	let sent = false;
	const publish = () => {
		if (sent) return;
		sent = true;
		open(url, async s => s.send(await createEvent(topic, 'hola', createSigner())), m => m[0] === 'OK' && m[2] === false ? `refused: ${m[3]}` : m[0] === 'NOTICE' ? `says: ${m[1]}` : null);
	};
	open(url, s => s.send(JSON.stringify(['REQ', 'watch', { kinds: [kind], since: subscribeSince(), '#x': [topic] }])), m => {
		if (m[0] === 'EOSE') publish();
		if (m[0] === 'EVENT' && m[2]?.content === 'hola') done();
		return m[0] === 'CLOSED' ? `refused: ${m[2]}` : m[0] === 'NOTICE' ? `says: ${m[1]}` : null;
	});
});

const tracker = url => probe((open, done) => {
	const room = randomBytes(10).toString('hex');
	const announce = (s, offers) => s.send(JSON.stringify({ action: 'announce', info_hash: room, peer_id: randomBytes(10).toString('hex'), numwant: 1, offers }));
	let sent = false;
	open(url, s => announce(s, []), m => {
		// Its first answer: it has us in the room. The other one can come in.
		if (!sent && m.info_hash === room && !m.offer) {
			sent = true;
			open(url, o => announce(o, [{ offer_id: randomBytes(10).toString('hex'), offer: { type: 'offer', sdp: 'hola' } }]), w => w['failure reason'] ? `refused: ${w['failure reason']}` : null);
		}
		if (m.offer?.sdp === 'hola') done();
		return m['failure reason'] ? `refused: ${m['failure reason']}` : null;
	});
});

const servers = [...SEND_RELAYS.map(url => ({ kind: 'relays', url, ask: relay })), ...TRACKERS.map(url => ({ kind: 'trackers', url, ask: tracker }))]
	.map(s => ({ ...s, up: false, why: [] }));
for (let round = 0; round < rounds && servers.some(s => !s.up); round++) {
	if (round > 0) await wait(gap * 1000);
	await Promise.all(servers.filter(s => !s.up).map(async s => {
		const why = await s.ask(s.url);
		if (why === null) s.up = true; else s.why.push(why);
	}));
}

const lines = servers.map(s => `| ${s.kind} | ${s.url} | ${s.up ? 'up' : 'DOWN'} | ${[...new Set(s.why)].join('; ').replace(/[|<>`[\]\\]/g, ' ').replace(/\s+/g, ' ').slice(0, 160)} |`);
const down = servers.filter(s => !s.up);
const short = Object.entries(ENOUGH).filter(([kind, least]) => servers.filter(s => s.kind === kind && s.up).length < least).map(([kind]) => kind);
const verdict = short.length ? `TOO FEW LEFT: ${short.join(' and ')}. «Enviar al móvil» is at risk.` : down.length ? `${down.length} down, enough left.` : 'All up.';
const report = ['| | server | | what it said |', '|---|---|---|---|', ...lines, '', verdict, ...(down.length ? ['What to do: docs/mobile-parallax-investigacion.md §15.4.'] : [])].join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
process.exit(short.length || (any && down.length) ? 1 : 0);
