// While the thickness is being pulled, the dot it will paint, at its real size on the canvas, above the tool.
import { RISE, SCALE, TOOLS, indexOf, middle, toolX } from './toolbox';

let dot: HTMLElement | null = null;
export const setTraceElement = (el: HTMLElement | null) => { dot = el; };

const ABOVE = 118;

/** `size`: its diameter in px of the screen; 0 puts it away. */
export function showTrace(size: number, color = '') {
	if (!dot) return;
	dot.classList.toggle('nu-on', size > 0);
	if (!size) return;
	const i = indexOf('brush'), x = middle() + toolX(i), y = window.innerHeight - TOOLS[i].head * SCALE - RISE - ABOVE;
	dot.style.width = dot.style.height = `${size.toFixed(1)}px`;
	dot.style.background = color;
	dot.style.transform = `translate(${(x - size / 2).toFixed(1)}px,${(y - size).toFixed(1)}px)`;
}
