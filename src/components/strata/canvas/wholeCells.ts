import type { PixelGrid } from '../../../utils/pixelGrid';

// How an export of the Formato frame asks for its pixel art (utils/pixelGrid.ts): the cells of the screen, every one of them
// `cell` whole px. Each layer is drawn as on screen, at its size, in `layer`, and only its cells are enlarged into the layer
// of the render: drawn at the size of the file, a line thinner than a cell would light up others than the ones seen. Kept
// with the render's own art buffer, as pixelArtBatch.ts keeps the others': the live view and the other exports have none.
export type WholeCells = { grid: PixelGrid; cell: number };

/** What the art pixels are enlarged to, when it is not the layer they were read from. */
export type PixelArtOut = { ctx: CanvasRenderingContext2D; w: number; h: number };

const asked = new WeakMap<HTMLCanvasElement, WholeCells & { layer: { current: HTMLCanvasElement } }>();

/** The canvas its layers will be drawn in, to be let go with the others of the render. */
export const askWholeCells = (pixelCanvas: HTMLCanvasElement, cells: WholeCells): HTMLCanvasElement => {
	const layer = document.createElement('canvas');
	asked.set(pixelCanvas, { ...cells, layer: { current: layer } });
	return layer;
};

export const wholeCellsOf = (pixelCanvas: HTMLCanvasElement | null) => (pixelCanvas && asked.get(pixelCanvas)) ?? null;
