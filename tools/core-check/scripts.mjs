// What same.mjs plays on both builds: states of the canvas to look at, and whole gestures event by event, with the order
// of events a browser sends (a finger or a Pencil on an iPad: the pointer event, then the touch event).
const action = (type, payload) => (payload === undefined ? { type } : { type, payload });

/** Still states: [name, actions to get there, ms to let go by before each look]. */
export const DRAW_STATES = [
	['as it opens', []],
	['zoomed in and moved', [action('SET_DRAWING_ZOOM', { zoom: 2.3, pan: { x: 130.5, y: -70.25 } })]],
	['zoomed out', [action('SET_DRAWING_ZOOM', { zoom: 0.4, pan: { x: -20, y: 33 } })]],
	['dark, fourth layer', [action('SET_DRAWING_ZOOM', { zoom: 1, pan: { x: 0, y: 0 } }), action('TOGGLE_DARK_MODE'), action('SET_CURRENT_LAYER', 3)]],
	['two layers hidden', [action('TOGGLE_DARK_MODE'), action('TOGGLE_LAYER_VISIBILITY', 1), action('TOGGLE_LAYER_VISIBILITY', 4)]],
	['Move, its box', [action('TOGGLE_LAYER_VISIBILITY', 1), action('TOGGLE_LAYER_VISIBILITY', 4), action('SET_TOOL', 'move')]],
	['Move, every layer', [action('SET_MOVE_ALL_LAYERS', true)]],
	['Move, nothing selected', [action('SET_MOVE_ALL_LAYERS', false), action('SET_LAYER_SELECTED', false)]],
	['the box of a text layer', [action('SET_CURRENT_LAYER', 5), action('SET_LAYER_SELECTED', true)]],
	['symmetry axis', [action('SET_TOOL', 'brush'), action('TOGGLE_SYMMETRY')]],
	['a frame', [action('TOGGLE_SYMMETRY'), action('SET_FORMAT', { type: '16:9', orientation: 'landscape', rect: { x: -400, y: -225, w: 800, h: 450 } })]],
	['the layers moved in «Espacio»', [action('SET_FORMAT', null), action('SET_LAYER_POSITION', { layerIndex: 2, position: 6.5 }), action('COMMIT_LAYER_POSITIONS')]],
	['typing', [action('UNDO'), action('START_TEXT_SESSION', { x: -100, y: 40 }), action('UPDATE_TEXT_SESSION', { content: 'escribiendo' })]],
	['Animación', [action('COMMIT_TEXT_SESSION'), action('UNDO'), action('TOGGLE_ANIMATION_MODE'), action('SET_CURRENT_LAYER', 2)]],
	['Animación, papel cebolla', [action('TOGGLE_ONION_SKIN')]],
	['Animación, playing', [action('SET_ANIMATION_PLAYING', true)], [50, 200, 200, 200]],
	['Animación left', [action('SET_ANIMATION_PLAYING', false), action('TOGGLE_ANIMATION_MODE')]],
];

const PRESETS = ['flat', 'forward', 'spiral', 'yoyo', 'pulse', 'twist', 'arc', 'crane', 'truck', 'orbit', 'zoom', 'storytelling'];
const fx = (...names) => names.map(n => action('TOGGLE_FX', n));
const set = (name, value) => action('SET_FX_INTENSITY', { fx: name, value });
/** On, looked at, off again. */
const during = (name, on, off = on, looks = [48, 128]) => [[name, on, looks], [`${name}, off again`, off, [48]]];

const ARC = ['Arco, from the front', [action('SET_CINEMATIC_TYPE', 'arc'), action('CLEAR_POINT_OF_INTEREST')], [160]];

export const CINEMA_STATES = {
	...Object.fromEntries([0, 4, 8].map(i => [`presets, ${PRESETS.slice(i, i + 4).join(' ')}`, PRESETS.slice(i, i + 4).map(p => [p, [action('SET_CINEMATIC_TYPE', p)], [320, 1200]])])),
	view: [
		['Arco', [action('SET_CINEMATIC_TYPE', 'arc')], [320]],
		['focal, distance and spacing', [action('SET_FOCAL_LENGTH', 1500), action('SET_VIEW_ZOOM_OFFSET', -300), action('SET_LAYER_SPACING_FACTOR', 1.6)], [160, 480]],
		['a point of interest', [action('SET_POINT_OF_INTEREST', { x: 120, y: -80, z: -300 })], [160, 480]],
		['two layers pinned', [action('TOGGLE_3D_LOCK', 1), action('TOGGLE_3D_LOCK', 5)], [160]],
		['dark', [action('TOGGLE_DARK_MODE')], [160]],
		['handheld', [action('TOGGLE_HANDHELD'), action('SET_HANDHELD_INTENSITY', 'high')], [160, 480]],
		['a frame', [action('TOGGLE_HANDHELD'), action('SET_FORMAT', { type: '1:1', orientation: 'landscape', rect: { x: -200, y: -200, w: 400, h: 400 } })], [320]],
		['a frame, Plana', [action('SET_CINEMATIC_TYPE', 'flat')], [320]],
		['Plana zoomed', [action('SET_DRAWING_ZOOM', { zoom: 1.8, pan: { x: 60, y: 30 } })], [160]],
		['no frame', [action('SET_FORMAT', null), action('SET_CINEMATIC_TYPE', 'orbit'), action('SET_ORBIT_VIEW', { azimuth: 0.4, elevation: 0.3, panX: 20, panY: -10 })], [320, 640]],
		['the layers moved in «Espacio»', [action('SET_LAYER_POSITION', { layerIndex: 2, position: 6.5 }), action('SET_CINEMATIC_TYPE', 'crane')], [320]],
		['stopped', [action('SET_CINEMATIC_SPEED', 0)], [320, 320]],
	],
	'effects, paper and lens': [
		ARC, ...during('grain', fx('grain')), ...during('vignette', fx('vignette')), ...during('distortion', fx('distortion')),
		...during('distortion, the other way', [...fx('distortion'), set('distortion', 0.6)], [set('distortion', -0.3), ...fx('distortion')]),
		...during('aberration', fx('chromaticAberration')), ...during('riso', fx('riso')),
	],
	'effects, focus': [
		ARC, ...during('depth of field', fx('dof')), ...during('depth of field, sweep', [...fx('dof'), set('focusSweep', 1)], [set('focusSweep', 0), ...fx('dof')]),
		...during('depth of field, on a layer', [...fx('dof'), set('focusTargetLayer', 2)], [set('focusTargetLayer', -1), ...fx('dof')]),
	],
	'effects, air': [ARC, ...during('fog', fx('fog')), ...during('particles', fx('particles')), ...during('glow', fx('glow'))],
	'effects, grunge and pixel art': [ARC, ...during('grunge', fx('grunge')), ...during('pixel art', fx('pixelArt')), ...during('pixel art and grain', fx('pixelArt', 'grain'))],
	'effects, Super Riso': [ARC, ...during('Super Riso', fx('superRiso')), ['Plana, Super Riso', [action('SET_CINEMATIC_TYPE', 'flat'), ...fx('superRiso')], [48, 128]]],
	'effects, several at once': [ARC, ...during('several at once', fx('grain', 'fog', 'dof', 'glow', 'vignette', 'riso', 'particles'))],
	'stroke by stroke': [
		ARC, ...[0, 0.5, 1].flatMap(v => during(`wiggle ${v}`, [...fx('wiggle'), set('wiggle', v)], fx('wiggle'), [160, 160, 160])),
		...[0, 12, 4].flatMap(v => during(`Tinta viva at ${v}`, [...fx('livingInk'), set('livingInkRate', v)], fx('livingInk'), [160, 160, 160])),
		...during('Tinta viva, wiggle and distortion', fx('livingInk', 'wiggle', 'distortion')),
	],
	'stroke by stroke, Plana': [
		['Plana', [action('SET_CINEMATIC_TYPE', 'flat')], [320]],
		...during('Plana, Tinta viva', fx('livingInk')), ...during('Plana, wiggle', fx('wiggle')), ...during('Plana, distortion', fx('distortion')),
	],
	animation: [
		['Animación in Cine', [action('SET_CINEMATIC_TYPE', 'arc'), action('TOGGLE_ANIMATION_MODE'), action('SET_ANIMATION_PLAYING', true)], [200, 200, 200, 200]],
		['back and forth', [action('TOGGLE_ANIMATION_PLAYBACK_MODE')], [200, 200, 200]],
		['all on one plane', [action('TOGGLE_ANIMATION_FLAT_Z')], [200, 200]],
		['with Tinta viva', fx('livingInk'), [200, 200]],
	],
};

// ── Gestures ────────────────────────────────────────────────────────────────────────────────────
const WAVE = Array.from({ length: 22 }, (_, i) => [-260 + i * 24, -60 + 55 * Math.sin(i / 3)]);
const press = i => 0.15 + 0.8 * Math.abs(Math.sin(i / 7));
const moved = (path, dx, dy) => path.map(([x, y]) => [x + dx, y + dy]);
/** The events of one stroke. `touches`: the touch events an iPad sends along with a finger's or a Pencil's pointer events. */
const stroke = (path, { by = 'mouse', id = 1, touches = by === 'touch', end = 'pointerup', ...rest } = {}) => {
	const pen = by === 'pen', out = [];
	const touch = (type, at) => touches && out.push({ type, at: at ? [at] : [], ids: [id], stylus: pen });
	path.forEach((at, i) => {
		out.push({ type: i ? 'pointermove' : 'pointerdown', at, by, id, pressure: pen ? press(i) : 0.5, buttons: 1, ...rest });
		touch(i ? 'touchmove' : 'touchstart', at);
	});
	if (end) { out.push({ type: end, at: path[path.length - 1], by, id, ...rest }); touch(end === 'pointercancel' ? 'touchcancel' : 'touchend'); }
	return out;
};
/** Two fingers from one place to another: both pointers and the touches of both. */
const pinch = (from, to, { steps = 12, first = true, ids = [11, 12] } = {}) => {
	const out = [], at = k => from.map((p, i) => [p[0] + (to[i][0] - p[0]) * k, p[1] + (to[i][1] - p[1]) * k]);
	if (first) out.push({ type: 'pointerdown', at: from[0], by: 'touch', id: ids[0] }, { type: 'touchstart', at: [from[0]], ids: [ids[0]] });
	out.push({ type: 'pointerdown', at: from[1], by: 'touch', id: ids[1], primary: false }, { type: 'touchstart', at: from, ids });
	for (let s = 1; s <= steps; s++) {
		const [a, b] = at(s / steps);
		out.push({ type: 'pointermove', at: a, by: 'touch', id: ids[0] }, { type: 'pointermove', at: b, by: 'touch', id: ids[1], primary: false }, { type: 'touchmove', at: [a, b], ids });
	}
	out.push({ type: 'pointerup', at: to[1], by: 'touch', id: ids[1], primary: false }, { type: 'touchend', at: [to[0]], ids: [ids[0]] }, { type: 'pointerup', at: to[0], by: 'touch', id: ids[0] }, { type: 'touchend', at: [] });
	return out;
};
const tap = fingers => {
	const at = Array.from({ length: fingers }, (_, i) => [-60 + i * 60, 10 * i]);
	return [...at.map((p, i) => ({ type: 'pointerdown', at: p, by: 'touch', id: 20 + i, primary: i === 0 })), { type: 'touchstart', at, ids: at.map((_, i) => 20 + i) }, { wait: 60 }, ...at.map((p, i) => ({ type: 'pointerup', at: p, by: 'touch', id: 20 + i, primary: i === 0 })), { type: 'touchend', at: [] }, { wait: 60 }];
};
const key = (code, k = code, o = {}) => [{ type: 'keydown', code, key: k, ...o }, { type: 'keyup', code, key: k, ...o }];
const wheel = (n, o) => Array.from({ length: n }, () => ({ type: 'wheel', at: [120, -60], ...o }));
const pen = (tool, mode, thickness) => [{ do: action('SET_TOOL', tool) }, ...(mode ? [{ do: action('SET_BRUSH_MODE', mode) }] : []), ...(thickness ? [{ do: action('SET_BRUSH_THICKNESS_PREVIEW', thickness) }, { do: action('COMMIT_BRUSH_THICKNESS') }] : [])];
const layer = { do: action('ADD_LAYER') };
const RING = Array.from({ length: 26 }, (_, i) => [40 + 130 * Math.cos(i / 4.2), 60 + 95 * Math.sin(i / 4.2)]);
const RECT = [[-120, -80], [-60, -80], [0, -80], [60, -80], [120, -80], [120, -40], [120, 0], [120, 40], [120, 80], [60, 80], [0, 80], [-60, 80], [-120, 80], [-120, 40], [-120, 0], [-120, -40], [-118, -78]];

export const GESTURES = {
	'mouse, every line mode': [
		...['ink', 'tapered', 'uniform'].flatMap((mode, i) => [layer, ...pen('brush', mode, 10 + i * 12), ...stroke(moved(WAVE, 0, i * 70 - 60))]),
		...pen('brush', 'ink'), ...stroke([[200, 200]]), ...pen('brush', 'tapered'), ...stroke([[-200, 200]]),
	],
	'Blob and its finishes': [
		layer, ...pen('blob'), ...stroke(RING), { do: action('TOGGLE_BLOB_SMOOTHING') }, ...stroke(moved(RING, -240, -60)), { do: action('TOGGLE_BLOB_SMOOTHING') },
		{ do: action('TOGGLE_ORGANIC_MODE') }, ...stroke(moved(RING, 180, -120)), { do: action('TOGGLE_ORGANIC_MODE') },
		{ do: action('TOGGLE_DRAW_INSIDE') }, ...stroke(moved(RING, 60, 40)), { do: action('TOGGLE_DRAW_INSIDE') }, { do: action('TOGGLE_DRAW_BEHIND') }, ...stroke(moved(RING, -90, 70)), { do: action('TOGGLE_DRAW_BEHIND') }, ...stroke([[-300, 250], [-298, 251]]),
	],
	'Pencil with pressure': [
		layer, ...pen('brush', 'ink', 18), ...stroke(WAVE, { by: 'pen', touches: true }), ...stroke(moved(WAVE, 0, 90), { by: 'pen', touches: true }),
		...pen('brush', 'tapered', 30), ...stroke(moved(WAVE, 0, 170), { by: 'pen' }), { do: action('TOGGLE_SYMMETRY') }, ...pen('brush', 'ink'), ...stroke(moved(WAVE, 120, -180), { by: 'pen', touches: true }), { do: action('TOGGLE_SYMMETRY') },
	],
	'finger, and the eraser': [
		...pen('brush', 'ink', 16), ...stroke(WAVE, { by: 'touch' }), ...stroke([[0, 0], [4, 1]], { by: 'touch' }), ...stroke([[0, 100], [12, 102], [30, 101], [55, 108]], { by: 'touch' }),
		...pen('eraser', null, 30), ...stroke(moved(WAVE, 20, 20), { by: 'touch' }), { do: action('TOGGLE_BLOB_SMOOTHING') }, ...stroke(RING, { by: 'pen', touches: true }), { do: action('TOGGLE_BLOB_SMOOTHING') },
	],
	'pinch, and drawing after it': [
		...pen('brush', 'ink', 12), ...pinch([[-60, 0], [60, 0]], [[-150, 40], [190, 70]]), { wait: 200 }, ...stroke(WAVE, { by: 'touch' }),
		...pinch([[-160, 20], [170, 0]], [[-50, -30], [40, -50]]), ...stroke(moved(WAVE, 0, 60), { by: 'touch' }), { wait: 200 }, ...stroke(moved(WAVE, 0, 90), { by: 'touch' }), { do: action('RESET_DRAWING_VIEW') },
	],
	'two fingers in the middle of a stroke': [
		...pen('brush', 'ink', 16), ...stroke(WAVE.slice(0, 9), { by: 'touch', id: 11, end: null }), ...pinch([WAVE[8], [150, 120]], [[-120, 10], [260, 190]], { first: false }), { wait: 220 },
		...stroke(moved(WAVE, 0, 40), { by: 'touch' }),
		...stroke(WAVE.slice(0, 7), { by: 'pen', id: 5, touches: true, end: null }), { type: 'pointerdown', at: [200, 200], by: 'touch', id: 9, primary: true }, { type: 'pointermove', at: [204, 210], by: 'touch', id: 9 }, { type: 'pointerup', at: [204, 210], by: 'touch', id: 9 }, ...stroke(WAVE.slice(7), { by: 'pen', id: 5, touches: true }).slice(2),
	],
	'cancelled': [
		...pen('brush', 'ink', 16), ...stroke(WAVE, { by: 'pen', touches: true, end: 'pointercancel' }), ...stroke(moved(WAVE, 0, 50), { by: 'touch', end: 'pointercancel' }), ...stroke(moved(WAVE, 0, 90)),
		...stroke(WAVE.slice(0, 10), { end: null }), ...key('Escape'), { type: 'pointerup', at: WAVE[9] }, ...stroke(WAVE.slice(0, 10), { end: null }), ...key('KeyZ', 'z', { ctrl: true }), { type: 'pointerup', at: WAVE[9] },
	],
	'undo and redo': [
		...pen('brush', 'ink', 20), ...stroke(WAVE), ...stroke(moved(WAVE, 0, 60)), ...tap(2), ...tap(2), ...tap(3), ...key('KeyZ', 'z', { ctrl: true }), ...key('KeyZ', 'Z', { ctrl: true, shift: true }), ...stroke(moved(WAVE, 0, 120), { by: 'pen', touches: true }), ...tap(2),
	],
	'Move': [
		{ do: action('SET_CURRENT_LAYER', 3) }, { do: action('SET_TOOL', 'move') }, { wait: 100 }, ...stroke([[0, 20], [2, 20]]), ...stroke([[0, 20], [15, 25], [40, 35], [60, 50], [90, 60]]), { wait: 100 },
		{ corner: 'br', by: [[0, 0], [15, 12], [40, 30], [60, 44]] }, { corner: 'r', by: [[0, 0], [20, 0], [70, 0]] }, { corner: 'rotate', by: [[0, 0], [60, 20], [160, 90]] }, { corner: 'rotate', by: [[0, 0], [60, 20], [160, 90]], shift: true },
		{ corner: 'br', by: [[0, 0], [15, 12], [40, 30]], escape: true }, ...key('KeyZ', 'z', { ctrl: true }), ...stroke([[0, 20], [15, 25], [40, 35]], { by: 'touch' }), ...stroke([[0, 20], [15, 25], [40, 35], [60, 60]], { by: 'pen', touches: true }),
		{ do: action('SET_MOVE_ALL_LAYERS', true) }, { wait: 100 }, ...stroke([[0, 20], [15, 25], [40, 35], [60, 50]]), { do: action('SET_CURRENT_LAYER', 5) }, { wait: 100 }, { corner: 'br', by: [[0, 0], [-20, -12], [-50, -30]] },
	],
	'wheel, space bar and shapes held': [
		...wheel(4, { dy: -100 }), ...wheel(3, { dy: 100 }), ...wheel(3, { dy: -8, ctrl: true }), ...wheel(3, { dx: 14, dy: 9 }), ...wheel(2, { dy: 60, shift: true }),
		{ type: 'keydown', code: 'Space', key: ' ' }, ...stroke([[0, 0], [20, 10], [60, 30], [90, 20]], { mx: 10, my: 5 }), { type: 'keyup', code: 'Space', key: ' ' }, ...stroke([[0, 0], [20, 10], [60, 30]], { button: 1, buttons: 4, mx: 10, my: 5 }),
		{ do: action('RESET_DRAWING_VIEW') }, layer, ...pen('brush', 'ink', 9), ...stroke(RECT, { end: null }), { wait: 900 }, { type: 'pointermove', at: [-90, -60] }, { type: 'pointermove', at: [-60, -20], shift: true }, { type: 'pointerup', at: [-60, -20] },
		...stroke(RING, { by: 'pen', touches: true, end: null }), { wait: 900 }, ...key('Escape'), { type: 'pointerup', at: RING[25], by: 'pen' }, { type: 'touchend', at: [] },
	],
	'text, and a layer hidden': [
		{ do: action('SET_TOOL', 'text') }, ...stroke([[-200, 150]]), { do: action('UPDATE_TEXT_SESSION', { content: 'hola' }) }, ...stroke([[100, 150]]), { do: action('UPDATE_TEXT_SESSION', { content: 'otra' }) }, { do: action('COMMIT_TEXT_SESSION') },
		...pen('brush', 'ink', 16), { do: action('TOGGLE_LAYER_VISIBILITY', 0) }, ...stroke(WAVE), { do: action('TOGGLE_LAYER_VISIBILITY', 0) },
	],
	'Cine, the camera by hand': [
		{ do: action('SET_MODE', 'cinematic') }, { do: action('SET_CINEMATIC_TYPE', 'arc') }, { wait: 300 }, ...stroke([[0, 40], [30, 45], [80, 60], [140, 30]]), ...stroke([[-150, 130]]), ...pinch([[-80, 0], [80, 0]], [[-160, 30], [190, 50]]), ...wheel(3, { dy: -100 }), ...wheel(3, { dy: 6 }),
		{ do: action('SET_CINEMATIC_TYPE', 'orbit') }, { wait: 300 }, ...stroke([[0, 40], [30, 45], [80, 60], [140, 30]]), ...stroke([[0, 40], [30, 45], [80, 60]], { by: 'touch' }), ...pinch([[-80, 0], [80, 0]], [[-60, 50], [90, 80]]), ...stroke([[0, 0], [30, 10], [60, 40]], { button: 1, buttons: 4 }), ...wheel(3, { dy: 100 }),
		{ do: action('SET_CINEMATIC_TYPE', 'flat') }, { wait: 100 }, ...pinch([[-80, 0], [80, 0]], [[-160, 30], [190, 50]]), ...wheel(3, { dy: -100 }), ...stroke([[0, 0], [30, 10], [60, 40]]), { do: action('SET_MODE', 'drawing') }, { wait: 100 },
	],
};
