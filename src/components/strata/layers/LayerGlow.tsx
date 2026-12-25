import { T } from '../../../design-system/tokens';
import { useLayerFlash } from '../../../hooks/useLayerFlash';

interface LayerGlowProps {
	layer: number;
	radius: number | string;
	/** px */
	width: number;
	/** Where the list would cut off what sticks out. */
	inside?: boolean;
}

/** Over a layer's mark in the panel (a positioned box): lights it when the layer has just been chosen on the canvas. */
export function LayerGlow({ layer, radius, width, inside = false }: LayerGlowProps) {
	const flash = useLayerFlash();
	if (flash?.layer !== layer) return null;
	return (
		<span key={flash.id} aria-hidden className="di-layer-flash" style={{
			position: 'absolute',
			inset: 0,
			borderRadius: radius,
			boxShadow: `${inside ? 'inset ' : ''}0 0 0 ${width}px ${T.purple}`,
			pointerEvents: 'none',
		}} />
	);
}
