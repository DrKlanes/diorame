// What the core's checks add to the page before the app loads (same.mjs, speed.mjs): the app's own state and dispatch, read
// from the canvas' React fiber, events made by hand, and a reading of every pixel of the canvas.
(() => {
	const canvas = () => document.querySelector('[data-drawing-canvas]');
	const live = () => {
		const c = canvas();
		for (let f = c[Object.keys(c).find(k => k.startsWith('__reactFiber'))]; f; f = f.return) {
			const v = f.memoizedProps?.value;
			if (v?.dispatch && v.state?.shapes) return v;
		}
		throw new Error('the app is not on the page');
	};
	/** Two 32-bit lanes over the words of the picture. */
	const sum = data => {
		const w = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >> 2);
		let a = 0x811c9dc5, b = 0x9e3779b9;
		for (let i = 0; i < w.length; i++) { a = Math.imul(a ^ w[i], 0x01000193); b = Math.imul(b ^ w[i] ^ i, 0x85ebca6b); b ^= b >>> 13; }
		return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
	};
	const text = s => { let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ s.charCodeAt(i), 0x85ebca6b); } return (a >>> 0).toString(16) + (b >>> 0).toString(16); };
	const read = CanvasRenderingContext2D.prototype.getImageData;
	const picture = c => sum(read.call(c.getContext('2d'), 0, 0, c.width, c.height).data);
	// React hands its work over through a message channel: a few turns and it is done.
	const turn = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
	const settle = async () => { for (let i = 0; i < 4; i++) await turn(); };
	// Pictures asked for and not here yet.
	let waiting = 0;
	const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
	Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(url) {
		waiting++;
		const here = () => { waiting--; this.removeEventListener('load', here); this.removeEventListener('error', here); };
		this.addEventListener('load', here);
		this.addEventListener('error', here);
		src.set.call(this, url);
	} });
	const n = v => typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v;

	const at = (x, y) => { const r = canvas().getBoundingClientRect(); return [r.left + r.width / 2 + x, r.top + r.height / 2 + y]; };
	const KEYS = o => ({ shiftKey: !!o.shift, altKey: !!o.alt, ctrlKey: !!o.ctrl, metaKey: false });
	/** One event, its place counted from the middle of the canvas. */
	const fire = e => {
		const target = canvas(), kind = e.type;
		if (kind.startsWith('key')) { (e.on === 'body' ? document.body : window).dispatchEvent(new KeyboardEvent(kind, { key: e.key, code: e.code ?? e.key, bubbles: true, cancelable: true, ...KEYS(e) })); return; }
		if (kind.startsWith('touch')) {
			const make = ([x, y], i) => { const [cx, cy] = at(x, y); return new Touch({ identifier: (e.ids ?? [0, 1, 2])[i], target, clientX: cx, clientY: cy, ...(e.stylus ? { touchType: 'stylus' } : {}) }); };
			const touches = e.at.map(make);
			target.dispatchEvent(new TouchEvent(kind, { bubbles: true, cancelable: true, touches, targetTouches: touches, changedTouches: touches.length ? touches : [make([0, 0], 0)] }));
			return;
		}
		const [x, y] = at(...e.at);
		if (kind === 'wheel') { target.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: e.dx ?? 0, deltaY: e.dy ?? 0, deltaMode: 0, clientX: x, clientY: y, ...KEYS(e) })); return; }
		target.dispatchEvent(new PointerEvent(kind, { bubbles: true, cancelable: true, composed: true, pointerId: e.id ?? 1, pointerType: e.by ?? 'mouse', isPrimary: e.primary ?? true, pressure: e.pressure ?? (kind === 'pointerup' ? 0 : 0.5),
			button: e.button ?? (kind === 'pointermove' ? -1 : 0), buttons: e.buttons ?? (kind === 'pointerup' || kind === 'pointercancel' ? 0 : 1), clientX: x, clientY: y, movementX: e.mx ?? 0, movementY: e.my ?? 0, ...KEYS(e) }));
	};
	window.__core = {
		get state() { return live().state; },
		async do(...actions) { for (const a of actions) { live().dispatch(a); await settle(); } },
		async fire(e) { fire(e); await settle(); },
		/** Everything that a step can change: the canvas, the view, the drawing. */
		look() {
			const s = live().state;
			return [picture(canvas()), s.mode, s.tool, s.currentLayerIndex, s.shapes.length, `${s.historyIndex}/${s.history.length}`, n(s.drawingZoom), n(s.drawingPan.x), n(s.drawingPan.y), n(s.viewZoomOffset),
				s.pointOfInterest ? [s.pointOfInterest.x, s.pointOfInterest.y, s.pointOfInterest.z].map(n).join() : '-', s.orbitView ? Object.values(s.orbitView).map(n).join() : '-', s.isDrawing ? 'drawing' : '', s.isDirty ? 'dirty' : '', s.textSession.isActive ? 'typing' : '', canvas().style.cursor].join(' ');
		},
		/** Its ids numbered as they come: `same.mjs` hands them out in the order they are asked for, by whatever part of the app. */
		drawing: () => {
			const { shapes, history, historyIndex, layerBrushSettings, totalLayers } = live().state, ids = [];
			return text(JSON.stringify([shapes, history.length, historyIndex, layerBrushSettings, totalLayers]).replace(/00000000-0000-4000-8000-\d{12}/g, id => {
				if (!ids.includes(id)) ids.push(id);
				return `id${ids.indexOf(id)}`;
			}));
		},
		picture: () => picture(canvas()), pending: () => waiting, sum, text, settle, canvas, read,
	};
})();
