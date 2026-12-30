// The drawing of the help's little scenes, out of a .dior: `node tools/ayuda-dibujo/dibujo.mjs file.dior outDir`, and what it writes goes to
// src/components/strata/newui/help/drawing/. Each plane, a picture with nothing behind; the loose figure, its paths, so that its inks and its light
// can change. What is what, in PARTS (or in the PARTS of the environment, as JSON); the second palette, in OTHER. The pictures of drawing/fx/ are
// captures of the app's CINEMA with each effect on, over the same drawing: they are not made here.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [, , file, out] = process.argv;
mkdirSync(out, { recursive: true });
const dior = JSON.parse(readFileSync(file, 'utf8')), layer = n => dior.shapes.filter(s => s.zIndex === -150 * n);
/** `frame`: what is seen of the drawing, in its own px. Around it, `BLEED` more, for the camera. */
const PARTS = JSON.parse(process.env.PARTS ?? 'null') ?? { back: 0, middle: 2, near: 3, front: 4, figure: 5, frame: { x: 190, y: 40, w: 1500 }, swap: ['#42AA6C', '#F5DB6A'],
	// Of the figure, its parts by their place in figure.json: one of its sides, the ones that fold and from where (100 wide, around its centre), and
	// its inks by their place in the palette: over the drawing (`air`), at night, and on dark paper.
	side: 12, bends: { parts: [0, 12], from: [8, -14] }, air: { 12: 23 }, night: { 9: 12, 12: 13 }, onPaper: { 9: '#5ba3d3', 12: '#b2e0e1' } };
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
	const url = await paint(light(layer(PARTS[name]), change(kind)), { ...PARTS.frame, w: PARTS.frame.w * BLEED }, Math.round(W * BLEED * SHARP), Math.round(H * BLEED * SHARP));
	writeFileSync(`${out}/${name}${kind && `-${kind}`}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
// The figure, 100 wide, around its centre.
const F = layer(PARTS.figure), all = F.flatMap(s => s.points), xs = all.map(q => q.x), ys = all.map(q => q.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = 100 / (x1 - x0);
const thin = pts => { // Douglas and Peucker, .12 of 100
	const keep = new Set([0, pts.length - 1]), go = (a, z) => { let far = 0, at = -1; const [ax, ay] = pts[a], [zx, zy] = pts[z], L = Math.hypot(zx - ax, zy - ay) || 1; for (let i = a + 1; i < z; i++) { const d = Math.abs((pts[i][0] - ax) * (zy - ay) - (pts[i][1] - ay) * (zx - ax)) / L || Math.hypot(pts[i][0] - ax, pts[i][1] - ay); if (d > far) { far = d; at = i; } } if (far > .12) { keep.add(at); go(a, at); go(at, z); } };
	go(0, pts.length - 1); return pts.filter((_, i) => keep.has(i));
};
let order = [];
for (const s of F) { const pts = thin(s.points.map(q => [(q.x - (x0 + x1) / 2) * k, (q.y - (y0 + y1) / 2) * k])).map(q => q.map(v => +v.toFixed(1))); const one = { ink: PRIMARY.findIndex(c => c.toLowerCase() === s.color.toLowerCase()), ...(s.isDrawInside && { inside: true }), at: pts }; s.isDrawBehind ? order.unshift(one) : order.push(one); }
writeFileSync(`${out}/figure.json`, JSON.stringify({
	height: +((y1 - y0) * k).toFixed(1), body: order.findIndex((_, i) => order[i + 1]?.inside), side: PARTS.side, bends: PARTS.bends,
	inks: { swap: PRIMARY.findIndex(c => c.toLowerCase() === PARTS.swap[1].toLowerCase()), air: PARTS.air, night: PARTS.night, onPaper: PARTS.onPaper }, parts: order,
}));
await b.close();
