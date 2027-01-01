// The five tools of the new interface: where they stand and how far they come out of the bottom edge. The drawings are one
// picture (assets/new-tools.webp: 84 × 144 px each, four times over; the first four px, over the drawing, are for its rim), already with
// a rim of paper around them, that sets them apart from whatever is drawn behind: no filter runs in the browser.
import type { ToolType } from '../../../types/strataTypes';

export type ToolDef = { tool: ToolType; nameKey: string; shortcut: string; head: number };
/** `head`: height of the part that is seen, in px of the drawing. */
export const TOOLS: ToolDef[] = [
	{ tool: 'blob', nameKey: 'bottombar.draw.tool.blob', shortcut: 'B', head: 75 },
	{ tool: 'brush', nameKey: 'bottombar.draw.tool.brush', shortcut: 'L', head: 72 },
	{ tool: 'eraser', nameKey: 'bottombar.draw.tool.eraser', shortcut: 'E', head: 62 },
	{ tool: 'move', nameKey: 'bottombar.draw.tool.move', shortcut: 'M', head: 74 },
	{ tool: 'text', nameKey: 'bottombar.draw.tool.text', shortcut: 'T', head: 66 },
];

/** From one tool to the next, how much the chosen one rises once open, and the scale of the drawing. */
export const STEP = 66, RISE = 52, SCALE = 1.08;
/** What of a drawing stays under the edge at rest, and how tall the chosen one stands then, whichever it is: this much over the
 *  tallest of the others. Rising over its own height, the Eraser in hand was hardly taller than the Blob put away. */
const SUNK = 3, CHOSEN = Math.max(...TOOLS.map(d => d.head)) * SCALE - SUNK + 24;
/** What the tip of a tool still shows during a stroke. */
const ASIDE = 22;
/** How much the one under the pointer comes forward. */
const FORWARD = 9;

/** Half of the row, and what the palette and its margin take from the right on a narrow screen. */
const HALF = STEP * 2.5, PALETTE = 161;
/** The middle of the row: that of the screen, or further left when the palette would reach the last tool. */
export const middle = () => Math.min(window.innerWidth / 2, window.innerWidth - PALETTE - HALF);
export const toolX = (i: number) => (i - 2) * STEP;
export const indexOf = (tool: ToolType) => TOOLS.findIndex(d => d.tool === tool);

export type Pose = { open: boolean; away: boolean; locked: boolean; pointed: number };

/** How far tool `i` comes out, in px of the screen. */
export function outBy(i: number, chosen: boolean, { open, away, locked, pointed }: Pose): number {
	const head = TOOLS[i].head * SCALE;
	if (away) return ASIDE;
	if (locked) return head - 20;
	if (!open) return chosen ? CHOSEN : head - SUNK;
	return head + (chosen ? RISE : pointed === i ? FORWARD : 0);
}

/** Whether a point is on the tools: at rest, only what is seen of them, so that a Pencil drawing near does not wake them; open,
 *  their options too, with some room around. `x` from the middle of the row. */
export function nearTools(x: number, fromBottom: number, chosen: number, open: boolean): boolean {
	if (!open) return Math.abs(x) < HALF && fromBottom < 108;
	return (Math.abs(x) < HALF + 26 && fromBottom < 122) || Math.hypot(x - toolX(chosen), fromBottom - (TOOLS[chosen].head * SCALE + RISE - 28)) < 140;
}
