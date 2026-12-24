// Scenes for «Tinta viva» (docs/tinta-viva.md), bundled and run by generate.mjs. The strokes go through the app's own
// Ink generator, so their outlines are real ones.
import { generateInkStroke, inkSeedFor } from '../../src/utils/strokeGenerators';
import { PALETTE_PRIMARY } from '../../src/constants/palette';

const BASE_DEPTH_STEP = 150;
const INKS = PALETTE_PRIMARY.map(c => c.hex).filter(h => h.toUpperCase() !== '#FFFFFF');
type P = { x: number; y: number };

// mulberry32: the same seed always gives the same scene.
const rng = (seed: number) => () => {
	seed |= 0; seed = seed + 0x6D2B79F5 | 0;
	let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
	t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
	return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const round = (pts: P[]) => pts.map(p => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }));

let count = 0;
const ink = (original: P[], thickness: number, layer: number, color: string, seed?: number) => {
	const spine = round(original);
	const inkSeed = seed ?? inkSeedFor(spine);
	return {
		id: `ink-${count++}`,
		points: round(generateInkStroke(spine, thickness, inkSeed)),
		color,
		zIndex: layer * -BASE_DEPTH_STEP,
		isEraser: false, isDrawInside: false, isDrawBehind: false,
		originalPoints: spine,
		brushThickness: thickness,
		brushMode: 'ink',
		inkSeed,
	};
};

/** A curve sampled every ~4 px, as a hand leaves it. */
const curve = (f: (t: number) => P, from: number, to: number): P[] => {
	const fine: P[] = [];
	for (let i = 0; i <= 2000; i++) fine.push(f(from + (to - from) * i / 2000));
	const out = [fine[0]];
	for (const p of fine) if (Math.hypot(p.x - out[out.length - 1].x, p.y - out[out.length - 1].y) >= 4) out.push(p);
	return out;
};

// A pen-like spine of `n` points ~4 px apart, with a curvature that drifts.
const wander = (r: () => number, n: number, halfW: number, halfH: number): P[] => {
	let x = (r() * 2 - 1) * halfW, y = (r() * 2 - 1) * halfH;
	let a = r() * Math.PI * 2, turn = (r() - 0.5) * 0.08;
	const step = 3 + r() * 2.5;
	const pts: P[] = [];
	for (let i = 0; i < n; i++) {
		pts.push({ x, y });
		turn = Math.max(-0.12, Math.min(0.12, turn + (r() - 0.5) * 0.03));
		a += turn;
		x += Math.cos(a) * step; y += Math.sin(a) * step;
	}
	return pts;
};

const file = (name: string, shapes: unknown[], layers: number, extra: Record<string, unknown> = {}) => {
	const now = new Date().toISOString();
	return {
		name,
		data: {
			meta: { formatVersion: 2, projectId: name, version: 0, createdAt: now, updatedAt: null, derivedFrom: null, shapeCount: shapes.length, thumbnail: null },
			shapes,
			palette: PALETTE_PRIMARY.map(c => c.hex),
			totalLayers: layers,
			isDarkMode: false,
			hiddenLayers: [], locked3DLayers: [],
			projectName: name,
			tool: 'brush', brushMode: 'ink', activePaletteId: 'primary',
			cinematicType: 'flat',
			// Opened in the app, «Tinta viva» is already on: go to Cine and it walks. The instruments set their own.
			fxMasterEnabled: true,
			postProcessingEnabled: { livingInk: true },
			...extra,
		},
	};
};

/** A few thick strokes: long waves, a spiral, joined loops, a zigzag with sharp corners, short dashes. */
export function thickScene() {
	count = 0;
	const [a, b, c, d] = [INKS[0], INKS[4 % INKS.length], INKS[9 % INKS.length], INKS[14 % INKS.length]];
	const shapes = [
		ink(curve(t => ({ x: -560 + 1120 * t, y: -300 + 46 * Math.sin(t * 9) }), 0, 1), 26, 0, a),
		ink(curve(t => ({ x: -560 + 1120 * t, y: 320 + 60 * Math.sin(t * 6 + 1) }), 0, 1), 34, 0, a),
		ink(curve(t => ({ x: -330 + (20 + 17 * t) * Math.cos(t), y: 20 + (20 + 17 * t) * Math.sin(t) }), 0, 11), 18, 1, b),
		ink(curve(t => ({ x: 40 + 62 * t - 46 * Math.sin(t * 2), y: -40 - 70 * Math.cos(t * 2) + 70 }), 0, 8.2), 13, 1, c),
		ink([{ x: 60, y: 210 }, { x: 150, y: 120 }, { x: 240, y: 215 }, { x: 330, y: 118 }, { x: 420, y: 212 }, { x: 510, y: 120 }].flatMap((p, i, all) =>
			i === 0 ? [p] : curve(t => ({ x: all[i - 1].x + (p.x - all[i - 1].x) * t, y: all[i - 1].y + (p.y - all[i - 1].y) * t }), 0, 1).slice(1)), 20, 2, d),
		...[0, 1, 2, 3, 4, 5].map(i => ink(curve(t => ({ x: -520 + i * 70 + 46 * t, y: -120 + 30 * t + 8 * Math.sin(t * 5) }), 0, 1), 13, 2, d)),
		ink(curve(t => ({ x: -470 + 320 * t, y: 190 + 26 * Math.sin(t * 14) }), 0, 1), 13, 2, b),
	];
	return file('tinta-gorda', shapes, 3, { layerRenderModes: { 0: 'grad' } });
}

// The drawing of the sample Moisés approved (muestra-sin-grano.html): its strokes, its curve through them, its seeds
// and its thickness, moved to the centre of the app's sheet (the sample's canvas is 680 × 300). compare.html puts the
// app and the sample side by side on it.
const SAMPLE_DOG: number[][][] = [[[262,92],[275,55],[300,30],[350,22],[395,28],[425,60],[440,100]],[[440,100],[470,112],[505,140],[535,168]],[[262,92],[240,130],[225,175],[238,205],[275,200],[300,180],[308,130],[306,80]],[[306,80],[320,150],[350,195],[400,228],[455,245],[510,240],[535,205],[535,168]],[[372,98],[373,130]],[[395,98],[399,130]],[[530,168],[495,175],[475,205],[474,240]],[[240,130],[180,132],[115,152],[90,172],[86,220],[100,285]],[[134,285],[136,240],[200,246],[262,226],[272,285]],[[350,197],[348,240],[354,285]]];
const sampleHash = (n: number) => { n = (n + 0x9e3779b9) | 0; n = Math.imul(n ^ (n >>> 16), 0x85ebca6b); n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35); return (n ^ (n >>> 16)) >>> 0; };
const sampleCurve = (k: number[][]): P[] => {
	const o: number[][] = [];
	for (let i = 0; i < k.length - 1; i++) {
		const a = k[Math.max(0, i - 1)], b = k[i], c = k[i + 1], d = k[Math.min(k.length - 1, i + 2)];
		for (let j = 0; j < 8; j++) {
			const t = j / 8, f = (m: number) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t);
			o.push([f(0), f(1)]);
		}
	}
	o.push(k[k.length - 1]);
	return o.map(p => ({ x: p[0] - 340, y: p[1] - 150 }));
};
export function sampleScene(thickness = 8) {
	count = 0;
	return file('muestra', SAMPLE_DOG.map((k, i) => ink(sampleCurve(k), thickness, 0, '#222222', sampleHash(i * 91 + 7))), 1);
}

/** A fine hatch: two fields of thin parallel strokes crossed, with a few medium contours on top. */
export function hatchScene() {
	count = 0;
	const r = rng(4242);
	const shapes: unknown[] = [];
	const field = (layer: number, angle: number, n: number, color: string, thMin: number, thMax: number) => {
		const ca = Math.cos(angle), sa = Math.sin(angle);
		for (let i = 0; i < n; i++) {
			const off = -420 + 840 * (i + r() * 0.6) / n, len = 260 + r() * 520, start = -len / 2 + (r() - 0.5) * 300;
			const bow = (r() - 0.5) * 30;
			shapes.push(ink(curve(t => {
				const along = start + len * t, across = off + bow * Math.sin(t * Math.PI);
				return { x: along * ca - across * sa, y: along * sa + across * ca };
			}, 0, 1), thMin + r() * (thMax - thMin), layer, color));
		}
	};
	field(0, 0.5, 150, INKS[2 % INKS.length], 2, 4);
	field(1, -0.8, 150, INKS[0], 2, 5);
	for (let i = 0; i < 24; i++) shapes.push(ink(wander(r, 120, 480, 300), 6 + r() * 4, 2, INKS[7 % INKS.length]));
	return file('trama-fina', shapes, 3);
}

/** `strokes` Ink strokes of 150 points each over six layers: the load for measuring. */
export function loadScene(strokes: number) {
	count = 0;
	const r = rng(strokes * 31 + 7);
	const shapes = [];
	for (let i = 0; i < strokes; i++) {
		shapes.push(ink(wander(r, 150, 620, 420), Math.round(6 + r() * 14), Math.floor(i * 6 / strokes), INKS[Math.floor(r() * INKS.length)]));
	}
	return file(`tinta-${strokes}`, shapes, 6);
}
