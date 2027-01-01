// The two pictures the table brings from the network: the viewer's grunge texture and the stamp. Without them (no network) the
// drawing goes to the table all the same, without that effect or that stamp.
import { drop } from './bakeTable';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import type { Weather } from './tableTextures';

/** Not decode(): in a tab that is not in front it can wait for good, and the drawing with it. */
function picture(url: string): Promise<HTMLImageElement | null> {
	return new Promise(ok => {
		const img = new Image();
		img.onload = () => ok(img); img.onerror = () => ok(null);
		window.setTimeout(() => ok(null), 8000);
		img.src = url;
	});
}

/** The grunge at the size a layer needs. The caller frees its canvas (`drop`). */
export async function grungeWeather(level: number): Promise<Weather> {
	const img = await picture('/viewer/grunge.webp');
	if (!img) return null;
	const c = document.createElement('canvas');
	c.width = 2048; c.height = Math.round(img.naturalHeight * 2048 / img.naturalWidth);
	c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
	return { picture: c, level };
}
/** What is stamped. In the new interface, the piece of the brand, the one of the waits: painted here, and who asks for it frees it. */
export type Stamp = HTMLImageElement | HTMLCanvasElement | null;
export const stampPicture = async (): Promise<Stamp> => (NEW_INTERFACE ? (await import('../newui/waiting/brandPiece')).paintPiece(picture) : picture('/viewer/table-stamp.webp'));
export const freeStamp = (s: Stamp) => { if (s instanceof HTMLCanvasElement) drop(s); };
