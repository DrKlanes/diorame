// Layer cache of the live DRAW loop (canvas/drawLayerCache.ts, v3.31.68). __layerCacheCheck(): a scripted DRAW session is
// rendered twice through renderFrame as the live canvas does, with the cache and without it, and every frame is compared:
// 0 px everywhere. The states come from the real reducer. Self-check: a shape changed IN PLACE (which the app never does)
// must leave the cached frame stale, or the instrument is not looking at the cache. Needs the scenes of generate.mjs.
// { gpu: true }: the same on the accelerated canvas. Reading a GPU canvas dozens of times makes Chrome create the next ones
// without GPU, so there every 3rd frame is kept as a canvas, subtracted on the GPU, and read ONCE: worst level, not pixels. At rest: ≤ 2 levels. Under a live stroke the GPU smooths
// two crossing edges differently when one of them is already a picture (tens of px along the stroke, gone on release): reported.
window.__layerCacheCheck = async ({ w = 900, h = 680, only = null, gpu = false } = {}) => {
	const { appReducer } = await import('/src/state/appReducer.ts');
	const { initialState } = await import('/src/constants/initialState.ts');
	const { renderFrame } = await import('/src/components/strata/canvas/renderPipeline.ts');
	const { drawLayerCacheFlag: flag, drawLayerCacheStats: stats } = await import('/src/components/strata/canvas/drawLayerCache.ts');
	await Promise.all([...document.fonts].map(f => f.load().catch(() => null)));
	const load = async (url) => ({ ...appReducer(initialState, { type: 'LOAD_PROJECT', payload: await (await fetch(url)).json() }), mode: 'drawing', isWelcomeModalOpen: false });
	const scenes = {
		example: await load('/examples/diorame_onboarding.dior'),
		stress6L: await load('/tools/draw-stress/out/stress-500-6L.dior'),
		text: await load('/tools/svg-diff/fixtures/text-legacy-v3.17.55.dior'),
	};
	const curve = (n, dx = 0) => Array.from({ length: n }, (_, i) => ({ x: -160 + i * 14 + dx, y: 90 * Math.sin(i / 3) }));

	// One step = one frame: the state, the live stroke and the Move transform it is painted with.
	const script = (start) => {
		const steps = []; let s = start;
		const push = (name, n = 1, extra = {}) => { const pts = [], tr = null; for (let i = 0; i < n; i++) steps.push({ name, s, pts, tr, ...extra }); };
		const act = (name, a, n = 4) => { s = appReducer(s, a); push(name, n); };
		const set = (name, patch, n = 4) => { s = { ...s, ...patch }; push(name, n); };
		const stroke = (name, patch, commit) => {
			s = { ...s, ...patch, isDrawing: true };
			for (let n = 1; n <= 22; n += 3) push(name, 1, { pts: curve(n) });
			s = { ...s, isDrawing: false };
			if (commit) act(name + ' committed', { type: 'ADD_SHAPE', payload: { id: 'h' + steps.length, type: 'stroke', color: s.palette[5], zIndex: s.currentLayerIndex * -150, points: curve(22), ...commit } });
		};
		const last = s.totalLayers - 1;
		for (const L of [...new Set([last, Math.floor(last / 2), 0])]) {
			set(`L${L}`, { currentLayerIndex: L });
			stroke(`L${L} blob`, { tool: 'blob', currentColorIndex: 7 }, {});
			stroke(`L${L} brush`, { tool: 'brush' }, null);
			stroke(`L${L} eraser`, { tool: 'eraser' }, { isEraser: true });
			stroke(`L${L} behind`, { tool: 'brush', isDrawBehind: true }, { isDrawBehind: true });
			stroke(`L${L} inside, symmetry`, { tool: 'blob', isDrawBehind: false, isDrawInside: true, isSymmetryEnabled: true }, { isDrawInside: true });
			set(`L${L} plain`, { isDrawInside: false, isSymmetryEnabled: false });
			act(`L${L} undo`, { type: 'UNDO' }); act(`L${L} redo`, { type: 'REDO' });
		}
		set('move', { tool: 'move' });
		for (let i = 0; i < 6; i++) push('move drag', 1, { tr: { x: 8 * i, y: -5 * i, scale: 1 + i * .03, rotation: i * .05 } });
		push('move dropped', 4);
		set('hide a layer', { hiddenLayers: [Math.max(0, last - 1)] }); set('show it', { hiddenLayers: [] });
		set('gradient', { layerRenderModes: { ...s.layerRenderModes, 0: 'gradient', [last]: 'gradient' } });
		// Pulling the gradient and the thickness of a layer with others over and under it: steps that come on every frame, and with some between.
		set('grad', { currentLayerIndex: Math.floor(last / 2), tool: 'brush', layerRenderModes: Object.fromEntries(Array.from({ length: s.totalLayers }, (_, i) => [i, 'grad'])) });
		for (const all of [false, true]) {
			set('grad, all ' + all, { paletteApplyToAllActive: all }, 1);
			[20, 50, 80, 110, 140].forEach((a, i) => act('pull the gradient', { type: 'SET_PALETTE_GRADIENT_ANGLE', payload: a }, 1 + i % 3));
			act('let it go', { type: 'COMMIT_PALETTE_GRADIENT' });
		}
		set('this layer', { paletteApplyToAllActive: false }, 1);
		[4, 9, 15, 11, 6].forEach((t, i) => act('pull the thickness', { type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: t }, 1 + i % 3));
		act('let it go', { type: 'COMMIT_BRUSH_THICKNESS' }); act('undo the pull', { type: 'UNDO' }); act('another mode', { type: 'SET_BRUSH_MODE', payload: 'ink' });
		for (let i = 0; i < 6; i++) set('pan', { drawingPan: { x: 12 * i, y: -7 * i } }, 1);
		for (let i = 0; i < 6; i++) set('zoom', { drawingZoom: 1 + i * .13 }, 1);
		push('at rest', 4); set('dark', { isDarkMode: true }); set('spacing', { layerSpacingFactor: 1.6 });
		stroke('dark, zoomed brush', { tool: 'brush' }, {});
		act('new layer', { type: 'ADD_LAYER' }); stroke('new layer blob', { tool: 'blob' }, {});
		set('CINEMA', { mode: 'cinematic', fxMasterEnabled: false, camera: { x: 0, y: 0, z: 500, rotation: 0 } }, 1); set('back to DRAW', { mode: 'drawing', camera: { x: 0, y: 0, z: 0, rotation: 0 } });
		return steps;
	};

	const run = (steps, on, poke) => {
		flag.on = on;
		const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
		const ctx = canvas.getContext('2d', { alpha: false });
		const mk = () => ({ current: document.createElement('canvas') });
		const refs = {
			storyFocusRef: { current: null }, lastShakeRef: { current: { x: 0, y: 0, z: 0 } }, transformHandlesRef: { current: null }, poiMarkerSetAtRef: { current: 0 }, drawnFrameRef: { current: null },
			orbitRef: { current: { azimuth: 0, elevation: 0.2, targetAzimuth: 0, targetElevation: 0.2, panOffsetX: 0, panOffsetY: 0 } }, accumulatedTimeRef: { current: 0 }, accumulatedHandheldTimeRef: { current: 0 },
			lastTimeRef: { current: Date.now() }, wiggleFrameRef: { current: 0 }, shapePatternRef: { current: null }, offscreenCanvasRef: mk(), helperCanvasRef: mk(), compositionCanvasRef: mk(), pixelCanvasRef: mk(),
			tempCanvasRef: { current: null }, noiseCanvasRef: { current: null },
		};
		const out = []; let used = 0, bytes = 0, byZ = new Map(), shapes = null;
		steps.forEach((st, i) => {
			poke?.(i);
			if (st.s.shapes !== shapes) { shapes = st.s.shapes; byZ = new Map(); for (const q of shapes) { if (!byZ.has(q.zIndex)) byZ.set(q.zIndex, []); byZ.get(q.zIndex).push(q); } }
			const before = stats().ready;
			renderFrame(ctx, {
				...refs, state: { ...st.s, isLayerSelected: false }, isDrawing: st.pts.length > 0, currentPoints: st.pts, shapesByZ: byZ, sortedZs: [...byZ.keys()].sort((a, b) => b - a), waypoints: [],
				transformState: { isActive: !!st.tr, mode: st.tr ? 'move' : 'none', startP: { x: 0, y: 0 }, startTransform: { x: 0, y: 0, scale: 1, rotation: 0 }, centerX: 10, centerY: 10, layerBB: null, currentTransform: st.tr ?? { x: 0, y: 0, scale: 1, rotation: 0 }, engaged: !!st.tr },
				cameraRef: { current: st.s.mode === 'drawing' ? { x: 0, y: 0, z: st.s.currentLayerIndex * -150 * st.s.layerSpacingFactor, rotation: 0 } : { ...st.s.camera } },
				lastRenderTimeRef: { current: 0 }, paperImg: null, risoGrain: null, grungeImg: null, particles: [], flipButtonsEl: null, w, h, getActiveZ: (l) => l * -150,
			});
			if (before && stats().ready) used++;
			bytes = Math.max(bytes, stats().bytes);
			if (!gpu) out.push(ctx.getImageData(0, 0, w, h).data);
			else if (i % 3 === 0) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0); out.push(c); }
		});
		return { out, used, bytes };
	};
	const diff = (a, b) => { const x = new Uint32Array(a.buffer), y = new Uint32Array(b.buffer); let d = 0; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) d++; return d; };

	const worst = (a, b) => {
		const sum = document.createElement('canvas'), one = document.createElement('canvas'); sum.width = one.width = w; sum.height = one.height = h;
		const S = sum.getContext('2d'), O = one.getContext('2d'); S.globalCompositeOperation = 'lighten';
		a.forEach((c, i) => { O.globalCompositeOperation = 'copy'; O.drawImage(c, 0, 0); O.globalCompositeOperation = 'difference'; O.drawImage(b[i], 0, 0); S.drawImage(one, 0, 0); });
		const d = S.getImageData(0, 0, w, h).data; let level = 0, px = 0; for (let i = 0; i < d.length; i += 4) { const v = Math.max(d[i], d[i + 1], d[i + 2]); if (v) px++; if (v > level) level = v; }
		return { level, px };
	};

	const result = { pass: true, scenes: {} };
	for (const [name, start] of Object.entries(scenes)) {
		if (only && only !== name) continue;
		const steps = script(start);
		if (gpu) {
			run(steps.slice(0, 40), false).out.length = 0;
			const cached = run(steps, true), full = run(steps, false), again = run(steps, false);
			const live = steps.filter((_, i) => i % 3 === 0).map(q => q.pts.length > 0 || !!q.tr), pick = (a, on) => a.filter((_, i) => live[i] === on);
			const cache = worst(pick(cached.out, false), pick(full.out, false)), underStroke = worst(pick(cached.out, true), pick(full.out, true)), own = worst(again.out, full.out);
			result.scenes[name] = { compared: cached.out.length, framesFromCache: cached.used, atRest: cache, underStroke, own };
			if (cache.level > Math.max(2, own.level) || !cached.used) result.pass = false;
			continue;
		}
		run(steps.slice(0, 40), false); // warm-up: fonts and glyphs on their first use
		const cached = run(steps, true), full = run(steps, false);
		const again = run(steps, false); // the full repaint against itself: what the browser's raster moves on its own
		const bad = [], noise = []; let twin = 0;
		// Chrome repaints the same text or curve with two results a level or two apart: the cached frame must be, to the pixel,
		// the full repaint of its frame or of a neighbour painted from the very same inputs (twin).
		const same = (i, j) => steps[j] && steps[j].s === steps[i].s && steps[j].pts === steps[i].pts && steps[j].tr === steps[i].tr;
		steps.forEach((st, i) => { let d = diff(cached.out[i], full.out[i]); if (d && [-3, -2, -1, 1, 2, 3].some(k => same(i, i + k) && !diff(cached.out[i], full.out[i + k]))) { d = 0; twin++; } const n = diff(again.out[i], full.out[i]); if (d) bad.push([i, st.name, d]); if (n) noise.push([i, st.name, n]); });
		result.scenes[name] = { frames: steps.length, framesFromCache: cached.used, maxMB: +(cached.bytes / 1e6).toFixed(1), different: bad.slice(0, 12), nDifferent: bad.length, twin, noise: noise.length };
		if (bad.length || !cached.used) result.pass = false;
	}
	// Self-check: committed shapes moved in place under a still scene.
	if (!gpu) {
		const s = scenes.stress6L, steps = Array.from({ length: 8 }, () => ({ name: 'still', s, pts: [], tr: null }));
		const kept = s.shapes.map(q => [q, q.points, q.points.map(p => ({ ...p, x: p.x + 60 }))]);
		const poke = i => { for (const [q, pts, moved] of kept) q.points = i >= 6 ? moved : pts; };
		const a = run(steps, true, poke), b = run(steps, false, poke); poke(0);
		result.selfCheck = { stalePx: diff(a.out[7], b.out[7]), before: diff(a.out[4], b.out[4]) };
		if (!result.selfCheck.stalePx || result.selfCheck.before) result.pass = false;
	}
	flag.on = true;
	return result;
};
