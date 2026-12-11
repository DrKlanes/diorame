import { renderFrame, type RenderContext } from './renderPipeline';
import { formatGateApplies } from '../../../utils/formatGate';

// What lies outside the Formato frame in CINEMA's 3D presets (v3.29.17, Moisés' idea: «lo que quede fuera del marco no se
// le aplique FX»). The frame is the canvas gate (utils/formatGate.ts) and carries every FX; behind it, on the whole stage,
// this draws the same scene WITHOUT FX, at half resolution, under a veil (StrataCanvas' JSX) — a camera viewfinder. It is
// never exported: every export renders the gate.
//
// Same frame as the gate by construction: the refs the live render reads (camera, shake, clocks, orbit) are copied BEFORE
// it runs, because its camera tick at the end advances them for the next frame; this render gets the copies, so its own
// tick advances nothing the live loop reads. Without a gate (no frame, DRAW, the flat view) it does nothing.

const BACKDROP_SCALE = 0.5;

type Snapshot = Pick<RenderContext, 'cameraRef' | 'lastShakeRef' | 'storyFocusRef' | 'orbitRef' | 'accumulatedTimeRef' | 'accumulatedHandheldTimeRef' | 'lastTimeRef' | 'wiggleFrameRef'>;

export type GateBackdrop = {
	/** Call right before the live renderFrame: the frame's refs as that render will read them, or null without a gate. */
	before: (rc: RenderContext) => Snapshot | null;
	/** Call right after it: draws the backdrop of that same frame into `canvas`, sized `w`×`h` CSS px. */
	after: (rc: RenderContext, snap: Snapshot | null, canvas: HTMLCanvasElement | null, w: number, h: number) => void;
	release: () => void;
};

export function createGateBackdrop(): GateBackdrop {
	const offscreen = { current: null as HTMLCanvasElement | null };
	const helper = { current: null as HTMLCanvasElement | null };
	const composition = { current: null as HTMLCanvasElement | null };
	const temp = { current: null as HTMLCanvasElement | null };
	const pixel = { current: null as HTMLCanvasElement | null };
	const shapePattern: RenderContext['shapePatternRef'] = { current: null };
	const noise: RenderContext['noiseCanvasRef'] = { current: null };
	let cleared: HTMLCanvasElement | null = null;

	const copy = <T,>(v: T): { current: T } => ({ current: (v && typeof v === 'object' ? { ...v } : v) as T });

	return {
		before: (rc) => (formatGateApplies(rc.state) ? {
			cameraRef: copy(rc.cameraRef.current),
			lastShakeRef: copy(rc.lastShakeRef.current),
			storyFocusRef: copy(rc.storyFocusRef.current),
			orbitRef: copy(rc.orbitRef.current),
			accumulatedTimeRef: copy(rc.accumulatedTimeRef.current),
			accumulatedHandheldTimeRef: copy(rc.accumulatedHandheldTimeRef.current),
			lastTimeRef: copy(rc.lastTimeRef.current),
			wiggleFrameRef: copy(rc.wiggleFrameRef.current),
		} : null),

		after: (rc, snap, canvas, w, h) => {
			if (!canvas) return;
			if (!snap || !(w > 0) || !(h > 0)) {
				// Leaving the gate: free the bitmap once.
				if (cleared !== canvas) { canvas.width = canvas.height = 0; cleared = canvas; }
				return;
			}
			cleared = null;
			if (!pixel.current) { pixel.current = document.createElement('canvas'); pixel.current.width = pixel.current.height = 1; }
			for (const r of [offscreen, helper, composition]) if (!r.current) r.current = document.createElement('canvas');
			const ctx = canvas.getContext('2d', { alpha: false });
			if (!ctx) return;
			renderFrame(ctx, {
				...rc,
				...snap,
				// No FX, and no frame: the full view, centred as without Formato (the gate shift is the frame's alone).
				state: { ...rc.state, fxMasterEnabled: false, format: null },
				isDrawing: false,
				currentPoints: [],
				transformHandlesRef: { current: null },
				poiMarkerSetAtRef: { current: 0 },
				drawnFrameRef: { current: null },
				lastRenderTimeRef: { current: 0 },
				shapePatternRef: shapePattern,
				noiseCanvasRef: noise,
				offscreenCanvasRef: offscreen,
				helperCanvasRef: helper,
				compositionCanvasRef: composition,
				pixelCanvasRef: pixel,
				tempCanvasRef: temp,
				flipButtonsEl: null,
				w, h,
				skipLiveStroke: true,
				skipCinematicOverlays: true,
				renderScale: BACKDROP_SCALE,
			});
		},

		release: () => {
			for (const r of [offscreen, helper, composition, temp, pixel]) { if (r.current) r.current.width = r.current.height = 0; r.current = null; }
		},
	};
}
