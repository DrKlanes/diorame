// The diorama viewer's gestures (v3.31.15): one finger looks, two frame. Pointer events only, no React.

export type ViewerFraming = { zoom: number; x: number; y: number };

export type GestureHost = {
	/** The framing: zoom about the middle of the canvas and a shift, device pixels. */
	view(): ViewerFraming;
	setView(zoom: number, x: number, y: number): void;
	/** The fingers rest: bake at the new framing. */
	settle(): void;
	/** The eye moved by hand, in units of the amplitude; `reach` is its furthest position. */
	drag: { x: number; y: number };
	reach: number;
	maxZoom: number;
	/** How far out the framing goes (1 = the scene fills the screen). */
	minZoom(): number;
	onTap?: () => void;
	onDoubleTap?: () => void;
};

const TAP_MS = 300, TAP_PX = 10, DOUBLE_MS = 320;

export function attachViewerGestures(canvas: HTMLCanvasElement, host: GestureHost): () => void {
	const pointers = new Map<number, { x: number; y: number }>();
	let pinch: { dist: number; zoom: number; qx: number; qy: number } | null = null;
	let dragging: { startX: number; startY: number; baseX: number; baseY: number; at: number; far: boolean } | null = null;
	let lastTap = 0, tapTimer = 0;
	const clampZoom = (z: number) => Math.max(host.minZoom(), Math.min(host.maxZoom, z));

	// A point of the screen in device pixels from the middle of the canvas.
	const fromCentre = (clientX: number, clientY: number) => {
		const r = canvas.getBoundingClientRect(), k = canvas.width / Math.max(1, r.width);
		return { x: (clientX - r.left - r.width / 2) * k, y: (clientY - r.top - r.height / 2) * k };
	};
	const twoFingers = () => {
		const [a, b] = [...pointers.values()];
		return { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mid: fromCentre((a.x + b.x) / 2, (a.y + b.y) / 2) };
	};

	const down = (e: PointerEvent) => {
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ }
		if (pointers.size === 2) {
			const { dist, mid } = twoFingers(), v = host.view();
			// What is under the fingers stays under them.
			pinch = { dist, zoom: v.zoom, qx: (mid.x - v.x) / v.zoom, qy: (mid.y - v.y) / v.zoom };
			dragging = null;
			return;
		}
		if (pointers.size > 2) return;
		dragging = { startX: e.clientX, startY: e.clientY, baseX: host.drag.x, baseY: host.drag.y, at: performance.now(), far: false };
	};
	const move = (e: PointerEvent) => {
		if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pinch && pointers.size >= 2) {
			const { dist, mid } = twoFingers(), z = clampZoom(pinch.zoom * dist / pinch.dist);
			host.setView(z, mid.x - pinch.qx * z, mid.y - pinch.qy * z);
			return;
		}
		const d = dragging;
		if (!d) return;
		const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
		if (Math.hypot(dx, dy) > TAP_PX) d.far = true;
		// The near layers follow the finger: the eye goes the other way.
		const span = Math.min(canvas.clientWidth, canvas.clientHeight) * 0.4;
		host.drag.x = Math.max(-host.reach, Math.min(host.reach, d.baseX - dx / span));
		host.drag.y = Math.max(-host.reach, Math.min(host.reach, d.baseY - dy / span));
	};
	const up = (e: PointerEvent) => {
		pointers.delete(e.pointerId);
		if (pinch && pointers.size < 2) { pinch = null; host.settle(); return; }
		const d = dragging;
		dragging = null;
		const now = performance.now();
		if (!d || d.far || now - d.at > TAP_MS || e.type === 'pointercancel') return;
		window.clearTimeout(tapTimer);
		if (now - lastTap < DOUBLE_MS) { lastTap = 0; host.onDoubleTap?.(); return; }
		lastTap = now;
		// A lone tap waits to see that it is not the first of two.
		if (host.onTap) tapTimer = window.setTimeout(() => host.onTap?.(), DOUBLE_MS);
	};
	const wheel = (e: WheelEvent) => {
		e.preventDefault();
		const v = host.view(), at = fromCentre(e.clientX, e.clientY), z = clampZoom(v.zoom * Math.exp(-e.deltaY * 0.0015));
		host.setView(z, at.x - (at.x - v.x) / v.zoom * z, at.y - (at.y - v.y) / v.zoom * z);
		host.settle();
	};

	canvas.addEventListener('pointerdown', down);
	canvas.addEventListener('pointermove', move);
	canvas.addEventListener('pointerup', up);
	canvas.addEventListener('pointercancel', up);
	canvas.addEventListener('wheel', wheel, { passive: false });
	return () => {
		window.clearTimeout(tapTimer);
		canvas.removeEventListener('pointerdown', down);
		canvas.removeEventListener('pointermove', move);
		canvas.removeEventListener('pointerup', up);
		canvas.removeEventListener('pointercancel', up);
		canvas.removeEventListener('wheel', wheel);
	};
}
