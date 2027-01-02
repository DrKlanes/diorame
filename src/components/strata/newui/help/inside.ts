// What there is inside each panel, one by one: how the panel is opened for it to be seen, and where each thing is. The panel itself is
// opened, with its own button; nothing in it is pressed, and whatever it needed to show itself is given back on the way out.
import type { AppState } from '../../../../types/strataTypes';
import type { Action } from '../../../../types/strataActions';
import { setEspacioOpen } from '../../../../hooks/useEspacioOpen';
import { PLACES as SWATCHES } from '../fan';
import { dialBox, showDial } from '../hand';
import type { Ink } from '../ink';
import { CAMERAS } from '../cinema/cameras';
import { EFFECTS } from '../cinema/effects';
import { holdZone } from '../zones';
import { SWAP } from './drawing';
import { boxOf, CARD, EDGE, GAP, overEffects, placeOf, type Box, type Spot } from './places';
import type { InnerId, PlaceId } from './ids';

type Do = (action: Action) => void;
type Room = {
	items: InnerId[];
	/** `is`: how things are when it is opened. */
	open: (dispatch: Do, is: AppState) => void;
	shut: () => void;
	/** The panel, for the card to be beside it. */
	panel: string;
	/** What one of its things needs to be there, once it is open. */
	needs?: (item: InnerId, dispatch: Do) => void;
	/** It changes something to be seen, that afterwards has to be as it was. */
	borrows?: boolean;
};
/** `sheets`: the options of a layer in CINEMA, where none is made. */
export type RoomId = Exclude<PlaceId, 'modes' | 'hide' | 'finish' | 'lens' | 'riso'> | 'sheets';

const button = (key: string) => document.querySelector<HTMLElement>(`.nu [data-key=${key}][aria-expanded]`);
/** A sheet, open or not, with its own button (press.ts takes a click without a press as a tap). */
const sheet = (key: string, on: boolean) => { const el = button(key); if (el && (el.getAttribute('aria-expanded') === 'true') !== on) el.click(); };
const bySheet = (key: string, panel: string, items: InnerId[]): Room => ({ items, panel, open: () => sheet(key, true), shut: () => sheet(key, false) });
const chosen = () => document.querySelector<HTMLElement>('.nu-sheet[aria-pressed=true]');
const tab = (on: boolean) => { const el = chosen(); if (el && (el.getAttribute('aria-expanded') === 'true') !== on) el.click(); };
/** What is told over the dial, that comes out only when it is asked for. */
const OF_DIAL: InnerId[] = ['light', 'spread', 'way', 'strength'];
const byTool = (tool: 'blob' | 'brush' | 'eraser' | 'move', items: InnerId[]): Room => ({
	items, panel: '.nu-tools', borrows: true, shut: () => holdZone('tools', false),
	open: (dispatch, is) => {
		if (is.tool !== tool) dispatch({ type: 'SET_TOOL', payload: tool });
		// What only comes out, or can only be used, with another one on.
		if (items.includes('perfect') && !is.quickShapeEnabled) dispatch({ type: 'TOGGLE_QUICKSHAPE' });
		if (items.includes('fit') && !is.moveAllLayers) dispatch({ type: 'SET_MOVE_ALL_LAYERS', payload: true });
		holdZone('tools', true);
	},
});

export const ROOMS: Record<RoomId, Room> = {
	ink: {
		items: ['carry', 'pick', 'other', 'all', 'flat', 'gradient', 'fade', ...OF_DIAL], panel: '.nu-palette', open: () => holdZone('palette', true), shut: () => holdZone('palette', false),
		needs: item => showDial(OF_DIAL.includes(item)),
	},
	layers: { items: ['add', 'trash', 'merge', 'duplicate', 'order', 'eye', 'solo', 'pin'], panel: '.nu-tab', open: () => tab(true), shut: () => tab(false) },
	depth: { items: ['closer', 'pass', 'several', 'home', 'crown'], panel: '.nu-slab', open: () => setEspacioOpen(true), shut: () => setEspacioOpen(false) },
	blob: byTool('blob', ['split', 'organic', 'smooth', 'inside', 'behind', 'under', 'symmetry', 'shapes', 'perfect']),
	brush: byTool('brush', ['split', 'kind', 'size', 'smooth', 'inside', 'behind', 'under', 'symmetry', 'shapes', 'perfect']),
	// Each way of erasing has its own, and Elemento none; the way and the symmetry are of all three.
	eraser: {
		...byTool('eraser', ['cut', 'symmetry', 'organic', 'kind', 'width', 'smooth', 'shapes', 'perfect']),
		needs: (item, dispatch) => { if (item !== 'cut' && item !== 'symmetry') dispatch({ type: 'SET_ERASER', payload: { as: item === 'organic' ? 'patch' : 'stroke' } }); },
	},
	move: byTool('move', ['box', 'allLayers', 'copy', 'fit']),
	text: { items: ['fonts', 'side', 'letter'], panel: '.nu-text', borrows: true, shut: () => {}, open: (dispatch, is) => { if (is.tool !== 'text') dispatch({ type: 'SET_TOOL', payload: 'text' }); dispatch({ type: 'START_TEXT_SESSION', payload: { x: 0, y: 0 } }); } },
	file: bySheet('file', '.nu-file .nu-paper', ['save', 'open', 'picture', 'twin', 'animation', 'paper']),
	export: bySheet('export', '.nu-export .nu-paper', ['capture', 'svg', 'timelapse', 'diorama', 'print']),
	cameras: { items: [...CAMERAS.map(c => `cam_${c.type}` as const), 'speed', 'focal', 'distance', 'hand'], panel: '.nu-corner', open: () => holdZone('corner', true), shut: () => holdZone('corner', false) },
	effects: { items: [...EFFECTS.map(e => `fx_${e.key}` as const), 'xerox', 'stencil', 'settings'], panel: '.nu-effects-cells', open: () => holdZone('effects', true), shut: () => holdZone('effects', false) },
	sheets: { items: ['order', 'eye', 'pin'], panel: '.nu-tab', open: () => tab(true), shut: () => tab(false) },
	look: { items: ['aim', 'format', 'paper', 'every', 'air'], panel: '.nu-look', open: () => {}, shut: () => {} },
	take: bySheet('export', '.nu-export .nu-paper', ['shot', 'video', 'diorama', 'print']),
	view: { items: ['centre', 'format', 'paper', 'guide'], panel: '.nu-look', open: () => {}, shut: () => {} },
};
/** The core of the palette, the viewfinder and Super Riso are inside the same panel as what is around them, further on. */
export function roomOf(at: PlaceId, inCinema: boolean): { id: RoomId; from: number } | null {
	if (at === 'finish') return { id: 'ink', from: ROOMS.ink.items.indexOf('flat') };
	if (at === 'lens') return { id: 'cameras', from: ROOMS.cameras.items.indexOf('speed') };
	if (at === 'riso') return { id: 'effects', from: ROOMS.effects.items.indexOf('fx_superRiso') };
	if (at === 'layers' && inCinema) return { id: 'sheets', from: 0 };
	return at in ROOMS ? { id: at as RoomId, from: 0 } : null;
}

const around = (...selectors: string[]): Box | null => {
	const boxes = selectors.flatMap(s => [...document.querySelectorAll(s)]).map(el => el.getBoundingClientRect()).filter(b => b.width > 0);
	return boxes.length ? { left: Math.min(...boxes.map(b => b.left)), right: Math.max(...boxes.map(b => b.right)), top: Math.min(...boxes.map(b => b.top)), bottom: Math.max(...boxes.map(b => b.bottom)) } : null;
};
const out = (b: Box | null, by: number): Box | null => b && { left: b.left - by, right: b.right + by, top: b.top - by, bottom: b.bottom + by };

/** Where one of them is, for the ring to go around it. */
export function boxIn(room: RoomId, item: InnerId): Box | null {
	const key = (panel: string, ...ids: string[]) => around(...ids.map(id => `${panel} [data-key=${id}]`));
	if (item.startsWith('cam_')) return around(`.nu-corner [data-place="${CAMERAS.findIndex(c => `cam_${c.type}` === item)}"] .nu-reach`);
	if (item.startsWith('fx_')) return out(around(`[data-fx=${item.slice(3)}] > i`, `[data-fx=${item.slice(3)}] > span`), 1);
	switch (item) {
		case 'speed': return around('.nu-corner [data-loaded] .nu-reach');
		case 'focal': case 'distance': case 'hand': return around(`.nu-corner [data-station=${item}] .nu-reach`);
		case 'xerox': case 'stencil': case 'settings': return boxIn(room, 'fx_superRiso');
		case 'form': return around('[data-opt=form]');
		case 'aim': return key('.nu-look', 'centre');
		case 'every': return key('.nu-look', 'effects');
		case 'air': return key('.nu-look', 'spacing');
		case 'shot': return around('[data-to=capture]');
		case 'carry': return around(`[data-place="${SWATCHES[document.querySelector('.nu-palette')?.getAttribute('data-palette') === 'alternative' ? 'alternative' : 'primary'].indexOf(SWAP)}"]`);
		// It has no button: where what it takes ends up.
		case 'pick': return out(around('.nu-palette [data-loaded] .nu-edge'), 2);
		case 'all': case 'flat': case 'gradient': case 'fade': case 'other': return out(around(`[data-station=${item}]`), 1);
		case 'light': return out(around('.nu-dial canvas'), 3);
		case 'strength': return out(around('.nu-dial-face'), 3);
		case 'spread': return out(around('[data-spread=shape]', '[data-spread=layer]'), 2);
		case 'way': return out(around('[data-spread=linear]', '[data-spread=radial]'), 2);
		case 'add': return key('.nu-four', item);
		// Over the sheets too, but told where the layer has the rest.
		case 'duplicate': case 'merge': case 'solo': return key('.nu-tab', item);
		case 'order': return key('.nu-tab', 'up', 'down');
		case 'pin': return key(room === 'depth' ? '.nu-crown' : '.nu-tab', item);
		case 'trash': return key('.nu-tab', 'delete');
		case 'crown': return around('.nu-crown');
		// Its button, where there is a screen to touch; if not, what is clicked.
		case 'several': return key('.nu-crown', item) ?? out(around('.nu-mark'), 2);
		case 'eye': return around('.nu-eye');
		// The end of a sheet, that is not a box: only its dot.
		case 'closer': case 'pass': case 'home': {
			const marks = [...document.querySelectorAll<HTMLElement>('.nu-mark')], at = Number(chosen()?.dataset.sheet ?? 0);
			const mark = marks[item !== 'pass' || marks.length < 2 ? at : at + 1 < marks.length ? at + 1 : at - 1], m = mark?.getBoundingClientRect();
			if (!m || !mark.dataset.tip) return null;
			const [dx, dy] = mark.dataset.tip.split(',').map(Number), x = (m.left + m.right) / 2 + dx, y = (m.top + m.bottom) / 2 + dy;
			return { left: x, right: x, top: y, bottom: y };
		}
		case 'box': { const el = document.querySelector<HTMLElement>('.nu-mover'); return el && Number(getComputedStyle(el).opacity) > .1 ? el.getBoundingClientRect() : null; }
		case 'split': return out(around('.nu-part'), 9);
		case 'copy': return around('[data-option=copy]', '[data-option=paste]');
		case 'kind': return around('[data-option=line]');
		case 'cut': return around('[data-option=way]');
		case 'width': return around('[data-option=size]');
		case 'organic': case 'smooth': case 'inside': case 'behind': case 'under': case 'symmetry': case 'shapes': case 'perfect': case 'size': case 'allLayers': case 'fit': return around(`[data-option=${item}]`);
		case 'fonts': return out(around('.nu-text [data-font]'), 1);
		case 'side': return out(around('.nu-text [data-side]'), 1);
		case 'letter': return around('.nu-size');
		case 'save': case 'open': case 'picture': case 'animation': return key('.nu-file', item);
		case 'twin': return key('.nu-file', 'duplicate');
		case 'paper': return key(room === 'file' ? '.nu-file' : '.nu-look', 'paper');
		case 'centre': case 'format': case 'guide': return key('.nu-look', item);
		default: return around(`[data-to=${item}]`);
	}
}

/** With others of its panel between it and the card: its ring is enough, a thread would cross them. */
export const BARE: readonly InnerId[] = ['eye', 'svg', 'timelapse', 'print', 'video', 'speed', 'focal', 'distance', 'hand', ...CAMERAS.map(c => `cam_${c.type}` as const)];

const OF_TAB: InnerId[] = ['trash', 'merge', 'duplicate', 'order', 'pin', 'solo'];
/** The top left corner of the card, once in the panel: the same for everything in it, but for the options of a layer, that are told from under them. */
export function cardIn(room: RoomId, item: InnerId, h: number): Spot | null {
	const W = innerWidth, H = innerHeight, p = boxOf(ROOMS[room].panel);
	if (!p) return null;
	const at = (x: number, y: number): Spot => ({ x: Math.round(Math.min(Math.max(x, EDGE), W - CARD - EDGE)), y: Math.round(Math.min(Math.max(y, EDGE), H - h - EDGE)) });
	if (ROOMS[room].panel === '.nu-tools') return at(placeOf(room as PlaceId)!.dot.x - CARD / 2, H - 258 - h);
	// The two pairs over the dial, from above: from the side the thread would go through the first to reach the second.
	if (item === 'spread' || item === 'way') { const b = boxIn(room, item); return b && at(b.right - CARD, b.top - GAP - h); }
	if (room === 'ink') return at(dialBox().left - GAP - CARD, H - 150 - h);
	if (room === 'cameras') return at(W - 10 - 203 - 24 - CARD, H - 162 - h);
	if (room === 'effects') { const b = boxIn(room, item); return at((b ? (b.left + b.right) / 2 : (p.left + p.right) / 2) - CARD / 2, overEffects(h, item === 'form')); }
	const left = p.left - GAP - CARD, right = p.right + GAP;
	if (room === 'text') return at((W - CARD) / 2, p.top - GAP - h);
	if ((room === 'layers' || room === 'sheets') && OF_TAB.includes(item)) return at(p.left - 24, p.bottom + GAP + h + EDGE > H - 60 ? p.top - GAP - h : p.bottom + GAP);
	if (room === 'layers' || room === 'sheets') return at(left, p.top - 60);
	if (room === 'look') return at(right, Math.min(H - 154 - h, p.top));
	if (left >= EDGE) return at(left, Math.max(60, p.top + 40));
	if (right + CARD + EDGE <= W) {
		// Upright, the tools begin before it ends.
		const low = room === 'view' && right + CARD > W / 2 - 160 ? H - 130 - h : H;
		return at(right, Math.min(low, Math.max(60, p.top + (room === 'view' ? 0 : 40))));
	}
	// Under it, by what it tells.
	const b = boxIn(room, item);
	return at(Math.min(Math.max(b ? (b.left + b.right - CARD) / 2 : p.left, p.left), p.right - CARD), p.bottom + GAP);
}

/** The gradient's own dial is only there with a gradient: while it is told, the palette is shown as if the layer had one (door.tsx). */
export function inkFor(item: InnerId, ink: Ink): Ink {
	if (item === 'carry' || item === 'pick' || item === 'other' || item === 'all') return ink;
	const finish = item === 'fade' ? 'fade' : item === 'flat' ? 'flat' : 'gradient';
	return { ...ink, finish, gradType: finish === 'fade' ? 'fade' : 'solid', intensity: Math.max(ink.intensity, .7), whole: item === 'spread' ? ink.whole : false, radial: item === 'strength', lightX: -.35, lightY: -.4 };
}
