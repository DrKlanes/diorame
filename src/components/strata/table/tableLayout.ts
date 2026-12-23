// Where each layer goes in the real world, in metres (the table). The drawing rests on the table (y = 0), centred;
// layer 0 is the back and every index steps towards whoever looks (+Z). Gaps (empty layers) stay: the artist put them there.
// «Espacio»: a layer with a depth position stands at it instead of at its index.
import type { TableScene } from './bakeTable';

export type Placed = { layer: number; cx: number; cy: number; z: number; w: number; h: number };
export type Layout = { planes: Placed[]; width: number; height: number; depth: number; foot: number };   // foot: half as wide as the ink near the table

const feet = new WeakMap<TableScene, number>();
/** How far from the middle the ink of the lowest quarter reaches, in the drawing's units. */
function footOf(s: TableScene): number {
	let far = feet.get(s); if (far !== undefined) return far;
	far = 0; const mid = s.box.x + s.box.w / 2, floor = s.box.y + s.box.h * 0.75;
	for (const l of s.layers) {
		if (l.y + l.h < floor) continue;
		const c = document.createElement('canvas'), W = c.width = 96, H = c.height = 96, x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(l.canvas, 0, 0, W, H);
		const d = x.getImageData(0, 0, W, H).data;
		for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 60 && l.y + (Math.floor(i / W) + 0.5) / H * l.h > floor) far = Math.max(far, Math.abs(l.x + (i % W + 0.5) / W * l.w - mid));
	}
	feet.set(s, far); return far;
}

/** `side`: the drawing's long side, m. `depth`: front layer to back layer, as a share of that side. */
export function layoutOf(s: TableScene, side: number, depth: number): Layout {
	const m = side / Math.max(s.box.w, s.box.h);
	const at = (l: TableScene['layers'][number]) => l.position ?? l.index;
	const idx = s.layers.map(at), first = Math.min(...idx), span = Math.max(...idx) - first;
	const D = span ? depth * side : 0;
	const planes = s.layers.map((l, i) => ({
		layer: i,
		cx: (l.x + l.w / 2 - s.box.x - s.box.w / 2) * m,
		cy: (s.box.y + s.box.h - l.y - l.h / 2) * m,
		z: span ? ((at(l) - first) / span - 0.5) * D : 0,
		w: l.w * m, h: l.h * m,
	}));
	return { planes, width: s.box.w * m, height: s.box.h * m, depth: D, foot: footOf(s) * m };
}
