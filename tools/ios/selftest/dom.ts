// Self-test (bridge.ts): finding and pressing the app's real controls, and looking at its canvas.
import { en } from '../../../src/i18n/dictionaries/en';
import { sleep, log } from './bridge';

/** The English text of a key: the test runs the app in English and finds controls by the text the app itself shows. */
export function label(key: string): string {
	const text = en[key];
	if (!text) throw new Error(`no such text key: ${key}`);
	return text;
}

export async function waitFor<T>(what: string, probe: () => T | null | undefined | false, limitMs = 15_000, everyMs = 100): Promise<T> {
	const end = performance.now() + limitMs;
	for (;;) {
		const found = probe();
		if (found) return found;
		if (performance.now() > end) throw new Error(`waited ${limitMs / 1000} s for ${what}`);
		await sleep(everyMs);
	}
}

const textOf = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
const onScreen = (el: Element) => el.getClientRects().length > 0;

/** The visible element matching `selector` whose whole text is `text`. */
export function byText(selector: string, text: string, root: ParentNode = document): HTMLElement | null {
	for (const el of root.querySelectorAll<HTMLElement>(selector)) if (onScreen(el) && textOf(el) === text) return el;
	return null;
}

export function byLabel(text: string): HTMLButtonElement | null {
	for (const el of document.querySelectorAll<HTMLButtonElement>('button[aria-label]')) if (onScreen(el) && el.getAttribute('aria-label') === text) return el;
	return null;
}

export const hasText = (text: string): boolean => (document.body.textContent ?? '').includes(text);
export const dialogs = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')].filter(onScreen);
export const canvas = (): HTMLCanvasElement | null => document.querySelector<HTMLCanvasElement>('canvas[data-drawing-canvas]');

// ── The canvas, looked at small ──────────────────────────────────────────────
const W = 64, H = 48;
let probeCtx: CanvasRenderingContext2D | null = null;

/** The visible canvas brought down to 64×48, as luminance. Enough to tell a drawing from a blank sheet. */
export function look(): { values: Float32Array; mean: number; spread: number } {
	const source = canvas();
	if (!source) throw new Error('no drawing canvas on the page');
	if (!probeCtx) {
		const small = document.createElement('canvas');
		small.width = W; small.height = H;
		probeCtx = small.getContext('2d', { willReadFrequently: true });
	}
	if (!probeCtx) throw new Error('no 2D context for the probe');
	probeCtx.clearRect(0, 0, W, H);
	probeCtx.drawImage(source, 0, 0, W, H);
	const px = probeCtx.getImageData(0, 0, W, H).data;
	const values = new Float32Array(W * H);
	let sum = 0;
	for (let i = 0; i < values.length; i++) { values[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; sum += values[i]; }
	const mean = sum / values.length;
	let dev = 0;
	for (const v of values) dev += (v - mean) ** 2;
	return { values, mean, spread: Math.sqrt(dev / values.length) };
}

/** Mean difference between two looks, in levels (0–255). */
export function differs(a: Float32Array, b: Float32Array): number {
	let sum = 0;
	for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
	return sum / a.length;
}

// ── Toasts ───────────────────────────────────────────────────────────────────
export type Toast = { type: string; title: string; description: string; at: number };
export const toasts: Toast[] = [];

/** Every toast the app shows from now on goes to the log and to `toasts` (they last two seconds). */
export function watchToasts(): void {
	const seen = new WeakSet<Element>();
	const read = () => {
		for (const el of document.querySelectorAll('[data-sonner-toast]')) {
			if (seen.has(el)) continue;
			const title = textOf(el.querySelector('[data-title]') ?? el);
			if (!title) continue;
			seen.add(el);
			const toast = { type: el.getAttribute('data-type') ?? '', title, description: textOf(el.querySelector('[data-description]') ?? document.createElement('i')), at: performance.now() };
			toasts.push(toast);
			log(`toast [${toast.type || 'plain'}] ${toast.title}${toast.description ? ' · ' + toast.description : ''}`);
		}
	};
	new MutationObserver(read).observe(document.documentElement, { childList: true, subtree: true });
}

export const toastSince = (since: number, title: string): Toast | undefined => toasts.find(t => t.at >= since && t.title === title);
