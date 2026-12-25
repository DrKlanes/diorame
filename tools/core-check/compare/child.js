// Inside each of the two apps of compare.mjs: takes the orders of the page and tells it how many frames it paints.
(() => {
	const set = (k, v) => localStorage.setItem(k, v);
	set('diorame-language', 'es'); set('diorame-onboarding-seen', 'true'); set('diorame-tour-seen', 'true');
	// Chrome blurs by itself: here it does it as Safari.
	set('diorame-force-blur-compat', 'true');
	// Over the network the page is not https, and there browsers leave this one out: the app asks for it as it starts.
	crypto.randomUUID ??= () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
	const say = (what, value) => parent.postMessage({ what, value }, '*');
	const core = () => window.__core, act = (...a) => core().do(...a.map(([type, payload]) => ({ type, payload })));
	const CAMERA = 'SET_CINEMATIC_TYPE', SPEED = 'SET_CINEMATIC_SPEED';
	let step = null, gaps = [], last = 0;

	const beat = t => {
		if (last) gaps.push(t - last);
		last = t;
		if (step) step();
		requestAnimationFrame(beat);
	};
	requestAnimationFrame(beat);
	setInterval(() => { if (gaps.length) say('frames', { ms: gaps.reduce((s, g) => s + g, 0) / gaps.length, moving: !!step || core().state.cinematicType !== 'flat' && core().state.cinematicSpeed > 0 }); gaps = []; }, 1000);

	const orders = {
		async load(name) {
			const d = await (await fetch(name === 'ejemplo' ? '/examples/diorame_onboarding.dior' : `/__compare/nucleo-${name}.dior`)).json();
			await act(['LOAD_PROJECT', { ...d, postProcessingEnabled: Object.fromEntries(Object.keys(d.postProcessingEnabled ?? {}).map(k => [k, false])) }]);
			await new Promise(r => setTimeout(r, 400));
			await act(['SET_MODE', 'cinematic'], [SPEED, 0]);
		},
		async camera(type) { await act([CAMERA, type]); },
		async effects(wanted) {
			const { postProcessingEnabled: on, fxMasterEnabled } = core().state;
			await act(...(fxMasterEnabled === false ? [['TOGGLE_FX_MASTER']] : []), ...Object.keys(wanted).filter(k => !!on[k] !== wanted[k]).map(k => ['TOGGLE_FX', k]));
		},
		/** Plana: a hand that takes the piece round a loop, for as long as it is told, and stops. The others move by themselves. */
		async move(on) {
			const { cinematicType, drawingZoom: zoom, drawingPan: { x, y } } = core().state;
			gaps = [];
			if (cinematicType !== 'flat') { await act([SPEED, on ? 1 : 0]); return; }
			const t0 = performance.now();
			step = !on ? null : () => { const t = (performance.now() - t0) / 1000; void act(['SET_DRAWING_ZOOM', { zoom, pan: { x: x + 130 * Math.sin(t * 3), y: y + 80 * Math.sin(t * 4.4) } }]); };
		},
		async place({ zoom, pan, orbit, away }) { await act(['SET_DRAWING_ZOOM', { zoom, pan }], ['SET_VIEW_ZOOM_OFFSET', away], ['SET_ORBIT_VIEW', orbit]); },
	};
	let queue = Promise.resolve();
	addEventListener('message', ({ data }) => {
		if (!data?.order || data.order !== 'where' && !(data.order in orders)) return;
		queue = queue.then(async () => {
			if (data.order === 'where') { const s = core().state; say('where', { zoom: s.drawingZoom, pan: s.drawingPan, orbit: s.orbitView, away: s.viewZoomOffset }); return; }
			await orders[data.order](data.value);
			say('done', data.order);
		}).catch(e => say('failed', String(e)));
	});
	const wait = setInterval(() => { try { if (!core().state) return; } catch { return; } clearInterval(wait); void act(['TOGGLE_WELCOME_MODAL']).then(() => say('ready')); }, 100);
})();
