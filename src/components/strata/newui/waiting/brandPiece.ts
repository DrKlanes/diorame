// The piece of the brand: the owl of the logo, as it is, with its shadow, on a blot of paper (docs/pictogramas.md). There is one for the whole
// app. The wait puts it together with CSS, because there it floats (Waiting.tsx); printed on a table it does not move, and it is painted from
// the same two pictures. They are cut from the official logo, pixel by pixel, already in its green.
import owl from '../../../../assets/owl-wait.webp';
import shadow from '../../../../assets/owl-wait-shadow.webp';
import { swatchPath } from '../fan';

/** In units of its radius, around its centre: it fills a box of ROOM across. */
export const BLOT = swatchPath(4), ROOM = 2.1, PAPER = '#f7f5f0';
type Part = { src: string; x: number; y: number; w: number; h: number };
/** Where each picture goes, in hundredths of the side of the piece: one to the other, as in the logo. */
export const OWL: Part = { src: owl, x: 28.14, y: 15.46, w: 43.71, h: 57.71 }, SHADOW: Part = { src: shadow, x: 28.14, y: 76.75, w: 33.14, h: 7.86 };

/** Still, and on its blot always. At the size at which the logo is not made bigger nor smaller. Null if its pictures do not come. */
export async function paintPiece(picture: (url: string) => Promise<HTMLImageElement | null>): Promise<HTMLCanvasElement | null> {
	const parts = [SHADOW, OWL], pictures = await Promise.all(parts.map(p => picture(p.src)));
	if (!pictures.every(p => !!p)) return null;
	const c = document.createElement('canvas'), x = c.getContext('2d')!, side = c.width = c.height = Math.round(pictures[1].width / OWL.w * 100);
	x.setTransform(side / ROOM, 0, 0, side / ROOM, side / 2, side / 2);
	x.fillStyle = PAPER; x.fill(new Path2D(BLOT));
	x.resetTransform();
	parts.forEach((p, i) => x.drawImage(pictures[i], Math.round(p.x / 100 * side), Math.round(p.y / 100 * side)));
	return c;
}
