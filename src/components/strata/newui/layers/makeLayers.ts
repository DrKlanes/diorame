// What moves of the layers, outside React: the strip, the larger view and the drags. React writes how many there are and what each one
// is (Layers.tsx); where everything stands is written here, by springs.
import { positionList } from '../../../../utils/layerDepth';
import type { LayerThumbs } from '../../../../hooks/useLayerThumbs';
import type { AppState } from '../../../../types/strataTypes';
import { clamp, mix, place, pull, spring, type Spring } from '../springs';
import { addZone, openZone, type Zone } from '../zones';
import { EDGE } from '../fan';
import { CLASP, claspOf, column, CURVE, EYE, GRIP, GRIP_SIX, gripPath, headOf, KEY, KEYS_MIDDLE, KEYS_TOP, LIFT, LINE, reachOf, TAB, tabOutline, TOP, towerOf, towerWidth, type Column, type Tower } from './geometry';
import { push } from './push';
import { holdAt, pushSeveral, spreadOf } from './group';
import { grabAt, type By, type Grab } from './grab';
import { maskOf, paintTower, type Sheet } from './tower';

type State = Pick<AppState, 'totalLayers' | 'currentLayerIndex' | 'hiddenLayers' | 'locked3DLayers' | 'layerPositions' | 'isAnimationMode' | 'isAnimationPlaying'>;
export type End = 'front' | 'back';
/** A layer in hand: on the strip it follows the pointer; in the larger view it moves along the rail, from where all of them stood, with the rest of
 *  its group; or it is the one at the `end` of them, that pulls them apart. */
type Hand = { layer: number; y?: number; sites?: number[]; group?: readonly number[]; end?: End };

/** What the row over the larger view takes, at the height of the first button of the strip. */
const CROWN = 44;

export function makeLayers(root: () => HTMLElement | null) {
	const now = { aspect: 1.5, dark: false, order: [0], positions: [0], chosen: 0, hidden: [] as number[], pinned: [] as number[], /** Chosen together, to be taken nearer or further. */ several: [] as readonly number[], pictures: [] as (HTMLCanvasElement | null)[], hand: null as Hand | null, caught: null as number | null, /** The ones a hand is on. */ lit: [] as readonly number[], tab: false, /** Its options stay where they are: it is going up or down. */ stays: false, moving: false, inCinema: false, crosses: true, lower: 0 };
	const paint = () => draw();
	const s = { open: spring(0, 260, paint), wide: spring(0, 170, paint), tab: spring(0, 380, paint), lit: spring(0, 900, paint), lift: [] as Spring[], off: [] as Spring[], at: [] as Spring[] };
	/** What is on the screen now: to know where a press falls. */
	const seen = { /** Where the strip begins, asked of the page: in the installed app the bar of the iPad is over it, and only the style sheet knows how tall it is. */ top: TOP, width: 0, height: 0, column: null as Column | null, tower: null as Tower | null, sheets: [] as Sheet[], /** Where the options of the chosen layer are, or were. */ tabY: 0, /** What they hold of the strip while they stay: how wide it was, and what there is of it from the middle of them down. */ held: { width: 0, under: 0 } };
	const all = <T extends HTMLElement>(selector: string) => [...root()?.querySelectorAll<T>(selector) ?? []];
	const one = (selector: string) => root()?.querySelector<HTMLElement>(selector);

	/** The strip as it would be with this order, from top to bottom, and how open. */
	const measure = (open = s.open.x) => {
		const fromTop = [...now.order].reverse();
		return { fromTop, column: column(fromTop.map(l => s.lift[l]?.x ?? 0), open, now.aspect, reach(), headOf(now.inCinema), { width: seen.held.width, k: held() }) };
	};
	/** The strip is let go as the options fold. */
	const held = () => (now.stays ? clamp(s.tab.x, 0, 1) : 0);
	const reach = () => reachOf(window.innerHeight, now.inCinema, seen.top - TOP);

	function draw() {
		const sheets = all('.nu-sheet');
		// React has written a layer more or less, and take() is about to say which.
		if (sheets.length !== s.lift.length || s.lift.length !== now.order.length) return;
		seen.top = root()!.getBoundingClientRect().top;
		const wide = clamp(s.wide.x, 0, 1), { fromTop, column: c } = measure();
		// With fewer layers it is still there beside its options.
		const least = mix(c.end + 8, Math.max(c.end + 8, seen.tabY + seen.held.under), held()), tall = Math.max(least, Math.min(540, reach()));
		const A = towerWidth(window.innerWidth, c.width), height = mix(least, tall, wide), width = c.width + A * wide;
		Object.assign(seen, { width, height, column: c });
		const slab = one('.nu-slab')!;
		slab.style.width = `${width.toFixed(1)}px`;
		slab.style.height = `${height.toFixed(1)}px`;
		const y: number[] = [];
		fromTop.forEach((l, j) => { y[l] = now.hand?.layer === l && now.hand.y !== undefined ? now.hand.y : c.y[j] + s.off[l].x; });
		// The eye of each one takes all the height of its row, up to half way to the next, and all there is between the edge and the sheet.
		const eyes = all('.nu-eye');
		fromTop.forEach((l, j) => {
			const eye = eyes[l], half = c.h * (1 + LIFT * s.lift[l].x) / 2, up = j ? (c.y[j] - c.y[j - 1]) / 2 : half, down = j + 1 < c.y.length ? (c.y[j + 1] - c.y[j]) / 2 : half;
			eye.style.width = `${(c.width - c.margin - c.w * (1 + LIFT * s.lift[l].x)).toFixed(1)}px`;
			eye.style.height = `${(up + down).toFixed(1)}px`;
			eye.style.padding = `${(up - EYE / 2).toFixed(1)}px 0 0 ${c.eye.toFixed(1)}px`;
			eye.style.transform = `translate(${(-c.width).toFixed(1)}px,${(y[l] - up).toFixed(1)}px)`;
		});
		sheets.forEach((sheet, l) => {
			const k = 1 + LIFT * s.lift[l].x, w = c.w * k, h = c.h * k, held = now.hand?.layer === l;
			sheet.style.width = `${w.toFixed(1)}px`;
			sheet.style.height = `${h.toFixed(1)}px`;
			sheet.style.transform = `translate(${(-c.margin - w).toFixed(1)}px,${(y[l] - h / 2).toFixed(1)}px)`;
			sheet.style.zIndex = held ? '60' : l === now.chosen ? '50' : String(10 + now.order.indexOf(l));
		});
		// The buttons over the sheets do not go with the width of the strip, and in CINEMA the four are not there.
		const put = (selector: string, across: number, top: number) => { const el = one(selector); if (el) el.style.transform = `translate(${-KEYS_MIDDLE - across / 2}px,${top}px)`; };
		put('[data-key=wide]', KEY, KEYS_TOP);
		put('.nu-divide', LINE.w, KEYS_TOP + KEY - LINE.h / 2);
		put('.nu-four', 2 * KEY, KEYS_TOP + KEY);
		drawTab(c.width, y[now.chosen], height);

		const shown = clamp((wide - .5) / .4, 0, 1), left = -c.width - A;
		for (const part of all('.nu-crown, .nu-mark')) { part.style.opacity = shown.toFixed(3); part.style.visibility = shown > 0 ? 'visible' : 'hidden'; }
		const canvas = one('.nu-tower') as HTMLCanvasElement | null | undefined;
		if (!canvas) return;
		canvas.style.opacity = shown.toFixed(3);
		canvas.style.visibility = shown > 0 ? 'visible' : 'hidden';
		if (!shown) { seen.tower = null; return; }
		const G = towerOf(A, tall - CROWN, now.aspect);
		seen.tower = G;
		seen.sheets = now.order.map(l => ({
			layer: l, position: s.at[l].x, picture: now.pictures[l] ?? null, chosen: l === now.chosen, hidden: now.hidden.includes(l), pinned: now.pinned.includes(l),
			caught: now.caught !== null && (l === now.caught || isInHand(l)), eyeY: y[l] - CROWN, reach: now.several.includes(l) ? CLASP.x : 0, lit: now.lit.includes(l) ? clamp(s.lit.x, 0, 1) : 0,
		}));
		canvas.style.transform = `translate(${left.toFixed(1)}px,${CROWN}px)`;
		const crown = one('.nu-crown')!;
		// Up to the buttons of the strip, that stay where they are.
		crown.style.width = `${(A + c.width - KEYS_MIDDLE - (now.inCinema ? KEY / 2 : KEY) - 10).toFixed(1)}px`;
		crown.style.transform = `translate(${left.toFixed(1)}px,${KEYS_TOP}px)`;
		// Where the left end of its sheet is, from the mark: the help points at it (help/inside.ts).
		const tip = `${(G.xc - (G.a * G.w + G.c * G.h) / 2 - G.rail + 4).toFixed(1)},${(-(G.b * G.w + G.d * G.h)).toFixed(1)}`;
		all('.nu-mark').forEach((mark, l) => { mark.dataset.tip = tip; mark.style.transform = `translate(${(left + G.rail - 12).toFixed(1)}px,${(CROWN + G.y0 - s.at[l].x * G.u + (G.b * G.w + G.d * G.h) / 2 - 12).toFixed(1)}px)`; });
		const clasp = one('.nu-clasp');
		if (clasp && now.several.length > 1) {
			const at = now.several.map(l => s.at[l].x), up = (p: number) => CROWN + G.y0 - p * G.u + (G.b * G.w + G.d * G.h) / 2, top = up(Math.max(...at)), { tall, over, grip } = claspOf(up(Math.min(...at)) - top);
			clasp.style.transform = `translate(${(left + G.rail).toFixed(1)}px,${(top - over).toFixed(1)}px)`;
			clasp.style.height = `${tall.toFixed(1)}px`;
			clasp.style.opacity = shown.toFixed(3);
			clasp.toggleAttribute('data-tight', grip < GRIP.most);
			const handle = clasp.querySelector<HTMLElement>('.nu-grip')!, outline = gripPath(grip);
			handle.toggleAttribute('data-small', grip < GRIP_SIX);
			for (const path of handle.querySelectorAll('path')) path.setAttribute('d', outline);
		}
		paintTower(canvas, G, seen.sheets, { dark: now.dark, lifted: mix(.4, 1, wide) });
	}
	const isInHand = (l: number) => now.hand !== null && (now.hand.group?.includes(l) ?? l === now.hand.layer);

	/** The options of the chosen layer: they come out of the edge of the strip, in the row of its sheet and of its eye. Going up or down they stay,
	 *  to be pressed again (hold), and only the sheet and its eye go. Put away, they fold where they were, whichever is chosen now. */
	function drawTab(strip: number, y: number, height: number) {
		const tab = one('.nu-tab')!, x = clamp(s.tab.x, 0, 1);
		if (now.tab && !now.stays) seen.tabY = y;
		tab.style.visibility = now.tab || x > .02 ? 'visible' : 'hidden';
		if (!now.tab && !x) return;
		tab.style.transform = `translate(${(1 - strip).toFixed(1)}px,${(seen.tabY - TAB / 2).toFixed(1)}px)`;
		const { body, edge } = tabOutline(tab.offsetWidth, height - 16 - seen.tabY - TAB / 2), paths = tab.querySelectorAll('svg:first-child path');
		paths[0].setAttribute('d', body);
		paths[1].setAttribute('d', edge);
		tab.style.clipPath = x < 1 ? `inset(-12px 0 -12px ${((1 - x) * 100).toFixed(1)}%)` : '';
	}

	const zone: Zone = addZone(
		'.nu-layers',
		(x, y, open) => x > window.innerWidth - EDGE - seen.width - (open ? 24 : 6) && y > seen.top - (open ? 16 : 4) && y < seen.top + seen.height + (open ? 20 : 4),
		open => { pull(s.open, open ? 1 : 0, open ? 260 : 200); },
	);
	// The strip does not open under a hand that goes for an eye: it is there to be pressed again.
	zone.quiet = (x, y) => { const c = seen.column; return !!c && x < window.innerWidth - EDGE - c.margin - c.w * (1 + LIFT) && y > seen.top + headOf(now.inCinema) - 4; };

	/** What was drawn the last time React wrote: most of what changes in CINEMA is not of the layers, and costs nothing here. */
	let taken: unknown[] = [];
	/** Takes the state as it is, after React has written the elements. What changes goes there by itself; what is new is born in place. */
	const take = (state: State) => {
		const all = [state.totalLayers, state.currentLayerIndex, state.hiddenLayers, state.locked3DLayers, state.layerPositions, state.isAnimationMode, state.isAnimationPlaying, now.dark, now.aspect, now.inCinema, now.lower, now.several, ...now.pictures];
		if (!now.tab && !now.hand && all.length === taken.length && all.every((v, i) => v === taken[i])) return;
		taken = all;
		const isPlaying = state.isAnimationMode && state.isAnimationPlaying;
		if (state.currentLayerIndex !== now.chosen) { now.stays &&= now.moving; now.moving = false; }
		const n = state.totalLayers, positions = positionList(state.layerPositions, n), fresh = s.lift.length !== n;
		Object.assign(now, { chosen: state.currentLayerIndex, hidden: state.hiddenLayers, pinned: state.locked3DLayers, crosses: !state.isAnimationMode });
		if (now.hand && !fresh) { lift(isPlaying); draw(); return; }
		now.hand = null;
		Object.assign(now, { order: positions.map((_, i) => i), positions, caught: null });
		if (fresh) {
			now.lit = [];
			for (const list of [s.lift, s.off, s.at]) list.splice(0, list.length, ...positions.map((p, i) => spring(list === s.at ? p : list === s.lift && i === now.chosen ? 1 : 0, 300, paint)));
		} else positions.forEach((p, i) => { if (s.at[i].to !== p) pull(s.at[i], p, 300); });
		lift(isPlaying);
		draw();
	};
	/** While an animation plays the chosen one is another at every frame: none is larger, or the strip would never be still. */
	const lift = (isPlaying = false) => s.lift.forEach((k, i) => { const to = i === now.chosen && !isPlaying ? 1 : 0; if (k.to !== to) pull(k, to, 420); });

	/** The order changes under the hand: the others go to their new places from where they were. */
	const reorder = (order: number[]) => {
		const before = measure(), was: number[] = [];
		before.fromTop.forEach((l, j) => { was[l] = before.column.y[j] + s.off[l].x; });
		now.order = order;
		const after = measure();
		after.fromTop.forEach((l, j) => { if (now.hand?.layer !== l || now.hand.y === undefined) { place(s.off[l], was[l] - after.column.y[j]); pull(s.off[l], 0, 420); } });
	};
	/** Every spring goes with its layer to the index it has from now on. */
	const renumber = () => {
		const { order } = now;
		for (const list of [s.lift, s.off, s.at]) list.splice(0, list.length, ...order.map(l => list[l]));
		now.pictures = order.map(l => now.pictures[l]);
		now.hidden = now.hidden.map(l => order.indexOf(l));
		now.pinned = now.pinned.map(l => order.indexOf(l));
		now.chosen = order.indexOf(now.chosen);
		now.several = now.several.map(l => order.indexOf(l)).sort((a, b) => a - b);
		now.lit = now.lit.map(l => order.indexOf(l));
		now.order = order.map((_, i) => i);
	};

	const strip = {
		begin: (layer: number) => { now.hand = { layer, y: yOf(layer) }; now.chosen = layer; lift(); return now.hand.y!; },
		move: (y: number) => {
			const { hand } = now;
			if (!hand) return;
			const { fromTop, column: c } = measure(), n = fromTop.length;
			hand.y = clamp(y, c.y[0] - 8, c.y[n - 1] + 8);
			let to = 0;
			c.y.forEach((at, j) => { if (Math.abs(at - hand.y!) < Math.abs(c.y[to] - hand.y!)) to = j; });
			if (fromTop[to] !== hand.layer) { fromTop.splice(fromTop.indexOf(hand.layer), 1); fromTop.splice(to, 0, hand.layer); reorder(fromTop.reverse()); }
			draw();
		},
	};
	const depth = {
		/** With a `group`, all of it, and the chosen layer is still the one it was. */
		begin: (layer: number, group?: readonly number[], end?: End) => { now.hand = { layer, sites: [...now.positions], group, end }; if (group) return; now.chosen = layer; lift(); },
		/** `up`: px the hand has gone up from where it took it. Returns where the layer stands and, while it has not gone past
		 *  another, where all of them do. */
		move: (up: number): { at: number; positions: readonly number[] | null } => {
			const { hand } = now, G = seen.tower;
			if (!hand?.sites || !G) return { at: 0, positions: null };
			const { layer, sites, group, end } = hand, d = up / G.u;
			const p = !group ? push(sites, now.order, layer, sites[layer] + d, G.u, now.crosses) : !end ? pushSeveral(sites, now.order, group, layer, d, G.u, now.crosses)
				: { order: now.order, positions: spreadOf(sites, group, end, holdAt(sites[layer] + d, sites[layer])), caught: null, give: 0 };
			const jumped = p.order.some((l, i) => l !== now.order[i]);
			if (jumped) reorder(p.order);
			now.positions = p.order.map((_, i) => p.positions[i]);
			now.caught = p.caught;
			p.order.forEach((l, i) => {
				const to = p.positions[i] + (isInHand(l) || l === p.caught ? p.give : 0);
				if (!isInHand(l)) pull(s.at[l], to, 520);
				else if (jumped || s.at[l].v) pull(s.at[l], to, 1400);
				else place(s.at[l], to);
			});
			draw();
			return { at: p.positions[p.order.indexOf(layer)], positions: p.order.some((l, i) => l !== i) ? null : p.positions };
		},
	};
	/** Lets go. Where the layer was and where it ends, for the state, and with a group the order of them all; or nothing, if it is to stay as it was. */
	const drop = (): { from: number; to: number; positions?: number[]; order?: number[] } | null => {
		const { hand } = now;
		if (!hand) return null;
		taken = [];
		const from = hand.layer, to = now.order.indexOf(from), positions = hand.sites ? [...now.positions] : undefined, order = hand.group && [...now.order];
		if (hand.y !== undefined) { const c = measure().column; place(s.off[from], hand.y - c.y[c.y.length - 1 - to]); pull(s.off[from], 0, 420); }
		now.hand = null;
		now.caught = null;
		now.order.forEach((l, i) => { if (positions) pull(s.at[l], positions[i], 520); });
		renumber();
		draw();
		return { from, to, positions, order };
	};
	/** As it was: the contact turned out not to be a drag. */
	const cancel = () => {
		const { hand } = now;
		if (!hand) return;
		const { sites } = hand;
		taken = [];
		now.hand = null;
		now.caught = null;
		reorder([...now.order].sort((a, b) => a - b));
		if (sites) { now.positions = sites; sites.forEach((p, l) => pull(s.at[l], p, 520)); }
		draw();
	};
	/** So many layers in so little room that a finger could take one for another. */
	const isTight = () => { const { y } = measure(1).column; return y.length > 1 && Math.min(...y.slice(1).map((at, j) => at - y[j])) < 32; };
	const yOf = (layer: number) => { const { fromTop, column: c } = measure(), j = fromTop.indexOf(layer); return c.y[j] + s.off[layer].x; };

	return {
		now, zone, take, draw, strip, depth, drop, cancel, isTight,
		show: (thumbs: LayerThumbs, large: LayerThumbs | null, dark: boolean) => { now.aspect = thumbs.aspect; now.dark = dark; now.pictures = large?.thumbs ?? thumbs.thumbs.map(() => null); },
		/** Opens or puts away the options of the chosen layer. Meanwhile the strip stays open. */
		tab: (open: boolean, wide: boolean) => {
			zone.kept = open || wide;
			if (now.tab === open) return;
			now.tab = open;
			if (open) { now.stays = now.moving = false; openZone(zone); }
			pull(s.tab, open ? 1 : 0, open ? 380 : 460);
			draw();
		},
		/** The chosen layer is about to change places from its options, or to be another one: they stay in the row they came out in, as it is with the strip open, and the strip with them. */
		hold: () => {
			if (!now.tab) return;
			if (!now.stays) {
				const { fromTop, column: c } = measure(1);
				seen.tabY = c.y[fromTop.indexOf(now.chosen)];
				seen.held = { width: c.width, under: Math.min(TAB / 2 + CURVE, c.end + 8 - seen.tabY) };
			}
			now.stays = now.moving = true;
		},
		/** Where it is: in CINEMA there is less room and only one button over the sheets. `lower`: under the row of the animation. */
		stand: (inCinema: boolean, lower: number) => { Object.assign(now, { inCinema, lower }); },
		/** `first`: it was already so when this came to be. */
		widen: (wide: boolean, first: boolean) => { if (first) place(s.wide, wide ? 1 : 0); else pull(s.wide, wide ? 1 : 0, wide ? 170 : 260); draw(); },
		/** What a hand would take at a point of the screen, in the larger view. `isPlaying`: the chosen layer is another one at every frame, and comes before nobody. */
		grabAt: (x: number, y: number, by: By, isPlaying: boolean): Grab => (seen.tower
			? grabAt(seen.tower, seen.sheets.map(s => ({ ...s, mask: maskOf(s.picture) })), isPlaying ? [] : now.several.length > 1 ? now.several : [now.chosen], x - (window.innerWidth - EDGE - seen.width), y - seen.top - CROWN, by)
			: { tap: null, drag: null }),
		/** A hand is on these layers, and is about to take them; with nobody, it has left. */
		light: (layers: readonly number[]) => { if (layers.length) now.lit = layers; pull(s.lit, layers.length ? 1 : 0); draw(); },
	};
}
