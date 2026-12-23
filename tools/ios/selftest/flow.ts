// Self-test (bridge.ts): the walk through the app, pressing what a person would press.
import { get } from 'idb-keyval';
import { AUTOSAVE_KEY } from '../../../src/utils/pendingWork';
import { SUPER_RISO_DEFAULTS } from '../../../src/constants/superRiso';
import { getSuperRiso } from '../../../src/components/strata/canvas/superRiso/flag';
import { failureEpoch, isSuperRisoSessionOff } from '../../../src/components/strata/canvas/superRiso/failure';
import { isSuperRisoPreparing } from '../../../src/components/strata/canvas/superRiso/preparing';
import { shot, sleep, Warn, pencilTap } from './bridge';
import { byLabel, byText, canvas, dialogs, differs, label, look, toasts, toastSince, waitFor } from './dom';

/** Said in localStorage by run 1 for run 2: there is an autosave to come back to. */
const AUTOSAVED = 'diorame-selftest-autosaved';
/** A sheet with a drawing on it: the example scene measures far above this, a blank sheet near 0. */
const DRAWN = 8;

const said = (since: number, text: string) => toasts.find(t => t.at >= since && (t.title === text || t.description === text));
const frame = () => new Promise<void>(done => requestAnimationFrame(() => done()));

/** Welcome ▸ «Load example scene»: the 5.7 MB scene of 2369 strokes, on the canvas of Draw. */
export async function loadExample(): Promise<string> {
	const button = await waitFor('the welcome with «Load example scene»', () => byText('button', label('modal.welcome.cta.secondary')), 45_000);
	await shot('welcome');
	const since = performance.now();
	button.click();
	await waitFor('the example scene on the canvas', () => {
		if (toastSince(since, label('toast.example.errorTitle'))) throw new Error('the app said: Failed to load example');
		return dialogs().length === 0 && !!canvas() && look().spread > DRAWN;
	}, 90_000, 250);
	await sleep(800);
	const seen = look();
	return `loaded in ${((performance.now() - since) / 1000).toFixed(1)} s · canvas ${canvas()?.width}x${canvas()?.height} · mean ${seen.mean.toFixed(0)} spread ${seen.spread.toFixed(1)}`;
}

/**
 * One stroke with a made-up pen: pointer events sent to the canvas, through the app's own handlers. It says the handlers
 * and the commit of a stroke work in this WebKit; it says nothing of a real Pencil (pressure, tilt, latency, palm).
 */
export async function drawStroke(): Promise<string> {
	const sheet = canvas();
	if (!sheet) throw new Warn('no canvas');
	const box = sheet.getBoundingClientRect();
	const before = look().values;
	// A made-up pointer has no id WebKit knows, so capturing it throws: for this stroke only, capture does nothing.
	const patched = sheet as { setPointerCapture?: (id: number) => void };
	patched.setPointerCapture = () => {};
	const send = (type: string, x: number, y: number, down: boolean) => sheet.dispatchEvent(new PointerEvent(type, {
		bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: 'pen', isPrimary: true,
		button: type === 'pointermove' ? -1 : 0, buttons: down ? 1 : 0, pressure: down ? 0.5 : 0, clientX: x, clientY: y, width: 1, height: 1,
	}));
	// On the paper above the hills: the example opens on its back layer, and a stroke lower down is drawn behind the rest
	// (run 51147802883: committed, and not one pixel of it in sight).
	const x0 = box.left + box.width * 0.3, x1 = box.left + box.width * 0.7, y0 = box.top + box.height * 0.17;
	try {
		send('pointerdown', x0, y0, true);
		for (let i = 1; i <= 30; i++) {
			await frame();
			send('pointermove', x0 + (x1 - x0) * i / 30, y0 + Math.sin(i / 30 * Math.PI * 2) * box.height * 0.06, true);
		}
		send('pointerup', x1, y0, false);
	} finally { delete patched.setPointerCapture; }
	await sleep(700);
	const change = differs(before, look().values);
	if (change < 0.03) throw new Warn(`the canvas did not change after the stroke (${change.toFixed(3)} levels)`);
	return `the canvas changed by ${change.toFixed(2)} levels`;
}

/** The app's own autosave, by its own timing (1.5 s after the last change): the record is in IndexedDB. */
export async function autosaveWritten(): Promise<string> {
	const start = performance.now();
	for (;;) {
		const record = await get<{ shapes?: unknown[] }>(AUTOSAVE_KEY);
		if (record) {
			localStorage.setItem(AUTOSAVED, '1');
			return `written ${((performance.now() - start) / 1000).toFixed(1)} s after asking · ${record.shapes?.length ?? '?'} strokes`;
		}
		if (performance.now() - start > 15_000) throw new Warn('no autosave after 15 s: the made-up stroke did not mark the drawing as changed');
		await sleep(250);
	}
}

export async function toCinema(): Promise<string> {
	(await waitFor('the Cinema button', () => byLabel(label('topbar.mode.view')))).click();
	await waitFor('Cinema to be on', () => byLabel(label('topbar.mode.view'))?.getAttribute('aria-pressed') === 'true');
	await sleep(1500);
	const first = look();
	await sleep(800);
	const second = look();
	if (first.spread < DRAWN) throw new Error(`the canvas of Cinema looks blank (spread ${first.spread.toFixed(1)})`);
	return `spread ${first.spread.toFixed(1)} · the picture moved ${differs(first.values, second.values).toFixed(2)} levels in 0.8 s`;
}

/** The Super Riso switch of the FX pill, then the engine's own word that its code, textures and programs are ready. */
export async function superRiso(): Promise<string> {
	const name = label('fx.superRiso.tooltip');
	const before = look();
	const since = performance.now();
	(await waitFor('the Super Riso switch', () => byLabel(name))).click();
	await waitFor('Super Riso to be ready', () => {
		const failed = toastSince(since, label('fx.superRiso.failed.title'));
		if (failed) throw new Error(`the app said: ${failed.title} · ${failed.description}`);
		if (said(since, label('fx.superRiso.noWebgl2'))) throw new Error('the app said: Super Riso needs WebGL2');
		if (isSuperRisoSessionOff() || failureEpoch() > 0) throw new Error('the engine reported a failure');
		const engine = getSuperRiso();
		return byLabel(name)?.getAttribute('aria-pressed') === 'true' && !!engine && !isSuperRisoPreparing() && engine.superRisoExportReady(SUPER_RISO_DEFAULTS);
	}, 150_000, 250);
	const ready = performance.now();
	await sleep(2500);
	if (isSuperRisoSessionOff() || failureEpoch() > 0 || byLabel(name)?.getAttribute('aria-pressed') !== 'true') throw new Error('Super Riso switched itself off after starting');
	const after = look();
	return `ready in ${((ready - since) / 1000).toFixed(1)} s · mean ${before.mean.toFixed(0)} → ${after.mean.toFixed(0)} · picture changed ${differs(before.values, after.values).toFixed(1)} levels`;
}

/** Off again, so the video that follows is of the plain scene. */
export async function superRisoOff(): Promise<void> {
	const name = label('fx.superRiso.tooltip');
	if (byLabel(name)?.getAttribute('aria-pressed') !== 'true') return;
	byLabel(name)?.click();
	await waitFor('Super Riso to switch off', () => byLabel(name)?.getAttribute('aria-pressed') === 'false', 10_000).catch(() => undefined);
	await sleep(500);
}

/** After the restart: the welcome offers the work of before, and taking it brings the drawing back. */
export async function restoreAutosave(): Promise<string> {
	if (localStorage.getItem(AUTOSAVED) !== '1') throw new Warn('not tried: run 1 left no autosave to come back to');
	const button = await waitFor('«Continue previous work» in the welcome', () => byText('button', label('modal.welcome.cta.restore')), 45_000);
	await shot('welcome-after-restart');
	button.click();
	await waitFor('the drawing of before on the canvas', () => dialogs().length === 0 && !!canvas() && look().spread > DRAWN, 90_000, 250);
	await sleep(800);
	return `back · spread ${look().spread.toFixed(1)}`;
}

/**
 * The Pencil's double tap, made up: the plugin is told «a tap came, and Settings say eraser / previous». It says the way
 * from Swift to the tool works; whether a real Pencil's tap arrives is for the iPad.
 */
export async function pencilDoubleTap(): Promise<string> {
	const eraser = label('bottombar.draw.tool.eraser');
	await waitFor('the drawing tools', () => byLabel(eraser), 20_000);
	const on = () => byLabel(eraser)?.getAttribute('aria-pressed') === 'true';
	if (on()) throw new Warn('the eraser was already the tool');
	const expect = async (what: string, wanted: boolean) => { await waitFor(what, () => on() === wanted, 5_000); };
	await pencilTap('eraser');
	await expect('the eraser after a double tap set to «eraser»', true);
	await pencilTap('eraser');
	await expect('the tool before the eraser after a second double tap', false);
	await pencilTap('previous');
	await expect('the eraser again after a double tap set to «previous»', true);
	await pencilTap('previous');
	await expect('the drawing tool again', false);
	return 'made-up taps: eraser and back, with both settings';
}
