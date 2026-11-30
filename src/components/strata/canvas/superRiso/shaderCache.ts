// Super Riso — fills Chrome's shader cache without blocking the page (v3.26.116).
// The live engine waits for its programs WITHOUT blocking (COMPLETION_STATUS_KHR, Lab v23.31: engine.ready). Measured on
// v3.26.116 (RTX 5070 Ti, ANGLE / D3D11, 3 sessions per profile): a program whose link finished before anyone asked for it never
// reached the browser's shader disk cache, so EVERY session compiled Fotocopia cold again (9.6–10 s without the effect, against
// 0.15 s from the second session with the blocking first use). REFERENCE.md §14, trap 11. What did reach the cache is a link
// waited for while pending — so a worker does exactly that with the same sources, blocking only its own thread, and the next
// session finds the programs ready. The page asks the GPU process nothing until the worker is done: run in parallel, its status
// polls queued behind the worker's shader translation (blocks of 270–450 ms measured). Without Worker + OffscreenCanvas
// WebGL2, engine.ready() falls back to the blocking first use of v3.26.115, which does fill the cache.
// The VS, the attribute binding and the sources must be those of engine.compile(): the cache is keyed by them.

const CODE = `onmessage = e => {
	const { vs, list } = e.data; let gl = null;
	try { gl = new OffscreenCanvas(1, 1).getContext('webgl2'); } catch (_) {}
	if (!gl) { postMessage(0); return; }
	gl.getExtension('KHR_parallel_shader_compile');
	const progs = list.map(fs => { const p = gl.createProgram();
		for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
		gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return p; });
	for (const p of progs) gl.getProgramParameter(p, gl.LINK_STATUS);
	const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
	postMessage(1);
};`;

const sent = new Set<string>();
let usable = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';

/** false: no worker can compile here (or one already failed to get WebGL2) — the engine waits the blocking way. */
export const shaderCacheWarmable = () => usable;

/** Compiles these fragment shaders (with the engine's VS) in a worker, once per source and page. Resolves when it is done. */
export function warmShaderCache(vs: string, list: readonly string[]): Promise<void> {
	const todo = list.filter(s => !sent.has(s));
	if (!todo.length || !usable) return Promise.resolve();
	todo.forEach(s => sent.add(s));
	return new Promise(resolve => {
		try {
			const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' }));
			const w = new Worker(url);
			const end = (ok: boolean) => { if (!ok) usable = false; w.terminate(); URL.revokeObjectURL(url); resolve(); };
			w.onmessage = e => end(e.data === 1); w.onerror = () => end(false);
			w.postMessage({ vs, list: todo });
		} catch (_) { usable = false; resolve(); }
	});
}
