import { useCallback, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { canOverwriteFiles, type ProjectFileHandle } from '../../../utils/projectFile';
import { diorAccept } from '../../../utils/appleTouch';
import { rememberOpenedFiles } from '../../../hooks/useGalleryOpen';
import { planPick } from './recentPick';

// The Files picker behind a recent with no handle (v3.27.10). Chromium desktop keeps its own single-file dialog (it links
// the handle, so «Guardar» overwrites): `pickSingle`. Anywhere else the picker takes several .dior, opens the one named
// like the card and remembers them all (rememberOpenedFiles). Each caller renders `<input {...inputProps} />` and opens
// through its own loader (`load`, which ends in useSaveLoad.handleLoadProject).

interface Deps {
	load: (file: File, handle?: ProjectFileHandle | null) => void;
	/** a file was chosen, before it loads (the gallery closes then) */
	onPicked: () => void;
	pickSingle: () => void;
}

export function useRecentPicker({ load, onPicked, pickSingle }: Deps) {
	const ref = useRef<HTMLInputElement>(null);
	const wanted = useRef('');

	// Called inside the card's click: the picker needs the gesture, nothing awaits before it.
	const pickRecent = useCallback((name: string) => {
		if (canOverwriteFiles()) { pickSingle(); return; }
		wanted.current = name;
		ref.current?.click();
	}, [pickSingle]);

	const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
		const plan = planPick(Array.from(e.target.files ?? []), wanted.current);
		e.target.value = '';
		if (!plan) return;
		rememberOpenedFiles(plan.remember);
		onPicked();
		load(plan.target, null);
	}, [load, onPicked]);

	const inputProps = { ref, type: 'file' as const, multiple: true, accept: diorAccept(), style: { display: 'none' }, onChange };
	return { pickRecent, inputProps };
}
