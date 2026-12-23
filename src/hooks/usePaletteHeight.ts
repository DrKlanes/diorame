import { useLayoutEffect, useState } from 'react';

const FLAT_HEIGHT = 164;        // before it is measured: the palette in flat mode

/** The height of DRAW's colour palette, which grows with the gradient controls: what docks beside the layer pill keeps clear of it as it is now. */
export function usePaletteHeight(active: boolean): number {
	const [height, setHeight] = useState(FLAT_HEIGHT);
	useLayoutEffect(() => {
		const el = active ? document.querySelector<HTMLElement>('[data-color-palette]') : null;
		if (!el) return;
		const read = () => setHeight(el.offsetHeight);
		read();
		const observer = new ResizeObserver(read);
		observer.observe(el);
		return () => observer.disconnect();
	}, [active]);
	return height;
}
