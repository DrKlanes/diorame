// The SVG text of a set of shapes: real geometry, no clips or masks except where a boolean op fails.
import type { Shape } from '../../../types/strataTypes';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { loadPaper, buildLayerGeometry } from './svgGeometry';
import { svgPaints, type GradientOf } from './svgPaint';
import { prepareText, runMatrix, textCorners, type TextEngine, type TextRun } from './svgText';
import { TEXT_FONTS } from '../../../utils/textLayout';

/** How large the plane at a depth is seen: DRAW shows each layer behind the active one a little smaller (utils/scenePlane.ts). */
export type PlaneScale = (z: number) => number;
const asDrawn: PlaneScale = () => 1;

/**
 * World-space extent the SVG canvas must cover. Text counts by its whole block, not its anchor
 * (without it, a title at the edge of the scene is cut off by the SVG's own frame).
 * Exported for tools/svg-diff, which must frame the SVG exactly like this.
 */
export const svgBounds = (shapes: Shape[], scaleOf = asDrawn) => {
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	shapes.forEach(shape => {
		const k = scaleOf(shape.zIndex);
		const add = (p: { x: number; y: number }) => {
			minX = Math.min(minX, p.x * k); minY = Math.min(minY, p.y * k);
			maxX = Math.max(maxX, p.x * k); maxY = Math.max(maxY, p.y * k);
		};
		shape.points.forEach(add);
		if (shape.isEraser && shape.eraserPolygon) shape.eraserPolygon.forEach(add);
		if (shape.type === 'text' && shape.text && shape.points.length > 0) textCorners(shape).forEach(add);
	});
	return { minX, minY, maxX, maxY };
};

const escapeXml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (v: string) => escapeXml(v).replace(/"/g, '&quot;');

// Live text for words that could not become outlines (svgText.ts). The app's font stack is
// named; the viewer draws it only if installed — that is why these are counted and reported.
const runElement = (r: TextRun, fill: string) => {
	const spec = TEXT_FONTS[r.fontKey];
	const ls = spec.letterSpacingEm ? ` letter-spacing="${spec.letterSpacingEm}em"` : '';
	const baseline = r.baseline === 'middle' ? ' dominant-baseline="central"' : '';
	// The text's matrix around (x, y): rotation, stretch, mirror
	const [a, b, c, d] = r.matrix;
	const rot = a === 1 && b === 0 && c === 0 && d === 1 ? '' : ` transform="matrix(${runMatrix(r).join(' ')})"`;
	return `<text x="${r.x}" y="${r.y}" fill="${escapeAttr(fill)}" font-family="${spec.family.replace(/"/g, "'")}" font-weight="${spec.weight}" font-size="${r.fontSize}"${ls} text-anchor="${r.anchor}"${baseline}${rot}>${escapeXml(r.text)}</text>`;
};

export type SvgDocument = {
	svg: string;
	/** The layers with something to see in it, back to front (index in the drawing): none when all that was drawn has been erased. */
	layers: number[];
	/** Boolean ops that fell back to a mask or a clip. */
	failures: number;
	/** Characters left as live text. */
	fallbackChars: number;
};

/**
 * One `<g>` per layer, back to front. `scaleOf` puts them in register as DRAW shows them; without it, each as it is on its plane.
 * `gradientOf`: the gradient of each layer; without it, plain colours.
 * Async: loads paper.js lazily and yields every ~30 ms so large scenes do not freeze the UI.
 */
export async function buildSvg(shapes: Shape[], scaleOf = asDrawn, gradientOf: GradientOf = () => null): Promise<SvgDocument> {
	// Text → outlines needs fontkit + the faces in use (lazy, only if the scene has text).
	// If that fails (e.g. a font cannot be fetched), text is exported as live text and counted.
	let textEngine: TextEngine | null = null;
	try {
		textEngine = await prepareText(shapes);
	} catch (e) {
		console.warn('[svg] text engine unavailable, text stays live', e);
	}

	const { minX, minY, maxX, maxY } = svgBounds(shapes, scaleOf);

	const padding = 50;
	const width = Math.ceil(maxX - minX + padding * 2);
	const height = Math.ceil(maxY - minY + padding * 2);
	const offsetX = -minX + padding;
	const offsetY = -minY + padding;

	// Create SVG using array buffer to avoid string length limits
	const parts: string[] = [];
	parts.push(`<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n`);
	parts.push(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg" version="1.1">\n`);
	// The gradients, once all of them are known.
	const defsAt = parts.push('') - 1, paints = svgPaints();

	const shapesByLayer = new Map<number, Shape[]>();
	shapes.forEach(shape => {
		if (!shapesByLayer.has(shape.zIndex)) {
			shapesByLayer.set(shape.zIndex, []);
		}
		shapesByLayer.get(shape.zIndex)!.push(shape);
	});

	// Same order renderFrame paints them (sortedZs, descending): first = back
	const sortedZIndices = Array.from(shapesByLayer.keys()).sort((a, b) => b - a);

	// Erasers and drawInside are resolved as real geometry (svgGeometry.ts), not masks:
	// Illustrator's Outline view and Pathfinder only see paths.
	const P = await loadPaper();
	let lastYield = performance.now();
	// MessageChannel, not setTimeout: a hidden tab clamps timers to ≥1 s, which turned each
	// 30 ms yield into a second-long stall if the user switched tabs mid-export.
	const maybeYield = async () => {
		if (performance.now() - lastYield < 30) return;
		await new Promise<void>(r => {
			const ch = new MessageChannel();
			ch.port1.onmessage = () => r();
			ch.port2.postMessage(0);
		});
		lastYield = performance.now();
	};
	let defsCounter = 0;
	let failures = 0;
	let fallbackChars = 0;
	const layers: number[] = [];

	for (const zIndex of sortedZIndices) {
		const layerIndex = Math.round(Math.abs(zIndex / BASE_DEPTH_STEP));
		const own = shapesByLayer.get(zIndex)!;
		const layer = await buildLayerGeometry(P, own, offsetX, offsetY, maybeYield, textEngine, scaleOf(zIndex));
		failures += layer.failures;
		fallbackChars += layer.fallbackChars;
		if (layer.pieces.length) layers.push(layerIndex);

		parts.push(`  <g id="layer-${layerIndex + 1}">\n`);
		const fillOf = paints.ofLayer(layer.pieces, own, gradientOf(layerIndex), offsetX, offsetY, scaleOf(zIndex));
		for (const piece of layer.pieces) {
			await maybeYield();
			let body = piece.runs ? piece.runs.map(r => runElement(r, fillOf(piece, r))).join('') : `<path d="${piece.d}" fill="${escapeAttr(fillOf(piece))}"/>`;
			// Fallbacks only (live text, or a failed boolean op): the old clip/mask for that one piece
			if (piece.clipD) {
				const id = `clip-${defsCounter++}`;
				parts.push(`    <defs><clipPath id="${id}"><path d="${piece.clipD}"/></clipPath></defs>\n`);
				body = `<g clip-path="url(#${id})">${body}</g>`;
			}
			if (piece.maskErasers.length > 0) {
				const id = `mask-${defsCounter++}`;
				parts.push(`    <defs><mask id="${id}"><rect width="${width}" height="${height}" fill="white"/>${piece.maskErasers.map(d => `<path d="${d}" fill="black"/>`).join('')}</mask></defs>\n`);
				body = `<g mask="url(#${id})">${body}</g>`;
			}
			parts.push(`    ${body}\n`);
		}
		parts.push(`  </g>\n`);
	}
	if (failures > 0) console.warn(`[svg] ${failures} boolean op(s) fell back to masks/clips`);

	parts.push(`</svg>`);
	parts[defsAt] = paints.defs();

	return { svg: parts.join(''), layers, failures, fallbackChars };
}
