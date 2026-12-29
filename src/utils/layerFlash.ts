// The layer just chosen on the canvas (canvas/layerTap.ts) lights up for a moment, there and in the layer panel. Outside the
// app's state: it is neither the drawing nor where the user is, and only what lights up is painted again.

export type LayerFlash = {
	layer: number;
	/** Another one every time, also for the same layer. */
	id: number;
	/** False when the layer is already moving under the hand: only the panel lights up. */
	onCanvas: boolean;
};

/** How long it lasts (ms). The same as `di-layer-flash` in styles/globals.css. */
export const LAYER_FLASH_MS = 700;

let current: LayerFlash | null = null;
let count = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const set = (next: LayerFlash | null) => { current = next; listeners.forEach(tell => tell()); };

export const getLayerFlash = () => current;
export function subscribeLayerFlash(tell: () => void): () => void {
	listeners.add(tell);
	return () => { listeners.delete(tell); };
}

export function flashLayer(layer: number, onCanvas = true): void {
	clearTimeout(timer);
	timer = setTimeout(endLayerFlash, LAYER_FLASH_MS);
	set({ layer, id: ++count, onCanvas });
}

/** Its time is over, or something else begins: what was lit is not in the way of it. */
export function endLayerFlash(): void {
	clearTimeout(timer);
	if (current) set(null);
}
