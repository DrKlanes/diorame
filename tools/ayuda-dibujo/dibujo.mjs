// The drawing of the help's little scenes, out of a .dior: `node tools/ayuda-dibujo/dibujo.mjs file.dior outDir`, and what it writes goes to
// src/components/strata/newui/help/drawing/. Each plane, a picture with nothing behind; the loose figure, its paths, so that its inks and its light
// can change. What is what, in PARTS (or in the PARTS of the environment, as JSON); the second palette, in OTHER. The pictures of drawing/fx/ are
// captures of the app's CINEMA with each effect on, over the same drawing: they are not made here.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [, , file, out] = process.argv;
mkdirSync(out, { recursive: true });
const dior = JSON.parse(readFileSync(file, 'utf8')), layer = n => dior.shapes.filter(s => s.zIndex === -150 * n);
/** `frame`: what is seen of the drawing, in its own px. Around it, `BLEED` more, for the camera. `aside`: how far a plane is moved, so that it does not cross
 *  the figure (px of the drawing). */
const PARTS = JSON.parse(process.env.PARTS ?? 'null') ?? { back: 0, middle: 1, figure: 2, near: 3, front: 4, frame: { x: -137, y: 8, w: 1700 }, aside: { front: [-118, 0] }, swap: ['#ed8d51', '#8569cd'],
	// An ink that is both in the figure and in one of the planes, for when it changes in all of them.
	shared: { plane: 'middle', ink: '#ffffff' },
	// Of the figure, its parts by their place in figure.json: its largest form, the ones that what is painted inside stays in, and the ones that move in
	// an animation, from where and to what size (in its own px, around its centre). And its inks by their place in the palette: at night, and on dark
	// paper.
	body: 0, holds: [0, 1, 28], bends: [{ parts: [0, 21, 22, 23], from: [0, -14], to: [1.14, .8] }, { parts: [28], from: [-7.5, 38], to: [.68, 1] }], night: { 1: 10 }, onPaper: { 1: '#4261a1' } };
const W = 276, H = 146, BLEED = 1.24, SHARP = 2.4;
const PRIMARY = dior.palette, OTHER = JSON.parse(process.env.OTHER ?? '[]');
const change = kind => c => kind === 'swap' ? (c.toLowerCase() === PARTS.swap[0].toLowerCase() ? PARTS.swap[1] : c) : kind === 'other' && OTHER.length ? OTHER[PRIMARY.findIndex(p => p.toLowerCase() === c.toLowerCase())] ?? c : c;
const b = await chromium.launch(), p = await b.newPage();
const paint = (shapes, frame, w, h) => p.evaluate(({ shapes, frame, w, h }) => {
	const c = document.createElement('canvas'); c.width = w; c.height = h;
	const g = c.getContext('2d'), k = w / frame.w; g.setTransform(k, 0, 0, k, w / 2 - frame.x * k, h / 2 - frame.y * k);
	for (const s of shapes) { g.globalCompositeOperation = s.e ? 'destination-out' : s.i ? 'source-atop' : s.b ? 'destination-over' : 'source-over'; g.fillStyle = s.c; g.beginPath(); for (const [x, y] of s.p) g.lineTo(x, y); g.closePath(); g.fill(); }
	return c.toDataURL('image/webp', .84);
}, { shapes, frame, w, h });
const light = (shapes, to) => shapes.map(s => ({ p: s.points.map(q => [q.x, q.y]), c: to(s.color), e: s.isEraser, i: s.isDrawInside, b: s.isDrawBehind }));
for (const name of ['back', 'middle', 'near', 'front']) for (const kind of ['', 'swap', 'other']) {
	if (kind === 'swap' && name === 'back') continue;
	if (kind === 'swap' && !layer(PARTS[name]).some(s => s.color.toLowerCase() === PARTS.swap[0].toLowerCase())) continue;
	if (kind === 'other' && !OTHER.length) continue;
	const [ax, ay] = PARTS.aside[name] ?? [0, 0];
	const url = await paint(light(layer(PARTS[name]), change(kind)), { x: PARTS.frame.x - ax, y: PARTS.frame.y - ay, w: PARTS.frame.w * BLEED }, Math.round(W * BLEED * SHARP), Math.round(H * BLEED * SHARP));
	writeFileSync(`${out}/${name}${kind && `-${kind}`}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
// The figure, around its centre, in a box of 100 by 84: what the scenes have for it.
const F = layer(PARTS.figure), all = F.flatMap(s => s.points), xs = all.map(q => q.x), ys = all.map(q => q.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(100 / (x1 - x0), 84 / (y1 - y0));
const thin = pts => { // Douglas and Peucker, .12 of 100
	const keep = new Set([0, pts.length - 1]), go = (a, z) => { let far = 0, at = -1; const [ax, ay] = pts[a], [zx, zy] = pts[z], L = Math.hypot(zx - ax, zy - ay) || 1; for (let i = a + 1; i < z; i++) { const d = Math.abs((pts[i][0] - ax) * (zy - ay) - (pts[i][1] - ay) * (zx - ax)) / L || Math.hypot(pts[i][0] - ax, pts[i][1] - ay); if (d > far) { far = d; at = i; } } if (far > .12) { keep.add(at); go(a, at); go(at, z); } };
	go(0, pts.length - 1); return pts.filter((_, i) => keep.has(i));
};
let order = [];
for (const s of F) { const pts = thin(s.points.map(q => [(q.x - (x0 + x1) / 2) * k, (q.y - (y0 + y1) / 2) * k])).map(q => q.map(v => +v.toFixed(1))); const one = { ink: PRIMARY.findIndex(c => c.toLowerCase() === s.color.toLowerCase()), ...(s.isDrawInside && { inside: true }), at: pts }; s.isDrawBehind ? order.unshift(one) : order.push(one); }
const S = W / PARTS.frame.w, { plane, ink: common } = PARTS.shared, onScene = q => [+(W / 2 + (q.x - PARTS.frame.x) * S).toFixed(1), +(H / 2 + (q.y - PARTS.frame.y) * S).toFixed(1)];
const shared = layer(PARTS[plane]).filter(s => s.color.toLowerCase() === common).map(s => { const pts = thin(s.points.map(onScene)); return pts; }).filter(pts => pts.some(([x, y]) => x > -10 && x < W + 10 && y > -10 && y < H + 10));
writeFileSync(`${out}/figure.json`, JSON.stringify({
	width: +((x1 - x0) * k).toFixed(1), height: +((y1 - y0) * k).toFixed(1), body: PARTS.body, holds: PARTS.holds, bends: PARTS.bends,
	home: { x: +(W / 2 + ((x0 + x1) / 2 - PARTS.frame.x) * S).toFixed(1), y: +(H / 2 + ((y0 + y1) / 2 - PARTS.frame.y) * S).toFixed(1), k: +(S / k).toFixed(3) },
	shared: { ink: PRIMARY.findIndex(c => c.toLowerCase() === common), at: shared }, inks: { swap: PRIMARY.findIndex(c => c.toLowerCase() === PARTS.swap[1].toLowerCase()), night: PARTS.night, onPaper: PARTS.onPaper }, parts: order,
}));
await b.close();
