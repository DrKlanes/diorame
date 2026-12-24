// What copying a layer leaves in the clipboard for other apps. What each app takes was measured with
// tools/clipboard-check (docs/copiar-pegar.md).
import { toast } from 'sonner';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { GRADIENT_DEFAULTS } from '../../../constants/palette';
import { startCanvasWait } from '../../../utils/canvasWait';
import { maxExportArea } from '../../../utils/formatExport';
import { decodeImages } from '../../../utils/imageAssets';
import type { Importing } from '../../../utils/importSpot';
import { resolveLayerBrush } from '../../../utils/layerBrush';
import { copyUnderWay, picturesOf, pictureMark, rememberLayer, setCopyUnderWay, type CopiedLayer, type PictureMark } from '../../../utils/layerClipboard';
import { renderRectSnapshot } from './formatSnapshot';
import { renderInputs } from './projectThumbnail';
import { buildSvg, type SvgDocument } from './svgDocument';
import { getLayerBoundingBox } from './transformUtils';
import type { ImageAsset, Shape } from '../../../types/strataTypes';

/** Nothing of the layer is left to see. */
class NothingToCopyError extends Error {}

const SVG = 'image/svg+xml';

/**
 * Must be called within the key press: the browser only lets a page write then, and so it is handed promises.
 * If `made` fails, the clipboard stays as it was.
 */
async function write<T>(made: Promise<T>, as: Record<string, (value: T) => Blob>): Promise<T> {
	const item = Object.fromEntries(Object.entries(as).map(([type, blobOf]) => [type, made.then(blobOf)]));
	return (await Promise.all([made, navigator.clipboard.write([new ClipboardItem(item)])]))[0];
}

/** The layer as an SVG: as text, which is where Illustrator and Figma read it, and as an image where the browser takes one. */
function copyAsVector(shapes: Shape[]): Promise<SvgDocument> {
	const made = buildSvg(shapes).then(doc => {
		if (!doc.pieces) throw new NothingToCopyError();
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

type LayerPicture = { blob: Blob; mark: PictureMark };

async function layerPicture(layerIndex: number): Promise<LayerPicture> {
	const inputs = renderInputs();
	if (!inputs) throw new Error('no canvas to copy from');
	const z = layerIndex * -BASE_DEPTH_STEP;
	const shapes = inputs.state.shapes.filter(s => s.zIndex === z);
	const images = picturesOf(shapes, inputs.state.images);
	await decodeImages(images);
	const box = getLayerBoundingBox(shapes);
	if (!box) throw new NothingToCopyError();
	const rect = { x: box.minX - MARGIN, y: box.minY - MARGIN, w: box.width + 2 * MARGIN, h: box.height + 2 * MARGIN };
	const scale = Math.min(
		Math.max(IMAGE_SCALE, ...shapes.map(s => (s.image ? density(s, images[s.image.id]) : 0))),
		IMAGE_LONG_SIDE / Math.max(rect.w, rect.h),
		Math.sqrt(maxExportArea() / (rect.w * rect.h)),
	);
	const camera = { x: 0, y: 0, z, rotation: 0 };
	const canvas = renderRectSnapshot({
		...inputs,
		state: { ...inputs.state, mode: 'drawing', currentLayerIndex: layerIndex, hiddenLayers: [], isAnimationMode: false, camera },
		shapesByZ: new Map([[z, shapes]]),
		sortedZs: [z],
		camera,
	}, rect, Math.max(1, Math.round(rect.w * scale)), Math.max(1, Math.round(rect.h * scale)), 'transparent');
	const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
	if (!blob) throw new Error('the picture of the layer could not be written');
	return { blob, mark: pictureMark(canvas, canvas.width, canvas.height) };
}

/** A layer with imported pictures: as it is seen on the drawing, alone and with its transparency. */
function copyAsImage(layerIndex: number): Promise<LayerPicture> {
	return write(layerPicture(layerIndex), { 'image/png': made => made.blob });
}

/** One notice, however many times it is copied. */
const COPY_TOAST = 'layer-copied';

/**
 * The active layer into the clipboard: as an SVG, or as a picture if it has imported ones, and the notice says so. Diorame
 * remembers it whole, to paste it as it was (utils/layerClipboard.ts).
 */
export function copyActiveLayer({ getState, t }: Pick<Importing, 'getState' | 't'>): void {
	if (copyUnderWay()) return;
	const s = getState(), layer = s.currentLayerIndex;
	const shapes = s.shapes.filter(x => x.zIndex === layer * -BASE_DEPTH_STEP);
	const nothing = () => toast(t('toast.copy.emptyTitle'), { id: COPY_TOAST, description: t('toast.copy.emptyDesc'), duration: 4000 });
	if (!shapes.length) { nothing(); return; }
	const remember = (as: CopiedLayer['as']) => rememberLayer({
		v: 1, at: Date.now(), as, shapes,
		images: picturesOf(shapes, s.images),
		brush: resolveLayerBrush(s.shapes, layer, s.layerBrushSettings[layer]),
		renderMode: s.layerRenderModes[layer] ?? 'flat',
		gradParams: s.layerGradParams[layer] ?? GRADIENT_DEFAULTS,
	});
	const wait = startCanvasWait({ title: 'viewport.copy.title', hint: 'viewport.copy.hint' });
	const copy = async (): Promise<CopiedLayer | null> => {
		try {
			if (shapes.some(x => x.type === 'image')) {
				const { mark } = await copyAsImage(layer);
				toast.success(t('toast.copy.imageTitle'), { id: COPY_TOAST, description: t('toast.copy.imageDesc'), duration: 6000 });
				return remember({ picture: mark });
			}
			const doc = await copyAsVector(shapes);
			toast.success(t('toast.copy.doneTitle'), { id: COPY_TOAST, description: t('toast.copy.doneDesc'), duration: 3000 });
			if (doc.fallbackChars) toast.warning(t('toast.export.vector.textFallbackTitle'), { description: t('toast.export.vector.textFallbackDesc', { count: doc.fallbackChars }), duration: 6000 });
			if (doc.failures) toast.warning(t('toast.export.vector.geometryFallbackTitle'), { description: t('toast.export.vector.geometryFallbackDesc', { count: doc.failures }), duration: 6000 });
			return remember({ svg: doc.svg });
		} catch (error) {
			if (error instanceof NothingToCopyError) { nothing(); return null; }
			console.warn('[copy]', error);
			toast.error(t('toast.copy.errorTitle'), { id: COPY_TOAST, description: t('toast.copy.errorDesc'), duration: 6000 });
			return null;
		} finally { wait.end(); }
	};
	setCopyUnderWay(copy());
}
