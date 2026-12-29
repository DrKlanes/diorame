// Where everything goes in the corner of the cameras, folded (0) and open (1): the size of the piece and its core are the palette's
// (fan.ts). Measured from the corner of a box of BOX px; an angle of 0 is along the bottom edge, and it grows upwards.
import { BOX, CORE } from '../fan';
import { mix } from '../springs';
import { CAMERAS, INNER } from './cameras';

/** Radius of each row, and of the disc of a camera. */
const ROWS = [[88, 130], [121, 174]], DISC = [11, 17];
/** From a disc to the straight edges of the piece. */
const MARGIN = [4.5, 6];
/** Focal length, distance and handheld. */
const STATIONS = [18, 45, 72].map(deg => deg * Math.PI / 180);
/** The radius of the viewfinder, that carries its level around. */
export const LENS = 20, LEVEL = 24;

type Spot = { x: number; y: number; scale: number; angle: number };
const at = (angle: number, r: number, scale: number): Spot => ({ x: BOX - Math.cos(angle) * r, y: BOX - Math.sin(angle) * r, scale, angle });

export function cameraSpot(i: number, e: number): Spot {
	const row = i < INNER ? 0 : 1, n = row ? CAMERAS.length - INNER : INNER, k = row ? i - INNER : i;
	const r = mix(ROWS[row][0], ROWS[row][1], e), disc = mix(DISC[0], DISC[1], e), first = Math.asin((disc + mix(MARGIN[0], MARGIN[1], e)) / r);
	return at(mix(first, Math.PI / 2 - first, k / (n - 1)), r, disc / DISC[1]);
}
export const stationSpot = (i: number, e: number): Spot => at(STATIONS[i], mix(50, 92, e), mix(.5, 1, e));
export const lensSpot = (e: number): Spot => at(Math.PI / 4, mix(28, 38, e) * Math.SQRT2, mix(.79, 1, e));

export type Part = { kind: 'lens' } | { kind: 'station' | 'camera'; at: number };

/** What is under a point of the box, or nearest to it: nobody has to hit an icon in its middle. Folded, the stations are not there. */
export function partAt(x: number, y: number, e: number): Part | null {
	const lens = lensSpot(e), far = (s: Spot) => Math.hypot(s.x - x, s.y - y);
	if (far(lens) < (LEVEL + 3) * lens.scale) return { kind: 'lens' };
	const isCore = Math.hypot(BOX - x, BOX - y) < mix(CORE[0], CORE[1], e);
	if (isCore && e < .5) return { kind: 'lens' };
	const spots = isCore ? STATIONS.map((_, i) => stationSpot(i, e)) : CAMERAS.map((_, i) => cameraSpot(i, e));
	const best = spots.reduce((b, s, i) => (far(s) < far(spots[b]) ? i : b), 0);
	return far(spots[best]) < 26 ? { kind: isCore ? 'station' : 'camera', at: best } : null;
}
