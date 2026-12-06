// Super Riso — WebGL2 engine (no UI). Ported from the lab's superRiso.engine.js (laboratorio v0.3).
// Usage:
//   const eng = createEngine(canvas, assets)      // assets: { green, exBlack, exRed, exLut }
//   eng.setSource(imageOrCanvas)                 // input frame (sRGB, opaque)
//   eng.render(params)                           // params: see DEFAULTS; seed changes the print run
// The result stays in `canvas` (WebGL2); Diorame draws it back onto offCtx.
//
// Additions over the lab (C1), all off by default so the engine behaves as in the lab:
//   - opts.preserveDrawingBuffer (lab: true)
//   - setSource(src, mip): mip=false skips the per-frame generateMipmap of the source
//   - GPU timer query (EXT_disjoint_timer_query_webgl2) when available: eng.gpuMs, async

import { EX_PXMM, VS } from './shadersCommon';
import { FS_LUT, FS_PREP, FS_SEP0, FS_FILL, FS_SEP, FS_BLUR } from './shadersSeparation';
import { FS_SCREEN, FS_SPREAD, FS_COMPOSE, FS_SCAN } from './shadersPrint';
import { MAXI, hex2rgb, lin, oklab, printedHex, rng } from './inks';
import { DEFAULTS, type EngineParams } from './panel';
import { SuperRisoShaderError } from './failure';
import { createPassProfiler, type PassProfiler } from './passProfiler';
import { warmShaderCache, shaderCacheWarmable } from './shaderCache';
import { createXerox } from './xeroxEngine';
import type { XeroxEngineParams } from './xeroxParams';
import { createStencil } from './stencilEngine';
import type { StencilEngineParams } from './stencilParams';
import { FS_SPREAD_LL, FS_SPREAD_PV, FS_SCAN_PV, FS_SCREEN_PV, FS_SCREEN_LT, FS_COPY, PV_SPREAD, PV_SCAN, PV_SCREEN, PV_LIGHT } from './shadersFast';

export type EngineAssets = { green: TexImageSource; exBlack: TexImageSource & { width: number; height: number }; exRed: TexImageSource & { width: number; height: number }; exLut: TexImageSource };
export type EngineOptions = { preserveDrawingBuffer?: boolean };
/** The engine renders into a DOM canvas or an OffscreenCanvas (C1b: transferToImageBitmap path). */
export type GLCanvas = HTMLCanvasElement | OffscreenCanvas;
/** C2a. lossless: shader variants verified identical to the lab. preview: bitmask of lossy
 *  variants (live only). toTexture: SCAN into an internal texture; present() copies it to the canvas. */
export type RenderOpts = { lossless?: boolean; preview?: number; toTexture?: boolean };
/** Riso parameters, or Fotocopia / Stencil ones (tech: 'xerox' | 'stencil'): render() dispatches on tech, like the lab's prepare(). */
export type AnyParams = Partial<EngineParams> & Partial<Omit<XeroxEngineParams, 'tech'>> & Partial<Omit<StencilEngineParams, 'tech'>> & { tech?: 'xerox' | 'stencil' };
export type Engine = {
	canvas: GLCanvas;
	gl: WebGL2RenderingContext;
	lastMs: number; width: number; height: number;
	/** CPU ms of the last setSource, split: texImage2D and generateMipmap (C1b instrumentation). */
	lastUploadMs: number; lastMipMs: number;
	gpuMs: number | null;
	/** Per-pass profiling (C2a): eng.profiler.setMode('sync' | 'timer' | 'off'). */
	profiler: PassProfiler;
	/** Which variant each switchable pass used in the last render (verification of export = full). */
	lastVariants: string;
	setSource(src: TexImageSource & { width: number; height: number }, mip?: boolean): void;
	render(params: AnyParams, opts?: RenderOpts): Engine;
	/** Exact copy of the last toTexture result to the canvas (srpipe=2). */
	present(): void;
	/** 1×1 readPixels of the canvas: returns once the GPU has finished the last render. */
	finish(): void;
	/** Releases the context. The export instance lives for the session (v3.26.116): destroyed only if an export fails. */
	destroy(): void;
	/** Lab v23.31 whenReady, as a poll: issues the technique's programs if they were never issued and says, WITHOUT blocking,
	 *  whether all of them finished compiling (COMPLETION_STATUS_KHR). Without KHR_parallel_shader_compile: always true (the
	 *  first render waits for the compile, as before). hand (Lab v23.41): Fotocopia's medium, as XeroxEngineParams.hand — 0 B/W,
	 *  1 marker, 2 watercolour: only that medium's programs are compiled. */
	ready(tech?: 'riso' | 'xerox' | 'stencil', hand?: number, ...modes: RenderOpts[]): boolean;
	/** Forces the separation LUT to be rebuilt on the next render (diagnostics). */
	invalidateLut(): void;
	/** Frees the frame-size targets (the persistent export engine between exports, v3.26.116); programs and fixed textures stay. */
	trim(): void;
};

export type TexOpts = { filter?: number; wrap?: number; mip?: boolean };
export type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; done(): boolean };
export type Target = { f: WebGLFramebuffer; t: WebGLTexture[]; w: number; h: number };
export type RunApi = {
	t(name: string, texture: WebGLTexture): void;
	f(name: string, ...v: number[]): void;
	i(name: string, v: number): void;
	fv(name: string, arr: number[], n: number): void;
	m2(name: string, arr: number[]): void;
	/** int array uniform (uniform1iv): the Stencil layer kinds and channels. */
	iv(name: string, arr: number[]): void;
};

// Generated once per session and shared by every engine instance (the export instance included).
const generated = new Map<string, HTMLCanvasElement>();
const once = (key: string, make: () => HTMLCanvasElement) => { let c = generated.get(key); if (!c) { c = make(); generated.set(key, c); } return c; };

function fiberCanvas(seed: number): HTMLCanvasElement {
	const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!;
	x.fillStyle = '#000'; x.fillRect(0, 0, N, N); const r = rng(seed); x.lineCap = 'round';
	for (let k = 0; k < 2600; k++) {
		const len = (.25 + r() * r() * 1.6) * 85, a = r() * Math.PI * 2, x0 = r() * N, y0 = r() * N, bend = (r() - .5) * .9, wdt = (.012 + r() * .03) * 85;
		x.strokeStyle = `rgba(255,255,255,${.15 + r() * .55})`; x.lineWidth = wdt;
		for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
			const ax = x0 + ox, ay = y0 + oy; if (ax < -len - 10 || ax > N + len + 10 || ay < -len - 10 || ay > N + len + 10) continue;
			x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(ax + Math.cos(a + bend) * len * .5, ay + Math.sin(a + bend) * len * .5, ax + Math.cos(a) * len, ay + Math.sin(a) * len); x.stroke();
		}
	}
	return c;
}
function inclCanvas(seed: number): HTMLCanvasElement {
	const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!;
	x.fillStyle = '#000'; x.fillRect(0, 0, N, N); const r = rng(seed); x.lineCap = 'round'; x.globalCompositeOperation = 'lighter'; const ppm = N / 61;
	for (let k = 0; k < 70; k++) {
		const ch = r() < .7 ? '255,0,0' : '0,255,0';
		const len = (.4 + r() * r() * 3.5) * ppm, a = r() * Math.PI * 2, x0 = r() * N, y0 = r() * N, bend = (r() - .5) * 1.6, wdt = (.015 + r() * .03) * ppm;
		x.strokeStyle = `rgba(${ch},${.35 + r() * .5})`; x.lineWidth = Math.max(.6, wdt);
		for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
			const ax = x0 + ox, ay = y0 + oy; if (ax < -len || ax > N + len || ay < -len || ay > N + len) continue;
			x.beginPath(); x.moveTo(ax, ay); x.bezierCurveTo(ax + Math.cos(a + bend) * len * .35, ay + Math.sin(a + bend) * len * .35, ax + Math.cos(a - bend) * len * .7, ay + Math.sin(a - bend) * len * .7, ax + Math.cos(a) * len, ay + Math.sin(a) * len); x.stroke();
		}
	}
	for (let k = 0; k < 160; k++) { x.fillStyle = `rgba(255,0,0,${.2 + r() * .6})`; const rr = (.02 + r() * r() * .12) * ppm; x.beginPath(); x.arc(r() * N, r() * N, Math.max(.5, rr), 0, 7); x.fill(); }
	return c;
}

export function createEngine(canvas: GLCanvas, assets: EngineAssets, opts: EngineOptions = {}): Engine {
	const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: opts.preserveDrawingBuffer ?? true, antialias: false, premultipliedAlpha: false }) as WebGL2RenderingContext | null;
	if (!gl) throw new Error('WebGL2 no disponible');
	const MAXTEX: number = gl.getParameter(gl.MAX_TEXTURE_SIZE);
	// Lab v23.11: compile() only issues the compile and the link; status and uniforms are read at the program's FIRST USE
	// (the `u` getter, read by run()). Asking for a status right after each compile made the driver compile each batch (Riso's
	// at creation, Fotocopia's / Stencil's at their first render) one program after another; now a batch compiles in parallel
	// (KHR_parallel_shader_compile where available). Same GLSL, same programs, same errors (thrown at first use).
	// Do NOT issue Fotocopia's / Stencil's programs at creation, as the Lab does: a program whose parallel link ends long before
	// its first use did not reach Chrome's shader disk cache (measured, v3.26.95), so the NEXT session paid FS_XCOLOR again (~4 s).
	// Lab v23.31: with the extension the engine can ask whether a program finished compiling without waiting for it
	// (COMPLETION_STATUS_KHR): ready(tech) below. The live view keeps painting without the effect meanwhile (applySuperRiso).
	const PAR = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
	// v3.27.7: with the extension and the cache warmer (shaderCache.ts), compile() only NOTES the program; ready() issues it when
	// the warmer is done with its sources, and the link then comes out of the GPU process's memory (~0.2 s). Issued at once, as
	// up to v3.27.6, the page and the warmer compiled FS_XCOLOR at the same time: the effect came 2–4 s later the first time.
	// Without the extension or the warmer, or at a first use that comes earlier (a render nobody asked ready() for, an export
	// that gave up waiting), the programs are issued on the spot: the blocking first use, as before.
	const held = new Set<() => void>();
	function compile(fs: string): Program {
		const p = gl!.createProgram()!, sh: WebGLShader[] = [];
		let u: Program['u'] | null = null, out = false;
		const emit = () => {
			if (out) return; out = true; held.delete(emit);
			for (const [t, src] of [[gl!.VERTEX_SHADER, VS], [gl!.FRAGMENT_SHADER, fs]] as const) {
				const s = gl!.createShader(t)!; gl!.shaderSource(s, src); gl!.compileShader(s); gl!.attachShader(p, s); sh.push(s);
			}
			gl!.bindAttribLocation(p, 0, 'p'); gl!.linkProgram(p);
		};
		fresh.push([fs, emit]);
		if (PAR && shaderCacheWarmable()) held.add(emit); else emit();
		return {
			p,
			done: () => !!u || (out && (!PAR || !!gl!.getProgramParameter(p, PAR.COMPLETION_STATUS_KHR))),
			get u() {
				if (u) return u;
				held.forEach(e => e());   // not issued yet: every noted program at once, so they still compile in parallel
				if (!gl!.getProgramParameter(p, gl!.LINK_STATUS)) {
					const bad = sh.find(s => !gl!.getShaderParameter(s, gl!.COMPILE_STATUS));
					throw new SuperRisoShaderError((bad ? gl!.getShaderInfoLog(bad) ?? 'shader compile error' : gl!.getProgramInfoLog(p) ?? 'program link error'));
				}
				const U: Program['u'] = {}; const n: number = gl!.getProgramParameter(p, gl!.ACTIVE_UNIFORMS);
				for (let i = 0; i < n; i++) { const info = gl!.getActiveUniform(p, i)!; U[info.name.replace(/\[0\]$/, '')] = gl!.getUniformLocation(p, info.name); }
				return (u = U);
			},
		};
	}
	// C2a variants, compiled on first use.
	const variants = new Map<string, Program>();
	const variant = (src: string) => { let p = variants.get(src); if (!p) { p = compile(src); variants.set(src, p); } return p; };
	const fresh: [fs: string, emit: () => void][] = [];   // programs whose sources ready() has not handed to the cache warmer yet (shaderCache.ts)
	let warming = 0;              // cache-warmer batches still compiling: ready() asks the GPU process nothing meanwhile
	// Lab v23.41 (v3.28.1): a program is compiled the first time it is asked for (PR.xxx), not at creation, so the cache warmer
	// gets one technique at a time: a session that opens in Fotocopia or Stencil compiles only prep, blur and scan of these ten.
	// riso() asks for the ten at once (ready('riso') and every Riso render), so they still compile in parallel.
	const SRC = { fill: FS_FILL, sep0: FS_SEP0, lut: FS_LUT, prep: FS_PREP, sep: FS_SEP, blur: FS_BLUR, screen: FS_SCREEN, spread: FS_SPREAD, compose: FS_COMPOSE, scan: FS_SCAN };
	const made: Partial<Record<keyof typeof SRC, Program>> = {};
	const PR = new Proxy({} as Record<keyof typeof SRC, Program>, { get: (_, k) => made[k as keyof typeof SRC] ??= compile(SRC[k as keyof typeof SRC]) });
	const riso = () => (Object.keys(SRC) as (keyof typeof SRC)[]).map(k => PR[k]);
	// Every status query is a synchronous round trip to the GPU process, and that process translates each batch of shaders on
	// its own thread before it can answer: measured cold (v3.26.116), the first COMPLETION_STATUS_KHR after issuing Riso waited
	// 275 ms, 500 ms in all. A fence answers without a round trip (WebGL 2 updates sync objects between tasks): ready() asks
	// nothing until the GPU process has gone past the batch, and the per-program polls that follow are cheap.
	let fence: WebGLSync | null = null;
	/** The SCREEN / SPREAD / SCAN programs a Riso render with these options runs (C2a variants: compiled at first use). */
	const risoVariants = (o: RenderOpts) => {
		const pv = o.preview ?? 0, ll = !!o.lossless || pv !== 0, light = !!(pv & PV_LIGHT);
		return {
			screen: light ? variant(FS_SCREEN_LT) : (pv & PV_SCREEN) ? variant(FS_SCREEN_PV) : PR.screen,
			spread: (pv & PV_SPREAD) ? variant(FS_SPREAD_PV) : ll ? variant(FS_SPREAD_LL) : PR.spread,
			scan: (pv & PV_SCAN) ? variant(FS_SCAN_PV) : PR.scan,
		};
	};
	const fenceBatch = () => { if (!PAR) return; if (fence) gl!.deleteSync(fence); fence = gl!.fenceSync(gl!.SYNC_GPU_COMMANDS_COMPLETE, 0); gl!.flush(); };
	const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	function tex(w: number, h: number, { filter = gl!.LINEAR, wrap = gl!.CLAMP_TO_EDGE }: TexOpts = {}): WebGLTexture {
		const t = gl!.createTexture()!; gl!.bindTexture(gl!.TEXTURE_2D, t);
		gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, filter); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, filter);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, wrap); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, wrap); return t;
	}
	function texFrom(src: TexImageSource, { filter = gl!.LINEAR, wrap = gl!.CLAMP_TO_EDGE, mip = false }: TexOpts = {}, t: WebGLTexture = gl!.createTexture()!): WebGLTexture {
		gl!.bindTexture(gl!.TEXTURE_2D, t);
		gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false); gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, gl!.RGBA, gl!.UNSIGNED_BYTE, src);
		if (mip) gl!.generateMipmap(gl!.TEXTURE_2D);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, mip ? gl!.LINEAR_MIPMAP_LINEAR : filter); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, filter);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, wrap); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, wrap); return t;
	}
	function target(w: number, h: number, n = 1): Target {
		const f = gl!.createFramebuffer()!; gl!.bindFramebuffer(gl!.FRAMEBUFFER, f); const ts: WebGLTexture[] = [];
		for (let i = 0; i < n; i++) { const t = tex(w, h); gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0 + i, gl!.TEXTURE_2D, t, 0); ts.push(t); }
		gl!.drawBuffers(ts.map((_, i) => gl!.COLOR_ATTACHMENT0 + i)); return { f, t: ts, w, h };
	}
	function freeTarget(T: Target) { T.t.forEach(t => gl!.deleteTexture(t)); gl!.deleteFramebuffer(T.f); }
	const profiler = createPassProfiler(gl);
	function run(name: string, prog: Program, tg: Target | null, setup?: (a: RunApi) => void) {
		const w = tg ? tg.w : canvas.width, h = tg ? tg.h : canvas.height;
		const U = prog.u;                                       // first use: waits for this program's compile and checks it (throws)
		gl!.useProgram(prog.p); gl!.bindFramebuffer(gl!.FRAMEBUFFER, tg ? tg.f : null); gl!.viewport(0, 0, w, h);
		let unit = 0;
		const api: RunApi = {
			t(name, texture) { if (U[name] == null) return; gl!.activeTexture(gl!.TEXTURE0 + unit); gl!.bindTexture(gl!.TEXTURE_2D, texture); gl!.uniform1i(U[name], unit); unit++; },
			f(name, ...v) { const l = U[name]; if (l == null) return; if (v.length === 1) gl!.uniform1f(l, v[0]); else if (v.length === 2) gl!.uniform2f(l, v[0], v[1]); else if (v.length === 3) gl!.uniform3f(l, v[0], v[1], v[2]); else gl!.uniform4f(l, v[0], v[1], v[2], v[3]); },
			i(name, v) { if (U[name] != null) gl!.uniform1i(U[name], v); },
			fv(name, arr, n) { const l = U[name]; if (l == null) return; const a = new Float32Array(arr); if (n === 1) gl!.uniform1fv(l, a); else if (n === 2) gl!.uniform2fv(l, a); else gl!.uniform3fv(l, a); },
			m2(name, arr) { if (U[name] != null) gl!.uniformMatrix2fv(U[name], false, new Float32Array(arr)); },
			iv(name, arr) { if (U[name] != null) gl!.uniform1iv(U[name], new Int32Array(arr)); },
		};
		api.f('uRes', w, h); setup && setup(api);
		const q = profiler.mode === 'off' ? null : profiler.before(name, { w, h, att: tg ? tg.t.length : 1 });
		gl!.drawArrays(gl!.TRIANGLES, 0, 3);
		if (profiler.mode !== 'off') profiler.after(name, q);
	}

	// texturas fijas
	const greenTex = texFrom(assets.green, { wrap: gl.REPEAT });
	const EX = {
		b: texFrom(assets.exBlack, { wrap: gl.REPEAT, mip: true }), bs: [assets.exBlack.width, assets.exBlack.height],
		r: texFrom(assets.exRed, { wrap: gl.REPEAT, mip: true }), rs: [assets.exRed.width, assets.exRed.height],
		lut: texFrom(assets.exLut),
	};
	const fibTex = texFrom(once('fib11', () => fiberCanvas(11)), { wrap: gl.REPEAT, mip: true }), incTex = texFrom(once('inc23', () => inclCanvas(23)), { wrap: gl.REPEAT, mip: true });
	const exU = (a: RunApi) => { a.t('uExB', EX.b); a.t('uExR', EX.r); a.t('uExLut', EX.lut); a.f('uExBSize', EX.bs[0], EX.bs[1]); a.f('uExRSize', EX.rs[0], EX.rs[1]); a.f('uExPxMm', EX_PXMM); };

	let xerox: ReturnType<typeof createXerox> | null = null, stencil: ReturnType<typeof createStencil> | null = null;
	const host = () => ({ gl: gl!, compile, run, target, freeTarget, texFrom, greenTex, fibTex, PR: { prep: PR.prep, blur: PR.blur, scan: PR.scan } });
	const LUT = target(33 * 33, 33, 2); let lutKey = '';
	const srcTex = gl.createTexture()!; let srcW = 0, srcH = 0;
	let TG: Record<'prep' | 'sep' | 'tmp' | 'loc' | 'qtmp' | 'sol' | 'scr' | 'cov' | 'comp' | 'out', Target> | null = null, simW = 0, simH = 0;
	function ensureTargets(w: number, h: number) {
		if (w === simW && h === simH) return; simW = w; simH = h;
		if (TG) Object.values(TG).forEach(freeTarget);
		const qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
		TG = { prep: target(w, h), sep: target(w, h, 2), tmp: target(w, h, 2), loc: target(w, h, 2), qtmp: target(qw, qh, 2), sol: target(qw, qh, 2), scr: target(w, h, 2), cov: target(w, h, 2), comp: target(w, h), out: target(w, h) };
		canvas.width = w; canvas.height = h;
	}

	// GPU timer (quality detection and profiling): one query in flight, result read on a later frame.
	const timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
	let pendingQuery: WebGLQuery | null = null;
	function pollTimer() {
		if (!timerExt || !pendingQuery) return;
		if (!gl!.getQueryParameter(pendingQuery, gl!.QUERY_RESULT_AVAILABLE)) return;
		const disjoint = gl!.getParameter(timerExt.GPU_DISJOINT_EXT);
		if (!disjoint) eng.gpuMs = gl!.getQueryParameter(pendingQuery, gl!.QUERY_RESULT) / 1e6;
		gl!.deleteQuery(pendingQuery); pendingQuery = null;
	}

	const eng: Engine = {
		canvas, gl, lastMs: 0, width: 0, height: 0, gpuMs: null, lastUploadMs: 0, lastMipMs: 0, profiler, lastVariants: '',
		// fotograma de entrada; en Diorame: el frame aplanado de cada render
		// Same GL state as the lab's texFrom(src, { mip }), split in two so each stage can be timed:
		// in WebKit the synchronous readbacks land in the stage that triggers them.
		setSource(src, mip = true) {
			srcW = src.width; srcH = src.height;
			const t0 = performance.now();
			texFrom(src, {}, srcTex);
			const t1 = performance.now();
			if (mip) {
				gl!.bindTexture(gl!.TEXTURE_2D, srcTex);
				gl!.generateMipmap(gl!.TEXTURE_2D);
				gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
			}
			eng.lastUploadMs = t1 - t0; eng.lastMipMs = performance.now() - t1;
		},
		invalidateLut() { lutKey = ''; },
		trim() {
			if (TG) Object.values(TG).forEach(freeTarget);
			TG = null; simW = simH = 0; xerox?.trim(); stencil?.trim();
			canvas.width = canvas.height = 1;
		},
		present() {
			if (!TG) return;
			const T = TG;
			run('PRESENT', variant(FS_COPY), null, a => { a.t('uT', T.out.t[0]); });
		},
		finish() {
			gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
			gl!.readPixels(0, 0, 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, new Uint8Array(4));
		},
		destroy() {
			gl!.getExtension('WEBGL_lose_context')?.loseContext();
		},
		ready(tech = 'riso', hand = 0, ...modes) {
			if (!PAR || !shaderCacheWarmable()) return true;
			// Fotocopia / Stencil issue their own programs here the first time (as their first render did), never at creation (trap 11);
			// Riso, the C2a variants its modes will use (FS_SPREAD_LL at the full level: 575 ms of first use measured cold).
			// Lab v23.41: only this technique's programs — in Fotocopia, only this medium's — are noted, warmed and asked about.
			const own = tech === 'xerox' ? (xerox ??= createXerox(host())).programs(hand) : tech === 'stencil' ? (stencil ??= createStencil(host())).programs()
				: modes.flatMap(o => Object.values(risoVariants(o)));
			const base = tech === 'riso' ? riso() : [PR.prep, PR.blur, PR.scan];
			// A worker links these sources first, so they reach the disk cache; then the noted programs are issued here, and fenced.
			if (fresh.length) { const batch = fresh.splice(0); warming++; void warmShaderCache(VS, batch.map(b => b[0])).then(() => { warming--; batch.forEach(b => b[1]()); fenceBatch(); }); }
			if (warming) return false;
			if (fence) {
				if (gl!.getSyncParameter(fence, gl!.SYNC_STATUS) !== gl!.SIGNALED) return false;
				gl!.deleteSync(fence); fence = null;
			}
			return base.every(p => p.done()) && own.every(p => p.done());
		},
		render(params, opts = {}) {
			const P: EngineParams = Object.assign({}, DEFAULTS, params);
			const pv = opts.preview ?? 0, ll = !!opts.lossless || pv !== 0, light = !!(pv & PV_LIGHT);   // risoVariants() decides the same
			const lvl = (bit: number, hasLL: boolean) => (pv & bit) ? 'preview' : (ll && hasLL) ? 'lossless' : 'lab';
			eng.lastVariants = `screen:${light ? 'light' : lvl(PV_SCREEN, false)} spread:${lvl(PV_SPREAD, true)} scan:${lvl(PV_SCAN, false)}`;
			const t0 = performance.now();
			pollTimer();
			if (profiler.mode !== 'off') profiler.frameStart();
			// The whole-render query cannot be open while per-pass queries run.
			const query = (timerExt && !pendingQuery && profiler.mode !== 'timer') ? gl!.createQuery() : null;
			if (query) gl!.beginQuery(timerExt!.TIME_ELAPSED_EXT, query);
			let w = Math.round(P.printW * P.pxmm), h = Math.round(w * srcH / srcW);
			const lim = Math.min(MAXTEX, 6144); if (Math.max(w, h) > lim) { const s = lim / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
			const xr = params.tech === 'xerox' || params.tech === 'stencil';
			// Fotocopia / Stencil: multiples of 4, so the ¼ targets fall exactly on the full grid (the lab's tiles are aligned to 4 px).
			if (xr) { w = Math.max(4, w & ~3); h = Math.max(4, h & ~3); }
			ensureTargets(w, h); eng.width = w; eng.height = h;
			const T = TG!;
			if (xr) {
				const shared = { prep: T.prep, qtmp: T.qtmp, comp: T.comp, out: T.out };
				if (params.tech === 'stencil') (stencil ??= createStencil(host())).render(params as Partial<StencilEngineParams>, shared, srcTex, srcW, srcH, w, h, !!opts.toTexture, light);
				else (xerox ??= createXerox(host())).render(params as Partial<XeroxEngineParams>, shared, srcTex, srcW, srcH, w, h, !!opts.toTexture, light);
				eng.lastVariants = (params.tech ?? 'xerox') + (light ? ' light' : '');
				if (query) { gl!.endQuery(timerExt!.TIME_ELAPSED_EXT); pendingQuery = query; }
				gl!.flush();
				eng.lastMs = performance.now() - t0; return eng;
			}
			riso();   // a first use nobody asked ready() for: the ten at once, as when they were issued at creation
			const pxmm = w / P.printW, paperLin = lin(hex2rgb(P.paper)), N = Math.min(MAXI, P.inks.length);
			const inks = P.inks.concat(Array(MAXI).fill('#000000')).slice(0, MAXI), opac = P.opac.concat(Array(MAXI).fill(.15)).slice(0, MAXI);
			const inkLin: number[] = []; for (let i = 0; i < MAXI; i++) inkLin.push(...lin(hex2rgb(printedHex(inks[i]))));
			const exSel = inks.map(h => oklab(hex2rgb(printedHex(h)))[0] < .42 ? 0 : 1);
			// la tabla de separación solo se recalcula si cambian tintas, papel o costes
			const key = JSON.stringify([inks, opac, N, P.paper, P.inkCost, P.pair]);
			if (key !== lutKey) { run('LUT', PR.lut, LUT, a => { a.fv('uInk', inkLin, 3); a.i('uN', N); a.f('uPaper', ...paperLin); a.f('uMu', P.inkCost * .25); }); lutKey = key; }
			run('PREP', PR.prep, T.prep, a => { a.t('uSrc', srcTex); a.f('uSrcRes', srcW, srcH); a.f('uSmoothPx', P.smooth * srcW / P.printW); a.f('uSrcPaper', ...P.srcPaper); a.f('uPaper', ...paperLin); });
			const R = rng(P.seed * 7919 + 13); const M: number[] = [], Tt: number[] = [];
			for (let i = 0; i < MAXI; i++) {
				const ang = (R() * 2 - 1) * P.rot * Math.PI / 180, sc = 1 + (R() * 2 - 1) * P.scl / 1000, ca = Math.cos(ang) * sc, sa = Math.sin(ang) * sc;
				M.push(ca, sa, -sa, ca); const a = R() * Math.PI * 2, m = P.misreg * Math.sqrt(R()); Tt.push(Math.cos(a) * m, Math.sin(a) * m);
			}
			// lab v21: SEP0 reads the coverage LUT trilinearly; the blurred PREP it used to need is gone.
			run('SEP0', PR.sep0, T.tmp, a => { a.t('uPrep', T.prep.t[0]); a.t('uSetA', LUT.t[0]); a.t('uSetB', LUT.t[1]); a.i('uN', N); a.f('uMinDot', P.minDot); });
			// uM is a mat2[8]: the lab's m2() sends all 8 matrices in one uniformMatrix2fv call.
			// Overprint / trap (lab v18): light inks continue under the darker inks printed after them, with the density of their
			// surroundings, so misregistration no longer opens white paper threads beside each dark stroke. Fill width > misregistration.
			const fillMm = Math.max(.2, P.misreg * .9 + .12), fsg = Math.max(.3, fillMm * pxmm / 4);
			run('BLUR fill ¼ H', PR.blur, T.qtmp, a => { a.t('uTexA', T.tmp.t[0]); a.t('uTexB', T.tmp.t[1]); a.f('uDir', 1, 0); a.f('uSig', fsg); });
			run('BLUR fill ¼ V', PR.blur, T.sol, a => { a.t('uTexA', T.qtmp.t[0]); a.t('uTexB', T.qtmp.t[1]); a.f('uDir', 0, 1); a.f('uSig', fsg); });
			run('FILL', PR.fill, T.loc, a => { a.t('uRawA', T.tmp.t[0]); a.t('uRawB', T.tmp.t[1]); a.t('uWA', T.sol.t[0]); a.t('uWB', T.sol.t[1]); a.i('uN', N); a.f('uFill', P.fill); });
			run('WARP', PR.sep, T.sep, a => { a.f('uPxMm', pxmm); a.t('uSA', T.loc.t[0]); a.t('uSB', T.loc.t[1]); a.i('uN', N); a.f('uCtr', P.printW / 2, h / pxmm / 2); a.m2('uM', M); a.fv('uT', Tt, 2); });
			const blur2 = (label: string, src: Target, tmp: Target, dst: Target, sigPx: number) => {
				run(`BLUR ${label} H`, PR.blur, tmp, a => { a.t('uTexA', src.t[0]); a.t('uTexB', src.t[1]); a.f('uDir', 1, 0); a.f('uSig', sigPx); });
				run(`BLUR ${label} V`, PR.blur, dst, a => { a.t('uTexA', tmp.t[0]); a.t('uTexB', tmp.t[1]); a.f('uDir', 0, 1); a.f('uSig', sigPx); });
			};
			blur2('loc', T.sep, T.tmp, T.loc, .22 * pxmm);
			blur2('sol ¼', T.sep, T.qtmp, T.sol, 1.5 * pxmm / 4);
			const V = risoVariants(opts);
			run('SCREEN', V.screen, T.scr, a => {
				exU(a); a.f('uPxMm', pxmm); a.f('uSeed', P.seed); a.t('uSepA', T.sep.t[0]); a.t('uSepB', T.sep.t[1]); a.t('uSolA', T.sol.t[0]); a.t('uSolB', T.sol.t[1]); a.t('uLocA', T.loc.t[0]); a.t('uLocB', T.loc.t[1]); a.t('uGreen', greenTex);
				a.i('uN', N); a.i('uMode', +P.screen); a.f('uGrain', P.grain); a.f('uLoad', P.inkLoad); a.f('uLpi', P.lpi); a.f('uMottle', P.mottle); a.f('uStarve', P.starve); a.f('uTexAmp', P.texAmp); a.f('uStreak', P.streak); a.f('uSolidLv', P.solidLv); a.fv('uExSel', exSel, 1); a.f('uTrap', P.trap);
			});
			run('SPREAD', V.spread, T.cov, a => {
				exU(a); a.f('uPxMm', pxmm); a.f('uSeed', P.seed); a.t('uScrA', T.scr.t[0]); a.t('uScrB', T.scr.t[1]); a.t('uSepA', T.sep.t[0]); a.t('uSepB', T.sep.t[1]); a.t('uLocA', T.loc.t[0]); a.t('uLocB', T.loc.t[1]);
				a.i('uN', N); a.f('uBleedPx', P.bleed * pxmm); a.f('uGain', P.gain); a.f('uEdge', P.edge); a.f('uSolidLv', P.solidLv); a.fv('uExSel', exSel, 1);
			});
			run('COMPOSE', PR.compose, T.comp, a => {
				exU(a); a.f('uPxMm', pxmm); a.f('uSeed', P.seed); a.t('uCovA', T.cov.t[0]); a.t('uCovB', T.cov.t[1]); a.t('uSolA', T.sol.t[0]); a.t('uSolB', T.sol.t[1]); a.f('uStarve', P.starve); a.t('uFib', fibTex); a.t('uInc', incTex); a.i('uN', N); a.fv('uInk', inkLin, 3); a.fv('uOp', opac, 1); a.f('uPaper', ...paperLin);
				a.f('uPaperTex', P.paperTex); a.f('uFibers', P.fibers); a.f('uIncl', P.incl); a.f('uVoids', P.voids); a.f('uMottle', P.mottle); a.f('uTexAmp', P.texAmp); a.fv('uExSel', exSel, 1);
			});
			run('SCAN', V.scan, opts.toTexture ? T.out : null, a => { a.f('uSeed', P.seed); a.t('uComp', T.comp.t[0]); a.f('uBlurPx', P.scanBlur); a.f('uNoise', P.scanNoise); a.i('uNorm', +P.normWhite); a.f('uPaper', ...paperLin); });
			if (query) { gl!.endQuery(timerExt!.TIME_ELAPSED_EXT); pendingQuery = query; }
			gl!.flush();
			eng.lastMs = performance.now() - t0; return eng;
		},
	};
	return eng;
}
