import { Shape } from '../../../types/strataTypes';
import { layoutText } from '../../../utils/textLayout';
import { measureTextBlock, boxCorners } from '../../../utils/textMetrics';
import { textMatrix } from '../../../utils/textTransform';
import { paintShapeRun } from './renderShapeRun';
import { renderImageShape } from './renderImageShape';
import { fluidDot } from '../../../utils/brushTap';

// Bounds of the non-eraser geometry plus padding for line thickness and effects; null when there is none.
const roughInkBounds = (shapes: Shape[], padding = 100) => {
	let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

	shapes.forEach(s => {
		if (s.isEraser) return; // Skip erasers for rough bounds
		// A text shape's points is a lone anchor: its extent is the measured ink, mapped by its matrix.
		const dot = fluidDot(s);
		const extent = dot ? [{ x: dot.x - dot.r, y: dot.y - dot.r }, { x: dot.x + dot.r, y: dot.y + dot.r }]
			: s.type === 'text' && s.text && s.points.length > 0
			? [...s.points, ...boxCorners(measureTextBlock(s).ink, s.points[0], textMatrix(s))]
			: s.points;
		extent.forEach(p => {
			if (p.x < minX) minX = p.x;
			if (p.x > maxX) maxX = p.x;
			if (p.y < minY) minY = p.y;
			if (p.y > maxY) maxY = p.y;
		});
	});

	if (minX === Infinity) return null;

	return { minX: minX - padding, minY: minY - padding, maxX: maxX + padding, maxY: maxY + padding };
};

// Paints one shape of a layer with its real composite operation, origin at (ox, oy) and scaled by k (1 = world pixels).
const paintBoundsShape = (tempCtx: CanvasRenderingContext2D, s: Shape, ox: number, oy: number, k: number) => {
	const localPoints = s.points.map(p => ({ x: (p.x - ox) * k, y: (p.y - oy) * k }));

	if (s.type === 'text' && s.text && localPoints.length > 0) {
		// Text rendering: same layout as renderTextShape (font, spacing, lines, matrix around the anchor)
		const layout = layoutText(s, s.fontSize || 40);
		tempCtx.font = layout.font;
		// @ts-ignore - letterSpacing is standard in modern browsers but TS might not know
		tempCtx.letterSpacing = layout.letterSpacing;
		tempCtx.fillStyle = s.color;
		tempCtx.textAlign = layout.align;
		tempCtx.textBaseline = 'middle';

		if (s.isEraser) {
			tempCtx.globalCompositeOperation = 'destination-out';
		} else if (s.isDrawBehind) {
			tempCtx.globalCompositeOperation = 'destination-over';
		} else if (s.isDrawInside) {
			tempCtx.globalCompositeOperation = 'source-atop';
		} else {
			tempCtx.globalCompositeOperation = 'source-over';
		}

		tempCtx.save();
		const [a, b, c, d] = textMatrix(s);
		tempCtx.transform(a * k, b * k, c * k, d * k, localPoints[0].x, localPoints[0].y);
		layout.lines.forEach(line => {
			tempCtx.fillText(line.text, 0, line.y);
		});
		tempCtx.restore();
	} else if (s.type === 'image' && renderImageShape(tempCtx, s, localPoints, null)) {
		// An imported picture paints its real pixels (its transparent margins do not count as ink); until it is decoded,
		// its quad below stands in for it.
	} else if (localPoints.length > 0) {
		if (s.isEraser) {
			tempCtx.globalCompositeOperation = 'destination-out';
			tempCtx.fillStyle = '#000000';
		} else if (s.isDrawBehind) {
			tempCtx.globalCompositeOperation = 'destination-over';
			tempCtx.fillStyle = s.color;
		} else if (s.isDrawInside) {
			tempCtx.globalCompositeOperation = 'source-atop';
			tempCtx.fillStyle = s.color;
		} else {
			tempCtx.globalCompositeOperation = 'source-over';
			tempCtx.fillStyle = s.color;
		}

		tempCtx.beginPath();
		const dot = fluidDot(s);
		if (dot) tempCtx.arc((dot.x - ox) * k, (dot.y - oy) * k, dot.r * k, 0, Math.PI * 2);
		else {
			tempCtx.moveTo(localPoints[0].x, localPoints[0].y);
			for (let i = 1; i < localPoints.length; i++) {
				tempCtx.lineTo(localPoints[i].x, localPoints[i].y);
			}
		}
		tempCtx.closePath();
		tempCtx.fill();
	}
};

// The most the bounds canvas may take: 4096², the largest area iPhone and iPad draw (past it the canvas comes back blank),
// and the longest side every desktop browser does. A layer over it is measured reduced, to within one reduced pixel.
const BOUNDS_MAX_AREA = 4096 * 4096;
const BOUNDS_MAX_SIDE = 32767;

// A quick measure (the box of the whole scene) reads at most this many pixels per layer: ~1 px in 1000 of its side.
const QUICK_MAX_AREA = 1024 * 1024;

const boxOf = (minX: number, minY: number, maxX: number, maxY: number) => ({
	minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2,
});

/**
 * The visible ink of a layer, erasers included. `quick`: from the geometry alone when nothing in the layer can take ink
 * away (no eraser, no picture with transparent margins; what is drawn inside never goes past the ink under it), and
 * otherwise from a scan at reduced resolution.
 */
export const getLayerBoundingBox = (shapes: Shape[], quick = false) => {
	if (shapes.length === 0) return null;

	if (quick && !shapes.some(s => s.isEraser || s.type === 'image')) {
		const b = roughInkBounds(shapes.filter(s => !s.isDrawInside), 0);
		return b && boxOf(b.minX, b.minY, b.maxX, b.maxY);
	}

	// First, get rough bounds from all non-eraser shapes to size the temp canvas
	const rough = roughInkBounds(shapes);
	if (!rough) return null;
	const { minX: roughMinX, minY: roughMinY, maxX: roughMaxX, maxY: roughMaxY } = rough;

	const width = roughMaxX - roughMinX;
	const height = roughMaxY - roughMinY;
	if (!Number.isFinite(width * height)) return null;
	const k = Math.min(1, Math.sqrt((quick ? QUICK_MAX_AREA : BOUNDS_MAX_AREA) / (width * height)), BOUNDS_MAX_SIDE / Math.max(width, height));

	// Create temporary canvas to render actual visible geometry
	const tempCanvas = document.createElement('canvas');
	tempCanvas.width = Math.ceil(width * k);
	tempCanvas.height = Math.ceil(height * k);
	const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
	if (!tempCtx) return null;

	// Render all shapes with proper composite operations
	paintShapeRun(tempCtx, shapes, (tempCtx, s) => paintBoundsShape(tempCtx, s, roughMinX, roughMinY, k));

	// Scan pixels to find actual visible bounds
	const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
	const data = imageData.data;

	let minX = tempCanvas.width, maxX = 0, minY = tempCanvas.height, maxY = 0;
	let hasVisiblePixel = false;

	for (let y = 0; y < tempCanvas.height; y++) {
		for (let x = 0; x < tempCanvas.width; x++) {
			const i = (y * tempCanvas.width + x) * 4;
			const alpha = data[i + 3];

			if (alpha > 0) {
				hasVisiblePixel = true;
				if (x < minX) minX = x;
				if (x > maxX) maxX = x;
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
			}
		}
	}

	if (!hasVisiblePixel) return null;

	// Convert back to world coordinates (the max is the last painted pixel, inclusive)
	const worldMinX = minX / k + roughMinX;
	const worldMaxX = (maxX + 1) / k - 1 + roughMinX;
	const worldMinY = minY / k + roughMinY;
	const worldMaxY = (maxY + 1) / k - 1 + roughMinY;

	return boxOf(worldMinX, worldMinY, worldMaxX, worldMaxY);
};

// Longest side of the canvas the ink scan paints on, and the alpha (of 255) from which a pixel counts as ink: a stroke
// 1 px thin on a 4000 px layer still covers ~6 % of its reduced pixel, and the faint fringe an eraser leaves does not.
const INK_SCAN_MAX_SIDE = 1024;
const INK_SCAN_MIN_ALPHA = 12;

/**
 * Whether the layer still shows any ink: its shapes painted in order with their real composite operations (erasers,
 * draw inside / behind, isolated groups), at reduced resolution, stopping at the first visible pixel. Costs one paint
 * of the layer: call it when the layer changes, never per frame.
 */
export const layerHasVisibleInk = (shapes: Shape[]): boolean => {
	const rough = roughInkBounds(shapes);
	if (!rough) return false;
	const { minX, minY, maxX, maxY } = rough;
	if (!Number.isFinite((maxX - minX) * (maxY - minY))) return false;
	const k = Math.min(1, INK_SCAN_MAX_SIDE / Math.max(maxX - minX, maxY - minY));

	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.ceil((maxX - minX) * k));
	canvas.height = Math.max(1, Math.ceil((maxY - minY) * k));
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) return true;

	paintShapeRun(ctx, shapes, (c, s) => paintBoundsShape(c, s, minX, minY, k));

	const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
	for (let i = 3; i < data.length; i += 4) {
		if (data[i] >= INK_SCAN_MIN_ALPHA) return true;
	}
	return false;
};
