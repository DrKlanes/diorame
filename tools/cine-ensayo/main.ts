// The page of the trial: the app with the layers' pictures and without them, on the drawings of tools/core-check.
import type { MovingPictures } from '../../src/components/strata/canvas/movingPictures';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const mode = $<HTMLButtonElement>('mode'), stop = $<HTMLButtonElement>('stop'), scene = $<HTMLSelectElement>('scene'), camera = $<HTMLSelectElement>('camera'), reading = $<HTMLOutputElement>('reading');
const app = $<HTMLIFrameElement>('app');
for (const key of ['diorame-onboarding-seen', 'diorame-tour-seen']) localStorage.setItem(key, 'true');

type Live = { state: { isWelcomeModalOpen?: boolean; cinematicSpeed?: number }; dispatch: (action: unknown) => void };
type Fiber = { return: Fiber | null; memoizedProps?: { value?: Live } };
const inside = () => app.contentWindow as unknown as Window & { __pictures?: MovingPictures };

/** The app's own state and dispatch, from the canvas. */
function live(): Live | null {
	const canvas = app.contentDocument?.querySelector('[data-drawing-canvas]') as unknown as Record<string, Fiber> | null;
	const key = canvas && Object.keys(canvas).find(k => k.startsWith('__reactFiber'));
	for (let f: Fiber | null = key ? canvas[key] : null; f; f = f.return) if (f.memoizedProps?.value?.dispatch) return f.memoizedProps.value;
	return null;
}
const tell = (type: string, payload?: unknown) => live()?.dispatch(payload === undefined ? { type } : { type, payload });

async function open(): Promise<void> {
	if (scene.value) {
		const file = await fetch(`../core-check/out/${scene.value}.dior`);
		// The development server answers a missing file with the app's own page.
		const drawing = await file.json().catch(() => null);
		if (!drawing) { reading.textContent = 'Faltan los dibujos de prueba: node tools/core-check/generate.mjs'; return; }
		tell('LOAD_PROJECT', drawing);
	}
	setTimeout(() => { tell('SET_MODE', 'cinematic'); tell('SET_CINEMATIC_TYPE', camera.value); move(); }, 50);
}
const move = () => tell('SET_CINEMATIC_SPEED', stop.getAttribute('aria-pressed') === 'true' ? 0 : 1);

mode.onclick = () => {
	const p = inside().__pictures;
	if (!p) return;
	p.on = !p.on;
	if (!p.on) p.release();
	mode.setAttribute('aria-pressed', String(p.on));
	mode.textContent = p.on ? 'Con imágenes' : 'Sin imágenes (como hoy)';
};
stop.onclick = () => {
	const stopped = stop.getAttribute('aria-pressed') !== 'true';
	stop.setAttribute('aria-pressed', String(stopped));
	stop.textContent = stopped ? 'Mover la cámara' : 'Parar la cámara';
	move();
};
scene.onchange = () => { void open(); };
camera.onchange = () => { tell('SET_CINEMATIC_TYPE', camera.value); };

let frames = 0;
const count = () => { frames++; requestAnimationFrame(count); };
requestAnimationFrame(count);
let last = { t: performance.now(), frames: 0, painted: 0, ms: 0 };
setInterval(() => {
	const p = inside().__pictures, now = performance.now();
	if (!p) return;
	const painted = p.stats.frames - last.painted, ms = p.stats.ms - last.ms;
	const each = painted ? `${(ms / painted).toFixed(1)} ms por fotograma` : 'quieto, no repinta';
	reading.textContent = `${Math.round(1000 * (frames - last.frames) / (now - last.t))} fps · ${each} · imágenes: ${Math.round(p.bytes() / 1048576)} MB`;
	last = { t: now, frames, painted: p.stats.frames, ms: p.stats.ms };
}, 1000);

const ready = setInterval(() => {
	if (!live() || !inside().__pictures) return;
	clearInterval(ready);
	if (live()?.state.isWelcomeModalOpen) tell('TOGGLE_WELCOME_MODAL');
	void open();
}, 200);
