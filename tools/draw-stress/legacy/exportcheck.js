// Export + menu regression harness for the ExportPill split. window.__ec.run('before'|'after') stores/compares in IndexedDB.
(() => {
const w = (ms) => new Promise(r => setTimeout(r, ms));
const st = () => { const c = document.querySelector('[data-drawing-canvas]'); const k = Object.keys(c).find(k => k.startsWith('__reactFiber')); let f = c[k]; while (f) { let h = f.memoizedState; while (h) { const v = h.memoizedState; if (v && v.drawingPan && v.shapes) return v; h = h.next; } f = f.return; } };
const dispatch = (a) => { const c = document.querySelector('[data-drawing-canvas]'); const k = Object.keys(c).find(k => k.startsWith('__reactFiber')); let f = c[k]; while (f) { let h = f.memoizedState; while (h) { const v = h.memoizedState; if (v && v.drawingPan && v.shapes && h.queue) return h.queue.dispatch(a); h = h.next; } f = f.return; } };
const leaves = (t) => [...document.querySelectorAll('*')].filter(e => e.textContent === t && e.children.length === 0);
const click = (t) => leaves(t).at(-1)?.click();
const has = (t) => leaves(t).length > 0;
const seeded = (seed) => { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const dl = []; let lastBlob = null;
const co = URL.createObjectURL; URL.createObjectURL = (b) => { lastBlob = b; return co(b); };
HTMLAnchorElement.prototype.click = function () { dl.push({ name: this.download, blob: lastBlob }); };
const exportBtn = () => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.top < 60 && r.left > innerWidth - 160; })[0];
const closeMenu = async () => { for (let i = 0; i < 3 && (has('Captura') || has('SVG')); i++) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await w(300); } await w(500); };
const openMenu = async () => { await closeMenu(); for (let k = 0; k < 3 && !has('Captura'); k++) { exportBtn().click(); await w(600); } if (!has('Captura')) throw new Error('menu not open'); };
const openCapture = async () => { await openMenu(); click('Captura'); await w(500); if (!has('Encuadre')) throw new Error('capture not open'); };
const setOutput = async (o) => { click(o === 'layers' ? 'Capas (ZIP)' : 'PNG'); await w(300); if ((o === 'layers') === has('Fondo')) throw new Error('output not ' + o); };
const hex = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('');
const unzip = async (blob) => { const b = new Uint8Array(await blob.arrayBuffer()); const dv = new DataView(b.buffer); const out = []; let p = 0; while (p + 30 <= b.length && dv.getUint32(p, true) === 0x04034b50) { const size = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true); const name = new TextDecoder().decode(b.subarray(p + 30, p + 30 + nl)); const s = p + 30 + nl + el; out.push({ name, data: b.slice(s, s + size) }); p = s + size; } return out; };
const pixels = async (blob) => { const bmp = await createImageBitmap(blob); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return { w: bmp.width, h: bmp.height, hash: await hex(g.getImageData(0, 0, bmp.width, bmp.height).data) }; };
const SEED = 424242, V = 0.123456;
const exportPng = async (bg, framing, preset) => { await openCapture(); await setOutput('png'); click(bg); await w(200); click(framing); for (let i = 0; i < 40 && !has(preset); i++) await w(100); if (!has(preset)) throw new Error('no ' + preset); const n = dl.length; const real = Math.random; Math.random = seeded(SEED); click(preset); for (let i = 0; i < 300 && dl.length === n; i++) await w(100); Math.random = real; if (dl.length === n) throw new Error('no download'); const d = dl.at(-1); await w(800); return { kind: 'png', name: d.name.replace(/-\d+\.png$/, '-*.png'), bytes: await hex(await d.blob.arrayBuffer()), px: await pixels(d.blob) }; };
const exportZip = async (framing, preset) => { await openCapture(); await setOutput('layers'); click(framing); for (let i = 0; i < 40 && !has(preset); i++) await w(100); const n = dl.length; const real = Math.random; Math.random = () => V; click(preset); for (let i = 0; i < 400 && dl.length === n; i++) await w(100); Math.random = real; if (dl.length === n) throw new Error('no zip'); const d = dl.at(-1); await w(800); const files = await unzip(d.blob); const entries = []; for (const f of files) entries.push(f.name + ':' + await hex(f.data)); return { kind: 'zip', name: d.name, entries }; };
const exportSvg = async () => { await openMenu(); const n = dl.length; click('SVG'); await w(1500); if (dl.length === n) { const p = [...document.querySelectorAll('button')].filter(b => /Continuar|Exportar/i.test(b.textContent)).at(-1); if (p) p.click(); } for (let i = 0; i < 300 && dl.length === n; i++) await w(100); const d = dl.at(-1); await w(500); return { kind: 'svg', name: d.name.replace(/-\d+\.svg$/, '-*.svg'), bytes: await hex(await d.blob.arrayBuffer()) }; };
const popoverHtml = () => { const el = leaves('Encuadre')[0]; let p = el; while (p && p.parentElement && p.parentElement !== document.body) p = p.parentElement; return p ? p.outerHTML : ''; };
const menuDump = async (label, output, framing) => { await openCapture(); await setOutput(output); click(framing); await w(1200); const html = popoverHtml().replace(/^(<[^>]*?) style="[^"]*"/, '$1'); return { label, text: (leaves('Encuadre')[0] ? html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|') : ''), html: await hex(new TextEncoder().encode(html)) }; };
async function setup() {
	const buf = await (await fetch('/examples/diorame_onboarding.dior')).arrayBuffer(); const dt = new DataTransfer(); dt.items.add(new File([buf], 'Paisaje.dior'));
	for (const t of ['dragenter', 'dragover', 'drop']) window.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true }));
	await w(800); [...document.querySelectorAll('button')].find(b => /Abrir igualmente|Empezar a dibujar/.test(b.textContent))?.click(); await w(1500);
	if (st().isDarkMode) { dispatch({ type: 'TOGGLE_DARK_MODE' }); await w(300); }
	dispatch({ type: 'SET_CURRENT_LAYER', payload: 3 }); await w(200);
	dispatch({ type: 'SET_DRAWING_ZOOM', payload: { zoom: 0.8, pan: { x: 40, y: -20 } } }); await w(200);
	dispatch({ type: 'SET_FORMAT', payload: { type: 'A', orientation: 'portrait', rect: { x: -400, y: -565.685, w: 800, h: 800 * Math.SQRT2 } } }); await w(400);
}
async function run(label) {
	await setup();
	const s = st(); const res = { vp: s.viewportSize, shapes: s.shapes.length, cases: {} };
	const add = (k, v) => { res.cases[k] = v; };
	await exportPng('Papel', 'Vista', 'Resolución de pantalla'); // warm-up, not compared
	add('png view device paper', await exportPng('Papel', 'Vista', 'Resolución de pantalla'));
	add('png view hq solid', await exportPng('Liso', 'Vista', 'Alta calidad'));
	add('png format A4-150 transparent', await exportPng('Transparente', 'Formato', 'A4 · 150 ppp'));
	add('png drawing 2048 paper', await exportPng('Papel', 'Dibujo completo', '2048 px'));
	add('zip format A4-150', await exportZip('Formato', 'A4 · 150 ppp'));
	add('zip drawing 2048', await exportZip('Dibujo completo', '2048 px'));
	add('svg', await exportSvg());
	const menus = [];
	for (const [o, f] of [['png', 'Vista'], ['png', 'Formato'], ['png', 'Dibujo completo'], ['layers', 'Formato'], ['layers', 'Dibujo completo']]) menus.push(await menuDump(`light ${o} ${f}`, o, f));
	Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5, configurable: true });
	for (const [o, f] of [['png', 'Formato'], ['png', 'Dibujo completo']]) menus.push(await menuDump(`touch ${o} ${f}`, o, f));
	Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 0, configurable: true });
	dispatch({ type: 'TOGGLE_DARK_MODE' }); await w(400);
	add('png format A4-150 paper DARK', await exportPng('Papel', 'Formato', 'A4 · 150 ppp'));
	for (const [o, f] of [['png', 'Formato'], ['layers', 'Dibujo completo']]) menus.push(await menuDump(`dark ${o} ${f}`, o, f));
	dispatch({ type: 'TOGGLE_DARK_MODE' }); await w(300);
	await closeMenu();
	res.menus = menus;
	const db = await new Promise((ok, ko) => { const r = indexedDB.open('exportcheck', 1); r.onupgradeneeded = () => r.result.createObjectStore('runs'); r.onsuccess = () => ok(r.result); r.onerror = ko; });
	await new Promise((ok, ko) => { const tx = db.transaction('runs', 'readwrite'); tx.objectStore('runs').put(res, label); tx.oncomplete = ok; tx.onerror = ko; });
	window.__ecLast = res;
	if (label === 'before') return { stored: label, vp: res.vp, cases: Object.keys(res.cases).length, menus: menus.length };
	const before = await new Promise((ok) => { const r = db.transaction('runs').objectStore('runs').get('before'); r.onsuccess = () => ok(r.result); });
	const cmp = {}; for (const k in res.cases) cmp[k] = JSON.stringify(res.cases[k]) === JSON.stringify(before.cases[k]) ? 'IDENTICAL' : { before: before.cases[k], after: res.cases[k] };
	const mcmp = res.menus.map((m, i) => ({ label: m.label, html: m.html === before.menus[i]?.html ? 'IDENTICAL' : 'DIFF', text: m.text === before.menus[i]?.text ? 'same' : 'DIFF' }));
	return { vpSame: JSON.stringify(res.vp) === JSON.stringify(before.vp), cases: cmp, menus: mcmp };
}
window.__ec = { run, st, dispatch, menuDump, setup };
})();
