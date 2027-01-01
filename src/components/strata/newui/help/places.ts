// Where each thing the help talks about is on the screen, measured on the pieces themselves: its box, the edge its dot stands on, and
// to which side its card goes.
import { inkAt, middle, outBy, TOOLS, toolX } from '../toolbox';
import type { StepId } from './helpStore';
import type { PlaceId } from './ids';

export type Spot = { x: number; y: number };
export type Box = { left: number; top: number; right: number; bottom: number };
export type Side = 'up' | 'down' | 'left' | 'right';
export type Place = { dot: Spot; box: Box; side: Side };
export const CARD = 300, GAP = 30, EDGE = 10;

export const boxOf = (selector: string): Box | null => { const el = document.querySelector(selector); return el && el.getBoundingClientRect(); };
const mid = (b: Box): Spot => ({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 });
const place = (box: Box | null, side: Side, dot: (b: Box) => Spot): Place | null => box && { box, side, dot: dot(box) };
/** On the arc of the palette, `a` from the horizontal, `r` px from its corner. */
const onArc = (r: number, a: number): Spot => ({ x: innerWidth - 10 - Math.cos(a) * r, y: innerHeight - 10 - Math.sin(a) * r });

const tool = (i: number): Place => {
	const x = middle() + toolX(i), chosen = document.querySelectorAll('.nu-tool')[i]?.getAttribute('aria-pressed') === 'true';
	const top = innerHeight - inkAt(i, outBy(i, chosen, { open: false, away: false, locked: false, pointed: -1 }));
	return { box: { left: x - 33, right: x + 33, top: top - 26, bottom: innerHeight }, side: 'up', dot: { x, y: top - 15 } };
};

/** In the map, with everything at rest. */
export function placeOf(id: PlaceId): Place | null {
	switch (id) {
		case 'file': return place(boxOf('.nu-file'), 'down', b => ({ x: mid(b).x, y: b.bottom }));
		case 'modes': return place(boxOf('.nu-modes'), 'down', b => ({ x: mid(boxOf('.nu-modes [data-key=cinematic]') ?? b).x, y: b.bottom }));
		case 'hide': return place(boxOf('.nu-modes [data-key=hide]'), 'down', b => ({ x: mid(b).x, y: b.bottom + 2 }));
		case 'export': return place(boxOf('.nu-export'), 'left', b => ({ x: b.left, y: mid(b).y }));
		case 'depth': return place(boxOf('.nu-layers .nu-key[data-key=wide]'), 'left', b => ({ x: boxOf('.nu-slab')!.left, y: mid(b).y }));
		case 'layers': return place(boxOf('.nu-slab'), 'left', b => ({ x: b.left, y: mid(boxOf('.nu-sheet[aria-pressed=true]') ?? b).y }));
		case 'ink': return place(boxOf('.nu-base'), 'up', () => onArc(138, .98));
		case 'finish': return place(boxOf('.nu-core'), 'up', () => onArc(63, .55));
		case 'cameras': return place(boxOf('.nu-corner .nu-base'), 'up', () => onArc(138, .98));
		case 'lens': return place(boxOf('.nu-corner .nu-core'), 'up', () => onArc(63, .55));
		case 'effects': return place(boxOf('.nu-effects-cells'), 'up', b => ({ x: mid(b).x - 23, y: b.top }));
		case 'riso': return place(boxOf('[data-fx=superRiso]'), 'up', b => ({ x: mid(b).x, y: b.top - (document.querySelector('[data-fx=superRiso][aria-pressed=true]') ? 14 : 0) }));
		case 'take': return placeOf('export');
		case 'look': case 'view': return place(boxOf('.nu-look'), 'right', b => ({ x: b.right, y: mid(b).y }));
		default: return tool(TOOLS.findIndex(t => t.tool === id));
	}
}

/** In the first step of a zone, with the piece alive: the dot goes where it opens. The second one is already inside (inside.ts). */
export function stepOf(id: StepId): Place | null {
	if (id === 'blob') { const p = tool(0); return document.querySelector('.nu-tools[data-open]') ? { ...p, dot: { x: p.dot.x, y: innerHeight - 222 } } : { ...p, dot: { x: p.dot.x, y: p.dot.y - 8 } }; }
	if (id === 'ink') return { ...placeOf('ink')!, dot: onArc(document.querySelector('.nu-palette .nu-open') ? 203 : 138, .98) };
	if (id === 'layers') { const p = placeOf('layers')!, tab = boxOf('.nu-tab[data-open]'); return tab ? { ...p, dot: { x: tab.left, y: mid(tab).y } } : p; }
	if (id === 'cameras') { const p = placeOf('cameras'); return p && { ...p, dot: onArc(203, .98) }; }
	if (id === 'effects') return placeOf('effects');
	return place(boxOf('.nu-modes [data-key=cinematic]'), 'down', b => ({ x: mid(b).x, y: b.bottom + 3 }));
}
/** The top of a card over the row of the effects, clear of the highest a column gets, and of the options over it. */
export const overEffects = (h: number, withOptions = false) => innerHeight - (withOptions ? 285 : 238) - GAP - h;

const within = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
/** The top left corner of the card. It does not follow its dot: once in its place, it stays. */
export function cardAt(help: 'tour' | 'map', id: string, h: number): Spot {
	const W = innerWidth, H = innerHeight, at = (x: number, y: number): Spot => ({ x: Math.round(within(x, EDGE, W - CARD - EDGE)), y: Math.round(within(y, EDGE, H - h - EDGE)) });
	const heads = H - 128;
	if (help === 'tour') {
		const p = stepOf(id as StepId);
		if (!p) return at((W - CARD) / 2, (H - h) / 2);
		if (id === 'blob') return at(p.dot.x - CARD / 2, H - 252 - h);
		if (id === 'ink') return at(W - 10 - 203 - 24 - CARD, heads - 60 - h);
		if (id === 'cameras') return at(W - 10 - 203 - 24 - CARD, heads - 34 - h);
		if (id === 'effects') return at(p.dot.x - CARD / 2, overEffects(h));
		// Clear of the options, that come out beside the strip.
		if (id === 'layers') return at(W - 98 - (document.querySelector<HTMLElement>('.nu-tab')?.offsetWidth ?? 296) - GAP - CARD, placeOf('layers')!.dot.y - 60);
		return at(p.dot.x - CARD / 2, p.dot.y + GAP);
	}
	const p = placeOf(id as PlaceId);
	if (!p) return at((W - CARD) / 2, (H - h) / 2);
	if (id === 'effects' || id === 'riso') return at(p.dot.x - CARD / 2, H - 190 - h);
	if (id === 'ink' || id === 'finish' || id === 'cameras' || id === 'lens') return at(W - 10 - 138 - 20 - CARD, heads - 34 - h);
	if (id === 'export' || id === 'take') return at(p.dot.x - GAP - CARD, 60);
	if (p.side === 'down') return at(p.dot.x - CARD / 2, p.dot.y + GAP);
	if (p.side === 'up') return at(p.dot.x - CARD / 2, heads - GAP - 14 - h);
	return at(p.side === 'left' ? p.dot.x - GAP - CARD : p.dot.x + GAP, Math.max(60, Math.min(p.dot.y - 40, heads - (id === 'look' ? 44 : 20) - h)));
}
