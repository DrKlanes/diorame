import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { T } from '../../../design-system/tokens';

/** Px between the button's edge and the stroke. */
const OUT = 2;

const TODAY: { stroke: string; gleam: string; core: string } = { stroke: T.viewer.trace, gleam: T.viewer.gleam, core: T.viewer.trace };
/** In the new interface: ink round it, and paper across it (newui/viewer/viewer.css). */
export const IN_INK: typeof TODAY = { stroke: 'var(--nu-ink)', gleam: 'var(--nv-gleam)', core: 'var(--nv-gleam-core)' };

/**
 * «Here I am»: a stroke in the brand's purple runs round the button it is put in, twice, when it appears,
 * then goes (globals.css: viewer-motion-trace). The button must be `position: relative` and a pill.
 * With the stroke, a purple gleam crosses the button twice, under its words, and neither
 * starts until `start`: while the drawing is still being prepared nobody is looking yet. Once only:
 * `start` going off and on again (the drawing baked anew) does not repeat them.
 * The outline is measured and its lengths go to the CSS in px. Nothing here leans on `pathLength` or on CSS
 * sizes for an SVG shape, which the button's first audience (Safari on iPhone and iPad) could not be checked for.
 */
export function MotionTrace({ start, look = TODAY }: { start: boolean; look?: typeof TODAY }) {
	const [on, setOn] = useState(start);
	if (start && !on) setOn(true);
	const ref = useRef<SVGSVGElement>(null);
	const [box, setBox] = useState<{ w: number; h: number } | null>(null);
	useLayoutEffect(() => {
		const button = ref.current?.parentElement;
		if (!button) return;
		const read = () => setBox(b => (b && b.w === button.offsetWidth && b.h === button.offsetHeight ? b : { w: button.offsetWidth, h: button.offsetHeight }));
		read();
		const observer = new ResizeObserver(read);
		observer.observe(button);
		return () => observer.disconnect();
	}, []);

	const w = box ? box.w + OUT * 2 : 0, h = box ? box.h + OUT * 2 : 0;
	const length = 2 * Math.max(0, w - h) + Math.PI * h;
	const lengths = { '--trace-dash': `${length * 0.3}px`, '--trace-gap': `${length}px`, '--trace-from': `${length * 1.3}px` } as CSSProperties;
	return (<>
		{on && <span aria-hidden="true" className="viewer-motion-gleam" style={{ '--gleam': look.gleam, '--gleam-core': look.core } as CSSProperties} />}
		<svg ref={ref} aria-hidden="true" className="viewer-motion-trace" width={w + 2} height={h + 2} style={{ position: 'absolute', left: -OUT - 1, top: -OUT - 1, overflow: 'visible', pointerEvents: 'none' }}>
			{on && box && <rect x={1} y={1} width={w} height={h} rx={h / 2} fill="none" stroke={look.stroke} strokeWidth={2} strokeLinecap="round" style={lengths} />}
		</svg>
	</>);
}
