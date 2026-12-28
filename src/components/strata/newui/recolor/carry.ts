// A colour carried out of the palette: a drop of it follows the hand, what it would change lights up, and letting go changes it.
// Outside React, and only while it lasts.
import type { AppState } from '../../../../types/strataTypes';
import { mix, place, pull, spring } from '../springs';
import { makeInkMap, type InkMap } from './inkMap';

export type Hand = 'mouse' | 'pen' | 'touch';
/** How far from the ink each hand may point and still mean it, and how far over the point its drop hangs (px): a finger hides what is under it. */
const REACH = { mouse: 3, pen: 5, touch: 10 }, HANG = { mouse: 5, pen: 9, touch: 38 };
/** A finger has to have seen what it is about to change for this long (ms): a palm that slips across does not. */
const SEEN_MS = 150;

type Parts = { root: HTMLElement; drop: SVGSVGElement; light: HTMLCanvasElement };

export function makeCarry(parts: () => Parts | null) {
	let on = false, color = '', hand: Hand = 'mouse', x = 0, y = 0, target: string | null = null, since = 0, map: InkMap | null = null;
	const paint = () => {
		const p = parts();
		if (!p) return;
		const size = born.x * mix(.72, 1, sure.x);
		p.drop.style.transform = `translate(${x}px,${y}px) scale(${size.toFixed(3)})`;
		p.drop.style.opacity = Math.min(1, born.x * 1.6).toFixed(3);
	};
	const born = spring(0, 420, paint), sure = spring(0, 420, paint);

	const forget = () => { map?.release(); map = null; };
	const inkUnder = (state: AppState) => {
		if (!map?.isOf(state)) {
			forget();
			const paper = document.querySelector('[data-drawing-canvas]');
			if (!paper) return null;
			map = makeInkMap(state, paper.getBoundingClientRect());
		}
		return map.inkAt(x, y, REACH[hand]);
	};

	const aim = (to: string | null) => {
		if (to === target) return;
		target = to;
		since = performance.now();
		pull(sure, to ? 1 : 0);
		const p = parts();
		if (!p) return;
		p.light.classList.toggle('nu-lit', !!to);
		if (to) map?.paintChange(p.light, to, color);
	};
	const leave = () => {
		on = false;
		target = null;
		forget();
		pull(born, 0);
		const p = parts();
		if (!p) return;
		p.root.classList.remove('nu-carrying');
		p.light.classList.remove('nu-lit');
		p.light.width = p.light.height = 0;
	};

	return {
		isOn: () => on,
		start: (what: string, by: Hand) => {
			const p = parts();
			if (!p) return;
			on = true; color = what; hand = by; target = null;
			p.root.classList.add('nu-carrying');
			p.drop.style.color = what;
			p.drop.style.setProperty('--nu-hang', `${HANG[by]}px`);
			place(sure, 0);
			pull(born, 1);
		},
		/** `isOver`: whether it is over the drawing, and not over a piece of the interface. */
		move: (toX: number, toY: number, isOver: boolean, state: AppState) => {
			x = toX; y = toY;
			paint();
			aim(isOver ? inkUnder(state) : null);
		},
		/** The colour to be changed, or null when letting go there does nothing. */
		drop: (): string | null => {
			const to = target && (hand !== 'touch' || performance.now() - since >= SEEN_MS) ? target : null;
			leave();
			return to;
		},
		leave,
	};
}
