// How what helps to work is drawn over the picture (frameOverlays.ts): the Move box, the axis, the guide and the frame. With the new
// interface, its ink and paper take the place of today's colours (newui/drawn.ts). Only how it looks: where each thing is, is today's.

type Point = { x: number; y: number };

export type DrawnLook = {
	/** `label`: with «Todas las capas», what its capsule says. */
	box: (ctx: CanvasRenderingContext2D, w: number, h: number, corners: Point[], sides: Point[], rotate: Point, label?: string) => void;
	/** Where the top middle of the buttons of the box goes. `under`: the middle of its lower edge. */
	keysAt: (under: Point, w: number, h: number) => Point;
	line: (ctx: CanvasRenderingContext2D, from: Point, to: Point, centre: Point) => void;
	/** A dot at every `xs` of every `ys`, but for the centre, that has its own. `apart`: how near two of them can be (px). */
	guide: { apart: number; draw: (ctx: CanvasRenderingContext2D, xs: number[], ys: number[], centre: Point) => void };
	frame: (ctx: CanvasRenderingContext2D, w: number, h: number, x: number, y: number, wide: number, tall: number) => void;
	/** The point of interest (drawPoiMarker.ts), from the ring and the four ticks around it. */
	mark: (ctx: CanvasRenderingContext2D, ring: Path2D, x: number, y: number) => void;
	/** The light of a layer (viewport/LayerFlash.tsx): the lines around it, the widest first, and the veil over it. */
	light: () => { lines: [px: number, color: string][]; veil: string };
};

let look: DrawnLook | null = null;
export const drawnLook = () => look;
export const setDrawnLook = (to: DrawnLook) => { look = to; };
