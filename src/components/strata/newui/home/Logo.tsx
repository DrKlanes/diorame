// The logo of the welcome. It is a still picture, and stays one if anything of the rest does not arrive; once the engine and its two
// pictures are here (owlFloat.ts), the owl of the picture gives way to one that floats, in the same turn: never two, never none.
import { useEffect, useRef } from 'react';
import owlBody from '../../../../assets/owl-body.png';
import owlShadow from '../../../../assets/owl-shadow.png';
import logo from '../../../../assets/diorame-inicio.png';
import { useReducedMotion } from '../../../../hooks/useReducedMotion';
import { useTranslation } from '../../../../i18n';

/** Where the owl ends and the name begins, of the width of the picture. */
const NAME_ONLY = 'inset(0 0 0 32%)';

async function pictureOf(src: string): Promise<HTMLImageElement> {
	const picture = new Image();
	picture.src = src;
	await picture.decode();
	return picture;
}

/** Safari has no idle callback. Returns how to call it off. */
function whenIdle(act: () => void): () => void {
	if (window.requestIdleCallback) { const id = window.requestIdleCallback(act, { timeout: 1000 }); return () => window.cancelIdleCallback(id); }
	const id = window.setTimeout(act, 200);
	return () => window.clearTimeout(id);
}

export function Logo({ dark }: { dark: boolean }) {
	const { t } = useTranslation();
	const still = useReducedMotion();
	const picture = useRef<HTMLImageElement>(null);

	// Once the browser has nothing better to do: opening the welcome does not wait for it. `dark` changes its size: it is put together again.
	useEffect(() => {
		if (still) return;
		let stop: (() => void) | null = null, gone = false;
		const load = () => Promise.all([import('./owlFloat'), pictureOf(owlBody), pictureOf(owlShadow)]).then(([{ floatOwl }, body, shadow]) => {
			const name = picture.current;
			if (gone || !name) return;
			const canvas = document.createElement('canvas');
			canvas.setAttribute('aria-hidden', 'true');
			const rest = floatOwl(canvas, name.clientWidth, body, shadow);
			name.after(canvas);
			name.style.clipPath = NAME_ONLY;
			stop = () => { rest(); canvas.remove(); name.style.clipPath = ''; };
		}).catch(() => { /* The still logo is already there */ });
		const cancel = whenIdle(() => void load());
		return () => { gone = true; cancel(); stop?.(); };
	}, [still, dark]);

	return <div className="nu-home-logo"><span><img ref={picture} src={logo} width={624} height={305} alt={t('modal.welcome.logoAlt')} /></span></div>;
}
