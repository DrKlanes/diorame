// The text of an outline, at two decimals: under a pixel, and small. Each step is written from the last point AS WRITTEN: cutting the
// steps themselves (what paper.js gives, trimmed) adds up, and at the end of a long stroke the line was some 4 px off its place.

/** In hundredths, so that nothing is lost in between. */
const cents = (n: number) => Math.round(n * 100);
const shown = (n: number) => String(n / 100);

function outline(path: paper.Path): string {
	const { segments, closed } = path;
	if (!segments.length) return '';
	let x = cents(segments[0].point.x), y = cents(segments[0].point.y), d = `M${shown(x)},${shown(y)}`;
	const step = (px: number, py: number) => `${shown(cents(px) - x)},${shown(cents(py) - y)}`;
	for (let i = 1; i < segments.length + (closed ? 1 : 0); i++) {
		const from = segments[i - 1], isLast = i === segments.length, to = segments[isLast ? 0 : i], { point } = to, nx = cents(point.x), ny = cents(point.y);
		if (!from.handleOut.isZero() || !to.handleIn.isZero()) {
			d += `c${step(from.point.x + from.handleOut.x, from.point.y + from.handleOut.y)} ${step(point.x + to.handleIn.x, point.y + to.handleIn.y)} ${step(point.x, point.y)}`;
		} else if (!isLast) d += nx === x ? `v${shown(ny - y)}` : ny === y ? `h${shown(nx - x)}` : `l${step(point.x, point.y)}`;
		x = nx;
		y = ny;
	}
	return closed ? `${d}z` : d;
}

export const pathD = (item: paper.PathItem): string => (item.children ? (item.children as paper.PathItem[]).map(pathD).join('') : outline(item as paper.Path));
