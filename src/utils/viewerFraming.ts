// The framing a drawing is looked at with in the diorama viewer, and how it goes from one screen to another: «Enviar al
// móvil» sends the one on the computer (v3.31.51). Pure: the engine (viewer/viewerEngine.ts) has its limits from here.
import type { TablePick } from './tablePick';

/** How a scene opens: a zoom (1 = it fills the screen), and the point of its ink (0–1 across its box) in the middle of the screen. */
export type ViewerOpening = { zoom: number; x: number; y: number };
/** A framing that can be read on another screen: with the shape of the one it was made on and of the ink's box, width ÷ height. */
export type SentFraming = ViewerOpening & { screen: number; ink: number };
/** How a drawing was being looked at when it was sent. `framing` null: as it opens. `table` (v3.32.2): what it takes to the table; absent from a sender before that. */
export type SentLook = { focalMm: number | null; framing: SentFraming | null; table?: TablePick | null };
/** A drawing nobody sent: its own lens and its own opening. */
export const OWN_LOOK: SentLook = { focalMm: null, framing: null };

export const VIEWER_MAX_ZOOM = 4;
/** Zoomed all the way out, the whole scene takes this share of the screen's tight side. */
export const ZOOM_OUT_AIR = 0.8;
/** How far the picture may leave an edge of the screen empty, as a share of the screen's short side. */
export const PAN_SLACK = 0.08;

/** Zoomed out, what of the drawing stays on screen when it is pushed to a side, as a share of the screen's short side. */
export const PAN_GRAB = 0.25;
/** The zoom under 1 at which the drawing is fully free to move; above it the limit opens gradually, with no jump. */
const FREE_UNDER = 0.8;

/**
 * How far the picture's middle may go from the screen's middle along one axis, in pixels. Filling the screen or closer:
 * what it has beyond the edge, plus the slack. Zoomed out (v3.31.70): anywhere on the screen, while a part of it stays
 * in sight to take hold of.
 */
export function panReach(inkPx: number, screenPx: number, shortSide: number, zoom: number): number {
	const tight = Math.max(0, inkPx - screenPx) / 2 + shortSide * PAN_SLACK;
	const free = (inkPx + screenPx) / 2 - Math.min(shortSide * PAN_GRAB, inkPx / 2);
	const open = Math.max(0, Math.min(1, (1 - zoom) / (1 - FREE_UNDER)));
	return tight + open * Math.max(0, free - tight);
}

/**
 * A framing made on one screen, on a screen of another shape: the same point in the middle, and as much of the drawing
 * in sight (the same area). That is the rule in the two framings of the example, chosen by eye on a phone and on a
 * tablet (constants/viewerScenes.ts): it gives one from the other to within 5 %; the same long side, 11 %, and the same
 * short side, 17 %. Inside the limits of the fingers.
 */
export function framingOn(f: SentFraming, screen: number): ViewerOpening {
	// Screen height and ink height are 1 here.
	const cover = (s: number) => Math.max(s / f.ink, 1);
	const seen = Math.sqrt(f.screen) / (cover(f.screen) * f.zoom);
	const min = Math.min(1, Math.min(screen / f.ink, 1) * ZOOM_OUT_AIR / cover(screen));
	const zoom = Math.max(min, Math.min(VIEWER_MAX_ZOOM, Math.sqrt(screen) / (cover(screen) * seen)));
	// How far the point in the middle can go from the ink's middle without showing past its edge. Only what the sender had
	// beyond an edge goes beyond it here: a framing that was full stays full.
	const free = (ink: number, side: number, fit: number) => Math.max(0, 1 - side / (ink * fit)) / 2;
	const within = (at: number, ink: number, from: number, side: number) => {
		const fit = cover(screen) * zoom, over = Math.max(0, Math.abs(at - 0.5) - free(ink, from, cover(f.screen) * f.zoom));
		let reach = free(ink, side, fit) + Math.min(over, Math.min(screen, 1) * PAN_SLACK / (ink * fit));
		// Zoomed out, the sender can have put it further than that (panReach): it stays there, as far as this screen allows.
		const there = ink * cover(f.screen) * f.zoom;
		if (Math.abs(at - 0.5) > free(ink, from, cover(f.screen) * f.zoom) + Math.min(f.screen, 1) * PAN_SLACK / there + 1e-3) {
			reach = Math.max(reach, Math.min(Math.abs(at - 0.5), panReach(ink * fit, side, Math.min(screen, 1), zoom) / (ink * fit)));
		}
		return Math.max(0.5 - reach, Math.min(0.5 + reach, at));
	};
	return { zoom, x: within(f.x, f.ink, f.screen, screen), y: within(f.y, 1, 1, 1) };
}

/** A framing that comes from another device, or null: what is not one is as if none had been sent. */
export function readFraming(raw: unknown): SentFraming | null {
	if (!raw || typeof raw !== 'object') return null;
	const { zoom, x, y, screen, ink } = raw as Record<string, unknown>;
	const size = (v: unknown): v is number => typeof v === 'number' && v >= 0.01 && v <= 100;
	const place = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= 100;
	return size(zoom) && size(screen) && size(ink) && place(x) && place(y) ? { zoom, x, y, screen, ink } : null;
}
