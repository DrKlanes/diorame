// Scratch (git-ignored): drive the export menu like a user, intercept the download, seed Math.random around the export.
(() => {
	window.__cap = { blobs: [], last: null };
	const realCreate = URL.createObjectURL.bind(URL);
	if (!window.__capInstalled) {
		URL.createObjectURL = (b) => { const u = realCreate(b); if (b instanceof Blob) window.__cap.blobs.push({ u, b }); return u; };
		const realClick = HTMLAnchorElement.prototype.click;
		HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__cap.last = { name: this.download, href: this.href }; return; } return realClick.call(this); };
		window.__capInstalled = true;
		window.__realRandom = Math.random;
	}
	window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
	window.__seedAll = (v) => { let s = v; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
	window.__capHash = async () => {
		const e = window.__cap.blobs.find(x => x.u === window.__cap.last?.href); if (!e) return null;
		const buf = await e.b.arrayBuffer();
		const sha = async (u8) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', u8))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
		let h = await sha(buf);
		if (e.b.type === 'application/zip') { // entry dates change every export: hash names + contents
			const { unzipSync } = await import('/node_modules/.vite/deps/fflate.js');
			const files = unzipSync(new Uint8Array(buf));
			h = (await Promise.all(Object.keys(files).sort().map(async n => `${n}:${await sha(files[n])}`))).join(' ');
		}
		return { name: window.__cap.last.name.replace(/-\d{13}/, '-<ts>'), size: buf.byteLength, h, type: e.b.type, blob: e.b };
	};
	window.__clickText = (text) => {
		const els = [...document.querySelectorAll('body *')].filter(e => e.childElementCount === 0 && e.textContent.trim() === text && e.offsetParent !== null);
		const el = els[els.length - 1]; if (!el) throw new Error('not found: ' + text);
		const target = el.closest('button,[role=option],[role=button],[role=menuitem]') || el;
		for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) target.dispatchEvent(new PointerEvent(t, { bubbles: true, isPrimary: true, button: 0 }));
		target.click(); return target;
	};
	// The export pill: the top-right button left of the theme toggle (found by position, not by what covers it).
	window.__openExport = () => {
		const bs = [...document.querySelectorAll('button')].map(b => ({ b, r: b.getBoundingClientRect() })).filter(x => x.r.top < 60 && x.r.width > 0 && x.r.left > innerWidth - 220).sort((a, c) => a.r.left - c.r.left);
		if (!bs.length) throw new Error('export button not found'); bs[0].b.click();
	};
	window.__exportVia = async (steps, seed = 99) => {
		__openExport(); await __wait(350);
		window.__cap.last = null;
		for (const s of steps.slice(0, -1)) { __clickText(s); await __wait(250); }
		__seedAll(seed);
		__clickText(steps[steps.length - 1]);
		for (let i = 0; i < 300 && !window.__cap.last; i++) await __wait(100);
		await __wait(300); Math.random = window.__realRandom;
		const r = await __capHash(); if (r) delete r.blob; return r;
	};
	window.__ensureExample = async () => {
		const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Cargar escena de ejemplo' && x.offsetParent);
		if (b) { b.click(); await __wait(1500); }
	};
	window.__refExports = async () => ({
		viewPaper: await __exportVia(['Captura', 'PNG', 'Papel', 'Vista', 'Resolución de pantalla']),
		drawing2048solid: await __exportVia(['Captura', 'PNG', 'Liso', 'Dibujo completo', '2048 px']),
		layersZip: await __exportVia(['Captura', 'Capas (ZIP)', 'Vista', 'Resolución de pantalla']),
	});
})();
