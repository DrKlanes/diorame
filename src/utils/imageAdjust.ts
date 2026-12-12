// Opening the background panel of an imported picture (v3.30.2) from anywhere: the toast after an import, the layers
// panel. modals/ImageAdjustHost.tsx listens and loads the panel on demand (it is not in the app's main chunk).
export const IMAGE_ADJUST_EVENT = 'diorame:image-adjust';

export function openImageAdjust(shapeId: string): void {
	window.dispatchEvent(new CustomEvent(IMAGE_ADJUST_EVENT, { detail: shapeId }));
}
