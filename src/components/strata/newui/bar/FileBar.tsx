// The drawing as a file, in the top left corner: save, undo and redo always in view, with whether there is anything to save; the rest
// in the sheet that grows out of the first button. The actions and the names are those of today's bar (topbar/DocumentPill.tsx).
import { useRef } from 'react';
import { IMAGE_ACCEPT } from '../../../../constants/imageImport';
import { setGalleryOpen } from '../../../../hooks/useGalleryOpen';
import { useImageImport } from '../../../../hooks/useImageImport';
import { useProjectNameField } from '../../../../hooks/useProjectNameField';
import { useSaveLoad } from '../../../../hooks/useSaveLoad';
import { useTranslation } from '../../../../i18n';
import { canRedo, canUndo } from '../../../../state/history';
import { canAddImage } from '../../../../state/images';
import { localizeShortcut } from '../../../../utils/keyboardShortcuts';
import { canOverwriteFiles } from '../../../../utils/projectFile';
import { useStrata } from '../../StrataContext';
import { useNewDrawing } from '../../topbar/useNewDrawing';
import { Icon, type GlyphName } from '../glyphs';
import { openHelp } from '../help/door';
import { usePaper } from './usePaper';
import { usePiece, useSheet, type Key } from './usePiece';

export function FileBar({ dark }: { dark: boolean }) {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const { handleSaveProject, handleSaveProjectAs, handleDuplicateProject } = useSaveLoad();
	const newDrawing = useNewDrawing(dark), name = useProjectNameField(), paper = usePaper(), importPictures = useImageImport();
	const root = useRef<HTMLDivElement>(null), menu = useSheet(root, 'file'), picker = useRef<HTMLInputElement>(null);
	const { isDirty, isAnimationMode } = state;
	/** In CINEMA no layer is made, and while an animation plays in DRAW none is touched. */
	const canImport = state.mode !== 'cinematic' && !(isAnimationMode && state.isAnimationPlaying) && canAddImage(state);
	/** Nothing to say of a sheet still blank. */
	const saved = isDirty ? 'unsaved' : state.projectMeta.version > 0 ? 'saved' : null;

	const key = (text: string, act?: () => void, shortcut?: string): Key => ({ tip: { text, shortcut: shortcut && localizeShortcut(shortcut, t) }, act });
	/** After it there is nothing more to do here. */
	const row = (text: string, act: () => void, shortcut?: string) => key(text, () => { menu.close(); act(); }, shortcut);
	const keys: Record<string, Key> = {
		file: key(t('shortcuts.category.file'), menu.toggle),
		save: key(t('topbar.file.save'), () => { menu.close(); handleSaveProject(); }, 'Ctrl+S'),
		undo: key(t('topbar.file.undo'), canUndo(state) ? () => dispatch({ type: 'UNDO' }) : undefined, 'Ctrl+Z'),
		redo: key(t('topbar.file.redo'), canRedo(state) ? () => dispatch({ type: 'REDO' }) : undefined, 'Ctrl+Shift+Z'),
		new: row(t('topbar.file.new'), newDrawing.ask),
		open: row(t('topbar.file.open'), () => setGalleryOpen(true), 'Ctrl+O'),
		saveAs: row(t('topbar.file.saveAs'), handleSaveProjectAs, 'Ctrl+Shift+S'),
		duplicate: row(t('topbar.file.duplicate'), handleDuplicateProject),
		animation: row(t('topbar.anim.toggle'), () => dispatch({ type: 'TOGGLE_ANIMATION_MODE' })),
		// It stays open: the other one is where it was.
		paper: paper.key,
		help: row(t('topbar.info.help'), () => openHelp({ dispatch, getState }, t)),
		info: row(t('topbar.info.about'), () => dispatch({ type: 'TOGGLE_WELCOME_MODAL' }), 'Shift+?'),
	};
	usePiece(root, 'below', keys);

	const button = (id: string, icon: GlyphName) => (
		<button type="button" className="nu-key" data-key={id} aria-label={keys[id].tip.text} disabled={!keys[id].act}><Icon name={icon} /></button>
	);
	const item = (id: string, isOn?: boolean) => (
		<button key={id} type="button" className="nu-item" data-key={id} aria-pressed={isOn}><span>{keys[id].tip.text}</span>{isOn ? <i /> : <small>{keys[id].tip.shortcut}</small>}</button>
	);

	return (
		<>
			<div ref={root} className="nu-piece nu-file" data-open={menu.isOpen || undefined}>
				<div className="nu-plate" />
				<div className="nu-keys-row" data-part>
					<button type="button" className="nu-key" data-key="file" aria-label={keys.file.tip.text} aria-expanded={menu.isOpen}><i /><Icon name="file" /></button>
					<button type="button" className="nu-key" data-key="save" aria-label={keys.save.tip.text} aria-description={saved ? t(`topbar.file.${saved}`) : undefined} data-saved={saved ?? undefined}>
						<Icon name={saved === 'saved' ? 'saved' : 'save'} /><b />
					</button>
					{button('undo', 'undo')}
					{button('redo', 'redo')}
				</div>
				<div ref={menu.sheet} className="nu-paper" data-box data-joined="top">
					<div className="nu-name" data-own>
						<input ref={name.inputRef} aria-label={t('modal.saveName.title')} value={name.editing ? name.draft : name.displayedName} spellCheck={false} autoComplete="off"
							onFocus={e => { name.start(); e.target.select(); }} onChange={e => name.setDraft(e.target.value)} onBlur={name.commit}
							onKeyDown={e => {
								if (e.key === 'Enter') { name.commit(); e.currentTarget.blur(); }
								if (e.key === 'Escape') { name.cancel(); e.currentTarget.blur(); }
							}} />
						{saved && <small>{t(`topbar.file.${saved}`)}</small>}
					</div>
					<div data-part>
						{item('new')}
						{item('open')}
						{/* The picker opens with the browser's own click, or an iPad does not open it. */}
						<button type="button" className="nu-item" data-key="picture" data-native disabled={!canImport} onClick={() => { picker.current?.click(); menu.close(); }}><span>{t('layers.action.importImage')}</span></button>
						{canOverwriteFiles() && item('saveAs')}
						{item('duplicate')}
						<hr />
						{item('animation', isAnimationMode)}
						<button type="button" className="nu-item" data-key="paper" aria-pressed={paper.isDark}><span>{keys.paper.tip.text}</span><small>{keys.paper.tip.shortcut}</small><em><Icon name="darkPaper" /></em></button>
						{item('help')}
						{item('info')}
					</div>
				</div>
			</div>
			<input ref={picker} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={e => {
				const files = Array.from(e.target.files ?? []);
				e.target.value = '';
				if (files.length) importPictures(files);
			}} />
			{newDrawing.question}
		</>
	);
}
