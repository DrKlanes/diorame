// What copying a layer leaves in the clipboard for other apps. What each app takes was measured with
// tools/clipboard-check (docs/copiar-pegar.md).
import { buildSvg, type SvgDocument } from './svgDocument';
import type { Shape } from '../../../types/strataTypes';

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
