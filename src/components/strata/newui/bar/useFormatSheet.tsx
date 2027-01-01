// The format, as a button of the view column and the sheet that unfolds beside it. Its handles are
// viewport/FormatFrameEditor.tsx, with the look of FormatHandles.tsx. Of DRAW (ViewBar.tsx) and of CINEMA (cinema/CinemaViewBar.tsx).
import { useEffect, useState, type RefObject } from 'react';
import { useFormatChoices, type FormatChoice } from '../../../../hooks/useFormatChoices';
import { useTranslation } from '../../../../i18n';
import type { FormatOrientation } from '../../../../types/strataTypes';
import { FormatFrameEditor } from '../../viewport/FormatFrameEditor';
import { Icon } from '../glyphs';
import { FORMAT_SKIN } from './FormatHandles';
import { useSheet, type Key } from './usePiece';

const TYPES = ['free', 'A', '16:9', '4:3', '4:5', '1:1'] as const;
const WAYS: FormatOrientation[] = ['portrait', 'landscape'];

/** `keys` go with the ones of the piece at `root`; `button`, `sheet` and `editor`, where each one belongs in it. */
export function useFormatSheet(root: RefObject<HTMLDivElement>, dark: boolean) {
	const { t } = useTranslation();
	const { format, orientation, hasOrientation, choose, orient, fit } = useFormatChoices();
	const sheet = useSheet(root, 'format');
	const [editing, setEditing] = useState(false);
	useEffect(() => { if (!format) setEditing(false); }, [format]);

	const chosen: FormatChoice = format?.type ?? 'free';
	const nameOf = (type: FormatChoice) => type === 'free' || type === 'custom' ? t(`viewport.format.${type}`) : type;
	const keys: Record<string, Key> = {
		format: { tip: { text: t('viewport.format.tooltip') }, act: sheet.toggle },
		fit: { tip: { text: t('viewport.format.fitToView') }, act: fit },
		handles: { tip: { text: t('viewport.format.handles') }, act: () => { sheet.close(); setEditing(true); } },
		...Object.fromEntries([...TYPES, 'custom' as const].map(type => [type, { tip: { text: nameOf(type) }, act: () => choose(type) }])),
		...Object.fromEntries(WAYS.map(way => [way, { tip: { text: t(`viewport.format.${way}`) }, act: () => orient(way) }])),
	};
	const word = (id: string, isOn: boolean) => <button key={id} type="button" className="nu-item nu-choice" data-key={id} aria-pressed={isOn}>{keys[id].tip.text}</button>;

	return {
		keys,
		isOpen: sheet.isOpen,
		button: <button type="button" className="nu-key" data-key="format" aria-label={keys.format.tip.text} aria-expanded={sheet.isOpen} aria-pressed={!!format}><i /><Icon name="format" /></button>,
		sheet: (
			<div ref={sheet.sheet} className="nu-paper" data-box data-joined="left" data-part role="group" aria-label={t('viewport.format.header')}>
				<small>{t('viewport.format.header')}</small>
				<div className="nu-words">{TYPES.map(type => word(type, chosen === type))}</div>
				{/* Beside the title: there are formats without it, and nothing makes room for it. */}
				{(hasOrientation || chosen === 'custom') && <div className="nu-words" data-of-format>{hasOrientation ? WAYS.map(way => word(way, orientation === way)) : word('custom', true)}</div>}
				<hr />
				{['fit', 'handles'].map(id => <button key={id} type="button" className="nu-item" data-key={id} disabled={!format}><span>{keys[id].tip.text}</span></button>)}
			</div>
		),
		editor: editing && format && <FormatFrameEditor dark={dark} anchorRef={root} onDone={() => setEditing(false)} skin={FORMAT_SKIN} />,
	};
}
