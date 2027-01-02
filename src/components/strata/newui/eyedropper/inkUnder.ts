// The ink one sees on top at a point of the drawing, in whichever layer, as it is kept and not as its pixel looks: in a gradient or a fade,
// its plain colour. Painted by the painters of the render on a patch around the point (canvas/layerInk.ts).
import { BASE_DEPTH_STEP } from '../../../../constants/layers';
import { ALTERNATIVE_PALETTE, FIXED_PALETTE } from '../../../../constants/palette';
import { isSeenInDraw } from '../../../../state/soloLayer';
import type { AppState, Shape } from '../../../../types/strataTypes';
import { inkOf } from '../../../../utils/sameInk';
import { inkDistance, paintLayerInk, type InkLook } from '../../canvas/layerInk';
import { pickLayersAtPoint } from '../../canvas/pickLayerAtPoint';
import { dP, hex2rgb, oklab } from '../../canvas/superRiso/inks';
import { FLAT, hex, SAME, SEEN, tint } from '../recolor/inkMap';
import { pointOnLayer } from '../recolor/offer';

export type Swatch = { paletteId: 'primary' | 'alternative'; index: number; color: string; /** It is that very colour, and not the one most like it. */ isExact: boolean };

/** Where a colour is, in the palette in hand before the other. A drawing may bring inks that are in neither of them: then, the one the eye
 *  takes for the same, or the nearest to it. null: it is not written as a colour of ours. */
export function swatchOf(color: string, inHand: Swatch['paletteId']): Swatch | null {
	const ids = inHand === 'primary' ? ['primary', 'alternative'] as const : ['alternative', 'primary'] as const, seen = oklab(hex2rgb(color));
	let found: Swatch | null = null, nearest = Infinity;
	for (const paletteId of ids) for (const [index, c] of (paletteId === 'alternative' ? ALTERNATIVE_PALETTE : FIXED_PALETTE).entries()) {
		const isExact = c.toLowerCase() === color.toLowerCase(), far = isExact ? 0 : dP(oklab(hex2rgb(c)), seen);
		if (far < nearest) { nearest = far; found = { paletteId, index, color: c, isExact }; }
	}
	return found;
}

/** The layers one sees, front to back. In animation, the frame on screen and, behind it, what is pinned. */
export function seenLayers(state: Pick<AppState, 'totalLayers' | 'hiddenLayers' | 'isLayerSolo' | 'isAnimationMode' | 'currentLayerIndex' | 'locked3DLayers'>): number[] {
	const { currentLayerIndex: now, locked3DLayers: pinned } = state;
	const seen = Array.from({ length: state.totalLayers }, (_, i) => state.totalLayers - 1 - i).filter(i => isSeenInDraw(state, i));
	if (!state.isAnimationMode) return seen;
	const behind = seen.filter(i => pinned.includes(i));
	return pinned.includes(now) || !seen.includes(now) ? behind : [now, ...behind];
}

let patch: CanvasRenderingContext2D | null = null;

/** Which ink of a layer is nearest to one of its points. null: none within `reach`, or a picture, whose colours are its own. */
function inkOnLayer(shapes: Shape[], look: InkLook, fades: boolean, at: { x: number; y: number }, k: number, reach: number): string | null {
	patch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	const g = patch, r = Math.ceil(reach), side = 2 * r + 1;
	if (!g) return null;
	const inks = [...new Set(shapes.map(inkOf))].filter(ink => ink !== null), hasPicture = shapes.some(s => s.type === 'image');
	const paint = (of: Shape[], as: InkLook) => {
		g.canvas.width = g.canvas.height = side;
		paintLayerInk(g, of, as, at.x - (r + .5) / k, at.y - (r + .5) / k, k);
		return g.getImageData(0, 0, side, side).data;
	};
	/** Each ink in a tint of its own, so that what is read back says which one it was. */
	const inTints = (turn: number) => {
		const tints = new Map(inks.map((ink, i) => [ink, tint(i, turn)]));
		const data = paint(shapes.map(s => { const ink = inkOf(s); return ink === null ? s : { ...s, color: hex(tints.get(ink)!) }; }), FLAT);
		return { data, inkAt: (i: number) => inks.find(ink => tints.get(ink)!.every((v, c) => Math.abs(v - data[i + c]) <= SAME)) };
	};
	// A picture is the same whatever the inks are in: with them in other tints, what has not changed is hers.
	const one = inTints(0), two = hasPicture ? inTints(1) : one, real = fades ? paint(shapes, look) : null;
	let found: string | null = null, nearest = Infinity;
	for (let y = -r, i = 0; y <= r; y++) for (let x = -r; x <= r; x++, i += 4) {
		const far = Math.hypot(x, y);
		if (far > reach || far >= nearest || one.data[i + 3] < SEEN || (real && real[i + 3] < SEEN)) continue;
		const ink = one.inkAt(i), isInk = ink !== undefined && two.inkAt(i) === ink;
		const isPicture = hasPicture && [0, 1, 2].every(c => Math.abs(one.data[i + c] - two.data[i + c]) <= SAME);
		// Neither: the edge between two inks, that is of no one.
		if (!isInk && !isPicture) continue;
		nearest = far;
		found = isInk ? ink : null;
	}
	return found;
}

/** `reach`: how far (px) from the ink one may point and still mean it. null: paper, what was erased, or a picture. */
export function inkUnder(state: AppState, rect: DOMRect, x: number, y: number, reach: number): string | null {
	const of = new Map<number, Shape[]>();
	for (const s of state.shapes) { const has = of.get(s.zIndex); if (has) has.push(s); else of.set(s.zIndex, [s]); }
	const shapesOf = (layer: number) => of.get(layer * -BASE_DEPTH_STEP) ?? [];
	const top = pickLayersAtPoint(seenLayers(state), layer => {
		const { at, k } = pointOnLayer(state, rect, layer, x, y), shapes = shapesOf(layer);
		return shapes.length ? inkDistance(shapes, state, at, k, reach) : null;
	})[0];
	if (top === undefined) return null;
	const { at, k } = pointOnLayer(state, rect, top, x, y);
	return inkOnLayer(shapesOf(top), state, state.layerRenderModes[top] === 'grad' && state.layerGradParams[top]?.gradType === 'fade', at, k, reach);
}
