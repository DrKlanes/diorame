// The layer just chosen by touching the drawing lights up in the strip as it does there (viewport/LayerFlash.tsx). That touch has put
// the interface aside, and by the time it is back the light on the canvas is gone: this one waits, and then lasts as long.
import { useEffect, useState } from 'react';
import { useLayerFlash } from '../../../../hooks/useLayerFlash';
import { LAYER_FLASH_MS, type LayerFlash } from '../../../../utils/layerFlash';
import { onAway, steppedAside } from '../zones';

export function useStripLight(): LayerFlash | null {
	const flash = useLayerFlash(), [lit, setLit] = useState<LayerFlash | null>(null);
	useEffect(() => {
		if (!flash) return;
		if (!steppedAside()) { setLit(flash); return; }
		setLit(null);
		const off = onAway(away => { if (!away) { off(); setLit(flash); } });
	}, [flash]);
	useEffect(() => {
		if (!lit) return;
		const id = window.setTimeout(setLit, LAYER_FLASH_MS, null);
		return () => clearTimeout(id);
	}, [lit]);
	return lit;
}
