// Scratch harness (not versioned): CINEMA HQ with grain ON (seeded) hashes + canvas backing-store bytes of an A4 300 PNG export.
window.__grainMem = async (label) => {
	const C = await import('/src/components/strata/StrataContext.tsx');
	const D = await import('/src/components/strata/canvas/drawSnapshot.ts');
	const F = await import('/src/components/strata/canvas/formatSnapshot.ts');
	const FE = await import('/src/utils/formatExport.ts');
	const FF = await import('/src/utils/formatFrame.ts');
	const load = async (url) => C.appReducer(C.initialState, { type: 'LOAD_PROJECT', payload: await (await fetch(url)).json() });
	const ex = await load('/examples/diorame_onboarding.dior');
	const s500 = await load('/tools/draw-stress/out/stress-500-6L.dior');
	const seed = (v) => { let s = v; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
	const real = Math.random;
	const paperImg = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = '/src/assets/texture-paper.png'; });
	const grungeImg = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = '/src/assets/texture-grunge.png'; });
	const opts = (st, camera, extra = {}) => {
		const byZ = new Map(); for (const s of st.shapes) { if (!byZ.has(s.zIndex)) byZ.set(s.zIndex, []); byZ.get(s.zIndex).push(s); }
		return { state: { ...st, camera, ...extra }, shapesByZ: byZ, sortedZs: [...byZ.keys()].sort((a, b) => b - a), waypoints: [], camera,
			w: 1366, h: 1024, paperImg, risoGrain: null, grungeImg, particles: [], noiseCanvas: null, shapePattern: null, getActiveZ: i => i * -150 };
	};
	const fxOff = (st) => Object.fromEntries(Object.keys(st.postProcessingEnabled).map(k => [k, false]));
	const cinema = (st, on, pp) => ({ ...st, mode: 'cinematic', fxMasterEnabled: true, postProcessingEnabled: { ...fxOff(st), ...on }, postProcessing: { ...st.postProcessing, ...pp } });
	const hash = async (cv) => { const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; return [...new Uint8Array(await crypto.subtle.digest('SHA-256', px))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join(''); };
	const out = { label, hashes: {}, mem: {} };
	const cases = [
		['cinema-grain-HQ2-ex', opts(cinema(ex, { grain: true }, { grain: 0.6 }), { x: 0, y: 0, z: 500, rotation: 0 }), 2],
		['cinema-grain-vignette-ca-HQ2-s500', opts(cinema(s500, { grain: true, vignette: true, chromaticAberration: true }, { grain: 0.35, chromaticAberration: 0.5 }), { x: 0, y: 0, z: 300, rotation: 0 }), 2],
		['cinema-grain-x1-ex-dark', opts({ ...cinema(ex, { grain: true }, { grain: 0.9 }), isDarkMode: true }, { x: 0, y: 0, z: 400, rotation: 0 }), 1],
		['cinema-nograin-HQ2-ex', opts(cinema(ex, { vignette: true }, {}), { x: 0, y: 0, z: 500, rotation: 0 }), 2],
	];
	for (const [name, o, scale] of cases) {
		seed(31337);
		let cv; try { cv = D.renderSnapshot(o, scale).canvas; } finally { Math.random = real; }
		out.hashes[name] = await hash(cv);
	}
	// Canvas backing-store bytes during an A4 300 PNG of a format frame (DRAW, example, active layer 3).
	const st = { ...ex, currentLayerIndex: 3, drawingZoom: 0.6, drawingPan: { x: 0, y: 0 } };
	const fmt = FF.newFormat('A', 'portrait', FF.visibleWorldRect(0.6, { x: 0, y: 0 }, 1366, 1024));
	const preset = FE.formatPresets('A', 'portrait').find(p => p.id === 'A4-300');
	const box = (await import('/src/components/strata/canvas/drawingBounds.ts')).drawingBounds({ ...st, camera: { x: 0, y: 0, z: -450, rotation: 0 } });
	const mem = async (name, fn) => {
		const sizes = new Map(); let live = 0, peak = 0, allocated = 0;
		const P = HTMLCanvasElement.prototype;
		const dw = Object.getOwnPropertyDescriptor(P, 'width'), dh = Object.getOwnPropertyDescriptor(P, 'height');
		const track = (c) => { const prev = sizes.get(c) || 0; const now = dw.get.call(c) * dh.get.call(c) * 4; live += now - prev; sizes.set(c, now); if (now > prev) allocated += now - prev; peak = Math.max(peak, live); };
		Object.defineProperty(P, 'width', { configurable: true, get() { return dw.get.call(this); }, set(v) { dw.set.call(this, v); track(this); } });
		Object.defineProperty(P, 'height', { configurable: true, get() { return dh.get.call(this); }, set(v) { dh.set.call(this, v); track(this); } });
		seed(7);
		try { await fn(); } finally { Math.random = real; Object.defineProperty(P, 'width', dw); Object.defineProperty(P, 'height', dh); }
		out.mem[name] = { peakMB: +(peak / 1048576).toFixed(1), allocatedMB: +(allocated / 1048576).toFixed(1) };
	};
	await mem('A4-300-format ' + preset.width + 'x' + preset.height, () => { F.renderFormatSnapshot(opts(st, { x: 0, y: 0, z: -450, rotation: 0 }), fmt, preset.width, preset.height, 'paper'); });
	const sz = FE.sizeForLongSide(box, 4096);
	await mem('drawing-4096 ' + sz.width + 'x' + sz.height, () => { F.renderRectSnapshot(opts(st, { x: 0, y: 0, z: -450, rotation: 0 }), box, sz.width, sz.height, 'paper'); });
	return out;
};
