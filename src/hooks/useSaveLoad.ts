import { useRef, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { eraseCopy, writeCopy } from '../utils/autosave';
import { askAboutPendingWork, discardPendingWork, getPendingWork, readPendingWork } from '../utils/pendingWork';
import { playSound } from '../utils/soundManager';
import { useStrata } from '../components/strata/StrataContext';
import { UNTITLED_PROJECT_SENTINEL } from '../constants/project';
import { useTranslation } from '../i18n';
import { hasWords } from '../state/textSession';
import { inTurn, savesWaiting } from '../utils/saveQueue';
import { closeHelp, isDrawingHeld } from '../utils/heldDrawing';
import { lostPictures } from '../state/images';
import { buildDiorData, isFromNewerVersion, isStillAsSaved } from '../utils/diorPayload';
import { diorBlob } from '../utils/diorFile';
import { startDiorLoad } from '../utils/diorLoader';
import { analytics } from '../analytics/analytics';
import { downloadBlob } from '../utils/downloadBlob';
import { DIOR_FORMAT_VERSION, createProjectMeta, projectFileStem, diorNameFromFile, readProjectMeta, type DiorFileMeta } from '../utils/projectMeta';
import {
	canOverwriteFiles, getProjectFileLink, setProjectFileLink, hasWritePermission, pickSaveFile, pickOpenFile,
	writeProjectFile, isDiorFile, isAbortError, type ProjectFileHandle,
} from '../utils/projectFile';
import { renderProjectThumbnail } from '../components/strata/canvas/projectThumbnail';
import { setSavePrompt, type SaveIntent } from './useSavePrompt';
import { setOpenPrompt, getOpenPrompt, setAfterSave, takeAfterSave, askBeforeOpening } from './useOpenPrompt';
import type { AppState, ProjectMeta } from '../types/strataTypes';
import { recordRecent, recentsAvailable } from '../utils/galleryRecents';
import { openLimitMB, tooBigToOpen } from '../utils/openLimit';
import { canHandOver, handOver, isUnsureOfDownloads, noteStarted, offerSheet, takeSheet } from '../utils/saveSheet';

/** Nothing takes the drawing's place in the middle of a stroke: it would end in the one just opened. */
const strokeOver = async (getState: () => AppState) => {
	while (getState().isDrawing) await new Promise(resolve => setTimeout(resolve, 100));
};

// Copies of a drawing share its identity (projectId): a save under way tells the one it was asked for from another
// copy opened meanwhile by how many files have been opened since.
let openings = 0;

export function useSaveLoad() {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const fileInputRef = useRef<HTMLInputElement>(null);

	// Writes the file. Chromium desktop: over the file this drawing is linked to ("Guardar" with the name it was
	// linked with), or a new one chosen in the save dialog ("Guardar como…", first save, or "Guardar" after a
	// rename: new name = new file, the original is never touched). Elsewhere: a file named "<name> (<date time>).dior", which a
	// computer downloads and a tablet gives to the system's sheet (utils/saveSheet.ts).
	const performSave = useCallback(async (intent: 'save' | 'saveAs', requestedName: string) => {
		const unsure = isUnsureOfDownloads();
		// The one on its way answers for both, a «Guardar antes» included.
		const leaveSheet = unsure ? takeSheet() : null;
		if (unsure && !leaveSheet) return;
		let name = requestedName;
		const requested = getState();
		const { projectId } = requested.projectMeta;
		const opening = openings;
		const stillOpen = () => openings === opening && getState().projectMeta.projectId === projectId;
		let handle: ProjectFileHandle | null = null;
		if (canOverwriteFiles()) {
			try {
				const link = getProjectFileLink(projectId);
				const overwrite = intent === 'save' && link && link.name === name ? link.handle : null;
				// The dialog first, inside the user's gesture: the thumbnail and the payload come after.
				handle = overwrite && await hasWritePermission(overwrite)
					? overwrite
					: await pickSaveFile(`${projectFileStem(name)}.dior`, link?.handle);
			} catch (err) {
				if (isAbortError(err)) { setAfterSave(null); return; }
				console.warn('[save] file dialog failed, downloading instead:', err);
				handle = null;
			}
		}
		// The name typed in the dialog wins: the field and the file agree, so the next save overwrites.
		if (handle && handle.name !== getProjectFileLink(projectId)?.handle.name) {
			const typed = diorNameFromFile(handle.name);
			if (typed && typed !== name) { name = typed; if (stillOpen()) dispatch({ type: 'SET_PROJECT_NAME', payload: name }); }
		}
		// Linked before it is written: «Guardar» again meanwhile goes to the same file, without another dialog.
		if (handle && stillOpen()) setProjectFileLink(projectId, handle, name);

		const failed = (err: unknown) => {
			console.warn('[save] failed:', err);
			if (!savesWaiting()) setAfterSave(null);
			if (handle && getProjectFileLink(projectId)?.handle === handle) setProjectFileLink(projectId, null);
			toast.error(t('toast.save.errorTitle'), { description: t('common.pleaseRetry') });
		};
		await inTurn(async () => {
			// Opened between «Guardar» and here: the file gets the drawing, not what the help is trying.
			if (isDrawingHeld()) closeHelp();
			try {
				let thumbnail = await renderProjectThumbnail();
				// Read now, not when it was asked for: after waiting for another save, the file gets the drawing as it is.
				// With the drawing view: the file keeps the window CINEMA shows (cinemaWindow).
				let full = getState();
				// Another drawing was opened meanwhile: this save is of the one it was asked for.
				if (!stillOpen()) { full = requested; thumbnail = null; }
				const now = new Date();
				const nextMeta: ProjectMeta = { ...full.projectMeta, version: full.projectMeta.version + 1, updatedAt: now.toISOString() };
				const fileMeta: DiorFileMeta = { formatVersion: DIOR_FORMAT_VERSION, ...nextMeta, shapeCount: full.shapes.length, thumbnail };
				const data = buildDiorData(full, name, fileMeta);
				const blob = diorBlob(data);
				const filename = handle ? handle.name : `${projectFileStem(name, now)}.dior`;
				// `saved`: the file is where the user wanted it. `downloaded`: a computer says no more than that. `started`: a tablet's
				// download, that Safari asks about afterwards: nothing is taken for saved.
				const settle = async (how: 'saved' | 'downloaded' | 'started') => {
					const isSaved = how !== 'started';
					// Gallery «Recientes»: every save, with the file's handle where there is one; only where a card can reopen its file.
					if (isSaved && recentsAvailable()) void recordRecent({ name: filename, size: blob.size, lastModified: now.getTime(), handle, thumbDataUrl: thumbnail, projectId });
					const said = { description: t('toast.save.successDesc', { filename }), duration: 2000 };
					if (isSaved) {
						toast.success(t(how === 'saved' ? 'toast.save.successTitle' : 'toast.save.downloadedTitle'), said);
						playSound('success');
						if (stillOpen()) dispatch({ type: 'PROJECT_SAVED', payload: nextMeta, saved: data });
						analytics.projectSaved();
					} else {
						toast.info(t('toast.save.startedTitle'), said);
						if (stillOpen()) dispatch({ type: 'PROJECT_SAVED', payload: nextMeta, isOnlyStarted: true });
					}
					// Drawn on while the file was being written: that is not in it, so the autosave stays and nothing opens over it unasked.
					const upToDate = () => stillOpen() && isStillAsSaved(data, getState());
					// The autosave writes it again as it is, also when its turn comes after this.
					noteStarted(isSaved ? null : nextMeta.projectId, data);
					if (upToDate() && !getPendingWork()) {
						// A download can be cancelled, and the sheet only says that the file was handed over: the copy stays, and the next drawing goes
						// to its own. So does that of a file this device could not open.
						const only = tooBigToOpen(blob.size);
						(handle && !only ? eraseCopy(nextMeta) : writeCopy({ ...data, meta: nextMeta }, only ? 'only' : 'downloaded')).catch(err => console.warn('[save] safety copy:', err));
					}
					await strokeOver(getState);
					if (savesWaiting()) return; // «Guardar antes» is answered by the last one
					const next = takeAfterSave();
					if (next) { if (isSaved && upToDate()) next(); else askBeforeOpening(next); }
				};
				const giveToSheet = async (file: File, pressedAgain: boolean): Promise<void> => {
					const answer = await handOver(file);
					if (answer === 'left') return; // the save that took its place answers for both
					if (answer === 'canceled') { setAfterSave(null); return; }
					if (answer === 'late' && !pressedAgain) {
						offerSheet({ title: t('toast.save.readyTitle'), filename, button: t('topbar.file.save') }, () => {
							const leave = takeSheet();
							if (!leave) return;
							void inTurn(async () => {
								if (isDrawingHeld()) closeHelp();
								try { await giveToSheet(file, true); } catch (err) { failed(err); }
							}).finally(leave);
						}, () => setAfterSave(null));
						return;
					}
					if (answer !== 'done') downloadBlob(blob, filename);
					await settle(answer === 'done' ? 'saved' : 'started');
				};
				if (handle) {
					await writeProjectFile(handle, blob);
					// Again: a failed save before this one may have undone the link.
					if (stillOpen() && !getProjectFileLink(projectId)) setProjectFileLink(projectId, handle, name);
					await settle('saved');
					return;
				}
				const file = unsure ? new File([blob], filename, { type: blob.type }) : null;
				if (file && canHandOver(file)) { await giveToSheet(file, false); return; }
				downloadBlob(blob, filename);
				await settle(unsure ? 'started' : 'downloaded');
			} catch (err) { failed(err); }
		}).finally(() => leaveSheet?.());
	}, [dispatch, getState, t]);

	// Before writing: an empty canvas asks first, and a drawing without a name gets one.
	const startSave = useCallback((intent: 'save' | 'saveAs', emptyConfirmed = false) => {
		if (isDrawingHeld()) return;
		// A text being typed is placed first, as with «Listo»: what is saved is what is on the canvas.
		if (hasWords(getState())) flushSync(() => dispatch({ type: 'COMMIT_TEXT_SESSION' }));
		const { shapes, projectName } = getState();
		if (!emptyConfirmed && shapes.length === 0) { setSavePrompt({ step: 'empty', intent }); return; }
		if (projectName === UNTITLED_PROJECT_SENTINEL) { setSavePrompt({ step: 'name', intent }); return; }
		void performSave(intent, projectName);
	}, [dispatch, getState, performSave]);

	const handleSaveProject = useCallback(() => startSave('save'), [startSave]);
	const handleSaveProjectAs = useCallback(() => startSave('saveAs'), [startSave]);
	const handleDuplicateProject = useCallback(() => { if (!isDrawingHeld()) setSavePrompt({ step: 'name', intent: 'duplicate' }); }, []);

	// Answers from SaveDialogsV2.
	const confirmEmptySave = useCallback((intent: SaveIntent) => {
		setSavePrompt(null);
		if (intent !== 'duplicate') startSave(intent, true);
	}, [startSave]);

	const confirmProjectName = useCallback((intent: SaveIntent, name: string) => {
		setSavePrompt(null);
		dispatch(intent === 'duplicate'
			? { type: 'DUPLICATE_PROJECT', payload: { projectName: name } }
			: { type: 'SET_PROJECT_NAME', payload: name });
		if (intent === 'duplicate') {
			toast.success(t('toast.duplicate.title'), { description: t('toast.duplicate.desc', { name }), duration: 3000 });
			return;
		}
		void performSave(intent, name);
	}, [dispatch, performSave, t]);

	// `total` / `readable`: shapes the file lists and how many of them can be drawn, counted off the main thread.
	const applyProject = useCallback((json: any, total: number, readable: number, handle: ProjectFileHandle | null, onLoaded?: () => void, file?: File) => {
		closeHelp();
		try {
			// Decided here, not in the reducer, so the linked file knows its projectId.
			const meta = readProjectMeta(json.meta) ?? createProjectMeta();
			// The file's name wins over the one saved inside it: a file renamed in the gallery or in the
			// Explorer opens under its new name, and the next «Guardar» writes that name into it. Without the extension
			// and the date of a download, so a dated copy opens as its drawing. No file (autosave, example) → the saved one.
			const fileName = file ? diorNameFromFile(file.name) : '';
			const payload = fileName ? { ...json, meta, projectName: fileName } : { ...json, meta };
			openings++;
			// Saving would drop what a newer Diorame put in it: «Guardar» asks where instead of writing over it.
			const link = handle && isDiorFile(handle.name) && !isFromNewerVersion(json, getState()) ? handle : null;
			dispatch({ type: 'LOAD_PROJECT', payload });
			discardPendingWork(); // only here once the user answered so
			const loadedName = typeof payload.projectName === 'string' ? payload.projectName.slice(0, 100) : '';
			setProjectFileLink(meta.projectId, link, loadedName === 'Untitled Project' ? UNTITLED_PROJECT_SENTINEL : loadedName);
			// What was loaded, not what the file listed: a shape that cannot be drawn is left out.
			const n = readable;
			const skipped = total - n;
			if (skipped > 0) console.warn(`[load] ${skipped} shape(s) could not be read and were left out`);
			const desc = n === 1 ? t('toast.load.successDescOne', { n }) : t('toast.load.successDesc', { n });
			toast.success(t('toast.load.successTitle'), { description: desc, duration: 2000 });
			// Said on screen too, and for longer: part of the file did not make it.
			if (skipped > 0) toast.warning(t('toast.load.skippedTitle'), { description: t(skipped === 1 ? 'toast.load.skippedDescOne' : 'toast.load.skippedDesc', { n: skipped }), duration: 8000 });
			// Pictures whose pixels the file no longer carries: an app older than v3.30 opened and saved it, and
			// dropped the `images` field. LOAD_PROJECT leaves those shapes out; say so instead of losing them in silence.
			if (lostPictures(json) > 0) toast.warning(t('toast.load.imagesLostTitle'), { description: t('toast.load.imagesLostDesc'), duration: 10000 });
			analytics.projectLoaded();
			// Gallery «Recientes»: whatever path the file came by (gallery, picker, drop, OS launch); only where a card can reopen its file.
			if (file && recentsAvailable()) void recordRecent({ name: file.name, size: file.size, lastModified: file.lastModified, handle, thumbDataUrl: json.meta?.thumbnail, projectId: meta.projectId, file });
			onLoaded?.();
		} catch (err) {
			console.error('[load] could not open the project:', err);
			toast.error(t('toast.load.errorTitle'), { description: t('toast.load.errorDescGeneric') });
		}
	}, [dispatch, getState, t]);

	// `handle`: the file on disk (Chromium open dialog, or the OS through launchQueue). A real .dior stays
	// linked, so "Guardar" writes over it; any other load unlinks. Open, OS launch and drop all end here: the file is
	// validated FIRST (an invalid one never asks anything); then, with unsaved changes, the user decides.
	// `isCurrent` (OS launch): false once a newer launch arrived while this file was being read.
	// Read, parsed and validated off the main thread (utils/diorLoader.ts), with the canvas wait up meanwhile.
	// Another load started before this one lands drops it: nothing is asked, nothing is opened, no toast.
	// `onRead` (the gallery of the new interface): the file is a drawing and is about to take the place of this one, or to ask whether it may.
	const handleLoadProject = useCallback((file: File, handle: ProjectFileHandle | null = null, onLoaded?: () => void, isCurrent?: () => boolean, onRead?: () => void) => {
		closeHelp(); // the drawing from before is the one there is to ask about
		if (tooBigToOpen(file.size)) {
			toast.error(t('toast.load.errorDescFile'), { description: t('toast.load.errorDescSize', { mb: openLimitMB() }) });
			if (fileInputRef.current) fileInputRef.current.value = '';
			return;
		}
		const load = startDiorLoad(file);
		void load.result.then(async res => {
			await readPendingWork(); // a file opened from the OS can be faster than the autosave's read
			await strokeOver(getState);
			if (res.kind === 'aborted' || (isCurrent && !isCurrent())) { load.done({ atOnce: true }); return; }
			if (res.kind === 'read') {
				load.done({ atOnce: true });
				toast.error(t('toast.load.errorTitle'), { description: t('toast.load.errorDescGeneric') });
				return;
			}
			// Content decides, not the extension: with no `accept` (iPad) any file can arrive. Not a project → current one untouched.
			if (res.kind === 'invalid') {
				load.done({ atOnce: true });
				toast.error(t('toast.load.notProject'));
				return;
			}
			onRead?.();
			const apply = () => applyProject(res.json, res.total, res.readable, handle, onLoaded, file);
			if (getPendingWork()) { load.done({ atOnce: true }); askAboutPendingWork(apply); return; }
			// Asked of the drawing as it is now: the card pressed in the welcome is gone since, and it remembered the one of then.
			if (getState().isDirty) { load.done({ atOnce: true }); askBeforeOpening(apply); return; }
			apply();
			// The wait leaves once the drawing has been painted.
			requestAnimationFrame(() => requestAnimationFrame(() => load.done()));
		}).catch(err => {
			load.done({ atOnce: true });
			console.error('[load] could not open the project:', err);
		});
		if (fileInputRef.current) fileInputRef.current.value = '';
	}, [t, applyProject, getState]);

	// Answers from SaveDialogsV2. "Save first" waits for the write to succeed (performSave runs `afterSave`).
	const confirmOpenAnyway = useCallback(() => {
		const p = getOpenPrompt();
		setOpenPrompt(null);
		p?.apply();
	}, []);
	const confirmOpenSaveFirst = useCallback(() => {
		const p = getOpenPrompt();
		setOpenPrompt(null);
		if (!p) return;
		setAfterSave(p.apply);
		startSave('save');
	}, [startSave]);

	// `onPicked` (gallery): a file was chosen in the dialog, before it loads (the panel closes then).
	// `onLoaded`: as in handleLoadProject (the gallery closes the welcome with it). The input path (iPad) has its own onChange.
	const triggerFileSelect = useCallback((onPicked?: () => void, onLoaded?: () => void, onRead?: () => void) => {
		if (!canOverwriteFiles()) { fileInputRef.current?.click(); return; }
		pickOpenFile()
			.then(async handle => { if (handle) { onPicked?.(); handleLoadProject(await handle.getFile(), handle, onLoaded, undefined, onRead); } })
			.catch(err => {
				if (isAbortError(err)) return;
				console.warn('[load] file dialog failed:', err);
				fileInputRef.current?.click();
			});
	}, [handleLoadProject]);

	return {
		handleSaveProject, handleSaveProjectAs, handleDuplicateProject, confirmEmptySave, confirmProjectName,
		handleLoadProject, confirmOpenAnyway, confirmOpenSaveFirst, triggerFileSelect, fileInputRef,
	};
}
