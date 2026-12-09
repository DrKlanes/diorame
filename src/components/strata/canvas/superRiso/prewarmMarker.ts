// Super Riso — Fotocopia's marker compiled ahead, in the background (v3.29.3). Fotocopia's default style is the marker (zine), and its
// colour program FS_XCOLOR_M is ~5.5 s of compile, cold, on Direct3D (measured alone; the other six of the medium add ~0.5 s): the
// first switch to Fotocopia in a browser showed the canvas wait for ~5.7 s. Nothing in the image changes: same sources, same VS, same
// programs; this only hands them to the cache warmer (shaderCache.ts) EARLIER. When the user then picks Fotocopia, Engine.ready()
// finds those sources already sent: it waits for what is left of that job (or for nothing) and its link comes out of the GPU process's
// memory (~0.2 s), as the export engine's do (§14, trap 11). The worker links before enabling the extension, so the programs also
// reach the disk cache, as when the live view asks for them: later sessions find them there (~0.2 s for the whole batch).
// Two moments, whichever comes first, once per page: a few seconds after the app loads, in an idle slot (useMarkerPrewarm), and once
// Super Riso's technique is ready in the live view (exportEngine.prewarmExport). Measured on desktop (RTX 5070 Ti, ANGLE / D3D11):
// no frame gap over 50 ms in DRAW while it compiles, and none added in Riso.
// Desktop only: on a touch device (iPad) the cost of a background compile while drawing is not measured [POR CONFIRMAR]; it keeps
// compiling when Fotocopia is picked, as before. And only where WebGL2 has KHR_parallel_shader_compile: without it the worker's
// LINK_STATUS waits, and in Chrome that wait held every frame of the page (v3.27.5). The watercolour (~1 s) is not warmed ahead.

import { VS } from './shadersCommon';
import { FS_PREP, FS_BLUR } from './shadersSeparation';
import { FS_SCAN } from './shadersPrint';
import { FS_XLUM, FS_XGEN, FS_XDIRT, FS_XCOMP, FS_XID, FS_XEDGE, FS_XCOLOR_M } from './shadersXerox';
import { warmShaderCache } from './shaderCache';
import { handOf } from './preparing';
import type { SuperRisoSettings } from '../../../../types/strataTypes';

let done = false;
const touch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 0 || /iPad|iPhone|Android/.test(navigator.userAgent));

function warm(gl: WebGL2RenderingContext | null): void {
	if (done || touch || !gl) return;
	done = true;
	if (!gl.getExtension('KHR_parallel_shader_compile')) return;
	void warmShaderCache(VS, [FS_PREP, FS_BLUR, FS_SCAN, FS_XLUM, FS_XGEN, FS_XDIRT, FS_XCOMP, FS_XID, FS_XEDGE, FS_XCOLOR_M]);
}

/** Live side, once the technique in use is ready: warm the marker's programs if they are not the ones in use. */
export function prewarmMarker(s: SuperRisoSettings, gl: WebGL2RenderingContext): void {
	if (s.technique === 'xerox' && handOf(s) === 1) { done = true; return; }   // the live view compiles (or compiled) them itself
	warm(gl);
}

/** App side (useMarkerPrewarm): the same, with a throwaway context to ask for the extension. */
export function prewarmMarkerAtIdle(): void {
	if (done || touch) return;
	let gl: WebGL2RenderingContext | null = null;
	try { gl = document.createElement('canvas').getContext('webgl2'); } catch (_) { /* no WebGL2: nothing to warm */ }
	warm(gl);
	gl?.getExtension('WEBGL_lose_context')?.loseContext();
}
