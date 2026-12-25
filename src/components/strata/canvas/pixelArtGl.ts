import { BAYER_MATRIX_4X4, PALETTE_CGA, PALETTE_RGB8, PALETTE_RETRO, PALETTE_HANDHELD, PALETTE_STYLIZED } from '../pixelArtPalettes';
import type { PixelArtOut } from './wholeCells';

// The pixel art of a layer in a WebGL2 shader instead of reading the layer back to the CPU (docs/ux-debt.md, «Velocidad
// del vídeo de CINE»). Nothing is read from the GPU, so the main thread never waits for it. Only the fixed palettes
// (depths 4, 6, 8, 12 and 14); any other depth, a browser without WebGL2 or a lost context take the canvas path
// (processPixelArt). The dither can differ slightly from the canvas path (the alpha is un-premultiplied in the shader,
// in floats): Moisés compared them and accepted it, and opened WebGL for this FX (13 Dec 2026; CLAUDE.md, FX rule 5).
// ON by default everywhere (WebKit included: on an iPad Pro it is the path that exports a real
// video: without it the clip came out black). In WebKit texImage2D from a 2D canvas waits for the GPU (REFERENCE.md §14,
// the Super Riso lesson), so there it costs a wait per layer, but no full-size read-back. ?pixelgl=0 turns it off.
const ON = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('pixelgl') !== '0';

const MAX_COLOURS = 32;
const VS = `#version 300 es
void main() { gl_Position = vec4(float((gl_VertexID << 1) & 2) * 2.0 - 1.0, float(gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;
// The same steps as quantizePixelArt's fixed-palette path, per art pixel: the layer's nearest texel (the one drawImage
// picks without smoothing), alpha made binary by the Bayer cell, ordered dither, closest palette colour (first wins).
const FS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uSrc; uniform vec2 uSrcSize; uniform vec2 uDstSize;
uniform vec3 uPal[${MAX_COLOURS}]; uniform int uPalN; uniform float uDScale;
out vec4 o;
const float B[16] = float[16](${BAYER_MATRIX_4X4.flat().map(v => v.toFixed(1)).join(', ')});
void main() {
	float x = floor(gl_FragCoord.x), y = uDstSize.y - 1.0 - floor(gl_FragCoord.y);
	vec4 c = texelFetch(uSrc, ivec2(floor((vec2(x, y) + 0.5) * uSrcSize / uDstSize)), 0);
	float a = floor(c.a * 255.0 + 0.5);
	float bayer = B[int(mod(y, 4.0)) * 4 + int(mod(x, 4.0))];
	if (a == 0.0 || (a < 255.0 && !(a / 255.0 > bayer / 64.0))) { o = vec4(0.0); return; }
	vec3 rgb = floor(clamp(c.rgb * (1.0 / c.a), 0.0, 1.0) * 255.0 + 0.5);
	if (uDScale > 0.0) rgb = clamp(rgb + (bayer - 31.5) / 32.0 * uDScale, 0.0, 255.0);
	float best = 1e20; vec3 pick = uPal[0];
	for (int i = 0; i < ${MAX_COLOURS}; i++) {   // no break in loops (ANGLE / D3D, REFERENCE.md §14): a guard instead
		if (i < uPalN) { vec3 d = rgb - uPal[i]; float dist = dot(d, d); if (dist < best) { best = dist; pick = uPal[i]; } }
	}
	o = vec4(pick / 255.0, 1.0);
}`;

const paletteFor = (depth: number): readonly number[][] | null => {
	const d = depth || 4;
	if (d <= 2) return null;
	if (d <= 4) return PALETTE_CGA;
	if (d <= 6) return PALETTE_RGB8;
	if (d <= 8) return PALETTE_RETRO;
	if (d === 12) return PALETTE_HANDHELD;
	if (d === 14) return PALETTE_STYLIZED;
	return null;
};

type Engine = { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; u: Record<string, WebGLUniformLocation | null>; palette: readonly number[][] | null; flat: Float32Array; maxSize: number };
// undefined = not tried yet (or dropped after a context loss); null = could not be created, tried again after RETRY_MS.
let engine: Engine | null | undefined;
let retryAt = 0;
const RETRY_MS = 2000;

function createEngine(): Engine | null {
	const canvas = document.createElement('canvas');
	const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
	if (!gl) return null;
	// A lost context (GPU reset, memory pressure on iPad) drops the engine: the next layer builds a new one instead of
	// staying on the canvas path until the page is reloaded. preventDefault lets the browser restore it.
	canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (engine && engine.canvas === canvas) engine = undefined; });
	const shader = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
	const program = gl.createProgram()!;
	gl.attachShader(program, shader(gl.VERTEX_SHADER, VS));
	gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FS));
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error('pixelArtGl:', gl.getProgramInfoLog(program)); return null; }
	gl.useProgram(program);
	gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
	for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
	for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);   // the layer as the canvas holds it: premultiplied, untouched
	const u = Object.fromEntries(['uSrc', 'uSrcSize', 'uDstSize', 'uPal', 'uPalN', 'uDScale'].map(n => [n, gl.getUniformLocation(program, n)]));
	const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
	const maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, dims[0], dims[1]);
	return { canvas, gl, u, palette: null, flat: new Float32Array(MAX_COLOURS * 3), maxSize };
}

/** Whether the frame's pixel art goes through the shader: the switch is on and this depth is one of the fixed palettes. */
export const pixelArtGlFor = (depth: number): boolean => ON && paletteFor(depth) !== null;

/**
 * The layer's pixel art, in place, on the GPU. `sw` × `sh`: the art-pixel grid (the size of the buffer the canvas path
 * uses). `out`: where it goes, if not back over the layer (wholeCells.ts). False when it could not run (no WebGL2, context
 * lost, a layer larger than the GPU's texture limit): the caller takes the canvas path for that layer.
 */
export function processPixelArtGl(targetCtx: CanvasRenderingContext2D, w: number, h: number, sw: number, sh: number, depth: number, dither: number, out: PixelArtOut = { ctx: targetCtx, w, h }): boolean {
	const palette = paletteFor(depth);
	if (!ON || !palette) return false;
	if (engine === undefined || (engine === null && performance.now() >= retryAt)) {
		engine = createEngine();
		if (!engine) retryAt = performance.now() + RETRY_MS;
	}
	if (!engine || engine.gl.isContextLost()) return false;
	const { canvas, gl, u, maxSize } = engine;
	// A layer the GPU cannot take as a texture (an HQ export of a huge view) would upload nothing and the shader
	// would sample the previous layer's texture: that layer goes through the canvas path instead.
	if (targetCtx.canvas.width > maxSize || targetCtx.canvas.height > maxSize || sw > maxSize || sh > maxSize) return false;
	if (canvas.width !== sw || canvas.height !== sh) { canvas.width = sw; canvas.height = sh; }
	gl.viewport(0, 0, sw, sh);
	gl.uniform1i(u.uSrc, 0);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, targetCtx.canvas);
	// Every uniform is set on every pass (REFERENCE.md §14); the palette array is built once per palette.
	if (engine.palette !== palette) { engine.flat = new Float32Array(MAX_COLOURS * 3); palette.forEach((c, i) => engine!.flat.set(c, i * 3)); engine.palette = palette; }
	gl.uniform3fv(u.uPal, engine.flat);
	gl.uniform1i(u.uPalN, palette.length);
	gl.uniform2f(u.uSrcSize, w, h);
	gl.uniform2f(u.uDstSize, sw, sh);
	gl.uniform1f(u.uDScale, dither > 0 ? (32 * 0.4) * dither : 0);
	gl.drawArrays(gl.TRIANGLES, 0, 3);

	out.ctx.save();
	out.ctx.globalCompositeOperation = 'copy';
	out.ctx.imageSmoothingEnabled = false;
	out.ctx.drawImage(canvas, 0, 0, sw, sh, 0, 0, out.w, out.h);
	out.ctx.restore();
	return true;
}
