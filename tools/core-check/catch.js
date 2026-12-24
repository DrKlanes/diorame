// Catches what the app exports, in the page: nothing is downloaded. Every frame handed to the video encoder and every
// large read of a GIF or a PNG sequence is hashed where the export hands it over; files are hashed byte by byte.
(() => {
	const X = window.__caught = { files: 0, frames: [], reads: false };
	const real = URL.createObjectURL;
	URL.createObjectURL = o => {
		if (o instanceof Blob && !/javascript|css/.test(o.type)) { X.files++; X.last = o; }
		return real(o);
	};
	HTMLAnchorElement.prototype.click = function () {};
	CanvasRenderingContext2D.prototype.getImageData = function (...a) {
		const r = window.__core.read.apply(this, a);
		if (X.reads && a[2] * a[3] > 200_000) X.frames.push(window.__core.sum(r.data));
		return r;
	};
	const Real = window.VideoFrame;
	if (Real) {
		let side = null;
		window.VideoFrame = function (src, init) {
			if (src instanceof HTMLCanvasElement) {
				side ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
				if (side.canvas.width !== src.width || side.canvas.height !== src.height) { side.canvas.width = src.width; side.canvas.height = src.height; }
				side.globalCompositeOperation = 'copy';
				side.drawImage(src, 0, 0);
				X.frames.push(window.__core.sum(window.__core.read.call(side, 0, 0, src.width, src.height).data));
			}
			return new Real(src, init);
		};
		window.VideoFrame.prototype = Real.prototype;
	}
	X.bytes = async () => {
		const b = new Uint8Array(await X.last.arrayBuffer()), padded = new Uint8Array((b.length + 3) & ~3);
		padded.set(b);
		return `${X.last.type} ${b.length} bytes ${window.__core.sum(padded)}`;
	};
	X.text = async () => X.last.text();
})();
