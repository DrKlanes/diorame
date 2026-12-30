// Where everything of the row of the effects is and what moves it, outside React: the band, a column for each one that is on, and the
// body around them, that swells where they stand. Measured from the bottom left corner of the piece, upwards.
import { DIAL } from '../gesture';
import { clamp, mix, place, pull, spring, type Spring } from '../springs';
import { addZone } from '../zones';
import { bandBody } from './bandBody';
import { CLEAN, MOST, seenAt, WIDE } from './columnGrain';

/** The band, what it leaves at its two ends, and off the bottom edge of the screen, that on an iPad is the system's. */
export const BAND = 56, OFF_EDGE = 20;
const PAD = 18, CORNER = 16;
/** The column: from the bottom of the band to it, how tall it is with nothing (its foot, that carries the icon and the mark), and what the arrows add. */
const UNDER = 12, FOOT = 40, ARROWS = 11;
/** What the foot of one with its nothing in the middle has more: at its lowest there is still clean ink under its icon, for its grain. */
const BELOW = 26;
/** How much of its height it keeps at rest: the foot does not shrink. */
const AT_REST = .5;
/** The body around a column, and how it joins the band. */
const AROUND = 7, JOIN = 9;
/** From the top of a column to its mark, and from there to the icon. */
const MARK = 8, TO_ICON = 14;
/** The widest an effect gets, and what the row leaves free: on the right, the corner of the cameras, open; on the left, the view column, that
 *  on an upright tablet (`UPRIGHT`, as in newui.css) is over the row and not beside it. */
const PITCH = 46, LEFT = 62, EDGE = 10, UPRIGHT = 900, RIGHT = 218;
/** How far under its nothing a column still has the dots of the middle beside it. */
const DOTS_OUT = 3;
/** What a column with options carries on top, to open them, and what they leave under them. */
const MORE = 14, GAP = 7;
const NEAR = 8;

/** The row in a window of this width: its left edge and what each effect takes. Always the same place, whatever is on or open. */
export function rowIn(width: number, n: number): { left: number; pitch: number; wide: number } {
	const from = width <= UPRIGHT ? EDGE : LEFT, pitch = Math.min(PITCH, (width - from - RIGHT - 2 * PAD) / n), wide = pitch * n + 2 * PAD;
	return { left: clamp((width - wide) / 2, from, width - RIGHT - wide), pitch, wide };
}

/** `middle`: the height of its nothing (0 to 1), when it is not the foot. `more`: it has options. `most`: as high as pressing them can
 *  take it (0 to 1). */
type Look = { arrows: boolean; middle?: number; more?: boolean; most?: number };
type Column = Look & { on: Spring; share: Spring };

const heightAt = (c: Column, share: number, open: number) => FOOT + (c.middle === undefined ? 0 : BELOW) + (c.arrows ? ARROWS : 0) + share * DIAL.range.effect * mix(AT_REST, 1, open);

/** The pictures of its grain, each as seen as it has to be, and touched only when that changes. */
function grain(column: HTMLElement, room: number, pile: number) {
	for (let k = 0; k < column.children.length; k++) {
		const { style } = column.children[k] as HTMLElement, to = String(Math.round(seenAt(k, room, pile) * 100) / 100);
		if (style.opacity !== to) style.opacity = to;
	}
}

/** `closed`: nobody is here any more. */
export function makeRow(root: () => HTMLElement | null, n: number, closed: () => void) {
	const paint = () => {
		const el = root();
		if (!el) return;
		const cells = el.querySelectorAll<HTMLElement>('[data-fx]');
		const bumps = columns.map((c, i) => {
			const on = clamp(c.on.x, 0, 1), tall = on * heightAt(c, c.share.x, open.x), cell = cells[i];
			const [column, mark, icon] = cell.children as unknown as HTMLElement[], up = (y: number) => `translateY(${(-UNDER - y).toFixed(2)}px)`;
			column.style.height = `${tall.toFixed(2)}px`;
			// How much there is of it: of one with its nothing in the middle, how far it is from there, up or down.
			const off = c.middle === undefined ? 0 : c.share.x / c.middle - 1;
			grain(column, c.middle === undefined ? tall - (c.arrows ? ARROWS : 0) - CLEAN : off > 0 ? on * off * MOST * mix(AT_REST, 1, open.x) : 0, on > .95 && off < 0 ? -off : 0);
			mark.style.transform = up(tall - MARK - (c.arrows ? ARROWS / 2 : 0));
			icon.style.transform = up(mix(BAND / 2 - UNDER, tall - MARK - TO_ICON - (c.arrows ? ARROWS : 0), on));
			let top = tall;
			if (c.middle !== undefined) {
				const nothing = on * heightAt(c, c.middle, open.x), dots = (cell.children[3] as HTMLElement).style;
				dots.transform = up(nothing - MARK);
				// Beside the column, on the body that goes around it: under its nothing there is no body there, nor dots.
				dots.opacity = (on * clamp(1 + (tall - nothing) / DOTS_OUT, 0, 1)).toFixed(2);
			}
			if (c.more) {
				const more = cell.nextElementSibling as HTMLElement;
				more.style.transform = up(tall + 1);
				more.style.opacity = on.toFixed(2);
				// On its way up it goes over what has just been pressed: the next press is still for the effect.
				more.style.pointerEvents = on < .9 ? 'none' : '';
				top += on * MORE;
			}
			top += UNDER + (on ? AROUND : 0);
			cell.style.height = `${Math.max(BAND, top - (c.more ? on * MORE : 0)).toFixed(2)}px`;
			return { x: PAD + at.pitch * (i + .5), top };
		});
		el.querySelector('.nu-base')!.setAttribute('d', bandBody({ wide: at.wide, tall: BAND, corner: CORNER }, bumps, WIDE / 2 + AROUND, JOIN));
	};
	const open = spring(0, 260, paint);
	const columns: Column[] = Array.from({ length: n }, () => ({ on: spring(0, 170, paint), share: spring(0, 400, paint), arrows: false }));
	let at = rowIn(innerWidth, n), covered: DOMRect | null = null, options: { el: HTMLElement; i: number; wide: number; tall: number; /** The highest they have stood since the last drag. */ stood: number } | null = null;
	const centreOf = (i: number) => at.left + PAD + at.pitch * (i + .5);
	/** Where the top of a column is going to be, from the bottom of the band. */
	const goingTo = (i: number, atLeast = 0) => { const c = columns[i]; return c ? Math.max(BAND, c.on.to * (UNDER + AROUND + (c.more ? MORE : 0) + heightAt(c, Math.max(c.share.to, atLeast), open.to))) : BAND; };
	const zone = addZone('.nu-effects, .nu-fx-options', (x, y, isOpen) => {
		const bottom = innerHeight - OFF_EDGE, top = isOpen ? Math.max(...columns.map((_, i) => goingTo(i))) : BAND;
		if (covered && x > covered.left - NEAR && x < covered.right + NEAR && y > covered.top - NEAR && y < bottom) return true;
		return x > at.left - NEAR && x < at.left + at.wide + NEAR && y > bottom - top - NEAR && y < bottom + NEAR;
	}, isOpen => { pull(open, isOpen ? 1 : 0, isOpen ? 260 : 170); if (!isOpen) closed(); }, 'effects');

	return {
		zone, paint,
		resize() { at = rowIn(innerWidth, n); paint(); return at; },
		/** Which effect is at this place of the screen. */
		indexAt: (x: number) => clamp(Math.floor((x - at.left - PAD) / at.pitch), 0, n - 1),
		/** `held`: it goes with the hand, and does not follow it. One that comes on rises from nothing to where it is. */
		set(i: number, isOn: boolean, share: number, held: boolean, look: Look) {
			const c = Object.assign(columns[i], look);
			if (held && options) options.stood = 0;
			if (held || !c.on.to) place(c.share, share); else pull(c.share, share);
			if (isOn !== !!c.on.to) pull(c.on, isOn ? 1 : 0, held ? 900 : isOn ? 170 : 420);
		},
		/** Where to say something of one: over it and over the ones beside it, that the name would cover. */
		boxOf(i: number) {
			const x = centreOf(i), over = innerHeight - OFF_EDGE - Math.max(...[-2, -1, 0, 1, 2].map(d => goingTo(i + d)));
			const top = covered && x > covered.left - 60 && x < covered.right + 60 ? Math.min(over, covered.top) : over;
			return { left: x, right: x, top, bottom: top };
		},
		/** The options that are there, and whose. Measured only now: they go up and down with their column at every step of a drag. */
		hold(el: HTMLElement | null, i: number) { options = el && { el, i, wide: el.offsetWidth, tall: el.offsetHeight, stood: 0 }; covered = null; },
		/** Once every column has been set: all of them are painted, and the options go over theirs, over the ones beside it that
		 *  they would cover, and clear of the corner of the cameras. What pressing them changes moves the column, and never them. They are part of the zone: going up to them is not leaving it. */
		settle() {
			paint();
			if (!options) return;
			const { el, i, wide, tall } = options, reach = WIDE / 2 + AROUND;
			const left = Math.min(centreOf(i) - wide / 2, innerWidth - RIGHT - wide);
			const under = options.stood = Math.max(options.stood, ...columns.map((_, k) => centreOf(k) > left - reach && centreOf(k) < left + wide + reach ? goingTo(k, k === i ? columns[k].most : 0) : BAND));
			el.style.translate = `${left.toFixed(1)}px ${(-under).toFixed(1)}px`;
			covered = new DOMRect(left, innerHeight - OFF_EDGE - GAP - under - tall, wide, tall);
		},
	};
}
