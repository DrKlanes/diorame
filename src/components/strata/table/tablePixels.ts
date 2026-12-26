// The canvases the table is made with: making one, giving it back, and the ink spread beyond its edge.
export const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
export const drop = (c: HTMLCanvasElement): void => { c.width = c.height = 0; };

/** The colour of a picture, opaque, its ink spread beyond its edge: under the drawing go smaller and smaller copies of itself,
 *  each made nearly solid. */
export function spreadOf(src: HTMLCanvasElement): HTMLCanvasElement {
	const W = src.width, H = src.height, color = canvasOf(W, H), c = color.getContext('2d')!;
	c.drawImage(src, 0, 0);
	c.globalCompositeOperation = 'destination-over';
	for (let i = 0; i < 5; i++) c.drawImage(i ? color : src, 0, 0);   // a fade keeps its own ink, only solid
	let prev = src;
	for (let f = 2; f <= 256 && Math.min(W, H) / f >= 1; f *= 2) {
		const small = canvasOf(Math.round(W / f), Math.round(H / f)), x = small.getContext('2d')!;
		x.imageSmoothingQuality = 'high';
		x.drawImage(prev, 0, 0, small.width, small.height);
		for (let i = 0; i < 3; i++) { const twin = canvasOf(small.width, small.height); twin.getContext('2d')!.drawImage(small, 0, 0); x.drawImage(twin, 0, 0); drop(twin); }
		c.drawImage(small, 0, 0, W, H);
		if (prev !== src) drop(prev);
		prev = small;
	}
	if (prev !== src) drop(prev);
	c.fillStyle = '#404040';
	c.fillRect(0, 0, W, H);
	return color;
}
