// Lab ↔ Diorame sheets for the port of Super Riso Lab v23.32 (v3.26.116). Browser harness, loaded AFTER
// tools/draw-stress/harness/markeredge.js (its __markerEdgeShot gives the source: the drawing without Super Riso).
//
//   await __portLab({ lab: 'v23.32', W: 960 })   → [{ id, label, meanAbs, pctOver16, max, lab, dio, diff, note }]   (images as data URLs)
//   await __portLab({ lab: 'v23.40', set: 'grain' })   the cases of the v23.40 port (v3.28.0): Grain mode, «Escaneado», and Line / Screen at their defaults
//   await __portLab({ lab: 'v23.43', set: 'water' })   the cases of the v23.43 port (v3.28.6): watercolour at «Descuido» 0, 15 and 60 %
//   await __xgenSame()   → { pass, textMatches, cases }   Line and Screen do not change with the v23.40 FS_XGEN: the new text against the previous one
//                          (served as SRV/old/shadersXerox.ts ← git show <previous commit>:…/shadersXerox.ts), a NEW engine per render, three per text.
//                          { tamper: true } changes one constant of the previous text: every case must then come out different (the instrument sees a change).
//
// Same method as tools/draw-stress/harness/labcompare.js (REFERENCE.md §14, trap 9): the Lab engine is built from its sources at a
// tag inside the Diorame page; both engines get the SAME source canvas, the SAME parameters (Diorame's xeroxParams / stencilParams,
// Diorame's markers, sprays and orientation map) and the SAME seed. What differs is only the engine and its shaders. Residual of
// the instrument (Lab tiles with a margin, Diorame the whole frame): mean |Δ| 0.001–0.010 (labcompare.js).
// Setup: tools/port-lab/README.md (Lab sources served with CORS on 127.0.0.1:8777, dev server on :3000).
(() => {
	const BASE = window.__labCompareBase || 'http://127.0.0.1:8777/';
	const dynImport = new Function('u', 'return import(u)');
	const mod = (path) => { const hit = performance.getEntriesByType('resource').map(e => e.name).filter(n => n.split('?')[0].endsWith(path)).pop(); return dynImport(hit || path); };
	const SR = '/src/components/strata/canvas/superRiso/';
	const txt = async (u) => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };
	const image = (u) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error(u)); i.src = u; });
	const labs = {};
	async function lab(v) {
		if (labs[v]) return labs[v];
		const p = BASE + v + '/';
		const parts = [await txt(p + 'shaders.studio.js'), await txt(p + 'shaders.xerox.js'), await txt(p + 'shaders.stencil.js'), await txt(BASE + 'lab-build/paper.part.js'),
			(await txt(p + 'engine.common.js')).replace('%%RISOLIB%%', await txt(BASE + 'lab-build/riso_lib.json')), await txt(p + 'engine.studio.js')];
		const g = {}; new Function('global', "'use strict';\nconst EX_PXMM=17.2;\n" + parts.join('\n') + '\n')(g);
		const R = g.SuperRiso; const [green, exBlack, exRed, exLut] = await Promise.all(['greennoise1024.png', 'ink_black.png', 'ink_red.png', 'ink_lut.png'].map(n => image(BASE + 'dist/' + n)));
		return (labs[v] = { R, eng: R.create({ green, exBlack, exRed, exLut }) });
	}
	const pix = (cv) => cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height).data;
	const to2d = (src, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h); return c; };
	function diff(a, b, w, h, border = 24) {
		let n = 0, s = 0, big = 0, mx = 0; const d = document.createElement('canvas'); d.width = w; d.height = h; const dx = d.getContext('2d'), out = dx.createImageData(w, h);
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; let m = 0;
			for (let c = 0; c < 3; c++) { const e = Math.abs(a[i + c] - b[i + c]); if (y >= border && y < h - border && x >= border && x < w - border) s += e; if (e > m) m = e; }
			const v = 255 - Math.min(255, m * 8); out.data[i] = out.data[i + 1] = out.data[i + 2] = v; out.data[i + 3] = 255;
			if (y < border || y >= h - border || x < border || x >= w - border) continue;
			n++; if (m > 16) big++; if (m > mx) mx = m; }
		dx.putImageData(out, 0, 0);
		return { meanAbs: +(s / n / 3).toFixed(3), pctOver16: +(100 * big / n).toFixed(3), max: mx, diff: d };
	}
	const url = (c) => c.toDataURL('image/png');

	window.__portLab = async ({ lab: lv = 'v23.32', W = 960, seed = 1, set = 'v23.32' } = {}) => {
		const E = await mod(SR + 'engine.ts'), Tx = await mod(SR + 'textures.ts'), XP = await mod(SR + 'xeroxParams.ts'), XM = await mod(SR + 'xeroxMaps.ts'), MK = await mod(SR + 'xeroxMarkers.ts');
		const SP = await mod(SR + 'stencilParams.ts'), SS = await mod(SR + 'stencilScene.ts');
		const K = await mod('/src/constants/superRiso.ts'), X = await mod('/src/constants/superRisoXerox.ts'), STC = await mod('/src/constants/superRisoStencil.ts'), C = await mod('/src/components/strata/StrataContext.tsx');
		const L = await lab(lv);
		const dio = E.createEngine(document.createElement('canvas'), await Tx.loadAssets(), { preserveDrawingBuffer: true });
		const ex = C.appReducer(C.initialState, { type: 'LOAD_PROJECT', payload: await (await fetch('/examples/diorame_onboarding.dior')).json() });
		const src = to2d(await window.__markerEdgeShot({ example: true, view: 'forward', width: W, superRiso: false }), W, W * .75), H = src.height;
		const run = async (P) => {
			const outLab = await L.R.renderImage(L.eng, src, W, H, { ...P });
			dio.setSource(src, true); dio.render({ ...P }); const outDio = to2d(dio.canvas, dio.width, dio.height);
			const d = diff(pix(outLab), pix(outDio), W, H);
			return { meanAbs: d.meanAbs, pctOver16: d.pctOver16, max: d.max, lab: url(outLab), dio: url(outDio), diff: url(d.diff) };
		};
		const out = [];
		const xerox = async (id, label, x, over = {}) => {
			const sr = K.sanitizeSuperRiso({ ...K.SUPER_RISO_DEFAULTS, technique: 'xerox', resolution: .85, reprintFps: 0, xerox: x });
			const mk = MK.xeroxMarkers(sr, ex.shapes, [], [1, 1, 1], null), keys = mk.keys ?? mk.paint;
			const ori = x.hand === 'none' ? null : L.R.regionMaps(src, { keys, srcPaper: [1, 1, 1] }).ori;
			const P = { ...XP.xeroxParams(sr.xerox, W, .85), printW: 240, pxmm: W / 240, tex: 0, markers: mk.paint, keys, regionMap: null, orientMap: ori, srcPaper: [1, 1, 1], seed, tech: 'xerox', ...over };
			out.push({ id, label, ...(await run(P)), note: x.mode === 'grain' ? `grano ${+P.grain.toFixed(4)} mm · uFine ${+P.gfine.toFixed(2)} · escáner ${+P.scanBlur.toFixed(3)} px / ruido ${+P.scanNoise.toFixed(3)}`
				: set === 'grain' ? `${x.mode === 'photo' ? `lpi ${P.lpi}` : `grano ${+P.grain.toFixed(4)} mm`} · escáner ${+P.scanBlur.toFixed(3)} px / ruido ${+P.scanNoise.toFixed(3)}`
				: x.hand === 'none' ? `lpi ${P.lpi} · ${P.photoAng}°` : `${x.hand === 'water' ? 'acuarelas' : 'rotuladores'}: ${mk.paint.join(' ')}` });
		};
		const zine = X.applyXeroxStyle(X.XEROX_DEFAULTS, 'zine'), water = X.applyXeroxStyle(X.XEROX_DEFAULTS, 'water'), photo = X.applyXeroxStyle(X.XEROX_DEFAULTS, 'photo');
		if (set === 'grain') {
			// Lab v23.40: «Foto fotocopiada» and its «Tamaño de trama» (the fine stretch below .30 included), more than one generation
			// (Grain only in the first), «Escaneado» in the three modes, and Line / Screen at their defaults.
			const grain = X.applyXeroxStyle(X.XEROX_DEFAULTS, 'grain'), flyer = X.applyXeroxStyle(X.XEROX_DEFAULTS, 'flyer');
			await xerox('grano-estilo', 'Grano · «Foto fotocopiada» (trama 37 %)', grain);
			for (const z of [0, .15, 1]) await xerox(`grano-trama-${Math.round(z * 100)}`, `Grano · Tamaño de trama ${Math.round(z * 100)} %`, { ...grain, screenSize: z });
			await xerox('grano-gens-3', 'Grano · 3 generaciones', { ...grain, gens: 3 });
			for (const sc of [.65, 1]) await xerox(`grano-escaneado-${Math.round(sc * 100)}`, `Grano · Escaneado ${Math.round(sc * 100)} %`, { ...grain, scan: sc });
			await xerox('trama-escaneado-100', 'Trama · Escaneado 100 %', { ...photo, scan: 1 });
			for (const sc of [0, 1]) await xerox(`linea-escaneado-${Math.round(sc * 100)}`, `Línea · Escaneado ${Math.round(sc * 100)} %`, { ...flyer, scan: sc });
			await xerox('linea-defecto', 'Línea · «Flyer punk», valores por defecto', flyer);
			await xerox('trama-defecto', 'Trama · «Modo foto», valores por defecto', photo);
			dio.destroy();
			return out;
		}
		if (set === 'water') {
			// Lab v23.43 (acuarela-borde): the wash at «Descuido» 0 and 15 % (full-resolution field, uFull 1 and .57) and 60 % (water(), as always).
			for (const s of [0, .15, .6]) await xerox(`acuarela-${Math.round(s * 100)}`, `Acuarela · Descuido ${Math.round(s * 100)} %`, { ...water, sloppy: s });
			dio.destroy();
			return out;
		}
		for (const s of [0, .55, .75, 1]) await xerox(`rotulador-${Math.round(s * 100)}`, `Rotulador · Descuido ${Math.round(s * 100)} %`, { ...zine, sloppy: s });
		await xerox('acuarela', 'Acuarela · Descuido 40 %', water);
		for (const lpi of [5, 15, 40, 80]) await xerox(`trama-${lpi}`, `Trama del modo Foto · ${lpi} lpi`, photo, { lpi });
		for (const ang of [0, 135]) await xerox(`trama-40-${ang}`, `Trama del modo Foto · 40 lpi · ${ang}°`, { ...photo, photoAng: ang }, { lpi: 40 });
		// Stencil «Capas de color» with sprays: Diorame's layers (its sprays, its maps) to both engines.
		const st = STC.applyStencilStyle(STC.STENCIL_DEFAULTS, 'color');
		const sr = K.sanitizeSuperRiso({ ...K.SUPER_RISO_DEFAULTS, technique: 'stencil', resolution: .85, reprintFps: 0, stencil: st });
		const style = SP.stencilParams(sr.stencil, W, .85);
		const r = SS.stencilFrame({ s: sr.stencil, settings: sr, shapes: ex.shapes, hidden: [], srcPaper: [1, 1, 1], darkBase: null, bg: [1, 1, 1], isLive: false }, src, style, 1);
		const P = { ...style, printW: 240, pxmm: W / 240, layers: r.layers, accKey: r.accKey, maps: r.maps, srcPaper: r.srcPaper, seed, tech: 'stencil' };
		out.push({ id: 'sprays', label: 'Stencil · Capas de color con sprays', ...(await run(P)), note: `sprays: ${r.layers.map(l => (STC.stencilSprayId(l.hex) ?? l.hex)).join(' · ')}` });
		dio.destroy();
		return out;
	};

	// Line and Screen with the v23.40 FS_XGEN: must be the pixels of the previous text. The previous text is rebuilt from the new one
	// (the three uniforms and the `if(uTone>0.){…}` block out) and checked against SRV/old/shadersXerox.ts; an engine whose context
	// swaps the source at shaderSource() runs it (its uTone / uBody / uFine uniforms do not exist: setting them is a no-op).
	// A NEW engine per render (D3D11 drifts between renders of one engine), three per text: every hash of one text must be a hash of the other.
	window.__xgenSame = async ({ W = 960, seed = 1, tamper = false } = {}) => {
		const E = await mod(SR + 'engine.ts'), Tx = await mod(SR + 'textures.ts'), XP = await mod(SR + 'xeroxParams.ts'), SH = await mod(SR + 'shadersXerox.ts');
		const K = await mod('/src/constants/superRiso.ts'), X = await mod('/src/constants/superRisoXerox.ts');
		const body = (t) => { const a = t.indexOf('`', t.indexOf('export const FS_XGEN')), b = t.indexOf('`', a + 1); return t.slice(a + 1, b); };
		// Works on the text as the engine sends it (it may strip comments): the block goes by its code, not by its comment.
		const toOld = (s) => s.replace(/if\(uTone>0\.\)\{[\s\S]*?tn\+gr\*uTone\);\s*\}/, '').replace(/,\s*uTone,\s*uBody,\s*uFine;/, ';');
		const norm = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').trim();   // as the Lab's portsync: comments and spacing out
		const oldText = body((await txt(BASE + 'old/shadersXerox.ts')).replace(/\r\n/g, '\n'));
		const textMatches = !norm(toOld(SH.FS_XGEN)).includes('uTone') && norm(toOld(SH.FS_XGEN)).endsWith(norm(oldText)) && norm(oldText).length > 2000;
		const assets = await Tx.loadAssets();
		const src = to2d(await window.__markerEdgeShot({ example: true, view: 'forward', width: W, superRiso: false }), W, W * .75);
		const sha = async (d) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
		const proto = WebGL2RenderingContext.prototype, real = proto.shaderSource; let old = false, swapped = 0;
		proto.shaderSource = function (sh, s) { if (old && s.includes('uTone')) { swapped++; s = toOld(s); if (tamper) s = s.replace('max(.06, length(gD)*1.4+length(gN)*.5)', 'max(.12, length(gD)*1.4+length(gN)*.5)'); } return real.call(this, sh, s); };
		const shot = async (P, useOld) => {
			old = useOld; const eng = E.createEngine(document.createElement('canvas'), assets, { preserveDrawingBuffer: true });
			eng.setSource(src, true); eng.render({ ...P }); const h = await sha(pix(to2d(eng.canvas, eng.width, eng.height))); eng.destroy(); old = false; return h;
		};
		const cases = {};
		try {
			for (const style of ['flyer', 'zine', 'water', 'photo', 'degen']) {
				const sr = K.sanitizeSuperRiso({ ...K.SUPER_RISO_DEFAULTS, technique: 'xerox', resolution: .85, reprintFps: 0, xerox: X.applyXeroxStyle(X.XEROX_DEFAULTS, style) });
				const P = { ...XP.xeroxParams(sr.xerox, W, .85), printW: 240, pxmm: W / 240, tex: 0, markers: [], keys: null, regionMap: null, orientMap: null, srcPaper: [1, 1, 1], seed, tech: 'xerox' };
				const neu = [], prev = [];
				for (let i = 0; i < 3; i++) { neu.push(await shot(P, false)); prev.push(await shot(P, true)); }
				cases[style] = { mode: sr.xerox.mode, gens: sr.xerox.gens, new: [...new Set(neu)], previous: [...new Set(prev)], same: neu.every(h => prev.includes(h)) && prev.every(h => neu.includes(h)) };
			}
		} finally { proto.shaderSource = real; }
		return { pass: textMatches && swapped > 0 && Object.values(cases).every(c => c.same), textMatches, swapped, cases };
	};
})();
