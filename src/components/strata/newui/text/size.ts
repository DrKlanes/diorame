// The size of a text on its slider: from one to the next, the same proportion. In units of the drawing, as `fontSize`.
import { clamp } from '../springs';

export const SMALLEST = 18, LARGEST = 320, USUAL = 40;
const RANGE = Math.log(LARGEST / SMALLEST);

export const placeOf = (size: number) => clamp(Math.log(size / SMALLEST) / RANGE, 0, 1);
export const sizeAt = (place: number) => Math.round(SMALLEST * Math.exp(RANGE * clamp(place, 0, 1)));

/** The top of the bar: over the tools or, with the keyboard of the iPad out, right over the keyboard. `seen`: the part of the
 *  screen that is left (visualViewport). */
export function barTop(screen: number, seen: { top: number; height: number }, bar: number): number {
	const OVER_TOOLS = 128, GAP = 12;
	return Math.max(seen.top + 8, Math.min(screen - OVER_TOOLS, seen.top + seen.height - GAP) - bar);
}
