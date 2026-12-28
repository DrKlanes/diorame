// The five tools of the new interface: where they stand and how far they come out of the bottom edge. The drawings are one
// picture (assets/new-tools.webp: 84 × 140 px each, four times over), already with their outline: no filter runs in the browser.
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

/** From one tool to the next, how much the chosen one rises, and the scale of the drawing. */
export const STEP = 66, RISE = 52, SCALE = 1.08;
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
	return head + (chosen ? RISE : 0) - (open ? 0 : chosen ? 8 : 3) + (open && !chosen && pointed === i ? FORWARD : 0);
}

/** Whether a point is near enough to the tools, or to the options around the chosen one. `x` from the middle of the row. */
export function nearTools(x: number, fromBottom: number, chosen: number, open: boolean): boolean {
	const options = Math.hypot(x - toolX(chosen), fromBottom - (TOOLS[chosen].head * SCALE + RISE - 28));
	return (Math.abs(x) < HALF + (open ? 26 : 12) && fromBottom < (open ? 122 : 92)) || options < (open ? 140 : 100);
}
