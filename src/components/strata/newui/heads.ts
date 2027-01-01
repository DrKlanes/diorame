// The ink on the heads of the blob and the brush, as it stays in the drawing. Painted by hand, as the dial (Dial.tsx): Safari on the
// iPad does not paint a shape again when only the gradient it is filled with has changed.
import { overBox, paintOf } from '../canvas/light';
import type { Ink } from './ink';
import { INK_SHAPE } from './inkShape';
import { onAway, steppedAside } from './zones';
import type { ToolType } from '../../../types/strataTypes';

/** Of the picture of a tool, what may have ink; and px of the paint for each one of it. */
export const HEAD = { width: 84, height: 57, sharp: 3 };

type Head = { path: Path2D; box: [minX: number, maxX: number, minY: number, maxY: number]; far: number };
const known = new Map<string, Head>();
/** Its outline is straight from one point to the next: the numbers are its points. */
function headOf(d: string): Head {
	let head = known.get(d);
	if (!head) {
		const all = d.match(/[\d.]+/g)!.map(Number), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2);
		const box: Head['box'] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2;
		known.set(d, head = { path: new Path2D(d), box, far: Math.max(...xs.map((x, i) => Math.hypot(x - cx, ys[i] - cy))) });
	}
	return head;
}

/** The one of every piece (ink.tsx, #nu-chequer). */
function chequer(g: CanvasRenderingContext2D) {
	g.fillStyle = '#fff';
	g.fillRect(0, 0, HEAD.width, HEAD.height);
	g.fillStyle = '#b9bdb9';
	for (let y = 0; y < HEAD.height; y += 4) for (let x = y % 8; x < HEAD.width; x += 8) g.fillRect(x, y, 4, 4);
}

function paintHead(canvas: HTMLCanvasElement, ink: Ink) {
	const g = canvas.getContext('2d')!, { path, box, far } = headOf(INK_SHAPE[canvas.dataset.head as ToolType]!);
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.clearRect(0, 0, canvas.width, canvas.height);
	g.setTransform(HEAD.sharp, 0, 0, HEAD.sharp, 0, 0);
	if (ink.finish === 'fade') { g.save(); g.clip(path); chequer(g); g.restore(); }
	g.fillStyle = ink.finish === 'flat' ? ink.color : paintOf(g, overBox(...box, ink, () => far), ink.color, ink);
	g.fill(path);
}

/** Once per frame at most, and never during a stroke: what changed then is painted when the tools come back. */
export function makeHeads(root: () => HTMLElement | null) {
	let ink: Ink | null = null, frame = 0;
	const paint = () => {
		frame = 0;
		if (!ink || steppedAside()) return;
		const now = ink;
		ink = null;
		root()?.querySelectorAll<HTMLCanvasElement>('[data-head]').forEach(canvas => paintHead(canvas, now));
	};
	return {
		show: (next: Ink, now: boolean) => { ink = next; if (now) paint(); else frame ||= requestAnimationFrame(paint); },
		watch: () => { const off = onAway(away => { if (!away) paint(); }); return () => { off(); cancelAnimationFrame(frame); frame = 0; }; },
	};
}
