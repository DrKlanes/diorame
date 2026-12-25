// QuickShape sheet (v3.26.110): every case of F1 drawn by a synthetic hand and committed by the app's own code —
// recognizer (utils/quickShape.ts), live stroke (canvas/quickShapeGesture.ts), commit (canvas/commitStroke.ts) and
// the real reducer (ADD_QUICKSHAPE) — written as a .dior to open in the app («Abrir»). Bundled by generate.mjs.
//
// Layer 0: the shapes. Layer 1 (hidden): the strokes as drawn, to compare by showing it. The legend of the grid is in
// README.md. It also returns the checks: every case recognized as its kind, every «almost» case not recognized, and
// the seam of the closed Ink / Tapered outlines measured by nonzero winding (how Canvas and the SVG export fill them).
//
// F2 (v3.26.111), rows 8-10: Shift, the «Forma perfecta» switch and Esc, run through the gesture itself
// (canvas/quickShapeGesture.ts: trackQuickShape arms the timer, the timer snaps, then setQuickShapeShift /
// cancelQuickShape). Checked on the live stroke: square / circle by its box in the shape's own frame, lines on a
// multiple of 15°, Esc giving back exactly the samples drawn by hand.
import { appReducer } from '../../src/state/appReducer';
import { initialState } from '../../src/constants/initialState';
import { buildDiorData } from '../../src/utils/diorPayload';
import { DIOR_FORMAT_VERSION } from '../../src/utils/projectMeta';
import { recognizeQuickShape, adjustQuickShape, type QuickShape } from '../../src/utils/quickShape';
import { quickShapeStroke, createQuickShapeGesture, trackQuickShape, setQuickShapeShift, cancelQuickShape } from '../../src/components/strata/canvas/quickShapeGesture';
import type { CanvasHandlerEnv } from '../../src/components/strata/canvas/handlerEnv';
import { buildStrokeShapes } from '../../src/components/strata/canvas/commitStroke';
import type { AppState, BrushMode, Point, Shape } from '../../src/types/strataTypes';

type P = { x: number; y: number };
const CELL = 260;
const INK = '#1a1a1a';

const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const sample = (path: P[], noise = 1.5, seed = 1, gap = 5): Point[] => {
	const r = rng(seed);
	const out: Point[] = [];
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1], b = path[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / gap));
		for (let j = i === 1 ? 0 : 1; j <= n; j++) out.push({ x: a.x + (b.x - a.x) * j / n + (r() - 0.5) * 2 * noise, y: a.y + (b.y - a.y) * j / n + (r() - 0.5) * 2 * noise, pressure: 0.5 });
	}
	return out;
};
const rot = (p: P[], deg: number) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return p.map(q => ({ x: q.x * c - q.y * s, y: q.x * s + q.y * c })); };
const at = (p: P[], x: number, y: number) => p.map(q => ({ x: q.x + x, y: q.y + y }));
const rect = (w: number, h: number): P[] => [{ x: -w * 0.2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }, { x: -w / 2, y: -h / 2 }, { x: -w * 0.2 + 12, y: -h / 2 }];
const ell = (rx: number, ry: number): P[] => Array.from({ length: 121 }, (_, i) => { const t = -1.2 + 2 * Math.PI * i / 120; return { x: rx * Math.cos(t), y: ry * Math.sin(t) }; });

/** The shapes of F1, centred on the origin, as a hand would draw them. */
const SHAPES: { name: string; kind: 'line' | 'rect' | 'ellipse'; path: P[] }[] = [
	{ name: 'línea 30°', kind: 'line', path: [{ x: -90, y: 52 }, { x: 90, y: -52 }] },
	{ name: 'línea 2° → 0°', kind: 'line', path: rot([{ x: -100, y: 0 }, { x: 100, y: 0 }], 2) },
	{ name: 'rectángulo', kind: 'rect', path: rect(190, 120) },
	{ name: 'rectángulo 20°', kind: 'rect', path: rot(rect(180, 110), 20) },
	{ name: 'cuadrado (lados a 4 %)', kind: 'rect', path: rect(160, 154) },
	{ name: 'elipse', kind: 'ellipse', path: ell(100, 60) },
	{ name: 'círculo (ejes a 5 %)', kind: 'ellipse', path: ell(80, 76) },
];
const CLOSED = SHAPES.filter(s => s.kind !== 'line');

/** «Almost» shapes: none may be recognized. */
const ALMOST: { name: string; path: P[]; gap?: number }[] = [
	{ name: 'O de rotulación (30 px)', path: ell(10, 15), gap: 3.2 },
	{ name: 'l (30 px)', path: [{ x: 0, y: -15 }, { x: 1, y: 15 }], gap: 3.2 },
	{ name: 'D', path: [{ x: -50, y: -100 }, { x: -50, y: 100 }, ...Array.from({ length: 41 }, (_, i) => { const t = Math.PI / 2 - Math.PI * i / 40; return { x: -50 + 100 * Math.cos(t), y: 100 - 100 * Math.sin(t) - 100 }; })] },
	{ name: 'flecha', path: [{ x: -100, y: 0 }, { x: 100, y: 0 }, { x: 70, y: -25 }, { x: 100, y: 0 }, { x: 70, y: 25 }] },
	{ name: 'frase «mmm»', path: Array.from({ length: 81 }, (_, i) => ({ x: -100 + i * 2.5, y: 15 - 30 * Math.abs(Math.sin(i * Math.PI / 20)) })), gap: 3.5 },
	{ name: 'arco (sagita 15 %)', path: Array.from({ length: 41 }, (_, i) => ({ x: -100 + i * 5, y: -30 * Math.sin(Math.PI * i / 40) })) },
	{ name: 'L', path: [{ x: -60, y: -90 }, { x: -60, y: 90 }, { x: 70, y: 90 }] },
	{ name: 'triángulo', path: [{ x: 0, y: -90 }, { x: 90, y: 80 }, { x: -90, y: 80 }, { x: 0, y: -90 }] },
	{ name: 'garabato ida y vuelta', path: [{ x: -100, y: -6 }, { x: 100, y: -2 }, { x: -100, y: 2 }, { x: 100, y: 6 }] },
	{ name: 'espiral', path: Array.from({ length: 161 }, (_, i) => { const t = 4 * Math.PI * i / 160, r = 25 + 70 * i / 160; return { x: r * Math.cos(t), y: r * Math.sin(t) }; }) },
	{ name: 'zigzag', path: [{ x: -100, y: 30 }, { x: -50, y: -30 }, { x: 0, y: 30 }, { x: 50, y: -30 }, { x: 100, y: 30 }] },
];

type Tool = { label: string; tool: 'brush' | 'blob'; mode?: BrushMode; thickness?: number; smoothing?: boolean; organic?: boolean; symmetry?: boolean };
const ROWS: { tool: Tool; cases: typeof SHAPES }[] = [
	{ tool: { label: 'Ink 8', tool: 'brush', mode: 'ink', thickness: 8 }, cases: SHAPES },
	{ tool: { label: 'Uniform 8', tool: 'brush', mode: 'uniform', thickness: 8 }, cases: SHAPES },
	{ tool: { label: 'Tapered 8', tool: 'brush', mode: 'tapered', thickness: 8 }, cases: SHAPES },
	{ tool: { label: 'Ink 24', tool: 'brush', mode: 'ink', thickness: 24 }, cases: SHAPES },
	{ tool: { label: 'Tapered 24', tool: 'brush', mode: 'tapered', thickness: 24 }, cases: SHAPES },
	{ tool: { label: 'Blob limpio', tool: 'blob' }, cases: CLOSED },
	{ tool: { label: 'Blob suavizado', tool: 'blob', smoothing: true }, cases: CLOSED },
	{ tool: { label: 'Blob orgánico', tool: 'blob', organic: true }, cases: CLOSED },
];

const commitState = (t: Tool, layer: number): AppState => ({
	...initialState, tool: t.tool, brushMode: t.mode ?? 'ink', currentBrushThickness: t.thickness ?? 8,
	blobSmoothing: !!t.smoothing, brushSmoothing: { uniform: false, tapered: false, ink: false }, isOrganicMode: !!t.organic, isSymmetryEnabled: !!t.symmetry,
	palette: initialState.palette.map(() => INK), currentLayerIndex: layer,
});
const z = (layer: number) => layer * -150 || 0;
const pair = (r: { shapeOriginal: Shape; shapeMirrored?: Shape }) => r.shapeMirrored ? [r.shapeOriginal, r.shapeMirrored] : [r.shapeOriginal];

/** Nonzero winding number of a point against a polygon (how Canvas fill() and the SVG export resolve an outline). */
const winding = (p: P, poly: P[]) => {
	let w = 0;
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i], b = poly[(i + 1) % poly.length];
		const cross = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
		if (a.y <= p.y) { if (b.y > p.y && cross > 0) w++; } else if (b.y <= p.y && cross < 0) w--;
	}
	return w;
};

/** Points of the spine within 3 thicknesses of the seam, and ±25 % of the thickness across: are they all inked? */
const seamCheck = (spine: P[], outline: P[], th: number) => {
	const s0 = spine[0];
	let probes = 0, holes = 0;
	for (let i = 1; i < spine.length - 1; i++) {
		const q = spine[i];
		if (Math.hypot(q.x - s0.x, q.y - s0.y) > 3 * th) continue;
		const dx = spine[i + 1].x - spine[i - 1].x, dy = spine[i + 1].y - spine[i - 1].y, l = Math.hypot(dx, dy) || 1;
		for (const k of [-0.25, 0, 0.25]) {
			probes++;
			if (winding({ x: q.x - dy / l * k * th, y: q.y + dx / l * k * th }, outline) === 0) holes++;
		}
	}
	return { probes, holes };
};

export function buildSheet() {
	let s: AppState = { ...initialState, isWelcomeModalOpen: false, totalLayers: 2, palette: initialState.palette };
	const checks: { row: string; name: string; expected: string; got: string | null; seam?: { probes: number; holes: number } }[] = [];
	const add = (row: Tool, name: string, path: P[], x: number, y: number, expected: string | null, seed: number, gap?: number, adjust?: (s: QuickShape, grab: P) => QuickShape) => {
		const hand = sample(at(path, x, y), row.tool === 'blob' ? 2 : 1.5, seed, gap);
		const st = commitState(row, 0);
		const found = recognizeQuickShape(hand, { pxPerWorld: 1, closedOnly: row.tool === 'blob' });
		const rec = found && adjust ? adjust(found, hand[hand.length - 1]) : found;
		const handShapes = pair(buildStrokeShapes(hand, commitState(row, 1), z(1)));
		if (!rec) {
			checks.push({ row: row.label, name, expected: expected ?? 'null', got: null });
			s = appReducer(s, { type: 'ADD_SHAPES', payload: pair(buildStrokeShapes(hand, st, z(0))) });
			return;
		}
		const live = quickShapeStroke(rec, hand, st, 123.4);
		const shape = pair(buildStrokeShapes(live, st, z(0)));
		const c: (typeof checks)[number] = { row: row.label, name, expected: expected ?? 'null', got: rec.fit.kind };
		if (row.tool === 'brush' && rec.fit.kind !== 'line' && row.mode !== 'uniform') c.seam = seamCheck(live, shape[0].points, row.thickness!);
		checks.push(c);
		s = appReducer(s, { type: 'ADD_QUICKSHAPE', payload: { hand: [], shape } });
		s = appReducer(s, { type: 'ADD_SHAPES', payload: handShapes });
	};
	ROWS.forEach((row, r) => row.cases.forEach((c, i) => add(row.tool, c.name, c.path, (i - 3) * CELL, (r - 4) * CELL, c.kind, 10 * r + i + 1)));
	// Symmetry: an Ink rectangle and an ellipse right of the axis; their mirrors land left of it.
	const sym: Tool = { label: 'Simetría Ink 8', tool: 'brush', mode: 'ink', thickness: 8, symmetry: true };
	add(sym, 'rectángulo + espejo', rect(190, 120), 2 * CELL, 4 * CELL, 'rect', 91);
	add(sym, 'elipse + espejo', ell(100, 60), 3 * CELL, 4 * CELL, 'ellipse', 92);
	// Adjusting while held (adjustQuickShape): from where the pointer was at the snap (the last sample) to a new place.
	const adj: Tool = { label: 'Ajuste Ink 8', tool: 'brush', mode: 'ink', thickness: 8 };
	const around = (s: QuickShape, grab: P, turnDeg: number, k: number) => {
		if (s.fit.kind === 'line') return s;
		const { cx, cy } = s.fit, a = Math.atan2(grab.y - cy, grab.x - cx) + turnDeg * Math.PI / 180, r = k * Math.hypot(grab.x - cx, grab.y - cy);
		return adjustQuickShape(s, grab, { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
	};
	const ADJUST: { name: string; path: P[]; kind: string; adjust: (s: QuickShape, g: P) => QuickShape; want: (s: QuickShape) => boolean }[] = [
		{ name: 'rect girado 25° ×0,8', path: rect(190, 120), kind: 'rect', adjust: (s, g) => around(s, g, 25, 0.8), want: s => s.fit.kind === 'rect' && Math.abs(s.fit.angle * 180 / Math.PI - 25) < 1e-6 },
		{ name: 'rect girado 5° sin imán', path: rect(190, 120), kind: 'rect', adjust: (s, g) => around(s, g, 5, 1), want: s => s.fit.kind === 'rect' && Math.abs(s.fit.angle * 180 / Math.PI - 5) < 1e-6 },
		{ name: 'elipse girada 40° ×1,2', path: ell(90, 50), kind: 'ellipse', adjust: (s, g) => around(s, g, 40, 1.2), want: s => s.fit.kind === 'ellipse' && Math.abs(s.fit.angle * 180 / Math.PI - 40) < 1e-6 },
		{ name: 'círculo ×0,6 sigue círculo', path: ell(80, 76), kind: 'ellipse', adjust: (s, g) => around(s, g, 0, 0.6), want: s => s.fit.kind === 'ellipse' && s.fit.rx === s.fit.ry },
		{ name: 'línea: el final sigue', path: [{ x: -100, y: 0 }, { x: 100, y: 0 }], kind: 'line', adjust: (s, g) => adjustQuickShape(s, g, { x: g.x - 60, y: g.y + 90 }), want: s => s.fit.kind === 'line' && Math.abs(s.fit.a.x - s.start.x) < 1e-9 },
		{ name: 'línea a 43° sin imán', path: [{ x: -100, y: 0 }, { x: 100, y: 0 }], kind: 'line', adjust: (s, g) => { if (s.fit.kind !== 'line') return s; const L = Math.hypot(s.fit.b.x - s.fit.a.x, s.fit.b.y - s.fit.a.y), a = 43 * Math.PI / 180; return adjustQuickShape(s, g, { x: g.x + s.fit.a.x + L * Math.cos(a) - s.fit.b.x, y: g.y + s.fit.a.y + L * Math.sin(a) - s.fit.b.y }); }, want: s => s.fit.kind === 'line' && Math.abs(Math.atan2(s.fit.b.y - s.fit.a.y, s.fit.b.x - s.fit.a.x) * 180 / Math.PI - 43) < 1e-6 },
	];
	ADJUST.forEach((c, i) => {
		const before = checks.length;
		add(adj, c.name, c.path, (i - 3) * CELL, 7 * CELL, c.kind, 200 + i, undefined, c.adjust);
		const hand = sample(at(c.path, (i - 3) * CELL, 7 * CELL), 1.5, 200 + i);
		const s = recognizeQuickShape(hand, { pxPerWorld: 1 });
		if (checks.length > before && s && !c.want(c.adjust(s, hand[hand.length - 1]))) checks[checks.length - 1].got = 'ajuste MAL';
	});
	// F2: the gesture with a stand-in env and the timer captured (the timer IS the snap).
	const gesture = (t: Tool, perfect: boolean, hand: Point[], script: (env: CanvasHandlerEnv, move: (x: number, y: number, shift?: boolean) => void) => void): Point[] => {
		const g = globalThis as unknown as { setTimeout: unknown; clearTimeout: unknown };
		const saved = [g.setTimeout, g.clearTimeout];
		let fire: (() => void) | null = null;
		g.setTimeout = (fn: () => void) => { fire = fn; return 1; };
		g.clearTimeout = () => { fire = null; };
		try {
			const state = { ...commitState(t, 0), mode: 'drawing', quickShapeEnabled: true, quickShapePerfect: perfect } as AppState;
			const env = { state, quickShapeRef: { current: createQuickShapeGesture() }, currentPointsRef: { current: hand.slice() }, isDrawingRef: { current: true }, gestureRef: { current: { isPinching: false } }, organicPhaseRef: { current: 123.4 } } as unknown as CanvasHandlerEnv;
			const move = (x: number, y: number, shift = false) => { if (!trackQuickShape(env, x, y, x, y, 1, shift)) env.currentPointsRef.current.push({ x, y, pressure: 0.5 }); };
			const last = hand[hand.length - 1];
			trackQuickShape(env, last.x, last.y, last.x, last.y, 1);
			(fire as (() => void) | null)?.();
			script(env, move);
			return env.currentPointsRef.current;
		} finally { [g.setTimeout, g.clearTimeout] = saved; }
	};
	const frameBox = (pts: P[], angle: number) => {
		const c = Math.cos(-angle), sn = Math.sin(-angle), u = pts.map(q => q.x * c - q.y * sn), v = pts.map(q => q.x * sn + q.y * c);
		return { w: Math.max(...u) - Math.min(...u), h: Math.max(...v) - Math.min(...v) };
	};
	/** A circle's points all lie at one distance from their mean centre (the overlap repeats a few: excluded). Relative spread. */
	const roundness = (pts: P[]) => {
		const ring = pts.slice(0, pts.length - 2);
		const cx = ring.reduce((a, q) => a + q.x, 0) / ring.length, cy = ring.reduce((a, q) => a + q.y, 0) / ring.length;
		const d = ring.map(q => Math.hypot(q.x - cx, q.y - cy));
		return (Math.max(...d) - Math.min(...d)) / Math.max(...d);
	};
	const lineDeg = (pts: P[]) => { const a = pts[0], b = pts[pts.length - 1]; return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; };
	type Move = (x: number, y: number, shift?: boolean) => void;
	type F2 = { name: string; path: P[]; kind: 'line' | 'rect' | 'ellipse' | 'hand'; tool?: Tool; script: (env: CanvasHandlerEnv, move: Move, last: P) => void };
	const BLOB: Tool = { label: 'Blob', tool: 'blob' };
	const LINE24 = rot([{ x: -100, y: 0 }, { x: 100, y: 0 }], 24);
	const F2_ROWS: { label: string; perfect: boolean; cases: F2[] }[] = [
		{ label: 'Mayús Ink 8', perfect: false, cases: [
			{ name: 'rect → cuadrado', path: rect(190, 120), kind: 'rect', script: env => setQuickShapeShift(env, true) },
			{ name: 'rect 20° → cuadrado 20°', path: rot(rect(180, 110), 20), kind: 'rect', script: env => setQuickShapeShift(env, true) },
			{ name: 'elipse → círculo', path: ell(100, 60), kind: 'ellipse', script: env => setQuickShapeShift(env, true) },
			{ name: 'línea 24° → 30°', path: LINE24, kind: 'line', script: env => setQuickShapeShift(env, true) },
			{ name: 'ajuste girado + Mayús', path: rect(190, 120), kind: 'rect', script: (env, move, l) => { setQuickShapeShift(env, true); move(l.x + 40, l.y + 70, true); } },
			{ name: 'línea: final movido + Mayús', path: [{ x: -100, y: 0 }, { x: 100, y: 0 }], kind: 'line', script: (_e, move, l) => move(l.x - 80, l.y + 150, true) },
			{ name: 'Mayús y suelta → libre', path: rect(190, 120), kind: 'hand', script: env => { setQuickShapeShift(env, true); setQuickShapeShift(env, false); } },
		] },
		{ label: 'Interruptor Ink 8', perfect: true, cases: [
			{ name: 'rect → cuadrado', path: rect(190, 120), kind: 'rect', script: () => {} },
			{ name: 'rect 20° → cuadrado 20°', path: rot(rect(180, 110), 20), kind: 'rect', script: () => {} },
			{ name: 'elipse → círculo', path: ell(100, 60), kind: 'ellipse', script: () => {} },
			{ name: 'línea 24° → 30°', path: LINE24, kind: 'line', script: () => {} },
			{ name: 'ajuste conserva cuadrado', path: rect(190, 120), kind: 'rect', script: (_e, move, l) => move(l.x + 40, l.y + 70) },
			{ name: 'Blob rect → cuadrado', path: rect(190, 120), kind: 'rect', tool: BLOB, script: () => {} },
			{ name: 'Blob elipse → círculo', path: ell(100, 60), kind: 'ellipse', tool: BLOB, script: () => {} },
		] },
		{ label: 'Esc Ink 8', perfect: false, cases: [
			{ name: 'rect: Esc → a mano', path: rect(190, 120), kind: 'hand', script: env => { cancelQuickShape(env); } },
			{ name: 'rect ajustado: Esc, sigue a mano', path: rect(190, 120), kind: 'hand', script: (env, move, l) => { move(l.x + 40, l.y + 70); cancelQuickShape(env); move(l.x + 30, l.y + 40); move(l.x + 60, l.y + 60); } },
			{ name: 'elipse: Esc → a mano', path: ell(100, 60), kind: 'hand', script: env => { cancelQuickShape(env); } },
			{ name: 'línea: Esc → a mano', path: LINE24, kind: 'hand', script: env => { cancelQuickShape(env); } },
		] },
	];
	F2_ROWS.forEach((row, r) => row.cases.forEach((c, i) => {
		const t: Tool = c.tool ?? { label: row.label, tool: 'brush', mode: 'ink', thickness: 8 };
		const x = (i - 3) * CELL, y = (8 + r) * CELL;
		const hand = sample(at(c.path, x, y), t.tool === 'blob' ? 2 : 1.5, 300 + 10 * r + i);
		const found = recognizeQuickShape(hand, { pxPerWorld: 1, closedOnly: t.tool === 'blob' });
		const live = gesture(t, row.perfect, hand, (env, move) => c.script(env, move, hand[hand.length - 1]));
		let got: string | null = null;
		if (c.kind === 'hand') {
			// Esc: exactly the samples drawn by hand, then whatever came after. Shift released: the free shape again.
			const want = c.name.startsWith('Mayús') && found ? quickShapeStroke(found, hand, commitState(t, 0), 123.4) : hand;
			got = live.length >= want.length && want.every((q, k) => q.x === live[k].x && q.y === live[k].y) ? 'hand' : 'MAL';
		} else if (found) {
			const deg = lineDeg(live), b = frameBox(live, found.fit.kind === 'line' ? 0 : found.fit.angle);
			// Blob: the organic-free outline is spaced like the hand, so its box sits a sample short of the corners.
			const ok = c.kind === 'line' ? Math.abs(deg / 15 - Math.round(deg / 15)) < 1e-6 : c.kind === 'ellipse' && t.tool === 'brush' ? roundness(live) < 1e-9 : Math.abs(b.w - b.h) <= (t.tool === 'blob' ? 0.02 : 1e-6) * b.w;
			got = ok ? found.fit.kind : 'MAL';
		}
		checks.push({ row: row.label, name: c.name, expected: c.kind, got });
		s = appReducer(s, { type: 'ADD_QUICKSHAPE', payload: { hand: [], shape: pair(buildStrokeShapes(live, commitState(t, 0), z(0))) } });
		s = appReducer(s, { type: 'ADD_SHAPES', payload: pair(buildStrokeShapes(hand, commitState(t, 1), z(1))) });
	}));
	// «Almost»: must stay as drawn (Ink 6).
	const almost: Tool = { label: 'Casi (no deben)', tool: 'brush', mode: 'ink', thickness: 6 };
	ALMOST.forEach((a, i) => add(almost, a.name, a.path, (i % 6 - 3) * CELL, (5 + Math.floor(i / 6)) * CELL, null, 100 + i, a.gap));
	s = { ...s, hiddenLayers: [1], currentLayerIndex: 0, isDirty: false };
	const data = buildDiorData(s, 'QuickShape — lámina F1 + F2', { formatVersion: DIOR_FORMAT_VERSION, ...s.projectMeta, shapeCount: s.shapes.length, thumbnail: null });
	return { data, checks };
}
