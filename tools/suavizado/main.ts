// A sheet to try the Suavizado of the Pincel, in every line mode and with its three strengths (docs/suavizado-pincel.md). The strokes are
// made and painted by the app's own code; only the sheet around them is of this page.
import { SMOOTHING_PX } from '../../src/constants/brushSmoothing';
import { buildStrokeShapes, type CommitStrokeState } from '../../src/components/strata/canvas/commitStroke';
import { paintLiveBrush } from '../../src/components/strata/canvas/growingStroke';
import { createLayerProjector } from '../../src/components/strata/canvas/layerProjector';
import { lostSamples } from '../../src/components/strata/canvas/penSamples';
import { renderLiveStroke } from '../../src/components/strata/canvas/renderLiveStroke';
import { renderPathShape } from '../../src/components/strata/canvas/renderPathShape';
import { isTablet } from '../../src/utils/isTablet';
import { brushSmoothingFor, smoothingReach } from '../../src/utils/strokeSmoothing';
import type { BrushMode, Point, Shape } from '../../src/types/strataTypes';

// Over the wifi the page is not «secure» for Safari, and there it has no randomUUID.
let made = 0;
if (!crypto.randomUUID) crypto.randomUUID = () => `0-0-0-0-${made++}`;

type Mode = BrushMode | 'blob';
type Strength = keyof typeof SMOOTHING_PX;
type Stroke = { mode: Mode; thickness: number; symmetry: boolean; smooth: boolean; strength: Strength; hand: Point[]; shapes: Shape[] };

const NAMES: Record<Mode, string> = { uniform: 'Uniforme', tapered: 'Fluido', ink: 'Tinta', cleanInk: 'Tinta limpia', blob: 'Blob' };
const STRENGTHS: Record<Strength, string> = { soft: 'suave', medium: 'media', strong: 'fuerte' };
const COLOR = '#1D2A4A';
/** The app keeps a sample of the pen every this many units. */
const SAMPLE = 3;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('canvas'), ctx = canvas.getContext('2d')!;
const thickness = $<HTMLInputElement>('thickness'), symmetry = $<HTMLInputElement>('symmetry'), again = $<HTMLInputElement>('again'), hand = $<HTMLInputElement>('hand');
const settled = document.createElement('canvas'), under = settled.getContext('2d')!;

/** Like the app out of the box, but for Blob: its seam only changes with it on. */
const smooth: Record<Mode, boolean> = { uniform: false, tapered: false, ink: false, cleanInk: false, blob: true };
let mode: Mode = 'ink';
/** The strength the app gives a line mode on this device. */
const ofApp = (mode: Mode): Strength => (mode === 'blob' ? 'medium' : (Object.keys(SMOOTHING_PX) as Strength[]).find(s => SMOOTHING_PX[s] === smoothingReach(mode))!);
const strengths: Record<Mode, Strength> = { uniform: ofApp('uniform'), tapered: ofApp('tapered'), ink: ofApp('ink'), cleanInk: ofApp('cleanInk'), blob: 'medium' };
let strokes: Stroke[] = [];
let live: Stroke | null = null;
let pen: number | null = null;

const stateOf = (s: Stroke): CommitStrokeState => ({
	tool: s.mode === 'blob' ? 'blob' : 'brush',
	brushMode: s.mode === 'blob' ? 'uniform' : s.mode,
	brushSmoothing: { uniform: s.smooth, tapered: s.smooth, ink: s.smooth, cleanInk: s.smooth },
	blobSmoothing: s.smooth,
	currentBrushThickness: s.thickness,
	isSymmetryEnabled: s.symmetry,
	drawingZoom: 1, palette: [COLOR], currentColorIndex: 0, isDrawInside: false, isDrawBehind: false,
});

function smoothingOf(s: Stroke) {
	const how = brushSmoothingFor(stateOf(s), 0);
	return how && s.smooth ? { ...how, reachPx: SMOOTHING_PX[s.strength] } : how;
}

function make(s: Stroke): Shape[] {
	const { shapeOriginal, shapeMirrored } = buildStrokeShapes(s.hand, stateOf(s), 0, smoothingOf(s));
	return shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal];
}

function projector() {
	const zoom = canvas.width / canvas.clientWidth, x = canvas.width / 2, y = canvas.height / 2, none = { x: 0, y: 0 };
	return createLayerProjector({ z: 0, isLocked3D: false, camX: 0, camY: 0, layerScale: 1, layerOpacity: 1 }, {
		isCinematic: false, camera: { x: 0, y: 0, z: 0 }, viewZoom: zoom, viewPan: none, centerXScreen: x, centerYScreen: y, distortCenterX: x, distortCenterY: y,
		camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0, isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: '', shake: none,
	});
}

const params = () => ({ isPixelArt: false, pSize: 1, pixelArtSize: 4, layerRenderModes: {}, layerGradParams: {}, w: canvas.width, h: canvas.height });

function paint(to: CanvasRenderingContext2D, shapes: Shape[]): void {
	const project = projector();
	for (const shape of shapes) renderPathShape(to, shape, shape.points, project, 0, 0, params(), true);
}

/** `?entero`: every stroke made and painted whole on every frame, as it was before growingStroke.ts, to compare. */
const isWhole = new URLSearchParams(location.search).has('entero');
/** What the stroke under the pen costs on this device: its frames, the slowest one, and the work of each. */
let cost = { began: 0, last: 0, frames: 0, slowest: 0, work: 0 };

/** What the pen did, sample by sample, over the stroke it left. */
function paintHand(points: Point[]): void {
	const { point, scale } = projector();
	ctx.strokeStyle = '#e4002b';
	ctx.lineWidth = scale;
	ctx.beginPath();
	for (const p of points) ctx.lineTo(point(p.x, p.y).x, point(p.x, p.y).y);
	ctx.stroke();
}

let asked = 0;
const show = () => { asked ||= requestAnimationFrame(frame); };
function frame(): void {
	asked = 0;
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	if (live?.symmetry || (!live && symmetry.checked)) {
		ctx.fillStyle = '#d8d2c4';
		ctx.fillRect(canvas.width / 2, 0, 1, canvas.height);
	}
	ctx.drawImage(settled, 0, 0);
	if (live && live.hand.length > 1) {
		// As in the app: the stroke that would stay if the pen lifted now; in Blob, what the hand does.
		const began = performance.now();
		if (live.mode !== 'blob') {
			if (isWhole) paint(ctx, make(live));
			else paintLiveBrush(ctx, live.hand, stateOf(live), 0, null, projector(), params(), smoothingOf(live));
		}
		else renderLiveStroke(ctx, live.hand, projector().point, { ...stateOf(live), mirror: null, viewZoom: canvas.width / canvas.clientWidth });
		cost.work += performance.now() - began;
	}
	if (live) {
		const now = performance.now();
		if (cost.last) { cost.frames++; cost.slowest = Math.max(cost.slowest, now - cost.last); }
		cost.last = now;
		// While the pen is down the page paints on every frame, like the app.
		show();
	}
	if (hand.checked) for (const s of live ? [...strokes, live] : strokes) paintHand(s.hand);
}

function settle(): void {
	under.clearRect(0, 0, settled.width, settled.height);
	for (const s of strokes) paint(under, s.shapes);
	$('hint').hidden = strokes.length > 0 || !!live;
	show();
}

function controls(): void {
	document.querySelectorAll<HTMLElement>('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
	document.querySelectorAll<HTMLButtonElement>('[data-strength]').forEach(b => {
		b.setAttribute('aria-pressed', String(b.dataset.strength === strengths[mode]));
		b.disabled = mode === 'blob' || !smooth[mode];
	});
	$('smooth').setAttribute('aria-pressed', String(smooth[mode]));
	$('smooth').textContent = `Suavizado: ${smooth[mode] ? 'sí' : 'no'}`;
	$('px').textContent = thickness.value;
	$('now').textContent = `${NAMES[mode]} · ${smooth[mode] ? `con suavizado${mode !== 'blob' ? `, fuerza ${STRENGTHS[strengths[mode]]}${strengths[mode] === ofApp(mode) ? `, la de la app en ${isTablet() ? 'tableta' : 'ordenador'}` : ''}` : ''}` : 'sin suavizado'}`;
	show();
}

/** What was drawn with this tool is made again with what is chosen now. The app does not do it: there, only new strokes change. */
function remake(): void {
	if (again.checked) {
		strokes = strokes.map(s => {
			if (s.mode !== mode) return s;
			const next = { ...s, smooth: smooth[mode], strength: strengths[mode] };
			return { ...next, shapes: make(next) };
		});
	}
	controls();
	settle();
}

const at = (e: { clientX: number; clientY: number }): Point => {
	const r = canvas.getBoundingClientRect();
	return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2, pressure: 0.5 };
};
canvas.addEventListener('pointerdown', e => {
	if (pen !== null || e.button !== 0) return;
	pen = e.pointerId;
	canvas.setPointerCapture(pen);
	live = { mode, thickness: Number(thickness.value), symmetry: symmetry.checked, smooth: smooth[mode], strength: strengths[mode], hand: [at(e)], shapes: [] };
	cost = { began: performance.now(), last: 0, frames: 0, slowest: 0, work: 0 };
	$('hint').hidden = true;
	show();
});
canvas.addEventListener('pointermove', e => {
	if (e.pointerId !== pen || !live) return;
	for (const move of [...(live.mode === 'blob' ? [] : lostSamples(e, live.hand)), e]) {
		const p = at(move), last = live.hand[live.hand.length - 1];
		if (Math.hypot(p.x - last.x, p.y - last.y) > SAMPLE) live.hand.push(p);
	}
	show();
});
const lift = (e: PointerEvent, stays: boolean) => {
	if (e.pointerId !== pen || !live) return;
	if (stays) strokes.push({ ...live, shapes: make(live) });
	const seconds = (performance.now() - cost.began) / 1000, n = Math.max(1, cost.frames), one = (v: number) => v.toFixed(1).replace('.', ',');
	$('cost').textContent = `Último trazo: ${one(seconds)} s · ${live.hand.length} puntos · ${Math.round(1000 * cost.frames / (1000 * seconds))} fotogramas por segundo · el más lento, ${Math.round(cost.slowest)} ms · trabajo, ${one(cost.work / n)} ms${isWhole ? ' · ENTERO' : ''}`;
	live = pen = null;
	settle();
};
canvas.addEventListener('pointerup', e => lift(e, true));
canvas.addEventListener('pointercancel', e => lift(e, false));
// Safari's own gestures: the magnifier, the selection, the swipe back.
canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });

document.querySelectorAll<HTMLElement>('[data-mode]').forEach(b => { b.onclick = () => { mode = b.dataset.mode as Mode; controls(); }; });
document.querySelectorAll<HTMLElement>('[data-strength]').forEach(b => { b.onclick = () => { strengths[mode] = b.dataset.strength as Strength; remake(); }; });
$('smooth').onclick = () => { smooth[mode] = !smooth[mode]; remake(); };
thickness.oninput = symmetry.onchange = hand.onchange = controls;
const undo = () => { strokes.pop(); settle(); };
$('undo').onclick = undo;
$('clear').onclick = () => { strokes = []; settle(); };
window.addEventListener('keydown', e => {
	if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
});

new ResizeObserver(() => {
	const dpr = window.devicePixelRatio || 1;
	canvas.width = settled.width = Math.round(canvas.clientWidth * dpr);
	canvas.height = settled.height = Math.round(canvas.clientHeight * dpr);
	settle();
}).observe(canvas);
controls();
