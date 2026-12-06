import { diorLoadMessages, type DiorLoadMsg } from '../utils/diorLoadCore';

// Load worker (v3.27.4): reads a .dior, parses and validates it off the main thread and hands the project back in pieces
// (utils/diorLoadCore.ts). One worker per load, started and ended by utils/diorLoader.ts: cancelling a load is terminating it.
// One piece per request (`{ file }` gives the first, `{ more: true }` each of the rest): pieces posted all at once queue up
// on the page ahead of its timers and frames, and on a slow device the canvas wait would come up late.
type Request = { file: File } | { more: true };

const scope = self as unknown as {
	onmessage: ((e: MessageEvent<Request>) => void) | null;
	postMessage(msg: unknown): void;
};

let pieces: Iterator<DiorLoadMsg> | null = null;

scope.onmessage = async e => {
	if ('file' in e.data) {
		let text: string;
		try {
			text = await e.data.file.text();
		} catch {
			scope.postMessage({ kind: 'read' });
			return;
		}
		pieces = diorLoadMessages(text);
	}
	const step = pieces?.next();
	if (step && !step.done) scope.postMessage(step.value);
};
