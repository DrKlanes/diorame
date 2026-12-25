import { useSyncExternalStore } from 'react';
import { getLayerFlash, subscribeLayerFlash, type LayerFlash } from '../utils/layerFlash';

/** The layer that lights up now, or null (utils/layerFlash.ts). */
export const useLayerFlash = (): LayerFlash | null => useSyncExternalStore(subscribeLayerFlash, getLayerFlash, () => null);
