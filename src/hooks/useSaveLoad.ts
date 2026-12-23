import { useRef, useCallback } from 'react';
import { toast } from 'sonner@2.0.3';
import { del } from 'idb-keyval';
import { AUTOSAVE_KEY, askAboutPendingWork, discardPendingWork, getPendingWork, readPendingWork } from '../utils/pendingWork';
import { playSound } from '../utils/soundManager';
import { useStrata } from '../components/strata/StrataContext';
import { UNTITLED_PROJECT_SENTINEL } from '../constants/project';
import { useTranslation } from '../i18n';
import { clearAutosaveCopy } from '../utils/autosaveCopy';
import { platform } from '../platform';
import { buildDiorData } from '../utils/diorPayload';
import { startDiorLoad } from '../utils/diorLoader';
import { analytics } from '../analytics/analytics';
import { downloadBlob } from '../utils/downloadBlob';
import { DIOR_FORMAT_VERSION, DIOR_MIME, createProjectMeta, projectFileStem, diorNameFromFile, readProjectMeta, type DiorFileMeta } from '../utils/projectMeta';
import {
	canOverwriteFiles, getProjectFileLink, setProjectFileLink, hasWritePermission, pickSaveFile, pickOpenFile,
	writeProjectFile, isDiorFile, isAbortError, type ProjectFileHandle,
} from '../utils/projectFile';
import { renderProjectThumbnail } from '../components/strata/canvas/projectThumbnail';
import { setSavePrompt, type SaveIntent } from './useSavePrompt';
import { setOpenPrompt, getOpenPrompt, setAfterSave, takeAfterSave, askBeforeOpening } from './useOpenPrompt';
import type { ProjectMeta } from '../types/strataTypes';
import { recordRecent, recentsAvailable } from '../utils/galleryRecents';
import { GALLERY_MAX_BYTES } from '../utils/diorThumbCore';

export function useSaveLoad() {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const fileInputRef = useRef<HTMLInputElement>(null);
	const stateRef = useRef(state);
	stateRef.current = state;

	// Writes the file. Chromium desktop: over the file this drawing is linked to ("Guardar" with the name it was
	// linked with), or a new one chosen in the save dialog ("Guardar como…", first save, or "Guardar" after a
	// rename: new name = new file, the original is never touched). Elsewhere: a download named "<name> (<date time>).dior".
	const performSave = useCallback(async (intent: 'save' | 'saveAs', requestedName: string) => {
		let name = requestedName;
		const full = getState(); // with the drawing view: the file keeps the window CINEMA shows (cinemaWindow)
		const meta = state.projectMeta;
		let handle: ProjectFileHandle | null = null;
		if (canOverwriteFiles()) {
			try {
				const link = getProjectFileLink(meta.projectId);
				const overwrite = intent === 'save' && link && link.name === name ? link.handle : null;
				// The dialog first, inside the user's gesture: the thumbnail and the payload come after.
				handle = overwrite && await hasWritePermission(overwrite)
					? overwrite
					: await pickSaveFile(`${projectFileStem(name)}.dior`, link?.handle);
			} catch (err) {
				if (isAbortError(err)) { setAfterSave(null); return; }
				if (!platform.files.downloadSaves) {
					// Nothing was kept anywhere: the drawing stays unsaved, with its autosave, and nothing opens over it.
					console.warn('[save] file dialog failed:', err);
					setAfterSave(null);
					toast.error(t('toast.save.errorTitle'), { description: t('common.pleaseRetry') });
					return;
				}
				console.warn('[save] file dialog failed, downloading instead:', err);
				handle = null;
			}
		}
		// The name typed in the dialog wins (v3.22.2): the field and the file agree, so the next save overwrites.
		if (handle && handle.name !== getProjectFileLink(meta.projectId)?.handle.name) {
			const typed = diorNameFromFile(handle.name);
			if (typed && typed !== name) { name = typed; dispatch({ type: 'SET_PROJECT_NAME', payload: name }); }
		}
		const now = new Date();
		const nextMeta: ProjectMeta = { ...meta, version: meta.version + 1, updatedAt: now.toISOString() };
		const fileMeta: DiorFileMeta = {
			formatVersion: DIOR_FORMAT_VERSION, ...nextMeta,
			shapeCount: state.shapes.length,
			thumbnail: await renderProjectThumbnail(),
		};
		const data = buildDiorData(full, name, fileMeta);
		try {
			const blob = new Blob([JSON.stringify(data)], { type: DIOR_MIME });
			let filename: string;
			if (handle) {
				await writeProjectFile(handle, blob);
				setProjectFileLink(meta.projectId, handle, name);
				filename = handle.name;
			} else {
				filename = `${projectFileStem(name, now)}.dior`;
				downloadBlob(blob, filename);
			}
			// Gallery «Recientes» (v3.27.0): every save, with the file's handle where there is one; only where a card can reopen its file (v3.31.61).
			if (recentsAvailable()) void recordRecent({ name: filename, size: blob.size, lastModified: now.getTime(), handle, thumbDataUrl: fileMeta.thumbnail, projectId: meta.projectId });
			toast.success(t('toast.save.successTitle'), { description: t('toast.save.successDesc', { filename }), duration: 2000 });
			playSound('success');
			dispatch({ type: 'PROJECT_SAVED', payload: nextMeta });
			if (!getPendingWork()) {
				del(AUTOSAVE_KEY).catch(() => {});
				void clearAutosaveCopy();
			}
			analytics.projectSaved();
			takeAfterSave()?.();
		} catch (err) {
			console.warn('[save] failed:', err);
			setAfterSave(null);
			if (handle) setProjectFileLink(meta.projectId, null);
			toast.error(t('toast.save.errorTitle'), { description: t('common.pleaseRetry') });
		}
	}, [state, dispatch, getState, t]);

	// Before writing: an empty canvas asks first, and a drawing without a name gets one.
	const startSave = useCallback((intent: 'save' | 'saveAs', emptyConfirmed = false) => {
		if (!emptyConfirmed && state.shapes.length === 0) { setSavePrompt({ step: 'empty', intent }); return; }
		if (state.projectName === UNTITLED_PROJECT_SENTINEL) { setSavePrompt({ step: 'name', intent }); return; }
		void performSave(intent, state.projectName);
	}, [state.shapes.length, state.projectName, performSave]);

	const handleSaveProject = useCallback(() => startSave('save'), [startSave]);
	const handleSaveProjectAs = useCallback(() => startSave('saveAs'), [startSave]);
	const handleDuplicateProject = useCallback(() => setSavePrompt({ step: 'name', intent: 'duplicate' }), []);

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
		try {
			// Decided here, not in the reducer, so the linked file knows its projectId.
			const meta = readProjectMeta(json.meta) ?? createProjectMeta();
			// The file's name wins over the one saved inside it (v3.27.0): a file renamed in the gallery or in the
			// Explorer opens under its new name, and the next «Guardar» writes that name into it. Without the extension
			// and the date of a download, so a dated copy opens as its drawing. No file (autosave, example) → the saved one.
			const fileName = file ? diorNameFromFile(file.name) : '';
			const payload = fileName ? { ...json, meta, projectName: fileName } : { ...json, meta };
			dispatch({ type: 'LOAD_PROJECT', payload });
			discardPendingWork(); // only here once the user answered so (v3.32.9)
			const loadedName = typeof payload.projectName === 'string' ? payload.projectName.slice(0, 100) : '';
			setProjectFileLink(meta.projectId, handle && isDiorFile(handle.name) ? handle : null, loadedName === 'Untitled Project' ? UNTITLED_PROJECT_SENTINEL : loadedName);
			// What was loaded, not what the file listed: a shape that cannot be drawn is left out (v3.26.20).
			const n = readable;
			const skipped = total - n;
			if (skipped > 0) console.warn(`[load] ${skipped} shape(s) could not be read and were left out`);
			const desc = n === 1 ? t('toast.load.successDescOne', { n }) : t('toast.load.successDesc', { n });
			toast.success(t('toast.load.successTitle'), { description: desc, duration: 2000 });
			// Said on screen too (v3.26.22), and for longer: part of the file did not make it.
			if (skipped > 0) toast.warning(t('toast.load.skippedTitle'), { description: t(skipped === 1 ? 'toast.load.skippedDescOne' : 'toast.load.skippedDesc', { n: skipped }), duration: 8000 });
			// Pictures whose pixels the file no longer carries (v3.30.2): an app older than v3.30 opened and saved it, and
			// dropped the `images` field. LOAD_PROJECT leaves those shapes out; say so instead of losing them in silence.
			const pics = json.images && typeof json.images === 'object' ? json.images : {};
			const lost = Array.isArray(json.shapes) ? json.shapes.filter((s: any) => s?.type === 'image' && !pics[s?.image?.id]).length : 0;
			if (lost > 0) toast.warning(t('toast.load.imagesLostTitle'), { description: t('toast.load.imagesLostDesc'), duration: 10000 });
			analytics.projectLoaded();
			// Gallery «Recientes» (v3.27.0): whatever path the file came by (gallery, picker, drop, OS launch); only where a card can reopen its file (v3.31.61).
			if (file && recentsAvailable()) void recordRecent({ name: file.name, size: file.size, lastModified: file.lastModified, handle, thumbDataUrl: json.meta?.thumbnail, projectId: meta.projectId, file });
			onLoaded?.();
		} catch (err) {
			console.error('[load] could not open the project:', err);
			toast.error(t('toast.load.errorTitle'), { description: t('toast.load.errorDescGeneric') });
		}
	}, [dispatch, t]);

	// `handle`: the file on disk (Chromium open dialog, or the OS through launchQueue). A real .dior stays
	// linked, so "Guardar" writes over it; any other load unlinks. Open, OS launch and drop all end here: the file is
	// validated FIRST (an invalid one never asks anything); then, with unsaved changes, the user decides (v3.25.3).
	// `isCurrent` (OS launch, v3.27.1): false once a newer launch arrived while this file was being read.
	// Read, parsed and validated off the main thread (v3.27.4, utils/diorLoader.ts), with the canvas wait up meanwhile.
	// Another load started before this one lands drops it: nothing is asked, nothing is opened, no toast.
	const handleLoadProject = useCallback((file: File, handle: ProjectFileHandle | null = null, onLoaded?: () => void, isCurrent?: () => boolean) => {
		if (file.size > GALLERY_MAX_BYTES) {
			toast.error(t('toast.load.errorDescFile'), { description: t('toast.load.errorDescSize') });
			if (fileInputRef.current) fileInputRef.current.value = '';
			return;
		}
		const load = startDiorLoad(file);
		void load.result.then(async res => {
			await readPendingWork(); // a file opened from the OS can be faster than the autosave's read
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
			const apply = () => applyProject(res.json, res.total, res.readable, handle, onLoaded, file);
			if (getPendingWork()) { load.done({ atOnce: true }); askAboutPendingWork(apply); return; }
			if (stateRef.current.isDirty) { load.done({ atOnce: true }); askBeforeOpening(apply); return; }
			apply();
			// The wait leaves once the drawing has been painted.
			requestAnimationFrame(() => requestAnimationFrame(() => load.done()));
		}).catch(err => {
			load.done({ atOnce: true });
			console.error('[load] could not open the project:', err);
		});
		if (fileInputRef.current) fileInputRef.current.value = '';
	}, [t, applyProject]);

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

	// `onPicked` (gallery, v3.27.0): a file was chosen in the dialog, before it loads (the panel closes then).
	// `onLoaded`: as in handleLoadProject (the gallery closes the welcome with it). The input path (iPad) has its own onChange.
	const triggerFileSelect = useCallback((onPicked?: () => void, onLoaded?: () => void) => {
		if (!canOverwriteFiles()) { fileInputRef.current?.click(); return; }
		pickOpenFile()
			.then(async handle => { if (handle) { onPicked?.(); handleLoadProject(await handle.getFile(), handle, onLoaded); } })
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
