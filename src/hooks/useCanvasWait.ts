import { useEffect, useRef } from 'react';
import { startCanvasWait, type CanvasWaitHandle, type CanvasWaitSpec } from '../utils/canvasWait';

/**
 * A canvas wait in one line (utils/canvasWait.ts): shown by CanvasWaitHost while `active`, if it lasts more than 1 s.
 * `endAtOnce`: when it turns inactive with this true, the veil goes at once (the user cancelled: turned the effect off, left
 * the mode), with no minimum time and no fade. Texts are i18n keys.
 */
export function useCanvasWait(active: boolean, spec: CanvasWaitSpec & { endAtOnce?: boolean }): void {
	const handle = useRef<CanvasWaitHandle | null>(null);
	const latest = useRef(spec);
	latest.current = spec;
	const { title, hint, failed, endAtOnce } = spec;
	const labels = (spec.actions ?? []).map(a => a.label).join('|');

	// Actions call the LATEST callbacks (the spec object is new on every render).
	const view = (): CanvasWaitSpec => {
		const s = latest.current;
		return { title: s.title, hint: s.hint, failed: s.failed, actions: s.actions?.map((a, i) => ({ label: a.label, onSelect: () => latest.current.actions?.[i]?.onSelect() })) };
	};

	useEffect(() => {
		if (!active) return;
		handle.current = startCanvasWait(view());
		return () => { handle.current?.end({ atOnce: !!latest.current.endAtOnce }); handle.current = null; };
	}, [active]);   // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => { handle.current?.update(view()); }, [title, hint, failed, labels, endAtOnce]);   // eslint-disable-line react-hooks/exhaustive-deps
}
