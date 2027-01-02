// Which colour of the active layer is under a point of the screen, and a picture of all that is of that colour, as it would be in
// another. Both painted by the painters of the render, on canvases of their own (canvas/layerInk.ts): what an eraser took is not
// there, and what is on top is what counts. Nothing of this runs unless a colour is being carried, and each thing is painted once:
// moving only looks it up.
import { BASE_DEPTH_STEP } from '../../../../constants/layers';
import { isSeenInDraw } from '../../../../state/soloLayer';
import type { AppState, Shape } from '../../../../types/strataTypes';
import { inkOf, withInk } from '../../../../utils/sameInk';
import { scenePlaneScale } from '../../../../utils/scenePlane';
import { paintLayerInk, type InkLook } from '../../canvas/layerInk';

export const FLAT: InkLook = { layerRenderModes: {}, layerGradParams: {} };
/** Alpha (of 255) from which a pixel is something one can point at, as in layerInk.ts, and how far a tint may come out of itself. */
export const SEEN = 32, SAME = 3;
/** The line around what would change, in the two inks of the interface, so that one of them is seen on anything (px), and the paper. */
const INK = '#1b1b1a', BODY = '#f7f5f0', LINES: [px: number, color: string][] = [[3.5, BODY], [2, INK]];
export const PAPER = { light: '#f0f0f0', dark: '#1e1e1e' };

export const hex = (rgb: number[]) => `#${rgb.map(v => v.toString(16).padStart(2, '0')).join('')}`;
/** A colour for each ink that is like no other: what is read back says which ink it was, whatever they look like. `turn`: another set. */
export const tint = (i: number, turn: number) => { const n = i + turn * 777; return [n * 97 + 31 + (n >> 8) * 13, n * 57 + 101 + (n >> 8) * 71, n * 173 + 67 + (n >> 8) * 139].map(v => v & 255); };
const layerShapes = (state: AppState, layer: number) => state.shapes.filter(s => s.zIndex === layer * -BASE_DEPTH_STEP);
const isPicture = (s: Shape) => s.type === 'image';

export type InkMap = ReturnType<typeof makeInkMap>;

/** A layer, the active one, as it is now on the screen. One px per CSS px, as the light of a layer (viewport/LayerFlash.tsx). */
export function makeInkMap(state: AppState, rect: DOMRect, layer = state.currentLayerIndex) {
	const zoom = state.drawingZoom, scale = zoom * scenePlaneScale(state, layer * -BASE_DEPTH_STEP), w = Math.round(rect.width), h = Math.round(rect.height);
	const shapes = state.hiddenLayers.includes(layer) ? [] : layerShapes(state, layer), hasPicture = shapes.some(isPicture);
	const inks = [...new Set(shapes.map(inkOf))].filter(ink => ink !== null), index = new Map(inks.map((ink, i) => [ink, i]));
	const isGraded = state.layerRenderModes[layer] === 'grad', fades = isGraded && state.layerGradParams[layer]?.gradType === 'fade';

	const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { willReadFrequently: true });
	/** Setting its size also clears it, and whatever a painter left set. */
	const clean = () => { canvas.width = w; canvas.height = h; };
	const paint = (of: Shape[], look: InkLook, k = scale) => {
		clean();
		paintLayerInk(g!, of, look, -(w / 2 + state.drawingPan.x) / k, -(h / 2 + state.drawingPan.y) / k, k);
	};
	const inColors = (color: (ink: string) => string) => shapes.map(s => { const ink = inkOf(s); return ink === null ? s : { ...s, color: color(ink) }; });
	const read = () => g!.getImageData(0, 0, w, h);
	const tinted = (turn: number) => {
		const tints = inks.map((_, i) => tint(i, turn));
		paint(inColors(ink => hex(tints[index.get(ink)!])), FLAT);
		const { data } = read();
		return (at: number) => (data[at + 3] < SEEN ? -1 : tints.findIndex(t => t.every((v, k) => Math.abs(v - data[at + k]) <= SAME)));
	};

	const works = !!g && inks.length > 0 && w > 0 && h > 0;
	/** Read once, when somebody first points at it. */
	let looked: { one: ReturnType<typeof tinted>; two: ReturnType<typeof tinted>; seen: Uint8ClampedArray | null } | null = null;
	const look = () => {
		if (looked) return looked;
		const one = tinted(0);
		// A pixel of a picture may happen to be like a tint, but not like two.
		const two = hasPicture ? tinted(1) : one;
		if (fades) paint(shapes, state);
		return (looked = { one, two, seen: fades ? read().data : null });
	};

	/** What the layers on top have. Asked for once there is something to compare. In animation there is one frame on screen. */
	let covered: Uint8ClampedArray | null = null;
	const isCovered = (at: number) => {
		if (!covered) {
			const all = document.createElement('canvas');
			all.width = w; all.height = h;
			const a = all.getContext('2d', { willReadFrequently: true })!;
			for (let i = layer + 1; i < state.totalLayers && !state.isAnimationMode; i++) {
				if (!isSeenInDraw(state, i)) continue;
				paint(layerShapes(state, i), state, zoom * scenePlaneScale(state, i * -BASE_DEPTH_STEP));
				a.drawImage(canvas, 0, 0);
			}
			covered = a.getImageData(0, 0, w, h).data;
			all.width = all.height = 0;
		}
		return covered[at + 3] >= SEEN;
	};

	return {
		isOf: (s: AppState) => s.shapes === state.shapes && s.currentLayerIndex === layer && s.drawingZoom === zoom && s.drawingPan === state.drawingPan && s.hiddenLayers === state.hiddenLayers && s.isLayerSolo === state.isLayerSolo,

		/** The colour, or null: nothing there, a picture, another layer on top, or the layer is hidden. `reach`: how far (px) from the ink
		 *  one may point and still mean it. */
		inkAt(clientX: number, clientY: number, reach: number): string | null {
			const cx = Math.floor(clientX - rect.left), cy = Math.floor(clientY - rect.top);
			if (!works || cx < 0 || cy < 0 || cx >= w || cy >= h) return null;
			const { one, two, seen } = look();
			let found = -1, nearest = Infinity;
			const r = Math.ceil(reach);
			for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) {
				const far = Math.hypot(x - cx, y - cy);
				if (far >= nearest || far > reach) continue;
				const at = (y * w + x) * 4, i = one(at);
				if (i >= 0 && two(at) === i && (!seen || seen[at + 3] >= SEEN)) { found = i; nearest = far; }
			}
			return found < 0 || isCovered((cy * w + cx) * 4) ? null : inks[found];
		},

		/** Everything in the layer that is `from`, painted on `to` as it would be in `color`, with a line around it. */
		paintChange(to: HTMLCanvasElement, from: string, color: string) {
			const ctx = to.getContext('2d');
			if (!g || !ctx) return;
			Object.assign(to.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${w}px`, height: `${h}px` });
			to.width = w; to.height = h;

			// Its place: white where it is that ink, black where it is another. A picture looks the same with it and without it.
			let without: Uint8ClampedArray | null = null;
			if (hasPicture) { paint(inColors(() => '#000000'), FLAT); without = read().data; }
			paint(inColors(ink => (ink === from ? '#ffffff' : '#000000')), FLAT);
			const image = read(), { data } = image;
			for (let i = 0; i < data.length; i += 4) if (data[i + 3]) data[i + 3] = data[i + 3] * Math.max(0, data[i] - (without ? without[i] : 0)) / 255;
			const mask = document.createElement('canvas');
			mask.width = w; mask.height = h;
			const m = mask.getContext('2d')!;
			m.putImageData(image, 0, 0);
			m.globalCompositeOperation = 'source-in';
			const inOne = (fill: string) => { m.fillStyle = fill; m.fillRect(0, 0, w, h); };

			for (const [px, line] of LINES) {
				inOne(line);
				for (let i = 0; i < 12; i++) ctx.drawImage(mask, Math.cos(i * Math.PI / 6) * px, Math.sin(i * Math.PI / 6) * px);
			}
			// On paper: what is there now would show through a fade.
			inOne(isGraded ? PAPER[state.isDarkMode ? 'dark' : 'light'] : color);
			ctx.drawImage(mask, 0, 0);
			if (isGraded) {
				paint(withInk(shapes, layer, from, color), state);
				g.setTransform(1, 0, 0, 1, 0, 0);
				g.globalAlpha = 1;
				g.globalCompositeOperation = 'destination-in';
				g.drawImage(mask, 0, 0);
				ctx.drawImage(canvas, 0, 0);
			}
			mask.width = mask.height = 0;
		},

		/** Given back at once: iPadOS counts canvases until it collects them. */
		release: () => { canvas.width = canvas.height = 0; covered = looked = null; },
	};
}
