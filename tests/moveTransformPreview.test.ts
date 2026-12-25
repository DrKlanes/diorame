// Dragging the Move gizmo of one layer: what the canvas paints in the last frame of the drag must be what it paints in the
// first one after the release. Runs the REAL layer painter (renderLayer) on a context that writes down every call, and the
// REAL reducer for the release.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { renderLayer } from '../src/components/strata/canvas/renderLayerBody';
import { transformLayerPayload } from '../src/components/strata/canvas/moveGizmoInteraction';
import { DRAW_FOCAL_LENGTH } from '../src/constants/renderConstants';
import type { PerFrameComputed, RenderContext, TransformRefState } from '../src/components/strata/canvas/renderContext';
import type { AppState, Shape } from '../src/types/strataTypes';
import { MODES, base, blob, eraser, run, stroke, tap, wavy, zOf } from './helpers/fixtures';

const W = 1000, H = 750;
const CENTER = { x: 120, y: 60 };

const recordingCanvas = (log: string[]) => {
	const canvas = { width: W, height: H, getContext: () => ctx };
	const ctx: unknown = new Proxy({ canvas } as Record<string, unknown>, {
		get: (t, k) => (k in t ? t[k as string] : (...args: unknown[]) => {
			log.push(`${String(k)}(${args.map(a => (typeof a === 'object' ? 'obj' : String(a))).join(',')})`);
			return k === 'measureText' ? { width: 50 } : { addColorStop: (at: number, c: string) => log.push(`stop(${at},${c})`) };
		}),
		set: (_t, k, v) => { log.push(`${String(k)}=${typeof v === 'object' ? 'obj' : String(v)}`); return true; },
	});
	return canvas as unknown as HTMLCanvasElement;
};

beforeAll(() => { vi.stubGlobal('document', { createElement: () => recordingCanvas([]) }); });

type Drag = TransformRefState['currentTransform'];
const IDLE: Drag = { x: 0, y: 0, scale: 1, rotation: 0 };
const DRAGS: Record<string, Drag> = {
	mover: { ...IDLE, x: 40, y: -25 },
	escalar: { ...IDLE, scale: 1.8 },
	reducir: { ...IDLE, scale: 0.4 },
	estirar: { ...IDLE, scaleX: 2.2, scaleY: 0.7 },
	girar: { ...IDLE, rotation: 0.7 },
};

/** Everything the canvas is told to paint for layer 0, in order. */
const painted = (state: AppState, drag: Drag | null): string[] => {
	const log: string[] = [];
	const shapesByZ = new Map<number, Shape[]>([[zOf(0), state.shapes]]);
	const camera = { x: 0, y: 0, z: 0, rotation: 0 };
	const rc = {
		state, isDrawing: false, currentPoints: [], shapesByZ,
		transformState: { isActive: !!drag, mode: 'move', startP: { x: 0, y: 0 }, startTransform: IDLE, centerX: CENTER.x, centerY: CENTER.y, layerBB: null, currentTransform: drag ?? IDLE, engaged: !!drag },
		lastShakeRef: { current: { x: 0, y: 0, z: 0 } }, helperCanvasRef: { current: recordingCanvas(log) }, pixelCanvasRef: { current: null },
	} as unknown as RenderContext;
	const pfc = {
		isCinematic: false, fxEnabled: false, isPixelArt: false, pSize: 4, FL: DRAW_FOCAL_LENGTH, fxFocusDist: 0, effectiveCameraZ: 0, viewZoom: 1, viewPan: { x: 0, y: 0 },
		centerXScreen: W / 2, centerYScreen: H / 2, logicalCenterX: W / 2, logicalCenterY: H / 2, camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0, centerZ: 0,
		isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, distortOrigin: null, currentCamera: camera, w: W, h: H, activeZ: 0, wiggleFrame: 0, shapePattern: null, dofPrint: null,
	} as unknown as PerFrameComputed;
	renderLayer(zOf(0), rc, recordingCanvas([]).getContext('2d')!, pfc);
	return log;
};

const withShapes = (shapes: Shape[], grad = false): AppState => ({ ...base('uniform', 20), tool: 'move', shapes, layerRenderModes: grad ? { 0: 'grad' } : {} });
const text: Shape = { id: 'txt', type: 'text', text: 'Hola', fontSize: 40, rotation: 0, points: [{ x: 50, y: 20 }], color: '#000', zIndex: zOf(0) };

const SCENES: [string, Shape[]][] = [
	...MODES.map((m): [string, Shape[]] => [`trazo ${m}`, [stroke('a', m, wavy(), 20)]]),
	...MODES.map((m): [string, Shape[]] => [`punto suelto ${m}`, [stroke('a', m, tap(), 20)]]),
	['mancha, goma y texto', [blob('b'), eraser('e'), text]],
];

describe('Mover: la última imagen del arrastre es la primera al soltar', () => {
	for (const [scene, shapes] of SCENES) for (const [name, drag] of Object.entries(DRAGS)) for (const grad of [false, true]) {
		it(`${scene} · ${name}${grad ? ' · degradado' : ''}`, () => {
			const state = withShapes(shapes, grad);
			const dragging = painted(state, drag);
			const released = painted(run(state, { type: 'TRANSFORM_LAYER', payload: transformLayerPayload(0, drag, CENTER.x, CENTER.y) }), null);
			expect(dragging).toEqual(released);
			expect(dragging).not.toEqual(painted(state, null)); // it did move
		});
	}
});
