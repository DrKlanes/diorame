// What copying leaves in the clipboard for other apps, and what Diorame remembers of it. What each app takes was measured with
// tools/clipboard-check (docs/copiar-pegar.md).
import { toast } from 'sonner';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { GRADIENT_DEFAULTS } from '../../../constants/palette';
import { startCanvasWait } from '../../../utils/canvasWait';
import { copyUnderWay, setCopyUnderWay } from '../../../utils/clipboardReady';
import { maxExportArea } from '../../../utils/formatExport';
import { decodeImages } from '../../../utils/imageAssets';
import type { Importing } from '../../../utils/importSpot';
import { resolveLayerBrush } from '../../../utils/layerBrush';
import { picturesOf, pictureMark, rememberCopied, type Copied, type PictureMark } from '../../../utils/layerClipboard';
import { layerIndexOf, positionOf } from '../../../utils/layerDepth';
import { scenePlaneScale } from '../../../utils/scenePlane';
import { renderRectSnapshot } from './formatSnapshot';
import { renderInputs } from './projectThumbnail';
import { buildSvg, type PlaneScale, type SvgDocument } from './svgDocument';
import { gradientsOf, type GradientOf } from './svgPaint';
import { getLayerBoundingBox } from './transformUtils';
import type { AppState, ImageAsset, Shape } from '../../../types/strataTypes';

/** Nothing of what was to be copied is left to see. */
class NothingToCopyError extends Error {}

const SVG = 'image/svg+xml';
/** One notice, however many times it is copied. */
const COPY_TOAST = 'layer-copied';

/**
 * Must be called within the key press: the browser only lets a page write then, and so it is handed promises.
 * If `made` fails, the clipboard stays as it was.
 */
async function write<T>(made: Promise<T>, as: Record<string, (value: T) => Blob>): Promise<T> {
	const item = Object.fromEntries(Object.entries(as).map(([type, blobOf]) => [type, made.then(blobOf)]));
	return (await Promise.all([made, navigator.clipboard.write([new ClipboardItem(item)])]))[0];
}

/** As an SVG: as text, which is where Illustrator and Figma read it, and as an image where the browser takes one. */
function copyAsVector(shapes: Shape[], scaleOf: PlaneScale, gradientOf: GradientOf): Promise<SvgDocument> {
	const made = buildSvg(shapes, scaleOf, gradientOf).then(doc => {
		if (!doc.layers.length) throw new NothingToCopyError();
		return doc;
	});
	const as = (type: string) => (doc: SvgDocument) => new Blob([doc.svg], { type });
	return write(made, { 'text/plain': as('text/plain'), ...(ClipboardItem.supports?.(SVG) ? { [SVG]: as(SVG) } : {}) });
}

/** Long side of the copied picture at most, and how much larger than on the drawing at least, so its lines stay sharp. */
const IMAGE_LONG_SIDE = 3000;
const IMAGE_SCALE = 2;
/** Room around the ink, in units of the drawing: its box is measured to the pixel. */
const MARGIN = 2;

/** Pixels of a picture per unit of the drawing: copied at that size, a photo keeps its detail. */
function density(shape: Shape, asset: ImageAsset | undefined): number {
	const [a, b] = shape.points;
	return asset ? asset.w / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) : 0;
}

/** Shapes by layer, back to front. */
function byDepth(shapes: readonly Shape[]): Map<number, Shape[]> {
	const out = new Map<number, Shape[]>([...new Set(shapes.map(s => s.zIndex))].sort((a, b) => b - a).map(z => [z, []]));
	for (const s of shapes) out.get(s.zIndex)!.push(s);
	return out;
}

/** The ink of several layers seen together, and which of them have any. Their pictures must be decoded. */
function inkOf(shapes: readonly Shape[], scaleOf: PlaneScale): { x: number; y: number; w: number; h: number; layers: number[] } | null {
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	const layers: number[] = [];
	for (const [z, own] of byDepth(shapes)) {
		const box = getLayerBoundingBox(own), k = scaleOf(z);
		if (!box) continue;
		layers.push(layerIndexOf(z));
		minX = Math.min(minX, box.minX * k); minY = Math.min(minY, box.minY * k);
		maxX = Math.max(maxX, box.maxX * k); maxY = Math.max(maxY, box.maxY * k);
	}
	return layers.length ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY, layers } : null;
}

type CopiedPicture = { blob: Blob; mark: PictureMark; layers: number[] };

async function pictureOf(shapes: Shape[]): Promise<CopiedPicture> {
	const inputs = renderInputs();
	if (!inputs) throw new Error('no canvas to copy from');
	const active = inputs.state.currentLayerIndex, camera = { x: 0, y: 0, z: active * -BASE_DEPTH_STEP, rotation: 0 };
	const state: AppState = { ...inputs.state, mode: 'drawing', hiddenLayers: [], isAnimationMode: false, camera };
	const seenAt = (z: number) => scenePlaneScale(state, z);
	const images = picturesOf(shapes, state.images);
	await decodeImages(images);
	const ink = inkOf(shapes, seenAt);
	if (!ink) throw new NothingToCopyError();
	const rect = { x: ink.x - MARGIN, y: ink.y - MARGIN, w: ink.w + 2 * MARGIN, h: ink.h + 2 * MARGIN };
	const scale = Math.min(
		Math.max(IMAGE_SCALE, ...shapes.map(s => (s.image ? density(s, images[s.image.id]) / seenAt(s.zIndex) : 0))),
		IMAGE_LONG_SIDE / Math.max(rect.w, rect.h),
		Math.sqrt(maxExportArea() / (rect.w * rect.h)),
	);
	const shapesByZ = byDepth(shapes);
	const canvas = renderRectSnapshot({ ...inputs, state, shapesByZ, sortedZs: [...shapesByZ.keys()], camera },
		rect, Math.max(1, Math.round(rect.w * scale)), Math.max(1, Math.round(rect.h * scale)), 'transparent');
	const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
	if (!blob) throw new Error('the picture of the layer could not be written');
	return { blob, mark: pictureMark(canvas, canvas.width, canvas.height), layers: ink.layers };
}

/**
 * Ctrl/Cmd+C: what the frame of the Move tool holds. That is the active layer or, with «Todas las capas» on, every visible
 * one, in one SVG with a group each, where DRAW shows them. With imported pictures among them they go out as one picture with
 * transparency, as they are seen, and the notice says so. Diorame remembers them whole, to paste them as they were.
 */
export function copyLayers({ getState, t }: Pick<Importing, 'getState' | 't'>): void {
	if (copyUnderWay()) return;
	const s = getState(), all = s.moveAllLayers, hidden = (x: Shape) => s.hiddenLayers.includes(layerIndexOf(x.zIndex));
	const shapes = s.shapes.filter(x => (all ? !hidden(x) : x.zIndex === s.currentLayerIndex * -BASE_DEPTH_STEP));
	const nothing = () => toast(t('toast.copy.emptyTitle'), { id: COPY_TOAST, description: t(all ? 'toast.copy.emptyAllDesc' : 'toast.copy.emptyDesc'), duration: 4000 });
	if (!shapes.length) { nothing(); return; }
	const done = (as: Copied['as'], layers: number[]): Copied => {
		const count = layers.length, what = ('picture' in as ? 'image' : 'done') + (count > 1 ? 'Many' : '');
		const left = all && s.shapes.some(hidden) ? t('toast.copy.hiddenLeftOut') : undefined;
		toast.success(t(`toast.copy.${what}Title`, { count }), { id: COPY_TOAST, description: left, duration: left ? 5000 : 3000 });
		const front = { currentLayerIndex: layers[count - 1], isAnimationMode: false, locked3DLayers: [] };
		const ink = inkOf(shapes.filter(x => layers.includes(layerIndexOf(x.zIndex))), z => scenePlaneScale(front, z));
		return rememberCopied({
			v: 2, at: Date.now(), as,
			layers: layers.map(i => ({
				index: i,
				position: positionOf(s.layerPositions, i),
				shapes: shapes.filter(x => layerIndexOf(x.zIndex) === i),
				brush: resolveLayerBrush(s.shapes, i, s.layerBrushSettings[i]),
				renderMode: s.layerRenderModes[i] ?? 'flat',
				gradParams: s.layerGradParams[i] ?? GRADIENT_DEFAULTS,
			})),
			images: picturesOf(shapes, s.images),
			centre: ink ? { x: ink.x + ink.w / 2, y: ink.y + ink.h / 2 } : { x: 0, y: 0 },
		});
	};
	const wait = startCanvasWait({ title: 'viewport.copy.title', hint: 'viewport.copy.hint' });
	const copy = async (): Promise<Copied | null> => {
		try {
			if (shapes.some(x => x.type === 'image')) {
				const { mark, layers } = await write(pictureOf(shapes), { 'image/png': made => made.blob });
				return done({ picture: mark }, layers);
			}
			const doc = await copyAsVector(shapes, all ? z => scenePlaneScale(s, z) : () => 1, gradientsOf(s));
			const copied = done({ svg: doc.svg }, doc.layers);
			if (doc.fallbackChars) toast.warning(t('toast.export.vector.textFallbackTitle'), { description: t('toast.export.vector.textFallbackDesc', { count: doc.fallbackChars }), duration: 6000 });
			if (doc.failures) toast.warning(t('toast.export.vector.geometryFallbackTitle'), { description: t('toast.export.vector.geometryFallbackDesc', { count: doc.failures }), duration: 6000 });
			return copied;
		} catch (error) {
			if (error instanceof NothingToCopyError) { nothing(); return null; }
			console.warn('[copy]', error);
			toast.error(t('toast.copy.errorTitle'), { id: COPY_TOAST, description: t('toast.copy.errorDesc'), duration: 6000 });
			return null;
		} finally { wait.end(); }
	};
	setCopyUnderWay(copy());
}
