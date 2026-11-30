// Canvas wait (v3.26.116): «what you are looking at is not ready yet». One store for every wait of this kind, so React and
// non-React code can raise one; the host (components/strata/viewport/CanvasWaitHost.tsx) shows the MOST RECENT one, never two.
// Communication rule (REFERENCE.md §3): canvas not ready for > 1 s → canvas wait; an event that does not block what you look at
// → toast; long task with measurable progress and Cancel → progress modal; a decision → modal.
// React: useCanvasWait (hooks/useCanvasWait.ts). Texts are i18n KEYS, translated by the host.

export type CanvasWaitAction = { label: string; onSelect: () => void };
export type CanvasWaitSpec = {
	/** i18n key of the title */
	title: string;
	/** i18n key of the secondary line, shown after HINT_MS */
	hint?: string;
	actions?: readonly CanvasWaitAction[];
	/** failed: the drawing stops, misregistered (DiInkLoader `failed`) */
	failed?: boolean;
};
export type CanvasWait = CanvasWaitSpec & { id: number; since: number };
export type CanvasWaitHandle = { update(spec: CanvasWaitSpec): void; end(opts?: { atOnce?: boolean }): void };

let waits: CanvasWait[] = [];
/** A wait that ended without `atOnce`: the host lets it out with its minimum time and its fade. */
let lastEnded: { id: number; atOnce: boolean } | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(cb => cb());

export const getCanvasWait = (): CanvasWait | null => waits[waits.length - 1] ?? null;
export const lastEndedCanvasWait = () => lastEnded;

export function subscribeCanvasWait(cb: () => void): () => void {
	listeners.add(cb);
	return () => { listeners.delete(cb); };
}

/** Starts a wait; it is the shown one until a newer one starts or it ends. */
export function startCanvasWait(spec: CanvasWaitSpec): CanvasWaitHandle {
	const id = nextId++;
	waits = [...waits, { ...spec, id, since: performance.now() }];
	emit();
	return {
		update(next) {
			if (!waits.some(w => w.id === id)) return;
			waits = waits.map(w => w.id === id ? { ...next, id, since: w.since } : w);
			emit();
		},
		end({ atOnce = false } = {}) {
			if (!waits.some(w => w.id === id)) return;
			waits = waits.filter(w => w.id !== id);
			lastEnded = { id, atOnce };
			emit();
		},
	};
}
