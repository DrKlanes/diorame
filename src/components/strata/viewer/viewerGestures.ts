// The diorama viewer's gestures (v3.31.15): one finger looks, two frame. Pointer events only, no React.
// A mouse (v3.31.43) looks by moving, with no button pressed, and frames by dragging: it has no second finger. Only where
// the host says so (`mouseLooks`: a computer without a touch screen); elsewhere a mouse is one more finger, as before.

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
	/** A mouse looks by moving and frames by dragging. Off: it drags the eye, like a finger. */
	mouseLooks?: boolean;
	maxZoom: number;
	/** How far out the framing goes (1 = the scene fills the screen). */
	minZoom(): number;
	onTap?: () => void;
	onDoubleTap?: () => void;
};

const TAP_MS = 300, TAP_PX = 10, DOUBLE_MS = 320;
/** The eye follows the mouse with this time constant: it glides to where the pointer says, and back to rest. */
const HOVER_EASE_MS = 120;

/** Returns what detaches it; `rebase()`: the canvas changed size under a gesture, which goes on from the framing there is now. */
export function attachViewerGestures(canvas: HTMLCanvasElement, host: GestureHost): (() => void) & { rebase(): void } {
	const pointers = new Map<number, { x: number; y: number }>();
	let pinch: { dist: number; zoom: number; qx: number; qy: number } | null = null;
	let dragging: { startX: number; startY: number; baseX: number; baseY: number; at: number; far: boolean; mouse: boolean } | null = null;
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

	// What is under the fingers stays under them.
	const grip = () => {
		const { dist, mid } = twoFingers(), v = host.view();
		pinch = { dist, zoom: v.zoom, qx: (mid.x - v.x) / v.zoom, qy: (mid.y - v.y) / v.zoom };
	};

	const down = (e: PointerEvent) => {
		const mouse = !!host.mouseLooks && e.pointerType === 'mouse';
		if (mouse && e.button !== 0) return;
		// A finger moves the eye itself: nothing else may be moving it.
		if (!mouse && easing) { window.cancelAnimationFrame(easing); easing = 0; }
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ }
		if (pointers.size === 2) {
			grip();
			dragging = null;
			return;
		}
		if (pointers.size > 2) return;
		const v = host.view();
		dragging = { startX: e.clientX, startY: e.clientY, baseX: mouse ? v.x : host.drag.x, baseY: mouse ? v.y : host.drag.y, at: performance.now(), far: false, mouse };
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
		if (d.mouse) {
			// The button went up where nobody said so (another window took the pointer): the drag is over.
			if (e.buttons === 0) { dragging = null; if (d.far) host.settle(); return; }
			// The drag of a mouse moves the framing, from where it stops being a click: nothing jumps, and a click bakes nothing.
			if (!d.far) {
				if (Math.hypot(dx, dy) <= TAP_PX) return;
				d.far = true; d.startX = e.clientX; d.startY = e.clientY;
				return;
			}
			const k = canvas.width / Math.max(1, canvas.getBoundingClientRect().width);
			host.setView(host.view().zoom, d.baseX + dx * k, d.baseY + dy * k);
			return;
		}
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
		if (d?.mouse && d.far) { host.settle(); return; }
		const now = performance.now();
		if (!d || d.far || now - d.at > TAP_MS || e.type === 'pointercancel') return;
		window.clearTimeout(tapTimer);
		if (now - lastTap < DOUBLE_MS) { lastTap = 0; host.onDoubleTap?.(); return; }
		lastTap = now;
		// A lone tap waits to see that it is not the first of two.
		if (host.onTap) tapTimer = window.setTimeout(() => host.onTap?.(), DOUBLE_MS);
	};
	// A mouse looks without pressing: where the pointer is across the picture is where the near layers lean, as they follow
	// a finger — the canvas's edge is the eye's furthest position. Over a control, or off the canvas (the viewer's device
	// window leaves room around it), the eye goes back to rest: what is being adjusted is seen as it opens. The eye glides
	// there, it does not jump. Not with a button down: that is a drag somewhere.
	const aim = { x: 0, y: 0 };
	let easing = 0, easedAt = 0;
	const ease = () => {
		const now = performance.now(), k = 1 - Math.exp(-(now - easedAt) / HOVER_EASE_MS);
		easedAt = now;
		host.drag.x += (aim.x - host.drag.x) * k;
		host.drag.y += (aim.y - host.drag.y) * k;
		if (Math.abs(aim.x - host.drag.x) < 1e-3 && Math.abs(aim.y - host.drag.y) < 1e-3) { host.drag.x = aim.x; host.drag.y = aim.y; easing = 0; return; }
		easing = window.requestAnimationFrame(ease);
	};
	const aimAt = (x: number, y: number) => {
		aim.x = x; aim.y = y;
		if (!easing) { easedAt = performance.now(); easing = window.requestAnimationFrame(ease); }
	};
	const hover = (e: PointerEvent) => {
		if (!host.mouseLooks || e.pointerType !== 'mouse' || e.buttons !== 0) return;
		const r = canvas.getBoundingClientRect();
		if (e.target !== canvas || r.width < 1 || r.height < 1) { aimAt(0, 0); return; }
		const across = (at: number, start: number, size: number) => Math.max(-1, Math.min(1, (at - start - size / 2) / (size / 2)));
		aimAt(-across(e.clientX, r.left, r.width) * host.reach, -across(e.clientY, r.top, r.height) * host.reach);
	};
	// The pointer left the page: nothing says where it is any more.
	const leave = (e: PointerEvent) => { if (host.mouseLooks && e.pointerType === 'mouse' && !e.relatedTarget) aimAt(0, 0); };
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
	window.addEventListener('pointermove', hover);
	window.addEventListener('pointerout', leave);
	const rebase = () => {
		if (pinch && pointers.size >= 2) grip();
		const at = dragging?.mouse ? [...pointers.values()][0] : undefined;
		if (dragging && at) { const v = host.view(); dragging.startX = at.x; dragging.startY = at.y; dragging.baseX = v.x; dragging.baseY = v.y; }
	};
	return Object.assign(() => {
		window.cancelAnimationFrame(easing);
		window.removeEventListener('pointermove', hover);
		window.removeEventListener('pointerout', leave);
		window.clearTimeout(tapTimer);
		canvas.removeEventListener('pointerdown', down);
		canvas.removeEventListener('pointermove', move);
		canvas.removeEventListener('pointerup', up);
		canvas.removeEventListener('pointercancel', up);
		canvas.removeEventListener('wheel', wheel);
	}, { rebase });
}
