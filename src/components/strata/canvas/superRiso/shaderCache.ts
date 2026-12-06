// Super Riso — fills Chrome's shader cache without blocking the page (v3.26.116) nor holding its frames back (6 Dec 2026).
// The live engine waits for its programs WITHOUT blocking (COMPLETION_STATUS_KHR, Lab v23.31: engine.ready), and a program
// linked that way never reaches the browser's shader disk cache: EVERY session compiled Fotocopia cold again (9.4–14 s without
// the effect, against 0.2 s). REFERENCE.md §14, trap 11. Why (Chromium's source, then measured): with
// KHR_parallel_shader_compile enabled, linkProgram carries a completion query and it is the GPU process that resolves the link
// when the query completes — outside the window in which a finished binary is also written to disk. A link resolved by a
// command of the page (LINK_STATUS) is written. So a worker links the same sources in a context where the extension is NOT
// enabled yet (no query), enables it afterwards only to ask COMPLETION_STATUS_KHR, and asks LINK_STATUS once a program is
// complete: that resolves it and the next session finds it ready. Up to v3.27.4 the worker waited for each link with a
// blocking LINK_STATUS instead: the cache was filled too, but that wait held the GPU process, which presents every frame of
// the page — no frames for ~10 s while Fotocopia compiled (tools/load-timing/README.md). Do not enable the extension before
// linkProgram here, and do not drop the LINK_STATUS: either way the programs stop reaching the disk and nothing fails.
// The page asks the GPU process nothing until the worker is done: run in parallel, its status polls queued behind the worker's
// shader translation (blocks of 270–450 ms measured). Without Worker + OffscreenCanvas WebGL2, engine.ready() falls back to
// the blocking first use of v3.26.115, which does fill the cache; without the extension in the worker, LINK_STATUS waits.
// The VS, the attribute binding and the sources must be those of engine.compile(): the cache is keyed by them.
// Lab v23.41 (v3.28.1): it warms ONE TECHNIQUE AT A TIME. The engine notes a program the first time it is asked for, so the list it
// hands over holds only the technique in use — in Fotocopia, only its medium: the marker's colour program (FS_XCOLOR_M, ~5.7 s cold
// on Direct3D) is not compiled for a B/W or watercolour copy, nor Riso's seven own programs for a session that opens elsewhere.

const CODE = `onmessage = e => {
	const { vs, list } = e.data; let gl = null;
	try { gl = new OffscreenCanvas(1, 1).getContext('webgl2'); } catch (_) {}
	if (!gl) { postMessage(0); return; }
	const left = new Set(list.map(fs => { const p = gl.createProgram();
		for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
		gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return p; }));
	const par = gl.getExtension('KHR_parallel_shader_compile');
	const ask = () => {
		for (const p of left) if (!par || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)) { gl.getProgramParameter(p, gl.LINK_STATUS); left.delete(p); }
		if (left.size) { setTimeout(ask, 50); return; }
		const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
		postMessage(1);
	};
	ask();
};`;

// v3.27.7: the engines issue their own programs when this resolves (engine.ts), so it resolves when EVERY source of the list
// is done — also the ones another engine sent before and that are still compiling (the export engine asked for the live view's
// sources got an answer at once, and compiled FS_XCOLOR (one program then) at the same time as the worker).
const sent = new Map<string, Promise<void>>();
let usable = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';

/** false: no worker can compile here (or one already failed to get WebGL2) — the engine waits the blocking way. */
export const shaderCacheWarmable = () => usable;

/** Compiles these fragment shaders (with the engine's VS) in a worker, once per source and page. Resolves when all of them are done. */
export function warmShaderCache(vs: string, list: readonly string[]): Promise<void> {
	if (!usable) return Promise.resolve();
	const todo = list.filter(s => !sent.has(s));
	if (todo.length) {
		const job = new Promise<void>(resolve => {
			try {
				const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' }));
				const w = new Worker(url);
				const end = (ok: boolean) => { if (!ok) usable = false; w.terminate(); URL.revokeObjectURL(url); resolve(); };
				w.onmessage = e => end(e.data === 1); w.onerror = () => end(false);
				w.postMessage({ vs, list: todo });
			} catch (_) { usable = false; resolve(); }
		});
		todo.forEach(s => sent.set(s, job));
	}
	return Promise.all(list.map(s => sent.get(s))).then(() => {});
}
