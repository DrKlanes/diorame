import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import paperTexture from '../assets/texture-paper.webp';
import { generateRisoGrain } from '../components/strata/canvas/postProcessing';
import type { AppState } from '../types/strataTypes';
import { useGrungeTexture } from './useGrungeTexture';

export type CanvasTextures = {
	paperImgRef: MutableRefObject<HTMLImageElement | null>;
	risoGrainRef: MutableRefObject<HTMLCanvasElement | null>;
	grungeImgRef: MutableRefObject<HTMLImageElement | null>;
};

/** The textures the live canvas paints with: the paper, the Riso grain (the size of the container) and Grunge, on demand. */
export function useCanvasTextures(containerRef: RefObject<HTMLDivElement>, state: AppState): CanvasTextures & { grungeMissedByExport: () => void } {
	const paperImgRef = useRef<HTMLImageElement | null>(null);
	const risoGrainRef = useRef<HTMLCanvasElement | null>(null);
	const grungeImgRef = useRef<HTMLImageElement | null>(null);

	useEffect(() => {
		const img = new Image();
		img.src = paperTexture;
		img.onload = () => { paperImgRef.current = img; };
	}, []);

	useEffect(() => {
		const generate = () => {
			const w = containerRef.current?.clientWidth || window.innerWidth;
			const h = containerRef.current?.clientHeight || window.innerHeight;
			if (w > 0 && h > 0) risoGrainRef.current = generateRisoGrain(w, h);
		};
		generate();
		const observer = new ResizeObserver(generate);
		if (containerRef.current) observer.observe(containerRef.current);
		return () => observer.disconnect();
	}, [containerRef]);

	const grungeMissedByExport = useGrungeTexture(state, grungeImgRef);

	return { paperImgRef, risoGrainRef, grungeImgRef, grungeMissedByExport };
}
