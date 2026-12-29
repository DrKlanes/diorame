import { useEffect, useRef, useState } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { UNTITLED_PROJECT_SENTINEL } from '../constants/project';
import { useTranslation } from '../i18n';

/** The name of the drawing in a field: when it is written, and what counts as none. For today's bar (topbar/ProjectNameButton.tsx)
 *  and the new one (newui/bar/FileBar.tsx). */
export function useProjectNameField() {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const filename = state.projectName;
	const displayedName = filename === UNTITLED_PROJECT_SENTINEL
		? t('topbar.file.untitledProject')
		: filename;
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState(filename);
	const inputRef = useRef<HTMLInputElement>(null);

	// One commit per editing session, whichever route gets there first: pointerdown
	// outside, blur or Enter can all fire for a single interaction, and without this
	// the later ones re-dispatch a name that is already set.
	const committedRef = useRef(false);

	const commitFilename = () => {
		if (committedRef.current) return;
		committedRef.current = true;
		setEditing(false);
		const trimmed = draft.trim();
		// An empty field and the default label itself both mean "no name given". The
		// label has to collapse back to the sentinel because the draft is SEEDED with
		// it: opening the pill and touching elsewhere without typing would otherwise
		// store "Proyecto sin título" verbatim, binding the .dior to the UI language —
		// the one thing constants/project.ts says must never happen. Looks identical on
		// screen, so it went unnoticed; measured in the saved payload.
		const next = (trimmed === '' || trimmed === t('topbar.file.untitledProject'))
			? UNTITLED_PROJECT_SENTINEL
			: trimmed;
		if (next !== filename) {
			dispatch({ type: 'SET_PROJECT_NAME', payload: next });
		}
	};

	// Committing on blur alone is not enough: every action button
	// preventDefaults its mousedown so it never takes the focus — which also means the
	// focus never LEAVES this input. Clicking Save would save the PREVIOUS name, as the
	// download filename and inside the .dior alike, and Enter would be the only way to
	// confirm. Unacceptable on an iPad, where nobody knows to press it.
	//
	// pointerdown outside is the fix: it fires BEFORE mousedown, so no button's
	// preventDefault can suppress it, and it is one event for mouse, touch and Pencil.
	// Capture phase, so nothing downstream can swallow it first.
	//
	// It commits directly instead of calling blur(): blur() is a no-op unless the input
	// actually holds the focus, and that is not guaranteed — measured here in a DOM
	// where the input was mounted with document.activeElement still on BODY. The commit
	// must not depend on who has the focus.
	const commitRef = useRef(commitFilename);
	commitRef.current = commitFilename;

	useEffect(() => {
		if (!editing) return;
		const commitOnPointerDownOutside = (e: PointerEvent) => {
			const el = inputRef.current;
			if (!el || el.contains(e.target as Node)) return;
			commitRef.current();
		};
		document.addEventListener('pointerdown', commitOnPointerDownOutside, true);
		return () => document.removeEventListener('pointerdown', commitOnPointerDownOutside, true);
	}, [editing]);

	const start = () => { committedRef.current = false; setDraft(displayedName); setEditing(true); };
	const cancel = () => { committedRef.current = true; setDraft(displayedName); setEditing(false); };
	return { displayedName, editing, draft, setDraft, inputRef, start, commit: commitFilename, cancel };
}
