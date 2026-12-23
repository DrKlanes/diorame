import { useEffect, useMemo, useRef, useState } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { BASE_DEPTH_STEP } from '../constants/layers';
import { getLayerBoundingBox } from '../components/strata/canvas/transformUtils';
import { layerCanvas } from '../components/strata/viewer/layerCanvas';
import { IMAGE_DECODED_EVENT } from '../utils/imageAssets';
import { sheetRegion, sheetSize } from '../utils/espacioGeometry';
import type { Shape } from '../types/strataTypes';

// The pictures of the «Espacio» window: each layer painted alone by the app's own renderer (the route of «Capas (ZIP)»
// and of the diorama viewer, viewer/layerCanvas.ts), small, with the same region for all so the sheets line up.
// A picture is made again only when ITS layer's shapes change (or the region, the theme, a picture that finishes
// decoding): never per frame, never while a stroke is being drawn, and one layer per turn of the event loop. Moving a
// layer in depth changes no picture. Mounted only while the window is open; closing it frees the bitmaps.

type Box = { x: number; y: number; w: number; h: number };
type Kept = { key: string; shapes: Shape[]; canvas: HTMLCanvasElement | null };

const MARGIN = 0.04;
const GRID = 32;        // the region moves in steps: one stroke a little past the edge does not repaint every layer
const PIXELS = 2;       // bitmap pixels per CSS px of a sheet
const DEFAULT_ASPECT = 4 / 3;
const MIN_SEEN = 64;     // drawing units of ink the screen's own view must hold to be the region

const sameShapes = (a: Shape[], b: Shape[]): boolean => a.length === b.length && a.every((s, i) => s === b[i]);

const release = (kept: Kept | undefined): void => {
	if (kept?.canvas) kept.canvas.width = kept.canvas.height = 0;
};

export type LayerThumbs = {
	/** width / height of every sheet. */
	aspect: number;
	/** One per layer; null: nothing painted yet, or a layer without shapes. */
	thumbs: (HTMLCanvasElement | null)[];
	/** Whether each layer has shapes. */
	inked: boolean[];
};

export function useLayerThumbs(): LayerThumbs {
	const { state } = useStrata();
	const { totalLayers } = state;

	// The shapes of each layer, each list the same array while its layer does not change.
	const layersRef = useRef<Shape[][]>([]);
	const layers = useMemo(() => {
		const next: Shape[][] = Array.from({ length: totalLayers }, () => []);
		for (const s of state.shapes) {
			const i = Math.round(Math.abs(s.zIndex / BASE_DEPTH_STEP));
			if (i < totalLayers) next[i].push(s);
		}
		const kept = next.map((l, i) => (layersRef.current[i] && sameShapes(layersRef.current[i], l) ? layersRef.current[i] : l));
		layersRef.current = kept;
		return kept;
	}, [state.shapes, totalLayers]);

	// What the sheets show: DRAW's Formato frame when there is one, else the ink with a margin, inside DRAW's own view.
	const drawFormat = state.mode === 'drawing' ? state.format : state.otherFormat;
	const viewW = Math.round(state.viewportSize.w / GRID) * GRID, viewH = Math.round(state.viewportSize.h / GRID) * GRID;
	const boxesRef = useRef<{ shapes: Shape[]; box: ReturnType<typeof getLayerBoundingBox> }[]>([]);
	const region = useMemo((): Box | null => {
		if (drawFormat) return sheetRegion(drawFormat.rect);
		let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
		layers.forEach((shapes, i) => {
			const hit = boxesRef.current[i];
			const box = hit && hit.shapes === shapes ? hit.box : getLayerBoundingBox(shapes);
			boxesRef.current[i] = { shapes, box };
			if (!box) return;
			minX = Math.min(minX, box.minX); minY = Math.min(minY, box.minY);
			maxX = Math.max(maxX, box.maxX); maxY = Math.max(maxY, box.maxY);
		});
		if (minX === Infinity) return null;
		const m = MARGIN * Math.max(maxX - minX, maxY - minY);
		let x0 = Math.floor((minX - m) / GRID) * GRID, y0 = Math.floor((minY - m) / GRID) * GRID;
		let x1 = Math.ceil((maxX + m) / GRID) * GRID, y1 = Math.ceil((maxY + m) / GRID) * GRID;
		// A drawing that runs far past the screen (room for CINEMA's camera) would leave every layer tiny on its sheet:
		// no further than what DRAW shows at zoom 1, centred, unless that leaves next to nothing.
		if (viewW > 0 && viewH > 0) {
			const cx0 = Math.max(x0, -viewW / 2), cy0 = Math.max(y0, -viewH / 2);
			const cx1 = Math.min(x1, viewW / 2), cy1 = Math.min(y1, viewH / 2);
			if (cx1 - cx0 >= MIN_SEEN && cy1 - cy0 >= MIN_SEEN) { x0 = cx0; y0 = cy0; x1 = cx1; y1 = cy1; }
		}
		return sheetRegion({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
	}, [drawFormat, layers, viewW, viewH]);
	const regionKey = region ? `${region.x},${region.y},${region.w},${region.h}` : '';

	const [decoded, setDecoded] = useState(0);
	useEffect(() => {
		const onDecoded = () => setDecoded(n => n + 1);
		window.addEventListener(IMAGE_DECODED_EVENT, onDecoded);
		return () => window.removeEventListener(IMAGE_DECODED_EVENT, onDecoded);
	}, []);

	const keptRef = useRef<Kept[]>([]);
	const [, setPainted] = useState(0);
	const stateRef = useRef(state);
	stateRef.current = state;

	useEffect(() => {
		keptRef.current.splice(layers.length).forEach(release);
		// Nothing drawn (a new file): no picture of what was there before stays.
		if (!region) { keptRef.current.forEach(release); keptRef.current = []; return; }
		// A stroke in progress owns the main thread.
		if (state.isDrawing) return;
		const key = `${regionKey}|${state.isDarkMode}|${decoded}`;
		const size = sheetSize(region.w / region.h);
		const W = size.w * PIXELS, H = Math.max(1, Math.round(W * region.h / region.w));
		let timer = 0;
		const next = () => {
			const i = layers.findIndex((shapes, n) => {
				const kept = keptRef.current[n];
				return !kept || kept.key !== key || kept.shapes !== shapes;
			});
			if (i < 0) return;
			const shapes = layers[i];
			let canvas: HTMLCanvasElement | null = null;
			if (shapes.length > 0) {
				const s = stateRef.current;
				const z = i * -BASE_DEPTH_STEP;
				const shapesByZ = new Map<number, Shape[]>([[z, shapes]]);
				try {
					canvas = layerCanvas({
						// The drawing itself: DRAW's projection, no editing aid, every layer paintable (a hidden one is shown dimmed).
						state: { ...s, mode: 'drawing', drawingZoom: 1, drawingPan: { x: 0, y: 0 }, isAnimationMode: false, hiddenLayers: [], format: null, otherFormat: null },
						shapesByZ, sortedZs: [z],
					}, z, [], { x: region.x, y: region.y, w: region.w }, W, H);
				} catch {
					canvas = null;
				}
			}
			release(keptRef.current[i]);
			keptRef.current[i] = { key, shapes, canvas };
			setPainted(n => n + 1);
			timer = window.setTimeout(next, 0);
		};
		timer = window.setTimeout(next, 60);
		return () => window.clearTimeout(timer);
	}, [layers, region, regionKey, state.isDrawing, state.isDarkMode, decoded]);

	useEffect(() => () => { keptRef.current.forEach(release); keptRef.current = []; }, []);

	return {
		aspect: region ? region.w / region.h : DEFAULT_ASPECT,
		thumbs: layers.map((l, i) => (l.length > 0 ? keptRef.current[i]?.canvas ?? null : null)),
		inked: layers.map(l => l.length > 0),
	};
}
