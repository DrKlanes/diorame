import type { DrawFormat } from '../types/strataTypes';
import { aspectOf, MAX_COORD, MAX_SIDE, MIN_SIDE, type Rect } from './formatFrame';

// Formato handles (v3.29.0): the pure geometry of resizing the DRAW frame with its handles. Everything here is in the
// frame's plane (layer 0's, formatFrame.ts); the caller turns a screen drag into a delta of that plane.
//   · Corners: the opposite corner stays put.
//   · Sides: the opposite side stays put; with the ratio kept, the other dimension follows, centred on the frame.
//   · «move»: the whole frame, same size.
//   · From the centre (v3.29.1, Shift or Alt held): the centre stays put and the opposite side mirrors the drag.
// With the ratio kept a preset frame stays its type (A, 16:9…); a free resize turns it into «custom».

export type FrameHandle = 'tl' | 't' | 'tr' | 'r' | 'br' | 'b' | 'bl' | 'l' | 'move';

export const FRAME_HANDLES: readonly FrameHandle[] = ['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l', 'move'] as const;

const clampSide = (v: number) => Math.max(MIN_SIDE, Math.min(MAX_SIDE, v));
const clampCoord = (v: number) => Math.max(-MAX_COORD, Math.min(MAX_COORD, v));

/** Where a handle sits on the rectangle, as fractions of its width and height (0 = left/top, 1 = right/bottom). */
export function handleAnchor(handle: FrameHandle): { fx: number; fy: number } {
	const fx = handle === 'tl' || handle === 'l' || handle === 'bl' ? 0 : handle === 'tr' || handle === 'r' || handle === 'br' ? 1 : 0.5;
	const fy = handle === 'tl' || handle === 't' || handle === 'tr' ? 0 : handle === 'bl' || handle === 'b' || handle === 'br' ? 1 : 0.5;
	return { fx, fy };
}

/**
 * The rectangle after dragging `handle` by (dx, dy) from `start`. `aspect` (w / h) is kept when `lock` is on.
 * The frame never flips: a handle dragged past the opposite side stops at the minimum size. With `fromCenter`
 * the centre stays put and both opposite sides move (the size changes twice the drag).
 */
export function resizeRect(start: Rect, handle: FrameHandle, dx: number, dy: number, lock: boolean, aspect: number, fromCenter = false): Rect {
	if (handle === 'move') {
		return { x: clampCoord(start.x + dx), y: clampCoord(start.y + dy), w: start.w, h: start.h };
	}
	const { fx, fy } = handleAnchor(handle);
	const movesX = fx !== 0.5, movesY = fy !== 0.5;
	// Free candidates: the dragged sides move, the opposite ones stay (or mirror the drag, from the centre).
	const g = fromCenter ? 2 : 1;
	let w = movesX ? clampSide(start.w + g * (fx === 1 ? dx : -dx)) : start.w;
	let h = movesY ? clampSide(start.h + g * (fy === 1 ? dy : -dy)) : start.h;
	if (lock) {
		if (movesX && movesY) {
			// Corner: the axis that changed the most (growing or shrinking) leads, the other follows. (v3.29.0 took the
			// larger ratio, so a corner dragged inward along one axis only did not shrink the frame.)
			const kw = w / start.w, kh = h / start.h;
			const k = Math.abs(kw - 1) >= Math.abs(kh - 1) ? kw : kh;
			w = start.w * k; h = start.h * k;
		} else if (movesX) {
			h = w / aspect;
		} else {
			w = h * aspect;
		}
		// Respect the bounds without breaking the ratio.
		const lo = Math.max(MIN_SIDE / w, MIN_SIDE / h, 1), hi = Math.min(MAX_SIDE / w, MAX_SIDE / h, 1);
		const k = lo > 1 ? lo : hi;
		w *= k; h *= k;
	}
	// The fixed side (or, for a dimension that only follows, and always from the centre, the centre) stays put.
	const x = movesX && !fromCenter ? (fx === 1 ? start.x : start.x + start.w - w) : start.x + (start.w - w) / 2;
	const y = movesY && !fromCenter ? (fy === 1 ? start.y : start.y + start.h - h) : start.y + (start.h - h) / 2;
	return { x: clampCoord(x), y: clampCoord(y), w, h };
}

/** The frame after a handle drag. With the ratio kept it keeps its type; a free resize makes it «custom». */
export function resizeFormat(start: DrawFormat, handle: FrameHandle, dx: number, dy: number, lock: boolean, fromCenter = false): DrawFormat {
	const rect = resizeRect(start.rect, handle, dx, dy, lock, aspectOf(start), fromCenter);
	if (handle === 'move' || lock) {
		// A preset keeps its exact aspect (h is re-derived from w on load anyway, sanitizeFormat).
		return { type: start.type, orientation: start.orientation, rect };
	}
	return { type: 'custom', orientation: rect.h > rect.w ? 'portrait' : 'landscape', rect };
}

export const sameFormat = (a: DrawFormat | null, b: DrawFormat | null): boolean =>
	a === b || (!!a && !!b && a.type === b.type && a.orientation === b.orientation
		&& a.rect.x === b.rect.x && a.rect.y === b.rect.y && a.rect.w === b.rect.w && a.rect.h === b.rect.h);
