import type { ImageAsset, Point, Shape } from '../../../types/strataTypes';
import { decodedImage, readyImage } from '../../../utils/imageAssets';

/**
 * Paints an imported picture (v3.30.0) from its four projected corners (TL, TR, BR, BL). A layer's projection is affine
 * (scale, rotation, offset), so the picture is one drawImage under the matrix fitted to the corners: their mean edges,
 * exact for a parallelogram. Lens distortion (CINEMA, Plana) curves strokes point by point; the picture only follows its
 * corners. Erasers, draw inside / behind and the ink texture act on it through the layer canvas, like on any shape.
 *
 * @param images the state's pictures, or null to paint only one already decoded
 * @returns whether something was painted (false while the picture decodes)
 */
export function renderImageShape(
	ctx: CanvasRenderingContext2D,
	shape: Shape,
	corners: readonly Point[],
	images: Readonly<Record<string, ImageAsset>> | null,
	offsetX = 0,
	offsetY = 0,
): boolean {
	const id = shape.image?.id;
	// With the state's map the decode starts here if needed; without it (gizmo box, ink scan) only a decoded picture paints.
	const img = !id ? null : images ? decodedImage(id, images[id]) : readyImage(id);
	if (!img || corners.length < 4) return false;
	const w = img.naturalWidth, h = img.naturalHeight;
	const [tl, tr, br, bl] = corners;
	const ux = ((tr.x - tl.x) + (br.x - bl.x)) / 2, uy = ((tr.y - tl.y) + (br.y - bl.y)) / 2;
	const vx = ((bl.x - tl.x) + (br.x - tr.x)) / 2, vy = ((bl.y - tl.y) + (br.y - tr.y)) / 2;
	const cx = (tl.x + tr.x + br.x + bl.x) / 4 + offsetX, cy = (tl.y + tr.y + br.y + bl.y) / 4 + offsetY;
	ctx.save();
	ctx.globalCompositeOperation = shape.isDrawBehind ? 'destination-over' : shape.isDrawInside ? 'source-atop' : 'source-over';
	ctx.transform(ux / w, uy / w, vx / h, vy / h, cx - ux / 2 - vx / 2, cy - uy / 2 - vy / 2);
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(img, 0, 0, w, h);
	ctx.restore();
	return true;
}
