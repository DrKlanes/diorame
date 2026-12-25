// The drawing order of an SVG: every visible shape as filled pieces in the units of the drawing, with its colour and the
// groups it hangs from, and a note of what could not be brought in. Nothing outside the file is ever asked for.
import { averageOf, over, readColor, readShare, type Ink } from './color';
import { tidy } from './fit';
import { kinOf, type Drawn } from './kin';
import type { Traced } from './nodes';
import { IDENTITY, fitViewBox, multiply, numbersIn, readLength, readTransform, readViewBox, scaleOf, type Matrix } from './matrix';
import { ellipse, flatten, polyline, readPath, rect, segment, transformCurve, type Curve } from './pathData';
import { asRect, boxOf, intersect, overlap, resolve, splitApart, windingAt, type Box, type Piece, type Poly } from './regions';
import { readSheet, styleOf, type Sheet, type Style } from './style';
import { strokeOutline } from './stroke';
import type { XmlNode } from './xml';

/** What the file has and the drawing cannot: said in one line after the import. */
export type SvgLost = Partial<Record<'text' | 'gradients' | 'transparency' | 'images' | 'patterns' | 'effects' | 'masks' | 'blend' | 'markers', true>>;

/** One paint of one element (its fill or its stroke). `kin`: the number of the group each piece moves with (kin.ts). `from`: the
 *  curves of the file it was filled from; a stroke has none. */
export type Painted = { pieces: Piece[]; kin: readonly number[]; box: Box; color: string; trail: readonly number[]; element: number; from: readonly Traced[] };

export class SvgTooHeavyError extends Error {}

/** Elements drawn, each <use> counted every time, and outline vertices: a file that repeats itself stops here. */
const MAX_VISITS = 60_000;
const MAX_VERTICES = 4_000_000;
/** How far a flattened outline may stray, in units of the drawing: a quarter of the finest fit (index.ts). */
export const FLAT_TOL = 0.0125;

type Clip = { region: Piece[]; rect: Box | null; box: Box; slack: number };
type Ctx = { m: Matrix; style: Style; opacity: number; clips: readonly Clip[]; trail: readonly number[]; w: number; h: number; uses: readonly XmlNode[] };

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const isOn = (value: string | undefined): value is string => value !== undefined && value !== 'none' && value !== 'normal';
const refOf = (value: string | undefined): string | null => /^url\(\s*["']?#([^"')]+)["']?\s*\)/.exec(value ?? '')?.[1] ?? null;
const saysSomething = (n: XmlNode): boolean => /\S/.test(n.text) || n.children.some(saysSomething);
const has = (n: XmlNode, name: string): boolean => n.children.some(c => c.name === name || has(c, name));

export class Reader {
	private ids = new Map<string, XmlNode>();
	private sheet: Sheet;
	private visits = 0;
	private vertices = 0;
	private groups = 0;
	private kins = 0;
	private clipCache = new Map<string, Clip | null>();
	private rootScale = 1;
	/** Groups that are only the transform of what they hold: Affinity puts one around every object. */
	thin = new Set<number>();
	out: Painted[] = [];
	lost: SvgLost = {};

	/** `loose`: outlines whose boxes touch come in as one shape (regions.ts, splitApart). */
	constructor(private root: XmlNode, private loose = false) {
		const css: string[] = [];
		const index = (n: XmlNode) => {
			if (n.attrs.id && !this.ids.has(n.attrs.id)) this.ids.set(n.attrs.id, n);
			if (n.name === 'style' && (!n.attrs.type || /css/i.test(n.attrs.type))) css.push(n.text);
			n.children.forEach(index);
		};
		index(root);
		this.sheet = readSheet(css);
	}

	/** The part of the plane the file shows, in its own units; null when it does not say. */
	window(): { box: { x: number; y: number; w: number; h: number }; m: Matrix } | null {
		const a = this.root.attrs, box = readViewBox(a.viewBox);
		const size = (v: string | undefined) => (v && !v.includes('%') ? readLength(v, 0, 0) : 0);
		const w = size(a.width), h = size(a.height);
		if (!box) return w > 0 && h > 0 ? { box: { x: 0, y: 0, w, h }, m: IDENTITY } : null;
		// Only an SVG told to stretch changes its proportions; otherwise the size on the page does not matter here.
		return { box, m: a.preserveAspectRatio?.startsWith('none') && w > 0 && h > 0 ? fitViewBox({ ...box, x: 0, y: 0 }, w, h, 'none') : IDENTITY };
	}

	/** Reads the whole file at `scale` units of the drawing per unit of the file. */
	read(scale: number): Painted[] {
		this.out = []; this.lost = {}; this.visits = this.vertices = this.groups = this.kins = 0;
		this.thin.clear();
		this.clipCache.clear();
		const win = this.window();
		const m = multiply([scale, 0, 0, scale, 0, 0], win?.m ?? IDENTITY);
		this.rootScale = scaleOf(m);
		const ctx: Ctx = { m, style: {}, opacity: 1, clips: [], trail: [], w: win?.box.w ?? 300, h: win?.box.h ?? 150, uses: [] };
		// What hangs out of the page is cut, as every viewer shows it; a hair over the edge is not worth a cut.
		const clips = win ? [this.frame(m, win.box.x, win.box.y, win.box.w, win.box.h, 0.005)] : [];
		this.inside(this.root, { ...ctx, clips }, null);
		return this.out;
	}

	private frame(m: Matrix, x: number, y: number, w: number, h: number, slack = 0): Clip {
		const region = resolve(rect(x, y, w, h, 0, 0).map(c => flatten(transformCurve(c, m), FLAT_TOL)), false);
		const box = boxOf(region.flat());
		return { region, rect: asRect(region), box, slack: slack * Math.max(box[2] - box[0], box[3] - box[1]) };
	}

	/** An element with everything it carries; `group`: it counts as one when deciding the layers. */
	private inside(n: XmlNode, up: Ctx, group: number | null) {
		if (!n.svg) return;
		if (++this.visits > MAX_VISITS) throw new SvgTooHeavyError();
		const style = styleOf(n, up.style, this.sheet);
		const opacity = up.opacity * readShare(style.opacity, 1);
		if (style.display === 'none' || opacity < 0.02) return;
		const own = style.transform ?? n.attrs.transform;
		let m = n === this.root ? up.m : multiply(up.m, readTransform(own));
		if (!m.every(Number.isFinite)) return;
		const before = this.out.length;
		const ctx: Ctx = { ...up, m, style, opacity, trail: group === null ? up.trail : [...up.trail, group] };
		const clip = this.clipOf(n, style, ctx);
		if (clip) ctx.clips = [...ctx.clips, clip];

		if (SHAPES.has(n.name)) this.shape(n, ctx);
		else if (n.name === 'g' || n.name === 'a' || n === this.root) for (const c of n.children) this.child(c, ctx);
		else if (n.name === 'svg') {
			const w = readLength(n.attrs.width, up.w, up.w), h = readLength(n.attrs.height, up.h, up.h);
			m = multiply(m, [1, 0, 0, 1, readLength(n.attrs.x, up.w, 0), readLength(n.attrs.y, up.h, 0)]);
			this.port(n, { ...ctx, m }, w, h);
		} else if (n.name === 'switch') {
			// Illustrator keeps its own data in the first choice, for itself alone.
			const pick = n.children.find(c => c.svg && c.name !== 'foreignObject' && !c.attrs.requiredExtensions);
			if (pick) this.child(pick, ctx);
		} else if (n.name === 'use') this.use(n, ctx);
		else if (n.name === 'text') { if (style.visibility !== 'hidden' && saysSomething(n)) this.lost.text = true; }
		else if (n.name === 'image' || n.name === 'foreignObject') { if (style.visibility !== 'hidden') this.lost.images = true; }

		if (this.out.length > before) {
			if (isOn(style.filter)) this.lost.effects = true;
			if (isOn(style['mix-blend-mode'])) this.lost.blend = true;
		}
	}

	private child(n: XmlNode, ctx: Ctx) {
		const target = n.name === 'use' ? this.ids.get(n.attrs.href?.replace(/^#/, '') ?? '') : n;
		if (!target || SHAPES.has(target.name)) { this.inside(n, ctx, null); return; }
		if (n.name === 'g' && n.attrs.transform && Object.keys(n.attrs).length === 1) this.thin.add(this.groups + 1);
		this.inside(n, ctx, ++this.groups);
	}

	/** The children of a symbol or an inner svg, seen through its window. */
	private port(n: XmlNode, ctx: Ctx, w: number, h: number) {
		const box = readViewBox(n.attrs.viewBox);
		const clips = w > 0 && h > 0 && n.attrs.overflow !== 'visible' ? [...ctx.clips, this.frame(ctx.m, 0, 0, w, h, 0.005)] : ctx.clips;
		const m = box ? multiply(ctx.m, fitViewBox(box, w, h, n.attrs.preserveAspectRatio)) : ctx.m;
		for (const c of n.children) this.child(c, { ...ctx, m, clips, w: box?.w ?? w, h: box?.h ?? h });
	}

	private use(n: XmlNode, ctx: Ctx) {
		const href = n.attrs.href ?? '';
		if (!href.startsWith('#')) { if (href) this.lost.images = true; return; }
		const target = this.ids.get(href.slice(1));
		if (!target || ctx.uses.includes(target) || ctx.uses.length > 16) return;
		const m = multiply(ctx.m, [1, 0, 0, 1, readLength(n.attrs.x, ctx.w, 0), readLength(n.attrs.y, ctx.h, 0)]);
		const inner: Ctx = { ...ctx, m, uses: [...ctx.uses, target] };
		if (target.name !== 'symbol' && target.name !== 'svg') { this.child(target, inner); return; }
		const style = styleOf(target, ctx.style, this.sheet);
		const box = readViewBox(target.attrs.viewBox);
		const w = readLength(n.attrs.width ?? target.attrs.width, ctx.w, box ? ctx.w : 0), h = readLength(n.attrs.height ?? target.attrs.height, ctx.h, box ? ctx.h : 0);
		this.port(target, { ...inner, style }, w, h);
	}

	private curves(n: XmlNode, ctx: Ctx): Curve[] {
		const a = n.attrs, diag = Math.hypot(ctx.w, ctx.h) / Math.SQRT2;
		const x = (name: string, d = 0) => readLength(a[name], ctx.w, d), y = (name: string, d = 0) => readLength(a[name], ctx.h, d);
		switch (n.name) {
			case 'path': return readPath(a.d ?? '');
			case 'rect': {
				const rx = a.rx === undefined || a.rx === 'auto' ? -1 : x('rx'), ry = a.ry === undefined || a.ry === 'auto' ? -1 : y('ry');
				return rect(x('x'), y('y'), x('width'), y('height'), rx < 0 ? ry : rx, ry < 0 ? rx : ry);
			}
			case 'circle': { const r = readLength(a.r, diag, 0); return ellipse(x('cx'), y('cy'), r, r); }
			case 'ellipse': return ellipse(x('cx'), y('cy'), x('rx'), y('ry'));
			case 'line': return segment(x('x1'), y('y1'), x('x2'), y('y2'));
			case 'polyline': return polyline(a.points, false);
			default: return polyline(a.points, true);
		}
	}

	private count(polys: Poly[]): Poly[] {
		for (const p of polys) this.vertices += p.length / 2;
		if (this.vertices > MAX_VERTICES) throw new SvgTooHeavyError();
		return polys;
	}

	/** The inside of the curves under a fill rule, in units of the drawing; `closed`: of those that say they are. */
	private filled(curves: Curve[], m: Matrix, evenodd: boolean, closed = false): Drawn & { from: Traced[] } {
		const of: number[] = [], from: Traced[] = [];
		curves.forEach((c, i) => {
			if (closed && !c.closed) return;
			const curve = transformCurve(c, m), poly = tidy(flatten(curve, FLAT_TOL));
			if (poly.length >= 6 && poly.every(Number.isFinite)) { of.push(i); from.push({ curve, poly }); }
		});
		const outlines = this.count(from.map(t => t.poly));
		return { pieces: evenodd ? resolve(outlines, true) : splitApart(outlines, this.loose), outlines, of, from };
	}

	private stroked(curves: Curve[], ctx: Ctx): Drawn | null {
		const s = ctx.style, still = s['vector-effect'] === 'non-scaling-stroke';
		const diag = Math.hypot(ctx.w, ctx.h) / Math.SQRT2;
		const width = readLength(s['stroke-width'], diag, 1) * (still ? this.rootScale : 1);
		const k = still ? 1 : scaleOf(ctx.m);
		if (!(width * k > 0.01) || !Number.isFinite(width * k)) return null;
		const tol = FLAT_TOL / k;
		const dashes = isOn(s['stroke-dasharray']) ? s['stroke-dasharray'].split(/[\s,]+/).filter(Boolean).map(d => readLength(d, diag, -1) * (still ? this.rootScale : 1)) : [];
		const cap = s['stroke-linecap'], join = s['stroke-linejoin'];
		// A move with nothing after it has no ink, round ends or not: Illustrator leaves them behind.
		const m = still ? IDENTITY : ctx.m, outlines: Poly[] = [], of: number[] = [];
		curves.forEach((c, i) => {
			if (!c.kinds.length && !c.closed) return;
			for (const xy of strokeOutline(tidy(flatten(still ? transformCurve(c, ctx.m) : c, tol), tol / 10), c.closed, {
				half: width / 2, tol, dashes,
				cap: cap === 'round' || cap === 'square' ? cap : 'butt',
				join: join === 'round' || join === 'bevel' ? join : 'miter',
				miterLimit: Math.max(1, numbersIn(s['stroke-miterlimit'] ?? '')[0] ?? 4),
				dashOffset: readLength(s['stroke-dashoffset'], diag, 0) * (still ? this.rootScale : 1),
			})) {
				const p = transformCurve({ xy, kinds: [], closed: true }, m).xy;
				if (p.length >= 6 && p.every(Number.isFinite)) { outlines.push(p); of.push(i); }
			}
		});
		return { pieces: resolve(this.count(outlines), false), outlines, of };
	}

	private shape(n: XmlNode, ctx: Ctx) {
		const s = ctx.style;
		if (s.visibility === 'hidden' || s.visibility === 'collapse') return;
		const curves = this.curves(n, ctx);
		if (!curves.length) return;
		const element = this.visits, evenodd = s['fill-rule'] === 'evenodd';
		const seen = (ink: Ink | null) => (ink && ink.alpha >= 0.02 ? ink : null);
		const fillInk = n.name === 'line' ? null : seen(this.ink(s.fill ?? '#000000', s['fill-opacity'], ctx)), strokeInk = seen(this.ink(s.stroke, s['stroke-opacity'], ctx));
		const fill = fillInk && this.filled(curves, ctx.m, evenodd), stroke = strokeInk && this.stroked(curves, ctx);
		// Letters with no fill still have an inside: what holds together the two edges of an «o».
		const kin = kinOf(curves.length, fill ?? (stroke && curves.length > 1 ? this.filled(curves, ctx.m, evenodd, true) : null), stroke);
		const paint = (ink: Ink | null, drawn: Drawn | null, groups: readonly number[], from: Traced[]) => {
			if (!ink || !drawn) return;
			const cut: Piece[] = [], own: number[] = [];
			drawn.pieces.forEach((piece, i) => { for (const p of this.cut([piece], ctx.clips)) { cut.push(p); own.push(this.kins + groups[i]); } });
			if (!cut.length) return;
			const box = boxOf(cut.flat());
			let color = ink.hex;
			if (ink.alpha < 0.995) { this.lost.transparency = true; color = over(ink, this.under(cut[0])); }
			this.out.push({ pieces: cut, kin: own, box, color, trail: ctx.trail, element, from });
		};
		const paints = [() => paint(fillInk, fill, kin.inside, fill?.from ?? []), () => paint(strokeInk, stroke, kin.line, [])];
		if (/^\s*stroke/.test(s['paint-order'] ?? '')) paints.reverse();
		for (const put of paints) put();
		this.kins += kin.size;
		if (/^(path|line|poly)/.test(n.name) && ['marker-start', 'marker-mid', 'marker-end'].some(k => refOf(s[k]) && this.ids.has(refOf(s[k])!))) this.lost.markers = true;
	}

	/** The colour of a paint; a gradient gives its average, a pattern nothing. */
	private ink(value: string | undefined, opacity: string | undefined, ctx: Ctx): Ink | null {
		const id = refOf(value);
		let ink: Ink | null;
		if (value?.startsWith('url(')) {
			const spare = value.slice(value.indexOf(')') + 1).trim();
			const target = id ? this.ids.get(id) : undefined;
			if (target?.name === 'pattern') { this.lost[has(target, 'image') || has(target, 'use') ? 'images' : 'patterns'] = true; return null; }
			ink = target && /Gradient$/.test(target.name) ? this.gradient(target) : readColor(spare, ctx.style.color);
		} else ink = readColor(value, ctx.style.color);
		return ink && { hex: ink.hex, alpha: ink.alpha * readShare(opacity, 1) * ctx.opacity };
	}

	private gradient(n: XmlNode): Ink | null {
		let from: XmlNode | undefined = n;
		for (let hops = 0; from && hops < 8 && !from.children.some(c => c.name === 'stop'); hops++) from = this.ids.get(from.attrs.href?.replace(/^#/, '') ?? '');
		let last = 0;
		const stops = (from?.children ?? []).filter(c => c.name === 'stop').map(c => {
			const s = styleOf(c, {}, this.sheet), ink = readColor(s['stop-color'] ?? '#000000', s.color) ?? { hex: '#000000', alpha: 0 };
			last = Math.max(last, readShare(c.attrs.offset, 0));
			return { at: last, ink: { hex: ink.hex, alpha: ink.alpha * readShare(s['stop-opacity'], 1) } };
		});
		// Inkscape keeps a plain swatch as a gradient of one colour: nothing is lost there.
		if (stops.some(s => s.ink.hex !== stops[0].ink.hex || Math.abs(s.ink.alpha - stops[0].ink.alpha) > 0.01)) this.lost.gradients = true;
		return averageOf(stops);
	}

	/** The colour most of a piece lies on: a shadow at 20 % over red comes in as a darker red, not as a grey. */
	private under(piece: Piece): string {
		const b = boxOf(piece), votes = new Map<string, number>();
		for (let i = 0; i < 25; i++) {
			const x = b[0] + (b[2] - b[0]) * ((i % 5) + 0.5) / 5, y = b[1] + (b[3] - b[1]) * (Math.floor(i / 5) + 0.5) / 5;
			if (!windingAt(piece, x, y)) continue;
			let color = '#ffffff';
			for (let k = this.out.length - 1; k >= 0; k--) {
				const o = this.out[k];
				if (x >= o.box[0] && x <= o.box[2] && y >= o.box[1] && y <= o.box[3] && o.pieces.some(q => windingAt(q, x, y))) { color = o.color; break; }
			}
			votes.set(color, (votes.get(color) ?? 0) + 1);
		}
		return [...votes].sort((p, q) => q[1] - p[1])[0]?.[0] ?? '#ffffff';
	}

	private cut(pieces: Piece[], clips: readonly Clip[]): Piece[] {
		let left = pieces;
		for (const c of clips) {
			const next: Piece[] = [];
			for (const piece of left) {
				const b = boxOf(piece), r = c.rect, k = c.slack;
				if (!overlap(b, c.box)) continue;
				if (r && b[0] >= r[0] - k && b[1] >= r[1] - k && b[2] <= r[2] + k && b[3] <= r[3] + k) next.push(piece);
				else next.push(...intersect(resolve(piece, false), c.region));
			}
			left = next;
		}
		return left;
	}

	/** What an element's clip path or mask lets through; null: everything. */
	private clipOf(n: XmlNode, style: Style, ctx: Ctx): Clip | null {
		let clip: Clip | null = null;
		if (isOn(style['clip-path'])) {
			const target = this.ids.get(refOf(style['clip-path']) ?? '');
			if (target?.name === 'clipPath') clip = this.through(target, n, ctx, false);
			else if (!refOf(style['clip-path'])) this.lost.masks = true;
		}
		if (isOn(style.mask)) {
			const target = this.ids.get(refOf(style.mask) ?? '');
			const mask = target?.name === 'mask' ? this.through(target, n, ctx, true) : null;
			if (!mask) { if (target) this.lost.masks = true; }
			else clip = clip ? this.asClip(intersect(clip.region, mask.region)) : mask;
		}
		return clip;
	}

	private asClip(region: Piece[]): Clip {
		return { region, rect: asRect(region), box: boxOf(region.flat()), slack: 0.05 };
	}

	/** The region of a clipPath, or of a mask made of solid white (Figma cuts its frames that way); null if it is neither. */
	private through(target: XmlNode, n: XmlNode, ctx: Ctx, mask: boolean): Clip | null {
		const key = [target.attrs.id, ...ctx.m].join(' ');
		const boxed = target.attrs[mask ? 'maskContentUnits' : 'clipPathUnits'] === 'objectBoundingBox';
		const kept = boxed ? undefined : this.clipCache.get(key);
		if (kept !== undefined) return kept;
		if (ctx.uses.includes(target)) return null;
		let m = ctx.m;
		if (boxed) {
			const own = SHAPES.has(n.name) ? boxOf(this.curves(n, ctx).map(c => flatten(c, 0.1))) : null;
			if (!own || !Number.isFinite(own[0])) return null;
			m = multiply(m, [own[2] - own[0], 0, 0, own[3] - own[1], own[0], own[1]]);
		}
		if (!mask) m = multiply(m, readTransform(target.attrs.transform));
		// Read apart, as a drawing of its own.
		const out = this.out, lost = this.lost;
		this.out = []; this.lost = {};
		const style = styleOf(target, {}, this.sheet);
		const plain: Style = mask ? style : { 'fill-rule': style['clip-rule'] };
		const inner: Ctx = { ...ctx, m, style: plain, opacity: 1, clips: [], trail: [], uses: [...ctx.uses, target] };
		if (mask) for (const c of target.children) this.child(c, inner);
		else for (const c of target.children) this.clipShape(c, inner);
		const pieces = this.out.flatMap(o => o.pieces);
		const alpha = style['mask-type'] === 'alpha' || /mask-type:\s*alpha/.test(target.attrs.style ?? '');
		const solid = !Object.keys(this.lost).length && (!mask || this.out.every(o => alpha || /^#f[c-f]f[c-f]f[c-f]$/.test(o.color)));
		this.out = out; this.lost = lost;
		let clip = solid ? this.asClip(pieces.length ? resolve(pieces.flatMap(p => resolve(p, false)).flat(), false) : []) : null;
		if (clip && !mask && isOn(style['clip-path'])) {
			const outer = this.clipOf(target, style, inner);
			if (outer) clip = this.asClip(intersect(clip.region, outer.region));
		}
		if (!solid && !mask) this.lost.masks = true;
		if (!boxed) this.clipCache.set(key, clip);
		return clip;
	}

	/** A shape inside a clipPath: only its outline and its clip-rule count, whatever its paint. */
	private clipShape(n: XmlNode, up: Ctx) {
		if (!n.svg || ++this.visits > MAX_VISITS) return;
		const style = styleOf(n, up.style, this.sheet);
		if (style.display === 'none' || style.visibility === 'hidden') return;
		const ctx: Ctx = { ...up, m: multiply(up.m, readTransform(style.transform ?? n.attrs.transform)), style };
		if (n.name === 'use') {
			const target = this.ids.get(n.attrs.href?.replace(/^#/, '') ?? '');
			if (target && !up.uses.includes(target)) this.clipShape(target, { ...ctx, uses: [...up.uses, target], m: multiply(ctx.m, [1, 0, 0, 1, readLength(n.attrs.x, up.w, 0), readLength(n.attrs.y, up.h, 0)]) });
		} else if (SHAPES.has(n.name)) {
			const { pieces, from } = this.filled(this.curves(n, ctx), ctx.m, style['clip-rule'] === 'evenodd');
			if (pieces.length) this.out.push({ pieces, box: boxOf(pieces.flat()), color: '#ffffff', trail: [], element: 0, kin: [], from });
		} else if (n.name === 'text') this.lost.text = true;
	}
}
