// While the thickness of a layer is pulled, every stroke of Ink is made again on each step, and most of the work is its centre line, which
// hangs from the thickness only through the step between its points: under 7.5 of thickness, where there are the most of them, it is always
// the same one. It is kept from step to step, and let go with the gesture. Only for points that nobody changes in place.
let kept = new WeakMap<object, { key: string; made: unknown }>();

/** What `make` gives for these points, or what it gave the last time if it was for the same `key`. It is not to be changed in place. */
export function keptFor<T>(points: object, key: string, make: () => T): T {
	let k = kept.get(points);
	if (k?.key !== key) kept.set(points, k = { key, made: make() });
	return k.made as T;
}

export const forgetLines = (): void => { kept = new WeakMap(); };
