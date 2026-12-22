// Self-test (checks.ts): a worker built and started the way the app's own are (new Worker(new URL(…), { type: 'module' })).
const scope = self as unknown as { onmessage: ((e: MessageEvent<number>) => void) | null; postMessage(msg: unknown): void };

scope.onmessage = e => {
	scope.postMessage({ twice: e.data * 2, offscreenCanvas: typeof OffscreenCanvas === 'function', uuid: typeof crypto.randomUUID === 'function' });
};
