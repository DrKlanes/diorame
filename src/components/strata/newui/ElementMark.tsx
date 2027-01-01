// With the Eraser that takes elements whole, what would fall where the mouse or the Pencil points, before they touch: what is seen of it
// pales, as if it were already going. A picture over the drawing, painted once for each element and no larger than it: the render loop
// knows nothing of it. It looks at most once a frame, with what the gesture itself looks with (canvas/elementsUnder.ts).
import { useEffect, useRef } from 'react';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import type { AppState, Shape } from '../../../types/strataTypes';
import { mirrorOf } from '../../../utils/symmetryAxis';
import { finderOf, reachOf } from '../canvas/elementSweep';
import { twinOf } from '../canvas/elementsUnder';
import { paintLayerInk } from '../canvas/layerInk';
import { getLayerBoundingBox } from '../canvas/transformUtils';
import { useStrata, useStrataLive } from '../StrataContext';
import { paperRect } from './recolor/carry';
import { FLAT, PAPER } from './recolor/inkMap';
import { pointOnLayer } from './recolor/offer';

/** Around its box, for its edge (px). */
const ROOM = 2;

let scratch: CanvasRenderingContext2D | null = null;

/** What is seen of `marked`, among the shapes of its layer, in the colour of the paper and where it is on the screen. */
function paintMark(to: HTMLCanvasElement, state: AppState, rect: DOMRect, shapes: Shape[], marked: Shape[]) {
	// Of each one as if it were alone: one painted inside another is nothing by itself.
	const box = getLayerBoundingBox(marked.map(s => ({ ...s, isDrawInside: false, isDrawBehind: false, group: undefined })), true), { at: corner, k } = pointOnLayer(state, rect, state.currentLayerIndex, rect.left, rect.top);
	scratch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	const g = scratch, ctx = to.getContext('2d');
	if (!box || !g || !ctx) return;
	const near = (v: number, from: number, long: number) => Math.min(long, Math.max(0, Math.round((v - from) * k)));
	const left = near(box.minX - ROOM / k, corner.x, rect.width), top = near(box.minY - ROOM / k, corner.y, rect.height);
	const w = near(box.maxX + ROOM / k, corner.x, rect.width) - left, h = near(box.maxY + ROOM / k, corner.y, rect.height) - top;
	to.width = w; to.height = h;
	if (w < 1 || h < 1) return;
	Object.assign(to.style, { left: `${rect.left + left}px`, top: `${rect.top + top}px`, width: `${w}px`, height: `${h}px` });
	const read = (colorOf: (s: Shape) => string) => {
		// Also clears it, and whatever a painter left set.
		g.canvas.width = w; g.canvas.height = h;
		paintLayerInk(g, shapes.map(s => (s.type === 'image' ? s : { ...s, color: colorOf(s) })), FLAT, corner.x + left / k, corner.y + top / k, k);
		return g.getImageData(0, 0, w, h);
	};
	// White where it is one of them and black where it is another. A picture looks the same with them and without them.
	const without = shapes.some(s => s.type === 'image') ? read(() => '#000000').data : null, image = read(s => (marked.includes(s) ? '#ffffff' : '#000000')), { data } = image;
	for (let i = 0; i < data.length; i += 4) if (data[i + 3]) data[i + 3] = data[i + 3] * Math.max(0, data[i] - (without ? without[i] : 0)) / 255;
	ctx.putImageData(image, 0, 0);
	ctx.globalCompositeOperation = 'source-in';
	ctx.fillStyle = PAPER[state.isDarkMode ? 'dark' : 'light'];
	ctx.fillRect(0, 0, w, h);
}

export function ElementMark() {
	const { state } = useStrataLive(), { getState } = useStrata();
	const ref = useRef<HTMLCanvasElement>(null);
	const { shapes, currentLayerIndex, drawingZoom, drawingPan, isDrawing, isDarkMode, hiddenLayers } = state;

	// For one view of one drawing: when any of it changes, all of it starts again with the next move.
	useEffect(() => {
		const canvas = ref.current!;
		let finder: ReturnType<typeof finderOf> | null = null, shown: Shape | null = null, frame = 0, x = 0, y = 0, by = 'mouse';
		const show = (shape: Shape | null) => {
			if (shape === shown) return;
			shown = shape;
			canvas.width = canvas.height = 0;
			const rect = paperRect(), now = getState();
			if (!shape || !rect || !finder) return;
			const mirror = mirrorOf(now), twin = mirror && twinOf(shape, finder.shapes, mirror);
			paintMark(canvas, now, rect, finder.shapes, twin ? [shape, twin] : [shape]);
		};
		const look = () => {
			frame = 0;
			const rect = paperRect(), now = getState();
			if (!rect) return;
			finder ??= finderOf(now, now.currentLayerIndex * -BASE_DEPTH_STEP);
			const { at } = pointOnLayer(now, rect, now.currentLayerIndex, x, y);
			show(finder.under(at, at, reachOf(by))[0] ?? null);
		};
		const away = () => { cancelAnimationFrame(frame); frame = 0; show(null); };
		const move = (e: PointerEvent) => {
			const isOnPaper = e.target instanceof HTMLCanvasElement && e.target.matches('[data-drawing-canvas]');
			// With Alt it is the eyedropper, and with a button down, the gesture.
			if (e.pointerType === 'touch' || e.buttons || e.altKey || !isOnPaper || getState().isDrawing || getState().hiddenLayers.includes(getState().currentLayerIndex)) { if (e.pointerType !== 'touch') away(); return; }
			({ clientX: x, clientY: y, pointerType: by } = e);
			frame ||= requestAnimationFrame(look);
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerdown', away);
		document.addEventListener('pointerleave', away);
		return () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerdown', away);
			document.removeEventListener('pointerleave', away);
			away();
		};
	}, [getState, shapes, currentLayerIndex, drawingZoom, drawingPan, isDrawing, isDarkMode, hiddenLayers]);

	return <canvas ref={ref} width={0} height={0} className="nu-going" aria-hidden="true" />;
}
