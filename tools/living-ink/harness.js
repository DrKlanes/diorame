// «Tinta viva» harness (docs/tinta-viva.md). Inject in the dev page (npm run dev -- --open false → localhost:3000) with
// a <script src="/tools/living-ink/harness.js"> and call from the console. Scenes: node tools/living-ink/generate.mjs.
//
//   await __inkShow({ scene, t, ... })    one frame, drawn over the page to LOOK at it
//   await __inkStrip({ scene, crop, ... }) the same crop at several instants, side by side: the marks must walk
//   await __inkCost({ scene, ... })       ms per frame of the real render, effect off / continuous / 12 / 4, alternated
//   await __inkEngine({ scene })          ms of the arithmetic alone (no painting)
//   await __inkHash({ scene, ... })       SHA-256 of a frame (same frame, same result; off = the stroke of always)
//   __inkHide()
//
// Options: scene 'tinta-gorda' | 'trama-fina' | 'muestra' | 'tinta-600' | 'tinta-2000' | a URL; type (cinematicType, 'flat');
// on (true), force (1.9), mark (0.65), rate (12), t (seconds), zoom (1), pan, layer (0), scale (1), w, h, dark, fx (other FX on),
// camera (3D presets), exportFrame is not here: loops are checked through the real exports.
(() => {
	const sha = async (px) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', px))].map(b => b.toString(16).padStart(2, '0')).join('');
	// Through Function: Vite would resolve a plain import() when it serves this file, and the base branch has no such module.
	// This may be ANOTHER instance of the module than the app's (after an edit the dev server serves it as «…?t=…»):
	// good for its pure functions, not for reading what the app's render counted.
	const optional = (url) => new Function('u', 'return import(u)')(url).catch(() => null);
	const mods = async () => ({
		C: await import('/src/components/strata/StrataContext.tsx'),
		D: await import('/src/components/strata/canvas/drawSnapshot.ts'),
		// Missing on the base branch, where only the «off» hashes are taken (offcheck.mjs).
		F: await optional('/src/components/strata/canvas/livingInkFrame.ts'),
	});
	const scenes = new Map();
	const load = async (C, scene) => {
		const url = scene.includes('/') ? scene : `/tools/living-ink/out/${scene}.dior`;
		if (!scenes.has(url)) scenes.set(url, C.appReducer(C.initialState, { type: 'LOAD_PROJECT', payload: await (await fetch(url)).json() }));
		return scenes.get(url);
	};
	const byZ = (st) => {
		const m = new Map();
		for (const s of st.shapes) { if (!m.has(s.zIndex)) m.set(s.zIndex, []); m.get(s.zIndex).push(s); }
		return { shapesByZ: m, sortedZs: [...m.keys()].sort((a, b) => b - a) };
	};
	const stateOf = (st, o) => ({
		...st, mode: 'cinematic', cinematicType: o.type ?? 'flat', fxMasterEnabled: true, isDarkMode: !!o.dark,
		currentLayerIndex: o.layer ?? 0, drawingZoom: o.zoom ?? 1, drawingPan: o.pan ?? { x: 0, y: 0 }, isOnionSkinEnabled: false,
		postProcessingEnabled: { ...Object.fromEntries(Object.keys(st.postProcessingEnabled).map(k => [k, false])), ...(o.fx ?? {}), livingInk: o.on ?? true },
		postProcessing: { ...st.postProcessing, ...(o.pp ?? {}), livingInk: o.force ?? 1.9, livingInkRate: o.rate ?? 12, livingInkMark: o.mark ?? 0.65 },
		...(o.state ?? {}),
	});
	const optsOf = (st, o) => {
		const camera = o.camera ?? { x: 0, y: 0, z: (o.layer ?? 0) * -150, rotation: 0 };
		return {
			state: { ...st, camera }, ...byZ(st), waypoints: [], camera, seconds: o.t ?? 0,
			w: o.w ?? 1366, h: o.h ?? 1024, paperImg: null, risoGrain: null, grungeImg: null, particles: [], noiseCanvas: null, shapePattern: null,
			getActiveZ: (i) => i * -150,
		};
	};
	const overlay = () => {
		let cv = document.getElementById('ink-shot');
		if (!cv) {
			cv = document.createElement('canvas');
			cv.id = 'ink-shot';
			cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;max-width:100vw;max-height:100vh;background:#fff';
			document.body.appendChild(cv);
		}
		return cv;
	};
	window.__inkHide = () => document.getElementById('ink-shot')?.remove();

	const frame = async (o) => {
		const { C, D } = await mods();
		const st = stateOf(await load(C, o.scene ?? 'tinta-gorda'), o);
		return D.renderSnapshot(optsOf(st, o), o.scale ?? 1).canvas;
	};

	// The frame's own canvas, for a page that lays it out itself (compare.html).
	window.__inkFrame = frame;

	window.__inkShow = async (o = {}) => {
		const src = await frame(o);
		const c = o.crop ?? { x: 0, y: 0, w: src.width, h: src.height }, k = o.mag ?? 1;
		const cv = overlay();
		cv.width = c.w * k; cv.height = c.h * k;
		const ctx = cv.getContext('2d');
		ctx.imageSmoothingEnabled = k < 1;
		ctx.drawImage(src, c.x, c.y, c.w, c.h, 0, 0, cv.width, cv.height);
		return { w: src.width, h: src.height };
	};

	// The same crop at `n` instants `dt` apart (default: one step of the rhythm), in rows.
	window.__inkStrip = async (o = {}) => {
		const n = o.n ?? 6, dt = o.dt ?? 1 / 12, c = o.crop ?? { x: 0, y: 0, w: 1366, h: 1024 }, k = o.mag ?? 1, cols = o.cols ?? 1;
		const cv = overlay();
		cv.width = c.w * k * cols; cv.height = c.h * k * Math.ceil(n / cols);
		const ctx = cv.getContext('2d');
		for (let i = 0; i < n; i++) {
			const src = await frame({ ...o, t: (o.t ?? 0) + i * dt });
			ctx.drawImage(src, c.x, c.y, c.w, c.h, (i % cols) * c.w * k, Math.floor(i / cols) * c.h * k, c.w * k, c.h * k);
		}
		return { n, dt };
	};

	window.__inkHash = async (o = {}) => {
		const src = await frame(o);
		return (await sha(src.getContext('2d').getImageData(0, 0, src.width, src.height).data)).slice(0, 16);
	};

	// The real render, one session per variant, alternated frame by frame so the machine's mood hits them alike.
	// Each frame is another instant (1/60 s apart): continuous recomputes every frame, 12 and 4 when their step comes.
	window.__inkCost = async (o = {}) => {
		const { C, D } = await mods();
		const base = await load(C, o.scene ?? 'tinta-600');
		const variants = [['off', { on: false }], ['continua', { rate: 0 }], ['12', { rate: 12 }], ['4', { rate: 4 }]];
		const runs = variants.map(([name, v]) => {
			// Its own copies of the strokes (same outlines): what the effect keeps per stroke is kept per variant, as in
			// the app, where one drawing is painted at one rhythm.
			const opts = optsOf(stateOf({ ...base, shapes: base.shapes.map(sh => ({ ...sh })) }, { ...o, ...v }), o);
			return { name, opts, session: D.createSnapshotSession(opts, o.scale ?? 1), ms: [] };
		});
		const frames = o.frames ?? 60;
		for (let i = -5; i < frames; i++) {
			for (const r of runs) {
				r.opts.seconds = 10 + i / 60;
				const t0 = performance.now();
				const out = r.session.render();
				// Flush: without reading a pixel the raster is still queued when the clock stops.
				if (o.flush !== false) out.canvas.getContext('2d').getImageData(0, 0, 1, 1);
				const ms = performance.now() - t0;
				if (i >= 0) r.ms.push(ms);
			}
			if (i % 10 === 0) await new Promise(res => setTimeout(res));
		}
		const out = { scene: o.scene ?? 'tinta-600', shapes: base.shapes.length, frames };
		for (const r of runs) {
			const s = [...r.ms].sort((a, b) => a - b);
			out[r.name] = { median: +s[s.length >> 1].toFixed(2), p90: +s[Math.floor(s.length * 0.9)].toFixed(2), max: +s[s.length - 1].toFixed(2) };
			r.session.release();
		}
		return out;
	};

	// The arithmetic alone: the moving widths and the outline of every stroke, nothing painted.
	window.__inkEngine = async (o = {}) => {
		const { C, F } = await mods();
		const st = await load(C, o.scene ?? 'tinta-600');
		const project = (x, y, out) => { out.x = x + 700; out.y = y + 500; out.scale = 1; out.opacity = 1; };
		let animated = 0;
		const pass = (rate, i) => {
			const fr = F.inkFrameOf(stateOf(st, { rate }), 10 + i / 60);
			animated = 0;
			const t0 = performance.now();
			for (const s of st.shapes) if (F.livingInkPoints(s, fr, Math.round(Math.abs(s.zIndex / 150)), 1, project, 1400, 1000)) animated++;
			return performance.now() - t0;
		};
		pass(0, -1);
		const med = (a) => +[...a].sort((x, y) => x - y)[a.length >> 1].toFixed(2);
		const cont = [], held = [];
		for (let i = 0; i < 40; i++) { cont.push(pass(0, i)); }
		pass(12, 0);
		for (let i = 0; i < 40; i++) { held.push(pass(12, 0)); }
		return { scene: o.scene ?? 'tinta-600', strokes: st.shapes.length, points: st.shapes.reduce((a, s) => a + s.points.length, 0), animated, recomputeMs: med(cont), outlineOnlyMs: med(held) };
	};
})();
