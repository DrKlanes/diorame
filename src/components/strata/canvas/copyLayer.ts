// What copying a layer leaves in the clipboard for other apps. What each app takes was measured with
// tools/clipboard-check (docs/copiar-pegar.md).
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { maxExportArea } from '../../../utils/formatExport';
import { decodeImages } from '../../../utils/imageAssets';
import { picturesOf, pictureMark, type PictureMark } from '../../../utils/layerClipboard';
import { renderRectSnapshot } from './formatSnapshot';
import { renderInputs } from './projectThumbnail';
import { buildSvg, type SvgDocument } from './svgDocument';
import { getLayerBoundingBox } from './transformUtils';
import type { ImageAsset, Shape } from '../../../types/strataTypes';

/** Nothing of the layer is left to see. */
export class NothingToCopyError extends Error {}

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
export function copyAsVector(shapes: Shape[]): Promise<SvgDocument> {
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
export function copyAsImage(layerIndex: number): Promise<LayerPicture> {
	return write(layerPicture(layerIndex), { 'image/png': made => made.blob });
}
