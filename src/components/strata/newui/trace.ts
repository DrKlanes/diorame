// While the thickness is being pulled, the dot it will paint or take away, at its real size on the canvas: above the tool, or where G began.
import type { ToolType } from '../../../types/strataTypes';
import { RISE, SCALE, TOOLS, indexOf, middle, toolX } from './toolbox';

let dot: HTMLElement | null = null;
export const setTraceElement = (el: HTMLElement | null) => { dot = el; };

const ABOVE = 118;

/** `size`: its diameter in px of the screen; 0 puts it away. `at`: its middle. */
export function showTrace(size: number, color = '', tool: ToolType = 'brush', at?: { x: number; y: number }) {
	if (!dot) return;
	dot.classList.toggle('nu-on', size > 0);
	if (!size) return;
	const i = indexOf(tool), x = at?.x ?? middle() + toolX(i), y = at ? at.y + size / 2 : window.innerHeight - TOOLS[i].head * SCALE - RISE - ABOVE;
	dot.style.width = dot.style.height = `${size.toFixed(1)}px`;
	dot.style.background = color;
	dot.style.transform = `translate(${(x - size / 2).toFixed(1)}px,${(y - size).toFixed(1)}px)`;
}
