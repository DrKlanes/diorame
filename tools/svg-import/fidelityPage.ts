// The browser half of fidelity.mjs: the SVG as Chrome draws it next to the Blobs Diorame makes of it.
import { drawSmoothLine } from '../../src/utils/canvasUtils';
import { DRAWING_WEIGHT, SHAPE_WEIGHT } from '../../src/constants/svgImport';
import { inkBox, readSvg, readToSize } from '../../src/utils/svgRead/index';
import { Reader } from '../../src/utils/svgRead/walk';
import { parseXml } from '../../src/utils/svgRead/xml';

const canvasOf = (w: number, h: number) => {
	const c = document.createElement('canvas');
	c.width = w; c.height = h;
	const ctx = c.getContext('2d', { willReadFrequently: true })!;
	ctx.fillStyle = '#fff';
	ctx.fillRect(0, 0, w, h);
	return { c, ctx };
};

export async function compare(text: string, long: number, side: number, most: number) {
	const reader = new Reader(parseXml(text));
	const win = reader.window();
	const { items, scale } = readToSize(reader, side);
	const t0 = performance.now();
	const out = readSvg(text, { side, budget: DRAWING_WEIGHT, most, oneLayer: most === 1 });
	const ms = Math.round(performance.now() - t0);
	if (out.kind !== 'ok' || !win) return { kind: out.kind, count: 'count' in out ? out.count : undefined, lost: 'lost' in out ? out.lost : undefined, ms };
	const view = win.box, px = long / Math.max(view.w, view.h);
	const W = Math.round(view.w * px), H = Math.round(view.h * px);

	const native = canvasOf(W, H), ours = canvasOf(W, H);
	const url = URL.createObjectURL(new Blob([text.replace(/<foreignObject[\s\S]*?<\/foreignObject>/g, '')], { type: 'image/svg+xml' }));
	const img = new Image();
	img.src = url;
	await img.decode();
	native.ctx.drawImage(img, 0, 0, W, H);
	URL.revokeObjectURL(url);

	// From units of Diorame back to pixels of the page: what readToSize multiplied by, undone.
	const box = inkBox(items), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
	const all = out.layers.flat();
	const total = (box[2] - box[0] > box[3] - box[1] ? box[2] - box[0] : box[3] - box[1]) * scale;
	const perUnit = (() => { const one = new Reader(parseXml(text)).read(1); const b = inkBox(one); return Math.max(b[2] - b[0], b[3] - b[1]) / total; })();
	const ox = cx * scale * perUnit - view.x, oy = cy * scale * perUnit - view.y;
	for (const b of all) {
		const pts = [];
		for (let i = 0; i < b.xy.length; i += 2) pts.push({ x: (b.xy[i] * perUnit + ox) * px, y: (b.xy[i + 1] * perUnit + oy) * px });
		drawSmoothLine(ours.ctx, pts);
		ours.ctx.fillStyle = b.color;
		ours.ctx.fill();
	}
	const a = native.ctx.getImageData(0, 0, W, H), o = ours.ctx.getImageData(0, 0, W, H);
	const off = new Uint8Array(W * H);
	let differ = 0, ink = 0;
	for (let i = 0; i < W * H; i++) {
		const d = Math.max(Math.abs(a.data[i * 4] - o.data[i * 4]), Math.abs(a.data[i * 4 + 1] - o.data[i * 4 + 1]), Math.abs(a.data[i * 4 + 2] - o.data[i * 4 + 2]));
		if (d > 64) { off[i] = 1; differ++; }
		if (a.data[i * 4] + a.data[i * 4 + 1] + a.data[i * 4 + 2] < 750) ink++;
	}
	// An edge that falls half a pixel aside differs in a line one pixel wide; a missing or misplaced shape, in blocks.
	let blocks = 0;
	const mark = canvasOf(W, H);
	mark.ctx.globalAlpha = 0.25;
	mark.ctx.drawImage(native.c, 0, 0);
	const md = mark.ctx.getImageData(0, 0, W, H);
	for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
		const i = y * W + x;
		if (!off[i]) continue;
		const whole = off[i - 1] && off[i + 1] && off[i - W] && off[i + W] && off[i - W - 1] && off[i - W + 1] && off[i + W - 1] && off[i + W + 1];
		if (whole) blocks++;
		md.data[i * 4] = 255; md.data[i * 4 + 1] = whole ? 0 : 160; md.data[i * 4 + 2] = 0;
	}
	mark.ctx.putImageData(md, 0, 0);
	const sheet = canvasOf(W * 3 + 40, H);
	[native.c, ours.c, mark.c].forEach((c, i) => sheet.ctx.drawImage(c, i * (W + 20), 0));
	const points = all.reduce((n, b) => n + b.xy.length / 2, 0);
	return { kind: out.kind, layers: out.layers.length, shapes: all.length, points, weight: points + all.length * SHAPE_WEIGHT, differ, blocks, inkShare: +(ink / (W * H)).toFixed(3), lost: out.lost, ms, png: sheet.c.toDataURL('image/png') };
}
