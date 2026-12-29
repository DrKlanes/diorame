// The outline of a picture inside a box: the video, the recents, the gallery and the ring of the open sheet. Its corners share the
// uneven measure of the pictograms, and its sides give in a little. In px; each size is worked out once (docs/pictogramas.md).
const CORNERS = [.8, 1.25, .95, 1.45], GIVES = .011;
const made = new Map<string, string>();
const f = (n: number) => +n.toFixed(2);
const p = (x: number, y: number) => `${f(x)} ${f(y)}`;

function draw(w: number, h: number, radius: number): string {
	const [a, b, c, d] = CORNERS.map(v => v * radius), m = Math.min(w, h) * GIVES, z = 1, W = w - z, H = h - z;
	return `M${p(z + a, z)}Q${p(w * .55, z + m * 1.3)} ${p(W - b, z)}Q${p(W, z)} ${p(W, z + b)}Q${p(W - m * .9, h * .45)} ${p(W, H - c)}Q${p(W, H)} ${p(W - c, H)}`
		+ `Q${p(w * .42, H - m * 1.1)} ${p(z + d, H)}Q${p(z, H)} ${p(z, H - d)}Q${p(z + m, h * .6)} ${p(z, z + a)}Q${p(z, z)} ${p(z + a, z)}Z`;
}

/** The `d` of a path, to cut a picture with and to draw its line. */
export function frame(w: number, h: number, radius: number): string {
	const key = `${w}|${h}|${radius}`;
	let d = made.get(key);
	if (!d) made.set(key, d = draw(w, h, radius));
	return d;
}

/** The largest size of a picture of this shape that fits in the room there is, whole. */
export function fit(shape: number, w: number, h: number): { w: number; h: number } {
	return shape > w / h ? { w, h: Math.round(w / shape) } : { w: Math.round(h * shape), h };
}
