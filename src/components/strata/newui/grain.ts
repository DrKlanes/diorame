// The grain of ink of the boxes (docs/pictogramas.md): dots that rise from the bottom right corner, the same one in every box and
// bar, and get lost inwards. It is the bottom of the box, in one piece: everything else is over it. One picture for each size, made
// once the box is still: nothing of this runs while drawing.
const DOT = .42, DENSITY = .3, FALL = 1.9, REACH = .31, SIN = Math.sin(32 * Math.PI / 180), COS = Math.cos(32 * Math.PI / 180);
/** The one of the columns that rise with the strength of an effect (cinema/columns.ts), in the opposite colour: as wide as they are, and up from their foot. */
export const COLUMN = { wide: 32, reach: 64 };
const COLUMN_DENSITY = .42, COLUMN_FALL = 1.7, ON_INK = { light: 'rgb(247 245 240 / .55)', dark: 'rgb(27 27 26 / .6)' };
const INK = { light: 'rgb(27 27 26 / .22)', dark: 'rgb(243 241 236 / .35)' };
const STILL_MS = 180;
/** How many pictures are kept after the last box that had them is gone. */
const SPARE = 24;

/** What has it: the boxes and the bars that say so, the pieces of the new interface, and the notices, that are a library's. A sheet
 *  that comes out of its bar is one piece with it, and the bar's plate has the grain of both. */
const BOX = '[data-box]:not([data-joined]), [data-bar], [data-sonner-toast], .nu-plate, .nu-slab, .nu-dial-keys > div, .nu-effects-cells, .nv-box';

type Picture = { url: string; size: string; users: number };
type Seen = { sizes: ResizeObserver; timer: number; key: string };

/** The one of the page, or of the screen it is in: the diorama viewer goes by its drawing. */
const theme = (box: Element = document.documentElement) => (box.closest<HTMLElement>('[data-nu]')?.dataset.nu === 'dark' ? 'dark' : 'light');

/** How far it gets from the corner of a box, along its diagonal (px). */
export const grainReach = (w: number, h: number) => REACH * (w * SIN + h * COS);
/** How many dots there are in a px, this far from the right side and from the bottom. */
export function grainAt(right: number, bottom: number, reach: number): number {
	const d = right * SIN + bottom * COS;
	return d < reach ? DENSITY * (1 - d / reach) ** FALL : 0;
}

/** The same in a column, this far from its foot. */
export const columnGrainAt = (up: number) => (up < COLUMN.reach ? COLUMN_DENSITY * (1 - up / COLUMN.reach) ** COLUMN_FALL : 0);

/** The same dots every time. */
function dice(seed: number) {
	let a = seed >>> 0;
	return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** The corner of a box of this size, as far as the grain gets. */
function draw(w: number, h: number, ink: string) {
	const reach = grainReach(w, h);
	return sow(Math.ceil(Math.min(w, reach / SIN)), Math.ceil(Math.min(h, reach / COS)), w * 4099 + h, ink, DENSITY, (x, y) => grainAt(x, y, reach));
}

/** Dots from the bottom right corner of a picture of this size: `most` a px, and in each place the ones `at` says. */
function sow(wide: number, tall: number, seed: number, colour: string, most: number, at: (right: number, bottom: number) => number): { canvas: HTMLCanvasElement; size: string } {
	const canvas = document.createElement('canvas'), k = Math.min(3, Math.max(1, devicePixelRatio)), g = canvas.getContext('2d')!, roll = dice(seed);
	canvas.width = Math.ceil(wide * k); canvas.height = Math.ceil(tall * k);
	g.translate(canvas.width, canvas.height);
	g.scale(-k, -k);
	g.fillStyle = colour;
	g.beginPath();
	for (let n = Math.round(wide * tall * most); n > 0; n--) {
		const x = roll() * wide, y = roll() * tall;
		if (roll() * most < at(x, y)) { g.moveTo(x + DOT, y); g.arc(x, y, DOT, 0, 7); }
	}
	g.fill();
	return { canvas, size: `${canvas.width / k}px ${canvas.height / k}px` };
}

const boxes = new Map<HTMLElement, Seen>(), pictures = new Map<string, Picture>();

function leave(key: string) {
	const picture = pictures.get(key);
	if (picture) picture.users--;
	if (pictures.size > SPARE) for (const [old, { url, users }] of pictures) if (users <= 0 && old !== key) { URL.revokeObjectURL(url); pictures.delete(old); }
}

function make(box: HTMLElement, seen: Seen) {
	const w = box.offsetWidth, h = box.offsetHeight, mine = theme(box), key = `${mine}|${w}|${h}`;
	if (!w || !h || key === seen.key) return;
	const wear = (picture: Picture) => {
		if (boxes.get(box) !== seen) return;
		picture.users++;
		if (seen.key) leave(seen.key);
		seen.key = key;
		box.style.setProperty('--nu-grain', `url(${picture.url})`);
		box.style.setProperty('--nu-grain-size', picture.size);
	};
	const kept = pictures.get(key);
	if (kept) { wear(kept); return; }
	const { canvas, size } = draw(w, h, INK[mine]);
	canvas.toBlob(blob => {
		if (!blob) return;
		const picture = pictures.get(key) ?? { url: URL.createObjectURL(blob), size, users: 0 };
		pictures.set(key, picture);
		wear(picture);
	});
}

function forget(box: HTMLElement, seen: Seen) {
	clearTimeout(seen.timer);
	seen.sizes.disconnect();
	boxes.delete(box);
	if (seen.key) leave(seen.key);
}

function look() {
	for (const [box, seen] of boxes) if (!box.isConnected) forget(box, seen);
	for (const box of document.querySelectorAll<HTMLElement>(BOX)) {
		if (boxes.has(box)) continue;
		const seen: Seen = { sizes: new ResizeObserver(() => { clearTimeout(seen.timer); seen.timer = window.setTimeout(make, STILL_MS, box, seen); }), timer: 0, key: '' };
		boxes.set(box, seen);
		seen.sizes.observe(box);
	}
}

/** One picture for every column, that changes with the theme. */
let column = '';
function growColumns() {
	const mine = theme();
	sow(COLUMN.wide, COLUMN.reach, 19, ON_INK[mine], COLUMN_DENSITY, (_, up) => columnGrainAt(up)).canvas.toBlob(blob => {
		if (!blob || mine !== theme()) return;
		URL.revokeObjectURL(column);
		column = URL.createObjectURL(blob);
		document.documentElement.style.setProperty('--nu-column-grain', `url(${column})`);
	});
}

const onTheme = (act: () => void) => new MutationObserver(act).observe(document.documentElement, { attributes: true, attributeFilter: ['data-nu'], subtree: true });

/** From here on, every column has its grain. */
export function growColumnGrain(): void {
	onTheme(growColumns);
	growColumns();
}

let growing = false;
/** From here on, every box of the page has its grain. */
export function growGrain(): void {
	if (growing) return;
	growing = true;
	let waiting = 0;
	const soon = () => { if (!waiting) waiting = window.setTimeout(() => { waiting = 0; look(); }, 60); };
	const hasBox = (nodes: NodeList) => [...nodes].some(n => n instanceof Element && (n.matches(BOX) || n.querySelector(BOX)));
	new MutationObserver(changes => { if (changes.some(c => hasBox(c.addedNodes) || hasBox(c.removedNodes))) soon(); }).observe(document.body, { childList: true, subtree: true });
	onTheme(() => boxes.forEach((seen, box) => make(box, seen)));
	look();
}
