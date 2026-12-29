// How the drawing is looked at, at the bottom left: back to the centre, the format and the composition guide. Off the corner and the
// bottom edge, that on an iPad are the system's. The format unfolds beside its button; its handles are today's
// (viewport/FormatFrameEditor.tsx).
import { useEffect, useRef, useState } from 'react';
import { useFormatChoices, type FormatChoice } from '../../../../hooks/useFormatChoices';
import { useTranslation } from '../../../../i18n';
import type { FormatOrientation } from '../../../../types/strataTypes';
import { localizeShortcut } from '../../../../utils/keyboardShortcuts';
import { useStrata } from '../../StrataContext';
import { FormatFrameEditor } from '../../viewport/FormatFrameEditor';
import { Icon } from '../glyphs';
import { usePiece, useSheet, type Key } from './usePiece';

const TYPES = ['free', 'A', '16:9', '4:3', '4:5', '1:1'] as const;
const WAYS: FormatOrientation[] = ['portrait', 'landscape'];

export function ViewBar({ dark }: { dark: boolean }) {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const { format, orientation, hasOrientation, choose, orient, fit } = useFormatChoices();
	const root = useRef<HTMLDivElement>(null), sheet = useSheet(root, 'format');
	const [editing, setEditing] = useState(false);
	useEffect(() => { if (!format) setEditing(false); }, [format]);

	const chosen: FormatChoice = format?.type ?? 'free';
	const nameOf = (type: FormatChoice) => type === 'free' || type === 'custom' ? t(`viewport.format.${type}`) : type;
	const keys: Record<string, Key> = {
		centre: { tip: { text: t(format ? 'viewport.resetViewFormat' : 'viewport.resetView'), shortcut: localizeShortcut('Space', t) }, act: () => dispatch({ type: 'RESET_DRAWING_VIEW' }) },
		format: { tip: { text: t('viewport.format.tooltip') }, act: sheet.toggle },
		guide: { tip: { text: t('viewport.compositionGuide') }, act: () => dispatch({ type: 'TOGGLE_GRID' }) },
		fit: { tip: { text: t('viewport.format.fitToView') }, act: fit },
		handles: { tip: { text: t('viewport.format.handles') }, act: () => { sheet.close(); setEditing(true); } },
		...Object.fromEntries([...TYPES, 'custom' as const].map(type => [type, { tip: { text: nameOf(type) }, act: () => choose(type) }])),
		...Object.fromEntries(WAYS.map(way => [way, { tip: { text: t(`viewport.format.${way}`) }, act: () => orient(way) }])),
	};
	usePiece(root, 'right', keys);

	const word = (id: string, isOn: boolean) => <button key={id} type="button" className="nu-item nu-choice" data-key={id} aria-pressed={isOn}>{keys[id].tip.text}</button>;

	return (
		<>
			<div ref={root} className="nu-piece nu-look" data-open={sheet.isOpen || undefined}>
				<div className="nu-plate" />
				<div className="nu-keys-row" data-part>
					<button type="button" className="nu-key" data-key="centre" aria-label={keys.centre.tip.text}><Icon name="recentre" /></button>
					<button type="button" className="nu-key" data-key="format" aria-label={keys.format.tip.text} aria-expanded={sheet.isOpen} aria-pressed={!!format || sheet.isOpen || editing}><i /><Icon name="format" /></button>
					<button type="button" className="nu-key" data-key="guide" aria-label={keys.guide.tip.text} aria-pressed={state.gridEnabled}><i /><Icon name="guide" /></button>
				</div>
				<div ref={sheet.sheet} className="nu-paper" data-part role="group" aria-label={t('viewport.format.header')}>
					<div className="nu-words">{TYPES.map(type => word(type, chosen === type))}</div>
					{chosen === 'custom' && <div className="nu-words">{word('custom', true)}</div>}
					{hasOrientation && <div className="nu-words">{WAYS.map(way => word(way, orientation === way))}</div>}
					{format && ['fit', 'handles'].map(id => <button key={id} type="button" className="nu-item" data-key={id}><span>{keys[id].tip.text}</span></button>)}
				</div>
			</div>
			{editing && format && <FormatFrameEditor dark={dark} anchorRef={root} onDone={() => setEditing(false)} />}
		</>
	);
}
