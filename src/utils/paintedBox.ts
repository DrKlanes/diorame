/**
 * The box (px, inclusive) of the painted pixels of an RGBA picture, or null when there is none. It searches from each
 * edge inwards and stops at the first painted pixel, so what a drawing costs is its margins, not its surface.
 */
export function paintedBox(data: ArrayLike<number>, w: number, h: number): { minX: number; minY: number; maxX: number; maxY: number } | null {
	const isPainted = (x: number, y: number): boolean => data[(y * w + x) * 4 + 3] > 0;
	const isRowPainted = (y: number): boolean => {
		for (let x = 0; x < w; x++) if (isPainted(x, y)) return true;
		return false;
	};
	let minY = 0, maxY = h - 1;
	while (minY < h && !isRowPainted(minY)) minY++;
	if (minY === h) return null;
	while (!isRowPainted(maxY)) maxY--;
	// Each row only looks further out than the rows before it.
	let minX = w, maxX = -1;
	for (let y = minY; y <= maxY; y++) {
		for (let x = 0; x < minX; x++) if (isPainted(x, y)) minX = x;
		for (let x = w - 1; x > maxX; x--) if (isPainted(x, y)) maxX = x;
	}
	return { minX, minY, maxX, maxY };
}
