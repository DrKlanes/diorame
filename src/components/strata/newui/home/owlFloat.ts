// The owl of the logo, floating: it rises and falls slowly, the cloth follows late and ripples, and the shadow loses dots as
// the owl goes up. No React, no WebGL, no Math.random.
//
// The grain is not drawn again on every frame: it is the one of the still logo, stuck to the cloth, and the cloth is what
// moves (that is why it does not boil). The grain of the shadow is stuck to the paper.
//
// Lengths are in units of the logo, 584.12 wide. The images are 624 px for that width:
// - owl-body.png, grey: how much ink there is at each point of the owl.
// - owl-shadow.png: red, how dark the shadow is; green, the threshold of the grain at that point.

export const LOGO_W = 584.12;
const IMAGE_SCALE = 624 / LOGO_W;
/** What the canvas covers: the owl, with room to move. The name starts at 198. */
const BOX = { x0: -14, y0: -12, x1: 192, y1: 285.22 };
const INK = [35, 59, 61];

const LOOP = 12; // s: two rises and falls, three ripples of the cloth, no seam
const FLOAT = 6; // s, up and down
const HEIGHT = 5.6; // up and down from its place
const LATE = 0.6; // s the hem takes to follow
const FLARE = 0.05; // opens as it falls, gathers as it rises
const RIPPLE = 3.6;
const AXIS = 104; // x of the body
const WAKE = 1.6; // s to go from still to full movement
const FRAME_MS = 1000 / 30;
const TAU = Math.PI * 2;

/** Row of the logo where the owl ends and the image of the shadow starts. */
const SHADOW_TOP = 246;
const SHADOW = { x: 68.15, y: 267.26 };
/** Side of the grid on which the movement is worked out; between its points, it is interpolated. */
const CELL = 6;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 1 at the top, -1 at the bottom. It lingers a little at the top. */
const height = (t: number) => { const f = TAU * t / FLOAT; return Math.sin(f + 0.2 * Math.cos(f)); };
/** 1 while it falls, -1 while it rises. */
const falling = (t: number) => { const f = TAU * t / FLOAT; return -Math.cos(f + 0.2 * Math.cos(f)); };
/** 0 on the face, which never bends; 1 at the hem. */
const cloth = (x: number, y: number) => {
	const s = clamp01((y - (x - AXIS) * 0.1 - 112) / 124);
	return s * s * (3 - 2 * s) * (0.55 + 0.45 * s);
};

/** How far the point (x, y) of the still owl is from its place at second t. */
function shift(x: number, y: number, t: number, amount: number, out: [number, number]): void {
	const w = cloth(x, y);
	const late = t - LATE * w;
	const a = TAU * 3 * t / LOOP - x * 0.043 - y * 0.012;
	const b = TAU * 5 * t / LOOP + x * 0.071;
	out[0] = amount * w * ((x - AXIS) * FLARE * falling(late) + RIPPLE * Math.sin(a) + 0.8 * w * Math.sin(b));
	out[1] = amount * (-HEIGHT * height(late) + w * (RIPPLE * 0.72 * Math.sin(a + 1.9) + 0.7 * w * Math.cos(b)));
}

function pixelsOf(image: HTMLImageElement, scale: number): ImageData {
	const c = document.createElement('canvas');
	c.width = Math.round(image.naturalWidth * scale);
	c.height = Math.round(image.naturalHeight * scale);
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.imageSmoothingQuality = 'high';
	g.drawImage(image, 0, 0, c.width, c.height);
	return g.getImageData(0, 0, c.width, c.height);
}

/** Everything that depends on the size on screen: made once, and again only if the density of the screen changes. */
function makePainter(canvas: HTMLCanvasElement, logoWidth: number, dpr: number, body: HTMLImageElement, shadow: HTMLImageElement) {
	const unit = logoWidth / LOGO_W;
	const W = Math.round((BOX.x1 - BOX.x0) * unit * dpr);
	const H = Math.round((BOX.y1 - BOX.y0) * unit * dpr);
	canvas.width = W;
	canvas.height = H;
	canvas.style.width = `${W / dpr}px`;
	canvas.style.height = `${H / dpr}px`;
	canvas.style.left = `${BOX.x0 * unit}px`;
	canvas.style.top = `${BOX.y0 * unit}px`;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	const s = W / (BOX.x1 - BOX.x0); // device px per unit

	// The body, at no more than twice the size of the screen: enough for four samples per pixel.
	const src = pixelsOf(body, Math.min(1, 2 * s / IMAGE_SCALE));
	const sw = src.width, sh = src.height;
	const k = sw / (body.naturalWidth / IMAGE_SCALE);
	const ink = new Uint8Array(sw * sh);
	for (let i = 0; i < ink.length; i++) ink[i] = src.data[i * 4];

	const shade = pixelsOf(shadow, 1);
	const zw = shade.width, zh = shade.height;
	const dark = new Float32Array(zw * zh), grain = new Float32Array(zw * zh);
	for (let i = 0; i < dark.length; i++) { dark[i] = shade.data[i * 4] / 255; grain[i] = shade.data[i * 4 + 1] / 255; }

	const frame = ctx.createImageData(W, H);
	const out = frame.data;
	for (let i = 0; i < W * H; i++) { out[i * 4] = INK[0]; out[i * 4 + 1] = INK[1]; out[i * 4 + 2] = INK[2]; }

	const gw = Math.ceil((BOX.x1 - BOX.x0) / CELL) + 2;
	const gh = Math.ceil((SHADOW_TOP + 3 - BOX.y0) / CELL) + 2;
	const gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh);
	const bodyRows = Math.min(H, Math.floor((SHADOW_TOP + 3 - BOX.y0) * s));
	const tap = k / s / 4;
	const n = Math.max(1, Math.round(IMAGE_SCALE / s)); // samples per side in the shadow
	const top = Math.round(SHADOW_TOP * IMAGE_SCALE);
	const cx = SHADOW.x * IMAGE_SCALE, cy = SHADOW.y * IMAGE_SCALE - top;
	const move: [number, number] = [0, 0];

	const inkAt = (x: number, y: number): number => {
		x -= 0.5; y -= 0.5;
		const xi = Math.floor(x), yi = Math.floor(y);
		if (xi < -1 || yi < -1 || xi >= sw - 1 || yi >= sh - 1) return 0;
		const fx = x - xi, fy = y - yi;
		const at = (i: number, j: number) => (i < 0 || j < 0 ? 0 : ink[j * sw + i]);
		const a = at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx;
		const b = at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx;
		return a * (1 - fy) + b * fy;
	};

	const paintBody = (t: number, amount: number) => {
		// For each point of the grid, which point of the still owl has ended up there.
		for (let j = 0, i = 0; j < gh; j++) for (let c = 0; c < gw; c++, i++) {
			const px = BOX.x0 + c * CELL, py = BOX.y0 + j * CELL;
			let qx = px, qy = py;
			for (let r = 0; r < 4; r++) { shift(qx, qy, t, amount, move); qx = px - move[0]; qy = py - move[1]; }
			gx[i] = qx * k;
			gy[i] = qy * k;
		}
		for (let y = 0; y < bodyRows; y++) {
			const v = (y + 0.5) / s / CELL, vj = Math.floor(v), vf = v - vj;
			for (let x = 0; x < W; x++) {
				const u = (x + 0.5) / s / CELL, ui = Math.floor(u), uf = u - ui, i = vj * gw + ui;
				const a = (1 - uf) * (1 - vf), b = uf * (1 - vf), c = (1 - uf) * vf, d = uf * vf;
				const X = gx[i] * a + gx[i + 1] * b + gx[i + gw] * c + gx[i + gw + 1] * d;
				const Y = gy[i] * a + gy[i + 1] * b + gy[i + gw] * c + gy[i + gw + 1] * d;
				out[(y * W + x) * 4 + 3] = (inkAt(X - tap, Y - tap) + inkAt(X + tap, Y - tap) + inkAt(X - tap, Y + tap) + inkAt(X + tap, Y + tap)) / 4;
			}
		}
	};

	const paintShadow = (t: number, amount: number) => {
		const up = amount * (1 + height(t - 0.08)) / 2;
		const strength = 1 - 0.52 * up, spread = 1 + 0.07 * up;
		for (let y = bodyRows; y < H; y++) for (let x = 0; x < W; x++) {
			let sum = 0;
			for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
				const X = Math.floor(((x + (i + 0.5) / n) / s + BOX.x0) * IMAGE_SCALE);
				const Y = Math.floor(((y + (j + 0.5) / n) / s + BOX.y0) * IMAGE_SCALE - top);
				if (X < 0 || Y < 0 || X >= zw || Y >= zh) continue;
				const ax = cx + (X - cx) / spread, ay = cy + (Y - cy) / spread, xi = Math.floor(ax), yi = Math.floor(ay);
				if (xi < 0 || yi < 0 || xi >= zw - 1 || yi >= zh - 1) continue;
				const fx = ax - xi, fy = ay - yi, m = yi * zw + xi;
				const a = strength * ((dark[m] * (1 - fx) + dark[m + 1] * fx) * (1 - fy) + (dark[m + zw] * (1 - fx) + dark[m + zw + 1] * fx) * fy);
				if (a < 0.004) continue;
				// A dot shows where the shadow is darker than its threshold; the centre fills in and the edge thins out.
				sum += clamp01((a - grain[Y * zw + X]) * 5 + 0.5 + clamp01((a - 0.88) / 0.105) * 0.5) * Math.min(1, a / 0.05);
			}
			out[(y * W + x) * 4 + 3] = 255 * sum / (n * n);
		}
	};

	return (t: number, amount: number) => {
		paintBody(t, amount);
		paintShadow(t, amount);
		ctx.putImageData(frame, 0, 0);
	};
}

const density = () => Math.min(2, window.devicePixelRatio || 1);

/** Starts the owl on a canvas placed (position: absolute) over a logo `logoWidth` px wide. The first frame, painted before
 *  this returns, is the still logo; from there it wakes up little by little. Returns how to stop it. */
export function floatOwl(canvas: HTMLCanvasElement, logoWidth: number, body: HTMLImageElement, shadow: HTMLImageElement): () => void {
	let dpr = density();
	let paint = makePainter(canvas, logoWidth, dpr, body, shadow);
	let raf = 0, last = 0, clock = 0;
	paint(0, 0);
	const tick = (now: number) => {
		raf = requestAnimationFrame(tick);
		const step = now - last;
		if (step < FRAME_MS - 4) return;
		last = now;
		// Its own clock: after a hidden tab or a long pause it goes on from where it was.
		clock += Math.min(step, 100) / 1000;
		if (density() !== dpr) { dpr = density(); paint = makePainter(canvas, logoWidth, dpr, body, shadow); }
		const w = clamp01(clock / WAKE);
		paint(clock % LOOP, w * w * (3 - 2 * w));
	};
	const play = () => {
		cancelAnimationFrame(raf);
		if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
	};
	document.addEventListener('visibilitychange', play);
	play();
	return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', play); };
}
