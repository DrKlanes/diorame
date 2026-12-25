import type { Shape } from '../../../types/strataTypes';
import { measureTextBlock } from '../../../utils/textMetrics';
import { textMatrix } from '../../../utils/textTransform';
import { fluidDot } from '../../../utils/brushTap';

/**
 * Which layer holds content under a screen point, and where in the world that is.
 *
 * This is what makes "I touch a nose and the nose gets centred" possible. A fixed
 * reference plane cannot do it: un-projecting a screen pixel onto the mid-plane when
 * the nose lives on layer 10 gives a point on the same line of sight but at a
 * different depth — and under perspective that is a different place in the world.
 * Deterministic and still useless.
 *
 * The order matters: un-project per layer first, ask afterwards. Searching for the nearest shape in one shared
 * XY uses world coordinates that are wrong for every layer but one.
 *
 * The caller owns the un-projection: it passes a `worldAt(layerIndex)` closure so this
 * module stays free of camera and projection concerns.
 */

export type PickResult = {
	layerIndex: number;
	/** RAW layer-space z, i.e. layerIndex * -BASE_DEPTH_STEP. */
	z: number;
	x: number;
	y: number;
};

/**
 * Ray casting on the shape's own fill outline.
 *
 * `shape.points` IS the filled contour, not the spine — renderPathShape builds
 * its path straight from these points and calls fill(); the spine lives separately in
 * `originalPoints`. So testing the polygon answers exactly "is this point inside the
 * shape", with no approximation and nothing to precompute.
 *
 * Measured on the example scene (2369 shapes, 96k points): a full pass over every
 * shape costs 0.575ms, and it is BOTH more accurate and cheaper than per-shape
 * bounding boxes (0.745ms, and twice the false positives at the same point — a bbox
 * counts "near the figure" as "on the figure").
 *
 * The renderer smooths between points with quadratic curves, so the filled area
 * differs from the raw polygon by less than the curve's sag. Far below the precision
 * of a finger or a stylus.
 */
const isPointInPolygon = (px: number, py: number, pts: { x: number; y: number }[]): boolean => {
	if (pts.length < 3) return false;
	let inside = false;
	for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
		const xi = pts[i].x, yi = pts[i].y;
		const xj = pts[j].x, yj = pts[j].y;
		if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) {
			inside = !inside;
		}
	}
	return inside;
};

/**
 * Text shapes carry `points = [anchor]`, so the polygon test can never hit one — a
 * single point has no area. Without this they would be unframeable, which would be an
 * odd hole in a tool the product ships.
 *
 * The box is the text's measured INK (utils/textMetrics.ts): the same font, letter
 * spacing, alignment and line layout renderTextShape paints with, measured by Canvas.
 * It used to be a fixed 0.55-em advance per character, which was tight on wide faces
 * (Inknut fell up to 117 px short of the ink) and generous on narrow ones (Bangers
 * overshot by up to 89 px). Measuring costs one measureText per line of each text
 * shape the walk reaches — negligible for a tap.
 */
const isPointInTextBox = (px: number, py: number, shape: Shape): boolean => {
	const anchor = shape.points[0];
	if (!anchor || !shape.text) return false;
	const { ink } = measureTextBlock(shape);

	// The query point is taken back into the text's own frame (inverse of its matrix:
	// rotation, stretch, mirror) and tested against the un-transformed box. A text squashed
	// to nothing has no area to point at, and no inverse.
	const [a, b, c, d] = textMatrix(shape);
	const det = a * d - b * c;
	if (!(Math.abs(det) > 1e-12)) return false;
	const dx = px - anchor.x, dy = py - anchor.y;
	const lx = (d * dx - c * dy) / det, ly = (a * dy - b * dx) / det;
	return lx >= ink.x0 && lx <= ink.x1 && ly >= ink.y0 && ly <= ink.y1;
};

/** True when this shape puts visible content under the point. */
const shapeCoversPoint = (px: number, py: number, shape: Shape): boolean => {
	const dot = fluidDot(shape);
	if (dot) return Math.hypot(px - dot.x, py - dot.y) <= dot.r;
	return shape.type === 'text' ? isPointInTextBox(px, py, shape) : isPointInPolygon(px, py, shape.points);
};

/**
 * Finds the frontmost layer with content under the pointer.
 *
 * @param candidates  Layer indices to consider, ALREADY ordered front-to-back by real
 *                    distance to the camera (ascending dz). Not by layer index: with
 *                    the camera moving in z and layerSpacingFactor variable, index
 *                    order and depth order are not the same thing. The caller is also
 *                    responsible for having dropped empty and hidden layers — you
 *                    cannot point at what you cannot see, and framing something
 *                    invisible would be exactly the inexplicable result this whole
 *                    change exists to remove.
 * @param shapesFor   Shapes of a layer, in paint order.
 * @param worldAt     Un-projects the touched pixel onto that layer's plane. null when
 *                    the plane sits behind the near clip.
 * @returns The hit, or null when nothing is under the pointer — the caller then falls
 *          back to the mid-plane, which is the honest answer when there is nothing to
 *          point at.
 */
export const pickLayerAtPoint = (
	candidates: number[],
	shapesFor: (layerIndex: number) => Shape[],
	worldAt: (layerIndex: number) => { x: number; y: number } | null,
	baseDepthStep: number,
): PickResult | null => {
	for (const layerIndex of candidates) {
		const world = worldAt(layerIndex);
		if (!world) continue;

		const shapes = shapesFor(layerIndex);
		// Walk back-to-front so the LAST covering shape wins within the layer — the one
		// painted on top is the one the user sees. Erasers subtract: landing on one means
		// the content there was rubbed out, so this layer shows nothing at that point and
		// the search moves on. Deciding this in paint order is what makes an eraser hole
		// behave like a hole instead of like content. An eraser inside an isolated group
		// (merged layers) only rubs out its own group: the walk resumes below that group.
		let covered = false;
		for (let i = shapes.length - 1; i >= 0; i--) {
			const shape = shapes[i];
			if (!shapeCoversPoint(world.x, world.y, shape)) continue;
			covered = !shape.isEraser;
			const scope = shape.group;
			if (covered || !scope?.length) break;
			while (i > 0 && scope.every((id, d) => shapes[i - 1].group?.[d] === id)) i--;
		}
		if (covered) {
			return { layerIndex, z: layerIndex * -baseDepthStep, x: world.x, y: world.y };
		}
	}
	return null;
};

/**
 * Every layer one may mean by touching a point of DRAW, the likeliest first: those with ink right under it, front to back, and
 * after them those with ink near it, the nearest first.
 *
 * @param candidates  Layer indices front to back, without the hidden ones
 * @param distanceTo  How far (screen px) the ink of a layer is from the point, null when out of reach (canvas/layerInk.ts). It is
 *                    asked of what is painted: a line is thinner than a finger, and a picture is not all of its rectangle
 */
export const pickLayersAtPoint = (candidates: readonly number[], distanceTo: (layerIndex: number) => number | null): number[] =>
	candidates
		.map(layerIndex => ({ layerIndex, distance: distanceTo(layerIndex) }))
		.filter((c): c is { layerIndex: number; distance: number } => c.distance !== null)
		.sort((a, b) => a.distance - b.distance)
		.map(c => c.layerIndex);
