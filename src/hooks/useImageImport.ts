import { useCallback, useEffect } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { useTranslation } from '../i18n/useTranslation';
import { closeHelp } from '../utils/heldDrawing';
import { pruneDecodedImages } from '../utils/imageAssets';
import { importPieces } from '../utils/importLazy';
import { withPiece } from '../utils/lazyPiece';

/** Pictures, PSDs and SVGs into the open drawing (utils/importPictures.ts), from a drop on the window, the layers panel's button or the menu of the new interface. */
export function useImageImport(): (files: readonly File[]) => void {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();
	return useCallback(files => {
		closeHelp(); // they are for the drawing, not for what the help is trying
		withPiece(importPieces, t, () => { void importPieces.now()!.importPictures({ dispatch, getState, t }, files); });
	}, [dispatch, getState, t]);
}

/** Lets go of the decoded pixels of pictures no longer in the project (a new or loaded drawing). Mounted once (App). */
export function useImageAssetsPrune() {
	const { state } = useStrata();
	useEffect(() => { pruneDecodedImages(state.images); }, [state.images]);
}
