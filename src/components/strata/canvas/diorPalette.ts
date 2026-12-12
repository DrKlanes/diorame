// paletteOf (v3.26.109): the colours of a .dior's shapes, exported by dior-render.js for the Super Riso Lab (REFERENCE.md §8).
// The Lab used to guess them from renderDior's pixels: ~4 ΔE00 darker (antialiased against the black line), a grey the ink
// texture invents, and a different answer on every opening (the texture is Math.random). Here the answer is the shapes'
// own colours, with the area each one is SEEN to cover in the frame.
//
// How: the visible layers are painted by the app's own painters (renderPathShape, renderTextShape, paintShapeRun: erasers,
// draw inside / behind and isolated groups exactly as DRAW paints them), but each colour as an opaque ID colour, flat,
// with no ink texture, into a buffer whose long side is RES px. A pixel counts for the colour whose ID it holds exactly;
// a transparent one is paper; the rest (antialiased edges, where two IDs mix) is left out of the count. No Math.random:
// the same project gives the same list on every call and opening.
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { GRADIENT_DEFAULTS } from '../../../constants/palette';
import { getVibrantVariant } from '../../../utils/colorUtils';
import { createProjectInto, createTransformPoint } from './transformPoint';
import { renderPathShape, type PathShapeParams } from './renderPathShape';
import { renderTextShape } from './renderTextShape';
import { renderImageShape } from './renderImageShape';
import { decodeImages } from '../../../utils/imageAssets';
import { paintShapeRun } from './renderShapeRun';
import { drawBackground } from './drawBackground';
import { byZ, frame, loadPaper, stateOf, type DiorProject, type DiorView } from './diorRender';
import type { Shape } from '../../../types/strataTypes';

export type PaletteEntry = {
	/** '#rrggbb': the shape colour as stored and drawn (palette swaps rewrite it), or the paper's mean colour. */
	hex: string;
	/** Share of the counted pixels of the frame (0–1); the entries add up to 1. */
	area: number;
	/** 'paper' = the background (at most one entry, absent when ink covers the whole view), never an ink. */
	role: 'ink' | 'paper';
	/** Indices of the visible layers holding shapes of this colour. Empty for the paper. */
	layers: number[];
	/** Present when a layer in gradient mode holds this colour: the extremes the first such layer draws around `hex`. */
	gradient?: { type: 'solid'; light: string; dark: string } | { type: 'fade'; endAlpha: number };
};

const RES = 1024;    // long side of the ID buffer
const PAPER_RES = 128;

let probe: CanvasRenderingContext2D | null = null;
// Any CSS colour → '#rrggbb' (its alpha dropped: Diorame's colours are opaque palette hexes).
function toHex(c: string): string {
	probe ??= document.createElement('canvas').getContext('2d')!;
	probe.fillStyle = '#000000';
	probe.fillStyle = c;
	const v = String(probe.fillStyle);
	if (v.startsWith('#')) return v.toLowerCase();
	const m = v.match(/[\d.]+/g) ?? ['0', '0', '0'];
	return '#' + m.slice(0, 3).map(n => Math.round(+n).toString(16).padStart(2, '0')).join('');
}

// ID i → a unique opaque colour (4093 is odd, so i·4093 mod 2^24 is a bijection).
const idOf = (i: number) => ((i + 1) * 4093) % 0x1000000;
const idCss = (v: number) => '#' + v.toString(16).padStart(6, '0');

/**
 * The distinct colours of the visible shapes, with the area each covers in `view` (frameOf coordinates; null or absent =
 * the whole frame), sorted by area, the paper among them as role 'paper'. Deterministic. Throws Error('vacío') like frameOf.
 */
export async function paletteOf(project: DiorProject, { view }: { view?: DiorView | null } = {}): Promise<PaletteEntry[]> {
	const state = stateOf(project);
	const f = frame(project);
	const v = view ?? { x: 0, y: 0, w: f.width, h: f.height };
	if (!(v.w > 0 && v.h > 0)) throw new Error('encuadre no válido');
	const S = RES / Math.max(v.w, v.h);
	const W = Math.max(1, Math.round(v.w * S)), H = Math.max(1, Math.round(v.h * S));

	// What renderDior paints: the layers not hidden, and in animation mode only the current frame and the pinned layers.
	const shapesByZ = byZ(state.shapes);
	const frameZ = state.currentLayerIndex * -BASE_DEPTH_STEP;
	const pinned = new Set(state.locked3DLayers.map(i => i * -BASE_DEPTH_STEP));
	const zs = [...shapesByZ.keys()].sort((a, b) => b - a).filter(z =>
		!state.hiddenLayers.includes(Math.round(Math.abs(z / BASE_DEPTH_STEP)))
		&& (!state.isAnimationMode || z === frameZ || pinned.has(z)));

	await decodeImages(state.images);
	const colours: string[] = [];
	const imageInks = new Map<number, [string, number][]>();
	let silhouette: CanvasRenderingContext2D | null = null;
	const indexOf = new Map<string, number>();
	const idCssOf = (c: string) => {
		const hex = toHex(c);
		let i = indexOf.get(hex);
		if (i === undefined) { i = colours.length; colours.push(hex); indexOf.set(hex, i); }
		return idCss(idOf(i));
	};

	const out = document.createElement('canvas');
	out.width = W; out.height = H;
	const outCtx = out.getContext('2d', { willReadFrequently: true })!;
	const layer = document.createElement('canvas');
	layer.width = W; layer.height = H;
	const layerCtx = layer.getContext('2d')!;
	const params: PathShapeParams = { isPixelArt: false, pSize: S, S, viewZoom: S, pixelArtSize: 4, layerRenderModes: {}, layerGradParams: {} };
	const frameProjection = {
		isCinematic: false, camera: { x: 0, y: 0, z: 0 }, viewZoom: S,
		viewPan: { x: -S * (f.x0 + v.x), y: -S * (f.y0 + v.y) }, centerXScreen: 0, centerYScreen: 0,
		distortCenterX: 1, distortCenterY: 1, camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0,
		isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: state.cinematicType, shake: { x: 0, y: 0 }, flatDistort: null,
	};
	const colourLayers: Set<number>[] = [];
	const gradLayerOf: (number | undefined)[] = [];
	for (const z of zs) {
		const li = Math.round(Math.abs(z / BASE_DEPTH_STEP));
		const lp = { z, isLocked3D: false, camX: 0, camY: 0, layerScale: 1, layerOpacity: 1 };
		const projectInto = createProjectInto(lp, frameProjection);
		const transformPoint = createTransformPoint(lp, frameProjection);
		layerCtx.setTransform(1, 0, 0, 1, 0, 0);
		layerCtx.globalAlpha = 1;
		layerCtx.globalCompositeOperation = 'source-over';
		layerCtx.clearRect(0, 0, W, H);
		const isGrad = state.layerRenderModes[li] === 'grad';
		paintShapeRun(layerCtx, shapesByZ.get(z)!, (ctx, shape) => {
			if (shape.points.length === 0) return;
			// An imported picture (v3.30.0): its silhouette under an ID of its own, split later among its colours.
			if (shape.type === 'image' && shape.image) {
				const i = colours.length;
				colours.push('');
				imageInks.set(i, shape.image.inks);
				(colourLayers[i] ??= new Set()).add(li);
				const sil = (silhouette ??= document.createElement('canvas').getContext('2d')!);
				if (sil.canvas.width !== W || sil.canvas.height !== H) { sil.canvas.width = W; sil.canvas.height = H; } else sil.clearRect(0, 0, W, H);
				const flat = { ...shape, isDrawInside: false, isDrawBehind: false };
				if (!renderImageShape(sil, flat, shape.points.map(p => transformPoint(p.x, p.y)), state.images)) return;
				sil.globalCompositeOperation = 'source-in';
				sil.fillStyle = idCss(idOf(i));
				sil.fillRect(0, 0, W, H);
				sil.globalCompositeOperation = 'source-over';
				ctx.save();
				ctx.globalCompositeOperation = shape.isDrawBehind ? 'destination-over' : shape.isDrawInside ? 'source-atop' : 'source-over';
				ctx.drawImage(sil.canvas, 0, 0);
				ctx.restore();
				return;
			}
			const painted: Shape = shape.isEraser ? shape : { ...shape, color: idCssOf(shape.color) };
			if (!shape.isEraser) {
				const i = indexOf.get(toHex(shape.color))!;
				(colourLayers[i] ??= new Set()).add(li);
				if (isGrad) gradLayerOf[i] ??= li;
			}
			if (shape.type === 'text') {
				if (shape.text) renderTextShape(ctx, painted, shape.points[0], transformPoint, 0, 0, { layerRenderModes: {}, layerGradParams: {} });
				return;
			}
			renderPathShape(ctx, painted, shape.points, projectInto, transformPoint, 0, 0, params);
		});
		outCtx.globalCompositeOperation = 'source-over';
		outCtx.drawImage(layer, 0, 0);
	}

	const counts = new Float64Array(colours.length);
	const decode = new Map<number, number>();
	for (let i = 0; i < colours.length; i++) decode.set(idOf(i), i);
	let paperPx = 0;
	const d = outCtx.getImageData(0, 0, W, H).data;
	for (let p = 0; p < d.length; p += 4) {
		const a = d[p + 3];
		if (a === 0) { paperPx++; continue; }
		if (a !== 255) continue;
		const i = decode.get((d[p] << 16) | (d[p + 1] << 8) | d[p + 2]);
		if (i !== undefined) counts[i]++;
	}
	out.width = out.height = layer.width = layer.height = 0;
	const silCanvas = (silhouette as CanvasRenderingContext2D | null)?.canvas;
	if (silCanvas) silCanvas.width = silCanvas.height = 0;
	// Each picture's pixels go to its colours by their share; a colour a stroke also uses adds up with it.
	const px: number[] = Array.from(counts);
	for (const [i, inks] of imageInks) {
		const c = px[i];
		px[i] = 0;
		for (const [hex, share] of inks) {
			idCssOf(hex);
			const j = indexOf.get(toHex(hex))!;
			px[j] = (px[j] ?? 0) + c * share;
			const ls = (colourLayers[j] ??= new Set());
			colourLayers[i]?.forEach(l => ls.add(l));
		}
	}

	// The paper as renderDior draws it (base colour + texture, dark mode included), averaged over the frame's aspect.
	const paperImg = await loadPaper();
	const pc = document.createElement('canvas');
	const ps = PAPER_RES / Math.max(W, H);
	pc.width = Math.max(1, Math.round(W * ps)); pc.height = Math.max(1, Math.round(H * ps));
	const pctx = pc.getContext('2d', { willReadFrequently: true })!;
	drawBackground(pctx, pc.width, pc.height, state.isDarkMode, false, paperImg);
	const pd = pctx.getImageData(0, 0, pc.width, pc.height).data;
	const sum = [0, 0, 0];
	for (let p = 0; p < pd.length; p += 4) { sum[0] += pd[p]; sum[1] += pd[p + 1]; sum[2] += pd[p + 2]; }
	const n = pd.length / 4;
	const paperHex = '#' + sum.map(s => Math.round(s / n).toString(16).padStart(2, '0')).join('');

	const total = paperPx + px.reduce((a, b) => a + (b ?? 0), 0);
	if (total === 0) throw new Error('vacío');
	const entries: PaletteEntry[] = [];
	colours.forEach((hex, i) => {
		if (!px[i]) return;
		const e: PaletteEntry = { hex, area: px[i] / total, role: 'ink', layers: [...colourLayers[i]].sort((a, b) => a - b) };
		const gl = gradLayerOf[i];
		if (gl !== undefined) {
			const g = state.layerGradParams[gl] ?? GRADIENT_DEFAULTS;
			e.gradient = g.gradType === 'fade'
				? { type: 'fade', endAlpha: Math.round(Math.max(0, 1 - (0.2 + g.intensity * 0.8)) * 1000) / 1000 }
				: { type: 'solid', light: toHex(getVibrantVariant(hex, g.intensity, 'light')), dark: toHex(getVibrantVariant(hex, g.intensity, 'dark')) };
		}
		entries.push(e);
	});
	if (paperPx > 0) entries.push({ hex: paperHex, area: paperPx / total, role: 'paper', layers: [] });
	return entries.sort((a, b) => b.area - a.area || (a.hex < b.hex ? -1 : a.hex > b.hex ? 1 : 0));
}
