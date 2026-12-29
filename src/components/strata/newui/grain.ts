// The grain of ink of the boxes (docs/pictogramas.md): dots that get lost inwards from the edge, and never under a word or a
// pictogram. One picture for each box, made once it is still, and again only if its size, what it says or the theme change:
// nothing of this runs while drawing. The bars, that are narrow, share one that repeats.
const DOT = .3, DENSITY = .175, REACH = 74, FALL = 1.6, AIR = 6;
const INK = { light: 'rgb(27 27 26 / .22)', dark: 'rgb(243 241 236 / .35)' };
/** What a bar gets: the grain of a box this far from its edge (px), and the side of the picture that repeats. */
const BAR_DEPTH = 25, TILE = 180;
const STILL_MS = 180;

/** What has a grain of its own: what says so, and the notices, that are a library's. */
const BOX = '[data-box], [data-sonner-toast]';

type Rect = [left: number, top: number, right: number, bottom: number];
type Seen = { sizes: ResizeObserver; inside: MutationObserver; timer: number; made: string; url: string };

const densityAt = (d: number) => (d >= REACH ? 0 : (1 - d / REACH) ** FALL);
const theme = () => (document.documentElement.dataset.nu === 'dark' ? 'dark' : 'light');

/** The same dots every time. */
function dice(seed: number) {
	let a = seed >>> 0;
	return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** `keep`: how likely a dot is to stay at this point, of the ones there would be on the edge. */
function sprinkle(w: number, h: number, keep: (x: number, y: number) => number): HTMLCanvasElement {
	const canvas = document.createElement('canvas'), k = Math.min(3, Math.max(1, devicePixelRatio)), g = canvas.getContext('2d')!, roll = dice(w * 4099 + h);
	canvas.width = Math.ceil(w * k); canvas.height = Math.ceil(h * k);
	g.scale(k, k);
	g.fillStyle = INK[theme()];
	g.beginPath();
	for (let n = Math.round(w * h * DENSITY); n > 0; n--) {
		const x = roll() * w, y = roll() * h, chance = roll();
		if (chance < keep(x, y)) { g.moveTo(x + DOT, y); g.arc(x, y, DOT, 0, 7); }
	}
	g.fill();
	return canvas;
}

/** What is written or drawn in a box, in its own px, with air around. Of what scrolls, the whole column it goes along. */
function taken(box: HTMLElement): Rect[] {
	const at = box.getBoundingClientRect(), k = box.offsetWidth / at.width || 1, rects: Rect[] = [], columns = new Map<Element, Rect>();
	const scrollers = [...box.querySelectorAll<HTMLElement>('*')].filter(el => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY));
	const add = (el: Element, r: DOMRect) => {
		if (!r.width || !r.height) return;
		const rect: Rect = [(r.left - at.left) * k - AIR, (r.top - at.top) * k - AIR, (r.right - at.left) * k + AIR, (r.bottom - at.top) * k + AIR];
		const scroller = scrollers.find(s => s.contains(el));
		if (!scroller) { rects.push(rect); return; }
		const s = scroller.getBoundingClientRect(), column = columns.get(scroller) ?? [Infinity, (s.top - at.top) * k - AIR, -Infinity, (s.bottom - at.top) * k + AIR];
		columns.set(scroller, [Math.min(column[0], rect[0]), column[1], Math.max(column[2], rect[2]), column[3]]);
	};
	const words = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), range = document.createRange();
	for (let node = words.nextNode(); node; node = words.nextNode()) {
		if (!node.nodeValue?.trim()) continue;
		range.selectNodeContents(node);
		for (const r of range.getClientRects()) add(node.parentElement!, r);
	}
	for (const el of box.querySelectorAll('svg, img, video, canvas, input, textarea, [data-content]')) add(el, el.getBoundingClientRect());
	return [...rects, ...columns.values()];
}

const boxes = new Map<HTMLElement, Seen>();

function make(box: HTMLElement, seen: Seen) {
	const w = box.offsetWidth, h = box.offsetHeight;
	if (!w || !h) return;
	const rects = taken(box), made = `${theme()}|${w}|${h}|${rects.map(r => r.map(Math.round).join()).join(' ')}`;
	if (made === seen.made) return;
	seen.made = made;
	// The side by which it grows out of its bar has no edge.
	const { joined } = box.dataset;
	sprinkle(w, h, (x, y) => {
		const chance = densityAt(Math.min(joined === 'left' ? Infinity : x, joined === 'top' ? Infinity : y, w - x, h - y));
		return chance && !rects.some(([l, t, r, b]) => x > l && x < r && y > t && y < b) ? chance : 0;
	}).toBlob(blob => {
		if (!blob || boxes.get(box) !== seen) return;
		const before = seen.url;
		seen.url = URL.createObjectURL(blob);
		box.style.setProperty('--nu-grain-box', `url(${seen.url})`);
		if (before) URL.revokeObjectURL(before);
	});
}

function forget(box: HTMLElement, seen: Seen) {
	clearTimeout(seen.timer);
	seen.sizes.disconnect();
	seen.inside.disconnect();
	if (seen.url) URL.revokeObjectURL(seen.url);
	boxes.delete(box);
}

function look() {
	for (const [box, seen] of boxes) if (!box.isConnected) forget(box, seen);
	for (const box of document.querySelectorAll<HTMLElement>(BOX)) {
		if (boxes.has(box)) continue;
		const soon = () => { clearTimeout(seen.timer); seen.timer = window.setTimeout(make, STILL_MS, box, seen); };
		const seen: Seen = { sizes: new ResizeObserver(soon), inside: new MutationObserver(soon), timer: 0, made: '', url: '' };
		boxes.set(box, seen);
		seen.sizes.observe(box);
		seen.inside.observe(box, { childList: true, characterData: true, subtree: true });
	}
}

function bars() {
	const share = densityAt(BAR_DEPTH);
	document.documentElement.style.setProperty('--nu-grain', `url(${sprinkle(TILE, TILE, () => share).toDataURL()})`);
}

/** From here on, every box of the page has its grain. */
export function growGrain(): void {
	let waiting = 0;
	const soon = () => { if (!waiting) waiting = window.setTimeout(() => { waiting = 0; look(); }, 60); };
	const hasBox = (nodes: NodeList) => [...nodes].some(n => n instanceof Element && (n.matches(BOX) || n.querySelector(BOX)));
	new MutationObserver(changes => { if (changes.some(c => hasBox(c.addedNodes) || hasBox(c.removedNodes))) soon(); }).observe(document.body, { childList: true, subtree: true });
	new MutationObserver(() => { bars(); boxes.forEach((seen, box) => make(box, seen)); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-nu'] });
	bars();
	look();
}
