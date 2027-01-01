import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '../../../../i18n';
import { useStrata } from '../../StrataContext';
import { Glyph } from '../glyphs';
import PICTOGRAMS from '../pictograms.json';
import type { Hand } from '../recolor/carry';
import { clamp } from '../springs';
import { watchEyedropper, type Ring } from './gesture';

/** Half of the ring, how far from the tip its middle is, where the hand does not cover it, and the least it leaves to the edge of the window (px). */
const HALF = 40, AWAY = { mouse: 74, pen: 82, touch: 108 }, EDGE = 8;

/** Over the tip: every hand comes from below. Without room there, beside it. */
export function ringAt(x: number, y: number, by: Hand, w: number): { x: number; y: number } {
	const away = AWAY[by], least = HALF + EDGE;
	if (y - away >= least) return { x: clamp(x, least, w - least), y: y - away };
	return { x: x - away >= least ? x - away : x + away, y: Math.max(y, least) };
}

/** The pictogram, in ink with paper around it, by the tip of the pipette: its drop would be over what one points at. */
const CURSOR = (() => {
	const line = (color: string, width: number) => `<path d="${PICTOGRAMS.dropper.line}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="5 -1 20 20">${line('#f7f5f0', 4.6)}${line('#1b1b1a', 1.7)}</svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 3 25, crosshair`;
})();

/** The ring: above, the ink that will be loaded; below, the one there is now. */
function makeRing(root: () => HTMLElement | null): Ring {
	let by: Hand = 'pen';
	const move = (x: number, y: number) => {
		const el = root(), at = ringAt(x, y, by, window.innerWidth);
		if (el) el.style.transform = `translate(${(at.x - HALF).toFixed(1)}px,${(at.y - HALF).toFixed(1)}px)`;
	};
	return {
		move,
		show: (x, y, hand, now) => { by = hand; move(x, y); root()?.style.setProperty('--nu-now', now); root()?.classList.add('nu-picking'); },
		ink: color => { root()?.style.setProperty('--nu-new', color ?? 'transparent'); root()?.toggleAttribute('data-none', !color); },
		hide: () => root()?.classList.remove('nu-picking'),
	};
}

/** The eyedropper (gesture.ts), and the ring that says what it has found. */
export function Eyedropper() {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const ref = useRef<HTMLDivElement>(null), say = useRef(() => {});
	say.current = () => { toast(t('toast.ink.closest'), { id: 'ink-closest', duration: 2500 }); };
	useEffect(() => watchEyedropper({ getState, dispatch, ring: makeRing(() => ref.current), cursor: CURSOR, onClosest: () => say.current() }), [dispatch, getState]);

	return (
		<div ref={ref} className="nu-pick" aria-hidden="true">
			<svg width={2 * HALF} height={2 * HALF} viewBox={`${-HALF} ${-HALF} ${2 * HALF} ${2 * HALF}`}>
				<circle className="nu-found" r={38.5} />
				{/* Half a turn each, clockwise from the right, and a thread of paper between them. */}
				<circle className="nu-half" data-half="now" r={27.5} pathLength={200} strokeDasharray="100 100" />
				<circle className="nu-half" data-half="new" r={27.5} pathLength={200} strokeDasharray="100 100" strokeDashoffset={-100} />
				<circle className="nu-rim" r={36} />
				<rect className="nu-thread" x={-37} y={-1} width={74} height={2} />
				<circle className="nu-rim" data-hub r={19} />
				<g transform="translate(-11 -11) scale(.917)"><Glyph name="dropper" /></g>
			</svg>
		</div>
	);
}
