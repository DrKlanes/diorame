// The videos of the welcome (public/welcome-videos): each fills the column it has, cut and never stretched, and what matters in it
// stays inside. Known before they arrive, so that nothing moves when they do.
type Welcome = {
	/** Width over height. */
	shape: number;
	/** What is kept when there is more than fits, as an `object-position`: 0 is the left or the top. */
	at: number;
	/** The least of it that has to be seen, for no words to be cut that the video itself does not cut. */
	least?: number;
};

/** Looked at from the first frame to the last: a new video needs its own line. */
export const VIDEOS: readonly Welcome[] = [
	{ shape: 4 / 5, at: .15 },
	{ shape: 4 / 3, at: .62 },
	{ shape: 4 / 3, at: .5 },
	{ shape: 1, at: .1 },
	{ shape: 16 / 9, at: .43 },
	// Its line of text goes from side to side.
	{ shape: 4 / 3, at: .73, least: .8 },
	{ shape: 4 / 3, at: .15 },
	{ shape: 4 / 5, at: 0 },
	{ shape: 4 / 5, at: .2 },
];
/** Two thirds of it, at the least. */
const LEAST = .666;
/** Between these, the two columns share the box: past them, the words beside it would not fit. */
const NARROW = 304, WIDE = 372;

/** The width that cuts the least of a video at this height. */
export const widthOf = (n: number, h: number): number => Math.round(Math.min(WIDE, Math.max(NARROW, VIDEOS[n].shape * h)));

/** How much of a video is seen, from 0 to 1. */
export function seenOf(n: number, h: number): number {
	const room = widthOf(n, h) / h, { shape } = VIDEOS[n];
	return Math.min(room / shape, shape / room);
}

export const focusOf = (n: number): string => { const { shape, at } = VIDEOS[n], v = `${at * 100}%`; return shape > 1.2 ? `${v} 50%` : `50% ${v}`; };

/** One by chance, of those that fit in this height. */
export function pickVideo(h: number, chance: () => number = Math.random): number {
	const fits = VIDEOS.map((_, n) => n).filter(n => seenOf(n, h) >= (VIDEOS[n].least ?? LEAST));
	const from = fits.length ? fits : VIDEOS.map((_, n) => n);
	return from[Math.floor(chance() * from.length)];
}
