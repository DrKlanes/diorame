import type { RenderContext } from './renderContext';
import { renderFrame } from './renderPipeline';
import { formatGateApplies, formatGateOf } from '../../../utils/formatGate';
import { isFlatView } from '../../../utils/flatView';

// What lies outside the Formato frame in CINEMA's 3D presets (Moisés' idea: «lo que quede fuera del marco no se
// le aplique FX»). The frame is the canvas gate (utils/formatGate.ts) and carries every FX; behind it, on the whole stage,
// this draws the same scene WITHOUT FX, at half resolution, under a veil (StrataCanvas' JSX) — a camera viewfinder. It is
// never exported: every export renders the gate.
//
// Same frame as the gate by construction: the refs the live render reads (camera, shake, clocks, orbit) are copied BEFORE
// it runs, because its camera tick at the end advances them for the next frame; this render gets the copies, so its own
// tick advances nothing the live loop reads. Without a gate (no frame, DRAW, the flat view) it does nothing.

// Knobs for calibrating by eye and measuring on the iPad with one push: ?gatebg=0 turns the backdrop off (the
// solid stage colour), ?gatescale=0.25|0.5|1 its resolution, ?gateveil=0..1 the veil over it, ?gateevery=N draws it on
// one live frame in N (its cost is mostly the layers' paths, not pixels: on desktop ~3.5 ms at ½ and ~3 ms at ¼).
const PARAMS = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
const num = (key: string, fallback: number, min: number, max: number): number => {
	const v = Number(PARAMS?.get(key));
	return PARAMS?.has(key) && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
};
const ENABLED = PARAMS?.get('gatebg') !== '0';
const BACKDROP_SCALE = num('gatescale', 0.5, 0.125, 1);
const EVERY = Math.round(num('gateevery', 1, 1, 8));
/** How much of the stage colour veils the scene outside the gate (1 = a solid stage; 1 also without backdrop). */
export const GATE_VEIL = ENABLED ? num('gateveil', 0.8, 0, 1) : 1;

export type Snapshot = Pick<RenderContext, 'cameraRef' | 'lastShakeRef' | 'storyFocusRef' | 'orbitRef' | 'accumulatedTimeRef' | 'accumulatedHandheldTimeRef' | 'lastTimeRef' | 'wiggleFrameRef'>;
const copy = <T,>(v: T): { current: T } => ({ current: (v && typeof v === 'object' ? { ...v } : v) as T });

/** What the last frame painted was painted from: the live render's camera tick, at its end, moves these on to the next one. */
export const snapshotOf = (rc: RenderContext): Snapshot => ({
	cameraRef: copy(rc.cameraRef.current),
	lastShakeRef: copy(rc.lastShakeRef.current),
	storyFocusRef: copy(rc.storyFocusRef.current),
	orbitRef: copy(rc.orbitRef.current),
	accumulatedTimeRef: copy(rc.accumulatedTimeRef.current),
	accumulatedHandheldTimeRef: copy(rc.accumulatedHandheldTimeRef.current),
	lastTimeRef: copy(rc.lastTimeRef.current),
	wiggleFrameRef: copy(rc.wiggleFrameRef.current),
});

export type GateBackdrop = {
	/** Call right before the live renderFrame: the frame's refs as that render will read them, null without a gate, or
	 *  'keep' on a frame that leaves the last backdrop on screen (?gateevery). */
	before: (rc: RenderContext) => Snapshot | null | 'keep';
	/** Call right after it: draws the backdrop of that same frame into `canvas`, sized `w`×`h` CSS px. */
	after: (rc: RenderContext, snap: Snapshot | null | 'keep', canvas: HTMLCanvasElement | null, w: number, h: number) => void;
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
	let frame = 0;

	return {
		before: (rc) => (!(ENABLED && formatGateApplies(rc.state)) ? null : (frame++ % EVERY !== 0) ? 'keep' : snapshotOf(rc)),

		after: (rc, snap, canvas, w, h) => {
			if (!canvas || snap === 'keep') return;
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
			// Plana: its camera pan is relative to the gate's centre; on the stage it is that centre's offset more.
			const g = isFlatView(rc.state) ? formatGateOf(rc.state, { w, h }) : null;
			const pan = rc.state.drawingPan || { x: 0, y: 0 };
			const drawingPan = g ? { x: pan.x + g.x + g.w / 2 - w / 2, y: pan.y + g.y + g.h / 2 - h / 2 } : rc.state.drawingPan;
			renderFrame(ctx, {
				...rc,
				...snap,
				// No FX, and no frame: the full view, centred as without Formato (the gate shift is the frame's alone).
				state: { ...rc.state, fxMasterEnabled: false, format: null, flatFrameView: null, drawingPan },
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
