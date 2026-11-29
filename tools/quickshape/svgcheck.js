// QuickShape sheet through the real renderers (v3.26.110): Canvas (renderFrame, the HQ PNG pipeline) against the SVG
// export, cell by cell, with the svg-diff harness. In the dev page of svg-diff WITHOUT its own run:
//   node tools/quickshape/generate.mjs      (writes tools/quickshape/out/quickshape-lamina.dior)
//   http://localhost:3000/tools/svg-diff/?manual  → inject this file with a <script> → await __quickShapeSvgCheck()
// → { pass, cells: [...], selfCheck }.
//
// Each cell of the sheet is moved to the origin first: svg-diff's view is a square of `size` world units centred on
// (0, 0), and a cell outside it compares two empty images and «passes» (it did, the first time). So a cell passes only
// with ink in the Canvas reference AND ≤ 10 structural px (svg-diff's green). The stroke as drawn in the same cell
// (layer 1 of the sheet) is reported next to it, as the baseline of what that brush gives anyway.
//
// Self-check that must fail: a closed Tapered loop whose spine ends ON its start. renderPathShape.ts paints such a
// spine as a tap (a round dot, `isTaperedDot`), which is what QuickShape produced before its spine ran one segment
// past the seam — no ink where the loop should be.
window.__quickShapeSvgCheck = async ({ size = 400 } = {}) => {
	const H = await import('/tools/svg-diff/harness.ts');
	const G = await import('/src/utils/strokeGenerators.ts');
	const dior = await (await fetch('/tools/quickshape/out/quickshape-lamina.dior')).json();
	const CELL = 260;
	const centre = s => { const p = s.originalPoints ?? s.points; let x = 0, y = 0; for (const q of p) { x += q.x; y += q.y; } return [x / p.length, y / p.length]; };
	const groups = {};
	for (const s of dior.shapes) {
		const [x, y] = centre(s);
		const cx = Math.round(x / CELL), cy = Math.round(y / CELL);
		const k = `${cx},${cy}:${s.zIndex === 0 ? 'shape' : 'hand'}`;
		(groups[k] ??= { cx, cy, list: [] }).list.push(s);
	}
	const move = (s, dx, dy) => ({ ...s, zIndex: 0, points: s.points.map(p => ({ ...p, x: p.x - dx, y: p.y - dy })), originalPoints: s.originalPoints?.map(p => ({ ...p, x: p.x - dx, y: p.y - dy })) });
	const ink = m => m.data.reduce((a, v) => a + v, 0);
	const run = async (list, dx, dy) => { const [r] = await H.runScene(list.map(s => move(s, dx, dy)), size); return { px: r.structPx, ink: ink(r.reference), masks: r.masks }; };

	const cells = [];
	for (const k of Object.keys(groups).filter(k => k.endsWith(':shape'))) {
		const g = groups[k], dx = g.cx * CELL, dy = g.cy * CELL;
		const shape = await run(g.list, dx, dy);
		const hand = groups[`${g.cx},${g.cy}:hand`] ? await run(groups[`${g.cx},${g.cy}:hand`].list, dx, dy) : null;
		const s0 = g.list[0];
		cells.push({ cell: `${g.cx},${g.cy}`, brush: s0.brushMode ? `${s0.brushMode} ${s0.brushThickness}` : 'blob', shapes: g.list.length, shape, hand, ok: shape.ink > 0 && shape.px <= 10 && shape.masks === 0 });
	}

	// Self-check: the same Tapered loops with their spine closed exactly on its start.
	const tapered = cells.filter(c => c.brush.startsWith('tapered') && c.hand).map(c => groups[`${c.cell}:shape`]);
	let selfFailed = 0, selfTotal = 0;
	for (const g of tapered) {
		const s = g.list[0], o = s.originalPoints;
		const ends = Math.hypot(o[0].x - o[o.length - 1].x, o[0].y - o[o.length - 1].y);
		if (ends > 40) continue; // a line, not a loop
		const closed = [...o.slice(0, -1), { ...o[0] }];
		const bad = { ...s, originalPoints: closed, points: G.generateStrokeForMode('tapered', closed, s.brushThickness) };
		const r = await run([bad], g.cx * CELL, g.cy * CELL);
		selfTotal++;
		if (!(r.ink > 0 && r.px <= 10)) selfFailed++;
	}
	const selfCheck = { failsAsItShould: selfTotal > 0 && selfFailed === selfTotal, failed: selfFailed, of: selfTotal };
	return { pass: cells.length > 0 && cells.every(c => c.ok) && selfCheck.failsAsItShould, cells, bad: cells.filter(c => !c.ok), selfCheck };
};
