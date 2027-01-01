import { useEffect, useMemo, useRef, useState } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { BASE_DEPTH_STEP } from '../constants/layers';
import { boxOf, getLayerBoundingBox } from '../components/strata/canvas/transformUtils';
import { layerCanvas } from '../components/strata/viewer/layerCanvas';
import { IMAGE_DECODED_EVENT } from '../utils/imageAssets';
import { sheetRegion, sheetSize } from '../utils/espacioGeometry';
import { layerIndexOf } from '../utils/layerDepth';
import type { Shape } from '../types/strataTypes';

// The pictures of the «Espacio» window: each layer painted alone by the app's own renderer (the route of «Capas (ZIP)»
// and of the diorama viewer, viewer/layerCanvas.ts), small, with the same region for all so the sheets line up.
// A picture is made again only when ITS layer's shapes change (or the region, the theme, a picture that finishes
// decoding): never per frame, never while a stroke is being drawn, and one layer per turn of the event loop. Moving a
// layer in depth changes no picture. Mounted only while the window is open; closing it frees the bitmaps.

export type Box = { x: number; y: number; w: number; h: number };
/** `box`: what it shows. `bare`: there is something drawn and no picture at all: painted without waiting. */
export type Kept = { key: string; shapes: Shape[]; canvas: HTMLCanvasElement | null; box?: Box; bare?: boolean };

const MARGIN = 0.04;
const GRID = 32;        // the region moves in steps: one stroke a little past the edge does not repaint every layer
const PIXELS = 2;       // bitmap pixels per CSS px of a sheet
const DEFAULT_ASPECT = 4 / 3;

const sameShapes = (a: Shape[], b: Shape[]): boolean => a.length === b.length && a.every((s, i) => s === b[i]);
// The same drawing, whatever layer it is on now.
const sameLayer = (a: Shape[], b: Shape[]): boolean => a.length > 0 && a.length === b.length && a.every((s, i) => s.id === b[i].id);

type InkBox = ReturnType<typeof getLayerBoundingBox>;
type Measured = { shapes: Shape[]; box: InkBox };
/** The box of a layer's ink. Measuring it paints the layer and reads back every pixel, and a stroke just drawn can only add to
 *  what there was: then only the stroke is measured. «Bajo la línea» puts it among the rest, and may move a fill under them: with no eraser in
 *  the layer the order makes no difference, and with one, what is painted inside adds nothing wherever it is. Anything else measures it all. */
export function inkBox(was: Measured | undefined, shapes: Shape[]): InkBox {
	if (was?.shapes === shapes) return was.box;
	const before = was?.shapes ?? [], old = new Set(before), added = shapes.filter(s => !old.has(s)), kept = shapes.filter(s => old.has(s));
	const isInPlace = () => kept.every((s, i) => s === before[i]) && (added.every(s => s.isDrawInside) || before.every((s, i) => s === shapes[i]));
	if (!was || !before.length || !added.length || kept.length < before.length || added.some(s => s.isEraser) || (shapes.some(s => s.isEraser) && !isInPlace())) return getLayerBoundingBox(shapes);
	return added.reduce((box: InkBox, s) => {
		const own = s.isDrawInside ? null : getLayerBoundingBox([s]);   // inside what there is, it adds nothing around it
		if (!box || !own) return box ?? own;
		return boxOf(Math.min(box.minX, own.minX), Math.min(box.minY, own.minY), Math.max(box.maxX, own.maxX), Math.max(box.maxY, own.maxY));
	}, was.box);
}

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

/** The new interface's sheets (newui/layers/): other sizes, and in no hurry. Without this, the ones of «Espacio». */
export type ThumbOptions = {
	/** Bitmap px across. */
	width: number;
	/** What each layer shows, from what they all would and its own ink. The same function always. */
	frame?: (whole: Box, ink: Box) => Box;
	/** Where each picture goes when the layers change (newui/layers/carry.ts). Without it, only the ones that change places keep theirs. */
	carry?: (kept: Kept[], was: Shape[][], layers: Shape[][], frames: (Box | null)[], past: Kept[]) => Kept[];
};
/** How long the hand has to have been still before an always-visible picture is painted: whoever is hatching pays nothing for it.
 *  Longer for a layer that takes long. */
const CALM_MS = 700, CALM_PER_COST = 25, CALM_MOST_MS = 4000;

export function useLayerThumbs(options?: ThumbOptions): LayerThumbs {
	const { state, getState } = useStrata();
	const { totalLayers } = state;
	// While the thickness is pulled, or elements are being taken whole, the layers of before: measuring their ink reads back every pixel
	// of it, on every step.
	const restRef = useRef(state.shapes);
	if (!state.isDrawing) restRef.current = state.shapes;
	const shapesShown = state.brushThicknessBeforePreview ?? restRef.current;

	// The shapes of each layer, each list the same array while its layer does not change.
	const layersRef = useRef<Shape[][]>([]);
	const layers = useMemo(() => {
		const next: Shape[][] = Array.from({ length: totalLayers }, () => []);
		for (const s of shapesShown) {
			const i = layerIndexOf(s.zIndex);
			if (i < totalLayers) next[i].push(s);
		}
		const kept = next.map((l, i) => (layersRef.current[i] && sameShapes(layersRef.current[i], l) ? layersRef.current[i] : l));
		layersRef.current = kept;
		return kept;
	}, [shapesShown, totalLayers]);

	// What the sheets show: DRAW's Formato frame when there is one, else all the ink with a margin.
	const drawFormat = state.mode === 'drawing' ? state.format : state.otherFormat;
	const boxesRef = useRef<Measured[]>([]);
	const region = useMemo((): Box | null => {
		if (drawFormat) return sheetRegion(drawFormat.rect);
		let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
		layers.forEach((shapes, i) => {
			const box = inkBox(boxesRef.current[i], shapes);
			boxesRef.current[i] = { shapes, box };
			if (!box) return;
			minX = Math.min(minX, box.minX); minY = Math.min(minY, box.minY);
			maxX = Math.max(maxX, box.maxX); maxY = Math.max(maxY, box.maxY);
		});
		if (minX === Infinity) return null;
		const m = MARGIN * Math.max(maxX - minX, maxY - minY);
		// Everything drawn, on every layer: drawing past the first view is part of the tool, and a sheet is its whole layer.
		const x0 = Math.floor((minX - m) / GRID) * GRID, y0 = Math.floor((minY - m) / GRID) * GRID;
		const x1 = Math.ceil((maxX + m) / GRID) * GRID, y1 = Math.ceil((maxY + m) / GRID) * GRID;
		return sheetRegion({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
	}, [drawFormat, layers]);
	const frame = options?.frame, width = options?.width, carry = options?.carry;
	const frames = useMemo(() => layers.map((shapes, i): Box | null => {
		if (!frame || !region || shapes.length === 0) return region;
		const box = inkBox(boxesRef.current[i], shapes);
		boxesRef.current[i] = { shapes, box };
		return box ? frame(region, { x: box.minX, y: box.minY, w: box.maxX - box.minX, h: box.maxY - box.minY }) : region;
	}), [frame, layers, region]);
	const costRef = useRef(0);

	const [decoded, setDecoded] = useState(0);
	useEffect(() => {
		const onDecoded = () => setDecoded(n => n + 1);
		window.addEventListener(IMAGE_DECODED_EVENT, onDecoded);
		return () => window.removeEventListener(IMAGE_DECODED_EVENT, onDecoded);
	}, []);

	const keptRef = useRef<Kept[]>([]), pastRef = useRef<Kept[]>([]);
	const [, setPainted] = useState(0);

	// Layers that changed places (the arrows of the layer pill, undo) take their pictures with them at once: the window
	// shows the exchange as it happens. Each is painted again in its turn, as any layer whose shapes changed.
	const movedRef = useRef(layers);
	if (movedRef.current !== layers && carry) {
		keptRef.current = carry(keptRef.current, movedRef.current, layers, frames, pastRef.current);
		movedRef.current = layers;
	} else if (movedRef.current !== layers) {
		movedRef.current = layers;
		const kept = keptRef.current;
		const from = layers.map((l, i) => (kept[i] && !sameLayer(kept[i].shapes, l) ? kept.findIndex(k => k && sameLayer(k.shapes, l)) : -1));
		if (from.some(k => k >= 0)) {
			keptRef.current = layers.map((_, i) => (from[i] >= 0 ? kept[from[i]] : from.includes(i) ? { key: '', shapes: [], canvas: null } : kept[i]));
			kept.forEach((k, i) => { if (from[i] >= 0 && !from.includes(i)) release(k); });
		}
	}

	useEffect(() => {
		keptRef.current.splice(layers.length).forEach(release);
		// Nothing drawn (a new file): no picture of what was there before stays.
		if (!region) { keptRef.current.forEach(release); keptRef.current = []; return; }
		// A stroke in progress owns the main thread.
		if (state.isDrawing) return;
		const keyOf = ({ x, y, w, h }: Box) => `${x},${y},${w},${h}|${state.isDarkMode}|${decoded}`;
		const W = width ?? sheetSize(region.w / region.h).w * PIXELS, H = Math.max(1, Math.round(W * region.h / region.w));
		let timer = 0;
		const isBare = () => keptRef.current.some(k => k?.bare), calm = () => Math.min(CALM_MOST_MS, CALM_MS + costRef.current * CALM_PER_COST);
		const next = () => {
			const bare = keptRef.current.findIndex(k => k?.bare);
			const i = bare >= 0 ? bare : layers.findIndex((shapes, n) => {
				const kept = keptRef.current[n];
				return !kept || kept.key !== keyOf(frames[n] ?? region) || kept.shapes !== shapes;
			});
			// Past the last: another layer has just come, with its picture missing, and it is for the next turn of this effect.
			if (i < 0 || i >= layers.length) return;
			const shapes = layers[i], shown = frames[i] ?? region, began = performance.now();
			let canvas: HTMLCanvasElement | null = null;
			if (shapes.length > 0) {
				const s = getState();
				const z = i * -BASE_DEPTH_STEP;
				const shapesByZ = new Map<number, Shape[]>([[z, shapes]]);
				try {
					canvas = layerCanvas({
						// The drawing itself: DRAW's projection, no editing aid, every layer paintable (a hidden one is shown dimmed).
						state: { ...s, mode: 'drawing', drawingZoom: 1, drawingPan: { x: 0, y: 0 }, isAnimationMode: false, hiddenLayers: [], format: null, otherFormat: null },
						shapesByZ, sortedZs: [z],
					}, z, [], { x: shown.x, y: shown.y, w: shown.w }, W, H);
				} catch {
					canvas = null;
				}
			}
			release(keptRef.current[i]);
			costRef.current = performance.now() - began;
			keptRef.current[i] = { key: keyOf(shown), shapes, canvas, box: shown };
			setPainted(n => n + 1);
			timer = window.setTimeout(next, bare >= 0 && !isBare() ? calm() : 0);
		};
		timer = window.setTimeout(next, width && keptRef.current.length && !isBare() ? calm() : 60);
		return () => window.clearTimeout(timer);
	}, [layers, region, frames, width, state.isDrawing, state.isDarkMode, decoded, getState]);

	useEffect(() => () => { for (const ref of [keptRef, pastRef]) { ref.current.forEach(release); ref.current = []; } }, []);

	return {
		aspect: region ? region.w / region.h : DEFAULT_ASPECT,
		thumbs: layers.map((l, i) => (l.length > 0 ? keptRef.current[i]?.canvas ?? null : null)),
		inked: layers.map(l => l.length > 0),
	};
}
