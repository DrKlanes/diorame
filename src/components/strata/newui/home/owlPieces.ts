// What the owl of the logo needs to float: its engine and its two pictures, asked for together, once somebody shows it.
import owlBody from '../../../../assets/owl-body.png';
import owlShadow from '../../../../assets/owl-shadow.png';

async function pictureOf(src: string): Promise<HTMLImageElement> {
	const picture = new Image();
	picture.src = src;
	await picture.decode();
	return picture;
}

/** Puts it on a canvas over a logo `width` px wide, and gives back how to stop it. */
export async function loadOwl(): Promise<(canvas: HTMLCanvasElement, width: number) => () => void> {
	const [{ floatOwl }, body, shadow] = await Promise.all([import('./owlFloat'), pictureOf(owlBody), pictureOf(owlShadow)]);
	return (canvas, width) => floatOwl(canvas, width, body, shadow);
}
