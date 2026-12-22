// The table (v3.32.0): a drawing in augmented reality, from the diorama viewer. What decides whether it is offered, and how
// this device does it. No DOM of its own and nothing heavy: the viewer asks before loading anything (components/strata/table/).

/** Shown to everybody (v3.32.1). At false, only an address with `mesa` offers it (`/?mesa`, `/?ver&mesa`): the way to take it back. */
export const TABLE_PUBLIC: boolean = true;

/** An address that asks for the table: the link of a code scanned to go to it. */
export const isTableLaunch = (search: string): boolean => new URLSearchParams(search).has('mesa');

/** `apple`: a USDZ in AR Quick Look. `android`: WebXR. */
export type TableWay = 'apple' | 'android';

/**
 * Whether AR Quick Look opens from here. Safari says so itself (`relList`). Chrome, Edge, Firefox, Google and DuckDuckGo answer
 * «no» on an iPad but open a USDZ in it on their own (bugs.webkit.org 239135; model-viewer lists the same five). Any other
 * app that shows a page inside (Instagram, and a Capacitor app) does not. An iPad says it is a Mac.
 */
export function opensQuickLook(nav: { userAgent: string; platform: string; maxTouchPoints: number }, saysSo: boolean): boolean {
	const apple = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
	return apple && (saysSo || /CriOS\/|EdgiOS\/|FxiOS\/|GSA\/|DuckDuckGo\//.test(nav.userAgent));
}

/** How this device puts a drawing on a table; null when it cannot (a computer, a phone without ARCore, a headset for now). */
export async function tableWay(): Promise<TableWay | null> {
	if (opensQuickLook(navigator, document.createElement('a').relList.supports?.('ar') ?? false)) return 'apple';
	if (!/Android/.test(navigator.userAgent) || /OculusBrowser|Quest/.test(navigator.userAgent)) return null;
	const xr = (navigator as { xr?: { isSessionSupported(mode: string): Promise<boolean> } }).xr;
	return (await xr?.isSessionSupported('immersive-ar').catch(() => false)) ? 'android' : null;
}

/**
 * The browser that could, on a device whose browser cannot (v3.32.5): a page opened inside Instagram, or Firefox on Android.
 * null where changing it would not help. Asked only when tableWay said no.
 */
export function betterBrowser(nav: { userAgent: string; platform: string; maxTouchPoints: number }): 'safari' | 'chrome' | null {
	if (/iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)) return 'safari';
	return /Android/.test(nav.userAgent) && /; wv\)|Instagram|FBA[NV]|Firefox|SamsungBrowser|EdgA|OPR\//.test(nav.userAgent) ? 'chrome' : null;
}
