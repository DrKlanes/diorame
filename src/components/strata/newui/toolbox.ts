// The five tools of the new interface: where they stand and how far they come out of the bottom edge. The drawings are one
// picture (assets/new-tools.webp: 84 × 144 px each, four times over; the first four px, over the drawing, are for its rim), already with
// a rim of paper around them, that sets them apart from whatever is drawn behind: no filter runs in the browser.
import type { ToolType } from '../../../types/strataTypes';

export type ToolDef = { tool: ToolType; nameKey: string; shortcut: string; head: number; top: number };
/** In px of the drawing, `head`: how much of it comes out. `top`: what is empty over its ink, that is not the same in all of them. */
export const TOOLS: ToolDef[] = [
	{ tool: 'blob', nameKey: 'bottombar.draw.tool.blob', shortcut: 'B', head: 75, top: 0 },
	{ tool: 'brush', nameKey: 'bottombar.draw.tool.brush', shortcut: 'L', head: 72, top: 2.3 },
	{ tool: 'eraser', nameKey: 'bottombar.draw.tool.eraser', shortcut: 'E', head: 71, top: 6.5 },
	{ tool: 'move', nameKey: 'bottombar.draw.tool.move', shortcut: 'M', head: 74, top: 5.5 },
	{ tool: 'text', nameKey: 'bottombar.draw.tool.text', shortcut: 'T', head: 72, top: 8.8 },
];

/** How much the chosen one rises once open, and the scale of the drawing. */
export const RISE = 52, SCALE = 1.08;
/** What of a drawing stays under the edge at rest. */
const SUNK = 3;
/** How tall the ink of the chosen one stands at rest, whichever it is: this much over the tallest of the others. Rising over its own
 *  height, the Eraser in hand was hardly taller than the Blob put away. */
export const CHOSEN = Math.max(...TOOLS.map(d => (d.head - d.top) * SCALE)) - SUNK + 24;
/** What the tip of a tool still shows during a stroke. */
const ASIDE = 22;
/** How much the one under the pointer comes forward. */
const FORWARD = 9;

/** Where the middle of each tool is, from the middle of the row, whichever is in hand. Set by the gap that is seen between the drawings, and not by
 *  their middles: Move, beside the widest of all, stands 8 px further. What is seen of the row has as much on one side as on the other. */
const PLACE = [-132, -66, 0, 74, 140], BESIDE = 33;
export const toolX = (i: number) => PLACE[i];
/** What is touched of each one: up to halfway to the next, so that a touch between two of them never draws. */
export const sides = (i: number) => ({
	left: i ? (PLACE[i - 1] + PLACE[i]) / 2 : PLACE[i] - BESIDE,
	right: i < PLACE.length - 1 ? (PLACE[i] + PLACE[i + 1]) / 2 : PLACE[i] + BESIDE,
});
/** From one end of the row to the other, and what the palette and its margin take from the right on a narrow screen. */
const ROW = { left: sides(0).left, right: sides(PLACE.length - 1).right }, PALETTE = 161;
/** The middle of the row: that of the screen, or further left when the palette would reach the last tool. */
export const middle = () => Math.min(window.innerWidth / 2, window.innerWidth - PALETTE - ROW.right);
export const indexOf = (tool: ToolType) => TOOLS.findIndex(d => d.tool === tool);

export type Pose = { open: boolean; away: boolean; locked: boolean; pointed: number };

/** How far tool `i` comes out, in px of the screen. */
export function outBy(i: number, chosen: boolean, { open, away, locked, pointed }: Pose): number {
	const head = TOOLS[i].head * SCALE;
	if (away) return ASIDE;
	if (locked) return head - 20;
	if (!open) return chosen ? CHOSEN + TOOLS[i].top * SCALE : head - SUNK;
	return head + (chosen ? RISE : pointed === i ? FORWARD : 0);
}

/** How tall its ink stands, when it comes out `out`. */
export const inkAt = (i: number, out: number) => out - TOOLS[i].top * SCALE;

/** Whether a point is on the tools: at rest, only what is seen of them, so that a Pencil drawing near does not wake them; open,
 *  their options too, with some room around. `x` from the middle of the row. */
export function nearTools(x: number, fromBottom: number, chosen: number, open: boolean): boolean {
	const within = (room: number) => x > ROW.left - room && x < ROW.right + room;
	if (!open) return within(0) && fromBottom < 108;
	return (within(26) && fromBottom < 122) || Math.hypot(x - toolX(chosen), fromBottom - (TOOLS[chosen].head * SCALE + RISE - 28)) < 140;
}
