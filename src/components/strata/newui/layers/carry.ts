// The pictures of the layers when the layers themselves change: duplicated, merged, deleted, moved, or back with undo. A picture is
// painted again calmly (hooks/useLayerThumbs.ts), and until then a layer that has something drawn must not look empty: here it
// takes, in the same frame, the picture of whoever it was before. What is drawn on a layer is not this: that one keeps its own.
import type { Box, Kept } from '../../../../hooks/useLayerThumbs';
import type { Shape } from '../../../../types/strataTypes';

/** How many pictures of layers that are no longer there are kept, for undo. */
const PAST = 10;
const NONE: Kept = { key: '', shapes: [], canvas: null };
/** What a copy does not share with its original (DUPLICATE_LAYER). */
const OWN = new Set(['id', 'zIndex', 't']);

const sameLayer = (a: Shape[], b: Shape[]) => a.length > 0 && a.length === b.length && a.every((s, i) => s.id === b[i].id);
const sameShape = (a: Shape, b: Shape) => Object.keys(a).every(k => OWN.has(k) || a[k as keyof Shape] === b[k as keyof Shape]);
const isCopy = (a: Shape[], b: Shape[]) => a.length > 0 && a.length === b.length && a.every((s, i) => sameShape(s, b[i]));

export const release = (kept: Kept | undefined): void => { if (kept?.canvas) kept.canvas.width = kept.canvas.height = 0; };

/** Where their points reach: to know how the same shapes have moved, without painting them. */
function reachOf(shapes: Shape[]) {
	let x = Infinity, y = Infinity, far = -Infinity, low = -Infinity;
	for (const s of shapes) for (const p of s.points ?? []) { x = Math.min(x, p.x); far = Math.max(far, p.x); y = Math.min(y, p.y); low = Math.max(low, p.y); }
	return x === Infinity ? { x: 0, y: 0, size: 0 } : { x, y, size: far - x + low - y };
}

function paper(width: number, height: number) {
	const canvas = document.createElement('canvas');
	canvas.width = width; canvas.height = height;
	return { canvas, g: canvas.getContext('2d') };
}
function copyOf(kept: Kept): Kept {
	if (!kept.canvas?.width) return NONE;
	const { canvas, g } = paper(kept.canvas.width, kept.canvas.height);
	g?.drawImage(kept.canvas, 0, 0);
	return { ...kept, key: '', canvas };
}

/** Several pictures as one: each where its shapes are now (a merge puts them on another plane, that is, at another size). */
function together(sources: { kept: Kept | undefined; before: Shape[]; after: Shape[] }[], frame: Box | null): Kept {
	const seen = sources.filter(s => s.kept?.canvas?.width && s.kept.box);
	if (!frame || !seen.length) return NONE;
	const size = seen[0].kept!.canvas!, { canvas, g } = paper(size.width, Math.max(1, Math.round(size.width * frame.h / frame.w)));
	const k = canvas.width / frame.w;
	for (const { kept, before, after } of seen) {
		const was = reachOf(before), now = reachOf(after), box = kept!.box!, s = was.size && now.size ? now.size / was.size : 1;
		g?.drawImage(kept!.canvas!, (now.x + (box.x - was.x) * s - frame.x) * k, (now.y + (box.y - was.y) * s - frame.y) * k, box.w * s * k, box.h * s * k);
	}
	return { key: '', shapes: [], canvas, box: frame };
}

/** One picture per layer of `layers`, from the ones there were (`kept`, of the layers `was`) and the ones of layers that are gone
 *  (`past`, which this keeps up to date). `frames`: what each one shows now. */
export function carryPictures(kept: Kept[], was: Shape[][], layers: Shape[][], frames: (Box | null)[], past: Kept[]): Kept[] {
	// Drawing on a layer, or taking away the last thing drawn: it goes on with the picture it has.
	if (layers.length === was.length && layers.every((l, i) => l === was[i] || (l.length > 0 && was[i].length > 0 && l[0].id === was[i][0].id))) return kept;
	const taken = new Set<number>(), layerOf = new Map<string, number>();
	was.forEach((l, j) => l.forEach(s => layerOf.set(s.id, j)));
	const take = (j: number): Kept => {
		if (!kept[j]) return NONE;
		if (taken.has(j)) return copyOf(kept[j]);
		taken.add(j);
		return kept[j];
	};
	const back = new Set<Kept>();
	// First whoever goes on being the same, so that a copy is the one that takes a copy.
	const next: (Kept | null)[] = layers.map((l, i) => {
		if (l.length === 0) return NONE;
		const j = l === was[i] ? i : sameLayer(was[layerOf.get(l[0].id) ?? -1] ?? [], l) ? layerOf.get(l[0].id)! : -1;
		return j >= 0 ? take(j) : null;
	});
	layers.forEach((l, i) => {
		if (next[i]) return;
		const gone = past.find(k => !back.has(k) && sameLayer(k.shapes, l));
		if (gone) { back.add(gone); next[i] = { ...gone, key: '' }; return; }
		const original = was.findIndex(w => isCopy(l, w));
		if (original >= 0) { next[i] = take(original); return; }
		const from = [...new Set(l.map(s => layerOf.get(s.id)))].filter((j): j is number => j !== undefined);
		if (from.length === 1) next[i] = take(from[0]);
		else if (from.length) next[i] = together(from.map(j => ({ kept: kept[j], before: was[j], after: l.filter(s => layerOf.get(s.id) === j) })), frames[i]);
		else if (layers.length === was.length && was[i].length > 0) next[i] = take(i);
		else next[i] = NONE;
	});
	// The ones left over belong to layers that are gone: they wait for undo, with the shapes they were of.
	const left = past.filter(k => !back.has(k));
	kept.forEach((k, j) => {
		if (taken.has(j)) return;
		if (k.canvas?.width && was[j]?.length) left.unshift({ ...k, shapes: was[j] }); else release(k);
	});
	left.splice(PAST).forEach(release);
	past.splice(0, past.length, ...left);
	return layers.map((l, i) => {
		const mine = next[i]!;
		// Something is drawn there and nobody knows it: painted without waiting. Not the first stroke of an empty layer: that hand is drawing.
		const drawing = layers.length === was.length && was[i].length === 0 && l.length <= 2;
		return l.length > 0 && !mine.canvas && !drawing ? { ...mine, bare: true } : mine === NONE ? { ...NONE } : mine;
	});
}
