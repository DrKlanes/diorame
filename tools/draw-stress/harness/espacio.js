// «Espacio» harness (docs/espacio.md). Inject in the dev page and call from the console:
//
//   await __espacioQueen()   The queen test. Two layers of the example scene as scene A (2 layers at depth positions 0
//                            and 9) and as scene B (10 layers, the same two on layers 0 and 9, eight empty ones between).
//                            In every CINEMA preset with a 3D camera, at several moments of its move, with fog and DoF
//                            (locked on a layer, and «Barrido»), with particles and pixel art, with and without a point of
//                            interest: the camera the real tick gives must be the same number for number, and the frame
//                            0 px apart with the same SHA-256. Self-tests that must FAIL: A without positions, and A at
//                            [0, 8.9]. → { pass, cases, cameraMismatches, selfTests }
//                            { presets: [...], times: [...] } narrows it; { shot: '<case name>' } returns that frame of A and of B as
//                            PNG data URLs, to LOOK at it; `ink` is the share of each frame that is not background (emptyFrames: < 1 %).
//
//   await __espacioLegacy()  The drawings of always, with no layer moved: a hash per frame and the camera of the next one, to
//                            compare between main (served apart) and the branch. See the function.
//
// Pixels: the same procedure on both sides, on one page (CLAUDE.md: same backend, fresh page). Run it on Chrome without a
// GPU (--disable-gpu), as the other pixel harnesses: the accelerated raster is not an oracle.
(() => {
	const sha = async (px) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', px))].map(b => b.toString(16).padStart(2, '0')).join('');
	const pixels = (cv) => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
	const diffPx = (a, b) => {
		if (a.length !== b.length) return -1;
		let d = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) d++;
		return d;
	};
	const modules = async () => ({
		C: await import('/src/components/strata/StrataContext.tsx'),
		R: await import('/src/components/strata/canvas/renderPipeline.ts'),
		K: await import('/src/components/strata/canvas/cinematicCamera.ts'),
		P: await import('/src/components/strata/canvas/renderParticles.ts'),
		// Not on main: there every layer sits on its order, which is what these three say. Imported out of the dev server's
		// sight: it resolves every import() it sees while it transforms this file, and on main that is an error.
		L: await new Function('p', 'return import(p)')('/src/utils/layerDepth.ts').catch(() => ({ depthPositions: () => null, depthSpan: (p, n) => n, depthZ: (p, z) => z })),
	});
	const W = 1366, H = 1024;
	const PRESETS = ['forward', 'spiral', 'yoyo', 'pulse', 'twist', 'arc', 'crane', 'truck', 'orbit', 'zoom', 'storytelling'];
	const TIMES = [0, 3.7, 12.3, 41];

	const byZ = (st) => {
		const m = new Map();
		for (const s of st.shapes) { if (!m.has(s.zIndex)) m.set(s.zIndex, []); m.get(s.zIndex).push(s); }
		return { shapesByZ: m, sortedZs: [...m.keys()].sort((a, b) => b - a) };
	};

	// StrataCanvas's waypoint effect, with the state's positions (the same lines; that effect lives inside the component).
	const waypointsOf = (st, L) => {
		const positions = L.depthPositions(st), acc = new Map();
		for (const s of st.shapes) {
			const i = Math.round(-s.zIndex / 150);
			if (st.locked3DLayers.includes(i) || s.isEraser) continue;
			let e = acc.get(i);
			if (!e) { e = { sx: 0, sy: 0, n: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }; acc.set(i, e); }
			for (const p of s.points) { e.sx += p.x; e.sy += p.y; e.n++; e.minX = Math.min(e.minX, p.x); e.maxX = Math.max(e.maxX, p.x); e.minY = Math.min(e.minY, p.y); e.maxY = Math.max(e.maxY, p.y); }
		}
		const out = [];
		acc.forEach((v, i) => { if (v.n) out.push({ x: v.sx / v.n, y: v.sy / v.n, z: L.depthZ(positions, i * -150) * 3, layerIndex: i, radius: Math.max(v.maxX - v.minX, v.maxY - v.minY) / 2 }); });
		return out.sort((a, b) => a.layerIndex - b.layerIndex);
	};

	// The camera the tick leaves at `t` seconds of the move, with the arguments renderFrame's phase 5 passes.
	const cameraAt = (st, t, { K, L }, waypoints) => {
		const positions = L.depthPositions(st), poi = st.pointOfInterest, span = L.depthSpan(positions, st.totalLayers);
		const centerZ = poi ? L.depthZ(positions, poi.z) * 3 : ((span - 1) / 2) * -150 * 3;
		const orbit = { azimuth: 0.35, elevation: 0.2, targetAzimuth: 0.35, targetElevation: 0.2, panOffsetX: 40, panOffsetY: -25 };
		const tick = K.computeCinematicTick(0, 1000, t, t, st.cinematicSpeed, st.cinematicType, { x: 0, y: 0, z: 500, rotation: 0 }, span,
			false, 'low', poi ? poi.x : 0, poi ? poi.y : 0, centerZ, orbit, waypoints, st.focalLength, st.viewZoomOffset, st.layerSpacingFactor, Math.min(W, H));
		return { camera: tick.newCamera, focus: tick.focusLayerIndex, orbit };
	};

	const frame = (st, t, mods) => {
		const waypoints = waypointsOf(st, mods.L);
		const { camera, focus, orbit } = cameraAt(st, t, mods, waypoints);
		const canvas = document.createElement('canvas');
		const ctx = canvas.getContext('2d', { alpha: false });
		const mk = () => document.createElement('canvas');
		const pixel = mk(); pixel.width = 1; pixel.height = 1;
		const rc = {
			state: { ...st, camera }, isDrawing: false, currentPoints: [], ...byZ(st), waypoints,
			transformState: { isActive: false, mode: 'none', startP: { x: 0, y: 0 }, startTransform: { x: 0, y: 0, scale: 1, rotation: 0 }, centerX: 0, centerY: 0, layerBB: null, currentTransform: { x: 0, y: 0, scale: 1, rotation: 0 }, engaged: false },
			cameraRef: { current: { ...camera } }, storyFocusRef: { current: focus }, lastShakeRef: { current: { x: 0, y: 0, z: 0 } },
			transformHandlesRef: { current: null }, poiMarkerSetAtRef: { current: 0 }, drawnFrameRef: { current: null }, lastRenderTimeRef: { current: 0 },
			orbitRef: { current: orbit }, accumulatedTimeRef: { current: t }, accumulatedHandheldTimeRef: { current: t }, lastTimeRef: { current: Date.now() },
			wiggleFrameRef: { current: 0 }, shapePatternRef: { current: null },
			offscreenCanvasRef: { current: mk() }, helperCanvasRef: { current: mk() }, compositionCanvasRef: { current: mk() }, pixelCanvasRef: { current: pixel },
			tempCanvasRef: { current: null }, noiseCanvasRef: { current: null },
			paperImg: null, risoGrain: null, grungeImg: null, particles: mods.P.createParticles(120),
			flipButtonsEl: null, w: W, h: H, getActiveZ: (i) => i * -150,
			skipLiveStroke: true, skipCinematicOverlays: true, renderScale: 1,
			// As an export frame: the sweep's clock is seconds / hold, with no state kept between calls.
			exportFrame: { index: Math.round(t * 30), count: 2000, fps: 30 },
		};
		// The clock stands still while the frame renders: the tick at the end of renderFrame then leaves the camera of this
		// same moment in rc.cameraRef, a pure function of `t`, to compare between versions.
		const realNow = Date.now;
		Date.now = () => 1766500000000;
		rc.lastTimeRef.current = Date.now();
		try { mods.R.renderFrame(ctx, rc); } finally { Date.now = realNow; }
		return { camera, focus, px: pixels(canvas), canvas, next: { camera: rc.cameraRef.current, focus: rc.storyFocusRef.current } };
	};
	// Share of the frame that is not the colour of its first pixel: a frame with nothing in it proves nothing.
	const inkShare = (px) => {
		let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] !== px[0] || px[i + 1] !== px[1] || px[i + 2] !== px[2]) n++;
		return n / (px.length / 4);
	};

	// The drawings of always: frames of scenes with no layer moved, to compare between two versions of the code (main on
	// one port, the branch on another: the caller compares the two answers). Every preset, «Plana» too, three looks,
	// animation mode, with and without a point of interest; and the camera renderFrame's own tick leaves for the next frame.
	//   await __espacioLegacy() → { '<case>': { hash, camera } }
	window.__espacioLegacy = async () => {
		const mods = await modules();
		const { C } = mods;
		const load = async (url) => C.appReducer(C.initialState, { type: 'LOAD_PROJECT', payload: await (await fetch(url)).json() });
		const ex = await load('/examples/diorame_onboarding.dior');
		const s500 = await load('/tools/draw-stress/out/stress-500-6L.dior');
		const base = (st) => ({ ...st, mode: 'cinematic', fxMasterEnabled: true, cinematicSpeed: 1, isHandheldEnabled: false });
		const off = Object.fromEntries(Object.keys(ex.postProcessingEnabled).map(k => [k, false]));
		const LOOKS = [
			['niebla+dof-capa', { fog: true, dof: true }, { fog: 0.8, dof: 0.8, focusSweep: 0, focusTargetLayer: 3 }],
			['niebla+dof-barrido', { fog: true, dof: true }, { fog: 0.6, dof: 0.7, focusSweep: 1, focusSweepHold: 3, focusTargetLayer: -1 }],
			['particulas+pixelart', { particles: true, pixelArt: true, fog: true }, { particles: 0.8, pixelArtSize: 5, fog: 0.5 }],
		];
		const out = {};
		const add = async (name, st, t) => {
			const f = frame(st, t, mods);
			out[name] = { hash: (await sha(f.px)).slice(0, 20), camera: JSON.stringify(f.next), ink: +inkShare(f.px).toFixed(3) };
		};
		for (const type of [...PRESETS, 'flat']) for (const [look, on, values] of LOOKS) for (const t of [0, 12.3]) {
			const dress = (st) => ({ ...base(st), cinematicType: type, postProcessingEnabled: { ...off, ...on }, postProcessing: { ...st.postProcessing, focusDist: 900, ...values } });
			await add(`ejemplo · ${type} · ${look} · t=${t}`, dress(ex), t);
			if (t) await add(`ejemplo+poi · ${type} · ${look} · t=${t}`, { ...dress(ex), pointOfInterest: { x: 80, y: -50, z: -450 } }, t);
			if (t && look === LOOKS[0][0]) {
				await add(`estres-6 · ${type} · ${look} · t=${t}`, dress(s500), t);
				await add(`ejemplo-fijada · ${type} · ${look} · t=${t}`, { ...dress(ex), locked3DLayers: [0, 4] }, t);
				await add(`ejemplo-separacion-1.8 · ${type} · ${look} · t=${t}`, { ...dress(ex), layerSpacingFactor: 1.8 }, t);
				await add(`ejemplo-animacion · ${type} · ${look} · t=${t}`, { ...dress(ex), isAnimationMode: true, isAnimationFlatZ: false, currentLayerIndex: 3 }, t);
				await add(`ejemplo-animacion-fondo-fijo · ${type} · ${look} · t=${t}`, { ...dress(ex), isAnimationMode: true, isAnimationFlatZ: false, currentLayerIndex: 3, locked3DLayers: [0] }, t);
				await add(`ejemplo-animacion-plana · ${type} · ${look} · t=${t}`, { ...dress(ex), isAnimationMode: true, isAnimationFlatZ: true, currentLayerIndex: 3 }, t);
			}
		}
		return out;
	};

	window.__espacioQueen = async (opt = {}) => {
		const mods = await modules();
		const { C } = mods;
		const ex = C.appReducer(C.initialState, { type: 'LOAD_PROJECT', payload: await (await fetch('/examples/diorame_onboarding.dior')).json() });
		// The two layers of the example with most shapes: the lower one is the back, the upper one the front.
		const count = new Map();
		for (const s of ex.shapes) count.set(s.zIndex, (count.get(s.zIndex) || 0) + 1);
		const [zBack, zFront] = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0]).sort((a, b) => b - a);
		const shapesAt = (front) => ex.shapes.filter(s => s.zIndex === zBack || s.zIndex === zFront).map(s => ({ ...s, zIndex: s.zIndex === zBack ? 0 : front * -150 }));
		const common = {
			...ex, mode: 'cinematic', fxMasterEnabled: true, cinematicSpeed: 1, isHandheldEnabled: false, hiddenLayers: [], locked3DLayers: [],
			layerRenderModes: {}, layerGradParams: {}, layerBrushSettings: {}, currentLayerIndex: 0, isAnimationMode: false, format: null, otherFormat: null,
		};
		const A = (layerPositions) => ({ ...common, shapes: shapesAt(1), totalLayers: 2, layerPositions });
		const B = () => ({ ...common, shapes: shapesAt(9), totalLayers: 10, layerPositions: null });
		const off = Object.fromEntries(Object.keys(ex.postProcessingEnabled).map(k => [k, false]));
		// [name, FX switches, FX values, front-layer lock?, point of interest on the front layer?]
		const LOOKS = [
			['niebla+dof-capa', { fog: true, dof: true }, { fog: 0.8, dof: 0.8, focusSweep: 0 }, true, false],
			['niebla+dof-barrido+poi', { fog: true, dof: true }, { fog: 0.6, dof: 0.7, focusSweep: 1, focusSweepHold: 3 }, false, true],
			['particulas+pixelart', { particles: true, pixelArt: true, fog: true }, { particles: 0.8, pixelArtSize: 5, fog: 0.5 }, false, false],
		];
		const dress = (st, front, [, on, values, lock, poi]) => ({
			...st,
			postProcessingEnabled: { ...off, ...on },
			postProcessing: { ...st.postProcessing, ...values, focusTargetLayer: lock ? front : -1, focusDist: 900 },
			// A point of interest is kept in layer space: on the front layer it is that layer's own z.
			pointOfInterest: poi ? { x: 60, y: -40, z: front * -150 } : null,
			// opt.animation: the front layer is the frame on screen; opt.animation = 'fondo' also pins the back one.
			...(opt.animation ? { isAnimationMode: true, isAnimationFlatZ: false, currentLayerIndex: front, locked3DLayers: opt.animation === 'fondo' ? [0] : [] } : {}),
		});
		const presets = opt.presets || PRESETS, times = opt.times || TIMES;
		const cases = {}, cameraMismatches = [];
		let ok = true, shot = null;
		for (const type of presets) for (const look of LOOKS) for (const t of times) {
			const a = frame({ ...dress(A([0, 9]), 1, look), cinematicType: type }, t, mods);
			const b = frame({ ...dress(B(), 9, look), cinematicType: type }, t, mods);
			const sameCamera = ['x', 'y', 'z', 'rotation'].every(k => Object.is(a.camera[k], b.camera[k]));
			if (!sameCamera) cameraMismatches.push({ type, look: look[0], t, a: a.camera, b: b.camera });
			const d = diffPx(a.px, b.px), ha = await sha(a.px), hb = await sha(b.px);
			const name = `${type} · ${look[0]} · t=${t}`;
			cases[name] = { diffPx: d, sameHash: ha === hb, sameCamera, ink: +inkShare(a.px).toFixed(3) };
			if (d !== 0 || ha !== hb || !sameCamera) ok = false;
			if (opt.shot === name) shot = { a: a.canvas.toDataURL('image/png'), b: b.canvas.toDataURL('image/png') };
		}
		// Self-tests: the instrument must see a layer that is NOT where scene B has it.
		const selfTests = {};
		for (const [name, positions] of [['A sin posiciones (capas 0 y 1)', null], ['A en [0, 8.9]', [0, 8.9]]]) {
			const look = LOOKS[0], t = 3.7;
			const a = frame({ ...dress(A(positions), 1, look), cinematicType: 'arc' }, t, mods);
			const b = frame({ ...dress(B(), 9, look), cinematicType: 'arc' }, t, mods);
			selfTests[name] = { diffPx: diffPx(a.px, b.px), failsAsItShould: diffPx(a.px, b.px) > 0 };
		}
		const selfOk = Object.values(selfTests).every(s => s.failsAsItShould);
		const worst = Object.entries(cases).filter(([, c]) => c.diffPx !== 0 || !c.sameCamera).slice(0, 12);
		const inks = Object.values(cases).map(c => c.ink);
		const empty = Object.entries(cases).filter(([, c]) => c.ink < 0.01).map(([k]) => k);
		return { pass: ok && selfOk, frames: Object.keys(cases).length, ink: { min: Math.min(...inks), max: Math.max(...inks), emptyFrames: empty }, shot, layers: { zBack, zFront }, queenOk: ok, selfTestsFailAsTheyShould: selfOk, cameraMismatches: cameraMismatches.slice(0, 6), failing: Object.fromEntries(worst), selfTests, cases: opt.verbose ? cases : undefined };
	};
	// The diorama viewer and the table read the positions too (phase 3). Three layers of the example as FILES, the way the
	// viewer gets them: A, three layers at depth positions 0, 2 and 9; B, ten layers with those three on layers 0, 2 and 9.
	// Baked by the viewer's own bakeScene and drawn by drawViewerFrame at several eyes: the same layout number for number
	// (every scale, place and bitmap size). NOT 0 px: the viewer paints each layer's bitmap through DRAW's projection of
	// its ORDER (viewer/layerCanvas.ts, as on main), so the layers whose order differs between A and B come out a few
	// levels apart (measured: 8 of 255 at most on the frame, 0 on the layer with the same order in both). The frames must
	// stay within RESIDUE levels. The table: bakeTable + layoutOf, the same planes. Self-tests that must FAIL: A without
	// positions, and A at [0, 2, 8.9]. → { pass, viewer, table, selfTests }
	//   await __espacioViewer()
	// The drawings of always in the viewer and on the table, to compare between main and the branch:
	//   await __espacioViewerLegacy() → { '<case>': { hash } }
	const viewerModules = async () => ({
		V: await import('/src/components/strata/viewer/bakeLayers.ts'),
		D: await import('/src/components/strata/viewer/drawViewerFrame.ts'),
		T: await import('/src/components/strata/table/bakeTable.ts'),
		TL: await import('/src/components/strata/table/tableLayout.ts'),
	});
	const BAKE = { width: 900, height: 600, amplitude: 0.05, convergence: 0.7, reach: 1, cover: true, zoom: 1, panX: 0, panY: 0, shadow: true, fog: 0.3, dark: null, focalLength: null, budget: 256e6 };
	const EYES = [[0, 0], [1, 0.5], [-0.7, -1]];
	const RESIDUE = 24;
	const viewerFrames = (D, scene) => EYES.map(([x, y]) => {
		const canvas = document.createElement('canvas'); canvas.width = BAKE.width; canvas.height = BAKE.height;
		const ctx = canvas.getContext('2d', { willReadFrequently: true });
		const depths = [];
		D.drawViewerFrame(ctx, document.createElement('canvas'), scene, { x, y }, 6, { zoom: 1, x: 0, y: 0 }, { wiggle: null, particles: (c, depth) => { depths.push(depth); } });
		return { px: pixels(canvas), depths };
	});
	const layoutNumbers = (scene) => JSON.stringify([scene.fit, scene.viewX, scene.viewY, scene.cx, scene.cy, scene.inkW, scene.inkH, scene.parallax.s0, scene.parallax.eMax,
		scene.layers.map(b => [b.layer.scale, b.layer.opacity, b.x, b.y, b.ppu, b.canvas.width, b.canvas.height])]);

	window.__espacioViewer = async () => {
		const { V, D, T, TL } = await viewerModules();
		const file = await (await fetch('/examples/diorame_onboarding.dior')).json();
		const count = new Map();
		for (const s of file.shapes) count.set(s.zIndex, (count.get(s.zIndex) || 0) + 1);
		const zs = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e[0]).sort((a, b) => b - a);
		const shapesAt = (layers) => file.shapes.filter(s => zs.includes(s.zIndex)).map(s => ({ ...s, zIndex: layers[zs.indexOf(s.zIndex)] * -150 || 0 }));
		const common = { ...file, hiddenLayers: [], locked3DLayers: [], cinematicType: 'arc' };
		const A = (layerPositions, poi) => ({ ...common, shapes: shapesAt([0, 1, 2]), totalLayers: 3, ...(layerPositions ? { layerPositions } : null), ...(poi ? { pointOfInterest: { x: 60, y: -40, z: -300 } } : null) });
		const B = (poi) => ({ ...common, shapes: shapesAt([0, 2, 9]), totalLayers: 10, ...(poi ? { pointOfInterest: { x: 60, y: -40, z: -1350 } } : null) });
		const compare = async (a, b) => {
			const sa = await V.bakeScene(a, BAKE), sb = await V.bakeScene(b, BAKE);
			const fa = viewerFrames(D, sa), fb = viewerFrames(D, sb);
			// How far apart, not only how many: the worst channel step, and the pixels more than 8 levels away.
			const apart = fa.map((f, i) => { let worst = 0, over = 0; const q = fb[i].px; for (let k = 0; k < q.length; k += 4) { const d = Math.max(Math.abs(f.px[k] - q[k]), Math.abs(f.px[k + 1] - q[k + 1]), Math.abs(f.px[k + 2] - q[k + 2])); if (d > worst) worst = d; if (d > 8) over++; } return { worst, over8: over }; });
			const bitmaps = sa.layers.map((l, i) => { const x = pixels(l.canvas), y = pixels(sb.layers[i].canvas); let worst = 0, n = 0; for (let k = 0; k < x.length; k++) { const d = Math.abs(x[k] - y[k]); if (d) n++; if (d > worst) worst = d; } return { index: [l.layer.index, sb.layers[i].layer.index], differentValues: n, worst }; });
			return { sameLayout: layoutNumbers(sa) === layoutNumbers(sb), diffPx: fa.map((f, i) => diffPx(f.px, fb[i].px)), apart, bitmaps, ink: +inkShare(fa[0].px).toFixed(3), depthsA: fa[0].depths, depthsB: fb[0].depths };
		};
		const viewer = { 'sin punto de interés': await compare(A([0, 2, 9]), B()), 'punto de interés en la capa de delante': await compare(A([0, 2, 9], true), B(true)) };
		const viewerOk = Object.values(viewer).every(c => c.sameLayout && c.apart.every(a => a.worst <= RESIDUE) && c.bitmaps[0].differentValues === 0 && JSON.stringify(c.depthsA) === JSON.stringify(c.depthsB));

		const planes = async (project) => { const scene = await T.bakeTable(project); const l = TL.layoutOf(scene, 0.4, 0.5); T.release(scene.layers); return JSON.stringify([l.planes.map(q => [q.cx, q.cy, q.z, q.w, q.h]), l.width, l.height, l.depth, l.foot]); };
		const tableA = await planes(A([0, 2, 9])), tableB = await planes(B());
		const table = { samePlanes: tableA === tableB, planes: JSON.parse(tableA)[0].map(q => +q[2].toFixed(4)) };

		const selfTests = {};
		for (const [name, positions] of [['A sin posiciones (capas 0, 1 y 2)', null], ['A en [0, 2, 8.9]', [0, 2, 8.9]]]) {
			const c = await compare(A(positions), B());
			const t = await planes(A(positions));
			selfTests[name] = { sameLayout: c.sameLayout, worst: c.apart.map(a => a.worst), tableDiffers: t !== tableB, failsAsItShould: !c.sameLayout && c.apart.every(a => a.worst > RESIDUE) && t !== tableB };
		}
		const selfOk = Object.values(selfTests).every(t => t.failsAsItShould);
		return { pass: viewerOk && table.samePlanes && selfOk, viewer, table, selfTests };
	};

	window.__espacioViewerLegacy = async () => {
		const { V, D, T, TL } = await viewerModules();
		const out = {};
		for (const [name, url] of [['ejemplo', '/examples/diorame_onboarding.dior'], ['estres-6', '/tools/draw-stress/out/stress-500-6L.dior']]) {
			const file = await (await fetch(url)).json();
			const variants = { 'tal cual': file, 'con punto de interés': { ...file, pointOfInterest: { x: 80, y: -50, z: -450 } }, 'órbita': { ...file, cinematicType: 'orbit' }, 'fijadas 0 y 4': { ...file, locked3DLayers: [0, 4] }, 'separación 1.8': { ...file, layerSpacingFactor: 1.8 } };
			for (const [v, project] of Object.entries(variants)) {
				for (const [lens, focalLength] of [['su lente', null], ['lente 9000', 9000]]) {
					const scene = await V.bakeScene(project, { ...BAKE, focalLength });
					const frames = viewerFrames(D, scene);
					for (let i = 0; i < frames.length; i++) out[`visor · ${name} · ${v} · ${lens} · ojo ${EYES[i]}`] = { hash: (await sha(frames[i].px)).slice(0, 20), ink: +inkShare(frames[i].px).toFixed(3) };
					out[`visor · ${name} · ${v} · ${lens} · reparto`] = { hash: (await sha(new TextEncoder().encode(layoutNumbers(scene)))).slice(0, 20) };
				}
				const scene = await T.bakeTable(project), l = TL.layoutOf(scene, 0.4, 0.5);
				out[`mesa · ${name} · ${v}`] = { hash: (await sha(new TextEncoder().encode(JSON.stringify([l.planes, l.width, l.height, l.depth, l.foot])))).slice(0, 20) };
				T.release(scene.layers);
			}
		}
		return out;
	};
})();
