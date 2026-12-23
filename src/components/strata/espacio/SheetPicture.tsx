import { useLayoutEffect, useRef } from 'react';

/** A layer's picture (hooks/useLayerThumbs.ts) on its sheet: in «Espacio» and in the frame list. */
export function SheetPicture({ source, w, h }: { source: HTMLCanvasElement; w: number; h: number }) {
	const ref = useRef<HTMLCanvasElement>(null);
	// Before the paint: a sheet that takes another's picture (layers changing places) never shows the old one.
	useLayoutEffect(() => {
		const canvas = ref.current;
		if (!canvas || source.width === 0) return;
		canvas.width = source.width; canvas.height = source.height;
		canvas.getContext('2d')?.drawImage(source, 0, 0);
	}, [source]);
	return <canvas ref={ref} style={{ width: w, height: h, display: 'block', pointerEvents: 'none' }} />;
}
