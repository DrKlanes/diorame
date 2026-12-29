import { BASE_DEPTH_STEP } from '../../../constants/layers';
import type { Shape, Point, LayerGradParams } from '../../../types/strataTypes';
import { lightWithin, overBox, paintOf, type Light } from './light';
import type { Projection } from './transformPoint';
import { layoutText } from '../../../utils/textLayout';
import { textMatrix } from '../../../utils/textTransform';

export type RenderTextShapeOpts = {
	layerRenderModes: Record<number, 'flat' | 'grad'>;
	layerGradParams: Record<number, LayerGradParams>;
	/** The light of the layer, when its gradient goes over all of it (light.ts). */
	light?: Light | null;
};

/** For a round light over a stretched text: it is laid on the letters once they are painted. */
let letters: CanvasRenderingContext2D | null = null;

/**
 * Renders a single text shape into a layer context.
 *
 * Computes an affine matrix from 3 transformPoint calls (origin + the text's
 * local X and Y axes, from its matrix: rotation, stretch, mirror — see
 * utils/textTransform.ts) to project the text in 3D-projected drawing space,
 * then applies font, optional gradient fill, and renders each line of text.
 *
 * A live Move preview arrives already baked into `shape` by the caller (the
 * same bake the reducer commits), so preview and result cannot differ.
 *
 * Symmetry mode does NOT apply to text shapes — only live strokes use it.
 *
 * Pixel art mode does NOT affect text rendering — only the wiggle values
 * (pre-snapped by the caller) carry pixel-art rounding.
 *
 * Defensive: returns false silently if anchorPoint is undefined (can happen
 * after move tool transform preview leaves currentPoints in an edge state).
 *
 * The three @ts-ignore on letterSpacing are preserved verbatim from the
 * original inline block — letterSpacing is a standard CanvasRenderingContext2D
 * property in modern browsers, but TypeScript's lib.dom.d.ts may not include
 * it yet depending on the TS version.
 *
 * @param layerCtx       Canvas 2D context for this layer
 * @param shape          The text Shape (caller guarantees type==='text' and non-empty .text)
 * @param anchorPoint    currentPoints[0] of the shape (world space)
 * @param transformPoint The closure (x, y) => Projection for this layer
 * @param wiggleX        Pre-calculated wiggle X offset (already pixel-art-snapped if needed)
 * @param wiggleY        Pre-calculated wiggle Y offset
 * @param opts           Live transform scales and gradient render config
 * @returns              true if any text was painted (caller propagates to hasContent)
 */
export const renderTextShape = (
	layerCtx: CanvasRenderingContext2D,
	shape: Shape,
	anchorPoint: Point,
	transformPoint: (x: number, y: number) => Projection,
	wiggleX: number,
	wiggleY: number,
	opts: RenderTextShapeOpts,
): boolean => {
	if (!anchorPoint) return false;

	let hasContent = false;

	const effectiveFontSize = shape.fontSize || 40;

	// AFFINE PROJECTION APPROACH
	// Solves "weird spacing" and "billboard" issues by projecting the text's local coordinate system
	// onto the screen plane, treating the text block as a cohesive flat surface on the 3D layer.

	const wx = anchorPoint.x;
	const wy = anchorPoint.y;

	// 1. Calculate Basis Vectors in World Space (the text's own axes, from its matrix)
	// We use a small step to sample the local tangent plane
	const step = 10;
	const [ma, mb, mc, md] = textMatrix(shape);

	const pOrigin = transformPoint(wx, wy);

	// World point one 'step' along text's X axis
	const pX = transformPoint(wx + step * ma, wy + step * mb);

	// World point one 'step' along text's Y axis (down)
	const pY = transformPoint(wx + step * mc, wy + step * md);

	if (pOrigin.opacity > 0.01) {
		hasContent = true;

		// Calculate Affine Transform Matrix
		// Scale factor cancels out 'step'
		const m11 = (pX.x - pOrigin.x) / step;
		const m12 = (pX.y - pOrigin.y) / step;
		const m21 = (pY.x - pOrigin.x) / step;
		const m22 = (pY.y - pOrigin.y) / step;

		layerCtx.save();

		// Apply Transform: Maps World Unit -> Screen Pixel
		layerCtx.setTransform(m11, m12, m21, m22, pOrigin.x + wiggleX, pOrigin.y + wiggleY);

		// Font, weight, spacing and line positions: shared with the SVG export (utils/textLayout.ts)
		// Font size is in World Units (which setTransform maps to Screen Pixels)
		const layout = layoutText(shape, effectiveFontSize);
		const dress = (ctx: CanvasRenderingContext2D) => {
			ctx.font = layout.font;
			// @ts-ignore - letterSpacing is standard in modern browsers but TS might not know
			ctx.letterSpacing = layout.letterSpacing;
			ctx.textAlign = layout.align;
			ctx.textBaseline = 'middle';
		};
		const write = (ctx: CanvasRenderingContext2D) => layout.lines.forEach(line => { ctx.fillText(line.text, 0, line.y); });
		dress(layerCtx);
		layerCtx.globalAlpha = pOrigin.opacity;

		// Apply paletteMode gradient (mirrors shape path; bbox in local text coords)
		const shapeLayerIndex = Math.round(Math.abs(shape.zIndex / BASE_DEPTH_STEP));
		const renderMode = opts.layerRenderModes?.[shapeLayerIndex] || 'flat';
		const grad = opts.layerGradParams?.[shapeLayerIndex];
		if (renderMode !== 'grad') {
			layerCtx.fillStyle = shape.color;
			write(layerCtx);
		} else if (opts.light) {
			const local = lightWithin(opts.light, [m11, m12, m21, m22], pOrigin.x + wiggleX, pOrigin.y + wiggleY);
			if (local) {
				layerCtx.fillStyle = paintOf(layerCtx, local, shape.color, grad);
				write(layerCtx);
			} else {
				letters ??= document.createElement('canvas').getContext('2d')!;
				const { canvas } = letters, { width, height } = layerCtx.canvas;
				canvas.width = width;
				canvas.height = height;
				letters.setTransform(m11, m12, m21, m22, pOrigin.x + wiggleX, pOrigin.y + wiggleY);
				dress(letters);
				write(letters);
				letters.setTransform(1, 0, 0, 1, 0, 0);
				letters.globalCompositeOperation = 'source-in';
				letters.fillStyle = paintOf(letters, opts.light, shape.color, grad);
				letters.fillRect(0, 0, width, height);
				layerCtx.setTransform(1, 0, 0, 1, 0, 0);
				layerCtx.drawImage(canvas, 0, 0);
				canvas.width = canvas.height = 0;
			}
		} else {
			let maxWidth = 0;
			for (const l of layout.lines) {
				const w = layerCtx.measureText(l.text).width;
				if (w > maxWidth) maxWidth = w;
			}
			const minX = layout.align === 'center' ? -maxWidth / 2 : layout.align === 'right' ? -maxWidth : 0;
			const maxX = layout.align === 'center' ? maxWidth / 2 : layout.align === 'right' ? 0 : maxWidth;
			layerCtx.fillStyle = paintOf(layerCtx, overBox(minX, maxX, -layout.totalHeight / 2, layout.totalHeight / 2, grad), shape.color, grad);
			write(layerCtx);
		}

		layerCtx.restore();
	}

	return hasContent;
};
