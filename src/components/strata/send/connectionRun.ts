// «Enviar al móvil», the connection test (v3.31.44): the run. The computer waits in one room per strategy; the phone
// comes in through the link, a test file crosses, and then the two meet again and again in new rooms (`SEND_PLAN`),
// which is what tells how often the public relays introduce them. After a miss both go back to the room where they
// first met («home») and carry on from the attempt the phone says it is at: a lost message cannot leave them one room
// apart for the rest of the run, and is not counted as a miss of the relays. No React.
import {
	checksum, lobbyRoom, planRoom, testPayload, SEND_PAYLOAD_BYTES, SEND_PLAN, SEND_STRATEGIES, SEND_TIMES,
	type SendInfo, type SendRow, type SendStrategy, type SendTransfer,
} from '../../../utils/sendLink';
import { joinSendRoom, wait, type Ctl, type Live, type Mail } from './connectionRoom';

export type RunState = {
	/** `waiting`: the computer, for the phone. `lost`: they could not meet again. `failed`: the phone never got in. */
	phase: 'waiting' | 'connecting' | 'transfer' | 'plan' | 'done' | 'lost' | 'failed';
	n: number;
	strategy: SendStrategy | null;
	progress: number | null;
	mine: SendRow[];
	theirs: SendRow[];
	theirInfo: SendInfo | null;
	transfer: SendTransfer | null;
	/** What broke, when something that should not break did. */
	note: string | null;
};

/** How many times a run may go back home before giving up. */
const MAX_RETURNS = 6;
/** After «go», how long the computer waits to see the phone leave before closing the room behind the message. */
const GO_WAIT_MS = 3000;
const now = () => performance.now();
type Rows = Extract<Ctl, { t: 'rows' }>;
const isRows = (m: Mail): m is Rows => m.t === 'rows';
const isWord = (m: Mail) => m.t === 'go' || m.t === 'done';

function runner(onState: (state: RunState) => void) {
	const state: RunState = { phase: 'connecting', n: 0, strategy: null, progress: null, mine: [], theirs: [], theirInfo: null, transfer: null, note: null };
	const lives = new Set<Live>();
	// The rows fill in while a room is open (relays answering): the page is told twice a second.
	const ticker = window.setInterval(() => run.emit(), 500);
	const run = {
		stopped: false,
		state,
		emit(patch: Partial<RunState> = {}) {
			Object.assign(state, patch);
			if (!run.stopped) onState({ ...state, mine: state.mine.map(r => ({ ...r })), theirs: [...state.theirs] });
		},
		open(strategy: SendStrategy, roomId: string, kind: SendRow['kind'], n: number, connectMs: number) {
			// Stopped meanwhile: no room is entered behind the back of whoever stopped it (`start` swallows this).
			if (run.stopped) throw new Error('stopped');
			const live = joinSendRoom(strategy, roomId, kind, n, connectMs);
			lives.add(live);
			state.mine.push(live.row);
			return live;
		},
		async close(live: Live) { lives.delete(live); await live.leave(); },
		stop() {
			run.stopped = true;
			window.clearInterval(ticker);
			for (const live of lives) void live.leave();
			lives.clear();
		},
		/** The run itself, with whatever it throws on the page instead of lost in the console. */
		start(steps: () => Promise<void>) {
			void steps().then(() => window.clearInterval(ticker), (error: unknown) => {
				run.emit({ phase: 'failed', note: error instanceof Error ? error.message : String(error) });
				run.stop();
			});
		},
	};
	return run;
}

/** The computer's side. `room`: the secret of the link. Returns what stops it. */
export function runSender(room: string, onState: (state: RunState) => void): () => void {
	const run = runner(onState), { state } = run;
	run.start(async () => {
		// A tick, so that a mount undone at once (React's double mount in development) never enters a room.
		await wait(0);
		if (run.stopped) return;
		const lobby = SEND_STRATEGIES.map(s => run.open(s, lobbyRoom(room, s), 'lobby', 0, Infinity));
		run.emit({ phase: 'waiting' });
		const first = await Promise.race(lobby.map(live => live.peer.then(id => ({ live, id }))));
		if (run.stopped || !first.id) return;
		await Promise.all(lobby.filter(live => live !== first.live).map(live => run.close(live)));
		let live = first.live, peerId = first.id;
		const home = live.row.strategy;
		run.emit({ phase: 'connecting', strategy: home });
		const take = (rows: Rows) => {
			state.theirs = rows.rows;
			state.theirInfo = rows.info;
			// The phone's «it arrived» can be lost on the way; what it says about the file later is as good.
			if (rows.transfer?.ok && state.transfer && !state.transfer.ok) state.transfer = { ...rows.transfer, sendMs: null };
		};
		/** A word that sends the phone elsewhere: said, and the room kept open until the phone is seen to go. */
		const sendOff = async (word: Ctl) => {
			await live.say(word, peerId);
			await Promise.race([live.peerLeft, wait(GO_WAIT_MS)]);
			await run.close(live);
		};

		await live.measure(peerId);
		const hello = await live.inbox.take(isRows, SEND_TIMES.exchangeMs);
		if (hello) {
			take(hello);
			run.emit({ phase: 'transfer', progress: 0 });
			const payload = testPayload(SEND_PAYLOAD_BYTES, 1), started = now();
			const sent = await live.sendFile(payload, { sum: checksum(payload), bytes: payload.length }, peerId, progress => run.emit({ progress }));
			// The file has left by now: the phone's answer is a few words away, not another transfer.
			const ack = sent ? await live.inbox.take(m => m.t === 'ack', SEND_TIMES.exchangeMs) : null;
			state.transfer = ack && ack.t === 'ack'
				? { ok: ack.ok, bytes: payload.length, sendMs: now() - started, receiveMs: ack.ms }
				: { ok: false, bytes: payload.length, sendMs: null, receiveMs: null };
		}

		let n = 1, returns = 0;
		while (n <= SEND_PLAN.length && !run.stopped) {
			await sendOff({ t: 'go', n });
			const started = now();
			live = run.open(SEND_PLAN[n - 1], planRoom(room, n), 'plan', n, SEND_TIMES.connectMs);
			run.emit({ phase: 'plan', n, strategy: live.row.strategy, progress: null });
			let id = await live.peer;
			if (run.stopped) return;
			let rows = null;
			if (id) {
				await live.measure(id);
				rows = await live.inbox.take(isRows, started + SEND_TIMES.connectMs + SEND_TIMES.exchangeMs - now());
			}
			if (id && rows) { take(rows); peerId = id; n++; run.emit(); continue; }

			// Missed each other: back to where they first met, and on from the attempt the phone is at.
			await run.close(live);
			if (++returns > MAX_RETURNS) { run.emit({ phase: 'lost' }); return; }
			live = run.open(home, lobbyRoom(room, home), 'home', n, SEND_TIMES.homeMs);
			run.emit({ strategy: home });
			id = await live.peer;
			if (run.stopped) return;
			const back = id ? (await live.measure(id), await live.inbox.take(isRows, SEND_TIMES.exchangeMs)) : null;
			if (!id || !back) { await run.close(live); run.emit({ phase: 'lost' }); return; }
			take(back);
			peerId = id;
			// An attempt the phone never made was this side alone in a room: it measured nothing.
			state.mine = state.mine.filter(r => r.kind !== 'plan' || r.n < back.next);
			n = back.next;
		}
		if (run.stopped) return;
		await sendOff({ t: 'done' });
		run.emit({ phase: 'done', progress: null });
	});
	return run.stop;
}

/** The phone's side: it came in through the link. Returns what stops it. */
export function runReceiver(room: string, info: SendInfo, onState: (state: RunState) => void): () => void {
	const run = runner(onState), { state } = run;
	run.start(async () => {
		await wait(0);
		if (run.stopped) return;
		let live: Live | null = null, peerId = '';
		// The computer waits in every strategy's room at once: the first that brings the phone in is the one of this run.
		entry: for (let round = 0; round < 2; round++) {
			for (const strategy of SEND_STRATEGIES) {
				const tried = run.open(strategy, lobbyRoom(room, strategy), 'lobby', 0, SEND_TIMES.connectMs);
				run.emit({ phase: 'connecting', strategy });
				const id = await tried.peer;
				if (run.stopped) return;
				if (id) { live = tried; peerId = id; break entry; }
				await run.close(tried);
			}
		}
		if (!live) { run.emit({ phase: 'failed' }); return; }
		const home = live.row.strategy;
		let next = 1;
		const report = (to: Live) => to.say({ t: 'rows', next, rows: state.mine, info, transfer: state.transfer }, peerId);

		await live.measure(peerId);
		await report(live);
		run.emit({ phase: 'transfer', progress: 0 });
		let firstByte = 0;
		live.onFileProgress = progress => { if (!firstByte) firstByte = now(); run.emit({ progress }); };
		// The file, or the computer moving on without it because it never heard this side: whichever comes first.
		let pending = await live.inbox.take(m => m.t === 'file' || isWord(m), SEND_TIMES.transferMs);
		if (run.stopped) return;
		// Twice what the computer waits for this side's answer: it is the one that decides when to move on.
		let patience: number = pending ? SEND_TIMES.exchangeMs * 2 : 0;
		if (pending?.t === 'file') {
			const meta = pending.metadata as { sum?: number; bytes?: number } | undefined;
			const ok = pending.bytes.length === meta?.bytes && checksum(pending.bytes) === meta?.sum;
			const took = now() - (firstByte || now());
			state.transfer = { ok, bytes: pending.bytes.length, sendMs: null, receiveMs: took };
			await live.say({ t: 'ack', ok, ms: took }, peerId);
			pending = null;
		}
		run.emit({ progress: null });

		// With the computer: it says which room is next. Silence, or nobody in the room, sends this side home.
		let returns = 0;
		for (;;) {
			const word: Mail | null = pending ?? await live.inbox.take(isWord, patience);
			pending = null;
			if (run.stopped) return;
			if (word?.t === 'done') break;
			if (word?.t === 'go' && word.n >= 1 && word.n <= SEND_PLAN.length) {
				await run.close(live);
				const started = now();
				live = run.open(SEND_PLAN[word.n - 1], planRoom(room, word.n), 'plan', word.n, SEND_TIMES.connectMs);
				run.emit({ phase: 'plan', n: word.n, strategy: live.row.strategy });
				const id = await live.peer;
				if (run.stopped) return;
				next = word.n + 1;
				if (id) {
					peerId = id;
					await live.measure(id);
					await report(live);
					run.emit();
					patience = started + SEND_TIMES.connectMs + SEND_TIMES.exchangeMs - now();
					continue;
				}
			}
			await run.close(live);
			// Every attempt made and the last word lost on the way: that is a finished run.
			if (next > SEND_PLAN.length || ++returns > MAX_RETURNS) break;
			live = run.open(home, lobbyRoom(room, home), 'home', next, SEND_TIMES.homeMs);
			run.emit({ strategy: home });
			const id = await live.peer;
			if (run.stopped) return;
			if (!id) { await run.close(live); run.emit({ phase: 'lost' }); return; }
			peerId = id;
			await live.measure(id);
			await report(live);
			patience = SEND_TIMES.exchangeMs;
		}
		await run.close(live);
		run.emit({ phase: next > SEND_PLAN.length ? 'done' : 'lost', progress: null });
	});
	return run.stop;
}
