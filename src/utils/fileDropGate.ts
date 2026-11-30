// Whether a file dropped on the window may open (App.tsx, useFileDrop). Never during an export; otherwise only when the
// dialogs open are the ones a drop replaces: the welcome, and (v3.27.0) the gallery — which hides the welcome under it,
// so the two never count together. Any other dialog («Cambios sin guardar», a save question…) blocks it.
export function dropAllowed({ exporting, openModals, welcomeOpen, galleryOpen }: {
	exporting: boolean;
	/** dialogs on screen (`[aria-modal="true"]`) */
	openModals: number;
	welcomeOpen: boolean;
	galleryOpen: boolean;
}): boolean {
	if (exporting) return false;
	const replaceable = galleryOpen ? 1 : welcomeOpen ? 1 : 0;
	return openModals <= replaceable;
}
